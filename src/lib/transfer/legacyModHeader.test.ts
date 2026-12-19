import { describe, expect, it } from 'vitest';
import { PROFILE_COLORS } from '../profiles/factories';
import { convertLegacyModHeader, isLegacyModHeaderExport } from './legacyModHeader';

/** Synthetic export in the legacy ModHeader shape (not real user data). */
const legacyExport = [
  {
    title: 'Local dev',
    shortTitle: 'DEV',
    backgroundColor: '#1E88E5',
    textColor: '#ffffff',
    alwaysOn: true,
    version: 2,
    headers: [
      { enabled: true, name: 'Authorization', value: 'Bearer test-token', comment: 'dev token' },
      { enabled: false, name: 'X-Debug', value: '1', comment: '' },
      { enabled: true, name: 'Accept-Language', value: 'fr', comment: '', appendMode: 'comma' },
    ],
    respHeaders: [{ enabled: true, name: 'Access-Control-Allow-Origin', value: '*', comment: '' }],
    urlFilters: [
      { enabled: true, urlRegex: '.*://localhost:3000/.*', comment: '' },
      { enabled: true, urlRegex: '/api/(users|teams)', comment: '' },
    ],
    excludeUrlFilters: [{ enabled: true, urlRegex: '/health$', comment: '' }],
    cookieHeaders: [{ enabled: true, name: 'session', value: 'x' }],
    urlReplacements: [],
  },
];

describe('isLegacyModHeaderExport', () => {
  it('recognizes a list or a single legacy profile', () => {
    expect(isLegacyModHeaderExport(legacyExport)).toBe(true);
    expect(isLegacyModHeaderExport(legacyExport[0])).toBe(true);
  });

  it('rejects other shapes', () => {
    expect(isLegacyModHeaderExport({ format: 'surfheader' })).toBe(false);
    expect(isLegacyModHeaderExport([1, 2])).toBe(false);
    expect(isLegacyModHeaderExport('text')).toBe(false);
  });
});

