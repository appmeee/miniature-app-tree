/**
 * Hook for MSC3827 Disappearing Messages (room retention policies)
 *
 * IMPORTANT: This only works for pure Matrix-to-Matrix conversations.
 * Bridged rooms (iMessage, WhatsApp, Discord, etc.) do NOT propagate
 * retention policies to the external platform. Messages would still
 * persist on the bridged service even if deleted from Matrix.
 */

import { useCallback, useState } from "react";
import type { MatrixClient } from "../types";
import { detectBridgeType } from "../utils/bridge-detection";

export interface UseDisappearingMessagesOptions {
  client: MatrixClient | null;
}

export interface UseDisappearingMessagesReturn {
  roomRetentionPolicies: Record<string, number | null>;
  getDisappearingTimer: (roomId: string) => number | null;
  setDisappearingTimer: (
    roomId: string,
    durationMs: number | null,
  ) => Promise<void>;
  isDisappearingSupported: (roomId: string) => boolean;
  getUnsupportedReason: (roomId: string) => string | null;
}

export function useDisappearingMessages({
  client,
}: UseDisappearingMessagesOptions): UseDisappearingMessagesReturn {
  const [roomRetentionPolicies, setRoomRetentionPolicies] = useState<
    Record<string, number | null>
  >({});

  // Check if a room is bridged by looking at its members
  const getRoomBridgeType = useCallback(
    (roomId: string): string | undefined => {
      if (!client) return undefined;
      const room = client.getRoom(roomId);
      if (!room) return undefined;

      const members = room
        .getJoinedMembers()
        .map((m: { userId: string; name?: string }) => ({
          userId: m.userId,
          displayName: m.name || undefined,
        }));

      return detectBridgeType(members);
    },
    [client],
  );

  // Check if disappearing messages are supported for this room
  const isDisappearingSupported = useCallback(
    (roomId: string): boolean => {
      const bridgeType = getRoomBridgeType(roomId);
      // Not supported for any bridged room
      return bridgeType === undefined;
    },
    [getRoomBridgeType],
  );

  // Get the reason why disappearing messages aren't supported
  const getUnsupportedReason = useCallback(
    (roomId: string): string | null => {
      const bridgeType = getRoomBridgeType(roomId);
      if (!bridgeType) return null;

      const platformNames: Record<string, string> = {
        DISCORD: "Discord",
        WHATSAPP: "WhatsApp",
        SLACK: "Slack",
        SIGNAL: "Signal",
        TELEGRAM: "Telegram",
        IMESSAGE: "iMessage",
        LINKEDIN: "LinkedIn",
        GOOGLEMESSAGES: "Google Messages",
        GOOGLEVOICE: "Google Voice",
      };

      const platformName = platformNames[bridgeType] || bridgeType;
      return `Disappearing messages only work for Matrix-to-Matrix conversations. Messages in this ${platformName} chat will still exist on ${platformName} even after they're deleted from Matrix.`;
    },
    [getRoomBridgeType],
  );

  const getDisappearingTimer = useCallback(
    (roomId: string): number | null => {
      // Check local cache first
      if (roomRetentionPolicies[roomId] !== undefined) {
        return roomRetentionPolicies[roomId];
      }

      if (!client) return null;

      try {
        const room = client.getRoom(roomId);
        if (!room) return null;

        const retentionEvent = room.currentState?.getStateEvents(
          "m.room.retention",
          "",
        );
        if (retentionEvent) {
          const content = retentionEvent.getContent();
          const maxLifetime = content?.max_lifetime;
          if (typeof maxLifetime === "number" && maxLifetime > 0) {
            return maxLifetime;
          }
        }
      } catch (err) {
        console.error("[Matrix] Failed to get disappearing timer:", err);
      }

      return null;
    },
    [client, roomRetentionPolicies],
  );

  const setDisappearingTimer = useCallback(
    async (roomId: string, durationMs: number | null): Promise<void> => {
      if (!client) {
        throw new Error("Not connected to Matrix");
      }

      // Block for bridged rooms - messages won't actually disappear on the other platform
      const bridgeType = getRoomBridgeType(roomId);
      if (bridgeType) {
        throw new Error(
          getUnsupportedReason(roomId) ||
            "Disappearing messages not supported for bridged rooms",
        );
      }

      try {
        const room = client.getRoom(roomId);
        if (!room) {
          throw new Error("Room not found");
        }

        console.log(
          `[Matrix] Setting disappearing timer for room ${roomId}:`,
          durationMs,
        );

        const retentionContent =
          durationMs !== null
            ? {
                max_lifetime: durationMs,
                min_lifetime: 0,
              }
            : {
                max_lifetime: 0,
              };

        await client.sendStateEvent(
          roomId,
          "m.room.retention",
          retentionContent,
          "",
        );

        setRoomRetentionPolicies((prev) => ({
          ...prev,
          [roomId]: durationMs,
        }));

        console.log(
          `[Matrix] Disappearing timer set successfully for room ${roomId}`,
        );
      } catch (err) {
        console.error("[Matrix] Failed to set disappearing timer:", err);
        throw err;
      }
    },
    [client, getRoomBridgeType, getUnsupportedReason],
  );

  return {
    roomRetentionPolicies,
    getDisappearingTimer,
    setDisappearingTimer,
    isDisappearingSupported,
    getUnsupportedReason,
  };
}
