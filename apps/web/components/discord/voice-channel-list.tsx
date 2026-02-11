"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { VoiceParticipant } from "./voice-participant";
import type {
  VoiceChannel,
  GuildVoiceState,
} from "@/lib/integrations/discord/voice";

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
        .map((c) => c.id),
    ),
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
    <div className={cn("space-y-1", className)}>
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
          const categoryName = channels[0]?.parentName || "Voice Channels";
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
                  onJoinVoice={
                    onJoinVoice ? () => handleJoinVoice(channel) : undefined
                  }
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

function VoiceChannelItem({
  channel,
  expanded,
  onToggle,
  onJoinVoice,
}: VoiceChannelItemProps) {
  const participantCount = channel.participants.length;
  const hasParticipants = participantCount > 0;
  const isFull = channel.userLimit > 0 && participantCount >= channel.userLimit;
  const [isHovering, setIsHovering] = useState(false);

  return (
    <div>
      <div
        className="group relative"
        onMouseEnter={() => setIsHovering(true)}
        onMouseLeave={() => setIsHovering(false)}
      >
        <div
          role="button"
          tabIndex={hasParticipants ? 0 : -1}
          onClick={hasParticipants ? onToggle : undefined}
          onKeyDown={(e) => {
            if (hasParticipants && (e.key === "Enter" || e.key === " ")) {
              e.preventDefault();
              onToggle();
            }
          }}
          className={cn(
            "flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left transition-all duration-200",
            "hover:bg-emerald-500/5",
            "focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-emerald-500/50",
            hasParticipants && "text-foreground cursor-pointer",
            !hasParticipants && "text-muted-foreground cursor-default",
          )}
        >
          {/* Voice channel icon */}
          <VoiceChannelIcon
            className={cn(
              "h-4 w-4 shrink-0 transition-colors",
              hasParticipants && "text-emerald-500",
            )}
          />

          {/* Channel name */}
          <span className="flex-1 truncate text-sm">{channel.name}</span>

          {/* Participant count badge */}
          {hasParticipants && (
            <span
              className={cn(
                "text-[10px] font-medium tabular-nums px-1.5 py-0.5 rounded-full",
                isFull
                  ? "bg-red-500/15 text-red-400"
                  : "bg-emerald-500/15 text-emerald-400",
              )}
            >
              {participantCount}
              {channel.userLimit > 0 && `/${channel.userLimit}`}
            </span>
          )}

          {/* Join button - inline, appears on hover */}
          {onJoinVoice && !isFull && (
            <motion.button
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{
                opacity: isHovering ? 1 : 0,
                scale: isHovering ? 1 : 0.8,
              }}
              whileHover={{ scale: 1.1 }}
              whileTap={{ scale: 0.95 }}
              transition={{ type: "spring", stiffness: 400, damping: 17 }}
              onClick={(e) => {
                e.stopPropagation();
                onJoinVoice();
              }}
              className={cn(
                "flex items-center gap-1 px-1.5 py-0.5 rounded-full shrink-0",
                "bg-gradient-to-r from-emerald-500/15 to-brand-500/15",
                "border border-emerald-500/25",
                "text-emerald-400 text-[10px] font-medium",
                "hover:from-emerald-500/25 hover:to-brand-500/25",
                "hover:border-emerald-400/40 hover:text-emerald-300",
                "hover:shadow-[0_0_8px_rgba(16,185,129,0.2)]",
                "transition-all duration-200",
              )}
              aria-label={`Join ${channel.name} voice channel`}
            >
              <CuteJoinVoiceIcon className="h-3 w-3" />
            </motion.button>
          )}

          {/* Expand indicator for channels with participants */}
          {hasParticipants && (
            <ChevronIcon
              className={cn(
                "h-3 w-3 shrink-0 text-muted-foreground/60 transition-transform duration-200",
                expanded && "rotate-90",
              )}
            />
          )}
        </div>
      </div>

      {/* Participants list */}
      <AnimatePresence>
        {expanded && hasParticipants && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="ml-4 space-y-0.5 overflow-hidden border-l border-emerald-500/20 pl-2"
          >
            {channel.participants.map((participant) => (
              <VoiceParticipant
                key={participant.userId}
                participant={participant}
              />
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// Helper to group channels by category
function groupByCategory(
  channels: VoiceChannel[],
): Map<string | null, VoiceChannel[]> {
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

/** Cute Join Voice Icon - headphones with cat ears and x indicator */
function CuteJoinVoiceIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={cn("w-4 h-4", className)}>
      {/* Cat ears - ^ ^ above the headphones */}
      <path
        d="M5 7L7 2L9 7"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      <path
        d="M15 7L17 2L19 7"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      {/* Headphone band */}
      <path
        d="M4 17v-5a8 8 0 0 1 16 0v5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      {/* Left ear cup */}
      <path
        d="M4 17a2 2 0 0 0 2 2h0.5a1.5 1.5 0 0 0 1.5-1.5v-3a1.5 1.5 0 0 0-1.5-1.5H4v4z"
        stroke="currentColor"
        strokeWidth="1.5"
        fill="currentColor"
        fillOpacity="0.15"
      />
      {/* Right ear cup */}
      <path
        d="M20 17a2 2 0 0 1-2 2h-0.5a1.5 1.5 0 0 1-1.5-1.5v-3a1.5 1.5 0 0 1 1.5-1.5H20v4z"
        stroke="currentColor"
        strokeWidth="1.5"
        fill="currentColor"
        fillOpacity="0.15"
      />
      {/* Center circle with x */}
      <circle
        cx="12"
        cy="8"
        r="3"
        fill="currentColor"
        fillOpacity="0.2"
        stroke="currentColor"
        strokeWidth="1"
      />
      <path
        d="M10.5 6.5l3 3M13.5 6.5l-3 3"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

function VoiceChannelIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={cn("w-4 h-4", className)}>
      {/* Speaker cone with cute style */}
      <path
        d="M11 5L6 9H2v6h4l5 4V5z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="currentColor"
        fillOpacity="0.1"
      />
      {/* Sound waves */}
      <path
        d="M15.54 8.46a5 5 0 0 1 0 7.07"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path
        d="M19.07 4.93a10 10 0 0 1 0 14.14"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        opacity="0.5"
      />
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
