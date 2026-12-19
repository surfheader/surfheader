import { browser } from 'wxt/browser';
import { getBadge, getErrorBadge, type Badge } from '@/lib/background/badge';
import { createLatestRunner } from '@/lib/background/latestRunner';
import { replaceSessionRules, type SessionRulesApi } from '@/lib/background/sessionRules';
import { browserPermissions } from '@/lib/permissions/browserPermissions';
import { hasHostAccess, watchPermissions } from '@/lib/permissions/hostAccess';
import { appState, updateAppState } from '@/lib/profiles/storage';
import { pruneTabIds, pruneWindowIds } from '@/lib/profiles/tabFilter';
import type { AppState } from '@/lib/profiles/types';
import { compileRules, getNextExpiry, type WindowTabs } from '@/lib/rules/compile';
import { createSyncEngine, type SyncArea } from '@/lib/sync/engine';
import { handleSyncRequest, isSyncRequest } from '@/lib/sync/messages';

const PAUSE_MENU_ID = 'toggle-pause';
const TOGGLE_PAUSE_COMMAND = 'toggle-pause';
const EXPIRY_ALARM = 'profile-expiry';
/**
 * How long edits settle before they're pushed to synced storage. Browsers limit
 * sync writes (Chrome: 120 a minute, 1,800 an hour), so typing mustn't write on
 * every keystroke.
 */
const PUSH_DELAY_MS = 3000;

// The browser typings model rule fields as enums; our compiler emits the
// equivalent string values, so this cast only bridges the type declarations.
const sessionRules = browser.declarativeNetRequest as unknown as SessionRulesApi;

async function applyBadge({ text, color, title }: Badge): Promise<void> {
  await Promise.all([
    browser.action.setBadgeText({ text }),
    browser.action.setBadgeBackgroundColor({ color }),
    browser.action.setTitle({ title }),
  ]);
}

async function syncPauseMenu(paused: boolean): Promise<void> {
  try {
    await browser.contextMenus.update(PAUSE_MENU_ID, { checked: paused });
  } catch (error) {
    // The menu is created in onInstalled; on first install a sync can race it.
    console.warn('SurfHeader: could not update pause menu', error);
  }
}

/** Wakes the background when the next profile time limit runs out, so its rules come off. */
async function scheduleExpiryAlarm(state: AppState): Promise<void> {
  const when = getNextExpiry(state);
  if (when === null) await browser.alarms.clear(EXPIRY_ALARM);
  else await browser.alarms.create(EXPIRY_ALARM, { when });
}

/** Whether any profile is limited to windows, so tab changes can change its rules. */
function usesWindows(state: AppState): boolean {
  return state.profiles.some((p) => p.tabIds !== null && p.windowIds.length > 0);
}

/** Open tabs grouped by window, for profiles limited to windows. */
async function getWindowTabs(state: AppState): Promise<WindowTabs> {
  const windowTabs = new Map<number, number[]>();
  if (!usesWindows(state)) return windowTabs;
  for (const tab of await browser.tabs.query({})) {
    if (tab.id === undefined || tab.windowId === undefined) continue;
    windowTabs.set(tab.windowId, [...(windowTabs.get(tab.windowId) ?? []), tab.id]);
  }
  return windowTabs;
}

async function sync(state: AppState): Promise<void> {
  try {
    await scheduleExpiryAlarm(state);
    // Rules are applied either way, so they take effect the moment site access is granted.
    const rules = compileRules(state, Date.now(), await getWindowTabs(state));
    await replaceSessionRules(sessionRules, rules);
    await applyBadge(getBadge(state, await hasHostAccess(browserPermissions)));
  } catch (error) {
    console.error('SurfHeader: failed to apply header changes', error);
    await applyBadge(getErrorBadge(error));
  }
  await syncPauseMenu(state.paused);
}

