"use client";

/**
 * Meeting Detection Hook
 *
 * Automatically detects meeting requests in messages and provides
 * actions to create calendar events.
 *
 * Usage:
 * ```tsx
 * const { detectedMeeting, isDetecting, detectMeeting, dismiss } = useMeetingDetection({
 *   enabled: true,
 *   autoDetect: true,
 * });
 * ```
 */

import { useState, useCallback, useRef, useEffect } from "react";
import { mightContainMeeting } from "@/lib/agent/capabilities/meeting-detector";
import type { DetectedMeeting } from "@/lib/agent/capabilities/meeting-detector";
import type { ChannelType } from "@prisma/client";
import { HOOK_ERROR_CODES } from "./error-codes";

interface UseMeetingDetectionOptions {
  /** Enable/disable the hook */
  enabled?: boolean;
  /** Automatically detect when messages are added */
  autoDetect?: boolean;
  /** Minimum confidence threshold to show detection (0-1) */
  minConfidence?: number;
  /** User's timezone for date parsing */
  userTimezone?: string;
}

interface MeetingDetectionInput {
  messageId: string;
  messageContent: string;
  senderName: string;
  senderEmail?: string;
  platform: ChannelType;
  conversationId: string;
  conversationTitle?: string;
  conversationParticipants?: string[];
}

interface UseMeetingDetectionReturn {
  /** Currently detected meeting (null if none) */
  detectedMeeting: DetectedMeeting | null;
  /** Whether detection is in progress */
  isDetecting: boolean;
  /** Manually trigger detection for a message */
  detectMeeting: (
    input: MeetingDetectionInput,
  ) => Promise<DetectedMeeting | null>;
  /** Quick check if a message might contain a meeting */
  quickCheck: (content: string) => boolean;
  /** Dismiss the current detection */
  dismiss: () => void;
  /** Clear all detected meetings */
  clear: () => void;
  /** History of dismissed meeting IDs */
  dismissedIds: Set<string>;
}

export function useMeetingDetection(
  options: UseMeetingDetectionOptions = {},
): UseMeetingDetectionReturn {
  const {
    enabled = true,
    minConfidence = 0.6,
    userTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone,
  } = options;

  const [detectedMeeting, setDetectedMeeting] =
    useState<DetectedMeeting | null>(null);
  const [isDetecting, setIsDetecting] = useState(false);
  const dismissedIdsRef = useRef<Set<string>>(new Set());
  const abortControllerRef = useRef<AbortController | null>(null);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  const quickCheck = useCallback(
    (content: string): boolean => {
      if (!enabled) return false;
      return mightContainMeeting(content);
    },
    [enabled],
  );

  const detectMeeting = useCallback(
    async (input: MeetingDetectionInput): Promise<DetectedMeeting | null> => {
      if (!enabled) return null;

      // Check if already dismissed
      if (dismissedIdsRef.current.has(input.messageId)) {
        return null;
      }

      // Quick pre-check to avoid unnecessary API calls
      if (!mightContainMeeting(input.messageContent)) {
        return null;
      }

      // Cancel any in-flight request
      abortControllerRef.current?.abort();
      abortControllerRef.current = new AbortController();

      setIsDetecting(true);

      try {
        const response = await fetch("/api/ai/detect-meeting", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...input,
            userTimezone,
          }),
          signal: abortControllerRef.current.signal,
        });

        if (!response.ok) {
          throw new Error(HOOK_ERROR_CODES.MEETING.DETECTION_FAILED);
        }

        const data = await response.json();

        // Check if it's a meeting with sufficient confidence
        if (data.isMeetingRequest && data.confidence >= minConfidence) {
          const meeting: DetectedMeeting = {
            isMeetingRequest: true,
            confidence: data.confidence,
            title: data.meeting?.title,
            proposedDateTime: data.meeting?.proposedDateTime
              ? {
                  type: data.meeting.proposedDateTime.type,
                  value: data.meeting.proposedDateTime.value,
                  parsed: data.meeting.proposedDateTime.isoDate
                    ? new Date(data.meeting.proposedDateTime.isoDate)
                    : undefined,
                  timezone: userTimezone,
                }
              : undefined,
            duration: data.meeting?.duration,
            location: data.meeting?.location,
            isVirtual: data.meeting?.isVirtual,
            meetingLink: data.meeting?.meetingLink,
            attendees: data.meeting?.attendees || [],
            platform: data.context?.platform || input.platform,
            messageId: data.context?.messageId || input.messageId,
            conversationId:
              data.context?.conversationId || input.conversationId,
            originalMessage: input.messageContent,
            senderName: data.context?.senderName || input.senderName,
            senderEmail: input.senderEmail,
          };

          setDetectedMeeting(meeting);
          return meeting;
        }

        return null;
      } catch (error) {
        // Ignore abort errors
        if (error instanceof Error && error.name === "AbortError") {
          return null;
        }
        console.error("[useMeetingDetection] Detection error:", error);
        return null;
      } finally {
        setIsDetecting(false);
      }
    },
    [enabled, minConfidence, userTimezone],
  );

  const dismiss = useCallback(() => {
    if (detectedMeeting) {
      dismissedIdsRef.current.add(detectedMeeting.messageId);
    }
    setDetectedMeeting(null);
  }, [detectedMeeting]);

  const clear = useCallback(() => {
    setDetectedMeeting(null);
    dismissedIdsRef.current.clear();
  }, []);

  return {
    detectedMeeting,
    isDetecting,
    detectMeeting,
    quickCheck,
    dismiss,
    clear,
    dismissedIds: dismissedIdsRef.current,
  };
}

/**
 * Hook for batch meeting detection across multiple messages
 */
interface UseBatchMeetingDetectionOptions extends UseMeetingDetectionOptions {
  /** Maximum concurrent detection requests */
  concurrency?: number;
}

export function useBatchMeetingDetection(
  messages: Array<MeetingDetectionInput>,
  options: UseBatchMeetingDetectionOptions = {},
) {
  const { concurrency = 3, ...baseOptions } = options;
  const [detectedMeetings, setDetectedMeetings] = useState<
    Map<string, DetectedMeeting>
  >(new Map());
  const [isDetecting, setIsDetecting] = useState(false);
  const { detectMeeting, quickCheck } = useMeetingDetection(baseOptions);

  const detectAll = useCallback(async () => {
    if (!baseOptions.enabled) return;

    // Filter to messages that might contain meetings
    const candidates = messages.filter((m) => quickCheck(m.messageContent));

    if (candidates.length === 0) return;

    setIsDetecting(true);
    const results = new Map<string, DetectedMeeting>();

    // Process in batches
    for (let i = 0; i < candidates.length; i += concurrency) {
      const batch = candidates.slice(i, i + concurrency);
      const batchResults = await Promise.all(
        batch.map(async (msg) => {
          const result = await detectMeeting(msg);
          return { messageId: msg.messageId, result };
        }),
      );

      for (const { messageId, result } of batchResults) {
        if (result) {
          results.set(messageId, result);
        }
      }
    }

    setDetectedMeetings(results);
    setIsDetecting(false);
  }, [messages, baseOptions.enabled, concurrency, detectMeeting, quickCheck]);

  return {
    detectedMeetings,
    isDetecting,
    detectAll,
    getMeetingForMessage: (messageId: string) =>
      detectedMeetings.get(messageId),
  };
}
