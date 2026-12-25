import { describe, expect, it } from 'vitest';
import {
  createCookieRule,
  createHeaderRule,
  createProfile,
  createQueryParamRule,
  createRedirectRule,
  createSetCookieRule,
  createUrlFilter,
} from '../profiles/factories';
import type { AppState, Profile } from '../profiles/types';
import {
  ALL_RESOURCE_TYPES,
  EMPTY_TAB_SCOPE,
  compileRules,
  getActiveProfiles,
  getNextExpiry,
  isExpired,
  type TabScope,
} from './compile';

function scopeWith(overrides: Partial<TabScope>): TabScope {
  return { ...EMPTY_TAB_SCOPE, ...overrides };
}

function profileWith(index: number, overrides: Partial<Profile> = {}): Profile {
  return createProfile(index, {
    requestHeaders: [createHeaderRule({ name: `X-Profile-${index + 1}`, value: 'on' })],
    ...overrides,
  });
}

function stateWith(profiles: Profile[], overrides: Partial<AppState> = {}): AppState {
  return { profiles, selectedProfileId: profiles[0]!.id, paused: false, ...overrides };
}

describe('getActiveProfiles', () => {
  it('returns nothing when paused', () => {
    expect(getActiveProfiles(stateWith([profileWith(0)], { paused: true }))).toEqual([]);
  });

  it('returns always-on profiles first and the selected profile last', () => {
    const a = profileWith(0, { alwaysOn: true });
    const b = profileWith(1);
    const c = profileWith(2, { alwaysOn: true });
    const active = getActiveProfiles(stateWith([a, b, c], { selectedProfileId: b.id }));
    expect(active.map((p) => p.id)).toEqual([a.id, c.id, b.id]);
  });

  it('does not duplicate a selected profile that is also always-on', () => {
    const a = profileWith(0, { alwaysOn: true });
    expect(getActiveProfiles(stateWith([a]))).toEqual([a]);
  });

  it('ignores unselected profiles that are not always-on', () => {
    const a = profileWith(0);
    const b = profileWith(1);
    expect(getActiveProfiles(stateWith([a, b])).map((p) => p.id)).toEqual([a.id]);
  });
});

describe('compileRules', () => {
  it('compiles the selected profile into one modifyHeaders rule for all resource types', () => {
    const profile = profileWith(0, {
      responseHeaders: [createHeaderRule({ name: 'X-Frame-Options' })],
    });
    expect(compileRules(stateWith([profile]))).toEqual([
      {
        id: 1,
        priority: 2,
        action: {
          type: 'modifyHeaders',
          requestHeaders: [{ header: 'X-Profile-1', operation: 'set', value: 'on' }],
          responseHeaders: [{ header: 'X-Frame-Options', operation: 'remove' }],
        },
        condition: { resourceTypes: ALL_RESOURCE_TYPES },
      },
    ]);
  });

  it('includes top-level page loads', () => {
    const [rule] = compileRules(stateWith([profileWith(0)]));
    expect(rule!.condition.resourceTypes).toContain('main_frame');
  });

  it('omits empty header lists from the action', () => {
    const [rule] = compileRules(stateWith([profileWith(0)]));
    expect(rule!.action).not.toHaveProperty('responseHeaders');
  });

  it('returns no rules when paused', () => {
    expect(compileRules(stateWith([profileWith(0)], { paused: true }))).toEqual([]);
  });

  it('skips profiles with no applicable headers', () => {
    const empty = createProfile(0);
    expect(compileRules(stateWith([empty]))).toEqual([]);
  });

  it('gives the selected profile the highest priority', () => {
    const always = profileWith(0, { alwaysOn: true });
    const selected = profileWith(1);
    const rules = compileRules(stateWith([always, selected], { selectedProfileId: selected.id }));

    const byHeader = Object.fromEntries(
      rules.map((r) => [
        r.action.type === 'modifyHeaders' ? r.action.requestHeaders![0]!.header : '',
        r.priority,
      ]),
    );
    expect(byHeader['X-Profile-2']).toBeGreaterThan(byHeader['X-Profile-1']!);
  });

  it('assigns sequential ids starting at 1, skipping empty profiles', () => {
    const a = profileWith(0, { alwaysOn: true });
    const empty = createProfile(1, { alwaysOn: true });
    const c = profileWith(2);
    const rules = compileRules(stateWith([a, empty, c], { selectedProfileId: c.id }));
    expect(rules.map((r) => r.id)).toEqual([1, 2]);
  });
});

