/**
 * Bridge Adapter Interface
 *
 * Unified interface for Matrix-bridged messaging platforms.
 * These adapters wrap the mautrix bridges (WhatsApp, Signal, Discord, Slack, iMessage)
 * and provide consistent behavior alongside direct API adapters.
 *
 * Key differences from IntegrationAdapter:
 * - Messages flow through Matrix Synapse server
 * - Authentication varies by platform (QR code, OAuth, token, native)
 * - Uses Matrix rooms for conversations
 */

import type { MatrixClient } from "matrix-js-sdk";
import type { BridgeType } from "../../matrix/client";
import type { Result } from "./result";
import type { RateLimitState } from "./status";
import type { SyncOptions, SyncResult, SendResult } from "./adapter";

/**
 * Login methods supported by different bridges.
 */
export type BridgeLoginMethod = "qr" | "oauth" | "token" | "phone" | "native";

/**
 * Result of starting a login flow.
 */
export interface BridgeLoginResult {
  /** Whether login completed successfully */
  success: boolean;
  /** Status message */
  message: string;
  /** QR code data (for QR-based login) */
  qrCode?: string;
  /** OAuth URL (for OAuth-based login) */
  loginUrl?: string;
  /** Whether login is pending user action */
  pendingAction?: boolean;
}

/**
 * Bridge connection status.
 */
export interface BridgeStatus {
  /** Bridge type */
  bridge: BridgeType;
  /** Whether bridge is connected */
  connected: boolean;
  /** Connected username/account (if logged in) */
  username?: string;
  /** Error message (if disconnected) */
  error?: string;
  /** Last successful ping timestamp */
  lastPingAt?: Date;
}

/**
 * Bridge capabilities declaration.
 */
export interface BridgeCapabilities {
  /** Login method(s) supported */
  loginMethods: BridgeLoginMethod[];
  /** Supports group chats */
  supportsGroups: boolean;
  /** Supports reactions */
  supportsReactions: boolean;
  /** Supports read receipts */
  supportsReadReceipts: boolean;
  /** Supports typing indicators */
  supportsTyping: boolean;
  /** Supports media attachments */
  supportsMedia: boolean;
  /** Supports replies/threads */
  supportsReplies: boolean;
  /** Supports message editing */
  supportsEditing: boolean;
  /** Supports message deletion */
  supportsDeletion: boolean;
  /** Supports contact sync */
  supportsContactSync: boolean;
}

/**
 * Core interface for Matrix bridge adapters.
 */
export interface BridgeAdapter {
  /** The bridge type this adapter handles */
  readonly bridgeType: BridgeType;
  /** Declared capabilities for this bridge */
  readonly capabilities: BridgeCapabilities;
  /** Login method for this bridge */
  readonly loginMethod: BridgeLoginMethod;

  // Lifecycle
  /**
   * Initialize the adapter with a Matrix client.
   * @param matrixClient - Initialized Matrix client
   */
  initialize(matrixClient: MatrixClient): Promise<Result<void>>;

  /**
   * Clean up resources and disconnect.
   */
  disconnect(): Promise<void>;

  // Authentication
  /**
   * Start the login flow for this bridge.
   * Returns QR code, OAuth URL, or other login data depending on bridge type.
   */
  startLogin(): Promise<Result<BridgeLoginResult>>;

  /**
   * Check if login is complete (for async login flows).
   */
  checkLoginStatus(): Promise<Result<BridgeStatus>>;

  /**
   * Logout from the bridge.
   */
  logout(): Promise<Result<void>>;

  // Status
  /**
   * Get current bridge status.
   */
  getStatus(): Promise<BridgeStatus>;

  /**
   * Ping the bridge to check connectivity.
   */
  ping(): Promise<Result<{ latencyMs: number }>>;

  /**
   * Get current rate limit state (if tracked).
   */
  getRateLimits(): RateLimitState | null;

