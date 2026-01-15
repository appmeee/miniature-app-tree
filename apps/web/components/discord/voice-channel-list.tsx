'use client';

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { VoiceParticipant } from './voice-participant';
import type { VoiceChannel, GuildVoiceState } from '@/lib/integrations/discord/voice';

interface VoiceChannelListProps {
  guildState: GuildVoiceState;
  /** Called when user clicks "Join" to join via WebRTC voice relay */
  onJoinVoice?: (guildId: string, channelId: string) => void;
  className?: string;
}

/**
 * Displays voice channels for a Discord guild with participants.
 * Users can join voice directly via WebRTC through our voice relay server.
 */
export function VoiceChannelList({
  guildState,
  onJoinVoice,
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
          onJoinVoice={onJoinVoice ? () => handleJoinVoice(channel) : undefined}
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
                  onJoinVoice={onJoinVoice ? () => handleJoinVoice(channel) : undefined}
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
  onJoinVoice?: () => void;
}

function VoiceChannelItem({ channel, expanded, onToggle, onJoinVoice }: VoiceChannelItemProps) {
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

        {/* Join button (WebRTC via voice relay) */}
        {!isFull && onJoinVoice && (
          <div className="absolute right-1 top-1/2 -translate-y-1/2 opacity-0 transition-opacity group-hover:opacity-100">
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
