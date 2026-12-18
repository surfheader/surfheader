import { browser } from 'wxt/browser';
import { tabLabel, type OpenWindow, type TabsApi } from './tabsApi';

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
    return { tabs, activeTabId, windows: listWindows(all), currentWindowId };
  },

  watch(onChange) {
    const onUpdated = (_id: number, change: { title?: string; url?: string }) => {
      if (change.title !== undefined || change.url !== undefined) onChange();
    };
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
    };
  },
};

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
