import { storage } from 'wxt/utils/storage';
import { APP_STATE_VERSION } from './appStateVersion';
import { createDefaultState } from './factories';
import type { AppState } from './types';

/**
 * Persisted extension state. Bump `APP_STATE_VERSION` and add a migration
 * whenever the shape of `AppState` changes so existing users' data is upgraded
 * in place.
 */
export const appState = storage.defineItem<AppState>('local:appState', {
  init: createDefaultState,
  version: APP_STATE_VERSION,
  migrations: {
    // v2: profiles can be limited to resource types (empty = all).
    2: (state: AppState) => ({
      ...state,
      profiles: state.profiles.map((profile) => ({ ...profile, resourceTypes: [] })),
    }),
    // v3: profiles can be limited to tabs (null = every tab).
    3: (state: AppState) => ({
      ...state,
      profiles: state.profiles.map((profile) => ({ ...profile, tabIds: null })),
    }),
    // v4: profiles can turn off after a set time (null = no limit).
    4: (state: AppState) => ({
      ...state,
      profiles: state.profiles.map((profile) => ({ ...profile, activeUntil: null })),
    }),
    // v5: profiles can redirect requests.
    5: (state: AppState) => ({
      ...state,
      profiles: state.profiles.map((profile) => ({ ...profile, redirects: [] })),
    }),
    // v6: profiles can add cookies to requests.
    6: (state: AppState) => ({
      ...state,
      profiles: state.profiles.map((profile) => ({ ...profile, cookies: [] })),
    }),
    // v7: profiles can be limited to request methods (empty = all).
    7: (state: AppState) => ({
      ...state,
      profiles: state.profiles.map((profile) => ({ ...profile, requestMethods: [] })),
    }),
    // v8: profiles can be limited to requests from certain sites.
    8: (state: AppState) => ({
      ...state,
      profiles: state.profiles.map((profile) => ({ ...profile, initiatorFilters: [] })),
    }),
    // v9: profiles can set cookies on responses.
    9: (state: AppState) => ({
      ...state,
      profiles: state.profiles.map((profile) => ({ ...profile, setCookies: [] })),
    }),
    // v10: tab-limited profiles can include whole windows.
    10: (state: AppState) => ({
      ...state,
      profiles: state.profiles.map((profile) => ({ ...profile, windowIds: [] })),
    }),
    // v11: tab-limited profiles can include tab groups.
    11: (state: AppState) => ({
      ...state,
      profiles: state.profiles.map((profile) => ({ ...profile, tabGroups: [] })),
    }),
    // v12: profiles can change query parameters.
    12: (state: AppState) => ({
      ...state,
      profiles: state.profiles.map((profile) => ({ ...profile, queryParams: [] })),
    }),
  },
});

/** Applies `update` to the current state and persists the result. */
export async function updateAppState(update: (state: AppState) => AppState): Promise<AppState> {
  const next = update(await appState.getValue());
  await appState.setValue(next);
  return next;
}
