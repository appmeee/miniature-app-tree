"use client";

import { motion, AnimatePresence } from "framer-motion";
import { useVoiceConnection } from "@/hooks/use-voice-connection";
import { useRemoteParticipants } from "@/stores/voice-connection-store";
import { cn } from "@/lib/utils";
import {
  CuteMicIcon,
  CuteMicOffIcon,
  CuteHeadphonesIcon,
  CuteHeadphonesOffIcon,
  CuteCallEndIcon,
} from "@/components/icons";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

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
export function PersistentVoiceIndicator({
  className,
}: PersistentVoiceIndicatorProps) {
  const voiceServerUrl = process.env.NEXT_PUBLIC_VOICE_SERVER_URL || "";
  const voice = useVoiceConnection({ voiceServerUrl });
  const remoteParticipants = useRemoteParticipants();

  // Don't render if not connected
  if (!voice.isConnected && !voice.isConnecting) {
    return null;
  }

  return (
    <AnimatePresence>
      <motion.div
        initial={{ y: 100, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 100, opacity: 0 }}
        transition={{ type: "spring", damping: 25, stiffness: 300 }}
        className={cn(
          "fixed bottom-2 left-1/2 -translate-x-1/2 z-50",
          "flex items-center gap-1.5 px-2 py-1 rounded-full",
          "bg-white/40 dark:bg-black/30 backdrop-blur-md",
          "border border-white/20 dark:border-white/10 shadow-sm",
          className,
        )}
      >
        {/* Connection status indicator */}
        <div className="flex items-center gap-1">
          <div
            className={cn(
              "w-1.5 h-1.5 rounded-full",
              voice.isConnecting
                ? "bg-amber-500 animate-pulse"
                : "bg-emerald-500",
            )}
          />
          <span className="text-[9px] font-medium text-foreground/70">
            {voice.isConnecting ? "..." : "Voice"}
          </span>
        </div>

        {/* Only show count if there are other real users (exclude bots) */}
        {voice.isConnected &&
          remoteParticipants.filter((p) => !p.name?.includes("discord-voice"))
            .length > 0 && (
            <span className="text-[9px] tabular-nums text-foreground/50">
              +
              {
                remoteParticipants.filter(
                  (p) => !p.name?.includes("discord-voice"),
                ).length
              }
            </span>
          )}

        {/* Separator */}
        <div className="w-px h-3 bg-foreground/10" />

        {/* Controls */}
        {voice.isConnected && (
          <div className="flex items-center">
            {/* Mute button */}
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className={cn(
                    "h-5 w-5 rounded-full",
                    voice.localMuted
                      ? "text-red-500/80"
                      : "text-foreground/50 hover:text-foreground/70",
                  )}
                  onClick={voice.toggleMute}
                >
                  {voice.localMuted ? (
                    <CuteMicOffIcon className="h-3 w-3" />
                  ) : (
                    <CuteMicIcon className="h-3 w-3" />
                  )}
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                {voice.localMuted ? "Unmute" : "Mute"}
              </TooltipContent>
            </Tooltip>

            {/* Deafen button */}
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className={cn(
                    "h-5 w-5 rounded-full",
                    voice.localDeafened
                      ? "text-red-500/80"
                      : "text-foreground/50 hover:text-foreground/70",
                  )}
                  onClick={voice.toggleDeafen}
                >
                  {voice.localDeafened ? (
                    <CuteHeadphonesOffIcon className="h-3 w-3" />
                  ) : (
                    <CuteHeadphonesIcon className="h-3 w-3" />
                  )}
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                {voice.localDeafened ? "Undeafen" : "Deafen"}
              </TooltipContent>
            </Tooltip>

            {/* Leave button */}
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-5 w-5 rounded-full text-red-500/70 hover:text-red-500"
                  onClick={voice.leave}
                >
                  <CuteCallEndIcon className="h-3 w-3" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Leave</TooltipContent>
            </Tooltip>
          </div>
        )}
      </motion.div>
    </AnimatePresence>
  );
}
