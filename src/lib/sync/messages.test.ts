import { describe, expect, it, vi } from 'vitest';
import type { SyncEngine } from './engine';
import { handleSyncRequest, isSyncRequest } from './messages';

function engine(overrides: Partial<SyncEngine> = {}): SyncEngine {
  return {
    run: vi.fn(async () => undefined),
    countSyncedProfiles: vi.fn(async () => 2),
    enable: vi.fn(async () => undefined),
    disable: vi.fn(async () => undefined),
    resolve: vi.fn(async () => undefined),
    ...overrides,
  };
}

describe('sync messages', () => {
  it('recognizes only sync requests', () => {
    expect(isSyncRequest({ type: 'sync:count' })).toBe(true);
    expect(isSyncRequest({ type: 'other' })).toBe(false);
    expect(isSyncRequest(null)).toBe(false);
  });

  it('routes requests to the engine', async () => {
    const e = engine();
    expect(await handleSyncRequest(e, { type: 'sync:count' })).toEqual({ ok: true, count: 2 });
    expect(await handleSyncRequest(e, { type: 'sync:enable', choice: 'use-synced' })).toEqual({
      ok: true,
    });
    expect(e.enable).toHaveBeenCalledWith('use-synced');
    await handleSyncRequest(e, { type: 'sync:disable' });
    expect(e.disable).toHaveBeenCalled();
    await handleSyncRequest(e, { type: 'sync:resolve', profileId: 'p1', choice: 'keep-here' });
    expect(e.resolve).toHaveBeenCalledWith('p1', 'keep-here');
  });

  it('reports failures instead of throwing', async () => {
    const e = engine({
      countSyncedProfiles: async () => {
        throw new Error('storage.sync is disabled');
      },
    });
    expect(await handleSyncRequest(e, { type: 'sync:count' })).toEqual({
      ok: false,
      error: 'storage.sync is disabled',
    });
  });
});
