import { useEffect, useState } from 'react';
import type { SyncClient } from '@/lib/sync/syncClient';
import type { SyncState } from '@/lib/sync/state';

/** This device's sync state, kept current as the background syncs. `null` while loading. */
export function useSync(client: SyncClient): SyncState | null {
  const [state, setState] = useState<SyncState | null>(null);

  useEffect(() => {
    let active = true;
    client.getState().then(
      (value) => active && setState(value),
      (error: unknown) => console.error('SurfHeader: failed to load sync state', error),
    );
    const unwatch = client.watch((value) => active && setState(value));
    return () => {
      active = false;
      unwatch();
    };
  }, [client]);

  return state;
}
