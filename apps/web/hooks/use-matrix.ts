"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import * as sdk from "matrix-js-sdk";
import { useSession } from "next-auth/react";

export interface MatrixMessage {
  id: string;
  roomId: string;
  sender: string;
  senderName: string;
  content: string;
  htmlContent?: string;
  timestamp: Date;
  isFromMe: boolean;
  type: string;
}

export interface MatrixRoom {
  roomId: string;
  name: string;
  topic?: string;
  isDirect: boolean;
  memberCount: number;
  unreadCount: number;
  lastMessageAt?: Date;
  avatarUrl?: string;
}

export interface UseMatrixOptions {
  homeserverUrl?: string;
  accessToken?: string;
  autoConnect?: boolean;
}

/**
 * Hook for Matrix client functionality
 */
export function useMatrix(options: UseMatrixOptions = {}) {
  const { data: session } = useSession();
  const [client, setClient] = useState<sdk.MatrixClient | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [syncState, setSyncState] = useState<string>("STOPPED");
  const [rooms, setRooms] = useState<MatrixRoom[]>([]);
  const [error, setError] = useState<Error | null>(null);
  const clientRef = useRef<sdk.MatrixClient | null>(null);

  // Ref-based room index map for O(1) lookups in event handlers
  // Using a ref ensures the map is always current when accessed in callbacks
  const roomIndexMapRef = useRef<Map<string, number>>(new Map());

  // Keep the room index map in sync with rooms state
  useEffect(() => {
    const map = new Map<string, number>();
    for (let i = 0; i < rooms.length; i++) {
      map.set(rooms[i].roomId, i);
    }
    roomIndexMapRef.current = map;
  }, [rooms]);

  useEffect(() => {
    if (!options.homeserverUrl || !options.accessToken) return;
    if (!session?.user?.id) return;

    const domain = new URL(options.homeserverUrl).hostname;
    const userId = `@${session.user.id}:${domain}`;

    // Create Matrix client
    const matrixClient = sdk.createClient({
      baseUrl: options.homeserverUrl,
      accessToken: options.accessToken,
      userId: userId,
      timelineSupport: true,
    });

    clientRef.current = matrixClient;

    // Set up event handlers
    matrixClient.on(sdk.ClientEvent.Sync, (state) => {
      setSyncState(state);
      setIsConnected(state === "PREPARED" || state === "SYNCING");

      if (state === "PREPARED") {
        // Update room list
        const matrixRooms = matrixClient
          .getRooms()
          .map((room) => convertRoom(room, matrixClient.getUserId()!));
        setRooms(matrixRooms);
      }
    });

    matrixClient.on(sdk.RoomEvent.Timeline, (event, room) => {
      if (!room) return;

      // Emit custom event for real-time updates
      if (typeof window !== "undefined") {
        window.dispatchEvent(
          new CustomEvent("matrix-message", {
            detail: { event, room },
          }),
        );
      }

      // Update rooms list using O(1) map lookup instead of O(n) findIndex
      setRooms((prev) => {
        // Use the ref-based map for O(1) index lookup
        const index = roomIndexMapRef.current.get(room.roomId);
        if (
          index !== undefined &&
          index < prev.length &&
          prev[index].roomId === room.roomId
        ) {
          // Fast path: index from map is valid
          const updated = [...prev];
          updated[index] = convertRoom(room, matrixClient.getUserId()!);
          return updated;
        }
        // Fallback: room not found in map (new room), return unchanged
        // New rooms are added via the Sync event handler
        return prev;
      });
    });

    matrixClient.on(sdk.RoomMemberEvent.Membership, (event, member) => {
      if (
        member.membership === "invite" &&
        member.userId === matrixClient.getUserId()
      ) {
        // Auto-accept invites
        matrixClient.joinRoom(member.roomId).catch(console.error);
      }
    });

    setClient(matrixClient);

    // Start client
    if (options.autoConnect !== false) {
      matrixClient
        .startClient({
          initialSyncLimit: 10,
          lazyLoadMembers: true,
          pendingEventOrdering: sdk.PendingEventOrdering.Detached,
        })
        .catch((err) => {
          console.error("Failed to start Matrix client:", err);
          setError(err);
        });
    }

    // Cleanup
    return () => {
      matrixClient.stopClient();
      matrixClient.removeAllListeners();
      clientRef.current = null;
    };
  }, [
    options.homeserverUrl,
    options.accessToken,
    session?.user?.id,
    options.autoConnect,
  ]);

  const sendMessage = useCallback(
    async (roomId: string, message: string, htmlMessage?: string) => {
      if (!client) throw new Error("Matrix client not initialized");

      const content = {
        msgtype: "m.text" as const,
        body: message,
        format: htmlMessage ? "org.matrix.custom.html" : undefined,
        formatted_body: htmlMessage,
      };

      // Use sendEvent for more control over the message type
      return client.sendEvent(roomId, "m.room.message" as any, content);
    },
    [client],
  );

  const createRoom = useCallback(
    async (options: sdk.ICreateRoomOpts) => {
      if (!client) throw new Error("Matrix client not initialized");
      return client.createRoom(options);
    },
    [client],
  );

  const joinRoom = useCallback(
    async (roomIdOrAlias: string) => {
      if (!client) throw new Error("Matrix client not initialized");
      return client.joinRoom(roomIdOrAlias);
    },
    [client],
  );

  const leaveRoom = useCallback(
    async (roomId: string) => {
      if (!client) throw new Error("Matrix client not initialized");
      return client.leave(roomId);
    },
    [client],
  );

  return {
    client,
    isConnected,
    syncState,
    rooms,
    error,
    sendMessage,
    createRoom,
    joinRoom,
    leaveRoom,
  };
}

