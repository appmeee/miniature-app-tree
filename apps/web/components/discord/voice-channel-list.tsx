'use client';

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { VoiceParticipant } from './voice-participant';
import { getDiscordVoiceLink } from '@/lib/integrations/discord/voice';
import type { VoiceChannel, GuildVoiceState } from '@/lib/integrations/discord/voice';

interface VoiceChannelListProps {
  guildState: GuildVoiceState;
  onJoinInDiscord?: (guildId: string, channelId: string) => void;
  /** Called when user clicks "Join Voice" to join via WebRTC */
  onJoinVoice?: (guildId: string, channelId: string) => void;
  /** Whether the voice server is available for WebRTC connections */
  voiceServerAvailable?: boolean;
  className?: string;
}

/**
 * Displays voice channels for a Discord guild with participants.
 * Phase 1: Read-only presence - shows who's in voice, with "Join in Discord" action.
 */
export function VoiceChannelList({
  guildState,
  onJoinInDiscord,
  onJoinVoice,
  voiceServerAvailable = false,
  className,
}: VoiceChannelListProps) {
  const [expandedChannels, setExpandedChannels] = useState<Set<string>>(
    // Auto-expand channels with participants
    new Set(
      guildState.channels
        .filter((c) => c.participants.length > 0)
        .map((c) => c.id)
    )
  );

  const toggleChannel = (channelId: string) => {
    setExpandedChannels((prev) => {
      const next = new Set(prev);
      if (next.has(channelId)) {
        next.delete(channelId);
      } else {
        next.add(channelId);
      }
      return next;
    });
  };

  const handleJoinDiscord = (channel: VoiceChannel) => {
    if (onJoinInDiscord) {
      onJoinInDiscord(channel.guildId, channel.id);
    } else {
      // Default: open Discord deep link
      window.open(getDiscordVoiceLink(channel.guildId, channel.id), '_blank');
    }
  };

  const handleJoinVoice = (channel: VoiceChannel) => {
    if (onJoinVoice) {
      onJoinVoice(channel.guildId, channel.id);
    }
  };

  // Group channels by category
  const channelsByCategory = groupByCategory(guildState.channels);

  return (
    <div className={cn('space-y-1', className)}>
      {/* Uncategorized channels first */}
      {channelsByCategory.get(null)?.map((channel) => (
        <VoiceChannelItem
          key={channel.id}
          channel={channel}
          expanded={expandedChannels.has(channel.id)}
          onToggle={() => toggleChannel(channel.id)}
          onJoinDiscord={() => handleJoinDiscord(channel)}
          onJoinVoice={voiceServerAvailable ? () => handleJoinVoice(channel) : undefined}
        />
      ))}

      {/* Categorized channels */}
      {Array.from(channelsByCategory.entries())
        .filter(([categoryId]) => categoryId !== null)
        .map(([categoryId, channels]) => {
          const categoryName = channels[0]?.parentName || 'Voice Channels';
          return (
            <div key={categoryId} className="space-y-0.5">
              <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                {categoryName}
              </div>
              {channels.map((channel) => (
                <VoiceChannelItem
                  key={channel.id}
                  channel={channel}
                  expanded={expandedChannels.has(channel.id)}
                  onToggle={() => toggleChannel(channel.id)}
                  onJoinDiscord={() => handleJoinDiscord(channel)}
                  onJoinVoice={voiceServerAvailable ? () => handleJoinVoice(channel) : undefined}
                />
              ))}
            </div>
          );
        })}

      {/* Empty state */}
      {guildState.channels.length === 0 && (
        <div className="px-2 py-4 text-center text-xs text-muted-foreground">
          No voice channels in this server
        </div>
      )}
    </div>
  );
}

interface VoiceChannelItemProps {
  channel: VoiceChannel;
  expanded: boolean;
  onToggle: () => void;
  onJoinDiscord: () => void;
  onJoinVoice?: () => void;
}

