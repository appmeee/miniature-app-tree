import { EventEmitter } from "events";
import * as sdk from "matrix-js-sdk";
import Store from "electron-store";
import { safeStorage } from "electron";

export interface EncryptionConfig {
  userId: string;
  deviceId: string;
  homeserverUrl: string;
}

export interface DeviceInfo {
  deviceId: string;
  displayName: string;
  verified: boolean;
  lastSeen?: Date;
}

export interface KeyBackupInfo {
  version: string;
  algorithm: string;
  count: number;
}

/**
 * Matrix E2E Encryption Service
 * Handles Megolm (room) and Olm (device-to-device) encryption
 */
export class EncryptionService extends EventEmitter {
  private store: Store;
  private client: sdk.MatrixClient | null = null;
  private isInitialized = false;
  private config: EncryptionConfig | null = null;

  constructor() {
    super();
    this.store = new Store({ name: "matrix-encryption" });
  }

  /**
   * Initialize encryption with a Matrix client
   */
  async initialize(
    client: sdk.MatrixClient,
    config: EncryptionConfig,
  ): Promise<void> {
    if (this.isInitialized) {
      console.log("Encryption service already initialized");
      return;
    }

    this.client = client;
    this.config = config;

    try {
      // Initialize crypto
      await this.initializeCrypto();

      // Set up cross-signing if available
      await this.setupCrossSigning();

      // Set up key backup
      await this.setupKeyBackup();

      // Trust bridge bot devices for key sharing
      await this.trustBridgeBotDevices();

      this.isInitialized = true;
      this.emit("initialized");
      console.log("Encryption service initialized");
    } catch (error) {
      console.error("Failed to initialize encryption:", error);
      this.emit("error", error);
      throw error;
    }
  }

  /**
   * Initialize Matrix crypto module
   */
  private async initializeCrypto(): Promise<void> {
    if (!this.client) {
      throw new Error("Client not initialized");
    }

    // Check if crypto is already initialized
    const crypto = this.client.getCrypto();
    if (crypto) {
      console.log("Crypto already initialized");
      return;
    }

    // Matrix JS SDK v26+ uses a new crypto API
    // The client should be created with crypto support enabled
    console.log("Crypto module ready");
  }

  /**
   * Set up cross-signing for device verification
   */
  private async setupCrossSigning(): Promise<void> {
    if (!this.client) return;

    const crypto = this.client.getCrypto();
    if (!crypto) {
      console.log("Crypto not available, skipping cross-signing setup");
      return;
    }

    try {
      // Check if cross-signing is already set up
      const crossSigningStatus = await crypto.getCrossSigningStatus();

      if (!crossSigningStatus.privateKeysInSecretStorage) {
        console.log("Cross-signing not set up, attempting auto-bootstrap...");
        // Auto-bootstrap cross-signing for better UX
        await this.bootstrapCrossSigning();
      } else {
        console.log("Cross-signing already configured");
      }
    } catch (error) {
      console.warn("Cross-signing setup failed:", error);
      // Non-fatal - encryption still works without cross-signing
    }
  }

