/** HTTP request methods a profile can be limited to, as `declarativeNetRequest` names them. */
export type RequestMethod = 'get' | 'post' | 'put' | 'patch' | 'delete' | 'head' | 'options';

/** Every supported request method with its usual spelling, in display order. */
export const REQUEST_METHODS: { value: RequestMethod; label: string }[] = [
  { value: 'get', label: 'GET' },
  { value: 'post', label: 'POST' },
  { value: 'put', label: 'PUT' },
  { value: 'patch', label: 'PATCH' },
  { value: 'delete', label: 'DELETE' },
  { value: 'head', label: 'HEAD' },
  { value: 'options', label: 'OPTIONS' },
];

const KNOWN = new Set<string>(REQUEST_METHODS.map((m) => m.value));

export function isRequestMethod(value: unknown): value is RequestMethod {
  return typeof value === 'string' && KNOWN.has(value);
}

/** Reads a method in any case, e.g. ModHeader's `"POST"`. */
export function toRequestMethod(value: unknown): RequestMethod | null {
  const lower = typeof value === 'string' ? value.trim().toLowerCase() : null;
  return isRequestMethod(lower) ? lower : null;
}
