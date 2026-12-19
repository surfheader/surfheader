import type { OpenGroups, OpenTab, OpenTabs, OpenWindow, TabsApi } from './tabsApi';

/** In-memory `TabsApi` for tests. */
export function createFakeTabs(
  tabs: OpenTab[] = [],
  activeTabId: number | null = null,
  windows: OpenWindow[] | null = [],
  currentWindowId: number | null = null,
  groups: OpenGroups = [],
  activeGroupId: number | null = null,
) {
  let state: OpenTabs = { tabs, activeTabId, windows, currentWindowId, groups, activeGroupId };
  /** What `requestGroupAccess` answers, and the groups it reveals if granted. */
  let grant: { granted: boolean; groups: OpenGroups } = { granted: false, groups: [] };
  const listeners = new Set<() => void>();

  const api: TabsApi = {
    list: async () => state,
    watch(onChange) {
      listeners.add(onChange);
      return () => listeners.delete(onChange);
    },
    async requestGroupAccess() {
      if (grant.granted) {
        state = { ...state, groups: grant.groups };
        listeners.forEach((listener) => listener());
      }
      return grant.granted;
    },
  };

  return {
    api,
    /** Sets how a later `requestGroupAccess` call is answered. */
    onGroupAccessRequest(granted: boolean, groups: OpenGroups = []) {
      grant = { granted, groups };
    },
    /** Simulates tabs opening, closing, or switching. */
    set(next: OpenTabs) {
      state = next;
      listeners.forEach((listener) => listener());
    },
  };
}