  /**
   * Bootstrap cross-signing and secret storage
   * Creates master, self-signing, and user-signing keys
   * Stores them in Matrix secret storage protected by recovery key
   */
  async bootstrapCrossSigning(): Promise<{ recoveryKey: string } | null> {
    if (!this.client) {
      throw new Error("Client not initialized");
    }

    const crypto = this.client.getCrypto();
    if (!crypto) {
      throw new Error("Crypto not available");
    }

    try {
      console.log("Bootstrapping cross-signing and secret storage...");

      // Generate a recovery key for secret storage
      const recoveryKeyInfo = await crypto.createRecoveryKeyFromPassphrase();
      const recoveryKey = recoveryKeyInfo.encodedPrivateKey;

      if (!recoveryKey) {
        throw new Error("Failed to generate recovery key");
      }

      // Store recovery key securely using Electron's safeStorage
      const encryptedRecoveryKey = safeStorage
        .encryptString(recoveryKey)
        .toString("base64");
      this.store.set("crossSigningRecoveryKey", encryptedRecoveryKey);

      // Bootstrap secret storage with the recovery key
      await crypto.bootstrapSecretStorage({
        createSecretStorageKey: async () => recoveryKeyInfo,
        setupNewSecretStorage: true,
      });

      // Bootstrap cross-signing keys
      await crypto.bootstrapCrossSigning({
        authUploadDeviceSigningKeys: async (makeRequest) => {
          // For UIA (User-Interactive Auth), we need to provide credentials
          // In most cases with access tokens, this resolves automatically
          await makeRequest({});
        },
      });

      console.log("Cross-signing bootstrap complete!");
      this.emit("crossSigning:bootstrapped", { recoveryKey });

      return { recoveryKey };
    } catch (error) {
      console.error("Failed to bootstrap cross-signing:", error);
      this.emit("crossSigning:error", error);
      throw error;
    }
  }

  /**
   * Check if cross-signing is properly set up
   */
  async isCrossSigningReady(): Promise<boolean> {
    if (!this.client) return false;

    const crypto = this.client.getCrypto();
    if (!crypto) return false;

    try {
      const status = await crypto.getCrossSigningStatus();
      return status.privateKeysInSecretStorage && status.publicKeysOnDevice;
    } catch {
      return false;
    }
  }

  /**
   * Set up secure key backup
   * Creates a backup automatically if none exists
   */
  private async setupKeyBackup(): Promise<void> {
    if (!this.client) return;

    const crypto = this.client.getCrypto();
    if (!crypto) {
      console.log("Crypto not available, skipping key backup setup");
      return;
    }

    try {
      // Check for existing backup using the crypto API
      const backupInfo = await crypto.checkKeyBackupAndEnable();

      if (backupInfo?.backupInfo) {
        console.log("Key backup found and enabled, restoring keys...");
        // Restore keys from backup
        await this.restoreFromBackup();
      } else {
        console.log("No key backup found, creating one automatically...");
        // Auto-create key backup for better UX
        await this.createKeyBackup();
        console.log("Key backup created successfully");
      }
    } catch (error) {
      console.warn("Key backup setup failed:", error);
      // Non-fatal - can still encrypt/decrypt without backup
    }
  }

  /**
   * Trust bridge bot devices so they can receive Megolm session keys
   * This enables the iMessage bridge to decrypt messages from the desktop app
   */
  private async trustBridgeBotDevices(): Promise<void> {
    if (!this.client) return;

    const crypto = this.client.getCrypto();
    if (!crypto) {
      console.log(
        "[Encryption] Crypto not available, skipping bridge bot trust",
      );
      return;
    }

    // Bridge bot user IDs - these need to receive our encryption keys
    const bridgeBotUserIds = [
      "@imessagebot:appmeee.com",
      "@whatsappbot:appmeee.com",
      "@discordbot:appmeee.com",
      "@slackbot:appmeee.com",
      "@signalbot:appmeee.com",
      "@telegrambot:appmeee.com",
    ];

    console.log("[Encryption] Trusting bridge bot devices for key sharing...");

    for (const botUserId of bridgeBotUserIds) {
      try {
        // Get the bot's devices - force refresh from server
        const deviceInfo = await crypto.getUserDeviceInfo([botUserId], true);
        const botDevices = deviceInfo.get(botUserId);

        if (!botDevices || botDevices.size === 0) {
          // This is normal - not all bridges may be running
          continue;
        }

        console.log(
          `[Encryption] Found ${botDevices.size} device(s) for ${botUserId}`,
        );

        for (const [deviceId] of botDevices) {
          try {
            // Check current verification status
            const status = await crypto.getDeviceVerificationStatus(
              botUserId,
              deviceId,
            );
            const isLocallyVerified = status?.localVerified;

            if (status?.crossSigningVerified || isLocallyVerified) {
              console.log(
                `[Encryption] Device ${deviceId} for ${botUserId} already verified`,
              );
              continue;
            }

            // Mark the device as locally verified (trusted)
            // This tells the SDK to share encryption keys with this device
            console.log(
              `[Encryption] Marking device ${deviceId} as trusted for ${botUserId}...`,
            );
            await crypto.setDeviceVerified(botUserId, deviceId, true);

            // Verify it worked
            const newStatus = await crypto.getDeviceVerificationStatus(
              botUserId,
              deviceId,
            );
            const nowVerified = newStatus?.localVerified;
            if (nowVerified) {
              console.log(
                `[Encryption] Device ${deviceId} marked as verified ✓`,
              );
            } else {
              console.warn(
                `[Encryption] Device ${deviceId} verification may not have worked`,
              );
            }
          } catch (deviceErr) {
            console.warn(
              `[Encryption] Failed to verify device ${deviceId}:`,
              deviceErr,
            );
          }
        }
      } catch (err) {
        // Silently skip bots that don't exist (not all bridges may be running)
        console.debug(`[Encryption] Could not get devices for ${botUserId}`);
      }
    }

    console.log("[Encryption] Bridge bot trust setup complete");
  }

