import { isExpired } from '../rules/compile';
import type { Profile } from './types';

/**
 * Why a profile currently applies nowhere, or `null` if its filters allow it
 * to apply: its time limit has passed, or it's limited to tabs but no tabs,
 * windows, or groups are left.
 */
export function getInactiveReason(profile: Profile, now: number = Date.now()): string | null {
  if (isExpired(profile, now)) return 'Expired';
  if (
    profile.tabIds?.length === 0 &&
    profile.windowIds.length === 0 &&
    profile.tabGroups.length === 0
  ) {
    return 'No tabs';
  }
  return null;
}
