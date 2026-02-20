/**
 * Room Key Request Helper for Matrix E2EE
 *
 * Handles the case when:
 * 1. PerSessionKeyBackupDownloader returns M_NOT_FOUND (keys not in backup)
 * 2. Decryption fails and we need to request keys from bridge bots
 *
 * Solution:
 * - Track decryption failures with session info
 * - Request keys from sender devices (mautrix bridges with allow_key_sharing: true)
 * - Retry decryption when new room keys arrive
 */

import type { MatrixClient } from "../types";
import { createDebugLogger } from "@/lib/debug";

const log = createDebugLogger("KeyRequestHelper");

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type CryptoApi = any;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type MatrixEvent = any;

/**
 * Information about a decryption failure
 */
export interface DecryptionFailureInfo {
  eventId: string;
  roomId: string;
  sender: string;
  sessionId?: string;
  senderKey?: string;
  timestamp: number;
  retryCount: number;
}

/**
 * Callback for when an event is successfully decrypted after retry
 */
export type OnDecryptedCallback = (event: MatrixEvent) => Promise<void>;

/**
 * Key Request Helper class
 * Manages decryption failure recovery by requesting keys from other devices
 */
export class KeyRequestHelper {
  private client: MatrixClient | null = null;
  private failures: Map<string, DecryptionFailureInfo> = new Map();
  private onDecrypted: OnDecryptedCallback | null = null;
  private retryInterval: NodeJS.Timeout | null = null;
  private isProcessingRetries = false;

  // Configuration
  private readonly MAX_RETRIES = 20;
  private readonly RETRY_INTERVAL_MS = 15000; // 15 seconds
  private readonly MAX_FAILURE_AGE_MS = 30 * 60 * 1000; // 30 minutes
  private readonly MAX_FAILURES_TRACKED = 200;

  /**
   * Initialize the helper with a Matrix client
   */
  initialize(client: MatrixClient, onDecrypted?: OnDecryptedCallback): void {
    this.client = client;
    this.onDecrypted = onDecrypted || null;

    // Start periodic retry processing
    this.startRetryLoop();

    log.log("Initialized key request helper");
  }

  /**
   * Clean up resources
   */
  destroy(): void {
    if (this.retryInterval) {
      clearInterval(this.retryInterval);
      this.retryInterval = null;
    }
    this.client = null;
    this.failures.clear();
    this.onDecrypted = null;
    log.log("Destroyed key request helper");
  }

  /**
   * Handle a decryption failure
   * Extracts session info and attempts to request keys
   */
  async handleDecryptionFailure(event: MatrixEvent): Promise<void> {
    if (!this.client) {
      log.warn("Client not initialized, cannot handle decryption failure");
      return;
    }

    const eventId = event.getId?.();
    const roomId = event.getRoomId?.();
    const sender = event.getSender?.();

    if (!eventId || !roomId) {
      log.warn("Event missing ID or room ID");
      return;
    }

    // Check if already tracking this failure
    if (this.failures.has(eventId)) {
      const existing = this.failures.get(eventId)!;
      if (existing.retryCount >= this.MAX_RETRIES) {
        log.log(`Max retries reached for event ${eventId.substring(0, 20)}...`);
        return;
      }
      existing.retryCount++;
      existing.timestamp = Date.now();
    } else {
      // Extract session info from the encrypted event content
      const wireContent = event.getWireContent?.() || event.event?.content;
      const sessionId = wireContent?.session_id;
      const senderKey = wireContent?.sender_key;

      const failureInfo: DecryptionFailureInfo = {
        eventId,
        roomId,
        sender: sender || "",
        sessionId,
        senderKey,
        timestamp: Date.now(),
        retryCount: 0,
      };

      this.failures.set(eventId, failureInfo);

      // Log first 5 failures for debugging
      if (this.failures.size <= 5) {
        log.log("Tracking decryption failure:", {
          eventId: eventId.substring(0, 30) + "...",
          roomId: roomId.substring(0, 30) + "...",
          sender,
          sessionId: sessionId?.substring(0, 20) + "...",
          hasSessionInfo: !!sessionId && !!senderKey,
        });
      }

      // Enforce max tracked failures
      if (this.failures.size > this.MAX_FAILURES_TRACKED) {
        this.cleanupOldFailures();
      }
    }

    // Attempt to request keys
    await this.requestKeysForEvent(eventId);
  }

  /**
   * Request keys for a specific failed event
   */
  private async requestKeysForEvent(eventId: string): Promise<void> {
    const failure = this.failures.get(eventId);
    if (!failure || !this.client) return;

    const crypto = this.client.getCrypto?.();
    if (!crypto) {
      log.warn("Crypto not available");
      return;
    }

    try {
      // First, try to restore from key backup
      await this.tryRestoreFromBackup(crypto);

      // Trust the sender's devices
      if (failure.sender) {
        await this.ensureSenderDevicesTrusted(crypto, failure.sender);
      }

      // Also trust bridge bots in this room — they hold the Megolm session keys
      // that we need. The sender is often a ghost user (e.g. @discord_123:server)
      // but the bridge bot (e.g. @discordbot:server) is the one sharing keys.
      await this.trustBridgeBotsInRoom(crypto, failure.roomId);
    } catch (error) {
      log.warn("Failed to request keys:", (error as Error).message);
    }
  }

