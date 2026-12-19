import type { AppState } from '../profiles/types';
import type { TabScope } from '../rules/compile';

/** The tab fields used to build a `TabScope`; `groupId` is -1 for ungrouped tabs. */
export interface ScopeTab {
  id?: number;
  windowId?: number;
  groupId?: number;
}

/** Whether any tab-limited profile uses windows or groups, so tab changes can change its rules. */
export function usesTabScope(state: AppState): boolean {
  return state.profiles.some(
    (p) => p.tabIds !== null && (p.windowIds.length > 0 || p.tabGroups.length > 0),
  );
}

/** Groups open tabs by window and tab group. */
export function buildTabScope(
  tabs: readonly ScopeTab[],
  groups: readonly { id: number; title?: string }[],
): TabScope {
  const windowTabs = new Map<number, number[]>();
  const groupTabs = new Map<number, number[]>();
  const add = (map: Map<number, number[]>, key: number, id: number) =>
    map.set(key, [...(map.get(key) ?? []), id]);
  for (const tab of tabs) {
    if (tab.id === undefined) continue;
    if (tab.windowId !== undefined) add(windowTabs, tab.windowId, tab.id);
    if (tab.groupId !== undefined && tab.groupId !== -1) add(groupTabs, tab.groupId, tab.id);
  }
  const groupTitles = new Map(groups.map((g) => [g.id, g.title ?? '']));
  return { windowTabs, groupTabs, groupTitles };
}
