import { describe, expect, it } from 'vitest';
import { createDefaultState, createProfile } from './factories';
import { pruneTabIds, pruneWindowIds } from './tabFilter';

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