  /**
   * Find and trust bridge bot devices in a specific room
   */
  private async trustBridgeBotsInRoom(
    crypto: CryptoApi,
    roomId: string,
  ): Promise<void> {
    if (!this.client) return;

    const room = this.client.getRoom?.(roomId);
    if (!room) return;

    const bridgeBotPatterns = [
      /^@(whatsapp|discord|slack|signal|telegram|imessage|gmessages|gvoice|linkedin)bot:/i,
      /^@mautrix-/i,
    ];

    const members = room.getJoinedMembers?.() || [];
    for (const member of members) {
      if (bridgeBotPatterns.some((p) => p.test(member.userId))) {
        await this.ensureSenderDevicesTrusted(crypto, member.userId);
      }
    }
  }

  /**
   * Try to restore session keys from backup
   */
  private async tryRestoreFromBackup(crypto: CryptoApi): Promise<boolean> {
    try {
      // Check if backup is available
      const backupInfo = await crypto.checkKeyBackupAndEnable?.();
      if (!backupInfo) {
        log.log("No key backup available");
        return false;
      }

      // Attempt to restore
      log.log("Attempting key backup restore...");
      await crypto.restoreKeyBackup?.();
      log.log("Key backup restore completed");
      return true;
    } catch (error) {
      // M_NOT_FOUND is expected when keys aren't in backup
      const errMsg = (error as Error).message || "";
      if (!errMsg.includes("M_NOT_FOUND")) {
        log.warn("Key backup restore failed:", errMsg);
      }
      return false;
    }
  }

  /**
   * Ensure sender's devices are trusted so they can share keys with us
   */
  private async ensureSenderDevicesTrusted(
    crypto: CryptoApi,
    senderId: string,
  ): Promise<void> {
    try {
      const deviceInfo = await crypto.getUserDeviceInfo?.([senderId], true);
      const senderDevices = deviceInfo?.get(senderId);

      if (!senderDevices || senderDevices.size === 0) {
        log.log(`No devices found for ${senderId}`);
        return;
      }

      for (const [deviceId] of senderDevices) {
        const status = await crypto.getDeviceVerificationStatus?.(
          senderId,
          deviceId,
        );
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const isVerified =
          status?.locallyVerified ||
          (status as any)?.localVerified ||
          status?.crossSigningVerified;

        if (!isVerified) {
          log.log(`Trusting device ${deviceId} for ${senderId}...`);
          await crypto.setDeviceVerified?.(senderId, deviceId);
        }
      }
    } catch (error) {
      log.warn(
        `Failed to trust devices for ${senderId}:`,
        (error as Error).message,
      );
    }
  }

  /**
   * Called when a room key is received (via m.room_key to-device event)
   * Triggers retry of affected failed decryptions
   */
  async onRoomKeyReceived(sessionId: string, roomId: string): Promise<void> {
    log.log("Room key received:", {
      sessionId: sessionId.substring(0, 20) + "...",
      roomId: roomId.substring(0, 20) + "...",
    });

    // Find failures that might be resolved by this key
    const affectedFailures: DecryptionFailureInfo[] = [];
    for (const failure of this.failures.values()) {
      if (
        failure.roomId === roomId &&
        (failure.sessionId === sessionId || !failure.sessionId)
      ) {
        affectedFailures.push(failure);
      }
    }

    if (affectedFailures.length > 0) {
      log.log(`Found ${affectedFailures.length} failures that may be resolved`);
      await this.retryDecryptions(affectedFailures);
    }
  }

  /**
   * Retry decryption for specific failures
   */
  private async retryDecryptions(
    failures: DecryptionFailureInfo[],
  ): Promise<void> {
    if (!this.client) return;

    for (const failure of failures) {
      try {
        const room = this.client.getRoom?.(failure.roomId);
        if (!room) continue;

        // Get the event from the room's timeline
        const timeline = room.getLiveTimeline?.()?.getEvents?.() || [];
        const event = timeline.find(
          (e: MatrixEvent) => e.getId?.() === failure.eventId,
        );

        if (!event) continue;

        // Check if still a decryption failure
        if (!event.isDecryptionFailure?.()) {
          // Successfully decrypted!
          log.log(`Event ${failure.eventId.substring(0, 20)}... now decrypted`);
          this.failures.delete(failure.eventId);

          // Notify callback
          if (this.onDecrypted) {
            await this.onDecrypted(event);
          }
          continue;
        }

        // Try to decrypt again
        // The SDK may retry automatically, but we can help by ensuring the event is "refreshed"
        if (event.attemptDecryption) {
          const crypto = this.client.getCrypto?.();
          if (crypto) {
            await event.attemptDecryption(crypto);

            if (!event.isDecryptionFailure?.()) {
              log.log(
                `Event ${failure.eventId.substring(0, 20)}... decrypted after retry`,
              );
              this.failures.delete(failure.eventId);

              if (this.onDecrypted) {
                await this.onDecrypted(event);
              }
            }
          }
        }
      } catch (error) {
        log.warn(
          `Retry failed for ${failure.eventId.substring(0, 20)}...:`,
          (error as Error).message,
        );
      }
    }
  }

