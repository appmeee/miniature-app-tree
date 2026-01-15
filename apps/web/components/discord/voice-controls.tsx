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
        'bg-emerald-950/50 border-t border-emerald-800/30 px-3 py-2',
        className
      )}
    >
      {/* Connection status */}
      <div className="flex items-center gap-2 mb-2">
        <div
          className={cn(
            'w-2 h-2 rounded-full',
            isConnecting ? 'bg-yellow-500 animate-pulse' : 'bg-emerald-500'
          )}
        />
        <span className="text-xs text-emerald-400 font-medium">
          {isConnecting ? 'Connecting...' : `Voice Connected`}
        </span>
        {channelName && (
          <span className="text-xs text-emerald-500/70 truncate ml-auto">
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
        <div className="flex items-center gap-2">
          {/* Mute button */}
          <Button
            variant="ghost"
            size="sm"
            className={cn(
              'h-8 px-3',
              localMuted
                ? 'bg-red-500/20 text-red-400 hover:bg-red-500/30'
                : 'text-emerald-400 hover:bg-emerald-500/20'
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
              'h-8 px-3',
              localDeafened
                ? 'bg-red-500/20 text-red-400 hover:bg-red-500/30'
                : 'text-emerald-400 hover:bg-emerald-500/20'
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
            className="h-8 px-3 ml-auto text-red-400 hover:bg-red-500/20"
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
        'flex items-center gap-1.5 px-2 py-1 rounded-full text-xs',
        participant.isSpeaking
          ? 'bg-emerald-500/30 ring-2 ring-emerald-500/50'
          : 'bg-muted/50'
      )}
    >
      {/* Speaking indicator */}
      <div
        className={cn(
          'w-1.5 h-1.5 rounded-full',
          participant.isSpeaking ? 'bg-emerald-400' : 'bg-muted-foreground/50'
        )}
      />

      {/* Name */}
      <span
        className={cn(
          'truncate max-w-[80px]',
          participant.isLocal ? 'text-emerald-300' : 'text-foreground'
        )}
      >
        {participant.name}
        {participant.isLocal && ' (you)'}
      </span>

      {/* Muted indicator */}
      {participant.isMuted && (
        <CuteMicOffIcon className="h-3 w-3 text-red-400" />
      )}
    </div>
  );
}
