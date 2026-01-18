'use client';

import { motion } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import {
  CuteMicIcon,
  CuteMicOffIcon,
  CuteHeadphonesIcon,
  CuteHeadphonesOffIcon,
  CuteCallEndIcon,
} from '@/components/icons';
import type { VoiceParticipant } from '@/hooks/use-voice-connection';

interface VoiceControlsProps {
  isConnected: boolean;
  isConnecting: boolean;
  participants: VoiceParticipant[];
  localMuted: boolean;
  localDeafened: boolean;
  channelName?: string;
  onToggleMute: () => void;
  onToggleDeafen: () => void;
  onLeave: () => void;
  className?: string;
}

/**
 * Voice controls bar displayed when connected to a voice channel.
 * Shows participants, mute/deafen controls, and leave button.
 */
export function VoiceControls({
  isConnected,
  isConnecting,
  participants,
  localMuted,
  localDeafened,
  channelName,
  onToggleMute,
  onToggleDeafen,
  onLeave,
  className,
}: VoiceControlsProps) {
  if (!isConnected && !isConnecting) {
    return null;
  }

  return (
    <motion.div
      initial={{ height: 0, opacity: 0 }}
      animate={{ height: 'auto', opacity: 1 }}
      exit={{ height: 0, opacity: 0 }}
      className={cn(
        'bg-background border-t border-border px-3 py-2.5',
        className
      )}
    >
      {/* Connection status */}
      <div className="flex items-center gap-2 mb-2">
        <div
          className={cn(
            'w-2 h-2 rounded-full',
            isConnecting ? 'bg-amber-500 animate-pulse' : 'bg-emerald-500'
          )}
        />
        <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
          {isConnecting ? 'Connecting...' : 'Voice Connected'}
        </span>
        {channelName && (
          <span className="text-xs text-muted-foreground truncate ml-auto">
            {channelName}
          </span>
        )}
      </div>

      {/* Participants */}
      {isConnected && participants.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mb-2">
          {participants.map((participant) => (
            <ParticipantBadge
              key={participant.id}
              participant={participant}
            />
          ))}
        </div>
      )}

      {/* Controls */}
      {isConnected && (
        <div className="flex items-center gap-1.5">
          {/* Mute button */}
          <Button
            variant="ghost"
            size="sm"
            className={cn(
              'h-8 px-3 text-muted-foreground hover:text-foreground',
              localMuted && 'text-red-500 hover:text-red-600'
            )}
            onClick={onToggleMute}
          >
            {localMuted ? (
              <CuteMicOffIcon className="h-4 w-4 mr-1.5" />
            ) : (
              <CuteMicIcon className="h-4 w-4 mr-1.5" />
            )}
            <span className="text-xs">{localMuted ? 'Unmute' : 'Mute'}</span>
          </Button>

          {/* Deafen button */}
          <Button
            variant="ghost"
            size="sm"
            className={cn(
              'h-8 px-3 text-muted-foreground hover:text-foreground',
              localDeafened && 'text-red-500 hover:text-red-600'
            )}
            onClick={onToggleDeafen}
          >
            {localDeafened ? (
              <CuteHeadphonesOffIcon className="h-4 w-4 mr-1.5" />
            ) : (
              <CuteHeadphonesIcon className="h-4 w-4 mr-1.5" />
            )}
            <span className="text-xs">{localDeafened ? 'Undeafen' : 'Deafen'}</span>
          </Button>

          {/* Leave button */}
          <Button
            variant="ghost"
            size="sm"
            className="h-8 px-3 ml-auto text-red-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
            onClick={onLeave}
          >
            <CuteCallEndIcon className="h-4 w-4 mr-1.5" />
            <span className="text-xs">Leave</span>
          </Button>
        </div>
      )}
    </motion.div>
  );
}

// Participant badge component
function ParticipantBadge({ participant }: { participant: VoiceParticipant }) {
  return (
    <div
      className={cn(
        'flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs border',
        participant.isSpeaking
          ? 'bg-emerald-50 border-emerald-200 dark:bg-emerald-950/30 dark:border-emerald-800'
          : 'bg-muted/30 border-border'
      )}
    >
      {/* Speaking indicator */}
      <div
        className={cn(
          'w-1.5 h-1.5 rounded-full',
          participant.isSpeaking ? 'bg-emerald-500' : 'bg-muted-foreground/40'
        )}
      />

      {/* Name */}
      <span
        className={cn(
          'truncate max-w-[80px] text-foreground',
          participant.isLocal && 'font-medium'
        )}
      >
        {participant.name}
        {participant.isLocal && ' (you)'}
      </span>

      {/* Muted indicator */}
      {participant.isMuted && (
        <CuteMicOffIcon className="h-3 w-3 text-red-500" />
      )}
    </div>
  );
}
