/**
 * iMessage Bridge Adapter
 *
 * Wraps the mautrix-imessage bridge via Matrix, providing a unified interface
 * for iMessage messaging through the Matrix Synapse server.
 *
 * Note: iMessage bridge runs natively on macOS via Electron desktop app,
 * not in a container. It requires Full Disk Access and Automation permissions.
 *
 * Login flow: Native (no login required, runs on macOS with iMessage configured)
 */

import type { MatrixClient } from "matrix-js-sdk";
import type { BridgeType } from "../../../matrix/client";
import {
  sendBridgeCommand,
  imessageBridge,
  getBridgeStatus,
} from "../../../matrix/bridges";
import {
  type BridgeAdapter,
  type BridgeLoginMethod,
  type BridgeLoginResult,
  type BridgeStatus,
  type BridgeCapabilities,
  type SyncOptions,
  type SyncResult,
  type SendResult,
  type Result,
  IMESSAGE_BRIDGE_CAPABILITIES,
  ok,
  err,
  integrationError,
} from "../../types";

export class IMessageBridgeAdapter implements BridgeAdapter {
  readonly bridgeType: BridgeType = "imessage";
  readonly capabilities: BridgeCapabilities = IMESSAGE_BRIDGE_CAPABILITIES;
  readonly loginMethod: BridgeLoginMethod = "native";

  private matrixClient: MatrixClient | null = null;
  private initialized = false;
  private rateLimits: { remaining: number; resetAt: Date } | null = null;

  async initialize(matrixClient: MatrixClient): Promise<Result<void>> {
    this.matrixClient = matrixClient;
    this.initialized = true;
    return ok(undefined);
  }

  async disconnect(): Promise<void> {
    this.matrixClient = null;
    this.initialized = false;
  }

  async startLogin(): Promise<Result<BridgeLoginResult>> {
    if (!this.matrixClient) {
      return err(
        integrationError("INVALID_CHANNEL", "Matrix client not initialized"),
      );
    }

    try {
      // iMessage doesn't require login - check status instead
      const result = await imessageBridge.status(this.matrixClient);
      return ok({
        success: result.success,
        message: result.success
          ? "iMessage bridge is connected"
          : "iMessage bridge is not running. Ensure the desktop app is running on macOS.",
        pendingAction: !result.success,
      });
    } catch (error) {
      return err(
        integrationError(
          "AUTH_REVOKED",
          error instanceof Error
            ? error.message
            : "iMessage status check failed",
        ),
      );
    }
  }

  async checkLoginStatus(): Promise<Result<BridgeStatus>> {
    if (!this.matrixClient) {
      return err(
        integrationError("INVALID_CHANNEL", "Matrix client not initialized"),
      );
    }

    try {
      const status = await getBridgeStatus(this.matrixClient, "imessage");
      return ok(status);
    } catch (error) {
      return err(
        integrationError(
          "UNKNOWN",
          error instanceof Error ? error.message : "Failed to check status",
        ),
      );
    }
  }

  async logout(): Promise<Result<void>> {
    // iMessage doesn't have a logout - it's native to the macOS device
    return ok(undefined);
  }

  async getStatus(): Promise<BridgeStatus> {
    if (!this.initialized || !this.matrixClient) {
      return { bridge: "imessage", connected: false, error: "Not initialized" };
    }

    try {
      return await getBridgeStatus(this.matrixClient, "imessage");
    } catch (error) {
      return {
        bridge: "imessage",
        connected: false,
        error: error instanceof Error ? error.message : "Unknown error",
      };
    }
  }

  async ping(): Promise<Result<{ latencyMs: number }>> {
    const start = Date.now();
    if (!this.matrixClient) {
      return err(
        integrationError("INVALID_CHANNEL", "Matrix client not initialized"),
      );
    }

    try {
      await sendBridgeCommand(this.matrixClient, "imessage", "ping");
      return ok({ latencyMs: Date.now() - start });
    } catch (error) {
      return err(
        integrationError(
          "NETWORK_ERROR",
          error instanceof Error ? error.message : "Ping failed",
          { retryable: true },
        ),
      );
    }
  }

  getRateLimits(): { remaining: number; resetAt: Date } | null {
    return this.rateLimits;
  }

  /**
   * List iMessage contacts.
   */
  async listContacts(): Promise<Result<string>> {
    if (!this.matrixClient) {
      return err(
        integrationError("INVALID_CHANNEL", "Matrix client not initialized"),
      );
    }

    try {
      const response = await imessageBridge.contacts(this.matrixClient);
      return ok(response);
    } catch (error) {
      return err(
        integrationError(
          "UNKNOWN",
          error instanceof Error ? error.message : "Failed to list contacts",
        ),
      );
    }
  }

  /**
   * List iMessage chats.
   */
  async listChats(): Promise<Result<string>> {
    if (!this.matrixClient) {
      return err(
        integrationError("INVALID_CHANNEL", "Matrix client not initialized"),
      );
    }

    try {
      const response = await imessageBridge.chats(this.matrixClient);
      return ok(response);
    } catch (error) {
      return err(
        integrationError(
          "UNKNOWN",
          error instanceof Error ? error.message : "Failed to list chats",
        ),
      );
    }
  }

  async sync(_options?: SyncOptions): Promise<Result<SyncResult>> {
    if (!this.matrixClient) {
      return err(
        integrationError("INVALID_CHANNEL", "Matrix client not initialized"),
      );
    }

    const startTime = Date.now();
    try {
      await imessageBridge.sync(this.matrixClient);
      return ok({
        conversationsSynced: 0,
        messagesSynced: 0,
        errors: [],
        hasMore: false,
        durationMs: Date.now() - startTime,
      });
    } catch (error) {
      return err(
        integrationError(
          "SERVICE_UNAVAILABLE",
          error instanceof Error ? error.message : "iMessage sync failed",
        ),
      );
    }
  }

  async send(roomId: string, content: string): Promise<Result<SendResult>> {
    if (!this.matrixClient) {
      return err(
        integrationError("INVALID_CHANNEL", "Matrix client not initialized"),
      );
    }

    try {
      const result = await this.matrixClient.sendTextMessage(roomId, content);
      return ok({
        messageId: result.event_id,
        externalId: result.event_id,
        sentAt: new Date(),
      });
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : "Send failed";
      return err(integrationError("UNKNOWN", errorMessage));
    }
  }

  async sendCommand(command: string): Promise<Result<string>> {
    if (!this.matrixClient) {
      return err(
        integrationError("INVALID_CHANNEL", "Matrix client not initialized"),
      );
    }

    try {
      const response = await sendBridgeCommand(
        this.matrixClient,
        "imessage",
        command,
      );
      return ok(response);
    } catch (error) {
      return err(
        integrationError(
          "UNKNOWN",
          error instanceof Error ? error.message : "Command failed",
        ),
      );
    }
  }
}
