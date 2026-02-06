/**
 * Matrix reactions hook
 *
 * Handles:
 * - Sending reactions (tapbacks) to messages
 * - Removing reactions
 * - Tracking reactions per message
 * - Listening for reaction events from other users
 *
 * iMessage tapbacks are bridged as Matrix reactions by mautrix-imessage
 */

import { useCallback, useEffect, useRef, useState } from "react";
import type { MatrixClient } from "../types";

export interface Reaction {
  eventId: string; // The reaction event ID (needed for removal)
  sender: string; // User ID who sent the reaction
  senderDisplayName?: string;
  emoji: string; // The emoji/reaction key
  timestamp: number;
}

export interface AggregatedReaction {
  emoji: string;
  count: number;
  users: Array<{ userId: string; displayName?: string }>;
  includesMe: boolean;
  myReactionEventId?: string; // For toggling off
}

export interface UseReactionsOptions {
  client: MatrixClient | null;
}

export interface UseReactionsReturn {
  sendReaction: (
    roomId: string,
    targetEventId: string,
    emoji: string,
  ) => Promise<void>;
  removeReaction: (roomId: string, reactionEventId: string) => Promise<void>;
  getReactions: (roomId: string, targetEventId: string) => Reaction[];
  getAggregatedReactions: (
    roomId: string,
    targetEventId: string,
  ) => AggregatedReaction[];
  reactionsMap: Map<string, Map<string, Reaction[]>>; // roomId -> eventId -> reactions
}

// iMessage tapback emojis that mautrix-imessage uses
export const IMESSAGE_TAPBACKS = ["❤️", "👍", "👎", "😂", "‼️", "❓"] as const;

