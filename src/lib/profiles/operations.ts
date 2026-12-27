import { createId, createProfile } from './factories';
import { reorderRow } from './rows';
import type { AppState, Profile } from './types';

export type ProfilePatch = Partial<Omit<Profile, 'id'>>;

export type HeaderListKey = 'requestHeaders' | 'responseHeaders';
export type ProfileListKey =
  | HeaderListKey
  | 'cookies'
  | 'setCookies'
  | 'urlFilters'
  | 'initiatorFilters'
  | 'redirects'
  | 'queryParams';

/**
 * Applies `edit` to one of a profile's lists, reading the list from `state`
 * (not a captured copy) so successive edits compose correctly.
 */
export function updateProfileList<K extends ProfileListKey>(
  state: AppState,
  profileId: string,
  key: K,
  edit: (rows: Profile[K]) => Profile[K],
): AppState {
  return {
    ...state,
    profiles: state.profiles.map((p) => (p.id === profileId ? { ...p, [key]: edit(p[key]) } : p)),
  };
}

/** Appends a new numbered profile and selects it. */
export function addProfile(state: AppState): AppState {
  const profile = createProfile(state.profiles.length);
  return { ...state, profiles: [...state.profiles, profile], selectedProfileId: profile.id };
}

/**
 * Inserts a copy of a profile right after it and selects the copy. Every row
 * gets a new id. The copy isn't always on, so it doesn't apply twice alongside
 * the original.
 */
export function duplicateProfile(state: AppState, id: string): AppState {
  const index = state.profiles.findIndex((p) => p.id === id);
  if (index === -1) return state;

  const original = state.profiles[index]!;
  const fresh = <T extends { id: string }>(rows: T[]) =>
    rows.map((r) => ({ ...r, id: createId() }));
  const copy: Profile = {
    ...original,
    id: createId(),
    name: `${original.name || 'Untitled'} copy`,
    alwaysOn: false,
    requestHeaders: fresh(original.requestHeaders),
    responseHeaders: fresh(original.responseHeaders),
    cookies: fresh(original.cookies),
    setCookies: fresh(original.setCookies),
    urlFilters: fresh(original.urlFilters),
    initiatorFilters: fresh(original.initiatorFilters),
    redirects: fresh(original.redirects),
    queryParams: fresh(original.queryParams),
    resourceTypes: [...original.resourceTypes],
    requestMethods: [...original.requestMethods],
    tabIds: original.tabIds && [...original.tabIds],
    windowIds: [...original.windowIds],
    tabGroups: original.tabGroups.map((g) => ({ ...g })),
  };

  const profiles = [...state.profiles];
  profiles.splice(index + 1, 0, copy);
  return { ...state, profiles, selectedProfileId: copy.id };
}

/** Moves a profile to another profile's position, as when dropping a dragged one. */
export function reorderProfiles(state: AppState, activeId: string, overId: string): AppState {
  const profiles = reorderRow(state.profiles, activeId, overId);
  return profiles === state.profiles ? state : { ...state, profiles };
}

/** Appends imported profiles after the existing ones and selects the first imported one. */
export function appendProfiles(state: AppState, profiles: Profile[]): AppState {
  if (profiles.length === 0) return state;
  return {
    ...state,
    profiles: [...state.profiles, ...profiles],
    selectedProfileId: profiles[0]!.id,
  };
}

/**
 * Removes a profile. The last remaining profile can't be removed. If the
 * selected profile is removed, the one after it (or before, if it was last)
 * becomes selected.
 */
export function removeProfile(state: AppState, id: string): AppState {
  const index = state.profiles.findIndex((p) => p.id === id);
  if (index === -1 || state.profiles.length === 1) return state;

  const profiles = state.profiles.filter((p) => p.id !== id);
  const selectedProfileId =
    state.selectedProfileId === id
      ? profiles[Math.min(index, profiles.length - 1)]!.id
      : state.selectedProfileId;

  return { ...state, profiles, selectedProfileId };
}

export function updateProfile(state: AppState, id: string, patch: ProfilePatch): AppState {
  return {
    ...state,
    profiles: state.profiles.map((p) => (p.id === id ? { ...p, ...patch } : p)),
  };
}

export function selectProfile(state: AppState, id: string): AppState {
  if (!state.profiles.some((p) => p.id === id)) return state;
  return { ...state, selectedProfileId: id };
}

export function togglePaused(state: AppState): AppState {
  return { ...state, paused: !state.paused };
}

export function getSelectedProfile(state: AppState): Profile | undefined {
  return state.profiles.find((p) => p.id === state.selectedProfileId);
}
