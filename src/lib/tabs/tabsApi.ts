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

export interface OpenTabs {
  /** Open tabs, excluding SurfHeader's own full-page tab. */
  tabs: OpenTab[];
  /** The tab the popup was opened over, if any (never SurfHeader's own tab). */
  activeTabId: number | null;
  /** Open windows, or `null` where the browser has no windows (Firefox for Android). */
  windows: OpenWindow[] | null;
  /** The window SurfHeader is showing in, if known. */
  currentWindowId: number | null;
}

/** The slice of tab access the UI needs, so tests can pass their own. */
export interface TabsApi {
  list(): Promise<OpenTabs>;
  /** Calls `onChange` when tabs open, close, switch, or change title. Returns an unsubscribe. */
  watch(onChange: () => void): () => void;
}

/** A readable label for a tab, falling back when the title isn't available. */
export function tabLabel(tab: { id: number; title?: string; url?: string }): string {
  return tab.title?.trim() || tab.url || `Tab ${tab.id}`;
}
