import { createId } from '../profiles/factories';
import { appState, updateAppState } from '../profiles/storage';
import {
  EMPTY_BASE,
  applyRemoteChanges,
  baseForEnable,
  baseForResolve,
  parseRemote,
  reconcile,
  type ConflictChoice,
  type EnableChoice,
  type SyncBase,
} from './reconcile';
import { DEFAULT_SYNC_STATE, syncState } from './state';

/** The parts of `browser.storage.sync` the engine uses. */
export interface SyncArea {
  get(keys: null): Promise<Record<string, unknown>>;
  set(items: Record<string, unknown>): Promise<void>;
  remove(keys: string[]): Promise<void>;
}

export interface SyncEngine {
  /** Brings this device and synced storage up to date, if sync is on. */
  run(): Promise<void>;
  /** How many profiles synced storage holds, to ask before turning sync on. */
  countSyncedProfiles(): Promise<number>;
  enable(choice: EnableChoice): Promise<void>;
  /** Stops syncing. Profiles stay on this device and in synced storage. */
  disable(): Promise<void>;
  /** Settles a conflict by keeping this device's version or using the other device's. */
  resolve(profileId: string, choice: ConflictChoice): Promise<void>;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/**
 * Runs sync against `area`. Calls are serialized, so a run never overlaps
 * another run or a change of settings.
 */
export function createSyncEngine(area: SyncArea, now: () => number = Date.now): SyncEngine {
  let queue: Promise<unknown> = Promise.resolve();
  const serial = <T>(task: () => Promise<T>): Promise<T> => {
    const result = queue.then(task, task);
    queue = result.catch(() => undefined);
    return result;
  };

  async function runWith(base: SyncBase): Promise<void> {
    const remote = parseRemote(await area.get(null));
    const result = reconcile(await appState.getValue(), remote, base, { newRev: createId });

    const { upserts, deletes, order } = result.changes;
    if (upserts.length > 0 || deletes.length > 0 || order) {
      await updateAppState((state) => applyRemoteChanges(state, result.changes));
    }

    let error: string | null = null;
    try {
      if (Object.keys(result.set).length > 0) await area.set(result.set);
      if (result.remove.length > 0) await area.remove(result.remove);
    } catch (cause) {
      error = errorMessage(cause);
    }

    const current = await syncState.getValue();
    await syncState.setValue({
      ...current,
      enabled: true,
      base: error ? result.baseIfWriteFails : result.base,
      conflicts: result.conflicts,
      tooLarge: result.tooLarge,
      error,
      syncedAt: error ? current.syncedAt : now(),
    });
  }

  return {
    run: () =>
      serial(async () => {
        const { enabled, base } = await syncState.getValue();
        if (!enabled) return;
        try {
          await runWith(base);
        } catch (cause) {
          await syncState.setValue({ ...(await syncState.getValue()), error: errorMessage(cause) });
        }
      }),

    countSyncedProfiles: () =>
      serial(async () => Object.keys(parseRemote(await area.get(null)).profiles).length),

    enable: (choice) =>
      serial(async () => {
        const remote = parseRemote(await area.get(null));
        const base =
          Object.keys(remote.profiles).length === 0
            ? EMPTY_BASE
            : baseForEnable(await appState.getValue(), remote, choice);
        await runWith(base);
      }),

    disable: () => serial(() => syncState.setValue(DEFAULT_SYNC_STATE)),

    resolve: (profileId, choice) =>
      serial(async () => {
        const { enabled, base } = await syncState.getValue();
        if (!enabled) return;
        const remote = parseRemote(await area.get(null));
        const state = await appState.getValue();
        await runWith(baseForResolve(base, remote, state, profileId, choice));
      }),
  };
}
