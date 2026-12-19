import { describe, expect, it } from 'vitest';
import { createDefaultState, createProfile } from './factories';
import { pruneTabIds, pruneWindowIds, reconcileTabGroups } from './tabFilter';

describe('pruneTabIds', () => {
  it('drops tabs that fail the check, leaving unlimited profiles alone', () => {
    const limited = createProfile(0, { tabIds: [1, 2, 3] });
    const everywhere = createProfile(1);
    const state = { ...createDefaultState(), profiles: [limited, everywhere] };

    const next = pruneTabIds(state, (id) => id !== 2);

    expect(next.profiles[0]!.tabIds).toEqual([1, 3]);
    expect(next.profiles[1]).toBe(everywhere);
  });

  it('keeps an emptied profile tab-limited instead of applying everywhere', () => {
    const state = { ...createDefaultState(), profiles: [createProfile(0, { tabIds: [7] })] };
    expect(pruneTabIds(state, () => false).profiles[0]!.tabIds).toEqual([]);
  });

  it('returns the same state when nothing changes', () => {
    const state = { ...createDefaultState(), profiles: [createProfile(0, { tabIds: [1] })] };
    expect(pruneTabIds(state, () => true)).toBe(state);
  });
});

describe('pruneWindowIds', () => {
  it('drops windows that fail the check, returning the same state when nothing changes', () => {
    const profile = createProfile(0, { tabIds: [], windowIds: [1, 2] });
    const state = { ...createDefaultState(), profiles: [profile] };

    expect(pruneWindowIds(state, (id) => id !== 2).profiles[0]!.windowIds).toEqual([1]);
    expect(pruneWindowIds(state, () => true)).toBe(state);
  });
});

describe('reconcileTabGroups', () => {
  const stateWithGroups = (tabGroups: { id: number; title: string }[]) => ({
    ...createDefaultState(),
    profiles: [createProfile(0, { tabIds: [], tabGroups })],
  });
  const groupsOf = (state: ReturnType<typeof stateWithGroups>) => state.profiles[0]!.tabGroups;

  it('follows renames of open groups', () => {
    const state = stateWithGroups([{ id: 1, title: 'Old' }]);
    expect(groupsOf(reconcileTabGroups(state, [{ id: 1, title: 'New' }]))).toEqual([
      { id: 1, title: 'New' },
    ]);
  });

  it('keeps closed named groups to find by title, and drops unnamed ones', () => {
    const state = stateWithGroups([
      { id: 1, title: 'Work' },
      { id: 2, title: '' },
    ]);
    expect(groupsOf(reconcileTabGroups(state, []))).toEqual([{ id: -1, title: 'Work' }]);
    expect(groupsOf(reconcileTabGroups(state, [{ id: 7, title: 'Work' }]))).toEqual([
      { id: 7, title: 'Work' },
    ]);
  });

  it('after a restart, finds groups by title only, since ids are reused', () => {
    const state = stateWithGroups([
      { id: 1, title: 'Work' },
      { id: 2, title: 'Docs' },
    ]);
    const open = [
      { id: 1, title: 'Something else' },
      { id: 5, title: 'Docs' },
      { id: 6, title: 'Docs' },
    ];
    expect(groupsOf(reconcileTabGroups(state, open, true))).toEqual([
      { id: -1, title: 'Work' },
      { id: -1, title: 'Docs' },
    ]);
  });

  it('returns the same state when nothing changes', () => {
    const state = stateWithGroups([{ id: 1, title: 'Work' }]);
    expect(reconcileTabGroups(state, [{ id: 1, title: 'Work' }])).toBe(state);
  });
});
