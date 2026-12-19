import { describe, expect, it } from 'vitest';
import { createHeaderRule, createProfile, createSetCookieRule } from '../profiles/factories';
import type { AppState, Profile } from '../profiles/types';
import {
  EMPTY_BASE,
  ORDER_KEY,
  applyRemoteChanges,
  baseForEnable,
  baseForResolve,
  parseRemote,
  profileKey,
  reconcile,
  type ConflictChoice,
  type EnableChoice,
  type SyncBase,
  type SyncConflict,
} from './reconcile';
import { toSyncedProfile } from './syncedProfile';

let revs = 0;
const newRev = () => `r${++revs}`;

/** One browser: its local state and sync base, sharing `cloud` with other devices. */
class Device {
  base: SyncBase = EMPTY_BASE;
  conflicts: SyncConflict[] = [];
  tooLarge: string[] = [];
  failWrites = false;

  constructor(
    public state: AppState,
    private cloud: Map<string, unknown>,
    private maxItemBytes?: number,
  ) {}

  sync() {
    const result = reconcile(this.state, this.remote(), this.base, {
      newRev,
      maxItemBytes: this.maxItemBytes,
    });
    this.state = applyRemoteChanges(this.state, result.changes);
    this.conflicts = result.conflicts;
    this.tooLarge = result.tooLarge;
    if (this.failWrites) {
      this.base = result.baseIfWriteFails;
      return result;
    }
    for (const [key, value] of Object.entries(result.set)) this.cloud.set(key, value);
    for (const key of result.remove) this.cloud.delete(key);
    this.base = result.base;
    return result;
  }

  enable(choice: EnableChoice) {
    const remote = this.remote();
    if (Object.keys(remote.profiles).length > 0) {
      this.base = baseForEnable(this.state, remote, choice);
    }
    return this.sync();
  }

  resolve(profileId: string, choice: ConflictChoice) {
    this.base = baseForResolve(this.base, this.remote(), this.state, profileId, choice);
    return this.sync();
  }

  edit(id: string, patch: Partial<Profile>) {
    this.state = {
      ...this.state,
      profiles: this.state.profiles.map((p) => (p.id === id ? { ...p, ...patch } : p)),
    };
  }

  names() {
    return this.state.profiles.map((p) => p.name);
  }

  private remote() {
    return parseRemote(Object.fromEntries(this.cloud));
  }
}

function stateOf(...profiles: Profile[]): AppState {
  return { profiles, selectedProfileId: profiles[0]!.id, paused: false };
}

function profile(name: string, overrides: Partial<Profile> = {}): Profile {
  return createProfile(0, {
    name,
    requestHeaders: [createHeaderRule({ name: 'X-Test', value: name })],
    ...overrides,
  });
}

/** Two devices: A has synced `profiles`, and B has joined using them. */
function pair(...profiles: Profile[]) {
  const cloud = new Map<string, unknown>();
  const a = new Device(stateOf(...profiles), cloud);
  a.enable('keep-here');
  const b = new Device(stateOf(profile('B default')), cloud);
  b.enable('use-synced');
  return { cloud, a, b };
}

