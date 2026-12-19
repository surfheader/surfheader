import type { Profile } from '../profiles/types';
import type { JsonRecord } from '../transfer/coerce';
import { sanitizeProfile } from '../transfer/surfheaderFormat';
import { hashValue } from './hash';

/**
 * Profile fields that stay on each device: whether it's always on, its tab,
 * window, and group limit (their ids only exist in one browser session), and its time
 * limit (counted from when it was set).
 */
export const DEVICE_FIELDS = [
  'alwaysOn',
  'tabIds',
  'windowIds',
  'tabGroups',
  'activeUntil',
] as const;

type DeviceField = (typeof DEVICE_FIELDS)[number];

/** The part of a profile that syncs between devices. */
export type SyncedProfile = Omit<Profile, DeviceField>;

export function toSyncedProfile(profile: Profile): SyncedProfile {
  const synced: Partial<Profile> = { ...profile };
  for (const field of DEVICE_FIELDS) delete synced[field];
  return synced as SyncedProfile;
}

/** Identifies a profile's synced content, ignoring the fields kept per device. */
export function hashProfile(profile: Profile): string {
  return hashValue(toSyncedProfile(profile));
}

/**
 * Turns synced data from another device into a local profile. The data is
 * re-validated (it may come from another version of SurfHeader) and keeps this
 * device's own settings for the profile, if it has one.
 */
export function fromSyncedProfile(raw: JsonRecord, local: Profile | undefined): Profile {
  const profile = sanitizeProfile(raw, 0, { keepIds: true });
  return {
    ...profile,
    alwaysOn: local?.alwaysOn ?? false,
    tabIds: local?.tabIds ?? null,
    windowIds: local?.windowIds ?? [],
    tabGroups: local?.tabGroups ?? [],
    activeUntil: local?.activeUntil ?? null,
  };
}
