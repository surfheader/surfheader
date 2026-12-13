// @vitest-environment happy-dom
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ConflictChoice, SyncConflict } from '@/lib/sync/reconcile';
import SyncConflictBanner from './SyncConflictBanner';

const conflicts: SyncConflict[] = [
  { profileId: 'a', name: 'Local API', kind: 'edited' },
  { profileId: 'b', name: 'Staging', kind: 'deleted-there' },
  { profileId: 'c', name: 'Old', kind: 'deleted-here' },
];

function setup(
  onResolve = vi.fn<(profileId: string, choice: ConflictChoice) => Promise<void>>(async () => {}),
) {
  const user = userEvent.setup();
  render(<SyncConflictBanner conflicts={conflicts} onResolve={onResolve} />);
  const item = (name: string) => screen.getByText(new RegExp(`“${name}”`)).closest('li')!;
  return { user, onResolve, item };
}

describe('SyncConflictBanner', () => {
  afterEach(cleanup);

  it('renders nothing without conflicts', () => {
    const { container } = render(<SyncConflictBanner conflicts={[]} onResolve={vi.fn()} />);
    expect(container.innerHTML).toBe('');
  });

  it('describes each conflict and offers choices that fit it', () => {
    const { item } = setup();
    expect(screen.getByRole('region', { name: 'Sync conflicts' })).toBeTruthy();

    expect(item('Local API').textContent).toContain('changed here and on another device');
    expect(within(item('Staging')).getByRole('button', { name: 'Delete it' })).toBeTruthy();
    expect(within(item('Old')).getByRole('button', { name: 'Restore it' })).toBeTruthy();
  });

  it("keeps this browser's version or uses the other device's", async () => {
    const { user, onResolve, item } = setup();

    await user.click(
      within(item('Local API')).getByRole('button', { name: 'Keep this browser’s' }),
    );
    await user.click(within(item('Old')).getByRole('button', { name: 'Restore it' }));

    expect(onResolve.mock.calls).toEqual([
      ['a', 'keep-here'],
      ['c', 'use-synced'],
    ]);
  });

  it('shows an error if settling fails', async () => {
    const { user, item } = setup(
      vi.fn(async () => {
        throw new Error('Sync is unavailable');
      }),
    );

    await user.click(within(item('Staging')).getByRole('button', { name: 'Keep it' }));
    expect(screen.getByRole('alert').textContent).toContain('Sync is unavailable');
  });
});
