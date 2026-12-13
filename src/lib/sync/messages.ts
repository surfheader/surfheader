import type { SyncEngine } from './engine';
import type { EnableChoice } from './reconcile';

/** Requests from SurfHeader pages to the background, which owns syncing. */
export type SyncRequest =
  { type: 'sync:count' } | { type: 'sync:enable'; choice: EnableChoice } | { type: 'sync:disable' };

export type SyncResponse = { ok: true; count?: number } | { ok: false; error: string };

export function isSyncRequest(message: unknown): message is SyncRequest {
  if (typeof message !== 'object' || message === null) return false;
  const { type } = message as { type?: unknown };
  return type === 'sync:count' || type === 'sync:enable' || type === 'sync:disable';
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
    }
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) };
  }
}
