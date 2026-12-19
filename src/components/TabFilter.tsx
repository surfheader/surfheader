import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { AppWindow, X } from 'lucide-react';
import type { OpenTabsState } from '@/hooks/useOpenTabs';
import type { TabGroupRef } from '@/lib/profiles/types';
import type { GroupColor, OpenGroup } from '@/lib/tabs/tabsApi';
import Chip from './Chip';
import IconButton from './IconButton';
import Switch from './Switch';

export interface TabFilterProps {
  /** Tabs the profile is limited to, or `null` for every tab. */
  tabIds: number[] | null;
  /** Windows whose tabs the profile applies to, when it's limited. */
  windowIds: number[];
  /** Tab groups whose tabs the profile applies to, when it's limited. */
  tabGroups: TabGroupRef[];
  openTabs: OpenTabsState;
  onChange: (patch: {
    tabIds?: number[] | null;
    windowIds?: number[];
    tabGroups?: TabGroupRef[];
  }) => void;
  /** Asks the browser for tab group access. Called from a click. */
  onRequestGroupAccess: () => Promise<boolean>;
}

const linkButtonClass =
  'rounded-md px-2 py-1 text-xs font-medium text-sky-700 hover:bg-sky-100 focus-visible:outline-2 focus-visible:outline-sky-500 data-[state=open]:bg-sky-100 disabled:cursor-default disabled:text-slate-400 disabled:hover:bg-transparent dark:text-sky-400 dark:hover:bg-sky-500/10 dark:data-[state=open]:bg-sky-500/10 dark:disabled:text-slate-500';

const menuClass =
  'z-50 max-h-64 max-w-80 min-w-48 overflow-y-auto rounded-lg border border-slate-200 bg-white p-1 text-sm text-slate-900 shadow-lg dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100';

const menuItemClass =
  'cursor-default truncate rounded-md px-2 py-1.5 text-xs outline-none select-none data-[highlighted]:bg-slate-100 dark:data-[highlighted]:bg-slate-800';

const rowClass =
  'flex items-center gap-2 rounded-md border border-slate-200 py-0.5 pr-0.5 pl-2 dark:border-slate-800';

function tabCountLabel(count: number): string {
  return `${count} ${count === 1 ? 'tab' : 'tabs'}`;
}

interface AddMenuProps {
  label: string;
  items: { id: number; label: string }[];
  onAdd: (id: number) => void;
}