describe('convertLegacyModHeader', () => {
  const { profiles, warnings } = convertLegacyModHeader(legacyExport);
  const [profile] = profiles;

  it('maps profile settings', () => {
    expect(profiles).toHaveLength(1);
    expect(profile).toMatchObject({
      name: 'Local dev',
      shortTitle: 'DEV',
      color: '#1e88e5',
      alwaysOn: true,
    });
  });

  it('maps request and response headers, including disabled ones and comments', () => {
    expect(profile!.requestHeaders).toMatchObject([
      { enabled: true, name: 'Authorization', value: 'Bearer test-token', comment: 'dev token' },
      { enabled: false, name: 'X-Debug', value: '1' },
      { name: 'Accept-Language', append: true },
    ]);
    expect(profile!.responseHeaders).toMatchObject([
      { name: 'Access-Control-Allow-Origin', value: '*', append: false },
    ]);
  });

  it('maps cookies', () => {
    expect(profile!.cookies).toMatchObject([{ enabled: true, name: 'session', value: 'x' }]);
  });

  it('converts include regexes to wildcards and keeps excludes as regexes', () => {
    expect(profile!.urlFilters).toMatchObject([
      { type: 'include', pattern: '*://localhost:3000/*', enabled: true },
      { type: 'exclude', pattern: '/health$', enabled: true },
    ]);
  });

  it('reports what it could not carry over', () => {
    expect(warnings).toEqual([
      '"Local dev": cookies are now added alongside the site\'s own instead of replacing them',
      '"Local dev": skipped include filter "/api/(users|teams)": "(" has no wildcard equivalent',
      '"Local dev": exclude filters now also skip lower-priority profiles',
    ]);
  });

  it('generates fresh, unique ids', () => {
    const ids = [
      profile!.id,
      ...profile!.requestHeaders.map((r) => r.id),
      ...profile!.urlFilters.map((f) => f.id),
    ];
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe('convertLegacyModHeader edge cases', () => {
  it('applies older profile-level append and empty-value settings to every header', () => {
    const [profile] = convertLegacyModHeader({
      title: 'Old',
      appendMode: 'true',
      sendEmptyHeader: true,
      headers: [{ name: 'X-A', value: '' }],
    }).profiles;
    expect(profile!.requestHeaders[0]).toMatchObject({ append: true, sendEmptyValue: true });
  });

  it('fills in missing names, short titles, and invalid colors', () => {
    const [profile] = convertLegacyModHeader([{ headers: [], backgroundColor: 'blue' }]).profiles;
    expect(profile).toMatchObject({
      name: 'Imported profile 1',
      shortTitle: '1',
      color: PROFILE_COLORS[0],
    });
  });

  it('drops redundant includes when one matches every URL', () => {
    const { profiles } = convertLegacyModHeader({
      title: 'All',
      urlFilters: [{ urlRegex: '.*' }, { urlRegex: 'example\\.com' }],
    });
    expect(profiles[0]!.urlFilters).toEqual([]);
  });

  it('skips unsupported exclude regexes and methods on exclude filters with notes', () => {
    const { profiles, warnings } = convertLegacyModHeader({
      title: 'P',
      excludeUrlFilters: [{ urlRegex: '^(?!https)', methods: ['GET'] }],
    });
    expect(profiles[0]!.urlFilters).toEqual([]);
    expect(profiles[0]!.requestMethods).toEqual([]);
    expect(warnings).toEqual([
      '"P": skipped exclude filter "^(?!https)": not a supported regular expression',
      '"P": dropped request methods on exclude filters (not supported)',
    ]);
  });

  it('limits the profile to the methods its include filters list', () => {
    const { profiles, warnings } = convertLegacyModHeader({
      title: 'P',
      urlFilters: [
        { urlRegex: 'a\\.test', methods: ['POST', 'PUT'] },
        { urlRegex: 'b\\.test', methods: ['PUT', 'POST'] },
        { urlRegex: 'c\\.test', enabled: false },
      ],
    });
    expect(profiles[0]!.requestMethods).toEqual(['post', 'put']);
    expect(warnings).toEqual([]);
  });

  it('notes when different filter methods combine or unknown methods are skipped', () => {
    const { profiles, warnings } = convertLegacyModHeader({
      title: 'P',
      urlFilters: [
        { urlRegex: 'a\\.test', methods: ['GET'] },
        { urlRegex: 'b\\.test', methods: ['DELETE', 'CONNECT'] },
      ],
    });
    expect(profiles[0]!.requestMethods).toEqual(['get', 'delete']);
    expect(warnings).toEqual([
      '"P": skipped unsupported request methods: CONNECT',
      '"P": request methods from URL filters now apply to the whole profile',
    ]);
  });

  it('drops filter methods when another enabled filter matches every method', () => {
    const { profiles, warnings } = convertLegacyModHeader({
      title: 'P',
      urlFilters: [{ urlRegex: 'a\\.test', methods: ['GET'] }, { urlRegex: 'b\\.test' }],
    });
    expect(profiles[0]!.requestMethods).toEqual([]);
    expect(warnings).toEqual([
      '"P": dropped request methods on URL filters, since other filters match every method',
    ]);
  });

  it('pluralizes skipped counts', () => {
    const { warnings } = convertLegacyModHeader({
      title: 'P',
      setCookieHeaders: [{ name: 'a' }, { name: 'b' }],
    });
    expect(warnings).toEqual(['"P": skipped 2 Set-Cookie modifications (not supported yet)']);
  });

  it('asks for tab groups and windows to be chosen again', () => {
    const { warnings } = convertLegacyModHeader({
      title: 'P',
      tabGroupFilters: [{ id: 1 }],
      windowFilters: [{ id: 2 }, { id: 3 }],
    });
    expect(warnings).toEqual([
      '"P": skipped 1 tab group filter (choose the groups again)',
      '"P": skipped 2 window filters (choose the windows again)',
    ]);
  });

  it('notes filters saved in the oldest format', () => {
    const { warnings } = convertLegacyModHeader({ title: 'Ancient', filters: [{ type: 'urls' }] });
    expect(warnings).toEqual(['"Ancient": skipped filters saved in an old ModHeader format']);
  });

  it('ignores non-object entries and fields of the wrong type', () => {
    const { profiles } = convertLegacyModHeader([
      'junk',
      { title: 42, headers: [{ name: 7, value: null, enabled: 'yes' }, 'junk'] },
    ]);
    expect(profiles).toHaveLength(1);
    expect(profiles[0]!.name).toBe('Imported profile 1');
    expect(profiles[0]!.requestHeaders).toMatchObject([{ name: '', value: '', enabled: true }]);
  });

  it('combines enabled resource filters and notes unsupported types', () => {
    const { profiles, warnings } = convertLegacyModHeader({
      title: 'P',
      resourceFilters: [
        { enabled: true, resourceType: ['main_frame', 'xmlhttprequest'] },
        { enabled: true, resourceType: ['xmlhttprequest', 'webtransport'] },
        { enabled: false, resourceType: ['image'] },
      ],
    });
    expect(profiles[0]!.resourceTypes).toEqual(['main_frame', 'xmlhttprequest']);
    expect(warnings).toEqual(['"P": skipped unsupported resource types: webtransport']);
  });

  it('keeps an enabled tab filter with no tabs, since legacy tab ids are stale', () => {
    const limited = convertLegacyModHeader({
      title: 'P',
      tabFilters: [{ enabled: true, tabId: 5 }],
    });
    expect(limited.profiles[0]!.tabIds).toEqual([]);
    expect(limited.warnings).toEqual(['"P": tab filter kept, but its tabs need choosing again']);

    const disabled = convertLegacyModHeader({
      title: 'Q',
      tabFilters: [{ enabled: false, tabId: 5 }],
    });
    expect(disabled.profiles[0]!.tabIds).toBeNull();
    expect(disabled.warnings).toEqual([]);
  });

  it('imports the earliest enabled auto-off timer', () => {
    const { profiles, warnings } = convertLegacyModHeader({
      title: 'P',
      timeFilters: [
        { enabled: true, expirationTimeMs: 2_000 },
        { enabled: true, expirationTimeMs: 1_500 },
        { enabled: false, expirationTimeMs: 1_000 },
      ],
    });
    expect(profiles[0]!.activeUntil).toBe(1_500);
    expect(warnings).toEqual([]);
    expect(convertLegacyModHeader({ title: 'Q' }).profiles[0]!.activeUntil).toBeNull();
  });

  it('imports URL replacements as regex redirects', () => {
    const { profiles, warnings } = convertLegacyModHeader({
      title: 'P',
      urlReplacements: [
        { enabled: true, name: '^https://prod\\.test/(.*)', value: 'http://localhost/$1' },
        { enabled: false, name: 'a', value: 'b' },
        { enabled: true, name: '(?!x)', value: 'c' },
      ],
    });
    expect(profiles[0]!.redirects).toMatchObject([
      { enabled: true, from: '^https://prod\\.test/(.*)', to: 'http://localhost/$1', regex: true },
      { enabled: false, from: 'a', to: 'b', regex: true },
    ]);
    expect(warnings).toEqual([
      '"P": skipped redirect "(?!x)": not a supported regular expression',
      '"P": redirects now also apply to requests other than page loads',
    ]);
  });

  it('imports CSP directives as one policy that replaces the page policy', () => {
    const { profiles, warnings } = convertLegacyModHeader({
      title: 'P',
      respHeaders: [{ name: 'X-A', value: '1' }],
      cspHeaders: [
        { enabled: true, name: 'script-src', value: "'self' 'unsafe-eval'" },
        { enabled: false, name: 'img-src', value: '*' },
        { enabled: true, name: 'upgrade-insecure-requests', value: '' },
        { enabled: true, name: ' ', value: 'junk' },
      ],
    });
    expect(profiles[0]!.responseHeaders).toMatchObject([
      { name: 'X-A' },
      {
        enabled: true,
        name: 'Content-Security-Policy',
        value: "script-src 'self' 'unsafe-eval'; upgrade-insecure-requests",
      },
    ]);
    expect(warnings).toEqual(['"P": CSP directives now replace the page\'s whole policy']);
  });

  it('keeps disabled CSP directives as a disabled policy', () => {
    const { profiles } = convertLegacyModHeader({
      title: 'P',
      cspHeaders: [{ enabled: false, name: 'img-src', value: '*' }],
    });
    expect(profiles[0]!.responseHeaders).toMatchObject([
      { enabled: false, name: 'Content-Security-Policy', value: 'img-src *' },
    ]);
  });
});
