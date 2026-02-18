/**
 * Hook for Matrix messaging functionality
 */

import { useCallback, useRef } from "react";
import { BRIDGE_BOTS } from "@/lib/matrix/client";
import { cacheSentMessage } from "../utils/sent-message-cache";
import type { MatrixClient, Room, NewMessageNotification } from "../types";

export interface UseMessagingOptions {
  client: MatrixClient | null;
  ensureRoomCryptoRegistered: (room: Room) => Promise<void>;
}

export interface UseMessagingReturn {
  sendMessage: (
    roomId: string,
    message: string,
    replyToEventId?: string,
  ) => Promise<void>;
  sendAttachment: (
    roomId: string,
    file: File,
    progressCallback?: (percent: number) => void,
  ) => Promise<string>;
  sendVoiceMessage: (
    roomId: string,
    audioBlob: Blob,
    durationSeconds: number,
  ) => Promise<string>;
  onNewMessageNotification: (
    callback: ((notification: NewMessageNotification) => void) | null,
  ) => void;
  notificationCallbackRef: React.MutableRefObject<
    ((notification: NewMessageNotification) => void) | null
  >;
}

/**
 * Get image dimensions from a file
 */
function getImageDimensions(
  file: File,
): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      resolve({ width: img.width, height: img.height });
      URL.revokeObjectURL(img.src);
    };
    img.onerror = reject;
    img.src = URL.createObjectURL(file);
  });
}

