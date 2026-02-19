import { useCallback, useMemo } from "react";
import type {
  BridgeType,
  BridgeStatus,
  BridgeContextValue,
  BridgeCapabilities,
  MatrixClient,
} from "../../types";
import { BRIDGE_BOTS } from "@/lib/matrix/client";
import { cacheSentMessage } from "../../utils/sent-message-cache";
import { BRIDGE_COMMAND_TIMEOUT, BRIDGE_POLL_INTERVAL } from "../../constants";

interface UseBridgeBaseOptions {
  bridge: BridgeType;
  client: MatrixClient | null;
  bridgeStatuses: Record<BridgeType, BridgeStatus | null>;
  /** Bridge capabilities for this bridge type */
  capabilities: BridgeCapabilities;
  getOrCreateDMRoom: (targetUserId: string) => Promise<string>;
  ensureRoomCryptoRegistered: (room: unknown) => Promise<void>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  loadSdk: () => Promise<any>;
  setBridgeStatuses: React.Dispatch<
    React.SetStateAction<Record<BridgeType, BridgeStatus | null>>
  >;
  reconnect: () => Promise<void>;
}

/**
 * Check if an error is a 401 authentication error
 */
function isAuthenticationError(err: unknown): boolean {
  const error = err as {
    httpStatus?: number;
    errcode?: string;
    message?: string;
    data?: { errcode?: string; error?: string };
  };

  // Check HTTP status
  if (error?.httpStatus === 401) return true;

  // Check Matrix error codes
  if (error?.errcode === "M_UNKNOWN_TOKEN") return true;
  if (error?.data?.errcode === "M_UNKNOWN_TOKEN") return true;

  // Check error message patterns
  const message = error?.message || error?.data?.error || String(err);
  if (
    message.includes("Invalid access token") ||
    message.includes("[401]") ||
    message.includes("M_UNKNOWN_TOKEN")
  ) {
    return true;
  }

  return false;
}

/**
 * Base hook factory for bridge functionality
 * Creates a hook with bridge-specific methods for a given bridge type
 */
