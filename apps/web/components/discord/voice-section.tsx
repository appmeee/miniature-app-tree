'use client';

import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useDiscordVoice } from '@/hooks/use-discord-voice';
import { VoiceChannelList } from './voice-channel-list';
import {
  CuteChevronRightIcon,
  CuteChevronDownIcon,
  CuteLoaderIcon,
  CuteRefreshIcon,
} from '@/components/icons/cute-icons';

interface VoiceSectionProps {
  /** Whether Discord is connected */
  isConnected: boolean;
  /** Called when user clicks "Join in Discord" - if not provided, uses default behavior */
  onJoinInDiscord?: (guildId: string, channelId: string) => void;
  /** Called when user clicks "Join Voice" to join via WebRTC */
  onJoinVoice?: (guildId: string, channelId: string) => void;
  /** CSS class name */
  className?: string;
}

/**
 * Voice channels section for the Discord sidebar.
 * Shows voice channels with current participants and "Join in Discord" action.
 *
 * Uses polling to fetch voice state (not real-time).
 *
 * When running in Electron (desktop app), uses native deep links via shell.openExternal
 * for better reliability. Falls back to window.open for web.
 */
export function VoiceSection({ isConnected, onJoinInDiscord, onJoinVoice, className }: VoiceSectionProps) {
  const [expanded, setExpanded] = useState(false);

  // Check if voice server is available (VOICE_SERVER_URL is set)
  const voiceServerAvailable = !!process.env.NEXT_PUBLIC_VOICE_SERVER_URL;

  // Default handler for joining voice - uses Electron API when available
  const handleJoinInDiscord = useCallback(async (guildId: string, channelId: string) => {
    // If custom handler provided, use it
    if (onJoinInDiscord) {
      onJoinInDiscord(guildId, channelId);
      return;
    }

    // Check if running in Electron with Discord voice API
    if (typeof window !== 'undefined' && window.electronAPI?.discord?.joinVoiceChannel) {
      try {
        const result = await window.electronAPI.discord.joinVoiceChannel(guildId, channelId);
        if (!result.success) {
          console.warn('[VoiceSection] Electron deep link failed:', result.error);
          // Fall back to web
          window.open(`https://discord.com/channels/${guildId}/${channelId}`, '_blank');
        }
      } catch (err) {
        console.error('[VoiceSection] Electron API error:', err);
        // Fall back to web
        window.open(`https://discord.com/channels/${guildId}/${channelId}`, '_blank');
      }
    } else {
      // Web fallback - try discord:// protocol first, then https://
      window.open(`discord://discord.com/channels/${guildId}/${channelId}`, '_blank');
    }
  }, [onJoinInDiscord]);

  const {
    voiceStates,
    isLoading,
    error,
    lastFetchedAt,
    refresh,
    totalVoiceUsers,
  } = useDiscordVoice({
    autoRefresh: expanded && isConnected,
    refreshInterval: 30000, // 30 seconds
    enabled: isConnected,
  });

  // Fetch on first expand
  useEffect(() => {
    if (expanded && isConnected && !lastFetchedAt) {
      refresh();
    }
  }, [expanded, isConnected, lastFetchedAt, refresh]);

  if (!isConnected) {
    return null;
  }

  return (
    <div className={cn('mt-2', className)}>
      {/* Voice channels header */}
      <Button
        variant="ghost"
        size="sm"
        className="w-full justify-start h-8 text-sm text-muted-foreground hover:text-foreground"
        onClick={() => setExpanded(!expanded)}
      >
        {expanded ? (
          <CuteChevronDownIcon className="h-3.5 w-3.5 mr-2" />
        ) : (
          <CuteChevronRightIcon className="h-3.5 w-3.5 mr-2" />
        )}
        <VoiceIcon className="h-3.5 w-3.5 mr-2 text-emerald-500" />
        <span className="flex-1 text-left">Voice Channels</span>
        {totalVoiceUsers > 0 && (
          <span className="text-xs text-emerald-500 tabular-nums">{totalVoiceUsers}</span>
        )}
      </Button>

      {/* Expanded content */}
      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="pl-4 mt-1 space-y-1 border-l-2 border-muted ml-4">
              {/* Loading state */}
              {isLoading && voiceStates.length === 0 && (
                <div className="flex items-center gap-2 py-2 px-2 text-xs text-muted-foreground">
                  <CuteLoaderIcon className="h-3.5 w-3.5 animate-spin" />
                  Loading voice channels...
                </div>
              )}

              {/* Error state */}
              {error && !isLoading && (
                <div className="flex items-center gap-2 py-2 px-2 text-xs text-red-500">
                  <span>{error}</span>
                  <Button variant="ghost" size="sm" className="h-6 px-2" onClick={refresh}>
                    Retry
                  </Button>
                </div>
              )}

              {/* Voice channels by guild */}
              {!error && voiceStates.map((guildState) => {
                // Only show guilds with voice channels that have participants
                const activeChannels = guildState.channels.filter(
                  (c) => c.participants.length > 0
                );

                if (activeChannels.length === 0 && guildState.channels.length === 0) {
                  return null;
                }

                return (
                  <div key={guildState.guildId} className="space-y-0.5">
                    {/* Guild name */}
                    <div className="px-2 py-1 text-[10px] font-medium uppercase tracking-wider text-muted-foreground flex items-center gap-1">
                      {guildState.guildIcon && (
                        <img
                          src={guildState.guildIcon}
                          alt=""
                          className="h-3 w-3 rounded-full"
                        />
                      )}
                      <span className="truncate">{guildState.guildName}</span>
                      {activeChannels.length > 0 && (
                        <span className="text-emerald-500 ml-auto">
                          {activeChannels.reduce((sum, c) => sum + c.participants.length, 0)}
                        </span>
                      )}
                    </div>

                    {/* Voice channel list */}
                    <VoiceChannelList
                      guildState={{
                        ...guildState,
                        // Only show channels with participants, or all if none have participants
                        channels:
                          activeChannels.length > 0
                            ? activeChannels
                            : guildState.channels.slice(0, 5), // Show first 5 if none active
                      }}
                      onJoinInDiscord={handleJoinInDiscord}
                      onJoinVoice={onJoinVoice}
                      voiceServerAvailable={voiceServerAvailable}
                    />
                  </div>
                );
              })}

              {/* Empty state */}
              {!isLoading && !error && voiceStates.length === 0 && (
                <div className="py-2 px-2 text-xs text-muted-foreground">
                  No voice channels available
                </div>
              )}

              {/* No active voice users */}
              {!isLoading &&
                !error &&
                voiceStates.length > 0 &&
                totalVoiceUsers === 0 && (
                  <div className="py-2 px-2 text-xs text-muted-foreground">
                    No one in voice right now
                  </div>
                )}

              {/* Refresh button */}
              {!isLoading && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="w-full justify-start h-7 text-xs text-muted-foreground hover:text-foreground"
                  onClick={refresh}
                >
                  <CuteRefreshIcon className="h-3 w-3 mr-2" />
                  Refresh
                  {lastFetchedAt && (
                    <span className="ml-auto text-[10px] opacity-60">
                      {formatTimeAgo(lastFetchedAt)}
                    </span>
                  )}
                </Button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// Voice icon
function VoiceIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M11.383 3.07904C11.009 2.92504 10.579 3.01004 10.293 3.29604L6 8.00004H3C2.45 8.00004 2 8.45004 2 9.00004V15C2 15.55 2.45 16 3 16H6L10.293 20.704C10.579 20.99 11.009 21.075 11.383 20.921C11.757 20.767 12 20.404 12 20V4.00004C12 3.59604 11.757 3.23304 11.383 3.07904ZM14 9.00004V15C15.6569 15 17 13.6569 17 12C17 10.3432 15.6569 9.00004 14 9.00004ZM14 5.00004V7.00004C16.7614 7.00004 19 9.23862 19 12C19 14.7614 16.7614 17 14 17V19C17.866 19 21 15.866 21 12C21 8.13404 17.866 5.00004 14 5.00004Z" />
    </svg>
  );
}

// Format time ago (simple version)
function formatTimeAgo(date: Date): string {
  const seconds = Math.floor((Date.now() - date.getTime()) / 1000);

  if (seconds < 60) return 'just now';
  if (seconds < 120) return '1m ago';
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 7200) return '1h ago';
  return `${Math.floor(seconds / 3600)}h ago`;
}