  // Messaging (through Matrix)
  /**
   * Trigger a sync of messages from the bridged platform.
   */
  sync(options?: SyncOptions): Promise<Result<SyncResult>>;

  /**
   * Send a message through the bridge.
   * @param roomId - Matrix room ID
   * @param content - Message content
   */
  send(roomId: string, content: string): Promise<Result<SendResult>>;

  // Bridge-specific commands
  /**
   * Send a command to the bridge bot.
   * @param command - Command string (e.g., "sync", "list-contacts")
   */
  sendCommand(command: string): Promise<Result<string>>;
}

/**
 * Base class for bridge adapters with common functionality.
 */
export abstract class BaseBridgeAdapter implements BridgeAdapter {
  abstract readonly bridgeType: BridgeType;
  abstract readonly capabilities: BridgeCapabilities;
  abstract readonly loginMethod: BridgeLoginMethod;

  protected matrixClient: MatrixClient | null = null;
  protected initialized = false;
  protected rateLimits: RateLimitState | null = null;

  abstract startLogin(): Promise<Result<BridgeLoginResult>>;
  abstract checkLoginStatus(): Promise<Result<BridgeStatus>>;
  abstract logout(): Promise<Result<void>>;
  abstract sync(options?: SyncOptions): Promise<Result<SyncResult>>;
  abstract send(roomId: string, content: string): Promise<Result<SendResult>>;
  abstract sendCommand(command: string): Promise<Result<string>>;

  async initialize(matrixClient: MatrixClient): Promise<Result<void>> {
    this.matrixClient = matrixClient;
    this.initialized = true;
    return { success: true, data: undefined };
  }

  async disconnect(): Promise<void> {
    this.matrixClient = null;
    this.initialized = false;
  }

  async getStatus(): Promise<BridgeStatus> {
    if (!this.initialized || !this.matrixClient) {
      return {
        bridge: this.bridgeType,
        connected: false,
        error: "Not initialized",
      };
    }

    try {
      const pingResult = await this.ping();
      return {
        bridge: this.bridgeType,
        connected: pingResult.success,
        lastPingAt: pingResult.success ? new Date() : undefined,
        error: pingResult.success ? undefined : pingResult.error.message,
      };
    } catch (error) {
      return {
        bridge: this.bridgeType,
        connected: false,
        error: error instanceof Error ? error.message : "Unknown error",
      };
    }
  }

  async ping(): Promise<Result<{ latencyMs: number }>> {
    const start = Date.now();
    try {
      const result = await this.sendCommand("ping");
      if (!result.success) {
        return result as Result<{ latencyMs: number }>;
      }
      return { success: true, data: { latencyMs: Date.now() - start } };
    } catch (error) {
      return {
        success: false,
        error: {
          code: "NETWORK_ERROR",
          message: error instanceof Error ? error.message : "Ping failed",
          retryable: true,
        },
      };
    }
  }

  getRateLimits(): RateLimitState | null {
    return this.rateLimits;
  }

  protected updateRateLimits(state: RateLimitState): void {
    this.rateLimits = state;
  }

  protected ensureInitialized(): void {
    if (!this.initialized || !this.matrixClient) {
      throw new Error("Adapter not initialized. Call initialize() first.");
    }
  }

  protected getMatrixClient(): MatrixClient {
    this.ensureInitialized();
    return this.matrixClient!;
  }
}

/**
 * Predefined capabilities for each bridge type.
 */
export const WHATSAPP_BRIDGE_CAPABILITIES: BridgeCapabilities = {
  loginMethods: ["qr"],
  supportsGroups: true,
  supportsReactions: true,
  supportsReadReceipts: true,
  supportsTyping: true,
  supportsMedia: true,
  supportsReplies: true,
  supportsEditing: false,
  supportsDeletion: true,
  supportsContactSync: true,
};