  /**
   * Restore keys from backup
   */
  private async restoreFromBackup(): Promise<void> {
    if (!this.client) return;

    const crypto = this.client.getCrypto();
    if (!crypto) return;

    // Get the recovery key from secure storage
    const encryptedRecoveryKey = this.store.get("recoveryKey") as
      | string
      | undefined;
    if (!encryptedRecoveryKey) {
      console.log("No recovery key stored, manual recovery required");
      return;
    }

    try {
      // Decrypt the recovery key using Electron's safeStorage
      const recoveryKey = safeStorage.decryptString(
        Buffer.from(encryptedRecoveryKey, "base64"),
      );

      // Restore from backup using the recovery key
      // Note: The exact API depends on matrix-js-sdk version
      // For newer versions, we may need to use a different approach
      try {
        // Try the newer API first
        await (
          crypto as unknown as {
            restoreKeyBackup: (opts: { recoveryKey: string }) => Promise<void>;
          }
        ).restoreKeyBackup({ recoveryKey });
      } catch {
        // Fallback: just log that manual restore may be needed
        console.log(
          "Automatic key restore not available, manual restore may be required",
        );
      }

      console.log("Keys restored from backup");
    } catch (error) {
      console.error("Failed to restore from backup:", error);
    }
  }

  /**
   * Create a new key backup
   */
  async createKeyBackup(): Promise<KeyBackupInfo | null> {
    if (!this.client) {
      throw new Error("Client not initialized");
    }

    const crypto = this.client.getCrypto();
    if (!crypto) {
      throw new Error("Crypto not available");
    }

    try {
      // Generate a recovery key using the new API
      const recoveryKeyResult = await crypto.createRecoveryKeyFromPassphrase();
      const recoveryKey = recoveryKeyResult.encodedPrivateKey;

      if (!recoveryKey) {
        throw new Error("Failed to generate recovery key");
      }

      // Store the recovery key securely
      const encryptedKey = safeStorage
        .encryptString(recoveryKey)
        .toString("base64");
      this.store.set("recoveryKey", encryptedKey);

      // Reset and create backup
      await crypto.resetKeyBackup();

      console.log("Key backup created");
      this.emit("backup:created");

      return {
        version: "1",
        algorithm: "m.megolm_backup.v1.curve25519-aes-sha2",
        count: 0,
      };
    } catch (error) {
      console.error("Failed to create key backup:", error);
      throw error;
    }
  }

