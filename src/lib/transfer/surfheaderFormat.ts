import {
  PROFILE_COLORS,
  createCookieRule,
  createHeaderRule,
  createProfile,
  createQueryParamRule,
  createRedirectRule,
  createSetCookieRule,
  createUrlFilter,
} from '../profiles/factories';
import { isRequestMethod } from '../profiles/requestMethods';
import { isResourceType } from '../profiles/resourceTypes';
import type { Profile, SameSite } from '../profiles/types';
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
import type { ImportResult } from './types';

export const EXPORT_FORMAT = 'surfheader';
export const EXPORT_VERSION = 1;

export interface SurfHeaderExport {
  format: typeof EXPORT_FORMAT;
  version: number;
  exportedAt: string;
  profiles: Profile[];
}

export function createExport(profiles: Profile[], now: Date = new Date()): SurfHeaderExport {
  return {
    format: EXPORT_FORMAT,
    version: EXPORT_VERSION,
    exportedAt: now.toISOString(),
    // Tab, window, and group ids are session-only, so exports keep a tab limit
    // but not the tabs, windows, or groups.
    profiles: profiles.map((p) =>
      p.tabIds === null ? p : { ...p, tabIds: [], windowIds: [], tabGroups: [] },
    ),
  };
}

export function serializeExport(profiles: Profile[], now?: Date): string {
  return JSON.stringify(createExport(profiles, now), null, 2);
}

export function isSurfHeaderExport(data: unknown): data is JsonRecord {
  return isRecord(data) && data.format === EXPORT_FORMAT;
}

/**
 * Reads a SurfHeader export. Every field is re-validated and every id is
 * regenerated, so a hand-edited or duplicated file can't corrupt state.
 */
export function parseSurfHeaderExport(data: JsonRecord): ImportResult | { error: string } {
  const version = typeof data.version === 'number' ? data.version : NaN;
  if (!(version >= 1 && version <= EXPORT_VERSION)) {
    return {
      error: `This file uses export version ${String(data.version)}, which this version of SurfHeader can't read.`,
    };
  }

  const profiles = asRecords(data.profiles).map((raw, index) => sanitizeProfile(raw, index));
  return { profiles, warnings: [] };
}

export interface SanitizeOptions {
  /** Keep valid ids instead of regenerating them, e.g. for profiles synced between devices. */
  keepIds?: boolean;
}

/** Re-validates one profile's fields, filling in defaults for anything missing or invalid. */
export function sanitizeProfile(
  raw: JsonRecord,
  index: number,
  { keepIds = false }: SanitizeOptions = {},
): Profile {
  const id = (record: JsonRecord) =>
    keepIds && typeof record.id === 'string' && record.id !== '' ? { id: record.id } : {};
  const toFilters = (list: unknown) =>
    asRecords(list)
      .filter((f) => f.type === 'include' || f.type === 'exclude')
      .map((f) =>
        createUrlFilter(f.type as 'include' | 'exclude', {
          ...id(f),
          enabled: asBoolean(f.enabled, true),
          pattern: asString(f.pattern),
        }),
      );
  const toRule = (rule: JsonRecord) =>
    createHeaderRule({
      ...id(rule),
      enabled: asBoolean(rule.enabled, true),
      name: asString(rule.name),
      value: asString(rule.value),
      comment: asString(rule.comment),
      append: asBoolean(rule.append, false),
      sendEmptyValue: asBoolean(rule.sendEmptyValue, false),
    });

  return createProfile(index, {
    ...id(raw),
    name: asString(raw.name).trim() || `Imported profile ${index + 1}`,
    shortTitle: asString(raw.shortTitle).trim().slice(0, 3) || String(index + 1),
    color: asHexColor(raw.color, PROFILE_COLORS[index % PROFILE_COLORS.length]!),
    alwaysOn: asBoolean(raw.alwaysOn, false),
    requestHeaders: asRecords(raw.requestHeaders).map(toRule),
    responseHeaders: asRecords(raw.responseHeaders).map(toRule),
    cookies: asRecords(raw.cookies).map((c) =>
      createCookieRule({
        ...id(c),
        enabled: asBoolean(c.enabled, true),
        name: asString(c.name),
        value: asString(c.value),
      }),
    ),
    setCookies: asRecords(raw.setCookies).map((c) =>
      createSetCookieRule({
        ...id(c),
        enabled: asBoolean(c.enabled, true),
        name: asString(c.name),
        value: asString(c.value),
        path: typeof c.path === 'string' ? c.path : '/',
        domain: asString(c.domain),
        maxAge: typeof c.maxAge === 'number' ? c.maxAge : null,
        secure: asBoolean(c.secure, false),
        httpOnly: asBoolean(c.httpOnly, false),
        sameSite: asSameSite(c.sameSite),
      }),
    ),
    urlFilters: toFilters(raw.urlFilters),
    initiatorFilters: toFilters(raw.initiatorFilters),
    redirects: asRecords(raw.redirects).map((r) =>
      createRedirectRule({
        ...id(r),
        enabled: asBoolean(r.enabled, true),
        from: asString(r.from),
        to: asString(r.to),
        regex: asBoolean(r.regex, false),
      }),
    ),
    queryParams: asRecords(raw.queryParams).map((q) =>
      createQueryParamRule({
        ...id(q),
        enabled: asBoolean(q.enabled, true),
        name: asString(q.name),
        value: asString(q.value),
        operation: q.operation === 'remove' ? 'remove' : 'set',
        onlyIfPresent: asBoolean(q.onlyIfPresent, false),
      }),
    ),
    resourceTypes: [...new Set(asStrings(raw.resourceTypes).filter(isResourceType))],
    requestMethods: [...new Set(asStrings(raw.requestMethods).filter(isRequestMethod))],
    // Tab ids only mean something in the session that exported them.
    tabIds: Array.isArray(raw.tabIds) ? [] : null,
    windowIds: [],
    tabGroups: [],
    activeUntil: asTimestamp(raw.activeUntil),
  });
}

const SAME_SITE: readonly SameSite[] = ['', 'Lax', 'Strict', 'None'];

function asSameSite(value: unknown): SameSite {
  return SAME_SITE.find((s) => s.toLowerCase() === asString(value).toLowerCase()) ?? '';
}
