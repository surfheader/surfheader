import type { EnableChoice } from './reconcile';
import { DEFAULT_SYNC_STATE, type SyncState } from './state';
import type { SyncClient } from './syncClient';

/** An in-memory `SyncClient` for tests and screenshots. */
export class FakeSyncClient implements SyncClient {
  enabledWith: EnableChoice | null = null;
  private listeners = new Set<(state: SyncState) => void>();

  constructor(
    public state: SyncState = DEFAULT_SYNC_STATE,
    public syncedProfiles = 0,
    public failWith: Error | null = null,
  ) {}

  async getState() {
    return this.state;
  }

  watch(callback: (state: SyncState) => void) {
    this.listeners.add(callback);
    return () => void this.listeners.delete(callback);
  }

  async countSyncedProfiles() {
    if (this.failWith) throw this.failWith;
    return this.syncedProfiles;
  }

  async enable(choice: EnableChoice) {
    if (this.failWith) throw this.failWith;
    this.enabledWith = choice;
    this.update({ ...this.state, enabled: true, syncedAt: Date.now() });
  }

  async disable() {
    this.update(DEFAULT_SYNC_STATE);
  }

  update(state: SyncState) {
    this.state = state;
    for (const listener of this.listeners) listener(state);
  }
}