export function useBridgeBase({
  bridge,
  client,
  bridgeStatuses,
  capabilities,
  getOrCreateDMRoom,
  ensureRoomCryptoRegistered,
  loadSdk,
  setBridgeStatuses,
  reconnect,
}: UseBridgeBaseOptions): BridgeContextValue {
  const botUserId = BRIDGE_BOTS[bridge];
  const status = bridgeStatuses[bridge];

  // Wait for room to be available and have encryption state
  const waitForRoomWithEncryption = useCallback(
    async (
      roomId: string,
      maxWaitMs: number = 5000,
    ): Promise<{ room: unknown; hasEncryption: boolean }> => {
      if (!client) throw new Error("Not connected to Matrix");

      const startTime = Date.now();
      const pollInterval = 200;

      while (Date.now() - startTime < maxWaitMs) {
        const room = client.getRoom(roomId);
        if (room) {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const hasEncryption = (room as any).hasEncryptionStateEvent?.();
          if (hasEncryption) {
            console.log(`[Matrix] Room ${roomId} ready with encryption state`);
            return { room, hasEncryption: true };
          }
          // Room exists but no encryption state yet - wait a bit more
          console.log(
            `[Matrix] Room ${roomId} exists but waiting for encryption state...`,
          );
        } else {
          console.log(`[Matrix] Waiting for room ${roomId} to sync...`);
        }
        await new Promise((resolve) => setTimeout(resolve, pollInterval));
      }

      // Final check after timeout
      const room = client.getRoom(roomId);
      if (!room) {
        throw new Error(`Room ${roomId} not found after ${maxWaitMs}ms`);
      }

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const hasEncryption = (room as any).hasEncryptionStateEvent?.();
      console.log(
        `[Matrix] Room ${roomId} available (hasEncryption=${hasEncryption}) after wait`,
      );
      return { room, hasEncryption };
    },
    [client],
  );

  // Force register room with crypto for encryption
  const forceRegisterRoomCrypto = useCallback(
    async (room: unknown, roomId: string) => {
      if (!client) return;

      const crypto = client.getCrypto();
      if (!crypto) return;

      const sdk = await loadSdk();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const cryptoBackend = crypto as any;

      // Check if room already has encryption state
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const hasEncryptionState = (room as any).hasEncryptionStateEvent?.();

      if (hasEncryptionState) {
        // Room has encryption state, use standard registration
        try {
          await ensureRoomCryptoRegistered(room);
          return;
        } catch {
          // Standard registration failed despite having encryption state
          // Fall through to force registration
        }
      }

      // Room doesn't have encryption state event yet, manually create one
      // This can happen for newly created rooms before sync completes
      if (typeof cryptoBackend.onCryptoEvent !== "function") {
        console.warn(
          `[Matrix] Cannot force register room - onCryptoEvent not available`,
        );
        return;
      }

      try {
        // Create a synthetic encryption event to register the room
        const MatrixEvent = sdk.MatrixEvent;
        const syntheticEvent = new MatrixEvent({
          type: "m.room.encryption",
          state_key: "",
          room_id: roomId,
          content: {
            algorithm: "m.megolm.v1.aes-sha2",
          },
        });

        console.log(`[Matrix] Force registering room ${roomId} with crypto...`);
        await cryptoBackend.onCryptoEvent(room, syntheticEvent);
        console.log(`[Matrix] Room ${roomId} force registered with crypto`);
      } catch (err: unknown) {
        const error = err as Error;
        // Ignore "already registered" errors
        if (!error?.message?.includes("already")) {
          console.warn(`[Matrix] Failed to force register room:`, err);
        }
      }
    },
    [client, loadSdk, ensureRoomCryptoRegistered],
  );

  // Send a command to this bridge with automatic retry on auth errors
  const sendCommand = useCallback(
    async (command: string, isRetry = false): Promise<string> => {
      if (!client) throw new Error("Not connected to Matrix");

      // Load SDK to get proper event enum names
      const sdk = await loadSdk();

      console.log(
        `[Matrix] sendBridgeCommand: bridge=${bridge}, command=${command}, botUserId=${botUserId}`,
      );

      let roomId: string;
      try {
        roomId = await getOrCreateDMRoom(botUserId);
      } catch (err) {
        // Check if this is an authentication error
        if (isAuthenticationError(err) && !isRetry) {
          console.warn(
            `[Matrix] Authentication error getting DM room, attempting reconnect...`,
            err,
          );
          try {
            await reconnect();
            console.log(
              `[Matrix] Reconnected successfully, retrying command...`,
            );
            return sendCommand(command, true);
          } catch (reconnectErr) {
            console.error(`[Matrix] Failed to reconnect:`, reconnectErr);
            throw new Error(
              "Session expired. Please refresh the page and try again.",
            );
          }
        }
        throw err;
      }
      console.log(`[Matrix] sendBridgeCommand: roomId=${roomId}`);

      // Wait for room to be available and ideally have encryption state
      const { room, hasEncryption } = await waitForRoomWithEncryption(roomId);
      console.log(
        `[Matrix] Room encryption state: hasEncryptionStateEvent=${hasEncryption}, room=${room ? "exists" : "null"}`,
      );

      // For bridge rooms, we MUST encrypt - the bridge config has require: true
      const crypto = client.getCrypto();
      if (!crypto) {
        console.error(
          `[Matrix] Crypto module not available! Messages will be unencrypted.`,
        );
        throw new Error(
          "Encryption required but crypto module not initialized",
        );
      }

      if (room) {
        try {
          console.log(`[Matrix] Preparing encryption for room ${roomId}...`);

          // If room doesn't have encryption state, force register it with crypto
          if (!hasEncryption) {
            console.log(
              `[Matrix] Room lacks encryption state, force registering with crypto...`,
            );
            await forceRegisterRoomCrypto(room, roomId);
          } else {
            await ensureRoomCryptoRegistered(room);
          }

          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const typedRoom = room as any;
          const members = typedRoom.getJoinedMembers?.() || [];
          const memberIds = members.map((m: { userId: string }) => m.userId);
          console.log(
            `[Matrix] Downloading device keys for ${memberIds.length} members...`,
          );
          await crypto.getUserDeviceInfo(memberIds, true);

          console.log(`[Matrix] Calling prepareToEncrypt...`);
          await crypto.prepareToEncrypt(room);
          console.log(`[Matrix] Encryption prepared successfully`);
        } catch (err) {
          // Check if this is an authentication error (401 / invalid token)
          if (isAuthenticationError(err) && !isRetry) {
            console.warn(
              `[Matrix] Authentication error in bridge room, attempting reconnect...`,
              err,
            );
            try {
              await reconnect();
              console.log(
                `[Matrix] Reconnected successfully, retrying command...`,
              );
              // Retry the command with fresh credentials
              return sendCommand(command, true);
            } catch (reconnectErr) {
              console.error(`[Matrix] Failed to reconnect:`, reconnectErr);
              throw new Error(
                "Session expired. Please refresh the page and try again.",
              );
            }
          }
          console.error(
            `[Matrix] Failed to prepare encryption for bridge room:`,
            err,
          );
          // Don't send unencrypted - the bridge will reject it anyway
          throw new Error(
            `Encryption required but failed to prepare: ${err instanceof Error ? err.message : "Unknown error"}`,
          );
        }
      } else {
        console.error(`[Matrix] Room ${roomId} not found in client state!`);
        throw new Error(`Room not found: ${roomId}`);
      }

      // Find ALL rooms that contain this bridge bot (including management rooms)
      // The bridge may respond in a different room than where commands are sent
      const botRoomIds = new Set<string>();
      botRoomIds.add(roomId); // Always include the command room
      for (const room of client.getRooms()) {
        const members = room.getJoinedMembers();
        if (members.some((m: { userId: string }) => m.userId === botUserId)) {
          botRoomIds.add(room.roomId);
        }
      }
      console.log(
        `[Bridge ${bridge}] Listening for responses in ${botRoomIds.size} rooms:`,
        Array.from(botRoomIds),
      );

      // Record baseline event counts per room so the poller skips stale events
      const baselineEventCounts = new Map<string, number>();
      for (const botRoomId of botRoomIds) {
        const r = client.getRoom(botRoomId);
        const count = r?.getLiveTimeline()?.getEvents()?.length || 0;
        baselineEventCounts.set(botRoomId, count);
      }

      // Determine if this is a QR-based login command (shared by tryResolve and poller)
      const isQRLoginCommand =
        command.toLowerCase().includes("login") &&
        (command.toLowerCase().includes("qr") ||
          bridge === "whatsapp" ||
          bridge === "telegram" ||
          bridge === "googlemessages" ||
          bridge === "signal");

      // Create a promise that will resolve when we get a response
      const responsePromise = new Promise<string>((resolve, reject) => {
        let pollInterval: NodeJS.Timeout | null = null;
        const pendingEvents = new Set<string>();
        let resolved = false;
        let ourEventId: string | null = null;

        // Sync event handler - defined early so cleanup can reference it
        const handleSync = (state: string) => {
          if (state === "SYNCING") {
            const currentRoom = client.getRoom(roomId);
            const eventCount =
              currentRoom?.getLiveTimeline()?.getEvents()?.length || 0;
            console.log(
              `[Bridge ${bridge}] Sync completed, room has ${eventCount} events`,
            );
          }
        };

        const cleanup = () => {
          client.removeListener(sdk.RoomEvent.Timeline, handleTimeline);
          client.removeListener(
            sdk.MatrixEventEvent.Decrypted,
            handleDecrypted,
          );
          client.removeListener(sdk.ClientEvent.Sync, handleSync);
          if (pollInterval) clearInterval(pollInterval);
        };

        const timeout = setTimeout(() => {
          console.log(`[Matrix] Bridge command timeout for ${bridge}`);
          cleanup();
          reject(new Error("Bridge response timeout after 30s"));
        }, BRIDGE_COMMAND_TIMEOUT);

        // Extended content type for image messages with encryption info
        interface EncryptedFileInfo {
          url: string;
          v: string;
          key: {
            kty: string;
            key_ops: string[];
            alg: string;
            k: string;
            ext: boolean;
          };
          iv: string;
          hashes: {
            sha256: string;
          };
        }

        interface MessageContent {
          body?: string;
          msgtype?: string;
          file?: EncryptedFileInfo;
          url?: string;
          info?: { mimetype?: string };
        }

        const tryResolve = (event: {
          getRoomId?: () => string;
          getSender?: () => string;
          getId?: () => string;
          isEncrypted?: () => boolean;
          isDecryptionFailure?: () => boolean;
          getContent?: () => MessageContent;
          getClearContent?: () => MessageContent;
          room_id?: string;
          sender?: string;
        }) => {
          if (resolved) return;

          const eventRoomId = event.getRoomId?.() || event.room_id;
          const sender = event.getSender?.() || event.sender;
          const eventId = event.getId?.();

          // Accept events from ANY room that contains the bridge bot
          if (!eventRoomId || !botRoomIds.has(eventRoomId)) return;
          if (eventId === ourEventId) return;
          if (sender !== botUserId) return;

          if (event.isEncrypted?.() && !event.isDecryptionFailure?.()) {
            // For encrypted events, try to get decrypted content first
            const clearContent = event.getClearContent?.();
            if (!clearContent?.body && !clearContent?.file) {
              // If no decrypted content yet, add to pending for later processing
              if (eventId) pendingEvents.add(eventId);
              return;
            }
          }

          // For encrypted events, use getClearContent to get decrypted message
          // For unencrypted events, use getContent
          const content = event.isEncrypted?.()
            ? event.getClearContent?.()
            : event.getContent?.();
          const body = content?.body;
          const msgtype = content?.msgtype;

          // Check if this is an encrypted image message (QR code from WhatsApp bridge)
          if (
            (msgtype === "m.image" || msgtype === "m.file") &&
            content?.file
          ) {
            console.log(
              `[Matrix] Bridge ${bridge} received encrypted image/file message`,
            );
            // Return special format with file encryption info for client to decrypt
            const fileInfo = content.file;
            resolved = true;
            clearTimeout(timeout);
            cleanup();
            // Encode the encrypted file info as JSON so the client can use EncryptedMedia component
            const encryptedImageData = JSON.stringify({
              type: "encrypted_image",
              mxcUrl: fileInfo.url,
              encryptionInfo: {
                key: fileInfo.key,
                iv: fileInfo.iv,
                hashes: fileInfo.hashes,
              },
              mimeType: content.info?.mimetype || "image/png",
            });
            console.log(
              `[Matrix] Bridge ${bridge} encrypted image data:`,
              encryptedImageData.substring(0, 200),
            );
            resolve(encryptedImageData);
            return;
          }

          if (body && typeof body === "string") {
            // Skip placeholder messages for undecryptable events
            if (
              body.includes("Unable to decrypt") ||
              body.includes("DecryptionError")
            ) {
              console.log(
                `[Matrix] Bridge ${bridge} skipping undecryptable message`,
              );
              return;
            }

            // For QR-based login commands, use a whitelist approach:
            // Only resolve on QR data, success/error indicators, or recognizable responses.
            // Skip ALL other text (instruction messages like "Scan this QR code...")
            // because the actual QR code arrives as an m.image event handled above.
            if (isQRLoginCommand) {
              const lowerBody = body.toLowerCase();
              const isQRData =
                body.match(/^2@[A-Za-z0-9+/=,]+/) ||
                (body.length > 100 && !body.includes(" "));
              const isSuccessOrError =
                lowerBody.includes("successfully logged in") ||
                lowerBody.includes("logged in as") ||
                lowerBody.includes("already logged in") ||
                lowerBody.includes("already connected") ||
                lowerBody.includes("error") ||
                lowerBody.includes("failed") ||
                lowerBody.includes("timed out") ||
                lowerBody.includes("expired");

              if (!isQRData && !isSuccessOrError) {
                console.log(
                  `[Matrix] Bridge ${bridge} skipping non-QR text during login, waiting for QR image...`,
                  body.substring(0, 100),
                );
                return;
              }
            }

            resolved = true;
            clearTimeout(timeout);
            cleanup();
            console.log(
              `[Matrix] Bridge ${bridge} response received:`,
              body.substring(0, 500),
            );
            resolve(body);
          }
        };

        const handleTimeline = (
          event: unknown,
          _room: unknown,
          toStartOfTimeline: boolean,
        ) => {
          if (toStartOfTimeline) return;
          const typedEvent = event as {
            getRoomId?: () => string;
            getSender?: () => string;
            getId?: () => string;
            isEncrypted?: () => boolean;
            getContent?: () => { body?: string };
          };
          console.log(`[Bridge ${bridge}] Room.timeline event:`, {
            roomId: typedEvent.getRoomId?.(),
            sender: typedEvent.getSender?.(),
            eventId: typedEvent.getId?.(),
            isEncrypted: typedEvent.isEncrypted?.(),
            hasBody: !!typedEvent.getContent?.()?.body,
            targetRoom: roomId,
            targetBot: botUserId,
          });
          tryResolve(event as Parameters<typeof tryResolve>[0]);
        };

        const handleDecrypted = (event: unknown) => {
          const typedEvent = event as {
            getId?: () => string;
            getRoomId?: () => string;
            getSender?: () => string;
            getContent?: () => { body?: string };
          };
          const eventId = typedEvent.getId?.();
          console.log(`[Bridge ${bridge}] Event.decrypted:`, {
            eventId,
            roomId: typedEvent.getRoomId?.(),
            sender: typedEvent.getSender?.(),
            hasBody: !!typedEvent.getContent?.()?.body,
            isPending: eventId ? pendingEvents.has(eventId) : false,
          });
          if (eventId && pendingEvents.has(eventId)) {
            pendingEvents.delete(eventId);
          }
          tryResolve(event as Parameters<typeof tryResolve>[0]);
        };

        console.log(
          `[Bridge ${bridge}] Setting up event listeners for room ${roomId}`,
        );
        client.on(sdk.RoomEvent.Timeline, handleTimeline);
        client.on(sdk.MatrixEventEvent.Decrypted, handleDecrypted);
        client.on(sdk.ClientEvent.Sync, handleSync);

        client.once(
          sdk.RoomEvent.LocalEchoUpdated,
          (event: { getId?: () => string }) => {
            ourEventId = event.getId?.() || null;
            console.log(`[Bridge ${bridge}] Our event ID: ${ourEventId}`);
          },
        );

        // Fallback: Poll ALL bot rooms for responses
        pollInterval = setInterval(() => {
          if (resolved) {
            cleanup();
            return;
          }

          try {
            let totalEvents = 0;
            // Check ALL rooms that contain the bridge bot
            for (const botRoomId of botRoomIds) {
              const currentRoom = client.getRoom(botRoomId);
              if (!currentRoom) continue;

              const timeline = currentRoom.getLiveTimeline();
              const events = timeline.getEvents();
              totalEvents += events.length;

              // Only check events that arrived AFTER we sent the command
              const baseline = baselineEventCounts.get(botRoomId) || 0;
              const startIdx = Math.max(baseline, events.length - 10);

              for (let i = events.length - 1; i >= startIdx; i--) {
                const event = events[i];
                const sender = event.getSender?.();
                const eventId = event.getId?.();

                if (sender !== botUserId) continue;
                if (eventId === ourEventId) continue;
                // For encrypted events, use getClearContent to get decrypted content
                const isEncrypted = event.isEncrypted?.();
                const content = isEncrypted
                  ? event.getClearContent?.()
                  : event.getContent?.();
                const body = content?.body;
                const msgtype = (content as MessageContent)?.msgtype;

                // Skip if encrypted but not yet decrypted (check for body OR file)
                if (
                  isEncrypted &&
                  !body &&
                  !(content as MessageContent)?.file
                ) {
                  console.log(
                    `[Bridge ${bridge}] Poll: found encrypted event from bot in ${botRoomId}, waiting for decryption`,
                  );
                  continue;
                }

                // Check if this is an encrypted image message (QR code from WhatsApp bridge)
                if (
                  (msgtype === "m.image" || msgtype === "m.file") &&
                  (content as MessageContent)?.file
                ) {
                  const typedContent = content as MessageContent;
                  const fileInfo = typedContent.file!;
                  console.log(
                    `[Matrix] Bridge ${bridge} poll: received encrypted image/file message from ${botRoomId}`,
                  );
                  resolved = true;
                  clearTimeout(timeout);
                  cleanup();
                  // Encode the encrypted file info as JSON
                  const encryptedImageData = JSON.stringify({
                    type: "encrypted_image",
                    mxcUrl: fileInfo.url,
                    encryptionInfo: {
                      key: fileInfo.key,
                      iv: fileInfo.iv,
                      hashes: fileInfo.hashes,
                    },
                    mimeType: typedContent.info?.mimetype || "image/png",
                  });
                  console.log(
                    `[Matrix] Bridge ${bridge} encrypted image data (polled):`,
                    encryptedImageData.substring(0, 200),
                  );
                  resolve(encryptedImageData);
                  return;
                }

                if (body && typeof body === "string") {
                  // Skip placeholder messages for undecryptable events
                  if (
                    body.includes("Unable to decrypt") ||
                    body.includes("DecryptionError")
                  ) {
                    console.log(
                      `[Bridge ${bridge}] Poll: skipping undecryptable message in ${botRoomId}`,
                    );
                    continue;
                  }

                  // For QR login commands, skip non-QR text (instruction messages)
                  if (isQRLoginCommand) {
                    const lowerBody = body.toLowerCase();
                    const isQRData =
                      body.match(/^2@[A-Za-z0-9+/=,]+/) ||
                      (body.length > 100 && !body.includes(" "));
                    const isSuccessOrError =
                      lowerBody.includes("successfully logged in") ||
                      lowerBody.includes("logged in as") ||
                      lowerBody.includes("already logged in") ||
                      lowerBody.includes("already connected") ||
                      lowerBody.includes("error") ||
                      lowerBody.includes("failed") ||
                      lowerBody.includes("timed out") ||
                      lowerBody.includes("expired");

                    if (!isQRData && !isSuccessOrError) {
                      console.log(
                        `[Bridge ${bridge}] Poll: skipping non-QR text in ${botRoomId}`,
                      );
                      continue;
                    }
                  }

                  resolved = true;
                  clearTimeout(timeout);
                  cleanup();
                  console.log(
                    `[Matrix] Bridge ${bridge} response (polled from ${botRoomId}):`,
                    body.substring(0, 500),
                  );
                  resolve(body);
                  return;
                }
              }
            }
            console.log(
              `[Bridge ${bridge}] Poll: checked ${botRoomIds.size} rooms (${totalEvents} total events), no response yet`,
            );
          } catch (err) {
            console.warn("[Matrix] Error polling room timeline:", err);
          }
        }, BRIDGE_POLL_INTERVAL);
      });

      // Send the command - use sendEvent to have more control over encryption
      console.log(`[Matrix] Sending bridge command to ${bridge}: ${command}`);

      // Create the event content
      const content = {
        msgtype: "m.text",
        body: command,
      };

      // For bridge rooms, manually encrypt before sending since hasEncryptionStateEvent
      // may return false if room state hasn't synced yet
      try {
        // Force encrypt the message using crypto backend directly
        const eventType = "m.room.message";
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const cryptoBackend = crypto as any;

        if (typeof cryptoBackend.encryptEvent === "function") {
          // Create a minimal event object for encryption
          const MatrixEvent = (await loadSdk()).MatrixEvent;
          const event = new MatrixEvent({
            type: eventType,
            room_id: roomId,
            content,
          });

          console.log(`[Matrix] Manually encrypting event for bridge room...`);
          await cryptoBackend.encryptEvent(event, room);

          // Send the encrypted event
          const encryptedContent = event.getWireContent();
          const encryptedType = event.getWireType();
          console.log(
            `[Matrix] Sending encrypted event type: ${encryptedType}`,
          );
          // Cache plaintext so conversation-view can display it
          cacheSentMessage(roomId, command);
          await client.sendEvent(roomId, encryptedType, encryptedContent);
        } else {
          // Fallback to regular sendMessage
          console.warn(
            `[Matrix] encryptEvent not available, using sendMessage`,
          );
          await client.sendMessage(roomId, content);
        }
      } catch (encryptErr) {
        console.error(`[Matrix] Failed to encrypt/send message:`, encryptErr);
        throw encryptErr;
      }

      return responsePromise;
    },
    [
      client,
      bridge,
      botUserId,
      getOrCreateDMRoom,
      ensureRoomCryptoRegistered,
      loadSdk,
      reconnect,
      waitForRoomWithEncryption,
      forceRegisterRoomCrypto,
    ],
  );

  // Refresh status for this bridge by asking the bridge bot directly
  // This is more reliable than checking room state, which only shows rooms exist
  const refreshStatus = useCallback(async () => {
    if (!client) return;

    try {
      // For iMessage, check Electron API status (not database or room state)
      // iMessage is a local bridge managed by Electron, not a server-side integration
      if (bridge === "imessage") {
        try {
          const electronAPI = (
            window as unknown as {
              electronAPI?: {
                mautrixImessage?: {
                  getStatus: () => Promise<{
                    running: boolean;
                    connected: boolean;
                    error?: string;
                  }>;
                };
              };
            }
          ).electronAPI;

          if (electronAPI?.mautrixImessage) {
            const status = await electronAPI.mautrixImessage.getStatus();
            console.log(
              `[Matrix] iMessage status from Electron: running=${status.running}, connected=${status.connected}`,
            );
            setBridgeStatuses((prev) => ({
              ...prev,
              [bridge]: {
                bridge,
                connected: status.connected,
                error: status.error,
              },
            }));
          } else {
            // Not in Electron - iMessage not available
            console.log("[Matrix] iMessage status: Not in Electron app");
          }
        } catch (err) {
          console.warn(
            "[Matrix] Failed to check iMessage Electron status:",
            err,
          );
        }
        return; // Always return for iMessage - don't use bridge commands
      }

      // For Matrix bridges, send a status command to get the actual login status
      // Different bridges support different commands:
      // - mautrix-whatsapp: "list-logins" shows logged in accounts
      // - mautrix-discord: "ping" returns login status
      // - mautrix-slack: "ping" returns login status
      // - mautrix-signal: "ping" returns login status
      // - mautrix-telegram: "ping" returns login status
      // - mautrix-meta (instagram/messenger): "ping" is NOT supported (returns "Unknown command")
      //   Sending any command during login flow breaks it (bridge treats all messages as credentials)
      // - mautrix-linkedin: "ping" is NOT supported during login flow
      //   The bridge interprets any message as credential input when in login-waiting state
      // - mautrix-googlemessages/googlevoice: "ping" may work but not confirmed
      const bridgesWithPing = ["discord", "slack", "signal", "telegram"];
      const bridgesWithoutPing = ["instagram", "messenger", "linkedin"];

      if (bridgesWithoutPing.includes(bridge)) {
        // These bridges don't support ping reliably.
        // Sending ping during a login flow breaks the flow (bridge interprets it as credentials).
        // Instead, check status by looking at existing room messages from the bot.
        console.log(
          `[Matrix] Skipping ping for ${bridge} (not supported) - checking room state instead`,
        );

        try {
          const botUserId = BRIDGE_BOTS[bridge];
          const rooms = client?.getRooms?.() || [];
          const botRoom = rooms.find((r: any) => {
            const members = r.getJoinedMembers?.() || [];
            return members.some((m: any) => m.userId === botUserId);
          });

          if (botRoom) {
            // Check last message from bot for login status
            const timeline = botRoom.getLiveTimeline?.();
            const events = timeline?.getEvents?.() || [];
            for (let i = events.length - 1; i >= 0; i--) {
              const event = events[i];
              if (
                event.getSender?.() === botUserId &&
                event.getType?.() === "m.room.message"
              ) {
                const body = (event.getContent?.()?.body || "").toLowerCase();
                if (body.includes("logged in as") || body.includes("connected as")) {
                  const usernameMatch = event.getContent?.()?.body?.match(
                    /logged in (?:as |to )?([^\s,.(]+(?:[#@+][^\s,.]+)?)/i,
                  );
                  console.log(`[Matrix] ${bridge} appears connected (from room history)`);
                  setBridgeStatuses((prev) => ({
                    ...prev,
                    [bridge]: { bridge, connected: true, username: usernameMatch?.[1] },
                  }));
                  await updateBridgeStatusInDb(bridge, true);
                  return;
                }
                if (body.includes("not logged in") || body.includes("logged out")) {
                  console.log(`[Matrix] ${bridge} appears disconnected (from room history)`);
                  setBridgeStatuses((prev) => ({
                    ...prev,
                    [bridge]: { bridge, connected: false },
                  }));
                  await updateBridgeStatusInDb(bridge, false);
                  return;
                }
                break; // Only check last bot message
              }
            }
          }

          // If we can't determine from room state, keep current status
          console.log(`[Matrix] ${bridge} status unclear from room state, keeping current status`);
        } catch (err) {
          console.warn(`[Matrix] ${bridge} room state check failed:`, err);
        }
        return;
      }

      const statusCommand =
        bridge === "whatsapp"
          ? "list-logins"
          : bridgesWithPing.includes(bridge)
            ? "ping"
            : "ping";

      console.log(
        `[Matrix] Refreshing ${bridge} status by sending ${statusCommand} command...`,
      );

      try {
        const response = await sendCommand(statusCommand);
        console.log(`[Matrix] ${bridge} ${statusCommand} response:`, response);

        const responseLower = response.toLowerCase();
        let isLoggedIn = false;
        let isNotLoggedIn = false;
        let username: string | undefined;

        if (bridge === "whatsapp") {
          // mautrix-whatsapp list-logins response:
          // - Logged in: "You have 1 login:\n* +1234567890 (...): logged in"
          // - Not logged in: "You have 0 logins" or "No logins"
          isLoggedIn =
            responseLower.includes("logged in") &&
            !responseLower.includes("0 logins") &&
            !responseLower.includes("no logins");
          isNotLoggedIn =
            responseLower.includes("0 logins") ||
            responseLower.includes("no logins") ||
            (responseLower.includes("you have") &&
              !responseLower.includes("logged in"));

          // Extract phone number from response
          const phoneMatch = response.match(/\+\d[\d\s-]+/);
          if (phoneMatch) {
            username = phoneMatch[0].replace(/[\s-]/g, "");
          }
        } else {
          // Parse response for other bridges (ping command)
          // Common patterns:
          // - "Logged in as user#1234" / "Logged in as @user"
          // - "You're not logged in" / "Not logged in"
          // - "Pong!" prefix before status
          isLoggedIn =
            responseLower.includes("logged in as") ||
            responseLower.includes("connected as") ||
            (responseLower.includes("logged in") &&
              !responseLower.includes("not logged in") &&
              !responseLower.includes("n't logged in"));

          isNotLoggedIn =
            responseLower.includes("not logged in") ||
            responseLower.includes("you're not logged") ||
            responseLower.includes("not connected") ||
            responseLower.includes("aren't logged in");

          // Extract username from response
          const usernameMatch =
            response.match(
              /logged in (?:as |to )?([^\s,.(]+(?:[#@+][^\s,.]+)?)/i,
            ) || response.match(/connected (?:as |to )?([^\s,.(]+)/i);
          if (usernameMatch) {
            username = usernameMatch[1].trim();
          }
        }

        if (isLoggedIn && !isNotLoggedIn) {
          console.log(
            `[Matrix] ${bridge} is connected as: ${username || "unknown"}`,
          );
          setBridgeStatuses((prev) => ({
            ...prev,
            [bridge]: { bridge, connected: true, username },
          }));
          await updateBridgeStatusInDb(bridge, true);
        } else if (isNotLoggedIn) {
          console.log(
            `[Matrix] ${bridge} is not logged in (${statusCommand} confirmed)`,
          );
          setBridgeStatuses((prev) => ({
            ...prev,
            [bridge]: { bridge, connected: false },
          }));
          await updateBridgeStatusInDb(bridge, false);
        } else {
          // The bridge bot responded but with an unrecognized message
          // (e.g. "Unknown command" from mautrix-linkedin/slack).
          // If the bot can receive and respond to commands, the bridge
          // is running. Treat as connected unless we saw explicit
          // "not logged in" indicators above.
          console.log(
            `[Matrix] ${bridge} ${statusCommand} response unrecognized, treating as connected (bot is responsive):`,
            response,
          );
          setBridgeStatuses((prev) => ({
            ...prev,
            [bridge]: { bridge, connected: true },
          }));
          await updateBridgeStatusInDb(bridge, true);
        }
      } catch (err) {
        // If command fails, it might be because we can't reach the bot
        // This could mean network issues, encryption issues, or the user isn't logged in
        console.warn(
          `[Matrix] ${bridge} ${statusCommand} command failed:`,
          err,
        );

        // Check if the error message itself indicates login status
        const errorMsg =
          err instanceof Error
            ? err.message.toLowerCase()
            : String(err).toLowerCase();
        if (
          errorMsg.includes("not logged in") ||
          errorMsg.includes("you're not logged")
        ) {
          console.log(
            `[Matrix] ${bridge} is not logged in (from error response)`,
          );
          setBridgeStatuses((prev) => ({
            ...prev,
            [bridge]: { bridge, connected: false },
          }));
          await updateBridgeStatusInDb(bridge, false);
        }
        // For other errors (timeout, network, encryption), leave status unchanged
        // The user's database-stored status will be used instead
      }
    } catch (err) {
      console.error(`[Matrix] Failed to refresh ${bridge} status:`, err);
      // Don't set to disconnected on outer errors - could be transient issues
    }
  }, [client, bridge, sendCommand, setBridgeStatuses]);

  // Set connection status
  const setConnected = useCallback(
    (connected: boolean, username?: string) => {
      console.log(
        `[Matrix] Setting ${bridge} bridge status: connected=${connected}, username=${username}`,
      );
      setBridgeStatuses((prev) => ({
        ...prev,
        [bridge]: { bridge, connected, username },
      }));
      updateBridgeStatusInDb(bridge, connected);
    },
    [bridge, setBridgeStatuses],
  );

  // Disconnect this bridge
  const disconnect = useCallback(async (): Promise<boolean> => {
    if (!client) {
      console.error(
        "[Matrix] Cannot disconnect bridge: not connected to Matrix",
      );
      return false;
    }

    try {
      console.log(`[Matrix] Disconnecting ${bridge} bridge...`);

      // Immediately update UI to show disconnected (before slow operations)
      setConnected(false);

      // Step 1: Try to send logout command to bridge
      // mautrix-discord responds with "Logged out successfully." or similar
      let logoutSuccess = false;
      let logoutResponse = "";
      try {
        logoutResponse = await sendCommand("logout");
        console.log(`[Matrix] ${bridge} logout response:`, logoutResponse);
        // Check if bridge confirmed logout
        // mautrix-discord: "Logged out successfully." or "You're not logged in"
        // mautrix-slack: "Logged out successfully."
        const responseLower = logoutResponse.toLowerCase();
        logoutSuccess =
          responseLower.includes("logged out") ||
          responseLower.includes("successfully") ||
          responseLower.includes("not logged in") || // Already logged out
          responseLower.includes("you're not logged"); // Already logged out

        if (!logoutSuccess && !responseLower.includes("error")) {
          // Unknown response - log it but assume partial success
          console.warn(
            `[Matrix] ${bridge} logout response unclear:`,
            logoutResponse,
          );
          logoutSuccess = true; // Assume it worked if no explicit error
        }
      } catch (err) {
        console.warn(`[Matrix] ${bridge} logout command failed:`, err);
        // If client-side logout fails (e.g., encryption issues), use server-side cleanup
        console.log(`[Matrix] Attempting server-side cleanup for ${bridge}...`);
        try {
          const cleanupResponse = await fetch(
            "/api/matrix/cleanup-orphan-rooms",
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              credentials: "include",
              body: JSON.stringify({ bridgeType: bridge }),
            },
          );
          if (cleanupResponse.ok) {
            const cleanupData = await cleanupResponse.json();
            console.log(`[Matrix] Server-side cleanup result:`, cleanupData);
          }
        } catch (cleanupErr) {
          console.warn(`[Matrix] Server-side cleanup failed:`, cleanupErr);
        }
      }

      // Step 2: Find and leave all rooms associated with this bridge
      // Discord rooms have members like @discord_*:appmeee.com or @discordbot:appmeee.com
      // Slack rooms have @slack_*:appmeee.com or @slackbot:appmeee.com
      // etc.
      const bridgeUserPattern =
        bridge === "imessage"
          ? /^@imessage[_-]/i
          : new RegExp(`^@${bridge}[_-]`, "i");
      const bridgeBotPattern = new RegExp(`^@${bridge}bot:`, "i");

      const allRooms = client.getRooms();
      const bridgeRooms: string[] = [];

      for (const room of allRooms) {
        const members = room.getJoinedMembers();
        const memberIds = members.map((m: { userId: string }) => m.userId);

        // Check if any member is a bridge puppet or the bridge bot
        const hasBridgeUser = memberIds.some(
          (id: string) =>
            bridgeUserPattern.test(id) || bridgeBotPattern.test(id),
        );

        if (hasBridgeUser) {
          bridgeRooms.push(room.roomId);
        }
      }

      console.log(
        `[Matrix] Found ${bridgeRooms.length} ${bridge} rooms to leave:`,
        bridgeRooms,
      );

      // Step 3: Leave all bridge rooms in parallel (much faster)
      console.log(
        `[Matrix] Leaving ${bridgeRooms.length} ${bridge} rooms in parallel...`,
      );
      await Promise.all(
        bridgeRooms.map(async (roomId) => {
          try {
            await client.leave(roomId);
            // Also forget the room to remove it from client state
            try {
              await client.forget(roomId);
            } catch {
              // forget may fail if room is already gone, that's ok
            }
          } catch (err) {
            console.warn(`[Matrix] Failed to leave room ${roomId}:`, err);
          }
        }),
      );

      // Step 4: ALWAYS clean up database records (MatrixRoomMapping, Messages, etc.)
      // This ensures no orphan data remains after disconnect
      if (bridgeRooms.length > 0) {
        console.log(
          `[Matrix] Cleaning up database records for ${bridgeRooms.length} ${bridge} rooms...`,
        );
        try {
          const cleanupResponse = await fetch(
            "/api/matrix/cleanup-orphan-rooms",
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              credentials: "include",
              body: JSON.stringify({
                bridgeType: bridge,
                roomIds: bridgeRooms,
              }),
            },
          );
          if (cleanupResponse.ok) {
            const result = await cleanupResponse.json();
            console.log(`[Matrix] Database cleanup result:`, result);
          }
        } catch (serverErr) {
          console.warn(`[Matrix] Database cleanup failed:`, serverErr);
        }
      }

      // Step 5: Update database to clear bridge status (UI already updated)
      await updateBridgeStatusInDb(bridge, false);

      console.log(
        `[Matrix] ${bridge} bridge disconnected successfully, left ${bridgeRooms.length} rooms`,
      );
      return true;
    } catch (err) {
      console.error(`[Matrix] Failed to disconnect ${bridge}:`, err);
      setConnected(false);
      return false;
    }
  }, [client, bridge, sendCommand, setConnected]);

  // Create DM room with this bridge's bot
  const createDM = useCallback(async (): Promise<string> => {
    if (!client) throw new Error("Not connected to Matrix");
    return getOrCreateDMRoom(botUserId);
  }, [client, botUserId, getOrCreateDMRoom]);

  // Recreate bridge room (leave old encrypted one, create new unencrypted one)
  const recreateRoom = useCallback(async (): Promise<string> => {
    if (!client) throw new Error("Not connected to Matrix");

    console.log(`[Matrix] Recreating ${bridge} bridge room (unencrypted)...`);

    // Find and leave existing room with this bot
    const existingRooms = client.getRooms();
    for (const room of existingRooms) {
      const members = room.getJoinedMembers();
      if (members.some((m: { userId: string }) => m.userId === botUserId)) {
        console.log(`[Matrix] Leaving old ${bridge} room: ${room.roomId}`);
        try {
          await client.leave(room.roomId);
        } catch (err) {
          console.error(`[Matrix] Failed to leave old room:`, err);
        }
      }
    }

    await new Promise((resolve) => setTimeout(resolve, 500));

    // Create new UNENCRYPTED room
    const sdk = await loadSdk();
    const result = await client.createRoom({
      is_direct: true,
      invite: [botUserId],
      preset: sdk.Preset.TrustedPrivateChat,
    });

    console.log(
      `[Matrix] Created new UNENCRYPTED ${bridge} room: ${result.room_id}`,
    );
    return result.room_id;
  }, [client, bridge, botUserId, loadSdk]);

  return useMemo(
    () => ({
      status,
      capabilities,
      sendCommand,
      refreshStatus,
      setConnected,
      disconnect,
      createDM,
      recreateRoom,
    }),
    [
      status,
      capabilities,
      sendCommand,
      refreshStatus,
      setConnected,
      disconnect,
      createDM,
      recreateRoom,
    ],
  );
}

// Helper to update bridge status in database
async function updateBridgeStatusInDb(
  bridge: BridgeType,
  connected: boolean,
  error?: string,
): Promise<void> {
  try {
    await fetch("/api/matrix/bridge-status", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({
        bridge,
        status: connected ? "CONNECTED" : "DISCONNECTED",
        error,
      }),
    });
  } catch (err) {
    console.error("[Matrix] Failed to update bridge status:", err);
  }
}
