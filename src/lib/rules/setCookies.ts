import type { SetCookieRule } from '../profiles/types';
import { isValidHeaderName, isValidHeaderValue } from './headers';
import type { ModifyHeaderInfo } from './types';

export interface SetCookieProblem {
  field: 'name' | 'value' | 'path' | 'domain' | 'maxAge' | 'secure';
  message: string;
}

const DOMAIN = /^\.?[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*$/;

/** A `;` would start another attribute; control characters would break the header. */
function isAttributeSafe(text: string): boolean {
  return !text.includes(';') && isValidHeaderValue(text);
}

/** Why a cookie can't be set, or `null` if it's fine (or still blank). */
export function getSetCookieProblem(cookie: SetCookieRule): SetCookieProblem | null {
  const name = cookie.name.trim();
  if (name === '' && cookie.value === '') return null;
  if (name === '') return { field: 'name', message: 'Enter a cookie name' };
  if (!isValidHeaderName(name)) {
    return { field: 'name', message: 'Names can\'t contain spaces or ()<>@,;:\\"/[]?={}' };
  }
  if (!isAttributeSafe(cookie.value)) {
    return { field: 'value', message: "Values can't contain ; or line breaks" };
  }
  const path = cookie.path.trim();
  if (path !== '' && (!path.startsWith('/') || !isAttributeSafe(path))) {
    return { field: 'path', message: 'Paths start with / and can’t contain ;' };
  }
  const domain = cookie.domain.trim();
  if (domain !== '' && !DOMAIN.test(domain)) {
    return { field: 'domain', message: 'Enter a domain like example.com' };
  }
  if (cookie.maxAge !== null && (!Number.isInteger(cookie.maxAge) || cookie.maxAge < 0)) {
    return { field: 'maxAge', message: 'Max-Age is a whole number of seconds' };
  }
  // Browsers drop these cookies, so say why instead of failing silently.
  const needsSecure =
    cookie.sameSite === 'None'
      ? 'SameSite=None'
      : name.startsWith('__Secure-') || name.startsWith('__Host-')
        ? `The ${name.startsWith('__Host-') ? '__Host-' : '__Secure-'} prefix`
        : null;
  if (needsSecure && !cookie.secure) {
    return { field: 'secure', message: `${needsSecure} needs Secure` };
  }
  if (name.startsWith('__Host-') && (path !== '/' || domain !== '')) {
    return { field: 'path', message: 'The __Host- prefix needs Path / and no Domain' };
  }
  return null;
}

/** Enabled, named, valid cookies. */
export function getActiveSetCookies(cookies: SetCookieRule[]): SetCookieRule[] {
  return cookies.filter(
    (c) => c.enabled && c.name.trim() !== '' && getSetCookieProblem(c) === null,
  );
}

/** The `Set-Cookie` header value for a cookie, e.g. `id=1; Path=/; Secure`. */
export function toSetCookieValue(cookie: SetCookieRule): string {
  const parts = [`${cookie.name.trim()}=${cookie.value}`];
  if (cookie.path.trim()) parts.push(`Path=${cookie.path.trim()}`);
  if (cookie.domain.trim()) parts.push(`Domain=${cookie.domain.trim()}`);
  if (cookie.maxAge !== null) parts.push(`Max-Age=${cookie.maxAge}`);
  if (cookie.secure) parts.push('Secure');
  if (cookie.httpOnly) parts.push('HttpOnly');
  if (cookie.sameSite) parts.push(`SameSite=${cookie.sameSite}`);
  return parts.join('; ');
}

/**
 * Adds a profile's cookies to its response header changes, one `Set-Cookie`
 * per cookie, after any the site sends. A header row that removes `Set-Cookie`
 * still drops the site's cookies, and these are sent instead.
 */
export function mergeSetCookies(
  responseHeaders: ModifyHeaderInfo[],
  cookies: SetCookieRule[],
): ModifyHeaderInfo[] {
  const values = getActiveSetCookies(cookies).map(toSetCookieValue);
  if (values.length === 0) return responseHeaders;

  const isSetCookie = (h: ModifyHeaderInfo) => h.header.toLowerCase() === 'set-cookie';
  const removesSiteCookies = responseHeaders.some(
    (h) => isSetCookie(h) && h.operation === 'remove',
  );
  const added = values.map((value, i): ModifyHeaderInfo => ({
    header: 'Set-Cookie',
    operation: removesSiteCookies && i === 0 ? 'set' : 'append',
    value,
  }));
  const kept = removesSiteCookies
    ? responseHeaders.filter((h) => !isSetCookie(h))
    : responseHeaders;
  return [...kept, ...added];
}
