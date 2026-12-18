import type { AppState } from './types';

/**
 * Drops tab ids that fail `keep` from every tab-limited profile. Returns the
 * same state object when nothing changed, so callers can skip the write.
 */
export function pruneTabIds(state: AppState, keep: (tabId: number) => boolean): AppState {
  let changed = false;
  const profiles = state.profiles.map((profile) => {
    if (profile.tabIds === null) return profile;
    const tabIds = profile.tabIds.filter(keep);
    if (tabIds.length === profile.tabIds.length) return profile;
    changed = true;
    return { ...profile, tabIds };
  });
  return changed ? { ...state, profiles } : state;
}

/**
 * Drops window ids that fail `keep` from every profile. Returns the same state
 * object when nothing changed, so callers can skip the write.
 */
export function pruneWindowIds(state: AppState, keep: (windowId: number) => boolean): AppState {
  let changed = false;
  const profiles = state.profiles.map((profile) => {
    const windowIds = profile.windowIds.filter(keep);
    if (windowIds.length === profile.windowIds.length) return profile;
    changed = true;
    return { ...profile, windowIds };
  });
  return changed ? { ...state, profiles } : state;
}
