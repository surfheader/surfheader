import type { browser } from 'wxt/browser';
import type { BrowserContext, Page, Worker } from '@playwright/test';
import {
  createCookieRule,
  createHeaderRule,
  createQueryParamRule,
  createRedirectRule,
  createSetCookieRule,
} from '../src/lib/profiles/factories';
import type { HeaderRule } from '../src/lib/profiles/types';
import { RESPONSE_HEADER_PRESETS } from '../src/lib/rules/presets';
import { expect, test } from './fixtures';

// The extension service worker's API. Only used inside `background.evaluate()`
// callbacks, which run in the worker; declared here, not globally, so src/ can't use it.
declare const chrome: typeof browser;

/** Request headers the test server received for a page load. */
async function loadEcho(page: Page, url: string): Promise<Record<string, string>> {
  const response = await page.goto(url);
  return response!.json();
}

/** Request headers the test server received for a `fetch` from the current page. */
function fetchEcho(page: Page, url: string): Promise<Record<string, string>> {
  return page.evaluate((u) => fetch(u).then((r) => r.json()), url);
}

function presetRows(id: string): HeaderRule[] {
  const preset = RESPONSE_HEADER_PRESETS.find((p) => p.id === id)!;
  return preset.headers.map((h) => createHeaderRule(h));
}

/** The browser's saved cookies for a URL, as sorted `name=value` pairs. */
async function cookieNames(context: BrowserContext, url: string): Promise<string[]> {
  const cookies = await context.cookies(url);
  return cookies.map((c) => `${c.name}=${c.value}`).sort();
}

async function tabIdOf(background: Worker, url: string): Promise<number> {
  return background.evaluate(async (u) => (await chrome.tabs.query({ url: u }))[0]!.id!, url);
}

test.describe('headers', () => {
  test('sets and removes request headers', async ({ context, server, applyProfiles }) => {
    await applyProfiles([
      {
        requestHeaders: [
          createHeaderRule({ name: 'X-SurfHeader', value: 'hello' }),
          createHeaderRule({ name: 'Accept-Language', value: '' }),
        ],
      },
    ]);
    const page = await context.newPage();
    const headers = await loadEcho(page, `${server.origin}/echo`);
    expect(headers['x-surfheader']).toBe('hello');
    expect(headers['accept-language']).toBeUndefined();
  });

  test('sets response headers', async ({ context, server, applyProfiles }) => {
    await applyProfiles([
      { responseHeaders: [createHeaderRule({ name: 'X-SurfHeader', value: 'hello' })] },
    ]);
    const page = await context.newPage();
    await page.goto(`${server.origin}/blank`);
    const value = await page.evaluate(
      (u) => fetch(u).then((r) => r.headers.get('X-SurfHeader')),
      `${server.origin}/data`,
    );
    expect(value).toBe('hello');
  });

  test('applies nothing while paused', async ({ context, server, applyProfiles }) => {
    await applyProfiles(
      [{ requestHeaders: [createHeaderRule({ name: 'X-SurfHeader', value: 'hello' })] }],
      { paused: true },
    );
    const page = await context.newPage();
    const headers = await loadEcho(page, `${server.origin}/echo`);
    expect(headers['x-surfheader']).toBeUndefined();
  });
});

