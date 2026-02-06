"use client";

import { useState, useCallback, useEffect, useRef, useMemo } from "react";
import type {
  GuildVoiceState,
  VoiceChannel,
  VoiceParticipant,
} from "@/lib/integrations/discord/voice";
import { HOOK_ERROR_CODES } from "./error-codes";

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
  getChannelParticipants: (
    channelId: string,
  ) => GuildVoiceState["channels"][0]["participants"];
  /** Total users in voice across all guilds */
  totalVoiceUsers: number;
}

// Response from REST API guilds endpoint (reliable channel list)
interface UserGuildsResponse {
  success: boolean;
  guilds?: Array<{
    id: string;
    name: string;
    icon: string | null;
    voiceChannels: Array<{
      id: string;
      name: string;
      position: number;
      userLimit: number;
    }>;
  }>;
  error?: string;
  message?: string;
}

// Response from Gateway-based voice states endpoint (real-time participants)
interface UserVoiceStatesResponse {
  success: boolean;
  voiceStates?: Array<{
    guildId: string;
    guildName: string;
    guildIcon: string | null;
    channels: Array<{
      channelId: string;
      channelName: string;
      participants: Array<{
        memberId: string;
        username: string;
        displayName: string;
        avatar: string | null;
        selfMute: boolean;
        selfDeaf: boolean;
        streaming: boolean;
        video: boolean;
      }>;
    }>;
  }>;
  fetchedAt?: string;
  error?: string;
}

/**
 * Hook for fetching Discord voice channel state.
 *
 * Uses two endpoints (no bot required):
 * 1. REST API for reliable voice channel list
 * 2. Gateway connection for real-time participant data
 *
 * @example
 * ```tsx
 * const { voiceStates, isLoading, refresh } = useDiscordVoice({
 *   autoRefresh: true,
 *   refreshInterval: 30000,
 * });
 * ```
 */
export function useDiscordVoice(
  options: UseDiscordVoiceOptions = {},
): UseDiscordVoiceResult {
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
      // Step 1: Fetch voice channel list from REST API (reliable)
      const guildsResponse = await fetch(
        "/api/integrations/discord/voice/guilds",
      );
      const guildsData: UserGuildsResponse = await guildsResponse.json();

      if (!guildsResponse.ok || !guildsData.success) {
        throw new Error(
          guildsData.error ||
            guildsData.message ||
            HOOK_ERROR_CODES.DISCORD.FETCH_VOICE_CHANNELS_FAILED,
        );
      }

      // Build base voice states from REST API data
      const guilds = guildsData.guilds || [];
      let result: GuildVoiceState[] = guilds
        .filter((g) => !guildId || g.id === guildId)
        .map((guild) => ({
          guildId: guild.id,
          guildName: guild.name,
          guildIcon: guild.icon,
          memberCount: 0,
          channels: guild.voiceChannels.map(
            (ch): VoiceChannel => ({
              id: ch.id,
              name: ch.name,
              guildId: guild.id,
              guildName: guild.name,
              position: ch.position,
              parentId: null,
              parentName: null,
              userLimit: ch.userLimit,
              bitrate: 64000,
              rtcRegion: null,
              participants: [], // Will be filled from Gateway data
            }),
          ),
        }));

      // Step 2: Fetch real-time participant data from Gateway (optional enhancement)
      try {
        const statesResponse = await fetch(
          "/api/integrations/discord/voice/user-states",
        );
        if (statesResponse.ok) {
          const statesData: UserVoiceStatesResponse =
            await statesResponse.json();
          if (statesData.success && statesData.voiceStates) {
            // Merge participant data into our channel list
            result = mergeParticipantData(result, statesData.voiceStates);
          }
        }
      } catch {
        // Gateway endpoint failed - still have channel list, just no participants
        console.log(
          "[useDiscordVoice] Gateway unavailable, showing channels without participants",
        );
      }

      setVoiceStates(result);
      setLastFetchedAt(new Date());
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : HOOK_ERROR_CODES.DISCORD.FETCH_VOICE_STATE_FAILED;
      setError(message);
      console.error("[useDiscordVoice] Error:", err);
    } finally {
      setIsLoading(false);
    }
  }, [enabled, guildId]);

  /**
   * Merge participant data from Gateway into REST API channel list.
   */
  function mergeParticipantData(
    base: GuildVoiceState[],
    gatewayStates: NonNullable<UserVoiceStatesResponse["voiceStates"]>,
  ): GuildVoiceState[] {
    // Build lookup map: guildId:channelId -> participants
    const participantMap = new Map<string, VoiceParticipant[]>();
    for (const guild of gatewayStates) {
      for (const channel of guild.channels) {
        const key = `${guild.guildId}:${channel.channelId}`;
        participantMap.set(
          key,
          channel.participants.map(
            (p): VoiceParticipant => ({
              userId: p.memberId,
              username: p.username,
              discriminator: "0",
              avatar: p.avatar,
              nickname: p.displayName !== p.username ? p.displayName : null,
              voiceState: {
                selfMute: p.selfMute,
                selfDeaf: p.selfDeaf,
                streaming: p.streaming,
                video: p.video,
              },
              speaking: false,
            }),
          ),
        );
      }
    }

    // Merge into base states
    return base.map((guild) => ({
      ...guild,
      channels: guild.channels.map((channel) => ({
        ...channel,
        participants:
          participantMap.get(`${guild.guildId}:${channel.id}`) || [],
      })),
    }));
  }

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

  // Build indexed Map for O(1) channel lookups
  const channelMap = useMemo(() => {
    const map = new Map<string, VoiceChannel>();
    for (const guild of voiceStates) {
      for (const channel of guild.channels) {
        map.set(channel.id, channel);
      }
    }
    return map;
  }, [voiceStates]);

  // Get participants for a specific channel - O(1) lookup
  const getChannelParticipants = useCallback(
    (channelId: string) => {
      const channel = channelMap.get(channelId);
      return channel?.participants ?? [];
    },
    [channelMap],
  );

  // Calculate total voice users
  const totalVoiceUsers = voiceStates.reduce((total, guild) => {
    return (
      total +
      guild.channels.reduce((guildTotal, channel) => {
        return guildTotal + channel.participants.length;
      }, 0)
    );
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
