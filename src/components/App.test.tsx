// @vitest-environment happy-dom
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createFakePermissions } from '@/lib/permissions/fakePermissions';
import { appState } from '@/lib/profiles/storage';
import { FakeSyncClient } from '@/lib/sync/fakeSyncClient';
import { DEFAULT_SYNC_STATE } from '@/lib/sync/state';
import { createFakeTabs } from '@/lib/tabs/fakeTabs';
import App, { type AppProps } from './App';

async function renderApp({
  hostAccess = true,
  grantOnRequest = true,
  ...props
}: { hostAccess?: boolean; grantOnRequest?: boolean } & Omit<AppProps, 'permissions'> = {}) {
  const user = userEvent.setup();
  render(
    <App
      permissions={createFakePermissions(hostAccess, grantOnRequest).api}
      tabs={createFakeTabs([{ id: 42, title: 'My app' }], 42).api}
      {...props}
    />,
  );
  await screen.findByRole('navigation', { name: 'Profiles' });
  return user;
}

function profileButtons() {
  const nav = screen.getByRole('navigation', { name: 'Profiles' });
  // Skip the drag handles, which are buttons too.
  return within(within(nav).getByRole('list'))
    .getAllByRole('button')
    .filter((b) => !b.getAttribute('aria-label')?.startsWith('Reorder '));
}