export function useReactions({
  client,
}: UseReactionsOptions): UseReactionsReturn {
  // Map<roomId, Map<targetEventId, Reaction[]>>
  const [reactionsMap, setReactionsMap] = useState<
    Map<string, Map<string, Reaction[]>>
  >(new Map());
  const initializingRoomsRef = useRef<Set<string>>(new Set());

  /**
   * Send a reaction to a message
   */
  const sendReaction = useCallback(
    async (
      roomId: string,
      targetEventId: string,
      emoji: string,
    ): Promise<void> => {
      if (!client) throw new Error("Matrix client not connected");

      try {
        await client.sendEvent(roomId, "m.reaction", {
          "m.relates_to": {
            rel_type: "m.annotation",
            event_id: targetEventId,
            key: emoji,
          },
        });
      } catch (err) {
        console.error("[Matrix Reactions] Failed to send reaction:", err);
        throw err;
      }
    },
    [client],
  );

  /**
   * Remove a reaction (redact the reaction event)
   */
  const removeReaction = useCallback(
    async (roomId: string, reactionEventId: string): Promise<void> => {
      if (!client) throw new Error("Matrix client not connected");

      try {
        await client.redactEvent(roomId, reactionEventId);
      } catch (err) {
        console.error("[Matrix Reactions] Failed to remove reaction:", err);
        throw err;
      }
    },
    [client],
  );

  /**
   * Get raw reactions for a specific message
   */
  const getReactions = useCallback(
    (roomId: string, targetEventId: string): Reaction[] => {
      const roomReactions = reactionsMap.get(roomId);
      if (!roomReactions) return [];
      return roomReactions.get(targetEventId) || [];
    },
    [reactionsMap],
  );

  /**
   * Get aggregated reactions for a specific message (grouped by emoji with counts)
   */
  const getAggregatedReactions = useCallback(
    (roomId: string, targetEventId: string): AggregatedReaction[] => {
      const reactions = getReactions(roomId, targetEventId);
      if (reactions.length === 0) return [];

      const userId = client?.getUserId();
      const grouped = new Map<string, Reaction[]>();

      for (const reaction of reactions) {
        const existing = grouped.get(reaction.emoji) || [];
        existing.push(reaction);
        grouped.set(reaction.emoji, existing);
      }

      return Array.from(grouped.entries())
        .map(([emoji, reactionList]) => {
          const myReaction = reactionList.find((r) => r.sender === userId);
          return {
            emoji,
            count: reactionList.length,
            users: reactionList.map((r) => ({
              userId: r.sender,
              displayName: r.senderDisplayName,
            })),
            includesMe: !!myReaction,
            myReactionEventId: myReaction?.eventId,
          };
        })
        .sort((a, b) => b.count - a.count); // Sort by count descending
    },
    [getReactions, client],
  );

  /**
   * Add a reaction to the local state
   */
  const addReactionToState = useCallback(
    (roomId: string, targetEventId: string, reaction: Reaction) => {
      setReactionsMap((prev) => {
        const next = new Map(prev);
        let roomReactions = next.get(roomId);
        if (!roomReactions) {
          roomReactions = new Map();
          next.set(roomId, roomReactions);
        }

        const existingReactions = roomReactions.get(targetEventId) || [];
        // Check if reaction already exists (by eventId)
        if (!existingReactions.some((r) => r.eventId === reaction.eventId)) {
          roomReactions.set(targetEventId, [...existingReactions, reaction]);
        }

        return next;
      });
    },
    [],
  );

  /**
   * Remove a reaction from the local state
   */
  const removeReactionFromState = useCallback(
    (roomId: string, reactionEventId: string) => {
      setReactionsMap((prev) => {
        const next = new Map(prev);
        const roomReactions = next.get(roomId);
        if (!roomReactions) return prev;

        // Find and remove the reaction from any target event
        let modified = false;
        for (const [targetEventId, reactions] of roomReactions.entries()) {
          const filtered = reactions.filter(
            (r) => r.eventId !== reactionEventId,
          );
          if (filtered.length !== reactions.length) {
            roomReactions.set(targetEventId, filtered);
            modified = true;
          }
        }

        return modified ? next : prev;
      });
    },
    [],
  );

  /**
   * Load existing reactions for a room from the timeline
   */
  const loadRoomReactions = useCallback(
    async (roomId: string) => {
      if (!client || initializingRoomsRef.current.has(roomId)) return;

      initializingRoomsRef.current.add(roomId);

      try {
        const room = client.getRoom(roomId);
        if (!room) return;

        const timeline = room.getLiveTimeline();
        const events = timeline?.getEvents?.() || [];

        // Find all reaction events
        for (const event of events) {
          if (event.getType() === "m.reaction") {
            const content = event.getContent();
            const relatesTo = content?.["m.relates_to"];

            if (
              relatesTo?.rel_type === "m.annotation" &&
              relatesTo?.event_id &&
              relatesTo?.key
            ) {
              const sender = event.getSender();
              const senderMember = room.getMember(sender);

              addReactionToState(roomId, relatesTo.event_id, {
                eventId: event.getId() || "",
                sender: sender || "",
                senderDisplayName: senderMember?.name,
                emoji: relatesTo.key,
                timestamp: event.getTs() || Date.now(),
              });
            }
          }
        }
      } catch (err) {
        console.error("[Matrix Reactions] Failed to load room reactions:", err);
      }
    },
    [client, addReactionToState],
  );

  /**
   * Setup event listeners for reaction events
   */
  useEffect(() => {
    if (!client) return;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const handleTimelineEvent = (event: any, room: any) => {
      const eventType = event?.getType?.();
      const roomId = room?.roomId;

      if (!roomId) return;

      // Handle new reactions
      if (eventType === "m.reaction") {
        const content = event.getContent();
        const relatesTo = content?.["m.relates_to"];

        if (
          relatesTo?.rel_type === "m.annotation" &&
          relatesTo?.event_id &&
          relatesTo?.key
        ) {
          const sender = event.getSender();
          const senderMember = room.getMember?.(sender);

          addReactionToState(roomId, relatesTo.event_id, {
            eventId: event.getId() || "",
            sender: sender || "",
            senderDisplayName: senderMember?.name,
            emoji: relatesTo.key,
            timestamp: event.getTs() || Date.now(),
          });
        }
      }

      // Handle redactions (reaction removal)
      if (eventType === "m.room.redaction") {
        const redactedEventId =
          event.event?.redacts || event.getAssociatedId?.();
        if (redactedEventId) {
          removeReactionFromState(roomId, redactedEventId);
        }
      }
    };

    // Load existing reactions for current rooms
    const rooms = client.getRooms();
    for (const room of rooms) {
      loadRoomReactions(room.roomId);
    }

    // Listen to timeline events
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const sdk = (client as any).constructor; // Get SDK from client
    if (sdk?.RoomEvent?.Timeline) {
      client.on(sdk.RoomEvent.Timeline, handleTimelineEvent);
    } else {
      // Fallback to string event name
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (client as any).on("Room.timeline", handleTimelineEvent);
    }

    return () => {
      if (sdk?.RoomEvent?.Timeline) {
        client.off(sdk.RoomEvent.Timeline, handleTimelineEvent);
      } else {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (client as any).off("Room.timeline", handleTimelineEvent);
      }
    };
  }, [client, addReactionToState, removeReactionFromState, loadRoomReactions]);

  return {
    sendReaction,
    removeReaction,
    getReactions,
    getAggregatedReactions,
    reactionsMap,
  };
}
