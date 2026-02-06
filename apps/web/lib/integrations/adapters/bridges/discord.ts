/**
 * Discord Bridge Adapter
 *
 * Wraps the mautrix-discord bridge via Matrix, providing a unified interface
 * for Discord messaging through the Matrix Synapse server.
 *
 * Login flow: Discord token (user, bot, or OAuth)
 */

import type { MatrixClient } from "matrix-js-sdk";
import type { BridgeType } from "../../../matrix/client";
import {
  sendBridgeCommand,
  discordBridge,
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
  DISCORD_BRIDGE_CAPABILITIES,
  ok,
  err,
  integrationError,
} from "../../types";

export class DiscordBridgeAdapter implements BridgeAdapter {
  readonly bridgeType: BridgeType = "discord";
  readonly capabilities: BridgeCapabilities = DISCORD_BRIDGE_CAPABILITIES;
  readonly loginMethod: BridgeLoginMethod = "token";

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

  /**
   * Login with Discord token.
   */
  async loginWithToken(
    token: string,
    tokenType: "user" | "bot" | "oauth" = "user",
  ): Promise<Result<BridgeLoginResult>> {
    if (!this.matrixClient) {
      return err(
        integrationError("INVALID_CHANNEL", "Matrix client not initialized"),
      );
    }

    try {
      const result = await discordBridge.login(
        this.matrixClient,
        token,
        tokenType,
      );
      return ok({
        success: result.success,
        message: result.message,
        pendingAction: false,
      });
    } catch (error) {
      return err(
        integrationError(
          "AUTH_REVOKED",
          error instanceof Error ? error.message : "Discord login failed",
        ),
      );
    }
  }

  async startLogin(): Promise<Result<BridgeLoginResult>> {
    return ok({
      success: false,
      message:
        "Discord requires token login. Use loginWithToken() with your Discord token.",
      pendingAction: true,
    });
  }

  async checkLoginStatus(): Promise<Result<BridgeStatus>> {
    if (!this.matrixClient) {
      return err(
        integrationError("INVALID_CHANNEL", "Matrix client not initialized"),
      );
    }

    try {
      const status = await getBridgeStatus(this.matrixClient, "discord");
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
      await discordBridge.logout(this.matrixClient);
      return ok(undefined);
    } catch (error) {
      return err(
        integrationError(
          "UNKNOWN",
          error instanceof Error ? error.message : "Discord logout failed",
        ),
      );
    }
  }

  async getStatus(): Promise<BridgeStatus> {
    if (!this.initialized || !this.matrixClient) {
      return { bridge: "discord", connected: false, error: "Not initialized" };
    }

    try {
      return await getBridgeStatus(this.matrixClient, "discord");
    } catch (error) {
      return {
        bridge: "discord",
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
      await sendBridgeCommand(this.matrixClient, "discord", "ping");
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

  async listGuilds(): Promise<Result<string>> {
    if (!this.matrixClient) {
      return err(
        integrationError("INVALID_CHANNEL", "Matrix client not initialized"),
      );
    }

    try {
      const response = await discordBridge.guilds(this.matrixClient);
      return ok(response);
    } catch (error) {
      return err(
        integrationError(
          "UNKNOWN",
          error instanceof Error ? error.message : "Failed to list guilds",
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
      await discordBridge.guilds(this.matrixClient);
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
          error instanceof Error ? error.message : "Discord sync failed",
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
        "discord",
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
