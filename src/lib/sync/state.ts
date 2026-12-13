import { storage } from 'wxt/utils/storage';
import { EMPTY_BASE, type SyncBase, type SyncConflict } from './reconcile';

/** This device's sync settings and progress. Never synced itself. */
export interface SyncState {
  enabled: boolean;
  base: SyncBase;
  /** Profiles changed both here and on another device, waiting for a choice. */
  conflicts: SyncConflict[];
  /** Profiles too big to sync. */
  tooLarge: string[];
  /** The last error from synced storage, if the last attempt failed. */
  error: string | null;
  /** When the last sync finished (epoch ms). */
  syncedAt: number | null;
}

export const DEFAULT_SYNC_STATE: SyncState = {
  enabled: false,
  base: EMPTY_BASE,
  conflicts: [],
  tooLarge: [],
  error: null,
  syncedAt: null,
};

/**
 * Persisted sync state. Bump `version` and add a migration whenever the shape
 * of `SyncState` changes.
 */
export const syncState = storage.defineItem<SyncState>('local:syncState', {
  fallback: DEFAULT_SYNC_STATE,
  version: 2,
  migrations: {
    // v2: conflicts carry the profile's name. The next sync finds them again.
    2: (state: SyncState) => ({ ...state, conflicts: [] }),
  },
});