  /**
   * Start the periodic retry loop
   */
  private startRetryLoop(): void {
    if (this.retryInterval) return;

    this.retryInterval = setInterval(async () => {
      if (this.isProcessingRetries || this.failures.size === 0) return;

      this.isProcessingRetries = true;
      try {
        await this.processRetries();
      } finally {
        this.isProcessingRetries = false;
      }
    }, this.RETRY_INTERVAL_MS);
  }

  /**
   * Process pending retries
   */
  private async processRetries(): Promise<void> {
    if (!this.client || this.failures.size === 0) return;

    const crypto = this.client.getCrypto?.();
    if (!crypto) return;

    // First, try to restore from backup (might have new keys)
    await this.tryRestoreFromBackup(crypto);

    // Get failures that haven't reached max retries
    const retryable: DecryptionFailureInfo[] = [];
    for (const failure of this.failures.values()) {
      if (failure.retryCount < this.MAX_RETRIES) {
        retryable.push(failure);
      }
    }

    if (retryable.length > 0) {
      log.log(`Processing ${retryable.length} pending decryption retries...`);
      await this.retryDecryptions(retryable);
    }

    // Cleanup old failures
    this.cleanupOldFailures();
  }

  /**
   * Clean up old failures that are past the age limit
   */
  private cleanupOldFailures(): void {
    const now = Date.now();
    const toRemove: string[] = [];

    for (const [eventId, failure] of this.failures.entries()) {
      if (now - failure.timestamp > this.MAX_FAILURE_AGE_MS) {
        toRemove.push(eventId);
      }
    }

    for (const eventId of toRemove) {
      this.failures.delete(eventId);
    }

    if (toRemove.length > 0) {
      log.log(`Cleaned up ${toRemove.length} old decryption failures`);
    }
  }

  /**
   * Retry decryption for all failed events in a specific room.
   * Called when a conversation is opened to give the SDK another chance.
   */
  async retryDecryptionForRoom(roomId: string): Promise<number> {
    if (!this.client) return 0;

    const crypto = this.client.getCrypto?.();
    if (!crypto) return 0;

    const room = this.client.getRoom?.(roomId);
    if (!room) return 0;

    // First, ensure bridge bots are trusted
    await this.trustBridgeBotsInRoom(crypto, roomId);

    // Try key backup restore
    await this.tryRestoreFromBackup(crypto);

    // Find all encrypted events in the timeline that failed to decrypt
    const timeline = room.getLiveTimeline?.()?.getEvents?.() || [];
    const failedEvents = timeline.filter(
      (e: MatrixEvent) =>
        e.isDecryptionFailure?.() ||
        (e.isEncrypted?.() && !e.getContent?.()?.body && !e.getClearContent?.()?.body),
    );

    if (failedEvents.length === 0) return 0;

    log.log(`Retrying decryption for ${failedEvents.length} events in room ${roomId.substring(0, 20)}...`);

    let decryptedCount = 0;
    for (const event of failedEvents) {
      try {
        if (event.attemptDecryption) {
          await event.attemptDecryption(crypto);
          // Check both getContent and getClearContent — some SDK versions
          // return decrypted content through getClearContent only
          const hasContent =
            event.getContent?.()?.body || event.getClearContent?.()?.body;
          if (!event.isDecryptionFailure?.() && hasContent) {
            decryptedCount++;
            const eventId = event.getId?.();
            if (eventId) this.failures.delete(eventId);
            if (this.onDecrypted) {
              await this.onDecrypted(event);
            }
          }
        }
      } catch {
        // Ignore individual retry failures
      }
    }

    if (decryptedCount > 0) {
      log.log(`Successfully decrypted ${decryptedCount}/${failedEvents.length} events in room`);
    }

    return decryptedCount;
  }

  /**
   * Get statistics about tracked failures
   */
  getStats(): { total: number; byRoom: Record<string, number> } {
    const byRoom: Record<string, number> = {};
    for (const failure of this.failures.values()) {
      byRoom[failure.roomId] = (byRoom[failure.roomId] || 0) + 1;
    }
    return { total: this.failures.size, byRoom };
  }
}

// Singleton instance
let keyRequestHelper: KeyRequestHelper | null = null;

/**
 * Get or create the key request helper singleton
 */
export function getKeyRequestHelper(): KeyRequestHelper {
  if (!keyRequestHelper) {
    keyRequestHelper = new KeyRequestHelper();
  }
  return keyRequestHelper;
}

/**
 * Destroy the key request helper singleton
 */
export function destroyKeyRequestHelper(): void {
  if (keyRequestHelper) {
    keyRequestHelper.destroy();
    keyRequestHelper = null;
  }
}
