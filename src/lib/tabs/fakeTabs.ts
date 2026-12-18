import type { OpenTab, OpenTabs, OpenWindow, TabsApi } from './tabsApi';

/** In-memory `TabsApi` for tests. */
export function createFakeTabs(
  tabs: OpenTab[] = [],
  activeTabId: number | null = null,
  windows: OpenWindow[] | null = [],
  currentWindowId: number | null = null,
) {
  let state: OpenTabs = { tabs, activeTabId, windows, currentWindowId };
  const listeners = new Set<() => void>();

  const api: TabsApi = {
    list: async () => state,
    watch(onChange) {
      listeners.add(onChange);
      return () => listeners.delete(onChange);
    },
  };

  return {
    api,
    /** Simulates tabs opening, closing, or switching. */
    set(next: OpenTabs) {
      state = next;
      listeners.forEach((listener) => listener());
    },
  };
}
