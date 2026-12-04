/**
 * Connection state shared by the API client and the header's ConnectionChip.
 *  - online: the last call to GlowVai worked
 *  - stale:  the last call failed (no internet or GlowVai unreachable) and the screen shows saved data
 *  - offline: the last call failed and nothing was saved to show
 */
import { useSyncExternalStore } from 'react';

export type ConnectionStatus = 'online' | 'stale' | 'offline';

let status: ConnectionStatus = 'online';
const listeners = new Set<() => void>();

export function setConnectionStatus(next: ConnectionStatus) {
  if (status === next) return;
  status = next;
  listeners.forEach(l => l());
}

export function getConnectionStatus(): ConnectionStatus {
  return status;
}

export function useConnectionStatus(): ConnectionStatus {
  return useSyncExternalStore(
    cb => {
      listeners.add(cb);
      return () => {
        listeners.delete(cb);
      };
    },
    () => status,
    () => status,
  );
}