test.describe('cookies', () => {
  test('appends to the browser’s cookies with "; "', async ({ context, server, applyProfiles }) => {
    await context.addCookies([{ name: 'site', value: '1', url: server.origin }]);
    await applyProfiles([
      {
        cookies: [
          createCookieRule({ name: 'added', value: '2' }),
          createCookieRule({ name: 'also', value: '3' }),
        ],
      },
    ]);
    const page = await context.newPage();
    const headers = await loadEcho(page, `${server.origin}/echo`);
    expect(headers.cookie).toBe('site=1; added=2; also=3');
  });

  test('is the whole header when there are no browser cookies', async ({
    context,
    server,
    applyProfiles,
  }) => {
    await applyProfiles([{ cookies: [createCookieRule({ name: 'added', value: '2' })] }]);
    const page = await context.newPage();
    const headers = await loadEcho(page, `${server.origin}/echo`);
    expect(headers.cookie).toBe('added=2');
  });

  test('sets cookies alongside the site’s', async ({ context, server, applyProfiles }) => {
    await applyProfiles([
      {
        setCookies: [
          createSetCookieRule({ name: 'one', value: '1' }),
          createSetCookieRule({ name: 'two', value: '2', httpOnly: true }),
        ],
      },
    ]);
    const page = await context.newPage();
    await page.goto(`${server.origin}/set-cookie`);
    expect(await cookieNames(context, server.origin)).toEqual(['one=1', 'site=1', 'two=2']);
  });

  test('saves a cookie for every Set-Cookie response row', async ({
    context,
    server,
    applyProfiles,
  }) => {
    await applyProfiles([
      {
        responseHeaders: [
          createHeaderRule({ name: 'Set-Cookie', value: 'one=1; Path=/', append: true }),
          createHeaderRule({ name: 'Set-Cookie', value: 'two=2; Path=/', append: true }),
        ],
      },
    ]);
    const page = await context.newPage();
    await page.goto(`${server.origin}/set-cookie`);
    expect(await cookieNames(context, server.origin)).toEqual(['one=1', 'site=1', 'two=2']);
  });

  test('sets only its cookies when a row removes Set-Cookie', async ({
    context,
    server,
    applyProfiles,
  }) => {
    await applyProfiles([
      {
        responseHeaders: [createHeaderRule({ name: 'Set-Cookie', value: '' })],
        setCookies: [
          createSetCookieRule({ name: 'one', value: '1' }),
          createSetCookieRule({ name: 'two', value: '2' }),
        ],
      },
    ]);
    const page = await context.newPage();
    await page.goto(`${server.origin}/set-cookie`);
    expect(await cookieNames(context, server.origin)).toEqual(['one=1', 'two=2']);
  });
});

test.describe('redirects', () => {
  test('redirects a URL prefix, keeping the rest of the URL', async ({
    context,
    server,
    applyProfiles,
  }) => {
    await applyProfiles([
      {
        redirects: [
          createRedirectRule({ from: `${server.origin}/old/`, to: `${server.origin}/echo/` }),
        ],
      },
    ]);
    const page = await context.newPage();
    await page.goto(`${server.origin}/old/path?q=1`);
    expect(page.url()).toBe(`${server.origin}/echo/path?q=1`);
  });

  test('redirects with a regex and capture groups', async ({ context, server, applyProfiles }) => {
    await applyProfiles([
      {
        redirects: [
          createRedirectRule({
            from: '^http://127\\.0\\.0\\.1:(\\d+)/v(\\d)/(.*)$',
            to: 'http://127.0.0.1:$1/echo/version-$2/$3',
            regex: true,
          }),
        ],
      },
    ]);
    const page = await context.newPage();
    await page.goto(`${server.origin}/v2/users`);
    expect(page.url()).toBe(`${server.origin}/echo/version-2/users`);
  });
});

test.describe('query parameters', () => {
  test('sets, replaces, and removes query parameters', async ({
    context,
    server,
    applyProfiles,
  }) => {
    await applyProfiles([
      {
        queryParams: [
          createQueryParamRule({ name: 'debug', value: '1' }),
          createQueryParamRule({ name: 'lang', value: 'en' }),
          createQueryParamRule({ name: 'utm_source', operation: 'remove' }),
          createQueryParamRule({ name: 'note', value: 'a b&c#d=é+' }),
        ],
      },
    ]);
    const page = await context.newPage();
    await page.goto(`${server.origin}/echo?utm_source=mail&keep=1&lang=fr`);
    const url = new URL(page.url());
    expect(url.pathname).toBe('/echo');
    expect(url.searchParams.get('debug')).toBe('1');
    expect(url.searchParams.get('lang')).toBe('en');
    expect(url.searchParams.get('keep')).toBe('1');
    expect(url.searchParams.has('utm_source')).toBe(false);
    // The browser encodes the value itself.
    expect(url.search).toContain('note=a+b%26c%23d%3D%C3%A9%2B');
    expect(url.searchParams.get('note')).toBe('a b&c#d=é+');
  });

  test('only changes a parameter the URL has when asked to', async ({
    context,
    server,
    applyProfiles,
  }) => {
    await applyProfiles([
      { queryParams: [createQueryParamRule({ name: 'lang', value: 'en', onlyIfPresent: true })] },
    ]);
    const page = await context.newPage();
    await page.goto(`${server.origin}/echo?x=1`);
    expect(page.url()).toBe(`${server.origin}/echo?x=1`);
    await page.goto(`${server.origin}/echo?lang=fr`);
    expect(page.url()).toBe(`${server.origin}/echo?lang=en`);
  });

  test('changes the query after a URL redirect', async ({ context, server, applyProfiles }) => {
    await applyProfiles([
      {
        redirects: [
          createRedirectRule({ from: `${server.origin}/old/`, to: `${server.origin}/echo/` }),
        ],
        queryParams: [createQueryParamRule({ name: 'debug', value: '1' })],
      },
    ]);
    const page = await context.newPage();
    await page.goto(`${server.origin}/old/path?q=1`);
    expect(page.url()).toBe(`${server.origin}/echo/path?q=1&debug=1`);
  });
});

