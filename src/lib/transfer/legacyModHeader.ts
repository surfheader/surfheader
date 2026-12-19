import {
  PROFILE_COLORS,
  createCookieRule,
  createHeaderRule,
  createProfile,
  createRedirectRule,
  createUrlFilter,
} from '../profiles/factories';
import { toRequestMethod, type RequestMethod } from '../profiles/requestMethods';
import { isResourceType, type ResourceType } from '../profiles/resourceTypes';
import type { CookieRule, HeaderRule, Profile, RedirectRule, UrlFilter } from '../profiles/types';
import { CSP } from '../rules/presets';
import { isSupportedRegex } from '../rules/urlFilters';
import {
  asBoolean,
  asHexColor,
  asRecords,
  asString,
  asStrings,
  asTimestamp,
  isRecord,
  type JsonRecord,
} from './coerce';
import { regexToWildcard } from './regexToWildcard';
import type { ImportResult } from './types';

/**
 * Converts profiles exported from the legacy ModHeader extension ("Export
 * JSON") into SurfHeader profiles. Only the data format is read; no ModHeader
 * code is used.
 */

/** Legacy lists that are skipped (singular label, and why), reported when present. */
const SKIPPED_LISTS: Record<string, [label: string, reason: string]> = {
  setCookieHeaders: ['Set-Cookie modification', 'not supported yet'],
  // Their ids only meant something in the browser session that exported them.
  tabGroupFilters: ['tab group filter', 'choose the groups again'],
  windowFilters: ['window filter', 'choose the windows again'],
};

/** Whether parsed JSON looks like a legacy ModHeader export (one profile or a list). */
export function isLegacyModHeaderExport(data: unknown): boolean {
  const looksLikeProfile = (value: unknown) =>
    isRecord(value) && ('headers' in value || 'respHeaders' in value || 'title' in value);
  return Array.isArray(data) ? data.some(looksLikeProfile) : looksLikeProfile(data);
}

export function convertLegacyModHeader(data: unknown): ImportResult {
  const raw = Array.isArray(data) ? asRecords(data) : isRecord(data) ? [data] : [];
  const warnings: string[] = [];
  const profiles = raw.map((profile, index) => convertProfile(profile, index, warnings));
  return { profiles, warnings };
}

function convertProfile(raw: JsonRecord, index: number, warnings: string[]): Profile {
  const name = asString(raw.title).trim() || `Imported profile ${index + 1}`;
  const note = (message: string) => warnings.push(`"${name}": ${message}`);

  // Older exports set append/empty-value behavior per profile instead of per header.
  const profileAppend = isAppendMode(raw.appendMode);
  const profileSendEmpty = asBoolean(raw.sendEmptyHeader, false);
  const toRule = (header: JsonRecord): HeaderRule =>
    createHeaderRule({
      enabled: asBoolean(header.enabled, true),
      name: asString(header.name),
      value: asString(header.value),
      comment: asString(header.comment),
      append: 'appendMode' in header ? isAppendMode(header.appendMode) : profileAppend,
      sendEmptyValue: asBoolean(header.sendEmptyHeader, profileSendEmpty),
    });

  for (const [key, [label, reason]] of Object.entries(SKIPPED_LISTS)) {
    const count = asRecords(raw[key]).length;
    if (count > 0) note(`skipped ${count} ${label}${count === 1 ? '' : 's'} (${reason})`);
  }
  if (Array.isArray(raw.filters) && raw.filters.length > 0) {
    note('skipped filters saved in an old ModHeader format');
  }

  return createProfile(index, {
    name,
    shortTitle: asString(raw.shortTitle).trim().slice(0, 3) || String(index + 1),
    color: asHexColor(raw.backgroundColor, PROFILE_COLORS[index % PROFILE_COLORS.length]!),
    alwaysOn: asBoolean(raw.alwaysOn, false),
    requestHeaders: asRecords(raw.headers).map(toRule),
    responseHeaders: [
      ...asRecords(raw.respHeaders).map(toRule),
      ...convertCsp(asRecords(raw.cspHeaders), note),
    ],
    cookies: convertCookies(asRecords(raw.cookieHeaders), note),
    urlFilters: [
      ...convertIncludes(asRecords(raw.urlFilters), note),
      ...convertExcludes(asRecords(raw.excludeUrlFilters), note),
    ],
    redirects: convertRedirects(asRecords(raw.urlReplacements), note),
    resourceTypes: convertResourceTypes(asRecords(raw.resourceFilters), note),
    requestMethods: convertMethods(
      asRecords(raw.urlFilters),
      asRecords(raw.excludeUrlFilters),
      note,
    ),
    tabIds: convertTabFilters(asRecords(raw.tabFilters), note),
    activeUntil: convertTimeFilters(asRecords(raw.timeFilters)),
  });
}

