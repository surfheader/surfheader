import {
  createCookieRule,
  createHeaderRule,
  createProfile,
  createQueryParamRule,
  createRedirectRule,
  createSetCookieRule,
  createUrlFilter,
} from '@/lib/profiles/factories';
import type { AppState } from '@/lib/profiles/types';
import type { OpenTabs } from '@/lib/tabs/tabsApi';

/** Demo profiles shown in docs screenshots. */
export function createDemoState(): AppState {
  const local = createProfile(0, {
    name: 'Local API',
    shortTitle: 'L',
    requestHeaders: [
      createHeaderRule({ name: 'Authorization', value: 'Bearer dev-token' }),
      createHeaderRule({ name: 'X-Debug', value: 'true', comment: 'Verbose server logs' }),
      createHeaderRule({ name: 'Accept-Language', value: 'fr-CA', append: true }),
      createHeaderRule({ name: 'Cookie', value: '', enabled: false }),
    ],
    responseHeaders: [
      createHeaderRule({ name: 'Access-Control-Allow-Origin', value: '*' }),
      createHeaderRule({ name: 'X-Frame-Options', value: '', comment: 'Allow framing' }),
    ],
    cookies: [
      createCookieRule({ name: 'session_id', value: 'test-user-42' }),
      createCookieRule({ name: 'feature_new_checkout', value: 'on' }),
      createCookieRule({ name: 'theme', value: 'dark', enabled: false }),
    ],
    setCookies: [
      createSetCookieRule({ name: 'consent', value: 'accepted', maxAge: 31536000 }),
      createSetCookieRule({
        name: 'ab_bucket',
        value: 'b',
        maxAge: 86400,
        secure: true,
        sameSite: 'Lax',
      }),
    ],
    redirects: [
      createRedirectRule({ from: 'https://api.example.com', to: 'http://localhost:3000' }),
      createRedirectRule({
        from: '^https://cdn\\.example\\.com/(.*)',
        to: 'http://localhost:5173/$1',
        regex: true,
      }),
    ],
    queryParams: [
      createQueryParamRule({ name: 'debug', value: '1' }),
      createQueryParamRule({ name: 'lang', value: 'en', onlyIfPresent: true }),
      createQueryParamRule({ name: 'utm_source', operation: 'remove' }),
    ],
    urlFilters: [
      createUrlFilter('include', { pattern: '*://localhost:3000/*' }),
      createUrlFilter('include', { pattern: '||api.example.com^' }),
      createUrlFilter('exclude', { pattern: '^https://prod\\.' }),
    ],
    resourceTypes: ['main_frame', 'xmlhttprequest'],
    tabIds: [101],
    windowIds: [2],
    tabGroups: [{ id: 7, title: 'Checkout' }],
    activeUntil: Date.now() + 2 * 60 * 60 * 1000,
  });
  const staging = createProfile(1, {
    name: 'Staging',
    shortTitle: 'S',
    alwaysOn: true,
    requestHeaders: [createHeaderRule({ name: 'X-Env', value: 'staging' })],
  });
  const cors = createProfile(2, { name: 'CORS testing', shortTitle: 'C' });
  return { profiles: [local, staging, cors], selectedProfileId: local.id, paused: false };
}

export const DEMO_TABS: OpenTabs = {
  activeTabId: 101,
  tabs: [
    { id: 101, title: 'Dashboard · localhost:3000' },
    { id: 102, title: 'API docs' },
    { id: 103, title: 'Pull request #42' },
  ],
  windows: [
    { id: 1, title: 'Dashboard · localhost:3000', tabCount: 2 },
    { id: 2, title: 'Pull request #42', tabCount: 1 },
  ],
  currentWindowId: 1,
  groups: [
    { id: 7, title: 'Checkout', color: 'blue', tabCount: 2 },
    { id: 8, title: 'Docs', color: 'green', tabCount: 3 },
  ],
  activeGroupId: 7,
};