describe('compileRules with URL filters', () => {
  it('creates one modifyHeaders rule per include pattern', () => {
    const profile = profileWith(0, {
      urlFilters: [
        createUrlFilter('include', { pattern: '*://localhost:3000/*' }),
        createUrlFilter('include', { pattern: '||api.example.test^' }),
      ],
    });
    const rules = compileRules(stateWith([profile]));

    expect(rules.map((r) => r.condition.urlFilter)).toEqual([
      '*://localhost:3000/*',
      '||api.example.test^',
    ]);
    expect(rules.every((r) => r.action.type === 'modifyHeaders' && r.priority === 2)).toBe(true);
    expect(rules.map((r) => r.id)).toEqual([1, 2]);
  });

  it('matches every URL when all include filters are disabled or invalid', () => {
    const profile = profileWith(0, {
      urlFilters: [
        createUrlFilter('include', { pattern: 'off', enabled: false }),
        createUrlFilter('include', { pattern: 'has space' }),
      ],
    });
    const [rule, ...rest] = compileRules(stateWith([profile]));

    expect(rest).toEqual([]);
    expect(rule!.condition).toEqual({ resourceTypes: ALL_RESOURCE_TYPES });
  });

  it('adds an allow rule per exclude regex just above the profile', () => {
    const profile = profileWith(0, {
      urlFilters: [createUrlFilter('exclude', { pattern: '/health$' })],
    });
    const [modify, allow] = compileRules(stateWith([profile]));

    expect(modify).toMatchObject({ priority: 2, action: { type: 'modifyHeaders' } });
    expect(allow).toEqual({
      id: 2,
      priority: 3,
      action: { type: 'allow' },
      condition: { resourceTypes: ALL_RESOURCE_TYPES, regexFilter: '/health$' },
    });
  });

  it('places excludes so they skip lower-priority profiles but not higher ones', () => {
    const always = profileWith(0, { alwaysOn: true });
    const selected = profileWith(1, {
      urlFilters: [createUrlFilter('exclude', { pattern: '^https://prod\\.' })],
    });
    const rules = compileRules(stateWith([always, selected], { selectedProfileId: selected.id }));

    const allow = rules.find((r) => r.action.type === 'allow')!;
    const modifyPriorities = rules
      .filter((r) => r.action.type === 'modifyHeaders')
      .map((r) => r.priority);
    // Both profiles' modify rules sit below the selected profile's allow rule.
    expect(modifyPriorities.every((p) => p < allow.priority)).toBe(true);
  });

  it("doesn't let a lower-priority profile's exclude skip the selected profile", () => {
    const always = profileWith(0, {
      alwaysOn: true,
      urlFilters: [createUrlFilter('exclude', { pattern: '^https://prod\\.' })],
    });
    const selected = profileWith(1);
    const rules = compileRules(stateWith([always, selected], { selectedProfileId: selected.id }));

    const allow = rules.find((r) => r.action.type === 'allow')!;
    const selectedRule = rules.find(
      (r) =>
        r.action.type === 'modifyHeaders' && r.action.requestHeaders![0]!.header === 'X-Profile-2',
    )!;
    expect(selectedRule.priority).toBeGreaterThan(allow.priority);
  });

  it('skips disabled and unsupported exclude patterns', () => {
    const profile = profileWith(0, {
      urlFilters: [
        createUrlFilter('exclude', { pattern: '/off$', enabled: false }),
        createUrlFilter('exclude', { pattern: '^(?!https)' }),
      ],
    });
    expect(compileRules(stateWith([profile])).map((r) => r.action.type)).toEqual(['modifyHeaders']);
  });

  it('ignores filters on profiles with no applicable headers', () => {
    const empty = createProfile(0, {
      urlFilters: [createUrlFilter('exclude', { pattern: '/health$' })],
    });
    expect(compileRules(stateWith([empty]))).toEqual([]);
  });
});

