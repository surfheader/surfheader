import { ExternalLink } from 'lucide-react';
import { browser } from 'wxt/browser';
import AppContent from '@/components/AppContent';
import IconButton from '@/components/IconButton';
import { browserPermissions } from '@/lib/permissions/browserPermissions';
import type { PermissionsApi } from '@/lib/permissions/hostAccess';
import { browserSyncClient, type SyncClient } from '@/lib/sync/syncClient';
import { browserTabs } from '@/lib/tabs/browserTabs';
import type { TabsApi } from '@/lib/tabs/tabsApi';

export interface AppProps {
  /** `popup` is the fixed-size toolbar popup; `page` fills a browser tab. */
  layout?: 'popup' | 'page';
  /** Injectable for tests; the real browser permissions API by default. */
  permissions?: PermissionsApi;
  /** Injectable for tests; the real browser tabs API by default. */
  tabs?: TabsApi;
  /** Injectable for tests; talks to the background's profile sync by default. */
  sync?: SyncClient;
  /** Injectable for tests; opens the full-page view and closes the popup by default. */
  onOpenFullPage?: () => void;
}

async function openFullPage(): Promise<void> {
  await browser.runtime.openOptionsPage();
  window.close();
}

const surfaceClass = 'flex bg-white text-sm text-slate-900 dark:bg-slate-950 dark:text-slate-100';

export default function App({
  layout = 'popup',
  permissions = browserPermissions,
  tabs = browserTabs,
  sync = browserSyncClient,
  onOpenFullPage = () => void openFullPage(),
}: AppProps) {
  if (layout === 'page') {
    return (
      <div className="flex h-screen justify-center bg-slate-100 p-6 dark:bg-black">
        <div
          className={`${surfaceClass} h-full w-full max-w-5xl overflow-hidden rounded-xl border border-slate-200 shadow-sm dark:border-slate-800`}
        >
          <AppContent permissions={permissions} tabs={tabs} sync={sync} />
        </div>
      </div>
    );
  }

  return (
    <div className={`${surfaceClass} h-[520px] w-[640px]`}>
      <AppContent
        permissions={permissions}
        tabs={tabs}
        sync={sync}
        sidebarActions={
          <IconButton label="Open in tab" onClick={onOpenFullPage}>
            <ExternalLink aria-hidden size={16} />
          </IconButton>
        }
      />
    </div>
  );
}