export function useMessaging({
  client,
  ensureRoomCryptoRegistered,
}: UseMessagingOptions): UseMessagingReturn {
  const notificationCallbackRef = useRef<
    ((notification: NewMessageNotification) => void) | null
  >(null);

  const sendMessage = useCallback(
    async (
      roomId: string,
      message: string,
      replyToEventId?: string,
      retryCount = 0,
    ) => {
      if (!client) throw new Error("Not connected to Matrix");

      let room = client.getRoom(roomId);

      // Pre-check: If room is not available locally, try to join it first
      if (!room && retryCount === 0) {
        console.log(
          `[Matrix] Room ${roomId} not in local state, attempting to join...`,
        );
        try {
          await client.joinRoom(roomId);
          // Wait for sync to update local state
          await new Promise((resolve) => setTimeout(resolve, 1000));
          room = client.getRoom(roomId);
          if (room) {
            console.log(`[Matrix] Successfully joined room ${roomId}`);
          }
        } catch (joinErr) {
          console.warn(`[Matrix] Could not join room ${roomId}:`, joinErr);
          // Continue anyway - the send will fail with a proper error
        }
      }

      const isEncrypted = room?.hasEncryptionStateEvent() ?? false;

      if (isEncrypted && room) {
        console.log(
          `[Matrix] Room ${roomId} is encrypted, preparing to encrypt...`,
        );
        try {
          await ensureRoomCryptoRegistered(room);

          const crypto = client.getCrypto();
          if (crypto) {
            const members = room.getJoinedMembers();
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const memberIds = members.map((m: any) => m.userId);

            // Find bridge bot users - they need special handling for E2E
            const bridgeBotIds = memberIds.filter(
              (id: string) =>
                id.includes("bot:") ||
                Object.values(BRIDGE_BOTS).some((botId) => id === botId),
            );

            console.log(
              `[Matrix] Downloading keys for ${memberIds.length} room members (${bridgeBotIds.length} bridge bots)...`,
            );

            // Download device keys with forced refresh via crypto API
            const deviceInfo = await crypto.getUserDeviceInfo(memberIds, true);

            // Log device info for debugging
            for (const botId of bridgeBotIds) {
              const botDevices = deviceInfo.get(botId);
              if (botDevices && botDevices.size > 0) {
                console.log(
                  `[Matrix] Bridge bot ${botId} has ${botDevices.size} device(s)`,
                );
                for (const [deviceId] of botDevices) {
                  console.log(`[Matrix]   - Device: ${deviceId}`);
                }
              } else {
                console.log(
                  `[Matrix] Bridge bot ${botId} has no known devices - keys may not be shared`,
                );
              }
            }

            console.log(`[Matrix] Device keys downloaded for room members`);

            // Small delay to ensure crypto backend has processed device keys
            await new Promise((resolve) => setTimeout(resolve, 100));

            await crypto.prepareToEncrypt(room);
            console.log(`[Matrix] Encryption prepared for room ${roomId}`);
          }
        } catch (err) {
          console.warn(
            `[Matrix] Failed to prepare encryption for room ${roomId}:`,
            err,
          );
        }
      }

      try {
        const content: Record<string, unknown> = {
          msgtype: "m.text",
          body: message,
        };

        if (replyToEventId) {
          const replyEvent = room?.findEventById(replyToEventId);
          const replyBody = replyEvent?.getContent()?.body || "";
          const replySender = replyEvent?.getSender() || "";

          content.body = `> <${replySender}> ${replyBody.split("\n")[0]}\n\n${message}`;
          content.format = "org.matrix.custom.html";
          content.formatted_body = `<mx-reply><blockquote><a href="https://matrix.to/#/${roomId}/${replyToEventId}">In reply to</a> <a href="https://matrix.to/#/${replySender}">${replySender}</a><br/>${replyBody}</blockquote></mx-reply>${message}`;
          content["m.relates_to"] = {
            "m.in_reply_to": {
              event_id: replyToEventId,
            },
          };
        }

        // Check if room might be encrypted even if hasEncryptionStateEvent() returns false
        // This happens when the timeline state hasn't synced yet
        const crypto = client.getCrypto();
        let sentViaManualEncryption = false;

        if (crypto && room) {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const cryptoBackend = crypto as any;

          // Check if room has bridge bots (likely encrypted bridge room)
          const members = room.getJoinedMembers();
          const hasBridgeBot = members.some(
            (m: { userId: string }) =>
              m.userId.includes("bot:") ||
              Object.values(BRIDGE_BOTS).some((botId) => m.userId === botId),
          );

          // For bridge rooms, try manual encryption even if hasEncryptionStateEvent is false
          if (
            hasBridgeBot &&
            typeof cryptoBackend.encryptEvent === "function"
          ) {
            try {
              // Import MatrixEvent class
              const { MatrixEvent } = await import("matrix-js-sdk");
              const event = new MatrixEvent({
                type: "m.room.message",
                room_id: roomId,
                content,
              });

              console.log(
                `[Matrix] Attempting manual encryption for bridge room ${roomId}...`,
              );
              await cryptoBackend.encryptEvent(event, room);
              const encryptedContent = event.getWireContent();
              const encryptedType = event.getWireType();

              if (encryptedType === "m.room.encrypted") {
                console.log(
                  `[Matrix] Manual encryption successful, sending encrypted event`,
                );
                // Cache plaintext so conversation-view can display it
                // even if the SDK can't decrypt our own event later
                cacheSentMessage(roomId, message);
                await client.sendEvent(roomId, encryptedType, encryptedContent);
                sentViaManualEncryption = true;
              }
            } catch (encryptErr) {
              console.warn(
                `[Matrix] Manual encryption failed, falling back to sendMessage:`,
                encryptErr,
              );
            }
          }
        }

        if (!sentViaManualEncryption) {
          await client.sendMessage(roomId, content);
        }
      } catch (err: unknown) {
        const error = err as {
          errcode?: string;
          message?: string;
          data?: { errcode?: string; error?: string };
        };
        const errCode = error?.errcode || error?.data?.errcode;
        const errMsg = error?.message || error?.data?.error || String(err);

        // Handle M_FORBIDDEN errors - user not in room or not allowed to view
        const isForbiddenRoomError =
          errCode === "M_FORBIDDEN" &&
          (errMsg.includes("not in room") ||
            errMsg.includes("not allowed to view"));

        if (isForbiddenRoomError && retryCount === 0) {
          console.log(
            `[Matrix] Not in room ${roomId} (forbidden), attempting to join...`,
          );

          try {
            await client.joinRoom(roomId);
            console.log(
              `[Matrix] Successfully rejoined room ${roomId}, retrying send...`,
            );
            await new Promise((resolve) => setTimeout(resolve, 500));
            return sendMessage(roomId, message, replyToEventId, 1);
          } catch (joinErr: unknown) {
            const joinError = joinErr as {
              errcode?: string;
              message?: string;
              data?: { errcode?: string; error?: string };
            };
            const joinErrCode = joinError?.errcode || joinError?.data?.errcode;
            const joinErrMsg =
              joinError?.message || joinError?.data?.error || String(joinErr);
            console.error(
              `[Matrix] Failed to join room ${roomId}:`,
              joinErrCode,
              joinErrMsg,
            );

            // Check if it's an invite-only room (common for bridge rooms)
            if (joinErrCode === "M_FORBIDDEN") {
              console.log(
                `[Matrix] Room ${roomId} requires invitation - likely a bridge room`,
              );
              throw new Error(
                "You need to be invited to this channel. Try reconnecting the integration or wait for a new message to arrive.",
              );
            }

            console.log(`[Matrix] Marking stale room for cleanup: ${roomId}`);

            try {
              await fetch("/api/matrix/rooms", {
                method: "DELETE",
                headers: { "Content-Type": "application/json" },
                credentials: "include",
                body: JSON.stringify({ roomIds: [roomId] }),
              });
              console.log(
                `[Matrix] Stale room ${roomId} removed from database`,
              );
            } catch (cleanupErr) {
              console.error(
                `[Matrix] Failed to cleanup stale room:`,
                cleanupErr,
              );
            }

            throw new Error(
              "This conversation is no longer available. The contact may need to message you again to start a new conversation.",
            );
          }
        }

        // Handle "Event blocked by other events not yet sent" - clear stuck queue and retry
        if (
          errMsg.includes("blocked by other events not yet sent") &&
          retryCount === 0
        ) {
          console.warn(
            `[Matrix] Stuck events in room ${roomId} send queue, clearing and retrying...`,
          );
          try {
            const room = client.getRoom(roomId);
            if (room) {
              const pendingEvents = room.getPendingEvents();
              for (const pendingEvent of pendingEvents) {
                try {
                  client.cancelPendingEvent(pendingEvent);
                } catch {
                  // Ignore cancel errors for individual events
                }
              }
              console.log(
                `[Matrix] Cleared ${pendingEvents.length} stuck events from room ${roomId}`,
              );
            }
            await new Promise((resolve) => setTimeout(resolve, 300));
            return sendMessage(roomId, message, replyToEventId, 1);
          } catch (clearErr) {
            console.error(
              `[Matrix] Failed to clear stuck events:`,
              clearErr,
            );
            throw new Error(
              "Messages are stuck in the send queue. Try refreshing the page.",
            );
          }
        }

        // Handle M_NOT_FOUND - room was purged from server
        if (errCode === "M_NOT_FOUND") {
          console.log(`[Matrix] Room ${roomId} not found on server, cleaning up stale reference`);
          try {
            await fetch("/api/matrix/rooms", {
              method: "DELETE",
              headers: { "Content-Type": "application/json" },
              credentials: "include",
              body: JSON.stringify({ roomIds: [roomId] }),
            });
          } catch (cleanupErr) {
            console.error(`[Matrix] Failed to cleanup stale room:`, cleanupErr);
          }
          throw new Error(
            "This conversation is no longer available. The bridge will recreate it when new messages arrive.",
          );
        }

        throw err;
      }
    },
    [client, ensureRoomCryptoRegistered],
  );

  const sendAttachment = useCallback(
    async (
      roomId: string,
      file: File,
      progressCallback?: (percent: number) => void,
    ): Promise<string> => {
      if (!client) throw new Error("Not connected to Matrix");

      const room = client.getRoom(roomId);
      const isEncrypted = room?.hasEncryptionStateEvent() ?? false;

      let msgtype: string;
      if (file.type.startsWith("image/")) {
        msgtype = "m.image";
      } else if (file.type.startsWith("video/")) {
        msgtype = "m.video";
      } else if (file.type.startsWith("audio/")) {
        msgtype = "m.audio";
      } else {
        msgtype = "m.file";
      }

      if (isEncrypted && room) {
        try {
          await ensureRoomCryptoRegistered(room);
          const crypto = client.getCrypto();
          if (crypto) {
            const members = room.getJoinedMembers();
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const memberIds = members.map((m: any) => m.userId);
            await crypto.getUserDeviceInfo(memberIds, true);
            await crypto.prepareToEncrypt(room);
          }
        } catch (err) {
          console.warn(
            `[Matrix] Failed to prepare encryption for attachment:`,
            err,
          );
        }
      }

      try {
        console.log(
          `[Matrix] Uploading file: ${file.name} (${file.size} bytes, ${file.type})`,
        );

        const uploadResponse = await client.uploadContent(file, {
          name: file.name,
          progressHandler: (progress: { loaded: number; total: number }) => {
            if (progressCallback && progress.total > 0) {
              progressCallback(
                Math.round((progress.loaded / progress.total) * 100),
              );
            }
          },
        });

        const mxcUrl = uploadResponse.content_uri;
        console.log(`[Matrix] File uploaded, MXC URL: ${mxcUrl}`);

        const content: Record<string, unknown> = {
          msgtype,
          body: file.name,
          url: mxcUrl,
          info: {
            size: file.size,
            mimetype: file.type,
          },
        };

        if (msgtype === "m.image" && typeof window !== "undefined") {
          try {
            const dimensions = await getImageDimensions(file);
            (content.info as Record<string, unknown>).w = dimensions.width;
            (content.info as Record<string, unknown>).h = dimensions.height;
          } catch {
            // Ignore dimension errors
          }
        }

        // Manual encryption for bridge rooms (same as sendMessage)
        const crypto = client.getCrypto();
        let sentViaManualEncryption = false;

        if (crypto && room) {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const cryptoBackend = crypto as any;
          const members = room.getJoinedMembers();
          const hasBridgeBot = members.some(
            (m: { userId: string }) =>
              m.userId.includes("bot:") ||
              Object.values(BRIDGE_BOTS).some((botId) => m.userId === botId),
          );

          if (
            hasBridgeBot &&
            typeof cryptoBackend.encryptEvent === "function"
          ) {
            try {
              const { MatrixEvent } = await import("matrix-js-sdk");
              const event = new MatrixEvent({
                type: "m.room.message",
                room_id: roomId,
                content,
              });

              console.log(
                `[Matrix] Attempting manual encryption for attachment in bridge room...`,
              );
              await cryptoBackend.encryptEvent(event, room);
              const encryptedContent = event.getWireContent();
              const encryptedType = event.getWireType();

              if (encryptedType === "m.room.encrypted") {
                console.log(`[Matrix] Attachment encryption successful`);
                await client.sendEvent(roomId, encryptedType, encryptedContent);
                sentViaManualEncryption = true;
              }
            } catch (encryptErr) {
              console.warn(
                `[Matrix] Attachment encryption failed, falling back:`,
                encryptErr,
              );
            }
          }
        }

        if (!sentViaManualEncryption) {
          await client.sendMessage(roomId, content);
        }
        console.log(`[Matrix] Attachment sent successfully`);

        return mxcUrl;
      } catch (err) {
        console.error(`[Matrix] Failed to send attachment:`, err);
        throw err;
      }
    },
    [client, ensureRoomCryptoRegistered],
  );

  /**
   * Send a voice message with proper Matrix voice message metadata
   * This ensures bridges (WhatsApp, Signal, etc.) recognize it as a voice note
   */
  const sendVoiceMessage = useCallback(
    async (
      roomId: string,
      audioBlob: Blob,
      durationSeconds: number,
    ): Promise<string> => {
      if (!client) throw new Error("Not connected to Matrix");

      const room = client.getRoom(roomId);
      const isEncrypted = room?.hasEncryptionStateEvent() ?? false;

      // Prepare encryption if needed
      if (isEncrypted && room) {
        try {
          await ensureRoomCryptoRegistered(room);
          const crypto = client.getCrypto();
          if (crypto) {
            const members = room.getJoinedMembers();
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const memberIds = members.map((m: any) => m.userId);
            await crypto.getUserDeviceInfo(memberIds, true);
            await crypto.prepareToEncrypt(room);
          }
        } catch (err) {
          console.warn(
            `[Matrix] Failed to prepare encryption for voice message:`,
            err,
          );
        }
      }

      try {
        // Determine file extension and mime type
        // Prefer OGG with Opus for best bridge compatibility (WhatsApp uses this)
        let mimeType = audioBlob.type;
        let extension = "ogg";

        if (mimeType.includes("mp4") || mimeType.includes("aac")) {
          extension = "m4a";
        } else if (mimeType.includes("webm")) {
          // WebM with Opus - convert mime type for better compatibility
          mimeType = "audio/ogg";
          extension = "ogg";
        }

        const fileName = `voice-${Date.now()}.${extension}`;
        const file = new File([audioBlob], fileName, { type: mimeType });

        console.log(
          `[Matrix] Uploading voice message: ${fileName} (${file.size} bytes, ${mimeType}, ${durationSeconds}s)`,
        );

        // Upload the audio file
        const uploadResponse = await client.uploadContent(file, {
          name: fileName,
        });

        const mxcUrl = uploadResponse.content_uri;
        console.log(`[Matrix] Voice message uploaded, MXC URL: ${mxcUrl}`);

        // Build voice message content with MSC3245 voice flag
        // This tells bridges to send as a voice note, not a file attachment
        const content: Record<string, unknown> = {
          msgtype: "m.audio",
          body: fileName,
          url: mxcUrl,
          info: {
            size: file.size,
            mimetype: mimeType,
            duration: durationSeconds * 1000, // Duration in milliseconds
          },
          // MSC3245: Voice message indicator - bridges look for this
          "org.matrix.msc3245.voice": {},
          // Also include waveform placeholder for clients that display it
          "org.matrix.msc1767.audio": {
            duration: durationSeconds * 1000,
            waveform: [], // Could add actual waveform data in the future
          },
        };

        // Send the message (with encryption if needed)
        const crypto = client.getCrypto();
        let sentViaManualEncryption = false;

        if (crypto && room) {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const cryptoBackend = crypto as any;
          const members = room.getJoinedMembers();
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const memberIds = members.map((m: any) => m.userId);

          if (
            cryptoBackend.encryptEvent &&
            typeof cryptoBackend.encryptEvent === "function"
          ) {
            try {
              const encryptedContent = await cryptoBackend.encryptEvent(
                { type: "m.room.message", content, room_id: roomId },
                room,
              );
              await client.sendEvent(
                roomId,
                "m.room.encrypted",
                encryptedContent,
              );
              sentViaManualEncryption = true;
              console.log(`[Matrix] Voice message sent with manual encryption`);
            } catch (encErr) {
              console.warn(
                `[Matrix] Manual encryption failed for voice message:`,
                encErr,
              );
            }
          } else {
            try {
              await crypto.getUserDeviceInfo(memberIds, true);
            } catch {
              // Ignore
            }
          }
        }

        if (!sentViaManualEncryption) {
          await client.sendEvent(roomId, "m.room.message", content);
          console.log(
            `[Matrix] Voice message sent (unencrypted or via SDK encryption)`,
          );
        }

        return mxcUrl;
      } catch (err) {
        console.error(`[Matrix] Failed to send voice message:`, err);
        throw err;
      }
    },
    [client, ensureRoomCryptoRegistered],
  );

  const onNewMessageNotification = useCallback(
    (callback: ((notification: NewMessageNotification) => void) | null) => {
      notificationCallbackRef.current = callback;
    },
    [],
  );

  return {
    sendMessage,
    sendAttachment,
    sendVoiceMessage,
    onNewMessageNotification,
    notificationCallbackRef,
  };
}
