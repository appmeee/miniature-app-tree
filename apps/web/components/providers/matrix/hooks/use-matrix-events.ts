/**
 * Matrix event handling hook
 *
 * Handles:
 * - Timeline events (messages, encrypted messages)
 * - Membership events (invites from bridges)
 * - Crypto events (verification, key backup, decryption)
 * - Auth error recovery
 */

import { useCallback, useRef } from "react";
import { detectBridgeType } from "../utils/bridge-detection";
import { syncMessageToPrisma } from "../utils/sync";
import { verifyAndSignDevice, isAuthError } from "../helpers/crypto-helpers";
import { getKeyRequestHelper } from "../helpers/key-request-helper";
import type { MatrixClient, Room } from "../types";

export interface MessageNotification {
  roomId: string;
  eventId: string;
  sender: string;
  senderDisplayName?: string;
  content: string;
  roomName?: string;
  bridgeType?: string;
  isEncrypted: boolean;
  isMention: boolean;
  isDirectMessage: boolean;
}

export interface ReactionNotification {
  roomId: string;
  targetEventId: string;
  reactionEventId: string;
  sender: string;
  emoji: string;
  isRemoval: boolean;
}

export interface MessageEditNotification {
  roomId: string;
  originalEventId: string;
  newContent: string;
  editEventId: string;
}

export interface MessageRedactionNotification {
  roomId: string;
  redactedEventId: string;
  reason?: string;
}

export interface EventCallbacks {
  onRoomsUpdated: (rooms: Room[]) => void;
  onNewMessage?: (notification: MessageNotification) => void;
  onReaction?: (notification: ReactionNotification) => void;
  onMessageEdit?: (notification: MessageEditNotification) => void;
  onMessageRedaction?: (notification: MessageRedactionNotification) => void;
  onError: (error: string) => void;
  onReconnect: () => Promise<void>;
}

export interface UseMatrixEventsReturn {
  setupEventHandlers: (
    client: MatrixClient,
    sdk: typeof import("matrix-js-sdk"),
    callbacks: EventCallbacks,
  ) => void;
}

