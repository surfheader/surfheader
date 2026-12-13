import type { SyncEngine } from './engine';
import type { ConflictChoice, EnableChoice } from './reconcile';

/** Requests from SurfHeader pages to the background, which owns syncing. */
export type SyncRequest =
  | { type: 'sync:count' }
  | { type: 'sync:enable'; choice: EnableChoice }
  | { type: 'sync:disable' }
  | { type: 'sync:resolve'; profileId: string; choice: ConflictChoice };

export type SyncResponse = { ok: true; count?: number } | { ok: false; error: string };

const TYPES = new Set<unknown>(['sync:count', 'sync:enable', 'sync:disable', 'sync:resolve']);

export function isSyncRequest(message: unknown): message is SyncRequest {
  return (
    typeof message === 'object' &&
    message !== null &&
    TYPES.has((message as { type?: unknown }).type)
  );
}

export async function handleSyncRequest(
  engine: SyncEngine,
  request: SyncRequest,
): Promise<SyncResponse> {
  try {
    switch (request.type) {
      case 'sync:count':
        return { ok: true, count: await engine.countSyncedProfiles() };
      case 'sync:enable':
        await engine.enable(request.choice);
        return { ok: true };
      case 'sync:disable':
        await engine.disable();
        return { ok: true };
      case 'sync:resolve':
        await engine.resolve(request.profileId, request.choice);
        return { ok: true };
    }
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) };
  }
}
