/**
 * Slack Bridge Adapter
 *
 * Wraps the mautrix-slack bridge via Matrix, providing a unified interface
 * for Slack messaging through the Matrix Synapse server.
 *
 * Login flow: OAuth
 */

import type { MatrixClient } from "matrix-js-sdk";
import type { BridgeType } from "../../../matrix/client";
import {
  sendBridgeCommand,
  slackBridge,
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
  SLACK_BRIDGE_CAPABILITIES,
  ok,
  err,
  integrationError,
} from "../../types";

export class SlackBridgeAdapter implements BridgeAdapter {
  readonly bridgeType: BridgeType = "slack";
  readonly capabilities: BridgeCapabilities = SLACK_BRIDGE_CAPABILITIES;
  readonly loginMethod: BridgeLoginMethod = "oauth";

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
      const result = await slackBridge.login(this.matrixClient);
      return ok({
        success: result.success,
        message: result.message,
        loginUrl: result.loginUrl,
        pendingAction: !result.success && !!result.loginUrl,
      });
    } catch (error) {
      return err(
        integrationError(
          "AUTH_REVOKED",
          error instanceof Error ? error.message : "Slack login failed",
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
      const status = await getBridgeStatus(this.matrixClient, "slack");
      return ok(status);
    } catch (error) {
      return err(
        integrationError(
          "UNKNOWN",
          error instanceof Error
            ? error.message
            : "Failed to check login status",
        ),
      );
    }
  }

  async logout(): Promise<Result<void>> {
    if (!this.matrixClient) {
      return err(
        integrationError("INVALID_CHANNEL", "Matrix client not initialized"),
      );
    }

    try {
      await slackBridge.logout(this.matrixClient);
      return ok(undefined);
    } catch (error) {
      return err(
        integrationError(
          "UNKNOWN",
          error instanceof Error ? error.message : "Slack logout failed",
        ),
      );
    }
  }

  async getStatus(): Promise<BridgeStatus> {
    if (!this.initialized || !this.matrixClient) {
      return { bridge: "slack", connected: false, error: "Not initialized" };
    }

    try {
      return await getBridgeStatus(this.matrixClient, "slack");
    } catch (error) {
      return {
        bridge: "slack",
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
      await sendBridgeCommand(this.matrixClient, "slack", "ping");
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

  async sync(_options?: SyncOptions): Promise<Result<SyncResult>> {
    if (!this.matrixClient) {
      return err(
        integrationError("INVALID_CHANNEL", "Matrix client not initialized"),
      );
    }

    const startTime = Date.now();
    try {
      // Slack bridge syncs automatically via Matrix events
      await sendBridgeCommand(this.matrixClient, "slack", "ping");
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
          error instanceof Error ? error.message : "Slack sync failed",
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
      if (errorMessage.includes("rate") || errorMessage.includes("limit")) {
        this.rateLimits = {
          remaining: 0,
          resetAt: new Date(Date.now() + 60000),
        };
        return err(
          integrationError("RATE_LIMITED", errorMessage, { retryable: true }),
        );
      }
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
        "slack",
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
