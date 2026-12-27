import { fakeBrowser } from 'wxt/testing/fake-browser';
import { beforeEach, describe, expect, it } from 'vitest';
import { appState, updateAppState } from './storage';

describe('appState', () => {
  beforeEach(() => {
    fakeBrowser.reset();
  });

  it('initializes and persists a default state on first read', async () => {
    const first = await appState.getValue();
    const second = await appState.getValue();

    expect(first.profiles).toHaveLength(1);
    expect(second).toEqual(first);
  });

  it('updateAppState persists the updated state', async () => {
    const returned = await updateAppState((state) => ({ ...state, paused: true }));

    expect(returned.paused).toBe(true);
    expect((await appState.getValue()).paused).toBe(true);
  });

  it('migrates v1 profiles to the latest shape with neutral defaults', async () => {
    const v1 = { profiles: [{ id: 'p1', name: 'Old' }], selectedProfileId: 'p1', paused: false };
    await fakeBrowser.storage.local.set({ appState: v1, appState$: { v: 1 } });

    await appState.migrate();

    const migrated = await appState.getValue();
    expect(migrated.profiles[0]).toEqual({
      id: 'p1',
      name: 'Old',
      resourceTypes: [],
      tabIds: null,
      activeUntil: null,
      redirects: [],
      queryParams: [],
      cookies: [],
      requestMethods: [],
      initiatorFilters: [],
      setCookies: [],
      windowIds: [],
      tabGroups: [],
    });
  });

  it('notifies watchers when the state changes', async () => {
    await appState.getValue();
    const seen: boolean[] = [];
    const unwatch = appState.watch((state) => seen.push(state.paused));

    await updateAppState((state) => ({ ...state, paused: true }));
    unwatch();

    expect(seen).toEqual([true]);
  });
});