/**
 * Hook for Matrix messages with real-time updates
 */
export function useMatrixMessages(roomId?: string) {
  const { client, isConnected } = useMatrix();
  const [messages, setMessages] = useState<MatrixMessage[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!client || !roomId || !isConnected) return;

    const loadMessages = () => {
      setIsLoading(true);
      try {
        const room = client.getRoom(roomId);
        if (!room) return;

        const timeline = room.getLiveTimeline();
        const events = timeline
          .getEvents()
          .filter((e) => e.getType() === "m.room.message")
          .map((event) => convertMessage(event, room, client.getUserId()!))
          .reverse(); // Newest first

        setMessages(events);
      } finally {
        setIsLoading(false);
      }
    };

    loadMessages();

    // Listen for new messages
    const handleMatrixMessage = (e: Event) => {
      const customEvent = e as CustomEvent;
      if (customEvent.detail.room.roomId === roomId) {
        const newMessage = convertMessage(
          customEvent.detail.event,
          customEvent.detail.room,
          client.getUserId()!,
        );
        setMessages((prev) => [newMessage, ...prev]);
      }
    };

    window.addEventListener("matrix-message", handleMatrixMessage);

    return () => {
      window.removeEventListener("matrix-message", handleMatrixMessage);
    };
  }, [client, roomId, isConnected]);

  return { messages, isLoading };
}

/**
 * Hook for Matrix presence
 */
export function useMatrixPresence(userId: string) {
  const { client, isConnected } = useMatrix();
  const [presence, setPresence] = useState<{
    presence: string;
    lastActiveAgo?: number;
    statusMsg?: string;
  } | null>(null);

  useEffect(() => {
    if (!client || !userId || !isConnected) return;

    const updatePresence = () => {
      const user = client.getUser(userId);
      if (user) {
        setPresence({
          presence: user.presence || "offline",
          lastActiveAgo: user.lastActiveAgo,
          statusMsg: user.presenceStatusMsg,
        });
      }
    };

    // Initial load
    updatePresence();

    // Listen for updates
    const handlePresence = (
      event: sdk.MatrixEvent | undefined,
      user: sdk.User,
    ) => {
      if (user.userId === userId) {
        updatePresence();
      }
    };

    client.on(sdk.UserEvent.Presence, handlePresence);

    return () => {
      client.removeListener(sdk.UserEvent.Presence, handlePresence);
    };
  }, [client, userId, isConnected]);

  return presence;
}

// Helper functions

function convertRoom(room: sdk.Room, currentUserId: string): MatrixRoom {
  const isDirect = room.getJoinedMemberCount() === 2;
  const timeline = room.getLiveTimeline();
  const events = timeline.getEvents();
  const lastEvent = events.length > 0 ? events[events.length - 1] : undefined;
  const otherMembers = room
    .getJoinedMembers()
    .filter((m) => m.userId !== currentUserId);

  // Get room name
  let name = room.name;
  if (!name && isDirect && otherMembers.length > 0) {
    name = otherMembers[0].name || otherMembers[0].userId;
  }

  return {
    roomId: room.roomId,
    name: name || "Unnamed Room",
    topic: (
      room.currentState.getStateEvents("m.room.topic", "") as
        | sdk.MatrixEvent[]
        | null
    )?.[0]?.getContent()?.topic,
    isDirect,
    memberCount: room.getJoinedMemberCount(),
    unreadCount: room.getUnreadNotificationCount() || 0,
    lastMessageAt: lastEvent ? new Date(lastEvent.getTs()) : undefined,
    avatarUrl:
      room.getAvatarUrl(room.client.baseUrl, 50, 50, "scale", false) ||
      undefined,
  };
}

function convertMessage(
  event: sdk.MatrixEvent,
  room: sdk.Room,
  currentUserId: string,
): MatrixMessage {
  const content = event.getContent();
  const sender = event.getSender()!;
  const member = room.getMember(sender);

  return {
    id: event.getId()!,
    roomId: room.roomId,
    sender,
    senderName: member?.name || sender,
    content: content.body || "",
    htmlContent: content.formatted_body,
    timestamp: new Date(event.getTs()),
    isFromMe: sender === currentUserId,
    type: content.msgtype || "m.text",
  };
}
