import type { browser } from 'wxt/browser';
import { test as base, chromium, expect, type BrowserContext, type Worker } from '@playwright/test';
import path from 'node:path';
import { createProfile } from '../src/lib/profiles/factories';
import { APP_STATE_VERSION } from '../src/lib/profiles/appStateVersion';
import type { AppState, Profile } from '../src/lib/profiles/types';
import { compileRules } from '../src/lib/rules/compile';
import { stableStringify } from '../src/lib/sync/hash';
import { buildTabScope } from '../src/lib/tabs/tabScope';
import { startServer, type TestServer } from './server';

// The extension service worker's API. Only used inside `background.evaluate()`
// callbacks, which run in the worker; declared here, not globally, so src/ can't use it.
declare const chrome: typeof browser;

const EXTENSION_PATH = path.resolve(import.meta.dirname, '../.output/chrome-mv3');

interface Fixtures {
  context: BrowserContext;
  background: Worker;
  server: TestServer;
  /** Saves profiles (the first is selected) and waits for the background to apply them. */
  applyProfiles: (profiles: Partial<Profile>[], options?: { paused?: boolean }) => Promise<void>;
}

export const test = base.extend<Fixtures>({
  // A fresh browser profile per test, with only the built extension loaded.
  // eslint-disable-next-line no-empty-pattern
  context: async ({}, use) => {
    const context = await chromium.launchPersistentContext('', {
      channel: 'chromium',
      args: [`--disable-extensions-except=${EXTENSION_PATH}`, `--load-extension=${EXTENSION_PATH}`],
    });
    await use(context);
    await context.close();
  },

  background: async ({ context }, use) => {
    const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));
    await use(worker);
  },

  // eslint-disable-next-line no-empty-pattern
  server: async ({}, use) => {
    const server = await startServer();
    await use(server);
    await server.close();
  },

  applyProfiles: async ({ background }, use) => {
    await use(async (overrides, { paused = false } = {}) => {
      const profiles = overrides.map((o, i) => createProfile(i, { requestHeaders: [], ...o }));
      const state: AppState = { profiles, selectedProfileId: profiles[0]!.id, paused };
      // Profiles limited to windows or groups also cover their open tabs.
      const { tabs, groups } = await background.evaluate(async () => ({
        tabs: (await chrome.tabs.query({})).map(({ id, windowId, groupId }) => ({
          id,
          windowId,
          groupId,
        })),
        groups: chrome.tabGroups
          ? (await chrome.tabGroups.query({})).map(({ id, title }) => ({ id, title }))
          : [],
      }));
      const expected = compileRules(state, Date.now(), buildTabScope(tabs, groups));

      // On first start the background saves a default state. Wait for it, or
      // it can overwrite the state saved below.
      await expect
        .poll(
          () =>
            background.evaluate(async () => {
              const saved = await chrome.storage.local.get(['appState', 'appState$']);
              return 'appState' in saved && 'appState$' in saved;
            }),
          { message: 'the background did not save its default state' },
        )
        .toBe(true);

      await background.evaluate(
        async ({ state, version }) => {
          // Clear first so the wait below can't pass on the previous state's rules.
          const old = await chrome.declarativeNetRequest.getSessionRules();
          await chrome.declarativeNetRequest.updateSessionRules({
            removeRuleIds: old.map((r) => r.id),
          });
          await chrome.storage.local.set({ appState: state, appState$: { v: version } });
        },
        { state, version: APP_STATE_VERSION },
      );

      // Compare the rules themselves, not just how many, so rules left from a
      // stale state can't pass. If Chrome rejects the rules, the badge title
      // carries the error.
      await expect
        .poll(
          async () => {
            const rules = await background.evaluate(() =>
              chrome.declarativeNetRequest.getSessionRules(),
            );
            if (stableStringify(rules) === stableStringify(expected)) return 'applied';
            return background.evaluate(() => chrome.action.getTitle({}));
          },
          { message: 'session rules were not applied' },
        )
        .toBe('applied');
    });
  },
});

export { expect };
