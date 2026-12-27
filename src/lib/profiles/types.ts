import type { RequestMethod } from './requestMethods';
import type { ResourceType } from './resourceTypes';

/** A single header modification within a profile. */
export interface HeaderRule {
  id: string;
  enabled: boolean;
  name: string;
  value: string;
  comment: string;
  /** Append to an existing header instead of replacing it. */
  append: boolean;
  /**
   * An empty `value` removes the header by default. When true, the header is
   * sent with an empty value instead.
   */
  sendEmptyValue: boolean;
}

export type UrlFilterType = 'include' | 'exclude';

/**
 * Restricts which request URLs a profile applies to.
 *
 * - `include`: a wildcard pattern (`*` matches anything) matched anywhere in
 *   the URL. With no includes, the profile applies to every URL.
 * - `exclude`: an RE2 regular expression. Matching URLs skip this profile and
 *   every lower-priority active profile (a browser limitation).
 */
export interface UrlFilter {
  id: string;
  enabled: boolean;
  type: UrlFilterType;
  pattern: string;
}

/**
 * Sends matching requests to another URL. By default `from` is a URL prefix and
 * the rest of the URL is kept; with `regex`, `from` is an RE2 regex and `to`
 * can use `$1`-style capture groups.
 */
export interface RedirectRule {
  id: string;
  enabled: boolean;
  from: string;
  to: string;
  regex: boolean;
}

/** Whether a query parameter row sets its value or removes the parameter. */
export type QueryParamOperation = 'set' | 'remove';

/**
 * Changes one query parameter on matching request URLs. The browser redirects
 * the request to the changed URL, so the address bar shows it for pages.
 */
export interface QueryParamRule {
  id: string;
  enabled: boolean;
  name: string;
  /** Used when setting; an empty value sends `name=`. */
  value: string;
  operation: QueryParamOperation;
  /** When setting, only change the parameter if the URL already has it. */
  onlyIfPresent: boolean;
}

/**
 * A cookie added to matching requests, after any cookies the browser already
 * sends. It can't replace or remove a cookie the site set.
 */
export interface CookieRule {
  id: string;
  enabled: boolean;
  name: string;
  value: string;
}

export type SameSite = '' | 'Lax' | 'Strict' | 'None';

/**
 * A cookie added to matching responses as a `Set-Cookie` header, so the
 * browser saves it. It's added alongside any cookies the site sets.
 */
export interface SetCookieRule {
  id: string;
  enabled: boolean;
  name: string;
  value: string;
  /** Empty leaves the attribute out. */
  path: string;
  /** Empty leaves the attribute out, so the cookie is host-only. */
  domain: string;
  /** Lifetime in seconds, or `null` for a session cookie. */
  maxAge: number | null;
  secure: boolean;
  httpOnly: boolean;
  /** Empty leaves the attribute out, so the browser's default applies. */
  sameSite: SameSite;
}

/**
 * A tab group a profile applies to. Group ids only last for a browser session,
 * so a named group is found again by its title after a restart (`id` is -1
 * until then). Unnamed groups are forgotten on restart.
 */
export interface TabGroupRef {
  id: number;
  title: string;
}

export interface Profile {
  id: string;
  name: string;
  /** Up to a few characters shown in the badge and profile list. */
  shortTitle: string;
  /** Hex color used for the badge and profile accent. */
  color: string;
  /** Apply this profile even when it isn't the selected one. */
  alwaysOn: boolean;
  requestHeaders: HeaderRule[];
  responseHeaders: HeaderRule[];
  cookies: CookieRule[];
  setCookies: SetCookieRule[];
  urlFilters: UrlFilter[];
  /**
   * Sites whose requests this profile applies to (`include`) or skips
   * (`exclude`), by the initiator's domain and its subdomains. Each `pattern`
   * is a domain. With no includes, requests from any site match.
   */
  initiatorFilters: UrlFilter[];
  redirects: RedirectRule[];
  queryParams: QueryParamRule[];
  /** Request types this profile applies to. Empty means every type. */
  resourceTypes: ResourceType[];
  /** Request methods this profile applies to. Empty means every method. */
  requestMethods: RequestMethod[];
  /**
   * Tabs this profile is limited to, or `null` for every tab. Tab ids only last
   * for a browser session, so closed tabs are pruned. When limited, the profile
   * also applies to every tab in `windowIds` and `tabGroups`; with none of
   * them, it applies nowhere until one is added.
   */
  tabIds: number[] | null;
  /**
   * Windows whose tabs this profile applies to, when it's limited to tabs
   * (`tabIds` isn't `null`). Window ids only last for a browser session, so
   * closed windows are pruned.
   */
  windowIds: number[];
  /**
   * Tab groups whose tabs this profile applies to, when it's limited to tabs
   * (`tabIds` isn't `null`).
   */
  tabGroups: TabGroupRef[];
  /**
   * When this profile turns off (epoch ms), or `null` for no time limit. Once
   * the time passes the profile applies nowhere until the limit is changed.
   */
  activeUntil: number | null;
}

export interface AppState {
  profiles: Profile[];
  selectedProfileId: string;
  /** When true, no modifications are applied. */
  paused: boolean;
}
