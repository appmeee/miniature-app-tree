/**
 * Matrix typing indicator hook
 *
 * Handles:
 * - Sending typing notifications when user is typing
 * - Receiving typing notifications from other users
 * - Auto-timeout for typing status (Matrix standard: 4s)
 */

import { useCallback, useEffect, useRef, useState } from "react";
import type { MatrixClient } from "../types";

export interface TypingUser {
  userId: string;
  displayName?: string;
}

export interface UseTypingOptions {
  client: MatrixClient | null;
}

export interface UseTypingReturn {
  sendTyping: (
    roomId: string,
    isTyping: boolean,
    timeout?: number,
  ) => Promise<void>;
  getTypingUsers: (roomId: string) => TypingUser[];
  typingUsersMap: Map<string, TypingUser[]>;
}

const DEFAULT_TYPING_TIMEOUT = 4000; // 4 seconds (Matrix standard)
const TYPING_DEBOUNCE = 1000; // 1 second debounce between typing updates

export function useTyping({ client }: UseTypingOptions): UseTypingReturn {
  const [typingUsersMap, setTypingUsersMap] = useState<
    Map<string, TypingUser[]>
  >(new Map());
  const lastTypingSentRef = useRef<Map<string, number>>(new Map());
  const typingTimeoutRef = useRef<Map<string, NodeJS.Timeout>>(new Map());

  /**
   * Send typing notification to a room
   */
  const sendTyping = useCallback(
    async (
      roomId: string,
      isTyping: boolean,
      timeout: number = DEFAULT_TYPING_TIMEOUT,
    ): Promise<void> => {
      if (!client) return;

      const now = Date.now();
      const lastSent = lastTypingSentRef.current.get(roomId) || 0;

      // Debounce: don't send typing=true too frequently
      if (isTyping && now - lastSent < TYPING_DEBOUNCE) {
        return;
      }

      // Debug: log room membership info
      const myUserId = client.getUserId?.();
      const room = client.getRoom?.(roomId);
      const membership = room?.getMember?.(myUserId || "")?.membership;
      console.log("[Matrix Typing] Attempting to send typing:", {
        roomId,
        isTyping,
        myUserId,
        roomName: room?.name,
        membership,
        roomMembers: room
          ?.getJoinedMembers?.()
          ?.map((m: { userId: string }) => m.userId)
          ?.slice(0, 5),
      });

      try {
        await client.sendTyping(roomId, isTyping, isTyping ? timeout : 0);
        lastTypingSentRef.current.set(roomId, now);

        // Also send typing to iMessage via Electron bridge when available
        const electronAPI = (window as unknown as Record<string, unknown>)
          .electronAPI as
          | {
              mautrixImessage?: {
                startTyping?: (target: Record<string, unknown>) => Promise<void>;
                stopTyping?: (target: Record<string, unknown>) => Promise<void>;
              };
            }
          | undefined;

        if (electronAPI?.mautrixImessage) {
          const target = { chatIdentifier: roomId };
          if (isTyping) {
            electronAPI.mautrixImessage.startTyping?.(target).catch(() => {});
          } else {
            electronAPI.mautrixImessage.stopTyping?.(target).catch(() => {});
          }
        }

        // Clear any existing timeout for this room
        const existingTimeout = typingTimeoutRef.current.get(roomId);
        if (existingTimeout) {
          clearTimeout(existingTimeout);
          typingTimeoutRef.current.delete(roomId);
        }

        // If starting to type, set a timeout to auto-stop
        if (isTyping) {
          const autoStopTimeout = setTimeout(() => {
            // Auto-stop typing after timeout
            client.sendTyping(roomId, false, 0).catch(() => {
              // Ignore errors on auto-stop
            });
            typingTimeoutRef.current.delete(roomId);
          }, timeout);
          typingTimeoutRef.current.set(roomId, autoStopTimeout);
        }
      } catch (err) {
        console.error(
          "[Matrix Typing] Failed to send typing notification:",
          err,
        );
      }
    },
    [client],
  );

  /**
   * Get users currently typing in a room
   */
  const getTypingUsers = useCallback(
    (roomId: string): TypingUser[] => {
      return typingUsersMap.get(roomId) || [];
    },
    [typingUsersMap],
  );

  /**
   * Setup typing event listener
   */
  useEffect(() => {
    if (!client) return;

    const handleTyping = (event: unknown, member: unknown) => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const typingEvent = event as any;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const room = typingEvent?.room || (member as any)?.room;

      if (!room?.roomId) return;

      const roomId = room.roomId;
      const typingMembers =
        room.currentState?.getMembers?.()?.filter(
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          (m: any) => m.typing && m.userId !== client.getUserId(),
        ) || [];

      const typingUsers: TypingUser[] = typingMembers.map(
        (m: { userId: string; name?: string }) => ({
          userId: m.userId,
          displayName: m.name,
        }),
      );

      setTypingUsersMap((prev) => {
        const next = new Map(prev);
        if (typingUsers.length > 0) {
          next.set(roomId, typingUsers);
        } else {
          next.delete(roomId);
        }
        return next;
      });
    };

    // Listen to RoomMemberEvent.Typing
    // In matrix-js-sdk, typing events come through Room.timeline or specific typing events
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (client as any).on("RoomMember.typing", handleTyping);

    // Also listen to room typing state changes
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (client as any).on("Room.timeline", (event: any, room: any) => {
      if (event?.getType?.() === "m.typing") {
        handleTyping(event, { room });
      }
    });

    return () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (client as any).off("RoomMember.typing", handleTyping);

      // Clear all typing timeouts
      typingTimeoutRef.current.forEach((timeout) => clearTimeout(timeout));
      typingTimeoutRef.current.clear();
    };
  }, [client]);

  return {
    sendTyping,
    getTypingUsers,
    typingUsersMap,
  };
}
