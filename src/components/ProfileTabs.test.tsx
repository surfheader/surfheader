// @vitest-environment happy-dom
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createHeaderRule, createProfile, createUrlFilter } from '@/lib/profiles/factories';
import type { OpenTabsState } from '@/hooks/useOpenTabs';
import type { HeaderRule, Profile } from '@/lib/profiles/types';
import ProfileTabs from './ProfileTabs';

const OPEN_TABS: OpenTabsState = {
  status: 'ready',
  tabs: [
    { id: 11, title: 'Local app' },
    { id: 12, title: 'API docs' },
    { id: 13, title: 'Staging' },
  ],
  activeTabId: 11,
  windows: [
    { id: 1, title: 'Local app', tabCount: 2 },
    { id: 2, title: 'Staging', tabCount: 1 },
  ],
  currentWindowId: 1,
  groups: [
    { id: 7, title: 'Work', color: 'blue', tabCount: 2 },
    { id: 8, title: '', color: 'red', tabCount: 1 },
  ],
  activeGroupId: 7,
};

function Harness({
  initial,
  openTabs,
  onRequestGroupAccess,
}: {
  initial: Profile;
  openTabs: OpenTabsState;
  onRequestGroupAccess: () => Promise<boolean>;
}) {
  const [profile, setProfile] = useState(initial);
  return (
    <ProfileTabs
      profile={profile}
      openTabs={openTabs}
      onRequestGroupAccess={onRequestGroupAccess}
      onEditList={(key, edit) => setProfile((p) => ({ ...p, [key]: edit(p[key]) }))}
      onChange={(patch) => setProfile((p) => ({ ...p, ...patch }))}
    />
  );
}

function setup(
  requestHeaders: HeaderRule[] = [createHeaderRule()],
  overrides: Partial<Profile> = {},
  openTabs: OpenTabsState = OPEN_TABS,
  onRequestGroupAccess: () => Promise<boolean> = async () => false,
) {
  const user = userEvent.setup();
  render(
    <Harness
      initial={createProfile(0, { requestHeaders, ...overrides })}
      openTabs={openTabs}
      onRequestGroupAccess={onRequestGroupAccess}
    />,
  );
  return user;
}

const names = () =>
  screen.getAllByLabelText('Header name').map((el) => (el as HTMLInputElement).value);

async function openMenu(user: ReturnType<typeof userEvent.setup>, rowIndex: number) {
  await user.click(screen.getAllByRole('button', { name: 'Header options' })[rowIndex]!);
  return screen.findByRole('menu');
}

