import { useState } from 'react';
import type { ConflictChoice, ConflictKind, SyncConflict } from '@/lib/sync/reconcile';

export interface SyncConflictBannerProps {
  conflicts: SyncConflict[];
  onResolve: (profileId: string, choice: ConflictChoice) => Promise<void>;
}

/** What happened on each side, and the labels for keeping this device's or the other's. */
const COPY: Record<
  ConflictKind,
  { message: (name: string) => string; keepHere: string; useSynced: string }
> = {
  edited: {
    message: (name) => `“${name}” changed here and on another device.`,
    keepHere: 'Keep this browser’s',
    useSynced: 'Use the other device’s',
  },
  'deleted-there': {
    message: (name) => `“${name}” changed here but was deleted on another device.`,
    keepHere: 'Keep it',
    useSynced: 'Delete it',
  },
  'deleted-here': {
    message: (name) => `“${name}” was deleted here but changed on another device.`,
    keepHere: 'Keep it deleted',
    useSynced: 'Restore it',
  },
};

const buttonClass =
  'shrink-0 rounded-md px-2.5 py-1 font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-500 disabled:opacity-60';

/**
 * Asks which version to keep for each profile changed on two devices before
 * they synced. Until then the profile doesn't sync, so nothing is overwritten.
 */
export default function SyncConflictBanner({ conflicts, onResolve }: SyncConflictBannerProps) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (conflicts.length === 0) return null;

  const resolve = async (profileId: string, choice: ConflictChoice) => {
    setBusy(profileId);
    setError(null);
    try {
      await onResolve(profileId, choice);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setBusy(null);
    }
  };

  return (
    <section
      aria-label="Sync conflicts"
      className="space-y-2 border-b border-amber-200 bg-amber-50 px-4 py-2.5 text-xs dark:border-amber-500/20 dark:bg-amber-500/10"
    >
      <p className="font-semibold text-amber-900 dark:text-amber-200">
        Choose which version to sync
      </p>
      <ul className="space-y-1.5">
        {conflicts.map(({ profileId, name, kind }) => {
          const copy = COPY[kind];
          return (
            <li key={profileId} className="space-y-1">
              <p className="text-amber-800 dark:text-amber-300/90">
                {copy.message(name || 'Untitled')}
              </p>
              <div className="-ml-2.5 flex flex-wrap items-center gap-1">
                <button
                  type="button"
                  disabled={busy !== null}
                  onClick={() => void resolve(profileId, 'keep-here')}
                  className={`${buttonClass} text-amber-900 hover:bg-amber-100 dark:text-amber-200 dark:hover:bg-amber-500/20`}
                >
                  {copy.keepHere}
                </button>
                <button
                  type="button"
                  disabled={busy !== null}
                  onClick={() => void resolve(profileId, 'use-synced')}
                  className={`${buttonClass} bg-amber-600 text-white hover:bg-amber-700`}
                >
                  {copy.useSynced}
                </button>
              </div>
            </li>
          );
        })}
      </ul>
      {error && (
        <p role="alert" className="text-red-700 dark:text-red-400">
          Couldn’t settle the conflict: {error}
        </p>
      )}
    </section>
  );
}
