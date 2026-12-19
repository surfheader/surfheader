/** An open browser tab, as shown in the tab filter. */
export interface OpenTab {
  id: number;
  title: string;
}

/** An open browser window, labelled by its active tab. */
export interface OpenWindow {
  id: number;
  /** The title of the window's active tab. */
  title: string;
  tabCount: number;
}

/** Colors browsers use for tab groups. */
export type GroupColor =
  'grey' | 'blue' | 'red' | 'yellow' | 'green' | 'pink' | 'purple' | 'cyan' | 'orange';

/** An open tab group. */
export interface OpenGroup {
  id: number;
  /** Empty for an unnamed group. */
  title: string;
  color: GroupColor;
  tabCount: number;
}

/**
 * Open tab groups, `'needs-access'` until the optional tab group permission is
 * granted, or `null` where the browser has no tab groups (Firefox for Android).
 */
export type OpenGroups = OpenGroup[] | 'needs-access' | null;

export interface OpenTabs {
  /** Open tabs, excluding SurfHeader's own full-page tab. */
  tabs: OpenTab[];
  /** The tab the popup was opened over, if any (never SurfHeader's own tab). */
  activeTabId: number | null;
  /** Open windows, or `null` where the browser has no windows (Firefox for Android). */
  windows: OpenWindow[] | null;
  /** The window SurfHeader is showing in, if known. */
  currentWindowId: number | null;
  groups: OpenGroups;
  /** The group of the tab the popup was opened over, if it's in one. */
  activeGroupId: number | null;
}

/** The slice of tab access the UI needs, so tests can pass their own. */
export interface TabsApi {
  list(): Promise<OpenTabs>;
  /**
   * Calls `onChange` when tabs open, close, switch, move, or change title or
   * group, or when groups change. Returns an unsubscribe.
   */
  watch(onChange: () => void): () => void;
  /** Asks for the tab group permission. Must be called from a user gesture. */
  requestGroupAccess(): Promise<boolean>;
}

/** A readable label for a tab, falling back when the title isn't available. */
export function tabLabel(tab: { id: number; title?: string; url?: string }): string {
  return tab.title?.trim() || tab.url || `Tab ${tab.id}`;
}
