import { createProfile } from '../profiles/factories';
import type { AppState, Profile } from '../profiles/types';
import type { JsonRecord } from '../transfer/coerce';
import { hashValue } from './hash';
import { fromSyncedProfile, hashProfile, toSyncedProfile } from './syncedProfile';

/**
 * Two-way sync between this device's profiles and the browser's synced
 * storage.
 *
 * Each profile is stored under its own key with a revision id, and the list
 * order under another. The base records, for each profile, the revision this
 * device last saw and a hash of its content then. Comparing against the base
 * shows which side changed:
 *
 * - only this device: push it (or remove it, if deleted here);
 * - only another device: apply it here (or delete it here);
 * - both, with different results: a conflict, left alone until resolved.
 */

export const ORDER_KEY = 'order';
export const PROFILE_KEY_PREFIX = 'profile:';
/** Chrome's `storage.sync` limit per item (key plus JSON value); Firefox's is the same. */
export const MAX_ITEM_BYTES = 8192;

export const profileKey = (id: string) => `${PROFILE_KEY_PREFIX}${id}`;

export interface RemoteProfile {
  rev: string;
  profile: JsonRecord;
}

export interface RemoteOrder {
  rev: string;
  ids: string[];
}

/** What synced storage holds, keyed by profile id. */
export interface RemoteSnapshot {
  profiles: Record<string, RemoteProfile>;
  order: RemoteOrder | null;
}

/** The revision this device last saw, and the hash of the matching content here. */
export interface BaseEntry {
  rev: string;
  hash: string;
}

export interface SyncBase {
  profiles: Record<string, BaseEntry>;
  order: BaseEntry | null;
}

export const EMPTY_BASE: SyncBase = { profiles: {}, order: null };

export type ConflictKind = 'edited' | 'deleted-here' | 'deleted-there';

export interface SyncConflict {
  profileId: string;
  /** The profile's name, from this device or (if deleted here) the other one. */
  name: string;
  kind: ConflictKind;
}

/** Changes from other devices, applied to the latest local state. */
export interface RemoteChanges {
  upserts: JsonRecord[];
  deletes: string[];
  order: string[] | null;
}

export interface ReconcileResult {
  changes: RemoteChanges;
  /** Items to write to synced storage. */
  set: Record<string, unknown>;
  /** Keys to remove from synced storage. */
  remove: string[];
  /** The base once `changes` are applied and `set`/`remove` succeed. */
  base: SyncBase;
  /** The base to keep if writing to synced storage fails: only `changes` are recorded. */
  baseIfWriteFails: SyncBase;
  conflicts: SyncConflict[];
  /** Profiles changed here that are too big to sync. */
  tooLarge: string[];
}

export interface ReconcileOptions {
  newRev: () => string;
  maxItemBytes?: number;
}

const byteLength = (text: string) => new TextEncoder().encode(text).length;

const hashOrder = (ids: string[]) => hashValue(ids);

/** Reads raw synced storage, skipping anything malformed. */
export function parseRemote(items: Record<string, unknown>): RemoteSnapshot {
  const profiles: Record<string, RemoteProfile> = {};
  let order: RemoteOrder | null = null;
  for (const [key, value] of Object.entries(items)) {
    if (!isObject(value) || typeof value.rev !== 'string') continue;
    if (key.startsWith(PROFILE_KEY_PREFIX) && isObject(value.profile)) {
      const id = key.slice(PROFILE_KEY_PREFIX.length);
      profiles[id] = { rev: value.rev, profile: { ...value.profile, id } };
    } else if (key === ORDER_KEY && Array.isArray(value.ids)) {
      order = {
        rev: value.rev,
        ids: value.ids.filter((id): id is string => typeof id === 'string'),
      };
    }
  }
  return { profiles, order };
}

