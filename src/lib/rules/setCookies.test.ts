import { describe, expect, it } from 'vitest';
import { createSetCookieRule } from '../profiles/factories';
import type { ModifyHeaderInfo } from './types';
import {
  getActiveSetCookies,
  getSetCookieProblem,
  mergeSetCookies,
  toSetCookieValue,
} from './setCookies';

const cookie = createSetCookieRule;

describe('getSetCookieProblem', () => {
  it('accepts blank rows and valid cookies', () => {
    expect(getSetCookieProblem(cookie())).toBeNull();
    expect(getSetCookieProblem(cookie({ name: 'id', value: 'a b' }))).toBeNull();
    expect(
      getSetCookieProblem(cookie({ name: '__Host-id', secure: true, sameSite: 'None', maxAge: 0 })),
    ).toBeNull();
  });

  it.each([
    [{ value: 'x' }, 'name'],
    [{ name: 'a b' }, 'name'],
    [{ name: 'a', value: 'x;y' }, 'value'],
    [{ name: 'a', path: 'app' }, 'path'],
    [{ name: 'a', path: '/a;b' }, 'path'],
    [{ name: 'a', domain: 'https://example.com' }, 'domain'],
    [{ name: 'a', maxAge: -1 }, 'maxAge'],
    [{ name: 'a', maxAge: 1.5 }, 'maxAge'],
    [{ name: 'a', sameSite: 'None' as const }, 'secure'],
    [{ name: '__Secure-a' }, 'secure'],
    [{ name: '__Host-a', secure: true, domain: 'example.com' }, 'path'],
  ])('flags %o in %s', (overrides, field) => {
    expect(getSetCookieProblem(cookie(overrides))?.field).toBe(field);
  });
});

describe('getActiveSetCookies', () => {
  it('skips disabled, blank, and invalid cookies', () => {
    const ok = cookie({ name: 'ok' });
    const list = [ok, cookie({ name: 'off', enabled: false }), cookie(), cookie({ name: 'a b' })];
    expect(getActiveSetCookies(list)).toEqual([ok]);
  });
});

describe('toSetCookieValue', () => {
  it('writes only the attributes that are set', () => {
    expect(toSetCookieValue(cookie({ name: ' id ', value: '1', path: '' }))).toBe('id=1');
    expect(
      toSetCookieValue(
        cookie({
          name: 'id',
          value: '1',
          domain: 'example.com',
          maxAge: 3600,
          secure: true,
          httpOnly: true,
          sameSite: 'Lax',
        }),
      ),
    ).toBe('id=1; Path=/; Domain=example.com; Max-Age=3600; Secure; HttpOnly; SameSite=Lax');
  });
});

describe('mergeSetCookies', () => {
  const other: ModifyHeaderInfo = { header: 'X-Other', operation: 'set', value: '1' };
  const cookies = [cookie({ name: 'a', value: '1' }), cookie({ name: 'b', value: '2' })];

  it('appends one Set-Cookie per cookie after the other changes', () => {
    expect(mergeSetCookies([other], cookies)).toEqual([
      other,
      { header: 'Set-Cookie', operation: 'append', value: 'a=1; Path=/' },
      { header: 'Set-Cookie', operation: 'append', value: 'b=2; Path=/' },
    ]);
  });

  it('keeps a row that sets or appends Set-Cookie', () => {
    const row: ModifyHeaderInfo = { header: 'set-cookie', operation: 'set', value: 'x=1' };
    expect(mergeSetCookies([row], cookies.slice(0, 1))).toEqual([
      row,
      { header: 'Set-Cookie', operation: 'append', value: 'a=1; Path=/' },
    ]);
  });

  it('replaces a row that removes Set-Cookie, so only these cookies are set', () => {
    const row: ModifyHeaderInfo = { header: 'Set-Cookie', operation: 'remove' };
    expect(mergeSetCookies([row, other], cookies)).toEqual([
      other,
      { header: 'Set-Cookie', operation: 'set', value: 'a=1; Path=/' },
      { header: 'Set-Cookie', operation: 'append', value: 'b=2; Path=/' },
    ]);
  });

  it('leaves headers alone without active cookies', () => {
    const headers = [other];
    expect(mergeSetCookies(headers, [cookie({ enabled: false, name: 'a' })])).toBe(headers);
  });
});
