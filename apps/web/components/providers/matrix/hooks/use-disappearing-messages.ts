/**
 * Hook for MSC3827 Disappearing Messages (room retention policies)
 */

import { useCallback, useState } from 'react';
import type { MatrixClient } from '../types';

export interface UseDisappearingMessagesOptions {
  client: MatrixClient | null;
}

export interface UseDisappearingMessagesReturn {
  roomRetentionPolicies: Record<string, number | null>;
  getDisappearingTimer: (roomId: string) => number | null;
  setDisappearingTimer: (roomId: string, durationMs: number | null) => Promise<void>;
}

export function useDisappearingMessages({ client }: UseDisappearingMessagesOptions): UseDisappearingMessagesReturn {
  const [roomRetentionPolicies, setRoomRetentionPolicies] = useState<Record<string, number | null>>({});

  const getDisappearingTimer = useCallback((roomId: string): number | null => {
    // Check local cache first
    if (roomRetentionPolicies[roomId] !== undefined) {
      return roomRetentionPolicies[roomId];
    }

    if (!client) return null;

    try {
      const room = client.getRoom(roomId);
      if (!room) return null;

      const retentionEvent = room.currentState?.getStateEvents('m.room.retention', '');
      if (retentionEvent) {
        const content = retentionEvent.getContent();
        const maxLifetime = content?.max_lifetime;
        if (typeof maxLifetime === 'number' && maxLifetime > 0) {
          return maxLifetime;
        }
      }
    } catch (err) {
      console.error('[Matrix] Failed to get disappearing timer:', err);
    }

    return null;
  }, [client, roomRetentionPolicies]);

  const setDisappearingTimer = useCallback(async (roomId: string, durationMs: number | null): Promise<void> => {
    if (!client) {
      throw new Error('Not connected to Matrix');
    }

    try {
      const room = client.getRoom(roomId);
      if (!room) {
        throw new Error('Room not found');
      }

      console.log(`[Matrix] Setting disappearing timer for room ${roomId}:`, durationMs);

      const retentionContent = durationMs !== null
        ? {
            max_lifetime: durationMs,
            min_lifetime: 0,
          }
        : {
            max_lifetime: 0,
          };

      await client.sendStateEvent(roomId, 'm.room.retention', retentionContent, '');

      setRoomRetentionPolicies(prev => ({
        ...prev,
        [roomId]: durationMs,
      }));

      console.log(`[Matrix] Disappearing timer set successfully for room ${roomId}`);
    } catch (err) {
      console.error('[Matrix] Failed to set disappearing timer:', err);
      throw err;
    }
  }, [client]);

  return {
    roomRetentionPolicies,
    getDisappearingTimer,
    setDisappearingTimer,
  };
}
