import type { AppState, Profile } from '../profiles/types';
import { REQUEST_METHODS } from '../profiles/requestMethods';
import { RESOURCE_TYPES } from '../profiles/resourceTypes';
import { mergeCookies } from './cookies';
import { compileHeaders } from './headers';
import { compileQueryParams } from './queryParams';
import { getActiveRedirects } from './redirects';
import { mergeSetCookies } from './setCookies';
import type { DnrRule, ResourceType } from './types';
import { getActiveInitiators } from './initiators';
import { getActivePatterns } from './urlFilters';

/**
 * Every resource type both browsers support. Listing them explicitly matters:
 * a condition without resource types skips top-level page loads (`main_frame`).
 */
export const ALL_RESOURCE_TYPES: ResourceType[] = RESOURCE_TYPES.map((t) => t.value);

/** The profile's chosen resource types, or every type when none are chosen. */
function profileResourceTypes(profile: Profile): ResourceType[] {
  const chosen = profile.resourceTypes;
  return chosen.length > 0
    ? ALL_RESOURCE_TYPES.filter((t) => chosen.includes(t))
    : ALL_RESOURCE_TYPES;
}

/** Open tabs by window and group, used to expand a profile's windows and groups into tabs. */
export interface TabScope {
  /** Open tabs by window id. */
  windowTabs: ReadonlyMap<number, readonly number[]>;
  /** Grouped tabs by tab group id. */
  groupTabs: ReadonlyMap<number, readonly number[]>;
  /** Open tab groups' titles by id, if the browser shared them. */
  groupTitles: ReadonlyMap<number, string>;
}

export const EMPTY_TAB_SCOPE: TabScope = {
  windowTabs: new Map(),
  groupTabs: new Map(),
  groupTitles: new Map(),
};

/**
 * Whether a profile can apply at all: a tab-limited profile needs a tab or
 * window left, and a timed profile must not have expired.
 */
function canApply(profile: Profile, now: number): boolean {
  const hasTabs =
    profile.tabIds === null ||
    profile.tabIds.length > 0 ||
    profile.windowIds.length > 0 ||
    profile.tabGroups.length > 0;
  return hasTabs && !isExpired(profile, now);
}

export function isExpired(profile: Profile, now: number = Date.now()): boolean {
  return profile.activeUntil !== null && profile.activeUntil <= now;
}

/** The next time a profile's time limit runs out, so rules can be refreshed then. */
export function getNextExpiry(state: AppState, now: number = Date.now()): number | null {
  const upcoming = state.profiles
    .map((p) => p.activeUntil)
    .filter((t): t is number => t !== null && t > now);
  return upcoming.length > 0 ? Math.min(...upcoming) : null;
}

/**
 * Profiles that currently apply, lowest precedence first. The selected profile
 * comes last so it takes precedence over always-on profiles.
 */
export function getActiveProfiles(state: AppState, now: number = Date.now()): Profile[] {
  if (state.paused) return [];
  const alwaysOn = state.profiles.filter((p) => p.alwaysOn && p.id !== state.selectedProfileId);
  const selected = state.profiles.find((p) => p.id === state.selectedProfileId);
  return (selected ? [...alwaysOn, selected] : alwaysOn).filter((p) => canApply(p, now));
}

/**
 * The tabs a tab-limited profile applies to: its own tabs plus every open tab in
 * its windows and groups. A group matches by id, or by title if it has one, so
 * it's found again after a restart. `null` means every tab.
 */
export function profileTabIds(profile: Profile, scope: TabScope): number[] | null {
  if (profile.tabIds === null) return null;
  const fromWindows = profile.windowIds.flatMap((id) => scope.windowTabs.get(id) ?? []);
  const groupIds = new Set<number>();
  for (const ref of profile.tabGroups) {
    if (scope.groupTabs.has(ref.id)) groupIds.add(ref.id);
    if (ref.title === '') continue;
    for (const [id, title] of scope.groupTitles) if (title === ref.title) groupIds.add(id);
  }
  const fromGroups = [...groupIds].flatMap((id) => scope.groupTabs.get(id) ?? []);
  return [...new Set([...profile.tabIds, ...fromWindows, ...fromGroups])];
}