describe('compileRules with initiating sites', () => {
  it('limits every rule to requests from included sites and skips excluded ones', () => {
    const profile = profileWith(0, {
      initiatorFilters: [
        createUrlFilter('include', { pattern: 'App.example.com' }),
        createUrlFilter('include', { pattern: 'not a domain' }),
        createUrlFilter('exclude', { pattern: 'ads.example.com' }),
      ],
      redirects: [createRedirectRule({ from: 'https://a.test/', to: 'https://b.test/' })],
    });
    const rules = compileRules(stateWith([profile]));

    expect(rules).toHaveLength(2);
    for (const rule of rules) {
      expect(rule.condition.initiatorDomains).toEqual(['app.example.com']);
      expect(rule.condition.excludedInitiatorDomains).toEqual(['ads.example.com']);
    }
  });

  it('leaves initiators out when none apply', () => {
    const profile = profileWith(0, {
      initiatorFilters: [createUrlFilter('include', { pattern: 'a.test', enabled: false })],
    });
    const [rule] = compileRules(stateWith([profile]));
    expect(rule!.condition).not.toHaveProperty('initiatorDomains');
    expect(rule!.condition).not.toHaveProperty('excludedInitiatorDomains');
  });
});

describe('compileRules with request methods', () => {
  it('limits every rule, including excludes and redirects, to the chosen methods', () => {
    const profile = profileWith(0, {
      requestMethods: ['put', 'post'],
      urlFilters: [createUrlFilter('exclude', { pattern: '/health$' })],
      redirects: [createRedirectRule({ from: 'https://a.test/', to: 'https://b.test/' })],
    });
    const rules = compileRules(stateWith([profile]));

    expect(rules).toHaveLength(3);
    for (const rule of rules) {
      expect(rule.condition.requestMethods).toEqual(['post', 'put']);
    }
  });

  it('leaves methods out when none are chosen, so every method matches', () => {
    const [rule] = compileRules(stateWith([profileWith(0, { requestMethods: [] })]));
    expect(rule!.condition).not.toHaveProperty('requestMethods');
  });
});

describe('compileRules with resource types', () => {
  it('limits every rule, including excludes, to the chosen types', () => {
    const profile = profileWith(0, {
      resourceTypes: ['script', 'xmlhttprequest'],
      urlFilters: [
        createUrlFilter('include', { pattern: 'a.test' }),
        createUrlFilter('exclude', { pattern: '/health$' }),
      ],
    });
    const rules = compileRules(stateWith([profile]));

    expect(rules).toHaveLength(2);
    for (const rule of rules) {
      expect(rule.condition.resourceTypes).toEqual(['xmlhttprequest', 'script']);
    }
  });

  it('applies to every type when none are chosen', () => {
    const [rule] = compileRules(stateWith([profileWith(0, { resourceTypes: [] })]));
    expect(rule!.condition.resourceTypes).toEqual(ALL_RESOURCE_TYPES);
    expect(ALL_RESOURCE_TYPES).toContain('main_frame');
  });

  it('keeps each profile to its own types', () => {
    const a = profileWith(0, { alwaysOn: true, resourceTypes: ['image'] });
    const b = profileWith(1);
    const rules = compileRules(stateWith([a, b], { selectedProfileId: b.id }));
    expect(rules.map((r) => r.condition.resourceTypes)).toEqual([['image'], ALL_RESOURCE_TYPES]);
  });
});