/** Removes tab ids that fail `keep` from tab-limited profiles, writing only if something changed. */
async function pruneTabs(keep: (tabId: number) => boolean): Promise<void> {
  const state = await appState.getValue();
  const next = pruneTabIds(state, keep);
  if (next !== state) await appState.setValue(next);
}

/** Removes window ids that fail `keep` from profiles, writing only if something changed. */
async function pruneWindows(keep: (windowId: number) => boolean): Promise<void> {
  const state = await appState.getValue();
  const next = pruneWindowIds(state, keep);
  if (next !== state) await appState.setValue(next);
}

/**
 * Tab and window ids don't survive a restart (and closes can be missed), so
 * keep only open ones.
 */
async function pruneClosedTabs(): Promise<void> {
  const tabs = await browser.tabs.query({});
  const openTabs = new Set(tabs.map((tab) => tab.id));
  const openWindows = new Set(tabs.map((tab) => tab.windowId));
  await pruneTabs((id) => openTabs.has(id));
  await pruneWindows((id) => openWindows.has(id));
}

function setPaused(paused: boolean): Promise<AppState> {
  return updateAppState((state) => ({ ...state, paused }));
}

export default defineBackground(() => {
  const scheduleSync = createLatestRunner(sync);
  const profileSync = createSyncEngine(browser.storage.sync as SyncArea);
  let pushTimer: ReturnType<typeof setTimeout> | undefined;
  const schedulePush = () => {
    clearTimeout(pushTimer);
    pushTimer = setTimeout(() => void profileSync.run(), PUSH_DELAY_MS);
  };

  // Listeners are registered synchronously so events that wake the
  // background (shortcuts, menu clicks) are never missed.
  appState.watch((state) => {
    void scheduleSync(state);
    schedulePush();
  });
  // Changes from other devices (and echoes of our own writes, which are no-ops).
  browser.storage.onChanged.addListener((_changes, area) => {
    if (area === 'sync') void profileSync.run();
  });
  browser.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (!isSyncRequest(message)) return undefined;
    void handleSyncRequest(profileSync, message).then(sendResponse);
    return true;
  });
  // Granting or revoking site access (in the popup or browser settings) changes the badge.
  watchPermissions(browserPermissions, () => void appState.getValue().then(scheduleSync));

  browser.runtime.onInstalled.addListener(async () => {
    const { paused } = await appState.getValue();
    browser.contextMenus.create({
      id: PAUSE_MENU_ID,
      title: 'Pause header changes',
      type: 'checkbox',
      checked: paused,
      contexts: ['action'],
    });
  });

  browser.contextMenus.onClicked.addListener((info) => {
    if (info.menuItemId === PAUSE_MENU_ID) void setPaused(info.checked ?? false);
  });

  browser.commands.onCommand.addListener(async (command) => {
    if (command !== TOGGLE_PAUSE_COMMAND) return;
    const { paused } = await appState.getValue();
    await setPaused(!paused);
  });

  browser.alarms.onAlarm.addListener((alarm) => {
    if (alarm.name === EXPIRY_ALARM) void appState.getValue().then(scheduleSync);
  });

  browser.tabs.onRemoved.addListener((closedId) => void pruneTabs((id) => id !== closedId));
  // A window's tabs change as tabs open, close, or move between windows.
  const resyncForWindows = () =>
    void appState.getValue().then((state) => {
      if (usesWindows(state)) void scheduleSync(state);
    });
  browser.tabs.onCreated.addListener(resyncForWindows);
  browser.tabs.onAttached.addListener(resyncForWindows);
  browser.tabs.onRemoved.addListener(resyncForWindows);
  // Firefox for Android has no windows API.
  browser.windows?.onRemoved.addListener((closedId) => void pruneWindows((id) => id !== closedId));

  // Session rules don't survive a browser restart, so re-apply on startup.
  void pruneClosedTabs().finally(() => void appState.getValue().then(scheduleSync));
  // Catch up on changes from other devices made while this browser was closed.
  void profileSync.run();
});