/** Legacy cookie rows replaced a cookie; SurfHeader can only add one alongside the site's. */
function convertCookies(rows: JsonRecord[], note: (message: string) => void): CookieRule[] {
  const cookies = rows
    .filter((c) => asString(c.name).trim() !== '')
    .map((c) =>
      createCookieRule({
        enabled: asBoolean(c.enabled, true),
        name: asString(c.name).trim(),
        value: asString(c.value),
      }),
    );
  if (cookies.length > 0) {
    note("cookies are now added alongside the site's own instead of replacing them");
  }
  return cookies;
}

/**
 * Legacy CSP rows each change one directive (`name`) of the page's policy.
 * Browsers can only replace the whole header, so the directives become one
 * policy that replaces the page's own.
 */
function convertCsp(directives: JsonRecord[], note: (message: string) => void): HeaderRule[] {
  const named = directives.filter((d) => asString(d.name).trim() !== '');
  if (named.length === 0) return [];
  const enabled = named.filter((d) => asBoolean(d.enabled, true));
  const policy = (enabled.length > 0 ? enabled : named)
    .map((d) => `${asString(d.name).trim()} ${asString(d.value).trim()}`.trim())
    .join('; ');
  note("CSP directives now replace the page's whole policy");
  return [
    createHeaderRule({
      enabled: enabled.length > 0,
      name: CSP,
      value: policy,
      comment: 'Imported CSP directives',
    }),
  ];
}

/**
 * Legacy URL replacements are a regex (`name`) and a replacement (`value`)
 * with `$1`-style groups, which map onto regex-mode redirects.
 */
function convertRedirects(
  replacements: JsonRecord[],
  note: (message: string) => void,
): RedirectRule[] {
  const redirects: RedirectRule[] = [];
  for (const replacement of replacements) {
    const from = asString(replacement.name).trim();
    if (!isSupportedRegex(from)) {
      note(`skipped redirect ${JSON.stringify(from)}: not a supported regular expression`);
      continue;
    }
    redirects.push(
      createRedirectRule({
        enabled: asBoolean(replacement.enabled, true),
        from,
        to: asString(replacement.value),
        regex: true,
      }),
    );
  }
  if (redirects.length > 0) {
    note('redirects now also apply to requests other than page loads');
  }
  return redirects;
}

/** Legacy auto-off timers; with several, the profile turns off at the earliest. */
function convertTimeFilters(filters: JsonRecord[]): number | null {
  const times = filters
    .filter((f) => asBoolean(f.enabled, true))
    .map((f) => asTimestamp(f.expirationTimeMs))
    .filter((t): t is number => t !== null);
  return times.length > 0 ? Math.min(...times) : null;
}

/** Legacy tab ids are from another session, so a tab-limited profile imports with no tabs. */
function convertTabFilters(
  filters: JsonRecord[],
  note: (message: string) => void,
): number[] | null {
  if (!filters.some((f) => asBoolean(f.enabled, true))) return null;
  note('tab filter kept, but its tabs need choosing again');
  return [];
}