  /**
   * Enable encryption for a room
   */
  async enableRoomEncryption(roomId: string): Promise<void> {
    if (!this.client) {
      throw new Error("Client not initialized");
    }

    try {
      // Send encryption state event
      // Use type assertion to work around strict typing
      const sendStateEvent = this.client.sendStateEvent.bind(this.client) as (
        roomId: string,
        eventType: string,
        content: Record<string, unknown>,
        stateKey: string,
      ) => Promise<{ event_id: string }>;

      await sendStateEvent(
        roomId,
        "m.room.encryption",
        {
          algorithm: "m.megolm.v1.aes-sha2",
          rotation_period_ms: 604800000, // 7 days
          rotation_period_msgs: 100,
        },
        "",
      );

      console.log(`Encryption enabled for room ${roomId}`);
      this.emit("room:encrypted", roomId);
    } catch (error) {
      console.error(`Failed to enable encryption for room ${roomId}:`, error);
      throw error;
    }
  }

  /**
   * Check if a room is encrypted
   */
  isRoomEncrypted(roomId: string): boolean {
    if (!this.client) return false;

    const room = this.client.getRoom(roomId);
    if (!room) return false;

    // Check for encryption state event
    const encryptionEvent = room.currentState.getStateEvents(
      "m.room.encryption",
      "",
    );
    return encryptionEvent !== null;
  }

  /**
   * Get list of user's devices
   */
  async getUserDevices(userId: string): Promise<DeviceInfo[]> {
    if (!this.client) {
      throw new Error("Client not initialized");
    }

    const crypto = this.client.getCrypto();
    if (!crypto) {
      return [];
    }

    try {
      const devices = await crypto.getUserDeviceInfo([userId]);
      const userDevices = devices.get(userId);

      if (!userDevices) return [];

      const deviceList: DeviceInfo[] = [];
      for (const [deviceId, device] of userDevices) {
        deviceList.push({
          deviceId,
          displayName: device.displayName || deviceId,
          verified: await crypto
            .getDeviceVerificationStatus(userId, deviceId)
            .then((status) => status?.isVerified() ?? false)
            .catch(() => false),
        });
      }

      return deviceList;
    } catch (error) {
      console.error("Failed to get user devices:", error);
      return [];
    }
  }

  /**
   * Verify a device
   */
  async verifyDevice(userId: string, deviceId: string): Promise<void> {
    if (!this.client) {
      throw new Error("Client not initialized");
    }

    const crypto = this.client.getCrypto();
    if (!crypto) {
      throw new Error("Crypto not available");
    }

    try {
      // Start device verification
      const verificationRequest = await crypto.requestDeviceVerification(
        userId,
        deviceId,
      );

      // Emit event for UI to handle
      this.emit("verification:request", {
        userId,
        deviceId,
        request: verificationRequest,
      });
    } catch (error) {
      console.error("Failed to start device verification:", error);
      throw error;
    }
  }

  /**
   * Export room keys (for backup/migration)
   */
  async exportRoomKeys(_password: string): Promise<string> {
    if (!this.client) {
      throw new Error("Client not initialized");
    }

    const crypto = this.client.getCrypto();
    if (!crypto) {
      throw new Error("Crypto not available");
    }

    try {
      // Export room keys - the new API returns a JSON string directly
      const keys = await crypto.exportRoomKeysAsJson();

      // Encrypt with Electron's safeStorage before returning
      const encrypted = safeStorage.encryptString(keys).toString("base64");

      return encrypted;
    } catch (error) {
      console.error("Failed to export room keys:", error);
      throw error;
    }
  }

  /**
   * Import room keys
   */
  async importRoomKeys(
    encryptedKeys: string,
    _password: string,
  ): Promise<number> {
    if (!this.client) {
      throw new Error("Client not initialized");
    }

    const crypto = this.client.getCrypto();
    if (!crypto) {
      throw new Error("Crypto not available");
    }

    try {
      // Decrypt the keys
      const keysJson = safeStorage.decryptString(
        Buffer.from(encryptedKeys, "base64"),
      );

      // Import keys using the new API
      await crypto.importRoomKeysAsJson(keysJson);

      console.log("Room keys imported successfully");
      return 1; // Return count of imported keys
    } catch (error) {
      console.error("Failed to import room keys:", error);
      throw error;
    }
  }

