import { X } from 'lucide-react';
import type { ReactNode } from 'react';
import type { Profile } from '@/lib/profiles/types';
import type { ThemePreference } from '@/lib/settings/theme';
import ExportPanel from './ExportPanel';
import IconButton from './IconButton';
import ImportPanel from './ImportPanel';
import ThemePicker from './ThemePicker';

export interface SettingsViewProps {
  profiles: Profile[];
  theme: ThemePreference;
  onThemeChange: (theme: ThemePreference) => void;
  onImport: (profiles: Profile[]) => void;
  onClose: () => void;
  /** The sync controls, shown in their own section. */
  sync?: ReactNode;
}

const sectionTitleClass = 'text-xs font-semibold text-slate-700 dark:text-slate-200';

/** App-level settings: appearance, sync, and importing and exporting profiles. */
export default function SettingsView({
  profiles,
  theme,
  onThemeChange,
  onImport,
  onClose,
  sync,
}: SettingsViewProps) {
  return (
    <section aria-labelledby="settings-title" className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2 dark:border-slate-800">
        <h2 id="settings-title" className="font-semibold">
          Settings
        </h2>
        <IconButton label="Close settings" onClick={onClose}>
          <X aria-hidden size={16} />
        </IconButton>
      </div>
      <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-4 py-3">
        <section aria-labelledby="appearance-title" className="space-y-2">
          <h3 id="appearance-title" className={sectionTitleClass}>
            Appearance
          </h3>
          <ThemePicker value={theme} onChange={onThemeChange} />
        </section>
        {sync && (
          <section aria-labelledby="sync-title" className="space-y-2">
            <h3 id="sync-title" className={sectionTitleClass}>
              Sync
            </h3>
            {sync}
          </section>
        )}
        <section aria-labelledby="import-title" className="space-y-2">
          <h3 id="import-title" className={sectionTitleClass}>
            Import profiles
          </h3>
          <ImportPanel onImport={onImport} />
        </section>
        <section aria-labelledby="export-title" className="space-y-2">
          <h3 id="export-title" className={sectionTitleClass}>
            Export profiles
          </h3>
          <ExportPanel profiles={profiles} />
        </section>
      </div>
    </section>
  );
}