describe('compileRules with tab filters', () => {
  it('limits every rule to the chosen tabs', () => {
    const profile = profileWith(0, {
      tabIds: [4, 9],
      urlFilters: [createUrlFilter('exclude', { pattern: '/health$' })],
    });
    const rules = compileRules(stateWith([profile]));
    expect(rules.map((r) => r.condition.tabIds)).toEqual([
      [4, 9],
      [4, 9],
    ]);
  });

  it('leaves out tabIds when the profile applies to every tab', () => {
    const [rule] = compileRules(stateWith([profileWith(0)]));
    expect(rule!.condition).not.toHaveProperty('tabIds');
  });

  it("drops a tab-limited profile with no tabs, and doesn't count it", () => {
    const a = profileWith(0, { alwaysOn: true, tabIds: [] });
    const b = profileWith(1);
    const state = stateWith([a, b], { selectedProfileId: b.id });
    expect(getActiveProfiles(state).map((p) => p.id)).toEqual([b.id]);
    expect(compileRules(state)).toHaveLength(1);
  });

  it("adds the tabs in the profile's windows, once each", () => {
    const profile = profileWith(0, { tabIds: [4], windowIds: [1, 2] });
    const windowTabs = new Map([
      [1, [4, 5]],
      [2, [6]],
      [3, [7]],
    ]);
    const [rule] = compileRules(stateWith([profile]), Date.now(), scopeWith({ windowTabs }));
    expect(rule!.condition.tabIds).toEqual([4, 5, 6]);
  });

  it('applies a profile limited only to windows, and skips it until their tabs are known', () => {
    const profile = profileWith(0, { tabIds: [], windowIds: [1] });
    const state = stateWith([profile]);
    expect(getActiveProfiles(state)).toHaveLength(1);
    expect(
      compileRules(state, Date.now(), scopeWith({ windowTabs: new Map([[1, [8]]]) }))[0]!.condition
        .tabIds,
    ).toEqual([8]);
    expect(compileRules(state)).toEqual([]);
  });

  it("adds the tabs in the profile's groups, matching by id or by title", () => {
    const profile = profileWith(0, {
      tabIds: [],
      tabGroups: [
        { id: 10, title: 'Old name' },
        { id: -1, title: 'Work' },
        { id: 99, title: '' },
      ],
    });
    const scope = scopeWith({
      groupTabs: new Map([
        [10, [1]],
        [20, [2, 3]],
        [30, [4]],
        [40, [5]],
      ]),
      groupTitles: new Map([
        [10, 'Renamed'],
        [20, 'Work'],
        [30, 'Work'],
        [40, ''],
      ]),
    });
    const [rule] = compileRules(stateWith([profile]), Date.now(), scope);
    expect(rule!.condition.tabIds).toEqual([1, 2, 3, 4]);
  });

  it('ignores windows when the profile applies to every tab', () => {
    const profile = profileWith(0, { windowIds: [1] });
    const [rule] = compileRules(
      stateWith([profile]),
      Date.now(),
      scopeWith({ windowTabs: new Map([[1, [8]]]) }),
    );
    expect(rule!.condition).not.toHaveProperty('tabIds');
  });
});

describe('time limits', () => {
  const NOW = 1_000_000;

  it('applies a profile until its time limit, then drops it', () => {
    const profile = profileWith(0, { activeUntil: NOW + 1 });
    expect(compileRules(stateWith([profile]), NOW)).toHaveLength(1);
    expect(compileRules(stateWith([profile]), NOW + 1)).toEqual([]);
    expect(isExpired(profile, NOW + 1)).toBe(true);
    expect(isExpired(profileWith(0), NOW)).toBe(false);
  });

  it('finds the next upcoming expiry across profiles', () => {
    const state = stateWith([
      profileWith(0, { activeUntil: NOW - 5 }),
      profileWith(1, { activeUntil: NOW + 300 }),
      profileWith(2, { activeUntil: NOW + 100 }),
      profileWith(3),
    ]);
    expect(getNextExpiry(state, NOW)).toBe(NOW + 100);
    expect(getNextExpiry(stateWith([profileWith(0)]), NOW)).toBeNull();
  });
});

describe('compileRules with redirects', () => {
  const redirect = createRedirectRule({ from: 'https://a.test', to: 'http://localhost' });

  it('compiles redirects in the profile band, scoped by its filters but not includes', () => {
    const profile = profileWith(0, {
      requestHeaders: [],
      redirects: [redirect],
      resourceTypes: ['xmlhttprequest'],
      tabIds: [3],
      urlFilters: [
        createUrlFilter('include', { pattern: 'only.test' }),
        createUrlFilter('exclude', { pattern: '/health$' }),
      ],
    });
    expect(compileRules(stateWith([profile]))).toEqual([
      {
        id: 1,
        priority: 2,
        action: { type: 'redirect', redirect: { regexSubstitution: 'http://localhost\\1' } },
        condition: {
          resourceTypes: ['xmlhttprequest'],
          tabIds: [3],
          regexFilter: '^https://a\\.test(.*)$',
        },
      },
      {
        id: 2,
        priority: 3,
        action: { type: 'allow' },
        condition: { resourceTypes: ['xmlhttprequest'], tabIds: [3], regexFilter: '/health$' },
      },
    ]);
  });

  it('compiles headers and redirects side by side', () => {
    const rules = compileRules(stateWith([profileWith(0, { redirects: [redirect] })]));
    expect(rules.map((r) => r.action.type)).toEqual(['modifyHeaders', 'redirect']);
  });
});

