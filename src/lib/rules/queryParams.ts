import type { QueryParamRule } from '../profiles/types';
import type { QueryTransform } from './types';

export interface QueryParamProblem {
  field: 'name' | 'value';
  message: string;
}

/** Control characters, including line breaks. */
const CONTROL = /[\x00-\x1f\x7f]/;

/**
 * Why a query parameter row can't be used, or `null` if it's fine (or still
 * blank). The browser encodes names and values itself, so `a b&c` is sent as
 * `a+b%26c`; only spaces in names and control characters are refused.
 */
export function getQueryParamProblem(rule: QueryParamRule): QueryParamProblem | null {
  const name = rule.name.trim();
  const setting = rule.operation === 'set';
  if (name === '' && (!setting || rule.value === '')) return null;
  if (name === '') return { field: 'name', message: 'Enter a parameter name' };
  if (/\s/.test(name) || CONTROL.test(name)) {
    return { field: 'name', message: "Names can't contain spaces" };
  }
  if (setting && CONTROL.test(rule.value)) {
    return { field: 'value', message: "Values can't contain line breaks" };
  }
  return null;
}

/** Enabled, named, valid rows. */
export function getActiveQueryParams(rules: QueryParamRule[]): QueryParamRule[] {
  return rules.filter((r) => r.enabled && r.name.trim() !== '' && getQueryParamProblem(r) === null);
}

/**
 * Combines a profile's rows into one `queryTransform`, or `null` if none
 * apply. When rows share a name, the last one wins.
 */
export function compileQueryParams(rules: QueryParamRule[]): QueryTransform | null {
  const byName = new Map<string, QueryParamRule>();
  for (const rule of getActiveQueryParams(rules)) {
    const name = rule.name.trim();
    // Delete first so the winning row keeps its own position.
    byName.delete(name);
    byName.set(name, rule);
  }
  if (byName.size === 0) return null;

  const rows = [...byName.values()];
  const set = rows.filter((r) => r.operation === 'set');
  const remove = rows.filter((r) => r.operation === 'remove');
  return {
    ...(set.length > 0 && {
      addOrReplaceParams: set.map((r) => ({
        key: r.name.trim(),
        value: r.value,
        ...(r.onlyIfPresent && { replaceOnly: true }),
      })),
    }),
    ...(remove.length > 0 && { removeParams: remove.map((r) => r.name.trim()) }),
  };
}