export const SIGNAL_BRIDGE_CAPABILITIES: BridgeCapabilities = {
  loginMethods: ["qr", "phone"],
  supportsGroups: true,
  supportsReactions: true,
  supportsReadReceipts: true,
  supportsTyping: true,
  supportsMedia: true,
  supportsReplies: true,
  supportsEditing: false,
  supportsDeletion: true,
  supportsContactSync: true,
};

export const DISCORD_BRIDGE_CAPABILITIES: BridgeCapabilities = {
  loginMethods: ["token"],
  supportsGroups: true,
  supportsReactions: true,
  supportsReadReceipts: false,
  supportsTyping: true,
  supportsMedia: true,
  supportsReplies: true,
  supportsEditing: true,
  supportsDeletion: true,
  supportsContactSync: false,
};

export const SLACK_BRIDGE_CAPABILITIES: BridgeCapabilities = {
  loginMethods: ["oauth"],
  supportsGroups: true,
  supportsReactions: true,
  supportsReadReceipts: false,
  supportsTyping: true,
  supportsMedia: true,
  supportsReplies: true,
  supportsEditing: true,
  supportsDeletion: true,
  supportsContactSync: false,
};

export const IMESSAGE_BRIDGE_CAPABILITIES: BridgeCapabilities = {
  loginMethods: ["native"],
  supportsGroups: true,
  supportsReactions: true,
  supportsReadReceipts: true,
  supportsTyping: true,
  supportsMedia: true,
  supportsReplies: true,
  supportsEditing: false,
  supportsDeletion: false,
  supportsContactSync: true,
};

export const LINKEDIN_BRIDGE_CAPABILITIES: BridgeCapabilities = {
  loginMethods: ["oauth"],
  supportsGroups: true,
  supportsReactions: false, // LinkedIn Messaging doesn't support reactions
  supportsReadReceipts: true,
  supportsTyping: true,
  supportsMedia: true,
  supportsReplies: true,
  supportsEditing: true,
  supportsDeletion: true,
  supportsContactSync: true,
};

export const GOOGLEMESSAGES_BRIDGE_CAPABILITIES: BridgeCapabilities = {
  loginMethods: ["qr"],
  supportsGroups: true,
  supportsReactions: true,
  supportsReadReceipts: true,
  supportsTyping: true,
  supportsMedia: true,
  supportsReplies: true,
  supportsEditing: false,
  supportsDeletion: true,
  supportsContactSync: true,
};

export const TELEGRAM_BRIDGE_CAPABILITIES: BridgeCapabilities = {
  loginMethods: ["qr"],
  supportsGroups: true,
  supportsReactions: true,
  supportsReadReceipts: true,
  supportsTyping: true,
  supportsMedia: true,
  supportsReplies: true,
  supportsEditing: true,
  supportsDeletion: true,
  supportsContactSync: true,
};

export const MESSENGER_BRIDGE_CAPABILITIES: BridgeCapabilities = {
  loginMethods: ["token"],
  supportsGroups: true,
  supportsReactions: true,
  supportsReadReceipts: true,
  supportsTyping: true,
  supportsMedia: true,
  supportsReplies: true,
  supportsEditing: false,
  supportsDeletion: true,
  supportsContactSync: true,
};

export const INSTAGRAM_BRIDGE_CAPABILITIES: BridgeCapabilities = {
  loginMethods: ["token"],
  supportsGroups: true,
  supportsReactions: true,
  supportsReadReceipts: true,
  supportsTyping: true,
  supportsMedia: true,
  supportsReplies: true,
  supportsEditing: false,
  supportsDeletion: true,
  supportsContactSync: true,
};

export const GOOGLEVOICE_BRIDGE_CAPABILITIES: BridgeCapabilities = {
  loginMethods: ["oauth"],
  supportsGroups: false, // Google Voice is primarily 1:1
  supportsReactions: false,
  supportsReadReceipts: false,
  supportsTyping: false,
  supportsMedia: true,
  supportsReplies: false,
  supportsEditing: false,
  supportsDeletion: true,
  supportsContactSync: true,
};
