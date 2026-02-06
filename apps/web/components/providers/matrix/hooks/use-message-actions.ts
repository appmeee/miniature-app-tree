/**
 * Matrix message actions hook
 *
 * Handles:
 * - Editing messages (m.replace relation)
 * - Unsending/redacting messages
 *
 * These actions are bridged to iMessage by mautrix-imessage
 */

import { useCallback } from "react";
import type { MatrixClient } from "../types";

export interface UseMessageActionsOptions {
  client: MatrixClient | null;
}

export interface UseMessageActionsReturn {
  editMessage: (
    roomId: string,
    eventId: string,
    newContent: string,
  ) => Promise<void>;
  redactMessage: (
    roomId: string,
    eventId: string,
    reason?: string,
  ) => Promise<void>;
  canEditMessage: (eventId: string, senderId: string) => boolean;
  canRedactMessage: (eventId: string, senderId: string) => boolean;
}

export function useMessageActions({
  client,
}: UseMessageActionsOptions): UseMessageActionsReturn {
  /**
   * Edit an existing message
   *
   * Sends a new m.room.message event with:
   * - m.new_content: The new message content
   * - m.relates_to: { rel_type: "m.replace", event_id: originalEventId }
   */
  const editMessage = useCallback(
    async (
      roomId: string,
      eventId: string,
      newContent: string,
    ): Promise<void> => {
      if (!client) throw new Error("Matrix client not connected");

      try {
        // For encrypted rooms, we need to send an encrypted event
        const room = client.getRoom(roomId);
        const isEncrypted = room?.hasEncryptionStateEvent?.();

        const content = {
          msgtype: "m.text",
          body: `* ${newContent}`, // Matrix spec: edited body prefixed with *
          "m.new_content": {
            msgtype: "m.text",
            body: newContent,
          },
          "m.relates_to": {
            rel_type: "m.replace",
            event_id: eventId,
          },
        };

        if (isEncrypted) {
          // For encrypted rooms, sendMessage handles encryption
          await client.sendMessage(roomId, content);
        } else {
          await client.sendEvent(roomId, "m.room.message", content);
        }
      } catch (err) {
        console.error("[Matrix Actions] Failed to edit message:", err);
        throw err;
      }
    },
    [client],
  );

  /**
   * Redact (unsend) a message
   *
   * This removes the message content from the room.
   * Bridged to iMessage as an "unsend" action by mautrix-imessage.
   */
  const redactMessage = useCallback(
    async (roomId: string, eventId: string, reason?: string): Promise<void> => {
      if (!client) throw new Error("Matrix client not connected");

      try {
        await client.redactEvent(roomId, eventId, reason);
      } catch (err) {
        console.error("[Matrix Actions] Failed to redact message:", err);
        throw err;
      }
    },
    [client],
  );

  /**
   * Check if the current user can edit a message
   *
   * Users can only edit their own messages
   */
  const canEditMessage = useCallback(
    (eventId: string, senderId: string): boolean => {
      if (!client) return false;
      const userId = client.getUserId();
      return userId === senderId;
    },
    [client],
  );

  /**
   * Check if the current user can redact a message
   *
   * Users can redact their own messages.
   * Room moderators can redact any message (not implemented here for simplicity)
   */
  const canRedactMessage = useCallback(
    (eventId: string, senderId: string): boolean => {
      if (!client) return false;
      const userId = client.getUserId();
      // For simplicity, only allow redacting own messages
      // Full implementation would check room power levels
      return userId === senderId;
    },
    [client],
  );

  return {
    editMessage,
    redactMessage,
    canEditMessage,
    canRedactMessage,
  };
}
