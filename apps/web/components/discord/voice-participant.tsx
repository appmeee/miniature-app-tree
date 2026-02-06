"use client";

import { cn } from "@/lib/utils";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
  TooltipProvider,
} from "@/components/ui/tooltip";
import type { VoiceParticipant as VoiceParticipantType } from "@/lib/integrations/discord/voice";
import { useIsSpeaking } from "@/stores/discord-voice-store";

interface VoiceParticipantProps {
  participant: VoiceParticipantType;
  compact?: boolean;
  className?: string;
}

/**
 * Displays a single voice channel participant with their status indicators.
 */
export function VoiceParticipant({
  participant,
  compact = false,
  className,
}: VoiceParticipantProps) {
  const isSpeaking = useIsSpeaking(participant.userId);
  const displayName = participant.nickname || participant.username;
  const initials = displayName.slice(0, 2).toUpperCase();

  const { selfMute, selfDeaf, streaming, video } = participant.voiceState;

  return (
    <TooltipProvider>
      <div
        className={cn(
          "flex items-center gap-2 rounded-md px-2 py-1.5 transition-colors",
          "hover:bg-muted/50",
          isSpeaking && "bg-emerald-500/10",
          className,
        )}
      >
        {/* Avatar with speaking indicator */}
        <div className="relative">
          <Avatar
            className={cn("h-6 w-6", isSpeaking && "ring-2 ring-emerald-500")}
          >
            <AvatarImage
              src={participant.avatar || undefined}
              alt={displayName}
            />
            <AvatarFallback className="text-[10px]">{initials}</AvatarFallback>
          </Avatar>

          {/* Streaming indicator */}
          {streaming && (
            <div className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-purple-500 ring-1 ring-background" />
          )}
        </div>

        {/* Name and status icons */}
        {!compact && (
          <div className="flex flex-1 items-center justify-between gap-1 overflow-hidden">
            <span
              className={cn(
                "truncate text-xs",
                selfDeaf && "text-muted-foreground line-through",
                selfMute && !selfDeaf && "text-muted-foreground",
              )}
            >
              {displayName}
            </span>

            {/* Status icons */}
            <div className="flex shrink-0 items-center gap-0.5">
              {video && (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <VideoIcon className="h-3 w-3 text-muted-foreground" />
                  </TooltipTrigger>
                  <TooltipContent side="top" className="text-xs">
                    Camera On
                  </TooltipContent>
                </Tooltip>
              )}

              {streaming && (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <StreamIcon className="h-3 w-3 text-purple-500" />
                  </TooltipTrigger>
                  <TooltipContent side="top" className="text-xs">
                    Streaming
                  </TooltipContent>
                </Tooltip>
              )}

              {selfDeaf && (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <DeafIcon className="h-3 w-3 text-red-500" />
                  </TooltipTrigger>
                  <TooltipContent side="top" className="text-xs">
                    Deafened
                  </TooltipContent>
                </Tooltip>
              )}

              {selfMute && !selfDeaf && (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <MuteIcon className="h-3 w-3 text-red-500" />
                  </TooltipTrigger>
                  <TooltipContent side="top" className="text-xs">
                    Muted
                  </TooltipContent>
                </Tooltip>
              )}
            </div>
          </div>
        )}
      </div>
    </TooltipProvider>
  );
}

// Icon components (simple inline SVGs to avoid dependencies)
function MuteIcon({ className }: { className?: string }) {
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
      <line x1="1" y1="1" x2="23" y2="23" />
      <path d="M9 9v3a3 3 0 0 0 5.12 2.12M15 9.34V4a3 3 0 0 0-5.94-.6" />
      <path d="M17 16.95A7 7 0 0 1 5 12v-2m14 0v2a7 7 0 0 1-.11 1.23" />
      <line x1="12" y1="19" x2="12" y2="23" />
      <line x1="8" y1="23" x2="16" y2="23" />
    </svg>
  );
}

function DeafIcon({ className }: { className?: string }) {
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
      <line x1="1" y1="1" x2="23" y2="23" />
      <path d="M18 13a3 3 0 0 0-3 3v3a1 1 0 0 1-1 1h-2a1 1 0 0 1-1-1v-3a7 7 0 0 1 7.84-6.94" />
      <path d="M6 13v3a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1v-3a9 9 0 0 1 9-9 8.94 8.94 0 0 1 4.22 1.06" />
    </svg>
  );
}

function VideoIcon({ className }: { className?: string }) {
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
      <path d="M23 7l-7 5 7 5V7z" />
      <rect x="1" y="5" width="15" height="14" rx="2" ry="2" />
    </svg>
  );
}

function StreamIcon({ className }: { className?: string }) {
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
      <rect x="2" y="3" width="20" height="14" rx="2" ry="2" />
      <line x1="8" y1="21" x2="16" y2="21" />
      <line x1="12" y1="17" x2="12" y2="21" />
    </svg>
  );
}