test.describe('response header presets', () => {
  test('Remove CSP lets a blocked inline script run', async ({
    context,
    server,
    applyProfiles,
  }) => {
    const page = await context.newPage();
    await page.goto(`${server.origin}/csp`);
    expect(await page.evaluate(() => 'ran' in window)).toBe(false);

    await applyProfiles([{ responseHeaders: presetRows('remove-csp') }]);
    await page.reload();
    expect(await page.evaluate(() => 'ran' in window)).toBe(true);
  });

  test('Replace CSP lets a blocked inline script run', async ({
    context,
    server,
    applyProfiles,
  }) => {
    await applyProfiles([{ responseHeaders: presetRows('replace-csp') }]);
    const page = await context.newPage();
    await page.goto(`${server.origin}/csp`);
    expect(await page.evaluate(() => 'ran' in window)).toBe(true);
  });

  test('Allow CORS lets another origin read the response', async ({
    context,
    server,
    applyProfiles,
  }) => {
    const page = await context.newPage();
    await page.goto(`${server.origin}/blank`);
    const read = () =>
      page.evaluate(
        (u) =>
          fetch(u).then(
            (r) => r.json(),
            () => 'blocked',
          ),
        `${server.crossOrigin}/data`,
      );
    expect(await read()).toBe('blocked');

    await applyProfiles([{ responseHeaders: presetRows('allow-cors') }]);
    expect(await read()).toEqual({ ok: true });
  });
});