/**
 * Compiles app state into `declarativeNetRequest` session rules.
 *
 * Each active profile with applicable headers, cookies, redirects, or query
 * parameter changes gets a priority band of three levels, higher for
 * higher-precedence profiles (so the selected profile wins conflicts). Every
 * rule is limited to the profile's resource types, request methods,
 * initiating sites, and tabs (all by default).
 *
 * - Query parameter `redirect` rules at the lowest level: one matching every
 *   URL, or one per include pattern. A request gets one redirect at a time, so
 *   a URL redirect goes first and the query change applies to the new request.
 * - `modifyHeaders` rules at the middle level: one matching every URL, or one
 *   per include pattern.
 * - URL `redirect` rules at the middle level, one per redirect. Each matches
 *   its own "from" pattern, so include patterns don't apply to them.
 * - `allow` rules at the top level, one per exclude regex. The browser skips
 *   every rule below a matching `allow`, so an excluded URL skips this profile
 *   and all lower-priority ones.
 */
export function compileRules(
  state: AppState,
  now: number = Date.now(),
  tabScope: TabScope = EMPTY_TAB_SCOPE,
): DnrRule[] {
  const rules: DnrRule[] = [];
  const push = (rule: Omit<DnrRule, 'id'>) => rules.push({ id: rules.length + 1, ...rule });

  getActiveProfiles(state, now).forEach((profile, index) => {
    const tabIds = profileTabIds(profile, tabScope);
    // Its windows and groups may have no tabs; the browser rejects an empty list.
    if (tabIds?.length === 0) return;
    const requestHeaders = mergeCookies(
      compileHeaders(profile.requestHeaders, 'request'),
      profile.cookies,
    );
    const responseHeaders = mergeSetCookies(
      compileHeaders(profile.responseHeaders, 'response'),
      profile.setCookies,
    );
    const hasHeaders = requestHeaders.length > 0 || responseHeaders.length > 0;
    const redirects = getActiveRedirects(profile.redirects);
    const queryTransform = compileQueryParams(profile.queryParams);
    if (!hasHeaders && redirects.length === 0 && !queryTransform) return;

    const queryPriority = index * 3 + 1;
    const modifyPriority = queryPriority + 1;
    const action = {
      type: 'modifyHeaders' as const,
      ...(requestHeaders.length > 0 && { requestHeaders }),
      ...(responseHeaders.length > 0 && { responseHeaders }),
    };

    const initiators = getActiveInitiators(profile.initiatorFilters, 'include');
    const excludedInitiators = getActiveInitiators(profile.initiatorFilters, 'exclude');
    const scope = {
      resourceTypes: profileResourceTypes(profile),
      ...(profile.requestMethods.length > 0 && {
        requestMethods: REQUEST_METHODS.map((m) => m.value).filter((m) =>
          profile.requestMethods.includes(m),
        ),
      }),
      ...(initiators.length > 0 && { initiatorDomains: initiators }),
      ...(excludedInitiators.length > 0 && { excludedInitiatorDomains: excludedInitiators }),
      ...(tabIds !== null && { tabIds }),
    };
    // One rule matching every URL, or one per include pattern.
    const includes = getActivePatterns(profile.urlFilters, 'include');
    const conditions =
      includes.length === 0 ? [scope] : includes.map((urlFilter) => ({ ...scope, urlFilter }));

    if (queryTransform) {
      for (const condition of conditions) {
        push({
          priority: queryPriority,
          action: { type: 'redirect', redirect: { transform: { queryTransform } } },
          condition,
        });
      }
    }

    if (hasHeaders) {
      for (const condition of conditions) push({ priority: modifyPriority, action, condition });
    }

    for (const { regexFilter, regexSubstitution } of redirects) {
      push({
        priority: modifyPriority,
        action: { type: 'redirect', redirect: { regexSubstitution } },
        condition: { ...scope, regexFilter },
      });
    }

    for (const regexFilter of getActivePatterns(profile.urlFilters, 'exclude')) {
      push({
        priority: modifyPriority + 1,
        action: { type: 'allow' },
        condition: { ...scope, regexFilter },
      });
    }
  });

  return rules;
}
