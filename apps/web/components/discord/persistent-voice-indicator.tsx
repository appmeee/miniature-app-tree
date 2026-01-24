'use client';

import { motion, AnimatePresence } from 'framer-motion';
import { useVoiceConnection } from '@/hooks/use-voice-connection';
import {
  useLocalParticipant,
  useRemoteParticipants,
} from '@/stores/voice-connection-store';
import { cn } from '@/lib/utils';
import {
  CuteMicIcon,
  CuteMicOffIcon,
  CuteHeadphonesIcon,
  CuteHeadphonesOffIcon,
  CuteCallEndIcon,
} from '@/components/icons';
import { Button } from '@/components/ui/button';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';

interface PersistentVoiceIndicatorProps {
  className?: string;
}

/**
 * Persistent voice connection indicator that appears at the bottom of the screen
 * when connected to a Discord voice channel.
 *
 * Shows even when navigating away from Discord, ensuring users always have
 * access to voice controls (mute, deafen, leave).
 */
export function PersistentVoiceIndicator({ className }: PersistentVoiceIndicatorProps) {
  const voiceServerUrl = process.env.NEXT_PUBLIC_VOICE_SERVER_URL || '';
  const voice = useVoiceConnection({ voiceServerUrl });
  const localParticipant = useLocalParticipant();
  const remoteParticipants = useRemoteParticipants();

  // Don't render if not connected
  if (!voice.isConnected && !voice.isConnecting) {
    return null;
  }

  const speakingCount = remoteParticipants.filter(p => p.isSpeaking).length;
  const isSelfSpeaking = localParticipant?.isSpeaking ?? false;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ y: 100, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 100, opacity: 0 }}
        transition={{ type: 'spring', damping: 25, stiffness: 300 }}
        className={cn(
          'fixed bottom-4 left-1/2 -translate-x-1/2 z-50',
          'flex items-center gap-3 px-4 py-2.5 rounded-full',
          'bg-background/95 backdrop-blur-lg border shadow-lg',
          'dark:bg-gray-900/95 dark:border-gray-700',
          className
        )}
      >
        {/* Connection status indicator */}
        <div className="flex items-center gap-2">
          <div
            className={cn(
              'w-2.5 h-2.5 rounded-full',
              voice.isConnecting
                ? 'bg-amber-500 animate-pulse'
                : 'bg-emerald-500'
            )}
          />
          <div className="flex flex-col">
            <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
              {voice.isConnecting ? 'Connecting...' : 'Voice Connected'}
            </span>
            {voice.roomName && (
              <span className="text-[10px] text-muted-foreground truncate max-w-[120px]">
                {voice.roomName}
              </span>
            )}
          </div>
        </div>

        {/* Participants indicator */}
        {voice.isConnected && (
          <div className="flex items-center gap-1.5 px-2 py-1 rounded-full bg-muted/50">
            {/* Self speaking indicator */}
            <div
              className={cn(
                'w-1.5 h-1.5 rounded-full transition-colors',
                isSelfSpeaking ? 'bg-emerald-500 animate-pulse' : 'bg-muted-foreground/40'
              )}
              title={isSelfSpeaking ? 'You are speaking' : 'You'}
            />
            {/* Others speaking indicator */}
            {remoteParticipants.length > 0 && (
              <div
                className={cn(
                  'w-1.5 h-1.5 rounded-full transition-colors',
                  speakingCount > 0 ? 'bg-blue-500 animate-pulse' : 'bg-muted-foreground/40'
                )}
                title={speakingCount > 0 ? `${speakingCount} speaking` : 'Others'}
              />
            )}
            <span className="text-xs tabular-nums text-muted-foreground">
              {remoteParticipants.length + 1} in call
            </span>
          </div>
        )}

        {/* Separator */}
        <div className="w-px h-6 bg-border" />

        {/* Controls */}
        {voice.isConnected && (
          <div className="flex items-center gap-1">
            {/* Mute button */}
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className={cn(
                    'h-8 w-8 rounded-full',
                    voice.localMuted && 'text-red-500 bg-red-500/10 hover:bg-red-500/20'
                  )}
                  onClick={voice.toggleMute}
                >
                  {voice.localMuted ? (
                    <CuteMicOffIcon className="h-4 w-4" />
                  ) : (
                    <CuteMicIcon className="h-4 w-4" />
                  )}
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                {voice.localMuted ? 'Unmute' : 'Mute'}
              </TooltipContent>
            </Tooltip>

            {/* Deafen button */}
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className={cn(
                    'h-8 w-8 rounded-full',
                    voice.localDeafened && 'text-red-500 bg-red-500/10 hover:bg-red-500/20'
                  )}
                  onClick={voice.toggleDeafen}
                >
                  {voice.localDeafened ? (
                    <CuteHeadphonesOffIcon className="h-4 w-4" />
                  ) : (
                    <CuteHeadphonesIcon className="h-4 w-4" />
                  )}
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                {voice.localDeafened ? 'Undeafen' : 'Deafen'}
              </TooltipContent>
            </Tooltip>

            {/* Leave button */}
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 rounded-full text-red-500 hover:bg-red-500/10"
                  onClick={voice.leave}
                >
                  <CuteCallEndIcon className="h-4 w-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Leave Call</TooltipContent>
            </Tooltip>
          </div>
        )}
      </motion.div>
    </AnimatePresence>
  );
}