function isObject(value: unknown): value is JsonRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function reconcile(
  state: AppState,
  remote: RemoteSnapshot,
  base: SyncBase,
  { newRev, maxItemBytes = MAX_ITEM_BYTES }: ReconcileOptions,
): ReconcileResult {
  const local = new Map(state.profiles.map((p) => [p.id, p]));
  const ids = new Set([
    ...local.keys(),
    ...Object.keys(remote.profiles),
    ...Object.keys(base.profiles),
  ]);

  const changes: RemoteChanges = { upserts: [], deletes: [], order: null };
  const set: Record<string, unknown> = {};
  const remove: string[] = [];
  const nextProfiles: Record<string, BaseEntry> = {};
  const failProfiles: Record<string, BaseEntry> = {};
  const conflicts: SyncConflict[] = [];
  const tooLarge: string[] = [];

  /** Records the base for a profile; `pushed` entries only stick if the write succeeds. */
  const record = (id: string, entry: BaseEntry | null, pushed: boolean) => {
    if (entry) nextProfiles[id] = entry;
    const kept = pushed ? base.profiles[id] : entry;
    if (kept) failProfiles[id] = kept;
  };

  for (const id of ids) {
    const here = local.get(id);
    const there = remote.profiles[id];
    const seen = base.profiles[id];
    const hereHash = here ? hashProfile(here) : null;
    const changedHere = seen ? hereHash !== seen.hash : here !== undefined;
    const changedThere = seen ? (there?.rev ?? null) !== seen.rev : there !== undefined;

    if (!changedHere && !changedThere) {
      if (seen && (here || there)) record(id, seen, false);
      continue;
    }

    if (changedHere && !changedThere) {
      if (!here) {
        remove.push(profileKey(id));
        record(id, null, true);
        continue;
      }
      const entry: RemoteProfile = { rev: newRev(), profile: toSyncedProfile(here) as JsonRecord };
      const key = profileKey(id);
      if (byteLength(key) + byteLength(JSON.stringify(entry)) > maxItemBytes) {
        tooLarge.push(id);
        if (seen) record(id, seen, false);
        continue;
      }
      set[key] = entry;
      record(id, { rev: entry.rev, hash: hereHash! }, true);
      continue;
    }

    const appliedHash = there ? hashProfile(fromSyncedProfile(there.profile, here)) : null;

    if (!changedHere && changedThere) {
      if (there) {
        changes.upserts.push(there.profile);
        record(id, { rev: there.rev, hash: appliedHash! }, false);
      } else {
        if (here) changes.deletes.push(id);
        record(id, null, false);
      }
      continue;
    }

    // Changed on both sides.
    if (!here && !there) {
      record(id, null, false);
    } else if (here && there && appliedHash === hereHash) {
      record(id, { rev: there.rev, hash: hereHash! }, false);
    } else {
      conflicts.push({
        profileId: id,
        // A profile deleted here only has a name in the other device's version.
        name: here?.name ?? (typeof there?.profile.name === 'string' ? there.profile.name : ''),
        kind: !here ? 'deleted-here' : !there ? 'deleted-there' : 'edited',
      });
      if (seen) record(id, seen, false);
    }
  }

  // The list order, after the changes above.
  const hereIds = state.profiles.map((p) => p.id);
  const projected = projectIds(hereIds, changes);
  const orderChangedHere = base.order ? hashOrder(hereIds) !== base.order.hash : hereIds.length > 0;
  const orderChangedThere = base.order
    ? (remote.order?.rev ?? null) !== base.order.rev
    : remote.order !== null;

  let finalIds = projected;
  let order: BaseEntry | null = base.order;
  let orderIfWriteFails: BaseEntry | null = base.order;
  if (orderChangedThere && remote.order) {
    finalIds = arrange(projected, remote.order.ids);
    order = { rev: remote.order.rev, hash: hashOrder(finalIds) };
    orderIfWriteFails = order;
  }
  if (orderChangedHere) {
    const rev = newRev();
    set[ORDER_KEY] = { rev, ids: finalIds } satisfies RemoteOrder;
    order = { rev, hash: hashOrder(finalIds) };
  } else if (order) {
    order = { rev: order.rev, hash: hashOrder(finalIds) };
    orderIfWriteFails = order;
  }
  if (!sameIds(finalIds, hereIds)) changes.order = finalIds;

  return {
    changes,
    set,
    remove,
    base: { profiles: nextProfiles, order },
    baseIfWriteFails: { profiles: failProfiles, order: orderIfWriteFails },
    conflicts,
    tooLarge,
  };
}