export function useMatrixEvents(): UseMatrixEventsReturn {
  const processedEventIdsRef = useRef(new Set<string>());
  const decryptionFailuresRef = useRef(new Set<string>());
  const roomUpdateTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const isHandlingAuthErrorRef = useRef(false);

  /**
   * Schedule a debounced room update
   */
  const scheduleRoomUpdate = useCallback(
    (client: MatrixClient, callback: (rooms: Room[]) => void) => {
      if (roomUpdateTimeoutRef.current) return;
      roomUpdateTimeoutRef.current = setTimeout(() => {
        roomUpdateTimeoutRef.current = null;
        callback([...client.getRooms()]);
      }, 500);
    },
    [],
  );

  /**
   * Setup timeline event handlers
   */
  const setupTimelineHandlers = useCallback(
    (
      client: MatrixClient,
      sdk: typeof import("matrix-js-sdk"),
      callbacks: EventCallbacks,
    ) => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      client.on(
        sdk.RoomEvent.Timeline,
        async (event: any, room: any, toStartOfTimeline?: boolean) => {
          scheduleRoomUpdate(client, callbacks.onRoomsUpdated);

          const eventType = event.getType();
          const sender = event.getSender?.();
          const roomId = room?.roomId;

          // Handle reaction events
          if (eventType === "m.reaction" && callbacks.onReaction) {
            const content = event.getContent();
            const relatesTo = content?.["m.relates_to"];

            if (
              relatesTo?.rel_type === "m.annotation" &&
              relatesTo?.event_id &&
              relatesTo?.key
            ) {
              callbacks.onReaction({
                roomId,
                targetEventId: relatesTo.event_id,
                reactionEventId: event.getId() || "",
                sender: sender || "",
                emoji: relatesTo.key,
                isRemoval: false,
              });
            }
            return;
          }

          // Handle redaction events
          if (
            eventType === "m.room.redaction" &&
            callbacks.onMessageRedaction
          ) {
            const redactedEventId =
              event.event?.redacts || event.getAssociatedId?.();
            if (redactedEventId) {
              callbacks.onMessageRedaction({
                roomId,
                redactedEventId,
                reason: event.getContent()?.reason,
              });
            }
            return;
          }

          if (
            eventType !== "m.room.message" &&
            eventType !== "m.room.encrypted"
          )
            return;

          const eventId = event.getId();
          if (processedEventIdsRef.current.has(eventId)) return;
          processedEventIdsRef.current.add(eventId);

          // Cleanup old processed IDs
          if (processedEventIdsRef.current.size > 1000) {
            const iterator = processedEventIdsRef.current.values();
            for (let i = 0; i < 500; i++) iterator.next();
            processedEventIdsRef.current.clear();
          }

          const isHistorical =
            toStartOfTimeline === true || event.getAge() > 30000;
          if (event.isBeingDecrypted?.()) return;
          if (event.isDecryptionFailure?.()) {
            // Queue for key request and retry instead of silently dropping
            await getKeyRequestHelper().handleDecryptionFailure(event);
            return;
          }

          let content = event.getContent();
          const wasEncrypted = eventType === "m.room.encrypted";

          if (wasEncrypted) {
            const clearContent = event.getClearContent?.();
            if (clearContent?.body) {
              content = clearContent;
            } else if (
              !content?.body ||
              String(content.body).includes("m.megolm.v1")
            ) {
              return; // Still encrypted
            }
          }

          if (!content?.body) return;

          // Check if this is an edit (m.replace relation)
          const relatesTo = content["m.relates_to"];
          if (
            relatesTo?.rel_type === "m.replace" &&
            relatesTo?.event_id &&
            callbacks.onMessageEdit
          ) {
            const newContent = content["m.new_content"];
            callbacks.onMessageEdit({
              roomId,
              originalEventId: relatesTo.event_id,
              newContent: newContent?.body || content.body?.replace(/^\* /, ""), // Remove leading "* " prefix
              editEventId: eventId,
            });
            // Still process as a regular message for storage, but mark it
          }

          // Trigger notification for new inbound messages
          if (
            !isHistorical &&
            sender !== client.getUserId() &&
            callbacks.onNewMessage
          ) {
            // Skip all messages from bridge bot management rooms
            const isBridgeBot =
              /^@(whatsapp|discord|slack|signal|telegram|imessage|gmessages|gvoice|linkedin|messenger|instagram)bot:/i.test(
                sender,
              ) || /^@mautrix-/i.test(sender);
            if (isBridgeBot) {
              const myUserId = client.getUserId() || "";
              const roomMembers = room?.getJoinedMembers?.() || [];
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              const hasRealContact = roomMembers.some((m: any) => {
                const uid = m.userId;
                if (uid === myUserId) return false;
                if (uid.includes("bot:") || /^@mautrix-/i.test(uid))
                  return false;
                if (uid.startsWith("@appmeee_")) return false;
                return true;
              });
              if (!hasRealContact) return;
            }

            const senderMember = room?.getMember(sender);
            const members = room?.getJoinedMembers?.() || [];
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const bridgeType = detectBridgeType(
              members.map((m: any) => ({
                userId: m.userId,
                displayName: m.name || undefined,
              })),
            );

            // Detect if current user is mentioned
            const myUserId = client.getUserId() || "";
            const myDisplayName = client.getUser(myUserId)?.displayName || "";
            const messageBody = content.body?.toLowerCase() || "";

            // Check m.mentions standard (MSC3952) - Matrix standard mention format

            const mentions = content["m.mentions"] as
              | { user_ids?: string[] }
              | undefined;
            const hasMentionsField = mentions?.user_ids?.includes(myUserId);

            // Check text-based mentions:
            // - Matrix user ID: @user:server.com
            // - Display name: @displayname (case insensitive)
            // - Bridge puppet ID pattern: @discord_123:server, @slack_123:server, etc.
            const myUserIdLower = myUserId.toLowerCase();
            const myLocalPart = myUserId.split(":")[0]?.toLowerCase() || "";
            const hasTextMention =
              messageBody.includes(myUserIdLower) ||
              messageBody.includes(myLocalPart) ||
              (myDisplayName &&
                messageBody.includes(`@${myDisplayName.toLowerCase()}`));

            const isMention = hasMentionsField || hasTextMention;

            // Check if this is a direct message (2 members)
            const isDirectMessage = room?.getJoinedMemberCount?.() === 2;

            callbacks.onNewMessage({
              roomId,
              eventId,
              sender,
              senderDisplayName: senderMember?.name,
              content: content.body,
              roomName: room?.name,
              bridgeType: bridgeType || undefined,
              isEncrypted: wasEncrypted || event.isEncrypted?.() || false,
              isMention,
              isDirectMessage,
            });
          }

          // Sync to Prisma
          const messageContent = content.body;
          if (
            !messageContent ||
            messageContent.includes("m.megolm.v1.aes-sha2")
          )
            return;

          syncMessageToPrisma(
            {
              matrixEventId: eventId,
              matrixRoomId: roomId,
              sender,
              senderDisplayName: room?.getMember(sender)?.name,
              content: messageContent,
              htmlContent: content.formatted_body,
              timestamp: event.getTs(),
              isEncrypted: wasEncrypted || event.isEncrypted?.() || false,
              eventType: wasEncrypted ? "m.room.encrypted" : eventType,
              direction:
                sender === client.getUserId() ||
                sender?.startsWith("@appmeee_")
                  ? "OUTBOUND"
                  : "INBOUND",
            },
            {
              matrixRoomId: roomId,
              name: room?.name,
              isDirect: room?.getJoinedMemberCount?.() === 2,
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              members: room?.getJoinedMembers?.()?.map((m: any) => ({
                userId: m.userId,
                displayName: m.name || undefined,
              })),
            },
          ).catch((err) => {
            console.error("[Matrix] Failed to sync message:", err);
          });
        },
      );
    },
    [scheduleRoomUpdate],
  );

  /**
   * Setup membership event handlers (bridge invites and leaves)
   */
  const setupMembershipHandlers = useCallback(
    (
      client: MatrixClient,
      sdk: typeof import("matrix-js-sdk"),
      callbacks: EventCallbacks,
    ) => {
      const bridgeBotPrefixes = [
        "@discordbot:",
        "@whatsappbot:",
        "@slackbot:",
        "@signalbot:",
        "@telegrambot:",
        "@imessagebot:",
        "@gmessagesbot:",
        "@gvoicebot:",
        "@linkedinbot:",
        "@messengerbot:",
        "@instagrambot:",
      ];

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      client.on(
        sdk.RoomMemberEvent.Membership,
        async (event: any, member: any) => {
          const myUserId = client.getUserId();

          // Handle when we leave or are kicked/banned from a room
          // This happens when user leaves a Discord server, is kicked, or banned
          if (
            (member.membership === "leave" || member.membership === "ban") &&
            member.userId === myUserId
          ) {
            const roomId = member.roomId;
            console.log(
              `[Matrix] Left/kicked from room ${roomId} (membership: ${member.membership})`,
            );

            // Always try to clean up the room from database
            // The API safely handles non-existent rooms and only deletes rooms that belong to us
            // Note: client.getRoom() returns null after being kicked, so we can't check room members
            console.log(`[Matrix] Cleaning up room from database...`);
            try {
              const response = await fetch("/api/matrix/rooms", {
                method: "DELETE",
                headers: { "Content-Type": "application/json" },
                credentials: "include",
                body: JSON.stringify({ roomIds: [roomId] }),
              });
              const result = await response.json();
              if (result.deleted > 0) {
                console.log(`[Matrix] Successfully cleaned up room ${roomId}`);
              }
            } catch (err) {
              console.error(`[Matrix] Failed to cleanup room:`, err);
            }

            // Update UI regardless
            scheduleRoomUpdate(client, callbacks.onRoomsUpdated);
            return;
          }

          // Handle invites from bridge bots
          if (member.membership === "invite" && member.userId === myUserId) {
            const sender = event.getSender();
            const isBridgeBot =
              sender &&
              bridgeBotPrefixes.some((prefix) => sender.startsWith(prefix));

            if (isBridgeBot) {
              console.log(
                `[Matrix] Auto-accepting invite from bridge bot: ${sender}`,
              );
              try {
                await client.joinRoom(member.roomId);
                console.log(
                  `[Matrix] Successfully joined room ${member.roomId}`,
                );
                scheduleRoomUpdate(client, callbacks.onRoomsUpdated);

                // Sync the new room after a delay
                setTimeout(async () => {
                  const room = client.getRoom(member.roomId);
                  if (room) {
                    let bridgeType: string | undefined;
                    if (sender.includes("@discordbot:")) bridgeType = "DISCORD";
                    else if (sender.includes("@whatsappbot:"))
                      bridgeType = "WHATSAPP";
                    else if (sender.includes("@slackbot:"))
                      bridgeType = "SLACK";
                    else if (sender.includes("@signalbot:"))
                      bridgeType = "SIGNAL";
                    else if (sender.includes("@telegrambot:"))
                      bridgeType = "TELEGRAM";
                    else if (sender.includes("@imessagebot:"))
                      bridgeType = "IMESSAGE";
                    else if (sender.includes("@linkedinbot:"))
                      bridgeType = "LINKEDIN";
                    else if (sender.includes("@gmessagesbot:"))
                      bridgeType = "GOOGLEMESSAGES";
                    else if (sender.includes("@gvoicebot:"))
                      bridgeType = "GOOGLEVOICE";
                    else if (sender.includes("@messengerbot:"))
                      bridgeType = "MESSENGER";
                    else if (sender.includes("@instagrambot:"))
                      bridgeType = "INSTAGRAM";

                    const members = room.getJoinedMembers() || [];

                    try {
                      await fetch("/api/matrix/sync", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        credentials: "include",
                        body: JSON.stringify({
                          action: "syncRoom",
                          data: {
                            matrixRoomId: member.roomId,
                            name: room.name || `${bridgeType || "Bridge"} DM`,
                            isDirect: room.getJoinedMemberCount() === 2,
                            bridgeType,
                            // eslint-disable-next-line @typescript-eslint/no-explicit-any
                            members: members.map((m: any) => ({
                              userId: m.userId,
                              displayName: m.name || undefined,
                            })),
                          },
                        }),
                      });
                    } catch (err) {
                      console.error(`[Matrix] Failed to sync new room:`, err);
                    }
                  }
                }, 1000);
              } catch (err) {
                console.error(
                  `[Matrix] Failed to join room ${member.roomId}:`,
                  err,
                );
              }
            }
          }
        },
      );
    },
    [scheduleRoomUpdate],
  );

  /**
   * Setup crypto event handlers
   */
  const setupCryptoHandlers = useCallback(
    (
      client: MatrixClient,
      sdk: typeof import("matrix-js-sdk"),
      pendingRecoveryKeyRef: React.MutableRefObject<{
        privateKey: Uint8Array;
        encodedPrivateKey?: string;
      } | null>,
    ) => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (client as any).on(
        "crypto.verificationRequestReceived",
        (request: any) => {
          console.log(
            "[Matrix Crypto] Verification request received:",
            request?.userId,
          );
        },
      );

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (client as any).on("crypto.keyBackupStatus", (enabled: boolean) => {
        console.log("[Matrix Crypto] Key backup status:", enabled);
      });

      // Handle cross-signing key changes
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (client as any).on("crossSigning.keysChanged", async () => {
        console.log("[Matrix Crypto] Cross-signing keys changed");

        const crypto = client.getCrypto();
        if (!crypto || !pendingRecoveryKeyRef.current) return;

        try {
          const csStatus = await crypto.getCrossSigningStatus();
          console.log("[Matrix Crypto] Status after keysChanged:", csStatus);

          if (
            csStatus.publicKeysOnDevice &&
            csStatus.privateKeysInSecretStorage &&
            (!csStatus.privateKeysCachedLocally?.masterKey ||
              !csStatus.privateKeysCachedLocally?.selfSigningKey ||
              !csStatus.privateKeysCachedLocally?.userSigningKey)
          ) {
            console.log(
              "[Matrix Crypto] Loading cross-signing private keys from secret storage...",
            );
            await crypto.bootstrapCrossSigning({
              setupNewCrossSigning: false, // NEVER create new keys - only load existing
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              authUploadDeviceSigningKeys: async (makeRequest: any) => {
                await makeRequest(null);
              },
            });
            console.log(
              "[Matrix Crypto] Cross-signing keys loaded successfully",
            );

            await verifyAndSignDevice(client, crypto);

            try {
              await crypto.loadSessionBackupPrivateKeyFromSecretStorage();
              console.log(
                "[Matrix Crypto] Session backup key loaded from secret storage",
              );
            } catch (backupKeyErr) {
              console.log(
                "[Matrix Crypto] Failed to load backup key:",
                (backupKeyErr as Error)?.message,
              );
            }
          }
        } catch (err) {
          console.log(
            "[Matrix Crypto] Cross-signing key load attempt:",
            (err as Error)?.message,
          );
        }
      });

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (client as any).on(
        "crypto.devicesUpdated",
        (userIds: string[], initialFetch: boolean) => {
          console.log(
            "[Matrix Crypto] Devices updated for:",
            userIds.length,
            "users, initial:",
            initialFetch,
          );
        },
      );

      // Log to-device events (room key sharing)
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      client.on(sdk.ClientEvent.ToDeviceEvent, (event: any) => {
        const eventType = event.getType?.();
        const sender = event.getSender?.();
        console.log(`[Matrix ToDevice] Received:`, { type: eventType, sender });
      });

      // Initialize key request helper for decryption failure recovery
      const keyRequestHelper = getKeyRequestHelper();
      keyRequestHelper.initialize(client, async (decryptedEvent) => {
        // Callback when a previously failed event is decrypted
        const content = decryptedEvent.getContent?.();
        const eventId = decryptedEvent.getId?.();
        const roomId = decryptedEvent.getRoomId?.();
        const sender = decryptedEvent.getSender?.();

        if (!content?.body || !eventId) return;

        const room = client.getRoom(roomId);
        const members = room?.getJoinedMembers?.() || [];

        try {
          await syncMessageToPrisma(
            {
              matrixEventId: eventId,
              matrixRoomId: roomId,
              sender,
              senderDisplayName: room?.getMember(sender)?.name,
              content: content.body,
              htmlContent: content.formatted_body,
              timestamp: decryptedEvent.getTs?.() || Date.now(),
              isEncrypted: true,
              eventType: "m.room.encrypted",
              direction:
                sender === client.getUserId() ||
                sender?.startsWith("@appmeee_")
                  ? "OUTBOUND"
                  : "INBOUND",
            },
            {
              matrixRoomId: roomId,
              name: room?.name,
              isDirect: room?.getJoinedMemberCount?.() === 2,
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              members: members.map((m: any) => ({
                userId: m.userId,
                displayName: m.name || undefined,
              })),
            },
          );
          console.log(
            "[Matrix Crypto] Synced previously failed message after key arrival:",
            eventId?.substring(0, 20) + "...",
          );
        } catch (err) {
          console.error(
            "[Matrix Crypto] Failed to sync recovered message:",
            err,
          );
        }
      });

      // Handle room key events (when keys arrive from other devices/bridges)
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      client.on(sdk.ClientEvent.ToDeviceEvent, async (event: any) => {
        const eventType = event.getType?.();
        if (
          eventType === "m.room_key" ||
          eventType === "m.forwarded_room_key"
        ) {
          const content = event.getContent?.();
          const sessionId = content?.session_id;
          const roomId = content?.room_id;
          if (sessionId && roomId) {
            console.log("[Matrix Crypto] Room key received:", {
              sessionId: sessionId.substring(0, 20) + "...",
              roomId: roomId.substring(0, 20) + "...",
            });
            // Notify key request helper to retry failed decryptions
            await keyRequestHelper.onRoomKeyReceived(sessionId, roomId);
          }
        }
      });

      // Handle decryption events
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      client.on(sdk.MatrixEventEvent.Decrypted, async (event: any) => {
        const eventId = event.getId?.();
        const roomId = event.getRoomId?.();
        const sender = event.getSender?.();

        if (event.isDecryptionFailure?.()) {
          if (!decryptionFailuresRef.current.has(eventId)) {
            decryptionFailuresRef.current.add(eventId);
            if (decryptionFailuresRef.current.size <= 5) {
              console.log("[Matrix Crypto] Decryption failed:", {
                eventId,
                roomId,
                sender,
              });
            }
            // Queue for key request and retry
            await keyRequestHelper.handleDecryptionFailure(event);
          }
          return;
        }

        // Successful decryption - sync to Prisma
        // Use getClearContent() as fallback — some SDK versions return wire content from getContent()
        const content = event.getContent?.();
        const clearContent = event.getClearContent?.();
        const resolvedContent = (content?.body ? content : clearContent) || content;
        if (!resolvedContent?.body) return;

        const room = client.getRoom(roomId);
        const members = room?.getJoinedMembers?.() || [];

        try {
          await syncMessageToPrisma(
            {
              matrixEventId: eventId,
              matrixRoomId: roomId,
              sender,
              senderDisplayName: room?.getMember(sender)?.name,
              content: resolvedContent.body,
              htmlContent: resolvedContent.formatted_body,
              timestamp: event.getTs?.() || Date.now(),
              isEncrypted: true,
              eventType: "m.room.encrypted",
              direction: sender === client.getUserId() ? "OUTBOUND" : "INBOUND",
            },
            {
              matrixRoomId: roomId,
              name: room?.name,
              isDirect: room?.getJoinedMemberCount?.() === 2,
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              members: members.map((m: any) => ({
                userId: m.userId,
                displayName: m.name || undefined,
              })),
            },
          );
        } catch (err) {
          console.error(
            "[Matrix Crypto] Failed to sync decrypted message:",
            err,
          );
        }
      });
    },
    [],
  );

  /**
   * Check if error is a key conflict error (one-time key already exists)
   */
  const isKeyConflictError = useCallback((error: Error): boolean => {
    const errorStr = String(error?.message || "") + JSON.stringify(error);
    return (
      errorStr.includes("One time key") ||
      errorStr.includes("already exists") ||
      (errorStr.includes("M_UNKNOWN") && errorStr.includes("key"))
    );
  }, []);

  /**
   * Setup session and auth error handlers
   */
  const setupAuthHandlers = useCallback(
    (
      client: MatrixClient,
      sdk: typeof import("matrix-js-sdk"),
      callbacks: EventCallbacks,
    ) => {
      client.on(sdk.HttpApiEvent.SessionLoggedOut, () => {
        console.log("[Matrix] Session logged out");
        callbacks.onError("Session logged out");
      });

      // Handle sync errors - especially auth errors and key conflicts
      client.on(sdk.ClientEvent.SyncUnexpectedError, async (error: Error) => {
        console.error("[Matrix Sync] Unexpected sync error:", error);

        // Check for key conflict errors (device key mismatch)
        if (isKeyConflictError(error) && !isHandlingAuthErrorRef.current) {
          isHandlingAuthErrorRef.current = true;
          console.log(
            "[Matrix Sync] Key conflict detected, creating new device...",
          );

          try {
            client.stopClient();
            client.removeAllListeners();
            await callbacks.onReconnect();
            console.log(
              "[Matrix Sync] Successfully recovered from key conflict",
            );
          } catch (reconnectErr) {
            console.error(
              "[Matrix Sync] Failed to recover from key conflict:",
              reconnectErr,
            );
            callbacks.onError(
              "Encryption key conflict. Please clear browser data and sign in again.",
            );
          } finally {
            isHandlingAuthErrorRef.current = false;
          }
          return;
        }

        // Check for auth errors
        if (isAuthError(error) && !isHandlingAuthErrorRef.current) {
          isHandlingAuthErrorRef.current = true;
          console.log(
            "[Matrix Sync] Authentication error detected, attempting recovery...",
          );

          try {
            client.stopClient();
            client.removeAllListeners();
            await callbacks.onReconnect();
            console.log("[Matrix Sync] Successfully reconnected");
          } catch (reconnectErr) {
            console.error(
              "[Matrix Sync] Failed to recover from auth error:",
              reconnectErr,
            );
            callbacks.onError(
              "Session expired. Please refresh the page and sign in again.",
            );
          } finally {
            isHandlingAuthErrorRef.current = false;
          }
        }
      });
    },
    [isKeyConflictError],
  );

  /**
   * Setup all event handlers on the Matrix client
   */
  const setupEventHandlers = useCallback(
    (
      client: MatrixClient,
      sdk: typeof import("matrix-js-sdk"),
      callbacks: EventCallbacks,
      pendingRecoveryKeyRef?: React.MutableRefObject<{
        privateKey: Uint8Array;
        encodedPrivateKey?: string;
      } | null>,
    ) => {
      setupTimelineHandlers(client, sdk, callbacks);
      setupMembershipHandlers(client, sdk, callbacks);
      if (pendingRecoveryKeyRef) {
        setupCryptoHandlers(client, sdk, pendingRecoveryKeyRef);
      }
      setupAuthHandlers(client, sdk, callbacks);
    },
    [
      setupTimelineHandlers,
      setupMembershipHandlers,
      setupCryptoHandlers,
      setupAuthHandlers,
    ],
  );

  return {
    setupEventHandlers,
  };
}
