// @vitest-environment happy-dom
import { act, cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { createProfile } from '@/lib/profiles/factories';
import { FakeSyncClient } from '@/lib/sync/fakeSyncClient';
import { DEFAULT_SYNC_STATE } from '@/lib/sync/state';
import SyncPanel from './SyncPanel';

const profiles = [createProfile(0, { name: 'Local API' }), createProfile(1, { name: 'Huge' })];

function setup(client: FakeSyncClient) {
  const user = userEvent.setup();
  render(<SyncPanel client={client} profiles={profiles} />);
  return user;
}

const toggle = () => screen.getByRole('switch', { name: 'Sync profiles' });

describe('SyncPanel', () => {
  afterEach(cleanup);

  it('turns on right away when nothing is synced yet', async () => {
    const client = new FakeSyncClient();
    const user = setup(client);
    expect(toggle().getAttribute('aria-checked')).toBe('false');

    await user.click(toggle());

    expect(client.enabledWith).toBe('keep-here');
    expect(toggle().getAttribute('aria-checked')).toBe('true');
    expect(await screen.findByText('Synced just now.')).toBeTruthy();
  });

  it('asks which profiles to use when another device already synced some', async () => {
    const client = new FakeSyncClient(DEFAULT_SYNC_STATE, 3);
    const user = setup(client);

    await user.click(toggle());
    const choice = screen.getByRole('group', { name: 'Choose which profiles to sync' });
    expect(within(choice).getByText(/already synced 3 profiles/)).toBeTruthy();
    expect(client.enabledWith).toBeNull();

    await user.click(within(choice).getByRole('button', { name: 'Use synced profiles' }));
    expect(client.enabledWith).toBe('use-synced');
    expect(screen.queryByRole('group', { name: 'Choose which profiles to sync' })).toBeNull();
  });

  it('can keep this browser’s profiles or cancel', async () => {
    const client = new FakeSyncClient(DEFAULT_SYNC_STATE, 1);
    const user = setup(client);

    await user.click(toggle());
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(toggle().getAttribute('aria-checked')).toBe('false');
    expect(client.enabledWith).toBeNull();

    await user.click(toggle());
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('group')).toBeNull();

    await user.click(toggle());
    await user.click(screen.getByRole('button', { name: "Keep this browser's" }));
    expect(client.enabledWith).toBe('keep-here');
  });

  it('turns off', async () => {
    const client = new FakeSyncClient({ ...DEFAULT_SYNC_STATE, enabled: true, syncedAt: 1 });
    const user = setup(client);
    await screen.findByText(/^Synced/);

    await user.click(toggle());
    expect(client.state.enabled).toBe(false);
    expect(toggle().getAttribute('aria-checked')).toBe('false');
  });

  it('shows errors from turning on', async () => {
    const client = new FakeSyncClient(DEFAULT_SYNC_STATE, 0, new Error('Sync is unavailable'));
    const user = setup(client);

    await user.click(toggle());
    expect(screen.getByRole('alert').textContent).toContain('Sync is unavailable');
    expect(toggle().getAttribute('aria-checked')).toBe('false');
  });

  it('shows sync errors, oversized profiles, and conflicts by name', async () => {
    const client = new FakeSyncClient({
      ...DEFAULT_SYNC_STATE,
      enabled: true,
      error: 'QUOTA_BYTES quota exceeded',
      tooLarge: [profiles[1]!.id],
      conflicts: [{ profileId: profiles[0]!.id, kind: 'edited' }],
    });
    setup(client);

    expect(await screen.findByText(/Couldn't sync: QUOTA_BYTES quota exceeded/)).toBeTruthy();
    expect(screen.getByText(/“Huge” is too big to sync/)).toBeTruthy();
    expect(screen.getByText(/“Local API” changed here and on another device/)).toBeTruthy();
  });

  it('follows changes from the background', async () => {
    const client = new FakeSyncClient();
    setup(client);
    await screen.findByRole('switch');

    act(() => client.update({ ...DEFAULT_SYNC_STATE, enabled: true, syncedAt: null }));
    expect(toggle().getAttribute('aria-checked')).toBe('true');
    expect(screen.getByText('Waiting to sync…')).toBeTruthy();
  });
});