/** Local ids after remote deletes and additions (new profiles go at the end). */
function projectIds(ids: string[], changes: RemoteChanges): string[] {
  const deleted = new Set(changes.deletes);
  const kept = ids.filter((id) => !deleted.has(id));
  const added = changes.upserts.map((p) => p.id as string).filter((id) => !kept.includes(id));
  return [...kept, ...added];
}

/** Orders `ids` like `preferred`; ids it doesn't list keep their relative order at the end. */
function arrange(ids: string[], preferred: string[]): string[] {
  const present = new Set(ids);
  const listed = preferred.filter((id, i) => present.has(id) && preferred.indexOf(id) === i);
  const listedSet = new Set(listed);
  return [...listed, ...ids.filter((id) => !listedSet.has(id))];
}

function sameIds(a: string[], b: string[]): boolean {
  return a.length === b.length && a.every((id, i) => id === b[i]);
}

/** Applies another device's changes to the current local state. */
export function applyRemoteChanges(state: AppState, changes: RemoteChanges): AppState {
  if (changes.upserts.length === 0 && changes.deletes.length === 0 && !changes.order) {
    return state;
  }
  const deleted = new Set(changes.deletes);
  const byId = new Map(state.profiles.filter((p) => !deleted.has(p.id)).map((p) => [p.id, p]));
  for (const raw of changes.upserts) {
    const id = raw.id as string;
    byId.set(id, fromSyncedProfile(raw, byId.get(id)));
  }

  const ids =
    changes.order ??
    projectIds(
      state.profiles.map((p) => p.id),
      changes,
    );
  let profiles: Profile[] = arrange([...byId.keys()], ids).map((id) => byId.get(id)!);
  if (profiles.length === 0) profiles = [createProfile(0)];

  const selectedProfileId = byId.has(state.selectedProfileId)
    ? state.selectedProfileId
    : profiles[0]!.id;
  return { ...state, profiles, selectedProfileId };
}

/** How turning sync on treats profiles already in synced storage. */
export type EnableChoice = 'keep-here' | 'use-synced';

/**
 * A starting base for turning sync on: either this device's profiles count as
 * changed here (so they replace the synced ones), or the synced ones count as
 * changed there (so they replace this device's).
 */
export function baseForEnable(
  state: AppState,
  remote: RemoteSnapshot,
  choice: EnableChoice,
): SyncBase {
  const profiles: Record<string, BaseEntry> = {};
  if (choice === 'keep-here') {
    for (const [id, entry] of Object.entries(remote.profiles)) {
      profiles[id] = { rev: entry.rev, hash: '' };
    }
    return { profiles, order: remote.order ? { rev: remote.order.rev, hash: '' } : null };
  }
  for (const profile of state.profiles) {
    profiles[profile.id] = { rev: '', hash: hashProfile(profile) };
  }
  return { profiles, order: { rev: '', hash: hashOrder(state.profiles.map((p) => p.id)) } };
}

/** How the user settles a conflict. */
export type ConflictChoice = 'keep-here' | 'use-synced';

/** Adjusts the base so the next reconcile pushes this device's version or applies the other one. */
export function baseForResolve(
  base: SyncBase,
  remote: RemoteSnapshot,
  state: AppState,
  profileId: string,
  choice: ConflictChoice,
): SyncBase {
  const here = state.profiles.find((p) => p.id === profileId);
  const there = remote.profiles[profileId];
  const profiles = { ...base.profiles };
  if (choice === 'keep-here') {
    if (there) profiles[profileId] = { rev: there.rev, hash: '' };
    else delete profiles[profileId];
  } else if (here) {
    profiles[profileId] = { rev: '', hash: hashProfile(here) };
  } else {
    delete profiles[profileId];
  }
  return { ...base, profiles };
}