describe('compileRules with cookies', () => {
  it('appends cookies to the Cookie header, even with no header rows', () => {
    const profile = profileWith(0, {
      requestHeaders: [],
      cookies: [createCookieRule({ name: 'a', value: '1' })],
    });
    expect(compileRules(stateWith([profile]))[0]!.action).toEqual({
      type: 'modifyHeaders',
      requestHeaders: [{ header: 'Cookie', operation: 'append', value: 'a=1' }],
    });
  });
});

describe('compileRules with cookies to set', () => {
  it('appends a Set-Cookie response header per cookie, even with no header rows', () => {
    const profile = profileWith(0, {
      requestHeaders: [],
      setCookies: [
        createSetCookieRule({ name: 'a', value: '1' }),
        createSetCookieRule({ name: 'b', value: '2', path: '', httpOnly: true }),
      ],
    });
    expect(compileRules(stateWith([profile]))[0]!.action).toEqual({
      type: 'modifyHeaders',
      responseHeaders: [
        { header: 'Set-Cookie', operation: 'append', value: 'a=1; Path=/' },
        { header: 'Set-Cookie', operation: 'append', value: 'b=2; HttpOnly' },
      ],
    });
  });
});

describe('compileRules with query parameters', () => {
  const debug = createQueryParamRule({ name: 'debug', value: '1' });
  const queryTransform = { addOrReplaceParams: [{ key: 'debug', value: '1' }] };

  it('compiles one redirect per include, below headers and URL redirects', () => {
    const profile = profileWith(0, {
      queryParams: [debug],
      redirects: [createRedirectRule({ from: 'https://a.test', to: 'http://localhost' })],
      urlFilters: [
        createUrlFilter('include', { pattern: 'one.test' }),
        createUrlFilter('include', { pattern: 'two.test' }),
      ],
    });
    const rules = compileRules(stateWith([profile]));
    const query = rules.filter(
      (r) => r.action.type === 'redirect' && 'transform' in r.action.redirect,
    );

    expect(query).toEqual([
      {
        id: 1,
        priority: 1,
        action: { type: 'redirect', redirect: { transform: { queryTransform } } },
        condition: { resourceTypes: ALL_RESOURCE_TYPES, urlFilter: 'one.test' },
      },
      {
        id: 2,
        priority: 1,
        action: { type: 'redirect', redirect: { transform: { queryTransform } } },
        condition: { resourceTypes: ALL_RESOURCE_TYPES, urlFilter: 'two.test' },
      },
    ]);
    expect(rules.filter((r) => r.priority === 2).map((r) => r.action.type)).toEqual([
      'modifyHeaders',
      'modifyHeaders',
      'redirect',
    ]);
  });

  it('compiles a profile with only query parameters, scoped by its filters', () => {
    const profile = profileWith(0, {
      requestHeaders: [],
      queryParams: [debug],
      requestMethods: ['get'],
      tabIds: [4],
    });
    expect(compileRules(stateWith([profile]))).toEqual([
      {
        id: 1,
        priority: 1,
        action: { type: 'redirect', redirect: { transform: { queryTransform } } },
        condition: { resourceTypes: ALL_RESOURCE_TYPES, requestMethods: ['get'], tabIds: [4] },
      },
    ]);
  });

  it('skips a profile whose query parameter rows are all inactive', () => {
    const profile = profileWith(0, {
      requestHeaders: [],
      queryParams: [createQueryParamRule({ name: 'x', enabled: false })],
    });
    expect(compileRules(stateWith([profile]))).toEqual([]);
  });
});
