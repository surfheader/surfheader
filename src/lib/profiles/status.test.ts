import { describe, expect, it } from 'vitest';
import { createProfile } from './factories';
import { getInactiveReason } from './status';

describe('getInactiveReason', () => {
  const now = 1_000_000;

  it('is null while the profile can apply', () => {
    expect(getInactiveReason(createProfile(0), now)).toBeNull();
    expect(
      getInactiveReason(createProfile(0, { tabIds: [3], activeUntil: now + 1 }), now),
    ).toBeNull();
  });

  it('explains an expired time limit first, then an empty tab list', () => {
    expect(getInactiveReason(createProfile(0, { activeUntil: now }), now)).toBe('Expired');
    expect(getInactiveReason(createProfile(0, { tabIds: [] }), now)).toBe('No tabs');
    expect(getInactiveReason(createProfile(0, { tabIds: [], windowIds: [1] }), now)).toBeNull();
    expect(getInactiveReason(createProfile(0, { tabIds: [], activeUntil: now - 1 }), now)).toBe(
      'Expired',
    );
  });
});
