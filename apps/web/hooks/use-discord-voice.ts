'use client';

import { useState, useCallback, useEffect, useRef } from 'react';
import type { GuildVoiceState } from '@/lib/integrations/discord/voice';

interface UseDiscordVoiceOptions {
  /** Guild ID to filter to (optional) */
  guildId?: string;
  /** Enable auto-polling */
  autoRefresh?: boolean;
  /** Polling interval in ms (default: 30000 = 30 seconds) */
  refreshInterval?: number;
  /** Whether polling is currently enabled (for manual control) */
  enabled?: boolean;
}

interface UseDiscordVoiceResult {
  /** Voice states for guilds */
  voiceStates: GuildVoiceState[];
  /** Whether currently fetching */
  isLoading: boolean;
  /** Error message if fetch failed */
  error: string | null;
  /** When data was last fetched */
  lastFetchedAt: Date | null;
  /** Manually refresh voice state */
  refresh: () => Promise<void>;
  /** Get participants for a specific channel */
  getChannelParticipants: (channelId: string) => GuildVoiceState['channels'][0]['participants'];
  /** Total users in voice across all guilds */
  totalVoiceUsers: number;
}

/**
 * Hook for fetching Discord voice channel state.
 *
 * Voice state is fetched on-demand via polling (not real-time).
 * Use autoRefresh=true to enable periodic polling.
 *
 * @example
 * ```tsx
 * const { voiceStates, isLoading, refresh } = useDiscordVoice({
 *   autoRefresh: true,
 *   refreshInterval: 30000,
 * });
 * ```
 */
export function useDiscordVoice(options: UseDiscordVoiceOptions = {}): UseDiscordVoiceResult {
  const {
    guildId,
    autoRefresh = false,
    refreshInterval = 30000,
    enabled = true,
  } = options;

  const [voiceStates, setVoiceStates] = useState<GuildVoiceState[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastFetchedAt, setLastFetchedAt] = useState<Date | null>(null);

  const intervalRef = useRef<NodeJS.Timeout | null>(null);

  const refresh = useCallback(async () => {
    if (!enabled) return;

    setIsLoading(true);
    setError(null);

    try {
      const url = new URL('/api/integrations/discord/voice', window.location.origin);
      if (guildId) {
        url.searchParams.set('guildId', guildId);
      }

      const response = await fetch(url.toString());
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to fetch voice state');
      }

      setVoiceStates(data.voiceStates || []);
      setLastFetchedAt(new Date(data.fetchedAt));
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to fetch voice state';
      setError(message);
      console.error('[useDiscordVoice] Error:', err);
    } finally {
      setIsLoading(false);
    }
  }, [enabled, guildId]);

  // Auto-refresh effect
  useEffect(() => {
    if (!autoRefresh || !enabled) {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      return;
    }

    // Initial fetch
    refresh();

    // Set up polling
    intervalRef.current = setInterval(refresh, refreshInterval);

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [autoRefresh, enabled, refreshInterval, refresh]);

  // Get participants for a specific channel
  const getChannelParticipants = useCallback(
    (channelId: string) => {
      for (const guild of voiceStates) {
        const channel = guild.channels.find((c) => c.id === channelId);
        if (channel) {
          return channel.participants;
        }
      }
      return [];
    },
    [voiceStates]
  );

  // Calculate total voice users
  const totalVoiceUsers = voiceStates.reduce((total, guild) => {
    return total + guild.channels.reduce((guildTotal, channel) => {
      return guildTotal + channel.participants.length;
    }, 0);
  }, 0);

  return {
    voiceStates,
    isLoading,
    error,
    lastFetchedAt,
    refresh,
    getChannelParticipants,
    totalVoiceUsers,
  };
}