describe('reconcile', () => {
  it('pushes every profile and the order when sync first turns on', () => {
    const cloud = new Map<string, unknown>();
    const one = profile('One');
    const two = profile('Two');
    const device = new Device(stateOf(one, two), cloud);

    const result = device.sync();

    expect(Object.keys(result.set).sort()).toEqual(
      [profileKey(one.id), profileKey(two.id), ORDER_KEY].sort(),
    );
    expect(cloud.get(ORDER_KEY)).toMatchObject({ ids: [one.id, two.id] });
    expect(device.sync().set).toEqual({});
  });

  it("doesn't sync always-on, tab limits, or time limits", () => {
    const cloud = new Map<string, unknown>();
    const local = profile('Local', {
      alwaysOn: true,
      tabIds: [4],
      windowIds: [1],
      activeUntil: 99,
    });
    new Device(stateOf(local), cloud).sync();

    const stored = cloud.get(profileKey(local.id)) as { profile: Record<string, unknown> };
    expect(stored.profile).toEqual(toSyncedProfile(local));
    expect(stored.profile).not.toHaveProperty('alwaysOn');
    expect(stored.profile).not.toHaveProperty('windowIds');
  });

  it("joins with the synced profiles, replacing this device's", () => {
    const { a, b } = pair(profile('One'), profile('Two'));

    expect(b.names()).toEqual(['One', 'Two']);
    expect(b.state.profiles.map((p) => p.id)).toEqual(a.state.profiles.map((p) => p.id));
    expect(b.state.selectedProfileId).toBe(a.state.profiles[0]!.id);
  });

  it("joins keeping this device's profiles, replacing the synced ones", () => {
    const { cloud, a } = pair(profile('One'));
    const c = new Device(stateOf(profile('Mine')), cloud);
    c.enable('keep-here');

    a.sync();
    expect(a.names()).toEqual(['Mine']);
    expect([...cloud.keys()].filter((k) => k !== ORDER_KEY)).toHaveLength(1);
  });

  it('keeps per-device fields when another device edits a profile', () => {
    const { a, b } = pair(profile('One'));
    const id = a.state.profiles[0]!.id;
    b.edit(id, { alwaysOn: true, activeUntil: 123 });
    b.sync();

    a.edit(id, { name: 'Renamed' });
    a.sync();
    b.sync();

    expect(b.state.profiles[0]).toMatchObject({
      name: 'Renamed',
      alwaysOn: true,
      activeUntil: 123,
    });
    expect(a.state.profiles[0]!.alwaysOn).toBe(false);
  });

  it('syncs filters such as request methods', () => {
    const { a, b } = pair(profile('One'));
    const id = a.state.profiles[0]!.id;
    a.edit(id, { requestMethods: ['post', 'put'], resourceTypes: ['xmlhttprequest'] });
    a.sync();
    b.sync();

    expect(b.state.profiles[0]).toMatchObject({
      requestMethods: ['post', 'put'],
      resourceTypes: ['xmlhttprequest'],
    });
  });

  it('syncs cookies to set', () => {
    const { a, b } = pair(profile('One'));
    const id = a.state.profiles[0]!.id;
    const cookie = createSetCookieRule({ name: 'id', value: '1', maxAge: 60, httpOnly: true });
    a.edit(id, { setCookies: [cookie] });
    a.sync();
    b.sync();

    expect(b.state.profiles[0]!.setCookies).toEqual([cookie]);
  });

  it('syncs additions, deletions, and reordering', () => {
    const one = profile('One');
    const two = profile('Two');
    const { a, b } = pair(one, two);

    a.state = { ...a.state, profiles: [two, one, profile('Three')] };
    a.sync();
    b.sync();
    expect(b.names()).toEqual(['Two', 'One', 'Three']);

    b.state = { ...b.state, profiles: b.state.profiles.filter((p) => p.name !== 'One') };
    b.sync();
    a.sync();
    expect(a.names()).toEqual(['Two', 'Three']);
  });

  it('merges profiles added on both devices at once', () => {
    const { a, b } = pair(profile('One'));
    a.state = { ...a.state, profiles: [...a.state.profiles, profile('From A')] };
    b.state = { ...b.state, profiles: [...b.state.profiles, profile('From B')] };

    a.sync();
    b.sync();
    a.sync();

    expect(b.names()).toEqual(['One', 'From A', 'From B']);
    expect(a.names()).toEqual(b.names());
    expect(a.sync().set).toEqual({});
    expect(b.sync().set).toEqual({});
  });

  it('settles quietly when both devices make the same edit', () => {
    const { a, b } = pair(profile('One'));
    const id = a.state.profiles[0]!.id;
    a.edit(id, { name: 'Same' });
    b.edit(id, { name: 'Same' });

    a.sync();
    b.sync();
    expect(b.conflicts).toEqual([]);
  });

  it('holds a profile edited on both devices as a conflict', () => {
    const { a, b } = pair(profile('One'));
    const id = a.state.profiles[0]!.id;
    a.edit(id, { name: 'From A' });
    b.edit(id, { name: 'From B' });

    a.sync();
    const result = b.sync();

    expect(b.conflicts).toEqual([{ profileId: id, name: 'From B', kind: 'edited' }]);
    expect(b.names()).toEqual(['From B']);
    expect(result.set).not.toHaveProperty(profileKey(id));
    expect(b.sync().conflicts).toEqual(b.conflicts);
  });

  it("resolves a conflict with this device's version", () => {
    const { a, b } = pair(profile('One'));
    const id = a.state.profiles[0]!.id;
    a.edit(id, { name: 'From A' });
    b.edit(id, { name: 'From B' });
    a.sync();
    b.sync();

    b.resolve(id, 'keep-here');
    a.sync();

    expect(b.conflicts).toEqual([]);
    expect(a.names()).toEqual(['From B']);
  });

  it('resolves a conflict with the synced version', () => {
    const { a, b } = pair(profile('One'));
    const id = a.state.profiles[0]!.id;
    a.edit(id, { name: 'From A' });
    b.edit(id, { name: 'From B' });
    a.sync();
    b.sync();

    b.resolve(id, 'use-synced');

    expect(b.conflicts).toEqual([]);
    expect(b.names()).toEqual(['From A']);
    expect(b.sync().set).toEqual({});
  });

  it('holds an edit here against a deletion there, and resolves either way', () => {
    const keep = pair(profile('One'), profile('Two'));
    const id = keep.a.state.profiles[0]!.id;
    keep.a.state = { ...keep.a.state, profiles: keep.a.state.profiles.slice(1) };
    keep.a.sync();
    keep.b.edit(id, { name: 'Edited' });
    keep.b.sync();

    expect(keep.b.conflicts).toEqual([{ profileId: id, name: 'Edited', kind: 'deleted-there' }]);
    keep.b.resolve(id, 'keep-here');
    keep.a.sync();
    expect(keep.a.names()).toContain('Edited');

    const drop = pair(profile('One'), profile('Two'));
    const dropId = drop.a.state.profiles[0]!.id;
    drop.a.state = { ...drop.a.state, profiles: drop.a.state.profiles.slice(1) };
    drop.a.sync();
    drop.b.edit(dropId, { name: 'Edited' });
    drop.b.sync();
    drop.b.resolve(dropId, 'use-synced');
    expect(drop.b.names()).toEqual(['Two']);
  });

  it('holds a deletion here against an edit there', () => {
    const { a, b } = pair(profile('One'), profile('Two'));
    const id = a.state.profiles[0]!.id;
    a.edit(id, { name: 'Edited' });
    a.sync();
    b.state = { ...b.state, profiles: b.state.profiles.slice(1) };
    b.sync();

    expect(b.conflicts).toEqual([{ profileId: id, name: 'Edited', kind: 'deleted-here' }]);
    b.resolve(id, 'use-synced');
    expect(b.names()).toEqual(['Two', 'Edited']);
  });

  it("skips profiles too big to sync and retries them once they're smaller", () => {
    const cloud = new Map<string, unknown>();
    const big = profile('Big', {
      requestHeaders: [createHeaderRule({ name: 'X-Big', value: 'x'.repeat(2000) })],
    });
    const device = new Device(stateOf(big, profile('Small')), cloud, 1000);

    device.sync();
    expect(device.tooLarge).toEqual([big.id]);
    expect(cloud.has(profileKey(big.id))).toBe(false);

    device.edit(big.id, { requestHeaders: [] });
    device.sync();
    expect(device.tooLarge).toEqual([]);
    expect(cloud.has(profileKey(big.id))).toBe(true);
  });

  it('retries pushes when writing to synced storage fails', () => {
    const cloud = new Map<string, unknown>();
    const device = new Device(stateOf(profile('One')), cloud);
    device.failWrites = true;
    device.sync();
    expect(cloud.size).toBe(0);

    device.failWrites = false;
    device.sync();
    expect(cloud.size).toBe(2);
  });

  it('keeps one profile when another device deletes them all', () => {
    const one = profile('One');
    const two = profile('Two');
    const { a, b } = pair(one, two);
    a.state = { ...a.state, profiles: [profile('New')] };
    a.sync();
    b.sync();
    expect(b.names()).toEqual(['New']);
    expect(b.state.selectedProfileId).toBe(b.state.profiles[0]!.id);
  });

  it('re-validates synced profiles from other versions', () => {
    const cloud = new Map<string, unknown>([
      [profileKey('p1'), { rev: 'x', profile: { name: 'Old', requestHeaders: [{ name: 'A' }] } }],
      [profileKey('bad'), 'not an entry'],
      [ORDER_KEY, { rev: 'y', ids: ['p1', 7] }],
    ]);
    const device = new Device(stateOf(profile('Mine')), cloud);
    device.enable('use-synced');

    expect(device.state.profiles).toHaveLength(1);
    expect(device.state.profiles[0]).toMatchObject({
      id: 'p1',
      name: 'Old',
      cookies: [],
      requestHeaders: [expect.objectContaining({ name: 'A', value: '' })],
    });
  });
});

describe('applyRemoteChanges', () => {
  it('returns the same state when nothing changed', () => {
    const state = stateOf(profile('One'));
    expect(applyRemoteChanges(state, { upserts: [], deletes: [], order: null })).toBe(state);
  });
});
