import { useState } from 'react';
import { useNow } from '@/hooks/useNow';
import { useSync } from '@/hooks/useSync';
import type { Profile } from '@/lib/profiles/types';
import type { EnableChoice } from '@/lib/sync/reconcile';
import type { SyncClient } from '@/lib/sync/syncClient';
import Switch from './Switch';

export interface SyncPanelProps {
  client: SyncClient;
  /** This device's profiles, to name the ones with sync problems. */
  profiles: Profile[];
}

type Step = { kind: 'idle' } | { kind: 'busy' } | { kind: 'choose'; count: number };

const hintClass = 'text-xs leading-relaxed text-slate-500 dark:text-slate-400';
const warningClass = 'text-xs leading-relaxed text-amber-700 dark:text-amber-400';
const buttonClass =
  'rounded-md px-2 py-1 text-xs font-medium focus-visible:outline-2 focus-visible:outline-sky-500';

function formatSyncedAt(syncedAt: number, now: number): string {
  const minutes = Math.floor((now - syncedAt) / 60_000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  return new Date(syncedAt).toLocaleString(undefined, {
    weekday: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });
}

/** Turns profile sync on or off, and shows how it's going. */
export default function SyncPanel({ client, profiles }: SyncPanelProps) {
  const state = useSync(client);
  const [step, setStep] = useState<Step>({ kind: 'idle' });
  const [error, setError] = useState<string | null>(null);
  const now = useNow(30_000, state?.enabled ?? false);
  const enabled = state?.enabled ?? false;

  /** Runs `task`, then shows the step it returns (idle by default). */
  const run = async (task: () => Promise<Step | void>) => {
    setStep({ kind: 'busy' });
    setError(null);
    try {
      setStep((await task()) ?? { kind: 'idle' });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
      setStep({ kind: 'idle' });
    }
  };

  // With profiles already synced, ask which to keep before turning on.
  const turnOn = () =>
    run(async () => {
      const count = await client.countSyncedProfiles();
      if (count > 0) return { kind: 'choose', count };
      await client.enable('keep-here');
    });

  const enable = (choice: EnableChoice) => void run(() => client.enable(choice));

  const nameOf = (id: string) => profiles.find((p) => p.id === id)?.name || 'Untitled';

  return (
    <div className="space-y-2">
      <div className="flex items-start justify-between gap-4">
        <p className="text-slate-600 dark:text-slate-300">
          Keep your profiles the same in every browser signed in to your Firefox or Google account.
          Always on, tab limits, and time limits stay separate on each device.
        </p>
        <Switch
          label="Sync profiles"
          checked={enabled || step.kind === 'choose'}
          onChange={(on) => {
            if (step.kind === 'busy') return;
            if (on) void turnOn();
            else if (step.kind === 'choose') setStep({ kind: 'idle' });
            else void run(() => client.disable());
          }}
        />
      </div>

      {step.kind === 'choose' && (
        <div
          role="group"
          aria-label="Choose which profiles to sync"
          onKeyDown={(e) => e.key === 'Escape' && setStep({ kind: 'idle' })}
          className="space-y-2 rounded-md border border-slate-200 p-2.5 dark:border-slate-800"
        >
          <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-200">
            Another device already synced {step.count} profile{step.count === 1 ? '' : 's'}. Which
            should this browser use?
          </p>
          <div className="flex flex-wrap items-center gap-1">
            <button
              type="button"
              autoFocus
              onClick={() => enable('use-synced')}
              className={`${buttonClass} bg-sky-600 text-white hover:bg-sky-700`}
            >
              Use synced profiles
            </button>
            <button
              type="button"
              onClick={() => enable('keep-here')}
              className={`${buttonClass} text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800`}
            >
              Keep this browser&apos;s
            </button>
            <button
              type="button"
              onClick={() => setStep({ kind: 'idle' })}
              className={`${buttonClass} text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800`}
            >
              Cancel
            </button>
          </div>
          <p className={hintClass}>
            Using synced profiles replaces this browser&apos;s. Keeping this browser&apos;s replaces
            the synced ones on your other devices.
          </p>
        </div>
      )}

      {error && (
        <p role="alert" className={warningClass}>
          Couldn&apos;t change sync: {error}
        </p>
      )}

      {state?.enabled && (
        <div className="space-y-1" aria-live="polite">
          {state.error ? (
            <p className={warningClass}>
              Couldn&apos;t sync: {state.error}. Retrying on the next change.
            </p>
          ) : (
            <p className={hintClass}>
              {state.syncedAt === null
                ? 'Waiting to sync…'
                : `Synced ${formatSyncedAt(state.syncedAt, now)}.`}
            </p>
          )}
          {state.tooLarge.map((id) => (
            <p key={id} className={warningClass}>
              “{nameOf(id)}” is too big to sync. Shorten its values or remove some rows.
            </p>
          ))}
          {state.conflicts.map(({ profileId }) => (
            <p key={profileId} className={warningClass}>
              “{nameOf(profileId)}” changed here and on another device, so it won&apos;t sync for
              now.
            </p>
          ))}
        </div>
      )}
    </div>
  );
}
