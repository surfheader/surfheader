import { fakeBrowser } from 'wxt/testing/fake-browser';
import { beforeEach, describe, expect, it } from 'vitest';
import { createProfile } from '../profiles/factories';
import { appState } from '../profiles/storage';
import { createSyncEngine, type SyncArea } from './engine';
import { ORDER_KEY, profileKey } from './reconcile';
import { DEFAULT_SYNC_STATE, syncState } from './state';

class MemoryArea implements SyncArea {
  items = new Map<string, unknown>();
  fail: Error | null = null;

  async get() {
    return Object.fromEntries(this.items);
  }
  async set(items: Record<string, unknown>) {
    if (this.fail) throw this.fail;
    for (const [key, value] of Object.entries(items)) this.items.set(key, value);
  }
  async remove(keys: string[]) {
    if (this.fail) throw this.fail;
    for (const key of keys) this.items.delete(key);
  }
}

async function seed(...names: string[]) {
  const profiles = names.map((name, i) => createProfile(i, { name }));
  await appState.setValue({ profiles, selectedProfileId: profiles[0]!.id, paused: false });
  return profiles;
}

describe('createSyncEngine', () => {
  beforeEach(() => fakeBrowser.reset());

  it('does nothing until sync is turned on', async () => {
    const area = new MemoryArea();
    await seed('One');
    await createSyncEngine(area).run();
    expect(area.items.size).toBe(0);
  });

  it('pushes this device’s profiles when synced storage is empty', async () => {
    const area = new MemoryArea();
    const [one] = await seed('One');
    const engine = createSyncEngine(area, () => 1234);

    expect(await engine.countSyncedProfiles()).toBe(0);
    await engine.enable('use-synced');

    expect(area.items.has(profileKey(one!.id))).toBe(true);
    expect(area.items.has(ORDER_KEY)).toBe(true);
    expect(await syncState.getValue()).toMatchObject({
      enabled: true,
      error: null,
      syncedAt: 1234,
    });
  });

  it('uses the synced profiles when chosen', async () => {
    const area = new MemoryArea();
    await seed('Theirs');
    await createSyncEngine(area).enable('keep-here');
    await seed('Mine');
    await syncState.setValue(DEFAULT_SYNC_STATE);

    const engine = createSyncEngine(area);
    expect(await engine.countSyncedProfiles()).toBe(1);
    await engine.enable('use-synced');

    expect((await appState.getValue()).profiles.map((p) => p.name)).toEqual(['Theirs']);
  });

  it('records a write error and retries on the next run', async () => {
    const area = new MemoryArea();
    await seed('One');
    area.fail = new Error('QUOTA_BYTES quota exceeded');
    const engine = createSyncEngine(area);

    await engine.enable('keep-here');
    expect((await syncState.getValue()).error).toBe('QUOTA_BYTES quota exceeded');
    expect(area.items.size).toBe(0);

    area.fail = null;
    await engine.run();
    expect((await syncState.getValue()).error).toBeNull();
    expect(area.items.size).toBe(2);
  });

  it('holds a conflict until it is resolved', async () => {
    const area = new MemoryArea();
    const [one] = await seed('One');
    const engine = createSyncEngine(area);
    await engine.enable('keep-here');

    // Another device renames it while this one renames it too.
    const key = profileKey(one!.id);
    const entry = area.items.get(key) as { profile: Record<string, unknown> };
    area.items.set(key, { rev: 'other', profile: { ...entry.profile, name: 'Theirs' } });
    const state = await appState.getValue();
    await appState.setValue({ ...state, profiles: [{ ...state.profiles[0]!, name: 'Mine' }] });
    await engine.run();

    expect((await syncState.getValue()).conflicts).toEqual([
      { profileId: one!.id, name: 'Mine', kind: 'edited' },
    ]);

    await engine.resolve(one!.id, 'use-synced');
    expect((await appState.getValue()).profiles[0]!.name).toBe('Theirs');
    expect((await syncState.getValue()).conflicts).toEqual([]);
  });

  it('turns off without touching profiles or synced storage', async () => {
    const area = new MemoryArea();
    await seed('One');
    const engine = createSyncEngine(area);
    await engine.enable('keep-here');

    await engine.disable();
    await appState.setValue({ ...(await appState.getValue()), profiles: [createProfile(0)] });
    await engine.run();

    expect(await syncState.getValue()).toEqual(DEFAULT_SYNC_STATE);
    expect(area.items.size).toBe(2);
    expect([...area.items.values()]).toContainEqual(
      expect.objectContaining({ profile: expect.objectContaining({ name: 'One' }) }),
    );
  });
});
