import { describe, expect, it } from 'vitest';
import { createDefaultState, createProfile } from '../profiles/factories';
import { buildTabScope, usesTabScope } from './tabScope';

describe('buildTabScope', () => {
  it('groups tabs by window and group, skipping ungrouped tabs', () => {
    const scope = buildTabScope(
      [
        { id: 1, windowId: 10, groupId: 5 },
        { id: 2, windowId: 10, groupId: -1 },
        { id: 3, windowId: 11, groupId: 5 },
        { windowId: 11 },
      ],
      [{ id: 5, title: 'Work' }, { id: 6 }],
    );
    expect(scope.windowTabs).toEqual(
      new Map([
        [10, [1, 2]],
        [11, [3]],
      ]),
    );
    expect(scope.groupTabs).toEqual(new Map([[5, [1, 3]]]));
    expect(scope.groupTitles).toEqual(
      new Map([
        [5, 'Work'],
        [6, ''],
      ]),
    );
  });
});

describe('usesTabScope', () => {
  const stateOf = (...profiles: ReturnType<typeof createProfile>[]) => ({
    ...createDefaultState(),
    profiles,
  });

  it('is true only for tab-limited profiles with windows or groups', () => {
    expect(usesTabScope(stateOf(createProfile(0, { tabIds: [1] })))).toBe(false);
    expect(usesTabScope(stateOf(createProfile(0, { windowIds: [1] })))).toBe(false);
    expect(usesTabScope(stateOf(createProfile(0, { tabIds: [], windowIds: [1] })))).toBe(true);
    expect(
      usesTabScope(stateOf(createProfile(0, { tabIds: [], tabGroups: [{ id: 1, title: '' }] }))),
    ).toBe(true);
  });
});