/**
 * Legacy resource filters each list types; a request matches if any enabled
 * filter lists its type, so the enabled filters combine into one set.
 */
function convertResourceTypes(
  filters: JsonRecord[],
  note: (message: string) => void,
): ResourceType[] {
  const types = new Set<ResourceType>();
  const unknown = new Set<string>();
  for (const filter of filters) {
    if (!asBoolean(filter.enabled, true)) continue;
    for (const type of asStrings(filter.resourceType)) {
      if (isResourceType(type)) types.add(type);
      else unknown.add(type);
    }
  }
  if (unknown.size > 0) {
    note(`skipped unsupported resource types: ${[...unknown].join(', ')}`);
  }
  return [...types];
}

function isAppendMode(value: unknown): boolean {
  return value === true || value === 'true' || value === 'append' || value === 'comma';
}

const methodsOf = (filter: JsonRecord) => asStrings(filter.methods);

/**
 * Legacy include filters could each list methods; SurfHeader limits the whole
 * profile instead. When every enabled include filter lists methods, the profile
 * gets all of them. Methods on exclude filters can't be kept.
 */
function convertMethods(
  includes: JsonRecord[],
  excludes: JsonRecord[],
  note: (message: string) => void,
): RequestMethod[] {
  if (excludes.some((f) => methodsOf(f).length > 0)) {
    note('dropped request methods on exclude filters (not supported)');
  }

  const enabled = includes.filter((f) => asBoolean(f.enabled, true));
  const listed = enabled.filter((f) => methodsOf(f).length > 0);
  if (listed.length === 0) return [];
  if (listed.length < enabled.length) {
    note('dropped request methods on URL filters, since other filters match every method');
    return [];
  }

  const methods = new Set<RequestMethod>();
  const unknown = new Set<string>();
  for (const value of listed.flatMap(methodsOf)) {
    const method = toRequestMethod(value);
    if (method) methods.add(method);
    else unknown.add(value);
  }
  if (unknown.size > 0) note(`skipped unsupported request methods: ${[...unknown].join(', ')}`);
  if (new Set(listed.map((f) => methodsOf(f).sort().join())).size > 1) {
    note('request methods from URL filters now apply to the whole profile');
  }
  return [...methods];
}

/** Legacy include regexes become wildcard patterns where they translate safely. */
function convertIncludes(filters: JsonRecord[], note: (message: string) => void): UrlFilter[] {
  const converted: UrlFilter[] = [];
  let matchesAll = false;

  for (const filter of filters) {
    const regex = asString(filter.urlRegex);
    const result = regexToWildcard(regex);
    if (!result.ok) {
      note(`skipped include filter ${JSON.stringify(regex)}: ${result.reason}`);
    } else if ('matchesAll' in result) {
      matchesAll ||= asBoolean(filter.enabled, true);
    } else {
      converted.push(
        createUrlFilter('include', {
          pattern: result.pattern,
          enabled: asBoolean(filter.enabled, true),
        }),
      );
    }
  }

  // A filter matching every URL makes the others redundant.
  return matchesAll ? [] : converted;
}

/** Legacy exclude regexes stay regexes, but now also skip lower-priority profiles. */
function convertExcludes(filters: JsonRecord[], note: (message: string) => void): UrlFilter[] {
  const converted: UrlFilter[] = [];

  for (const filter of filters) {
    const regex = asString(filter.urlRegex).trim();
    if (!isSupportedRegex(regex)) {
      note(`skipped exclude filter ${JSON.stringify(regex)}: not a supported regular expression`);
      continue;
    }
    converted.push(
      createUrlFilter('exclude', { pattern: regex, enabled: asBoolean(filter.enabled, true) }),
    );
  }

  if (converted.length > 0) {
    note('exclude filters now also skip lower-priority profiles');
  }
  return converted;
}
