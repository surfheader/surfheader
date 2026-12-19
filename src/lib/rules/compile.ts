import type { AppState, Profile } from '../profiles/types';
import { REQUEST_METHODS } from '../profiles/requestMethods';
import { RESOURCE_TYPES } from '../profiles/resourceTypes';
import { mergeCookies } from './cookies';
import { compileHeaders } from './headers';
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

/** Open tabs by window id, used to expand a profile's windows into tabs. */
export type WindowTabs = ReadonlyMap<number, readonly number[]>;

/**
 * Whether a profile can apply at all: a tab-limited profile needs a tab or
 * window left, and a timed profile must not have expired.
 */
function canApply(profile: Profile, now: number): boolean {
  const hasTabs =
    profile.tabIds === null || profile.tabIds.length > 0 || profile.windowIds.length > 0;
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
 * its windows. `null` means every tab.
 */
export function profileTabIds(profile: Profile, windowTabs: WindowTabs): number[] | null {
  if (profile.tabIds === null) return null;
  const fromWindows = profile.windowIds.flatMap((id) => windowTabs.get(id) ?? []);
  return [...new Set([...profile.tabIds, ...fromWindows])];
}

/**
 * Compiles app state into `declarativeNetRequest` session rules.
 *
 * Each active profile with applicable headers, cookies, or redirects gets a priority
 * band of two levels, higher for higher-precedence profiles (so the selected
 * profile wins conflicts). Every rule is limited to the profile's resource
 * types, request methods, initiating sites, and tabs (all by default).
 *
 * - `modifyHeaders` rules at the lower level: one matching every URL, or one
 *   per include pattern.
 * - `redirect` rules at the lower level, one per redirect. Each matches its own
 *   "from" pattern, so include patterns don't apply to them.
 * - `allow` rules at the upper level, one per exclude regex. The browser skips
 *   every rule below a matching `allow`, so an excluded URL skips this profile
 *   and all lower-priority ones.
 */
export function compileRules(
  state: AppState,
  now: number = Date.now(),
  windowTabs: WindowTabs = new Map(),
): DnrRule[] {
  const rules: DnrRule[] = [];
  const push = (rule: Omit<DnrRule, 'id'>) => rules.push({ id: rules.length + 1, ...rule });

  getActiveProfiles(state, now).forEach((profile, index) => {
    const tabIds = profileTabIds(profile, windowTabs);
    // Its windows may have no tabs listed yet; the browser rejects an empty list.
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
    if (!hasHeaders && redirects.length === 0) return;

    const modifyPriority = index * 2 + 1;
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
    if (hasHeaders) {
      const includes = getActivePatterns(profile.urlFilters, 'include');
      if (includes.length === 0) {
        push({ priority: modifyPriority, action, condition: scope });
      }
      for (const urlFilter of includes) {
        push({ priority: modifyPriority, action, condition: { ...scope, urlFilter } });
      }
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
