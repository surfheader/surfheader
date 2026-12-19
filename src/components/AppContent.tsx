import { Settings } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useAppState } from '@/hooks/useAppState';
import { useHostAccess } from '@/hooks/useHostAccess';
import { useOpenTabs } from '@/hooks/useOpenTabs';
import { useSync } from '@/hooks/useSync';
import { useTheme } from '@/hooks/useTheme';
import type { PermissionsApi } from '@/lib/permissions/hostAccess';
import type { SyncClient } from '@/lib/sync/syncClient';
import type { TabsApi } from '@/lib/tabs/tabsApi';
import {
  addProfile,
  appendProfiles,
  getSelectedProfile,
  duplicateProfile,
  removeProfile,
  reorderProfiles,
  selectProfile,
  togglePaused,
  updateProfileList,
  updateProfile,
} from '@/lib/profiles/operations';
import HostAccessBanner from './HostAccessBanner';
import IconButton from './IconButton';
import PauseToggle from './PauseToggle';
import ProfileSettings from './ProfileSettings';
import ProfileSidebar from './ProfileSidebar';
import ProfileTabs from './ProfileTabs';
import SettingsView from './SettingsView';
import StatusMessage from './StatusMessage';
import SyncConflictBanner from './SyncConflictBanner';
import SyncPanel from './SyncPanel';

export interface AppContentProps {
  permissions: PermissionsApi;
  tabs: TabsApi;
  sync: SyncClient;
  /** Extra icon buttons shown beside Settings in the sidebar (e.g. Open in tab). */
  sidebarActions?: ReactNode;
}

type View = 'profile' | 'settings';

/**
 * The SurfHeader UI (used by both the popup and the full-page view), connected to the persisted
 * app state and the browser's site-access permission.
 */
export default function AppContent({ permissions, tabs, sync, sidebarActions }: AppContentProps) {
  const app = useAppState();
  const access = useHostAccess(permissions);
  const theme = useTheme();
  const openTabs = useOpenTabs(tabs);
  const syncState = useSync(sync);
  const [view, setView] = useState<View>('profile');

  if (app.status === 'loading') {
    return <StatusMessage title="Loading profiles…" />;
  }
  if (app.status === 'error') {
    return (
      <StatusMessage tone="error" title="Couldn't load your profiles">
        {app.error instanceof Error ? app.error.message : String(app.error)}
      </StatusMessage>
    );
  }

  const { state, update } = app;
  const selected = getSelectedProfile(state);
  const settingsOpen = view === 'settings';

  return (
    <>
      <ProfileSidebar
        profiles={state.profiles}
        selectedProfileId={state.selectedProfileId}
        onSelect={(id) => {
          update((s) => selectProfile(s, id));
          setView('profile');
        }}
        onAdd={() => {
          update(addProfile);
          setView('profile');
        }}
        onReorder={(activeId, overId) => update((s) => reorderProfiles(s, activeId, overId))}
        footer={
          <>
            <IconButton
              label={settingsOpen ? 'Close settings' : 'Settings'}
              aria-pressed={settingsOpen}
              onClick={() => setView(settingsOpen ? 'profile' : 'settings')}
              className="aria-pressed:bg-slate-200 aria-pressed:text-slate-900 dark:aria-pressed:bg-slate-800 dark:aria-pressed:text-slate-100"
            >
              <Settings aria-hidden size={16} />
            </IconButton>
            {sidebarActions}
          </>
        }
      />
      <main className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-slate-200 px-4 py-2 dark:border-slate-800">
          <h1 className="font-semibold tracking-tight">SurfHeader</h1>
          <PauseToggle paused={state.paused} onToggle={() => update(togglePaused)} />
        </header>
        {(access.status === 'missing' || access.status === 'error') && (
          <HostAccessBanner onGrant={() => void access.request()} error={access.error} />
        )}
        {syncState?.enabled && (
          <SyncConflictBanner
            conflicts={syncState.conflicts}
            onResolve={(profileId, choice) => sync.resolve(profileId, choice)}
          />
        )}
        {settingsOpen ? (
          <SettingsView
            profiles={state.profiles}
            theme={theme.preference}
            onThemeChange={theme.setPreference}
            onImport={(profiles) => update((s) => appendProfiles(s, profiles))}
            onClose={() => setView('profile')}
            sync={<SyncPanel client={sync} profiles={state.profiles} />}
          />
        ) : selected ? (
          <>
            <ProfileSettings
              profile={selected}
              canDelete={state.profiles.length > 1}
              onChange={(patch) => update((s) => updateProfile(s, selected.id, patch))}
              onDuplicate={() => update((s) => duplicateProfile(s, selected.id))}
              onDelete={() => update((s) => removeProfile(s, selected.id))}
            />
            <ProfileTabs
              key={selected.id}
              profile={selected}
              openTabs={openTabs}
              onRequestGroupAccess={() => tabs.requestGroupAccess()}
              onEditList={(key, edit) =>
                update((s) => updateProfileList(s, selected.id, key, edit))
              }
              onChange={(patch) => update((s) => updateProfile(s, selected.id, patch))}
            />
          </>
        ) : (
          <StatusMessage title="No profile selected" />
        )}
      </main>
    </>
  );
}