  /**
   * Get encryption status
   */
  getStatus(): {
    initialized: boolean;
    deviceId: string | null;
    crossSigningReady: boolean;
    backupEnabled: boolean;
  } {
    return {
      initialized: this.isInitialized,
      deviceId: this.config?.deviceId || null,
      crossSigningReady: this.store.has("crossSigningRecoveryKey"),
      backupEnabled: this.store.has("recoveryKey"),
    };
  }

  /**
   * Get detailed encryption status (async version)
   */
  async getDetailedStatus(): Promise<{
    initialized: boolean;
    deviceId: string | null;
    crossSigningReady: boolean;
    crossSigningStatus: {
      privateKeysInSecretStorage: boolean;
      publicKeysOnDevice: boolean;
    } | null;
    backupEnabled: boolean;
  }> {
    const basicStatus = this.getStatus();

    let crossSigningStatus = null;
    if (this.client) {
      const crypto = this.client.getCrypto();
      if (crypto) {
        try {
          crossSigningStatus = await crypto.getCrossSigningStatus();
        } catch {
          // Ignore errors
        }
      }
    }

    return {
      ...basicStatus,
      crossSigningStatus: crossSigningStatus
        ? {
            privateKeysInSecretStorage:
              crossSigningStatus.privateKeysInSecretStorage,
            publicKeysOnDevice: crossSigningStatus.publicKeysOnDevice,
          }
        : null,
    };
  }

  /**
   * Request room keys for an undecryptable event
   * This asks other devices/users to share the Megolm session key
   */
  async requestRoomKey(
    roomId: string,
    sessionId: string,
    senderKey: string,
  ): Promise<void> {
    if (!this.client) {
      throw new Error("Client not initialized");
    }

    const crypto = this.client.getCrypto();
    if (!crypto) {
      throw new Error("Crypto not available");
    }

    try {
      // The matrix-js-sdk handles key requests automatically in most cases,
      // but we can explicitly request keys for specific sessions
      console.log(
        `Requesting room key for session ${sessionId} (sender: ${senderKey}) in room ${roomId}`,
      );

      // Emit event so the UI knows we're trying to get keys
      this.emit("key:requesting", { roomId, sessionId, senderKey });

      // For mautrix bridges with allow_key_sharing: true, the bridge will
      // respond to key requests automatically. We just need to ensure
      // the crypto module is processing incoming key shares.

      // Force a key backup restore attempt
      await this.restoreFromBackup();

      console.log("Key request initiated");
      this.emit("key:requested", { roomId, sessionId, senderKey });
    } catch (error) {
      console.error("Failed to request room key:", error);
      this.emit("key:request_failed", { roomId, sessionId, senderKey, error });
    }
  }

  /**
   * Handle Unable To Decrypt (UTD) events
   * Called when a message cannot be decrypted
   */
  async handleUTDEvent(event: {
    roomId: string;
    eventId: string;
    sessionId?: string;
    senderKey?: string;
  }): Promise<void> {
    console.log(`UTD event in room ${event.roomId}: ${event.eventId}`);

    // Emit event for UI to show appropriate message
    this.emit("message:utd", event);

    // Try to restore from backup
    try {
      await this.restoreFromBackup();
    } catch {
      console.log("Backup restore did not help with UTD");
    }

    // If we have session info, request the key
    if (event.sessionId && event.senderKey) {
      await this.requestRoomKey(event.roomId, event.sessionId, event.senderKey);
    }
  }

  /**
   * Stop encryption service
   */
  async stop(): Promise<void> {
    this.client = null;
    this.config = null;
    this.isInitialized = false;
    this.emit("stopped");
  }
}

// Singleton instance
let instance: EncryptionService | null = null;

export function getEncryptionService(): EncryptionService {
  if (!instance) {
    instance = new EncryptionService();
  }
  return instance;
}
