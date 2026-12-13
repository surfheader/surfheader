import type { UrlFilter, UrlFilterType } from '../profiles/types';

/** A hostname: dot-separated labels of letters, digits, and hyphens. */
const HOSTNAME =
  /^(?=.{1,253}$)[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)*$/;

/**
 * The domain `declarativeNetRequest` expects for `initiatorDomains`, or `null`
 * if `input` isn't a bare domain. Accepts any case, a trailing dot, and
 * non-ASCII names (converted to punycode). Rejects URLs, ports, and paths.
 */
export function toInitiatorDomain(input: string): string | null {
  const trimmed = input.trim().replace(/\.$/, '');
  if (trimmed === '' || /[\s/:@?#\\*]/.test(trimmed)) return null;
  let hostname: string;
  try {
    hostname = new URL(`http://${trimmed}`).hostname;
  } catch {
    return null;
  }
  return HOSTNAME.test(hostname) ? hostname : null;
}

export function isValidInitiatorDomain(input: string): boolean {
  return toInitiatorDomain(input) !== null;
}

/** Enabled, valid domains of one type, normalized and without duplicates. */
export function getActiveInitiators(filters: UrlFilter[], type: UrlFilterType): string[] {
  const domains = filters
    .filter((f) => f.enabled && f.type === type)
    .map((f) => toInitiatorDomain(f.pattern))
    .filter((domain): domain is string => domain !== null);
  return [...new Set(domains)];
}
