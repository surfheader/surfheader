import type { HeaderRule } from '../profiles/types';
import type { ModifyHeaderInfo } from './types';

/** RFC 9110 field-name token characters. */
const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;

const TAB = 0x09;
const DEL = 0x7f;

/**
 * Request headers Chrome allows the `append` operation on. Firefox follows the
 * same list, so appends to any other request header fall back to `set`.
 * Response headers can be appended freely.
 */
const APPENDABLE_REQUEST_HEADERS = new Set([
  'accept',
  'accept-encoding',
  'accept-language',
  'access-control-request-headers',
  'cache-control',
  'connection',
  'content-language',
  'cookie',
  'forwarded',
  'if-match',
  'if-none-match',
  'keep-alive',
  'range',
  'te',
  'trailer',
  'transfer-encoding',
  'upgrade',
  'user-agent',
  'via',
  'want-digest',
  'x-forwarded-for',
]);

export type HeaderDirection = 'request' | 'response';

export function isValidHeaderName(name: string): boolean {
  return HEADER_NAME.test(name);
}

/** Field values may not contain control characters other than tab. */
export function isValidHeaderValue(value: string): boolean {
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    if ((code < 0x20 && code !== TAB) || code === DEL) return false;
  }
  return true;
}

export function canAppend(name: string, direction: HeaderDirection): boolean {
  return direction === 'response' || APPENDABLE_REQUEST_HEADERS.has(name.toLowerCase());
}

/** Converts one header row to a header modification, or null if it shouldn't apply. */
export function toModifyHeaderInfo(
  rule: HeaderRule,
  direction: HeaderDirection,
): ModifyHeaderInfo | null {
  const header = rule.name.trim();
  if (!rule.enabled || !isValidHeaderName(header) || !isValidHeaderValue(rule.value)) {
    return null;
  }

  if (rule.value === '' && !rule.sendEmptyValue) {
    return { header, operation: 'remove' };
  }

  const operation = rule.append && canAppend(header, direction) ? 'append' : 'set';
  return { header, operation, value: rule.value };
}

/**
 * Converts header rows to modifications. When several rows target the same
 * header (case-insensitively), the last one wins, matching the visual order.
 * `Set-Cookie` response rows are the exception: each sets its own cookie.
 */
export function compileHeaders(
  rules: HeaderRule[],
  direction: HeaderDirection,
): ModifyHeaderInfo[] {
  const byName = new Map<string, ModifyHeaderInfo>();
  const setCookies: ModifyHeaderInfo[] = [];
  for (const rule of rules) {
    const info = toModifyHeaderInfo(rule, direction);
    if (!info) continue;
    const key = info.header.toLowerCase();
    if (direction === 'response' && key === 'set-cookie') {
      setCookies.push(info);
      continue;
    }
    byName.delete(key);
    byName.set(key, info);
  }
  return [...byName.values(), ...combineSetCookies(setCookies)];
}

/**
 * Keeps one change per `Set-Cookie` row, since each sets a separate cookie.
 * If any row replaces or removes the header, the site's cookies are dropped:
 * the first cookie replaces them and the rest are added after it.
 */
function combineSetCookies(infos: ModifyHeaderInfo[]): ModifyHeaderInfo[] {
  if (infos.every((info) => info.operation === 'append')) return infos;
  const cookies = infos.filter((info) => info.operation !== 'remove');
  if (cookies.length === 0) return [infos[0]!];
  return cookies.map((info, i) => ({ ...info, operation: i === 0 ? 'set' : 'append' }));
}