function AddMenu({ label, items, onAdd }: AddMenuProps) {
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger disabled={items.length === 0} className={linkButtonClass}>
        {label}
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content align="start" sideOffset={4} className={menuClass}>
          {items.map((item) => (
            <DropdownMenu.Item
              key={item.id}
              onSelect={() => onAdd(item.id)}
              className={menuItemClass}
            >
              {item.label}
            </DropdownMenu.Item>
          ))}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

/** Swatch colors for tab groups, matching the browsers' group colors. */
const GROUP_COLORS: Record<GroupColor, string> = {
  grey: 'bg-slate-400',
  blue: 'bg-blue-500',
  red: 'bg-red-500',
  yellow: 'bg-yellow-400',
  green: 'bg-green-500',
  pink: 'bg-pink-400',
  purple: 'bg-purple-500',
  cyan: 'bg-cyan-400',
  orange: 'bg-orange-400',
};

function GroupSwatch({ color }: { color: GroupColor | undefined }) {
  return (
    <span
      aria-hidden
      className={`size-2.5 shrink-0 rounded-full ${color ? GROUP_COLORS[color] : 'border border-slate-400'}`}
    />
  );
}

function groupLabel(group: OpenGroup): string {
  return `${group.title || 'Unnamed group'} · ${tabCountLabel(group.tabCount)}`;
}

/** Limits a profile to chosen open tabs, windows, and tab groups. */
export default function TabFilter({
  tabIds,
  windowIds,
  tabGroups,
  openTabs,
  onChange,
  onRequestGroupAccess,
}: TabFilterProps) {
  const limited = tabIds !== null;
  const ready = openTabs.status === 'ready' ? openTabs : null;
  const tabs = ready?.tabs ?? [];
  const windows = ready?.windows ?? [];
  const hasWindows = ready?.windows !== null;
  const groups = Array.isArray(ready?.groups) ? ready.groups : [];
  const groupsNeedAccess = ready?.groups === 'needs-access';
  const hasGroups = ready?.groups !== null;
  const activeTabId = ready?.activeTabId ?? null;
  const currentWindowId = ready?.currentWindowId ?? null;
  const activeGroupId = ready?.activeGroupId ?? null;
  const tabTitle = (id: number) => tabs.find((t) => t.id === id)?.title ?? `Tab ${id}`;
  const windowLabel = (id: number) => {
    const window = windows.find((w) => w.id === id);
    return window ? `${window.title} · ${tabCountLabel(window.tabCount)}` : `Window ${id}`;
  };
  // A saved group is the open group with its id, or else one with its title.
  const openGroupFor = (ref: TabGroupRef) =>
    groups.find((g) => g.id === ref.id) ??
    (ref.title ? groups.find((g) => g.title === ref.title) : undefined);

  const chosenTabs = tabIds ?? [];
  const addTab = (id: number) => onChange({ tabIds: [...chosenTabs, id] });
  const removeTab = (id: number) => onChange({ tabIds: chosenTabs.filter((t) => t !== id) });
  const addWindow = (id: number) => onChange({ tabIds: chosenTabs, windowIds: [...windowIds, id] });
  const removeWindow = (id: number) => onChange({ windowIds: windowIds.filter((w) => w !== id) });
  const addGroup = (id: number) => {
    const group = groups.find((g) => g.id === id);
    if (!group) return;
    onChange({ tabIds: chosenTabs, tabGroups: [...tabGroups, { id, title: group.title }] });
  };
  const removeGroup = (ref: TabGroupRef) =>
    onChange({ tabGroups: tabGroups.filter((g) => g !== ref) });

  const chosenGroupIds = new Set(tabGroups.map((ref) => openGroupFor(ref)?.id));
  const otherTabs = tabs.filter((t) => !chosenTabs.includes(t.id) && t.id !== activeTabId);
  const otherWindows = windows.filter((w) => !windowIds.includes(w.id) && w.id !== currentWindowId);
  const otherGroups = groups.filter((g) => !chosenGroupIds.has(g.id) && g.id !== activeGroupId);
  const canAddActiveTab = activeTabId !== null && !chosenTabs.includes(activeTabId);
  const canAddCurrentWindow =
    hasWindows && currentWindowId !== null && !windowIds.includes(currentWindowId);
  const canAddActiveGroup = activeGroupId !== null && !chosenGroupIds.has(activeGroupId);
  const nothingChosen = chosenTabs.length === 0 && windowIds.length === 0 && tabGroups.length === 0;
  const title = hasGroups ? 'Tabs, windows, and groups' : hasWindows ? 'Tabs and windows' : 'Tabs';
  const things = hasGroups ? 'tabs, windows, or groups' : hasWindows ? 'tabs or windows' : 'tabs';
  const closed = hasWindows
    ? 'Closed tabs and windows are removed automatically.'
    : 'Closed tabs are removed automatically.';

  return (
    <section aria-label={title} className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-200">{title}</h3>
        <Switch
          label={`Only apply to chosen ${things}`}
          checked={limited}
          onChange={(on) =>
            onChange(
              on
                ? { tabIds: activeTabId !== null ? [activeTabId] : [] }
                : { tabIds: null, windowIds: [], tabGroups: [] },
            )
          }
        />
      </div>
      {!limited ? (
        <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
          Applies in every tab. Turn this on to limit it to {things} you choose.
        </p>
      ) : nothingChosen ? (
        <p className="text-xs leading-relaxed text-amber-700 dark:text-amber-400">
          Nothing chosen, so this profile doesn&apos;t apply anywhere. {closed}
        </p>
      ) : (
        <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
          Only applies in these {things.replace(' or ', ' and ')}
          {(windowIds.length > 0 || tabGroups.length > 0) && ', including tabs added to them later'}
          . {closed}
        </p>
      )}

      {limited && (
        <>
          {!nothingChosen && (
            <ul className="space-y-1">
              {tabGroups.map((ref, index) => {
                const open = openGroupFor(ref);
                return (
                  <li key={`group-${index}`} className={rowClass}>
                    <GroupSwatch color={open?.color} />
                    <span className="min-w-0 flex-1 truncate text-xs">
                      {open ? groupLabel(open) : `${ref.title || 'Unnamed group'} · not open`}
                    </span>
                    {open && open.id === activeGroupId && <Chip>This tab&apos;s group</Chip>}
                    <IconButton label="Remove group" onClick={() => removeGroup(ref)}>
                      <X aria-hidden size={14} />
                    </IconButton>
                  </li>
                );
              })}
              {windowIds.map((id) => (
                <li key={`window-${id}`} className={rowClass}>
                  <AppWindow aria-hidden size={14} className="shrink-0 text-slate-400" />
                  <span className="min-w-0 flex-1 truncate text-xs">{windowLabel(id)}</span>
                  {id === currentWindowId && <Chip>This window</Chip>}
                  <IconButton label="Remove window" onClick={() => removeWindow(id)}>
                    <X aria-hidden size={14} />
                  </IconButton>
                </li>
              ))}
              {chosenTabs.map((id) => (
                <li key={`tab-${id}`} className={rowClass}>
                  <span className="min-w-0 flex-1 truncate text-xs">{tabTitle(id)}</span>
                  {id === activeTabId && <Chip>This tab</Chip>}
                  <IconButton label="Remove tab" onClick={() => removeTab(id)}>
                    <X aria-hidden size={14} />
                  </IconButton>
                </li>
              ))}
            </ul>
          )}
          {openTabs.status === 'error' && (
            <p role="alert" className="text-xs text-red-600 dark:text-red-400">
              Couldn&apos;t list tabs: {openTabs.error}
            </p>
          )}
          <div className="flex flex-wrap gap-1">
            {canAddActiveTab && (
              <button type="button" onClick={() => addTab(activeTabId)} className={linkButtonClass}>
                + Add this tab
              </button>
            )}
            <AddMenu
              label={openTabs.status === 'loading' ? 'Loading tabs…' : '+ Add another tab'}
              items={otherTabs.map((t) => ({ id: t.id, label: t.title }))}
              onAdd={addTab}
            />
            {canAddCurrentWindow && (
              <button
                type="button"
                onClick={() => addWindow(currentWindowId)}
                className={linkButtonClass}
              >
                + Add this window
              </button>
            )}
            {hasWindows && ready && (
              <AddMenu
                label="+ Add another window"
                items={otherWindows.map((w) => ({ id: w.id, label: windowLabel(w.id) }))}
                onAdd={addWindow}
              />
            )}
            {canAddActiveGroup && (
              <button
                type="button"
                onClick={() => addGroup(activeGroupId)}
                className={linkButtonClass}
              >
                + Add this tab&apos;s group
              </button>
            )}
            {groupsNeedAccess ? (
              <button
                type="button"
                onClick={() => void onRequestGroupAccess()}
                className={linkButtonClass}
              >
                + Add a tab group…
              </button>
            ) : (
              hasGroups &&
              ready && (
                <AddMenu
                  label="+ Add another group"
                  items={otherGroups.map((g) => ({ id: g.id, label: groupLabel(g) }))}
                  onAdd={addGroup}
                />
              )
            )}
          </div>
          {groupsNeedAccess && (
            <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
              Adding a tab group asks your browser for access to tab groups first.
            </p>
          )}
        </>
      )}
    </section>
  );
}
