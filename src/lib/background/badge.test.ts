import { describe, expect, it } from 'vitest';
import {
  createCookieRule,
  createSetCookieRule,
  createHeaderRule,
  createProfile,
  createQueryParamRule,
  createUrlFilter,
} from '../profiles/factories';
import type { AppState, Profile } from '../profiles/types';
import { countActiveChanges, getBadge, getErrorBadge } from './badge';

function headers(n: number, prefix = 'X') {
  return Array.from({ length: n }, (_, i) =>
    createHeaderRule({ name: `${prefix}-${i}`, value: '1' }),
  );
}

function state(
  profileOverrides: Partial<Profile> = {},
  overrides: Partial<AppState> = {},
): AppState {
  const profile = createProfile(0, { name: 'Staging', ...profileOverrides });
  return { profiles: [profile], selectedProfileId: profile.id, paused: false, ...overrides };
}

describe('countActiveChanges', () => {
  it('sums applicable request and response headers', () => {
    expect(
      countActiveChanges(state({ requestHeaders: headers(2), responseHeaders: headers(1) })),
    ).toBe(3);
  });

  it('counts each valid cookie as a change', () => {
    const cookies = [createCookieRule({ name: 'a' }), createCookieRule({ name: 'b c' })];
    expect(countActiveChanges(state({ requestHeaders: [], cookies }))).toBe(1);
  });

  it('counts each valid cookie to set as a change', () => {
    const setCookies = [createSetCookieRule({ name: 'a' }), createSetCookieRule({ name: 'b c' })];
    expect(countActiveChanges(state({ requestHeaders: [], setCookies }))).toBe(1);
  });

  it('counts each valid query parameter row as a change', () => {
    const queryParams = [
      createQueryParamRule({ name: 'debug', value: '1' }),
      createQueryParamRule({ name: 'utm', operation: 'remove' }),
      createQueryParamRule({ name: 'a b' }),
    ];
    expect(countActiveChanges(state({ requestHeaders: [], queryParams }))).toBe(2);
  });

  it('counts each header once even with several include filters', () => {
    const s = state({
      requestHeaders: headers(2),
      urlFilters: [
        createUrlFilter('include', { pattern: 'a.test' }),
        createUrlFilter('include', { pattern: 'b.test' }),
      ],
    });
    expect(countActiveChanges(s)).toBe(2);
  });

  it('includes always-on profiles and ignores inactive ones', () => {
    const selected = createProfile(0, { requestHeaders: headers(1) });
    const always = createProfile(1, { alwaysOn: true, requestHeaders: headers(2, 'A') });
    const inactive = createProfile(2, { requestHeaders: headers(5, 'I') });
    expect(
      countActiveChanges({
        profiles: [selected, always, inactive],
        selectedProfileId: selected.id,
        paused: false,
      }),
    ).toBe(3);
  });
});

describe('getBadge', () => {
  it('shows the change count in the selected profile color', () => {
    const s = state({ requestHeaders: headers(2), responseHeaders: headers(1) });
    expect(getBadge(s)).toEqual({
      text: '3',
      color: s.profiles[0]!.color,
      title: 'SurfHeader: Staging (3 changes active)',
    });
  });

  it('uses the singular for one change', () => {
    expect(getBadge(state({ requestHeaders: headers(1) })).title).toBe(
      'SurfHeader: Staging (1 change active)',
    );
  });

  it('shows no text when nothing is applied', () => {
    expect(getBadge(state()).text).toBe('');
  });

  it('shows "off" when paused, regardless of headers', () => {
    expect(getBadge(state({ requestHeaders: headers(2) }, { paused: true }))).toMatchObject({
      text: 'off',
      title: 'SurfHeader: paused',
    });
  });

  it('asks for site access when it is missing', () => {
    expect(getBadge(state({ requestHeaders: headers(2) }), false)).toEqual({
      text: '!',
      color: '#d97706',
      title: 'SurfHeader needs access to websites. Open SurfHeader to grant it.',
    });
  });

  it('still shows "off" when paused without site access', () => {
    expect(getBadge(state({}, { paused: true }), false).text).toBe('off');
  });
});

describe('getErrorBadge', () => {
  it('shows "!" with the error message in the title', () => {
    expect(getErrorBadge(new Error('Rule with id 1 is invalid'))).toMatchObject({
      text: '!',
      title: 'SurfHeader: failed to apply header changes. Rule with id 1 is invalid',
    });
  });

  it('handles non-Error values', () => {
    expect(getErrorBadge('boom').title).toContain('boom');
  });
});
