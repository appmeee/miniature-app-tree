'use client';

import { motion } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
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
              <MicOffIcon className="h-4 w-4 mr-1.5" />
            ) : (
              <MicIcon className="h-4 w-4 mr-1.5" />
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
              <HeadphonesOffIcon className="h-4 w-4 mr-1.5" />
            ) : (
              <HeadphonesIcon className="h-4 w-4 mr-1.5" />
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
            <PhoneOffIcon className="h-4 w-4 mr-1.5" />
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
        <MicOffIcon className="h-3 w-3 text-red-400" />
      )}
    </div>
  );
}

// Icons
function MicIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
      <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
      <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
      <line x1="12" y1="19" x2="12" y2="22" />
    </svg>
  );
}

function MicOffIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
      <line x1="1" y1="1" x2="23" y2="23" />
      <path d="M9 9v3a3 3 0 0 0 5.12 2.12M15 9.34V5a3 3 0 0 0-5.94-.6" />
      <path d="M17 16.95A7 7 0 0 1 5 12v-2m14 0v2a7 7 0 0 1-.11 1.23" />
      <line x1="12" y1="19" x2="12" y2="22" />
    </svg>
  );
}

function HeadphonesIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
      <path d="M3 18v-6a9 9 0 0 1 18 0v6" />
      <path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z" />
    </svg>
  );
}

function HeadphonesOffIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
      <path d="M21 12v6" />
      <path d="M3 12v6a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3" />
      <path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3" />
      <path d="M3 12a9 9 0 0 1 9-9c2.39 0 4.68.94 6.4 2.6" />
      <line x1="1" y1="1" x2="23" y2="23" />
    </svg>
  );
}

function PhoneOffIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
      <path d="M10.68 13.31a16 16 0 0 0 3.41 2.6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7 2 2 0 0 1 1.72 2v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.42 19.42 0 0 1-3.33-2.67m-2.67-3.34a19.79 19.79 0 0 1-3.07-8.63A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91" />
      <line x1="1" y1="1" x2="23" y2="23" />
    </svg>
  );
}
