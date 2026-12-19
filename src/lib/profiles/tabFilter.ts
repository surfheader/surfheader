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

/** An open tab group, as the background sees it. */
export interface GroupInfo {
  id: number;
  title: string;
}

/**
 * Brings profiles' tab groups up to date with the open groups, returning the
 * same state object when nothing changed.
 *
 * - An open group keeps its id and takes its current title, so renames stick.
 * - A group that isn't open (closed, or any group after a restart, when
 *   `restarted` is true since ids are reused) is found again by title: it takes
 *   the id of the one open group with that title, or -1 until there is one.
 * - An unnamed group that isn't open can't be found again, so it's dropped.
 */
export function reconcileTabGroups(
  state: AppState,
  open: readonly GroupInfo[],
  restarted = false,
): AppState {
  let changed = false;
  const profiles = state.profiles.map((profile) => {
    if (profile.tabGroups.length === 0) return profile;
    const tabGroups = profile.tabGroups.flatMap((ref) => {
      const current = restarted ? undefined : open.find((g) => g.id === ref.id);
      if (current) return [{ id: current.id, title: current.title }];
      if (ref.title === '') return [];
      const named = open.filter((g) => g.title === ref.title);
      return [{ id: named.length === 1 ? named[0]!.id : -1, title: ref.title }];
    });
    const same =
      tabGroups.length === profile.tabGroups.length &&
      tabGroups.every((g, i) => {
        const ref = profile.tabGroups[i]!;
        return g.id === ref.id && g.title === ref.title;
      });
    if (same) return profile;
    changed = true;
    return { ...profile, tabGroups };
  });
  return changed ? { ...state, profiles } : state;
}
