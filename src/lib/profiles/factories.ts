import type {
  AppState,
  CookieRule,
  HeaderRule,
  Profile,
  QueryParamRule,
  RedirectRule,
  SetCookieRule,
  UrlFilter,
  UrlFilterType,
} from './types';

/** Accent colors assigned to new profiles in rotation. */
export const PROFILE_COLORS = [
  '#0ea5e9', // sky
  '#8b5cf6', // violet
  '#10b981', // emerald
  '#f59e0b', // amber
  '#f43f5e', // rose
  '#14b8a6', // teal
] as const;

export function createId(): string {
  return crypto.randomUUID();
}

export function createHeaderRule(overrides: Partial<HeaderRule> = {}): HeaderRule {
  return {
    id: createId(),
    enabled: true,
    name: '',
    value: '',
    comment: '',
    append: false,
    sendEmptyValue: false,
    ...overrides,
  };
}

export function createCookieRule(overrides: Partial<CookieRule> = {}): CookieRule {
  return { id: createId(), enabled: true, name: '', value: '', ...overrides };
}

export function createSetCookieRule(overrides: Partial<SetCookieRule> = {}): SetCookieRule {
  return {
    id: createId(),
    enabled: true,
    name: '',
    value: '',
    path: '/',
    domain: '',
    maxAge: null,
    secure: false,
    httpOnly: false,
    sameSite: '',
    ...overrides,
  };
}

export function createUrlFilter(
  type: UrlFilterType = 'include',
  overrides: Partial<UrlFilter> = {},
): UrlFilter {
  return {
    id: createId(),
    enabled: true,
    type,
    pattern: '',
    ...overrides,
  };
}

export function createRedirectRule(overrides: Partial<RedirectRule> = {}): RedirectRule {
  return { id: createId(), enabled: true, from: '', to: '', regex: false, ...overrides };
}

export function createQueryParamRule(overrides: Partial<QueryParamRule> = {}): QueryParamRule {
  return {
    id: createId(),
    enabled: true,
    name: '',
    value: '',
    operation: 'set',
    onlyIfPresent: false,
    ...overrides,
  };
}

/**
 * Creates a profile numbered after the existing ones, e.g. the third profile
 * is named "Profile 3" with short title "3" and the third accent color.
 */
export function createProfile(existingCount: number, overrides: Partial<Profile> = {}): Profile {
  const number = existingCount + 1;
  return {
    id: createId(),
    name: `Profile ${number}`,
    shortTitle: String(number),
    color: PROFILE_COLORS[existingCount % PROFILE_COLORS.length]!,
    alwaysOn: false,
    requestHeaders: [createHeaderRule()],
    responseHeaders: [],
    cookies: [],
    setCookies: [],
    urlFilters: [],
    initiatorFilters: [],
    redirects: [],
    queryParams: [],
    resourceTypes: [],
    requestMethods: [],
    tabIds: null,
    windowIds: [],
    tabGroups: [],
    activeUntil: null,
    ...overrides,
  };
}

export function createDefaultState(): AppState {
  const profile = createProfile(0);
  return {
    profiles: [profile],
    selectedProfileId: profile.id,
    paused: false,
  };
}
