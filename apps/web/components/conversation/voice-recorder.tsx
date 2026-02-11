"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { useTranslation } from "@/lib/i18n";
import {
  CuteMicIcon,
  CuteXIcon,
  CuteSendIcon,
  CuteLoaderIcon,
} from "@/components/icons/cute-icons";

interface VoiceRecorderProps {
  onSend: (audioBlob: Blob, duration: number) => Promise<void>;
  onRecordingChange?: (isRecording: boolean) => void;
  disabled?: boolean;
  className?: string;
}

type RecordingState = "idle" | "recording" | "sending";

export function VoiceRecorder({
  onSend,
  onRecordingChange,
  disabled,
  className,
}: VoiceRecorderProps) {
  const { t } = useTranslation();
  const [state, setState] = useState<RecordingState>("idle");
  const [duration, setDuration] = useState(0);

  // Notify parent when recording state changes
  useEffect(() => {
    onRecordingChange?.(state === "recording");
  }, [state, onRecordingChange]);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // Format duration as MM:SS
  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  // Cleanup function
  const cleanup = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    mediaRecorderRef.current = null;
    audioChunksRef.current = [];
  }, []);

  // Start recording
  const startRecording = useCallback(async () => {
    try {
      // Request microphone permission
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          sampleRate: 44100,
        },
      });
      streamRef.current = stream;

      // Determine best supported format
      const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? "audio/webm;codecs=opus"
        : MediaRecorder.isTypeSupported("audio/mp4")
          ? "audio/mp4"
          : "audio/webm";

      const mediaRecorder = new MediaRecorder(stream, { mimeType });
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.start(100); // Collect data every 100ms
      setState("recording");
      setDuration(0);

      // Start duration timer
      timerRef.current = setInterval(() => {
        setDuration((d) => d + 1);
      }, 1000);
    } catch (err) {
      console.error("[VoiceRecorder] Failed to start recording:", err);
      if (err instanceof DOMException && err.name === "NotAllowedError") {
        toast.error(t("conversation.voice.microphoneDenied"));
      } else {
        toast.error(t("conversation.voice.microphoneFailed"));
      }
      cleanup();
    }
  }, [cleanup]);

  // Stop and send recording
  const stopAndSend = useCallback(async () => {
    if (!mediaRecorderRef.current || state !== "recording") return;

    const currentDuration = duration;

    return new Promise<void>((resolve) => {
      const mediaRecorder = mediaRecorderRef.current!;

      mediaRecorder.onstop = async () => {
        setState("sending");

        try {
          // Create blob from chunks
          const mimeType = mediaRecorder.mimeType || "audio/webm";
          const audioBlob = new Blob(audioChunksRef.current, {
            type: mimeType,
          });

          // Send the audio
          await onSend(audioBlob, currentDuration);

          setState("idle");
          setDuration(0);
        } catch (err) {
          console.error("[VoiceRecorder] Failed to send:", err);
          toast.error(t("conversation.voice.failedToSend"));
          setState("idle");
        } finally {
          cleanup();
          resolve();
        }
      };

      mediaRecorder.stop();
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    });
  }, [state, duration, onSend, cleanup]);

  // Cancel recording
  const cancelRecording = useCallback(() => {
    if (mediaRecorderRef.current && state === "recording") {
      mediaRecorderRef.current.stop();
    }
    cleanup();
    setState("idle");
    setDuration(0);
  }, [state, cleanup]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      cleanup();
    };
  }, [cleanup]);

  // Idle state - show mic button
  if (state === "idle") {
    return (
      <Button
        variant="ghost"
        size="icon"
        className={cn(
          "h-10 w-10 rounded-full text-muted-foreground hover:text-foreground",
          className,
        )}
        onClick={startRecording}
        disabled={disabled}
        title={t("conversation.voice.recordTitle")}
      >
        <CuteMicIcon className="h-5 w-5" />
      </Button>
    );
  }

  // Recording state - show recording UI
  if (state === "recording") {
    return (
      <div className={cn("flex items-center gap-2", className)}>
        {/* Cancel button */}
        <Button
          variant="ghost"
          size="icon"
          className="h-10 w-10 rounded-full text-destructive hover:text-destructive hover:bg-destructive/10"
          onClick={cancelRecording}
          title={t("conversation.voice.cancelTitle")}
        >
          <CuteXIcon className="h-5 w-5" />
        </Button>

        {/* Recording indicator */}
        <div className="flex items-center gap-2 px-3 py-2 bg-red-50 dark:bg-red-900/20 rounded-full border border-red-200 dark:border-red-800">
          <div className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
          <span className="text-sm font-medium text-red-600 dark:text-red-400 min-w-[40px]">
            {formatDuration(duration)}
          </span>
        </div>

        {/* Send button */}
        <Button
          size="icon"
          className="h-11 w-11 rounded-full bg-gradient-to-r from-brand-500 to-cyan-500 hover:from-brand-600 hover:to-cyan-600 text-white border-0"
          onClick={stopAndSend}
          title={t("conversation.voice.sendTitle")}
        >
          <CuteSendIcon className="h-4 w-4" />
        </Button>
      </div>
    );
  }

  // Sending state
  return (
    <div className={cn("flex items-center gap-2", className)}>
      <div className="flex items-center gap-2 px-3 py-2 bg-slate-100 dark:bg-gray-800 rounded-full">
        <CuteLoaderIcon className="h-4 w-4 animate-spin text-brand-500" />
        <span className="text-sm text-muted-foreground">
          {t("conversation.voice.sending")}
        </span>
      </div>
    </div>
  );
}