test.describe('filters', () => {
  test('request types limit which requests change', async ({ context, server, applyProfiles }) => {
    await applyProfiles([
      {
        requestHeaders: [createHeaderRule({ name: 'X-SurfHeader', value: 'hello' })],
        resourceTypes: ['xmlhttprequest'],
      },
    ]);
    const page = await context.newPage();
    const pageLoad = await loadEcho(page, `${server.origin}/echo`);
    expect(pageLoad['x-surfheader']).toBeUndefined();
    const fetched = await fetchEcho(page, `${server.origin}/echo`);
    expect(fetched['x-surfheader']).toBe('hello');
  });

  test('tabs limit which tabs change', async ({ context, background, server, applyProfiles }) => {
    const chosen = await context.newPage();
    const other = await context.newPage();
    await chosen.goto(`${server.origin}/blank?tab=chosen`);
    await other.goto(`${server.origin}/blank?tab=other`);
    const tabId = await tabIdOf(background, `${server.origin}/blank?tab=chosen`);

    await applyProfiles([
      {
        requestHeaders: [createHeaderRule({ name: 'X-SurfHeader', value: 'hello' })],
        tabIds: [tabId],
      },
    ]);
    expect((await fetchEcho(chosen, `${server.origin}/echo`))['x-surfheader']).toBe('hello');
    expect((await fetchEcho(other, `${server.origin}/echo`))['x-surfheader']).toBeUndefined();
  });

  test('windows limit which tabs change, including tabs opened later', async ({
    context,
    background,
    server,
    applyProfiles,
  }) => {
    const other = await context.newPage();
    await other.goto(`${server.origin}/blank?tab=other`);
    const windowId = await background.evaluate(
      async (url) => (await chrome.windows.create({ url }))!.id!,
      `${server.origin}/blank?tab=chosen`,
    );
    const pageWith = async (query: string) => {
      await expect.poll(() => context.pages().some((p) => p.url().endsWith(query))).toBe(true);
      const page = context.pages().find((p) => p.url().endsWith(query))!;
      await page.waitForLoadState();
      return page;
    };
    const chosen = await pageWith('tab=chosen');

    await applyProfiles([
      {
        requestHeaders: [createHeaderRule({ name: 'X-SurfHeader', value: 'hello' })],
        tabIds: [],
        windowIds: [windowId],
      },
    ]);
    expect((await fetchEcho(chosen, `${server.origin}/echo`))['x-surfheader']).toBe('hello');
    expect((await fetchEcho(other, `${server.origin}/echo`))['x-surfheader']).toBeUndefined();

    await background.evaluate(({ windowId, url }) => chrome.tabs.create({ windowId, url }), {
      windowId,
      url: `${server.origin}/blank?tab=later`,
    });
    const later = await pageWith('tab=later');
    await expect
      .poll(async () => (await fetchEcho(later, `${server.origin}/echo`))['x-surfheader'])
      .toBe('hello');
  });

  test('tab groups limit which tabs change, including tabs moved in later', async ({
    context,
    background,
    server,
    applyProfiles,
  }) => {
    const grouped = await context.newPage();
    const other = await context.newPage();
    await grouped.goto(`${server.origin}/blank?tab=grouped`);
    await other.goto(`${server.origin}/blank?tab=other`);
    const groupedId = await tabIdOf(background, `${server.origin}/blank?tab=grouped`);
    const otherId = await tabIdOf(background, `${server.origin}/blank?tab=other`);
    const groupId = await background.evaluate(
      (tabId) => chrome.tabs.group({ tabIds: [tabId] }),
      groupedId,
    );

    await applyProfiles([
      {
        requestHeaders: [createHeaderRule({ name: 'X-SurfHeader', value: 'hello' })],
        tabIds: [],
        tabGroups: [{ id: groupId, title: '' }],
      },
    ]);
    expect((await fetchEcho(grouped, `${server.origin}/echo`))['x-surfheader']).toBe('hello');
    expect((await fetchEcho(other, `${server.origin}/echo`))['x-surfheader']).toBeUndefined();

    await background.evaluate(
      ({ groupId, tabId }) => chrome.tabs.group({ groupId, tabIds: [tabId] }),
      { groupId, tabId: otherId },
    );
    await expect
      .poll(async () => (await fetchEcho(other, `${server.origin}/echo`))['x-surfheader'])
      .toBe('hello');
  });

  test('a time limit turns the profile off when it runs out', async ({
    context,
    background,
    server,
    applyProfiles,
  }) => {
    await applyProfiles([
      {
        requestHeaders: [createHeaderRule({ name: 'X-SurfHeader', value: 'hello' })],
        activeUntil: Date.now() + 3000,
      },
    ]);
    const page = await context.newPage();
    expect((await loadEcho(page, `${server.origin}/echo`))['x-surfheader']).toBe('hello');

    // The background's alarm removes the rules once the time is up.
    await expect
      .poll(() => background.evaluate(() => chrome.declarativeNetRequest.getSessionRules()), {
        timeout: 15_000,
      })
      .toEqual([]);
    expect((await loadEcho(page, `${server.origin}/echo`))['x-surfheader']).toBeUndefined();
  });
});

test.describe('badge', () => {
  const badge = (background: Worker) =>
    background.evaluate(async () => ({
      text: await chrome.action.getBadgeText({}),
      title: await chrome.action.getTitle({}),
    }));

  test('counts active changes, and says "off" when paused', async ({
    background,
    applyProfiles,
  }) => {
    const profile = {
      name: 'QA',
      requestHeaders: [createHeaderRule({ name: 'X-SurfHeader', value: 'hello' })],
      cookies: [createCookieRule({ name: 'added', value: '2' })],
    };
    await applyProfiles([profile]);
    await expect
      .poll(() => badge(background))
      .toEqual({ text: '2', title: 'SurfHeader: QA (2 changes active)' });

    await applyProfiles([profile], { paused: true });
    await expect
      .poll(() => badge(background))
      .toEqual({ text: 'off', title: 'SurfHeader: paused' });
  });
});
