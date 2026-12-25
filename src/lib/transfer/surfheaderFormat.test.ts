import { describe, expect, it } from 'vitest';
import { createHeaderRule, createProfile, createUrlFilter } from '../profiles/factories';
import { createExport, parseSurfHeaderExport, serializeExport } from './surfheaderFormat';

const profile = createProfile(0, {
  name: 'Staging',
  shortTitle: 'STG',
  color: '#8b5cf6',
  alwaysOn: true,
  requestHeaders: [createHeaderRule({ name: 'X-Env', value: 'staging', append: true })],
  responseHeaders: [createHeaderRule({ name: 'X-Frame-Options', sendEmptyValue: true })],
  urlFilters: [
    createUrlFilter('include', { pattern: '*://staging.test/*' }),
    createUrlFilter('exclude', { pattern: '/health$', enabled: false }),
  ],
});

describe('createExport', () => {
  it('wraps profiles with the format, version, and timestamp', () => {
    expect(createExport([profile], new Date('2026-12-05T12:00:00Z'))).toEqual({
      format: 'surfheader',
      version: 1,
      exportedAt: '2026-12-05T12:00:00.000Z',
      profiles: [profile],
    });
  });
});

describe('parseSurfHeaderExport', () => {
  it('round-trips profiles with fresh ids', () => {
    const data = JSON.parse(serializeExport([profile]));
    const result = parseSurfHeaderExport(data);
    if ('error' in result) throw new Error(result.error);

    const [imported] = result.profiles;
    const strip = (p: typeof profile) => ({
      ...p,
      id: '',
      requestHeaders: p.requestHeaders.map((r) => ({ ...r, id: '' })),
      responseHeaders: p.responseHeaders.map((r) => ({ ...r, id: '' })),
      urlFilters: p.urlFilters.map((f) => ({ ...f, id: '' })),
    });
    expect(strip(imported!)).toEqual(strip(profile));
    expect(imported!.id).not.toBe(profile.id);
    expect(result.warnings).toEqual([]);
  });

  it('keeps known resource types and drops unknown or duplicate ones', () => {
    const result = parseSurfHeaderExport({
      format: 'surfheader',
      version: 1,
      profiles: [{ resourceTypes: ['script', 'bogus', 'script', 7, 'main_frame'] }, {}],
    });
    if ('error' in result) throw new Error(result.error);

    expect(result.profiles.map((p) => p.resourceTypes)).toEqual([['script', 'main_frame'], []]);
  });

  it('reads initiator filters, dropping ones with an unknown type', () => {
    const result = parseSurfHeaderExport({
      format: 'surfheader',
      version: 1,
      profiles: [
        {
          initiatorFilters: [
            { type: 'include', pattern: 'app.example.com' },
            { type: 'exclude', pattern: 'ads.example.com', enabled: false },
            { type: 'other', pattern: 'x.test' },
          ],
        },
        {},
      ],
    });
    if ('error' in result) throw new Error(result.error);

    expect(result.profiles[0]!.initiatorFilters).toMatchObject([
      { type: 'include', pattern: 'app.example.com', enabled: true },
      { type: 'exclude', pattern: 'ads.example.com', enabled: false },
    ]);
    expect(result.profiles[1]!.initiatorFilters).toEqual([]);
  });

  it('reads cookies to set, with safe defaults for missing or unknown attributes', () => {
    const result = parseSurfHeaderExport({
      format: 'surfheader',
      version: 1,
      profiles: [
        {
          setCookies: [
            {
              name: 'id',
              value: '1',
              path: '/app',
              domain: 'example.com',
              maxAge: 60,
              secure: true,
              httpOnly: true,
              sameSite: 'strict',
            },
            { name: 'flag', maxAge: '60', sameSite: 'sometimes' },
          ],
        },
        {},
      ],
    });
    if ('error' in result) throw new Error(result.error);

    expect(result.profiles[0]!.setCookies).toMatchObject([
      {
        enabled: true,
        name: 'id',
        value: '1',
        path: '/app',
        domain: 'example.com',
        maxAge: 60,
        secure: true,
        httpOnly: true,
        sameSite: 'Strict',
      },
      {
        name: 'flag',
        value: '',
        path: '/',
        domain: '',
        maxAge: null,
        secure: false,
        httpOnly: false,
        sameSite: '',
      },
    ]);
    expect(result.profiles[1]!.setCookies).toEqual([]);
  });

  it('keeps known request methods and drops unknown or duplicate ones', () => {
    const result = parseSurfHeaderExport({
      format: 'surfheader',
      version: 1,
      profiles: [{ requestMethods: ['post', 'POST', 'connect', 'post', 'get'] }, {}],
    });
    if ('error' in result) throw new Error(result.error);

    expect(result.profiles.map((p) => p.requestMethods)).toEqual([['post', 'get'], []]);
  });

  it('exports a tab limit without its session-only tab ids, and imports it with none', () => {
    const exported = JSON.parse(
      serializeExport([createProfile(0, { tabIds: [3, 4], windowIds: [1] })]),
    );
    expect(exported.profiles[0].tabIds).toEqual([]);
    expect(exported.profiles[0].windowIds).toEqual([]);

    const result = parseSurfHeaderExport({
      format: 'surfheader',
      version: 1,
      profiles: [{ tabIds: [3, 4] }, { tabIds: null }, {}],
    });
    if ('error' in result) throw new Error(result.error);
    expect(result.profiles.map((p) => p.tabIds)).toEqual([[], null, null]);
  });

  it('keeps a valid time limit and drops malformed ones', () => {
    const result = parseSurfHeaderExport({
      format: 'surfheader',
      version: 1,
      profiles: [{ activeUntil: 1_800_000_000_000 }, { activeUntil: 'soon' }, { activeUntil: -1 }],
    });
    if ('error' in result) throw new Error(result.error);
    expect(result.profiles.map((p) => p.activeUntil)).toEqual([1_800_000_000_000, null, null]);
  });

  it('imports redirects, repairing malformed fields', () => {
    const result = parseSurfHeaderExport({
      format: 'surfheader',
      version: 1,
      profiles: [
        { redirects: [{ from: 'https://a.test', to: 'http://b.test', regex: 'yes' }, 'junk'] },
      ],
    });
    if ('error' in result) throw new Error(result.error);
    expect(result.profiles[0]!.redirects).toMatchObject([
      { enabled: true, from: 'https://a.test', to: 'http://b.test', regex: false },
    ]);
  });

  it('imports query parameters, repairing malformed fields', () => {
    const result = parseSurfHeaderExport({
      format: 'surfheader',
      version: 1,
      profiles: [
        {
          queryParams: [
            { name: 'debug', value: '1', onlyIfPresent: true },
            { name: 'utm_source', operation: 'remove' },
            { name: 'x', operation: 'rename', enabled: 'no' },
            'junk',
          ],
        },
        {},
      ],
    });
    if ('error' in result) throw new Error(result.error);
    expect(result.profiles[0]!.queryParams).toMatchObject([
      { enabled: true, name: 'debug', value: '1', operation: 'set', onlyIfPresent: true },
      { enabled: true, name: 'utm_source', operation: 'remove', onlyIfPresent: false },
      { enabled: true, name: 'x', operation: 'set' },
    ]);
    expect(result.profiles[1]!.queryParams).toEqual([]);
  });

  it('imports cookies, repairing malformed fields', () => {
    const result = parseSurfHeaderExport({
      format: 'surfheader',
      version: 1,
      profiles: [{ cookies: [{ name: 'a', value: 1, enabled: 'no' }, null] }],
    });
    if ('error' in result) throw new Error(result.error);
    expect(result.profiles[0]!.cookies).toMatchObject([{ enabled: true, name: 'a', value: '' }]);
  });

  it('rejects newer or missing versions', () => {
    expect(
      parseSurfHeaderExport({ format: 'surfheader', version: 2, profiles: [] }),
    ).toHaveProperty('error');
    expect(parseSurfHeaderExport({ format: 'surfheader', profiles: [] })).toHaveProperty('error');
  });

  it('repairs malformed fields instead of trusting them', () => {
    const result = parseSurfHeaderExport({
      format: 'surfheader',
      version: 1,
      profiles: [
        {
          name: '',
          shortTitle: 'TOOLONG',
          color: 'red',
          alwaysOn: 'yes',
          requestHeaders: [{ name: 'X-A', value: 5, enabled: 'no' }],
          urlFilters: [
            { type: 'include', pattern: 'a.test' },
            { type: 'bogus', pattern: 'b.test' },
          ],
        },
      ],
    });
    if ('error' in result) throw new Error(result.error);

    expect(result.profiles[0]).toMatchObject({
      name: 'Imported profile 1',
      shortTitle: 'TOO',
      color: '#0ea5e9',
      alwaysOn: false,
      requestHeaders: [{ name: 'X-A', value: '', enabled: true }],
      responseHeaders: [],
      urlFilters: [{ type: 'include', pattern: 'a.test' }],
    });
  });
});
