import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { AppWindow, X } from 'lucide-react';
import type { OpenTabsState } from '@/hooks/useOpenTabs';
import Chip from './Chip';
import IconButton from './IconButton';
import Switch from './Switch';

export interface TabFilterProps {
  /** Tabs the profile is limited to, or `null` for every tab. */
  tabIds: number[] | null;
  /** Windows whose tabs the profile applies to, when it's limited. */
  windowIds: number[];
  openTabs: OpenTabsState;
  onChange: (patch: { tabIds?: number[] | null; windowIds?: number[] }) => void;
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

/** Limits a profile to chosen open tabs and windows. */
export default function TabFilter({ tabIds, windowIds, openTabs, onChange }: TabFilterProps) {
  const limited = tabIds !== null;
  const ready = openTabs.status === 'ready' ? openTabs : null;
  const tabs = ready?.tabs ?? [];
  const windows = ready?.windows ?? [];
  const hasWindows = ready?.windows !== null;
  const activeTabId = ready?.activeTabId ?? null;
  const currentWindowId = ready?.currentWindowId ?? null;
  const tabTitle = (id: number) => tabs.find((t) => t.id === id)?.title ?? `Tab ${id}`;
  const windowOf = (id: number) => windows.find((w) => w.id === id);
  const windowLabel = (id: number) => {
    const window = windowOf(id);
    return window ? `${window.title} · ${tabCountLabel(window.tabCount)}` : `Window ${id}`;
  };

  const chosenTabs = tabIds ?? [];
  const addTab = (id: number) => onChange({ tabIds: [...chosenTabs, id] });
  const removeTab = (id: number) => onChange({ tabIds: chosenTabs.filter((t) => t !== id) });
  const addWindow = (id: number) => onChange({ tabIds: chosenTabs, windowIds: [...windowIds, id] });
  const removeWindow = (id: number) => onChange({ windowIds: windowIds.filter((w) => w !== id) });

  const otherTabs = tabs.filter((t) => !chosenTabs.includes(t.id) && t.id !== activeTabId);
  const otherWindows = windows.filter((w) => !windowIds.includes(w.id) && w.id !== currentWindowId);
  const canAddActiveTab = activeTabId !== null && !chosenTabs.includes(activeTabId);
  const canAddCurrentWindow =
    hasWindows && currentWindowId !== null && !windowIds.includes(currentWindowId);
  const nothingChosen = chosenTabs.length === 0 && windowIds.length === 0;
  const things = hasWindows ? 'tabs and windows' : 'tabs';

  return (
    <section aria-label={hasWindows ? 'Tabs and windows' : 'Tabs'} className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-200">
          {hasWindows ? 'Tabs and windows' : 'Tabs'}
        </h3>
        <Switch
          label={`Only apply to chosen ${things}`}
          checked={limited}
          onChange={(on) =>
            onChange(
              on
                ? { tabIds: activeTabId !== null ? [activeTabId] : [] }
                : { tabIds: null, windowIds: [] },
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
          No {things} chosen, so this profile doesn&apos;t apply anywhere. Closed {things} are
          removed automatically.
        </p>
      ) : (
        <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
          Only applies in these {things}
          {windowIds.length > 0 && ', including tabs opened in these windows later'}. Closed{' '}
          {things} are removed automatically.
        </p>
      )}

      {limited && (
        <>
          {!nothingChosen && (
            <ul className="space-y-1">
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
          </div>
        </>
      )}
    </section>
  );
}