function VoiceChannelItem({ channel, expanded, onToggle, onJoinDiscord, onJoinVoice }: VoiceChannelItemProps) {
  const participantCount = channel.participants.length;
  const hasParticipants = participantCount > 0;
  const isFull = channel.userLimit > 0 && participantCount >= channel.userLimit;

  return (
    <div>
      <div className="group relative">
        <button
          onClick={hasParticipants ? onToggle : undefined}
          className={cn(
            'flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left transition-colors',
            'hover:bg-muted/50',
            hasParticipants && 'text-foreground cursor-pointer',
            !hasParticipants && 'text-muted-foreground cursor-default'
          )}
        >
          {/* Voice channel icon */}
          <VoiceChannelIcon
            className={cn('h-4 w-4 shrink-0', hasParticipants && 'text-emerald-500')}
          />

          {/* Channel name */}
          <span className="flex-1 truncate text-sm">{channel.name}</span>

          {/* Participant count */}
          {hasParticipants && (
            <span
              className={cn(
                'text-xs tabular-nums',
                isFull ? 'text-red-500' : 'text-muted-foreground'
              )}
            >
              {participantCount}
              {channel.userLimit > 0 && `/${channel.userLimit}`}
            </span>
          )}

          {/* Expand indicator for channels with participants */}
          {hasParticipants && (
            <ChevronIcon
              className={cn(
                'h-3 w-3 shrink-0 text-muted-foreground transition-transform',
                expanded && 'rotate-90'
              )}
            />
          )}
        </button>

        {/* Join buttons (appear on hover) */}
        {!isFull && (
          <div className="absolute right-1 top-1/2 -translate-y-1/2 opacity-0 transition-opacity group-hover:opacity-100 flex gap-1">
            {/* Join Voice (WebRTC) - only if voice server available */}
            {onJoinVoice && (
              <Button
                variant="ghost"
                size="sm"
                className="h-6 px-2 text-xs bg-emerald-500/10 text-emerald-500 hover:bg-emerald-500/20"
                onClick={(e) => {
                  e.stopPropagation();
                  onJoinVoice();
                }}
              >
                Join
              </Button>
            )}
            {/* Join in Discord */}
            <Button
              variant="ghost"
              size="sm"
              className="h-6 px-2 text-xs"
              onClick={(e) => {
                e.stopPropagation();
                onJoinDiscord();
              }}
              title="Open in Discord"
            >
              {onJoinVoice ? (
                <DiscordIcon className="h-3.5 w-3.5" />
              ) : (
                'Join'
              )}
            </Button>
          </div>
        )}
      </div>

      {/* Participants list */}
      <AnimatePresence>
        {expanded && hasParticipants && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="ml-4 space-y-0.5 overflow-hidden border-l border-border/50 pl-2"
          >
            {channel.participants.map((participant) => (
              <VoiceParticipant key={participant.userId} participant={participant} />
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// Helper to group channels by category
function groupByCategory(channels: VoiceChannel[]): Map<string | null, VoiceChannel[]> {
  const groups = new Map<string | null, VoiceChannel[]>();

  for (const channel of channels) {
    const categoryId = channel.parentId;
    const existing = groups.get(categoryId) || [];
    existing.push(channel);
    groups.set(categoryId, existing);
  }

  return groups;
}

// Icon components
function VoiceChannelIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="currentColor"
    >
      <path d="M11.383 3.07904C11.009 2.92504 10.579 3.01004 10.293 3.29604L6 8.00004H3C2.45 8.00004 2 8.45004 2 9.00004V15C2 15.55 2.45 16 3 16H6L10.293 20.704C10.579 20.99 11.009 21.075 11.383 20.921C11.757 20.767 12 20.404 12 20V4.00004C12 3.59604 11.757 3.23304 11.383 3.07904ZM14 9.00004V15C15.6569 15 17 13.6569 17 12C17 10.3432 15.6569 9.00004 14 9.00004ZM14 5.00004V7.00004C16.7614 7.00004 19 9.23862 19 12C19 14.7614 16.7614 17 14 17V19C17.866 19 21 15.866 21 12C21 8.13404 17.866 5.00004 14 5.00004Z" />
    </svg>
  );
}

function ChevronIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <polyline points="9 18 15 12 9 6" />
    </svg>
  );
}

function DiscordIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028 14.09 14.09 0 0 0 1.226-1.994.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z"/>
    </svg>
  );
}