describe('ProfileTabs: headers', () => {
  afterEach(cleanup);

  it('edits a header name and value', async () => {
    const user = setup();
    await user.type(screen.getByLabelText('Header name'), 'X-Debug');
    await user.type(screen.getByLabelText('Header value'), 'true');

    expect(names()).toEqual(['X-Debug']);
    expect(screen.getByLabelText('Header value')).toHaveProperty('value', 'true');
    expect(screen.getByRole('tab', { name: /^Request/ }).textContent).toContain('1');
  });

  it('adds a header and focuses its name field', async () => {
    const user = setup();
    await user.click(screen.getByRole('button', { name: '+ Add request header' }));

    expect(names()).toHaveLength(2);
    expect(document.activeElement).toBe(screen.getAllByLabelText('Header name')[1]);
  });

  it('labels an empty value as removing the header', async () => {
    const user = setup();
    await user.type(screen.getByLabelText('Header name'), 'Cookie');
    expect(screen.getByText('Removes header')).toBeTruthy();
  });

  it('flags invalid header names', async () => {
    const user = setup();
    await user.type(screen.getByLabelText('Header name'), 'Bad Name');

    expect(screen.getByLabelText('Header name').getAttribute('aria-invalid')).toBe('true');
    expect(screen.getByText('Invalid name: row is ignored')).toBeTruthy();
  });

  it('disables a row with its switch', async () => {
    const user = setup([createHeaderRule({ name: 'X-A', value: '1' })]);
    await user.click(screen.getByRole('switch', { name: 'Enable X-A' }));

    expect(screen.getByRole('switch', { name: 'Enable X-A' }).getAttribute('aria-checked')).toBe(
      'false',
    );
    expect(screen.getByRole('tab', { name: /^Request/ }).textContent).not.toContain('1');
  });

  it('deletes a row and restores it in place with undo', async () => {
    const user = setup([
      createHeaderRule({ name: 'X-A', value: '1' }),
      createHeaderRule({ name: 'X-B', value: '2' }),
      createHeaderRule({ name: 'X-C', value: '3' }),
    ]);

    const menu = await openMenu(user, 1);
    await user.click(within(menu).getByRole('menuitem', { name: 'Delete' }));
    expect(names()).toEqual(['X-A', 'X-C']);
    expect(screen.getByText('Deleted X-B')).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Undo' }));
    expect(names()).toEqual(['X-A', 'X-B', 'X-C']);
    expect(screen.queryByText('Deleted X-B')).toBeNull();
  });

  it('duplicates and reorders rows from the menu', async () => {
    const user = setup([
      createHeaderRule({ name: 'X-A', value: '1' }),
      createHeaderRule({ name: 'X-B', value: '2' }),
    ]);

    let menu = await openMenu(user, 0);
    await user.click(within(menu).getByRole('menuitem', { name: 'Duplicate' }));
    expect(names()).toEqual(['X-A', 'X-A', 'X-B']);

    menu = await openMenu(user, 2);
    await user.click(within(menu).getByRole('menuitem', { name: 'Move up' }));
    expect(names()).toEqual(['X-A', 'X-B', 'X-A']);
  });

  it('gives each row a labelled drag handle for reordering', () => {
    setup([createHeaderRule({ name: 'X-A', value: '1' }), createHeaderRule()]);

    expect(screen.getByRole('button', { name: 'Reorder X-A' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Reorder header' })).toBeTruthy();
  });

  it('disables moving past the ends of the list', async () => {
    const user = setup([createHeaderRule({ name: 'X-A', value: '1' })]);
    const menu = await openMenu(user, 0);

    expect(
      within(menu).getByRole('menuitem', { name: 'Move up' }).getAttribute('aria-disabled'),
    ).toBe('true');
    expect(
      within(menu).getByRole('menuitem', { name: 'Move down' }).getAttribute('aria-disabled'),
    ).toBe('true');
  });

  it("warns when a request header can't be appended to", async () => {
    const user = setup([createHeaderRule({ name: 'X-Custom', value: '1' })]);
    const menu = await openMenu(user, 0);
    await user.click(within(menu).getByRole('menuitemcheckbox', { name: /Append/ }));

    expect(screen.getByText("Replaces: can't append to this header")).toBeTruthy();
  });

  it('appends to allowlisted request headers', async () => {
    const user = setup([createHeaderRule({ name: 'Accept-Language', value: 'fr' })]);
    const menu = await openMenu(user, 0);
    await user.click(within(menu).getByRole('menuitemcheckbox', { name: /Append/ }));

    expect(screen.getByText('Appends')).toBeTruthy();
  });

  it('adds and removes a comment', async () => {
    const user = setup([createHeaderRule({ name: 'X-A', value: '1' })]);
    let menu = await openMenu(user, 0);
    await user.click(within(menu).getByRole('menuitem', { name: 'Add comment' }));
    await user.type(screen.getByLabelText('Comment'), 'for QA');
    expect(screen.getByLabelText('Comment')).toHaveProperty('value', 'for QA');

    menu = await openMenu(user, 0);
    await user.click(within(menu).getByRole('menuitem', { name: 'Remove comment' }));
    expect(screen.queryByLabelText('Comment')).toBeNull();
  });

  it('switches to response headers', async () => {
    const user = setup();
    await user.click(screen.getByRole('tab', { name: /^Response/ }));

    expect(screen.getByText('No response headers in this profile yet.')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: '+ Add response header' }));
    expect(names()).toHaveLength(1);
  });
});

describe('ProfileTabs: filters', () => {
  afterEach(cleanup);

  const openFilters = async (user: ReturnType<typeof userEvent.setup>) =>
    user.click(screen.getByRole('tab', { name: /Filters/ }));

  it('adds include and exclude filters and focuses them', async () => {
    const user = setup();
    await openFilters(user);

    await user.click(screen.getByRole('button', { name: '+ Add include pattern' }));
    expect(document.activeElement).toBe(screen.getByLabelText('Include pattern'));
    await user.type(screen.getByLabelText('Include pattern'), '*://localhost:3000/*');

    await user.click(screen.getByRole('button', { name: '+ Add exclude regex' }));
    expect(document.activeElement).toBe(screen.getByLabelText('Exclude regex'));
    await user.type(screen.getByLabelText('Exclude regex'), '/health$');

    expect(screen.getByLabelText('Include pattern')).toHaveProperty(
      'value',
      '*://localhost:3000/*',
    );
    expect(screen.getByLabelText('Exclude regex')).toHaveProperty('value', '/health$');
    expect(screen.getByRole('tab', { name: /Filters/ }).textContent).toContain('2');
  });

  it('keeps includes and excludes in their own sections', async () => {
    const user = setup([], {
      urlFilters: [
        createUrlFilter('exclude', { pattern: 'x$' }),
        createUrlFilter('include', { pattern: 'a.test' }),
      ],
    });
    await openFilters(user);

    const include = screen.getByRole('region', { name: 'Only apply to' });
    const exclude = screen.getByRole('region', { name: 'Never apply to' });
    expect(within(include).getByLabelText('Include pattern')).toHaveProperty('value', 'a.test');
    expect(within(exclude).getByLabelText('Exclude regex')).toHaveProperty('value', 'x$');
  });

  it('flags invalid patterns and unsupported regexes', async () => {
    const user = setup([], {
      urlFilters: [
        createUrlFilter('include', { pattern: 'has space' }),
        createUrlFilter('exclude', { pattern: '^(?!https)' }),
      ],
    });
    await openFilters(user);

    expect(screen.getByLabelText('Include pattern').getAttribute('aria-invalid')).toBe('true');
    expect(screen.getByLabelText('Exclude regex').getAttribute('aria-invalid')).toBe('true');
    expect(screen.getByText(/Invalid pattern/)).toBeTruthy();
    expect(screen.getByText(/Unsupported regex/)).toBeTruthy();
    expect(screen.getByRole('tab', { name: /Filters/ }).textContent).not.toMatch(/\d/);
  });

  it('disables and removes filters', async () => {
    const user = setup([], { urlFilters: [createUrlFilter('include', { pattern: 'a.test' })] });
    await openFilters(user);

    await user.click(screen.getByRole('switch', { name: 'Enable include filter a.test' }));
    expect(screen.getByRole('tab', { name: /Filters/ }).textContent).not.toContain('1');

    await user.click(screen.getByRole('button', { name: 'Remove filter' }));
    expect(screen.queryByLabelText('Include pattern')).toBeNull();
  });

  it('limits the profile to chosen request types and clears them', async () => {
    const user = setup();
    await openFilters(user);
    const types = screen.getByRole('region', { name: 'Request types' });
    expect(within(types).getByText(/Applies to every type/)).toBeTruthy();

    await user.click(within(types).getByRole('button', { name: 'Fetch/XHR' }));
    await user.click(within(types).getByRole('button', { name: 'Pages' }));
    expect(
      within(types).getByRole('button', { name: 'Fetch/XHR' }).getAttribute('aria-pressed'),
    ).toBe('true');
    expect(screen.getByRole('tab', { name: /Filters/ }).textContent).toContain('1');

    await user.click(within(types).getByRole('button', { name: 'Pages' }));
    expect(within(types).getByRole('button', { name: 'Pages' }).getAttribute('aria-pressed')).toBe(
      'false',
    );

    await user.click(within(types).getByRole('button', { name: 'Clear' }));
    expect(within(types).getByText(/Applies to every type/)).toBeTruthy();
    expect(screen.getByRole('tab', { name: /Filters/ }).textContent).not.toMatch(/\d/);
  });

  it('limits the profile to requests from some sites and not others', async () => {
    const user = setup();
    await openFilters(user);

    const only = screen.getByRole('region', { name: 'Only requests from' });
    await user.click(within(only).getByRole('button', { name: '+ Add site' }));
    expect(document.activeElement).toBe(within(only).getByLabelText('Site domain'));
    await user.type(within(only).getByLabelText('Site domain'), 'app.example.com');

    const never = screen.getByRole('region', { name: 'Never requests from' });
    await user.click(within(never).getByRole('button', { name: '+ Add excluded site' }));
    await user.type(within(never).getByLabelText('Site domain'), 'https://ads.example.com');

    expect(within(never).getByText(/Not a domain/)).toBeTruthy();
    expect(within(only).queryByText(/Not a domain/)).toBeNull();
    expect(screen.getByRole('tab', { name: /Filters/ }).textContent).toContain('1');

    await user.click(within(only).getByRole('switch', { name: 'Enable site app.example.com' }));
    expect(screen.getByRole('tab', { name: /Filters/ }).textContent).not.toMatch(/\d/);
  });

  it('limits the profile to chosen request methods', async () => {
    const user = setup();
    await openFilters(user);
    const methods = screen.getByRole('region', { name: 'Request methods' });
    expect(within(methods).getByText(/Applies to every request method/)).toBeTruthy();

    await user.click(within(methods).getByRole('button', { name: 'POST' }));
    expect(within(methods).getByRole('button', { name: 'POST' }).getAttribute('aria-pressed')).toBe(
      'true',
    );
    expect(
      within(methods).getByText(/Only applies to requests with the selected methods/),
    ).toBeTruthy();
    expect(screen.getByRole('tab', { name: /Filters/ }).textContent).toContain('1');

    await user.click(within(methods).getByRole('button', { name: 'Clear' }));
    expect(screen.getByRole('tab', { name: /Filters/ }).textContent).not.toMatch(/\d/);
  });

  it('limits the profile to this tab and other open tabs', async () => {
    const user = setup();
    await openFilters(user);
    const tabs = screen.getByRole('region', { name: 'Tabs, windows, and groups' });
    expect(within(tabs).getByText(/Applies in every tab/)).toBeTruthy();

    await user.click(
      within(tabs).getByRole('switch', { name: 'Only apply to chosen tabs, windows, or groups' }),
    );
    expect(within(tabs).getByText('Local app')).toBeTruthy();
    expect(within(tabs).getByText('This tab')).toBeTruthy();
    expect(within(tabs).queryByRole('button', { name: '+ Add this tab' })).toBeNull();

    await user.click(within(tabs).getByRole('button', { name: '+ Add another tab' }));
    const menu = await screen.findByRole('menu');
    expect(within(menu).queryByText('Local app')).toBeNull();
    await user.click(within(menu).getByRole('menuitem', { name: 'Staging' }));

    expect(
      within(tabs)
        .getAllByRole('listitem')
        .map((li) => li.textContent),
    ).toEqual([expect.stringContaining('Local app'), expect.stringContaining('Staging')]);
    expect(screen.getByRole('tab', { name: /Filters/ }).textContent).toContain('1');
  });

  it('warns when no tabs are chosen and re-adds this tab', async () => {
    const user = setup([], { tabIds: [] });
    await openFilters(user);
    const tabs = screen.getByRole('region', { name: 'Tabs, windows, and groups' });
    expect(within(tabs).getByText(/doesn't apply anywhere/)).toBeTruthy();

    await user.click(within(tabs).getByRole('button', { name: '+ Add this tab' }));
    expect(within(tabs).getByText('Local app')).toBeTruthy();

    await user.click(within(tabs).getByRole('button', { name: 'Remove tab' }));
    expect(within(tabs).getByText(/doesn't apply anywhere/)).toBeTruthy();
  });

  it('turns the tab limit off again', async () => {
    const user = setup([], { tabIds: [12] });
    await openFilters(user);
    const tabs = screen.getByRole('region', { name: 'Tabs, windows, and groups' });
    expect(within(tabs).getByText('API docs')).toBeTruthy();

    await user.click(
      within(tabs).getByRole('switch', { name: 'Only apply to chosen tabs, windows, or groups' }),
    );
    expect(within(tabs).getByText(/Applies in every tab/)).toBeTruthy();
    expect(within(tabs).queryByRole('listitem')).toBeNull();
  });

  it('limits the profile to windows, and clears them when the limit is turned off', async () => {
    const user = setup([], { tabIds: [] });
    await openFilters(user);
    const section = screen.getByRole('region', { name: 'Tabs, windows, and groups' });

    await user.click(within(section).getByRole('button', { name: '+ Add this window' }));
    expect(within(section).getByText('Local app · 2 tabs')).toBeTruthy();
    expect(within(section).getByText('This window')).toBeTruthy();
    expect(within(section).getByText(/including tabs added to them later/)).toBeTruthy();
    expect(within(section).queryByRole('button', { name: '+ Add this window' })).toBeNull();

    await user.click(within(section).getByRole('button', { name: '+ Add another window' }));
    const menu = await screen.findByRole('menu');
    await user.click(within(menu).getByRole('menuitem', { name: 'Staging · 1 tab' }));
    expect(within(section).getAllByRole('button', { name: 'Remove window' })).toHaveLength(2);
    expect(within(section).getByRole('button', { name: '+ Add another window' })).toHaveProperty(
      'disabled',
      true,
    );

    await user.click(
      within(section).getByRole('switch', {
        name: 'Only apply to chosen tabs, windows, or groups',
      }),
    );
    await user.click(
      within(section).getByRole('switch', {
        name: 'Only apply to chosen tabs, windows, or groups',
      }),
    );
    expect(within(section).queryByRole('button', { name: 'Remove window' })).toBeNull();
  });

  it('limits the profile to tab groups', async () => {
    const user = setup([], { tabIds: [] });
    await openFilters(user);
    const section = screen.getByRole('region', { name: 'Tabs, windows, and groups' });

    await user.click(within(section).getByRole('button', { name: "+ Add this tab's group" }));
    expect(within(section).getByText('Work · 2 tabs')).toBeTruthy();
    expect(within(section).getByText("This tab's group")).toBeTruthy();

    await user.click(within(section).getByRole('button', { name: '+ Add another group' }));
    const menu = await screen.findByRole('menu');
    await user.click(within(menu).getByRole('menuitem', { name: 'Unnamed group · 1 tab' }));
    expect(within(section).getAllByRole('button', { name: 'Remove group' })).toHaveLength(2);
    expect(screen.getByRole('tab', { name: /Filters/ }).textContent).toContain('1');

    await user.click(within(section).getAllByRole('button', { name: 'Remove group' })[0]!);
    expect(within(section).queryByText('Work · 2 tabs')).toBeNull();
  });

  it('shows a saved group that isn’t open, and finds an open one by title', async () => {
    const user = setup([], {
      tabIds: [],
      tabGroups: [
        { id: -1, title: 'Gone' },
        { id: -1, title: 'Work' },
      ],
    });
    await openFilters(user);
    const section = screen.getByRole('region', { name: 'Tabs, windows, and groups' });
    expect(within(section).getByText('Gone · not open')).toBeTruthy();
    expect(within(section).getByText('Work · 2 tabs')).toBeTruthy();
    expect(within(section).queryByRole('button', { name: "+ Add this tab's group" })).toBeNull();
  });

  it('asks for tab group access before groups can be added', async () => {
    const request = vi.fn(async () => true);
    const user = setup([], { tabIds: [] }, { ...OPEN_TABS, groups: 'needs-access' }, request);
    await openFilters(user);
    const section = screen.getByRole('region', { name: 'Tabs, windows, and groups' });
    expect(within(section).getByText(/asks your browser for access to tab groups/)).toBeTruthy();

    await user.click(within(section).getByRole('button', { name: '+ Add a tab group…' }));
    expect(request).toHaveBeenCalledOnce();
  });

  it('offers only tabs where the browser has no windows', async () => {
    const user = setup([], { tabIds: [] }, { ...OPEN_TABS, windows: null, groups: null });
    await openFilters(user);
    const section = screen.getByRole('region', { name: 'Tabs' });
    expect(within(section).queryByRole('button', { name: /window/ })).toBeNull();
  });

  it('shows when tabs could not be listed', async () => {
    const user = setup([], { tabIds: [5] }, { status: 'error', error: 'No access' });
    await openFilters(user);
    expect(screen.getByRole('alert').textContent).toBe("Couldn't list tabs: No access");
    expect(screen.getByText('Tab 5')).toBeTruthy();
  });

  it('sets a time limit, switches presets, and turns it off', async () => {
    const user = setup();
    await openFilters(user);
    const limit = screen.getByRole('region', { name: 'Time limit' });
    expect(within(limit).getByText(/Stays on until you turn it off/)).toBeTruthy();

    await user.click(within(limit).getByRole('switch', { name: 'Turn off after a set time' }));
    expect(within(limit).getByText(/\(in 1 h\)/)).toBeTruthy();

    await user.click(within(limit).getByRole('button', { name: '15 min' }));
    expect(within(limit).getByText(/\(in 15 min\)/)).toBeTruthy();
    expect(screen.getByRole('tab', { name: /Filters/ }).textContent).toContain('1');

    await user.click(within(limit).getByRole('switch', { name: 'Turn off after a set time' }));
    expect(within(limit).getByText(/Stays on until you turn it off/)).toBeTruthy();
  });

  it('warns once the time limit has passed and can be renewed', async () => {
    const user = setup([], { activeUntil: Date.now() - 60_000 });
    await openFilters(user);
    const limit = screen.getByRole('region', { name: 'Time limit' });
    expect(within(limit).getByText(/doesn't apply anywhere/)).toBeTruthy();

    await user.click(within(limit).getByRole('button', { name: '4 hours' }));
    expect(within(limit).getByText(/\(in 4 h\)/)).toBeTruthy();
  });

  it('adds a redirect, flags problems, and switches to regex mode', async () => {
    const user = setup();
    await user.click(screen.getByRole('tab', { name: /^URL/ }));
    expect(screen.getByText('No redirects in this profile yet.')).toBeTruthy();

    await user.click(screen.getByRole('button', { name: '+ Add redirect' }));
    expect(document.activeElement).toBe(screen.getByLabelText('Redirect from'));
    await user.type(screen.getByLabelText('Redirect from'), 'http://localhost');
    await user.type(screen.getByLabelText('Redirect to'), 'http://localhost:3000');
    expect(screen.getByText('This would redirect in a loop')).toBeTruthy();
    expect(screen.getByLabelText('Redirect to').getAttribute('aria-invalid')).toBe('true');
    expect(screen.getByRole('tab', { name: /^URL/ }).textContent).not.toMatch(/\d/);

    await user.clear(screen.getByLabelText('Redirect from'));
    await user.type(screen.getByLabelText('Redirect from'), 'https://api.example.com');
    expect(screen.queryByText('This would redirect in a loop')).toBeNull();
    expect(screen.getByRole('tab', { name: /^URL/ }).textContent).toContain('1');

    await user.click(screen.getByRole('button', { name: 'Regex' }));
    expect(screen.getByRole('button', { name: 'Regex' }).getAttribute('aria-pressed')).toBe('true');

    await user.click(screen.getByRole('button', { name: 'Remove redirect' }));
    expect(screen.getByText('No redirects in this profile yet.')).toBeTruthy();
  });

  it('sets and removes query parameters, flags problems, and counts valid ones', async () => {
    const user = setup();
    await user.click(screen.getByRole('tab', { name: /^URL/ }));
    expect(screen.getByText('No query parameters changed yet.')).toBeTruthy();

    await user.click(screen.getByRole('button', { name: '+ Add query parameter' }));
    expect(document.activeElement).toBe(screen.getByLabelText('Parameter name'));
    await user.type(screen.getByLabelText('Parameter name'), 'debug x');
    expect(screen.getByText("Names can't contain spaces")).toBeTruthy();
    expect(screen.getByRole('tab', { name: /^URL/ }).textContent).not.toMatch(/\d/);

    await user.clear(screen.getByLabelText('Parameter name'));
    await user.type(screen.getByLabelText('Parameter name'), 'debug');
    await user.type(screen.getByLabelText('Parameter value'), '1');
    expect(screen.getByRole('tab', { name: /^URL/ }).textContent).toContain('1');
    await user.click(screen.getByLabelText('Only if the URL already has it'));
    expect(
      (screen.getByLabelText('Only if the URL already has it') as HTMLInputElement).checked,
    ).toBe(true);

    await user.selectOptions(screen.getByLabelText('Parameter change'), 'remove');
    expect(screen.queryByLabelText('Parameter value')).toBeNull();
    expect(screen.queryByLabelText('Only if the URL already has it')).toBeNull();
    expect(screen.getByText('from every matching URL')).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Remove query parameter' }));
    expect(screen.getByText('No query parameters changed yet.')).toBeTruthy();
  });

  it('adds response header presets once', async () => {
    const user = setup();
    await user.click(screen.getByRole('tab', { name: /^Response/ }));
    await user.click(screen.getByRole('button', { name: 'Presets' }));
    const first = await screen.findByRole('menu');
    await user.click(within(first).getByRole('menuitem', { name: /^Remove CSP/ }));
    expect(names()).toEqual(['Content-Security-Policy', 'Content-Security-Policy-Report-Only']);
    expect(screen.getByRole('tab', { name: /^Response/ }).textContent).toContain('2');

    await user.click(screen.getByRole('button', { name: 'Presets' }));
    const menu = await screen.findByRole('menu');
    const item = within(menu).getByRole('menuitem', { name: /^Remove CSP/ });
    expect(item.getAttribute('aria-disabled')).toBe('true');
    expect(item.textContent).toContain('Added');
  });

  it('only offers presets for response headers', () => {
    setup();
    expect(screen.queryByRole('button', { name: 'Presets' })).toBeNull();
  });

  it('adds a cookie, flags problems, and counts valid ones', async () => {
    const user = setup();
    await user.click(screen.getByRole('tab', { name: /Cookies/ }));
    expect(screen.getByText('No cookies sent yet.')).toBeTruthy();

    await user.click(screen.getByRole('button', { name: '+ Add cookie' }));
    expect(document.activeElement).toBe(screen.getByLabelText('Cookie name'));
    await user.type(screen.getByLabelText('Cookie name'), 'session id');
    expect(screen.getByLabelText('Cookie name').getAttribute('aria-invalid')).toBe('true');
    expect(screen.getByRole('tab', { name: /Cookies/ }).textContent).not.toMatch(/\d/);

    await user.clear(screen.getByLabelText('Cookie name'));
    await user.type(screen.getByLabelText('Cookie name'), 'session');
    await user.type(screen.getByLabelText('Cookie value'), 'abc');
    expect(screen.getByRole('tab', { name: /Cookies/ }).textContent).toContain('1');

    await user.click(screen.getByRole('button', { name: 'Remove cookie' }));
    expect(screen.getByText('No cookies sent yet.')).toBeTruthy();
  });

  it('sets a cookie with options, opening them when one needs fixing', async () => {
    const user = setup();
    await user.click(screen.getByRole('tab', { name: /Cookies/ }));
    const section = screen.getByRole('region', { name: 'Set cookies' });
    expect(within(section).getByText('No cookies set yet.')).toBeTruthy();

    await user.click(within(section).getByRole('button', { name: '+ Set cookie' }));
    await user.type(within(section).getByLabelText('Cookie name'), 'id');
    expect(within(section).getByText('Path=/ · Session')).toBeTruthy();
    expect(screen.getByRole('tab', { name: /Cookies/ }).textContent).toContain('1');

    await user.click(within(section).getByRole('button', { name: 'Show cookie options' }));
    await user.type(within(section).getByLabelText('Max-Age'), '3600');
    await user.selectOptions(within(section).getByLabelText('SameSite'), 'None');
    expect(within(section).getByText('SameSite=None needs Secure')).toBeTruthy();
    expect(screen.getByRole('tab', { name: /Cookies/ }).textContent).not.toMatch(/\d/);

    await user.click(within(section).getByLabelText('Secure'));
    await user.click(within(section).getByRole('button', { name: 'Hide cookie options' }));
    expect(
      within(section).getByText('Path=/ · Max-Age=3600 · Secure · SameSite=None'),
    ).toBeTruthy();

    // A problem in an option keeps the options open.
    await user.click(within(section).getByRole('button', { name: 'Show cookie options' }));
    await user.click(within(section).getByLabelText('Secure'));
    await user.click(within(section).getByRole('button', { name: 'Hide cookie options' }));
    expect(within(section).getByLabelText('Secure')).toBeTruthy();
  });
});
