import { browser } from 'wxt/browser';
import {
  tabLabel,
  type GroupColor,
  type OpenGroups,
  type OpenWindow,
  type TabsApi,
} from './tabsApi';

const GROUP_ACCESS = { permissions: ['tabGroups'] } as Browser.permissions.Permissions;

/** `TabsApi` backed by `browser.tabs`. Titles need site access, which SurfHeader already asks for. */
export const browserTabs: TabsApi = {
  async list() {
    const [all, own] = await Promise.all([
      browser.tabs.query({}),
      // The tab hosting this page in the full-page view; undefined in the popup.
      browser.tabs.getCurrent(),
    ]);
    const [active] = await browser.tabs.query({ active: true, currentWindow: true });

    const tabs = all
      .filter((tab) => tab.id !== undefined && tab.id !== own?.id)
      .map((tab) => ({ id: tab.id!, title: tabLabel({ ...tab, id: tab.id! }) }));
    const activeTabId = active?.id !== undefined && active.id !== own?.id ? active.id : null;
    const currentWindowId = own?.windowId ?? active?.windowId ?? null;
    const groups = await listGroups(all);
    const activeGroupId =
      Array.isArray(groups) && activeTabId !== null && active?.groupId !== undefined
        ? active.groupId === -1
          ? null
          : active.groupId
        : null;
    return {
      tabs,
      activeTabId,
      windows: listWindows(all),
      currentWindowId,
      groups,
      activeGroupId,
    };
  },

  requestGroupAccess() {
    return browser.permissions.request(GROUP_ACCESS);
  },

  watch(onChange) {
    const onUpdated = (_id: number, change: { title?: string; url?: string; groupId?: number }) => {
      if (change.title !== undefined || change.url !== undefined || change.groupId !== undefined) {
        onChange();
      }
    };
    // The tab group API appears once its permission is granted.
    let groupEvents: { removeListener(listener: () => void): void }[] = [];
    const watchGroups = () => {
      if (groupEvents.length > 0 || !browser.tabGroups) return;
      const { onCreated, onUpdated, onRemoved } = browser.tabGroups;
      groupEvents = [onCreated, onUpdated, onRemoved];
      for (const event of groupEvents) (event as typeof onCreated).addListener(onChange);
    };
    const onPermissionsChange = () => {
      watchGroups();
      onChange();
    };
    watchGroups();
    browser.permissions.onAdded.addListener(onPermissionsChange);
    browser.permissions.onRemoved.addListener(onPermissionsChange);
    browser.tabs.onCreated.addListener(onChange);
    browser.tabs.onRemoved.addListener(onChange);
    browser.tabs.onActivated.addListener(onChange);
    browser.tabs.onAttached.addListener(onChange);
    browser.tabs.onUpdated.addListener(onUpdated);
    return () => {
      browser.tabs.onCreated.removeListener(onChange);
      browser.tabs.onRemoved.removeListener(onChange);
      browser.tabs.onActivated.removeListener(onChange);
      browser.tabs.onAttached.removeListener(onChange);
      browser.tabs.onUpdated.removeListener(onUpdated);
      browser.permissions.onAdded.removeListener(onPermissionsChange);
      browser.permissions.onRemoved.removeListener(onPermissionsChange);
      for (const event of groupEvents) event.removeListener(onChange);
    };
  },
};

/** Open tab groups with their tab counts, or why they can't be listed. */
async function listGroups(tabs: Browser.tabs.Tab[]): Promise<OpenGroups> {
  // Firefox for Android has no tab groups (or windows).
  if (!browser.windows) return null;
  if (!(await browser.permissions.contains(GROUP_ACCESS))) return 'needs-access';
  if (!browser.tabGroups) return null;
  const groups = await browser.tabGroups.query({});
  const count = (id: number) => tabs.filter((t) => t.groupId === id).length;
  return groups.map((g) => ({
    id: g.id,
    title: g.title ?? '',
    color: g.color as GroupColor,
    tabCount: count(g.id),
  }));
}

/** Windows in tab order, each labelled by its active tab. */
function listWindows(tabs: Browser.tabs.Tab[]): OpenWindow[] | null {
  // Firefox for Android has no windows API, and only ever one window.
  if (!browser.windows) return null;
  const windows = new Map<number, OpenWindow>();
  for (const tab of tabs) {
    if (tab.windowId === undefined || tab.id === undefined) continue;
    const window = windows.get(tab.windowId) ?? { id: tab.windowId, title: '', tabCount: 0 };
    window.tabCount += 1;
    if (tab.active || window.title === '') window.title = tabLabel({ ...tab, id: tab.id });
    windows.set(tab.windowId, window);
  }
  return [...windows.values()];
}
