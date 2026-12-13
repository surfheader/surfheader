import { browser } from 'wxt/browser';
import type { SyncRequest, SyncResponse } from './messages';
import type { ConflictChoice, EnableChoice } from './reconcile';
import { syncState, type SyncState } from './state';

/** What SurfHeader pages need from sync. Injectable so tests and screenshots can fake it. */
export interface SyncClient {
  getState(): Promise<SyncState>;
  watch(callback: (state: SyncState) => void): () => void;
  countSyncedProfiles(): Promise<number>;
  enable(choice: EnableChoice): Promise<void>;
  disable(): Promise<void>;
  resolve(profileId: string, choice: ConflictChoice): Promise<void>;
}

async function send(request: SyncRequest): Promise<SyncResponse & { ok: true }> {
  const response = (await browser.runtime.sendMessage(request)) as SyncResponse | undefined;
  if (!response) throw new Error('SurfHeader’s background page didn’t respond.');
  if (!response.ok) throw new Error(response.error);
  return response;
}

/** Reads sync state directly and asks the background to change it. */
export const browserSyncClient: SyncClient = {
  getState: () => syncState.getValue(),
  watch: (callback) => syncState.watch(callback),
  countSyncedProfiles: async () => (await send({ type: 'sync:count' })).count ?? 0,
  enable: async (choice) => void (await send({ type: 'sync:enable', choice })),
  disable: async () => void (await send({ type: 'sync:disable' })),
  resolve: async (profileId, choice) =>
    void (await send({ type: 'sync:resolve', profileId, choice })),
};