describe('popup', () => {
  beforeEach(() => {
    fakeBrowser.reset();
  });
  afterEach(cleanup);

  it('shows the default profile', async () => {
    await renderApp();
    expect(profileButtons()).toHaveLength(1);
    expect(screen.getByLabelText('Name')).toHaveProperty('value', 'Profile 1');
  });

  it('asks about sync conflicts until they are settled', async () => {
    const sync = new FakeSyncClient({
      ...DEFAULT_SYNC_STATE,
      enabled: true,
      conflicts: [{ profileId: 'p1', name: 'Staging', kind: 'edited' }],
    });
    const user = await renderApp({ sync });

    const banner = await screen.findByRole('region', { name: 'Sync conflicts' });
    await user.click(within(banner).getByRole('button', { name: 'Use the other device’s' }));

    expect(sync.resolved).toEqual([{ profileId: 'p1', choice: 'use-synced' }]);
    expect(screen.queryByRole('region', { name: 'Sync conflicts' })).toBeNull();
  });

  it('adds a profile and selects it', async () => {
    const user = await renderApp();
    await user.click(screen.getByRole('button', { name: '+ New profile' }));

    expect(profileButtons()).toHaveLength(2);
    expect(screen.getByLabelText('Name')).toHaveProperty('value', 'Profile 2');
    expect(profileButtons()[1]!.getAttribute('aria-current')).toBe('true');
  });

  it('renames a profile without dropping keystrokes and persists it', async () => {
    const user = await renderApp();
    const name = screen.getByLabelText('Name');
    await user.clear(name);
    await user.type(name, 'Staging API');

    expect(name).toHaveProperty('value', 'Staging API');
    expect(profileButtons()[0]!.textContent).toContain('Staging API');
    await waitFor(async () =>
      expect((await appState.getValue()).profiles[0]!.name).toBe('Staging API'),
    );
  });

  it('duplicates the selected profile and persists the copy', async () => {
    const user = await renderApp();
    await user.click(screen.getByRole('button', { name: 'Duplicate profile' }));

    expect(profileButtons().map((b) => b.textContent)).toEqual([
      expect.stringContaining('Profile 1'),
      expect.stringContaining('Profile 1 copy'),
    ]);
    expect((screen.getByLabelText('Name') as HTMLInputElement).value).toBe('Profile 1 copy');
    await waitFor(async () =>
      expect((await appState.getValue()).profiles.map((p) => p.name)).toEqual([
        'Profile 1',
        'Profile 1 copy',
      ]),
    );
  });

  it('switches between profiles', async () => {
    const user = await renderApp();
    await user.click(screen.getByRole('button', { name: '+ New profile' }));
    await user.click(profileButtons()[0]!);

    expect(screen.getByLabelText('Name')).toHaveProperty('value', 'Profile 1');
  });

  it('deletes a profile after confirmation, but never the last one', async () => {
    const user = await renderApp();
    const lastProfileDelete = screen.getByRole('button', { name: "Can't delete the last profile" });
    expect(lastProfileDelete.getAttribute('aria-disabled')).toBe('true');
    await user.click(lastProfileDelete);
    expect(screen.queryByRole('group', { name: 'Confirm delete' })).toBeNull();

    await user.click(screen.getByRole('button', { name: '+ New profile' }));
    await user.click(screen.getByRole('button', { name: 'Delete profile' }));
    const confirm = screen.getByRole('group', { name: 'Confirm delete' });
    expect(confirm.textContent).toContain('Delete Profile 2?');
    // The confirmation replaces the color and always-on row while it's open.
    expect(screen.queryByRole('switch', { name: 'Always on' })).toBeNull();
    expect(document.activeElement).toBe(within(confirm).getByRole('button', { name: 'Cancel' }));
    await user.click(within(confirm).getByRole('button', { name: 'Delete' }));

    expect(profileButtons()).toHaveLength(1);
    expect(screen.getByLabelText('Name')).toHaveProperty('value', 'Profile 1');
  });

  it('cancels a delete with Escape and returns focus to the delete button', async () => {
    const user = await renderApp();
    await user.click(screen.getByRole('button', { name: '+ New profile' }));
    await user.click(screen.getByRole('button', { name: 'Delete profile' }));
    await user.keyboard('{Escape}');

    expect(screen.queryByRole('group', { name: 'Confirm delete' })).toBeNull();
    expect(profileButtons()).toHaveLength(2);
    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Delete profile' })),
    );
  });

  it('drops a pending delete when switching profiles', async () => {
    const user = await renderApp();
    await user.click(screen.getByRole('button', { name: '+ New profile' }));
    await user.click(screen.getByRole('button', { name: 'Delete profile' }));
    await user.click(profileButtons()[0]!);
    expect(screen.queryByRole('group', { name: 'Confirm delete' })).toBeNull();
  });

  it('toggles always-on and color', async () => {
    const user = await renderApp();
    await user.click(screen.getByRole('switch', { name: 'Always on' }));
    const colors = screen.getAllByRole('radio');
    await user.click(colors[2]!);

    expect(screen.getByRole('switch', { name: 'Always on' }).getAttribute('aria-checked')).toBe(
      'true',
    );
    expect(colors[2]!.getAttribute('aria-checked')).toBe('true');
    await waitFor(async () => expect((await appState.getValue()).profiles[0]!.alwaysOn).toBe(true));
  });

  it('pauses and resumes', async () => {
    const user = await renderApp();
    await user.click(screen.getByRole('button', { name: 'Active' }));

    expect(screen.getByRole('button', { name: 'Paused' })).toBeTruthy();
    await waitFor(async () => expect((await appState.getValue()).paused).toBe(true));
  });

  it('persists header edits to the selected profile', async () => {
    const user = await renderApp();
    await user.type(screen.getByLabelText('Header name'), 'X-Debug');
    await user.type(screen.getByLabelText('Header value'), 'on');

    await waitFor(async () =>
      expect((await appState.getValue()).profiles[0]!.requestHeaders[0]).toMatchObject({
        name: 'X-Debug',
        value: 'on',
      }),
    );
  });

  it('shows each profile its own headers', async () => {
    const user = await renderApp();
    await user.type(screen.getByLabelText('Header name'), 'X-First');
    await user.click(screen.getByRole('button', { name: '+ New profile' }));

    expect(screen.getByLabelText('Header name')).toHaveProperty('value', '');
    await user.click(profileButtons()[0]!);
    expect(screen.getByLabelText('Header name')).toHaveProperty('value', 'X-First');
  });

  it('imports profiles from settings, selects the first, and persists them', async () => {
    const user = await renderApp();
    await user.click(screen.getByRole('button', { name: 'Settings' }));
    await user.click(screen.getByLabelText('Export JSON'));
    await user.paste(
      JSON.stringify([{ title: 'From ModHeader', headers: [{ name: 'X-Legacy', value: '1' }] }]),
    );
    await user.click(screen.getByRole('button', { name: 'Import' }));
    expect(screen.getByText('Imported 1 profile.')).toBeTruthy();
    await user.click(profileButtons()[1]!);

    expect(profileButtons()).toHaveLength(2);
    expect(screen.getByLabelText('Name')).toHaveProperty('value', 'From ModHeader');
    expect(screen.getByLabelText('Header name')).toHaveProperty('value', 'X-Legacy');
    await waitFor(async () =>
      expect((await appState.getValue()).profiles.map((p) => p.name)).toEqual([
        'Profile 1',
        'From ModHeader',
      ]),
    );
  });

  it("doesn't show the site-access banner when access is granted", async () => {
    await renderApp({ hostAccess: true });
    expect(screen.queryByText('SurfHeader needs access to websites')).toBeNull();
  });

  it('asks for site access and hides the banner once granted', async () => {
    const user = await renderApp({ hostAccess: false, grantOnRequest: true });
    expect(await screen.findByText('SurfHeader needs access to websites')).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Grant access' }));

    await waitFor(() =>
      expect(screen.queryByText('SurfHeader needs access to websites')).toBeNull(),
    );
  });

  it('keeps the banner and explains when access is declined', async () => {
    const user = await renderApp({ hostAccess: false, grantOnRequest: false });
    await user.click(await screen.findByRole('button', { name: 'Grant access' }));

    expect(await screen.findByText('Access was not granted.')).toBeTruthy();
    expect(screen.getByText('SurfHeader needs access to websites')).toBeTruthy();
  });

  it('opens the full-page view from the popup', async () => {
    const onOpenFullPage = vi.fn();
    const user = await renderApp({ onOpenFullPage });

    await user.click(screen.getByRole('button', { name: /Open in tab/ }));

    expect(onOpenFullPage).toHaveBeenCalledOnce();
  });

  it('shows the same editor in the full-page view, without the open-in-tab button', async () => {
    const user = await renderApp({ layout: 'page' });

    expect(screen.queryByRole('button', { name: /Open in tab/ })).toBeNull();
    await user.type(screen.getByLabelText('Header name'), 'X-Full-Page');
    await waitFor(async () =>
      expect((await appState.getValue()).profiles[0]!.requestHeaders[0]!.name).toBe('X-Full-Page'),
    );
  });

  it('opens settings from the sidebar and returns to the profile', async () => {
    const user = await renderApp();
    const settings = screen.getByRole('button', { name: 'Settings' });

    await user.click(settings);
    expect(screen.getByRole('heading', { name: 'Settings' })).toBeTruthy();
    expect(screen.queryByLabelText('Name')).toBeNull();
    expect(settings.getAttribute('aria-pressed')).toBe('true');

    await user.click(screen.getAllByRole('button', { name: 'Close settings' })[0]!);
    expect(screen.getByLabelText('Name')).toHaveProperty('value', 'Profile 1');
  });

  it('returns to the profile editor when a profile is picked from the sidebar', async () => {
    const user = await renderApp();
    await user.click(screen.getByRole('button', { name: 'Settings' }));

    await user.click(profileButtons()[0]!);

    expect(screen.queryByRole('heading', { name: 'Settings' })).toBeNull();
    expect(screen.getByLabelText('Name')).toHaveProperty('value', 'Profile 1');
  });

  it('shows a tooltip naming each icon-only button', async () => {
    const user = await renderApp();

    await user.hover(screen.getByRole('button', { name: 'Settings' }));
    expect((await screen.findByRole('tooltip')).textContent).toContain('Settings');

    await user.unhover(screen.getByRole('button', { name: 'Settings' }));
    await user.hover(screen.getByRole('button', { name: 'Open in tab' }));
    await waitFor(() => expect(screen.getByRole('tooltip').textContent).toContain('Open in tab'));
  });

  it('keeps Open in tab out of the full-page sidebar', async () => {
    await renderApp({ layout: 'page' });
    expect(screen.getByRole('button', { name: 'Settings' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Open in tab' })).toBeNull();
  });

  it('persists request type filters to the selected profile', async () => {
    const user = await renderApp();
    await user.click(screen.getByRole('tab', { name: /Filters/ }));
    await user.click(screen.getByRole('button', { name: 'Fetch/XHR' }));

    await waitFor(async () =>
      expect((await appState.getValue()).profiles[0]!.resourceTypes).toEqual(['xmlhttprequest']),
    );
  });

  it('persists a tab limit for the tab the popup opened over', async () => {
    const user = await renderApp();
    await user.click(screen.getByRole('tab', { name: /Filters/ }));
    await user.click(
      screen.getByRole('switch', { name: 'Only apply to chosen tabs, windows, or groups' }),
    );

    expect(await screen.findByText('My app')).toBeTruthy();
    await waitFor(async () =>
      expect((await appState.getValue()).profiles[0]!.tabIds).toEqual([42]),
    );
  });

  it('persists a time limit', async () => {
    const user = await renderApp();
    await user.click(screen.getByRole('tab', { name: /Filters/ }));
    const before = Date.now();
    await user.click(screen.getByRole('switch', { name: 'Turn off after a set time' }));

    await waitFor(async () =>
      expect((await appState.getValue()).profiles[0]!.activeUntil).toBeGreaterThanOrEqual(
        before + 60 * 60_000,
      ),
    );
  });

  it('persists cookies to the selected profile', async () => {
    const user = await renderApp();
    await user.click(screen.getByRole('tab', { name: /Cookies/ }));
    await user.click(screen.getByRole('button', { name: '+ Add cookie' }));
    await user.type(screen.getByLabelText('Cookie name'), 'session');
    await user.type(screen.getByLabelText('Cookie value'), 'abc');

    await waitFor(async () =>
      expect((await appState.getValue()).profiles[0]!.cookies[0]).toMatchObject({
        name: 'session',
        value: 'abc',
      }),
    );
  });

  it('persists redirects to the selected profile', async () => {
    const user = await renderApp();
    await user.click(screen.getByRole('tab', { name: /Redirects/ }));
    await user.click(screen.getByRole('button', { name: '+ Add redirect' }));
    await user.type(screen.getByLabelText('Redirect from'), 'https://a.test');
    await user.type(screen.getByLabelText('Redirect to'), 'http://localhost:3000');

    await waitFor(async () =>
      expect((await appState.getValue()).profiles[0]!.redirects[0]).toMatchObject({
        from: 'https://a.test',
        to: 'http://localhost:3000',
        regex: false,
      }),
    );
  });

  it('switches the page theme from settings', async () => {
    const user = await renderApp();
    await user.click(screen.getByRole('button', { name: 'Settings' }));

    await user.click(screen.getByRole('radio', { name: 'Dark' }));
    expect(document.documentElement.classList.contains('dark')).toBe(true);

    await user.click(screen.getByRole('radio', { name: 'Light' }));
    expect(document.documentElement.classList.contains('dark')).toBe(false);
  });
});
