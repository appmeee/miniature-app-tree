/**
 * Slack Integration Adapter
 * Implements IntegrationAdapter interface by delegating to the existing SlackSyncService.
 *
 * The adapter provides a unified interface with:
 * - Result<T> type for explicit error handling
 * - Health/status probes
 * - Capabilities declaration
 * - Rate limit tracking
 *
 * While delegating actual sync/send operations to the mature SlackSyncService.
 */

import type { ChannelType } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import {
  type IntegrationAdapter,
  type SyncOptions,
  type SyncResult,
  type SendOptions,
  type SendResult,
  type EncryptedCredentials,
  type IntegrationStatus,
  type RateLimitState,
  type SyncCheckpoint,
  type ChannelCapabilities,
  type Result,
  SLACK_CAPABILITIES,
  ok,
  err,
  integrationError,
} from "../../types";
import { SlackClient } from "../../slack/client";
import { SlackSyncService } from "../../slack/sync";

/**
 * Slack adapter implementing the unified IntegrationAdapter interface.
 * Delegates to SlackSyncService for sync operations.
 */
export class SlackAdapter implements IntegrationAdapter {
  readonly type: ChannelType = "SLACK";
  readonly capabilities: ChannelCapabilities = SLACK_CAPABILITIES;

  private client: SlackClient | null = null;
  private syncService: SlackSyncService | null = null;
  private channelId: string | null = null;
  private userId: string | null = null;
  private initialized = false;
  private rateLimits: RateLimitState | null = null;
  private consecutiveFailures = 0;
  private lastError: { code: string; message: string } | undefined;

  // Note: credentials are loaded from DB during initialize() via channelId
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  constructor(_credentials: EncryptedCredentials) {}

  async initialize(channelId: string): Promise<Result<void>> {
    try {
      // Get channel from database to find userId
      const channel = await prisma.channel.findUnique({
        where: { id: channelId },
      });

      if (!channel) {
        return err(
          integrationError(
            "INVALID_CHANNEL",
            `Channel not found: ${channelId}`,
          ),
        );
      }

      this.channelId = channelId;
      this.userId = channel.userId;

      // Create the sync service (which handles its own client)
      this.syncService = new SlackSyncService(channel.userId);

      // Also create a client for direct operations (testConnection, etc.)
      this.client = new SlackClient(channel.userId);
      await this.client.initialize();

      this.initialized = true;
      this.consecutiveFailures = 0;
      this.lastError = undefined;

      return ok(undefined);
    } catch (error) {
      this.consecutiveFailures++;
      this.lastError = {
        code: "UNKNOWN",
        message:
          error instanceof Error ? error.message : "Initialization failed",
      };

      return err(
        integrationError(
          "UNKNOWN",
          `Failed to initialize Slack adapter: ${this.lastError.message}`,
        ),
      );
    }
  }

  async disconnect(): Promise<void> {
    if (this.client) {
      await this.client.disconnect();
      this.client = null;
    }
    this.syncService = null;
    this.initialized = false;
    this.channelId = null;
    this.userId = null;
  }

  async testConnection(): Promise<Result<{ latencyMs: number }>> {
    const start = Date.now();

    try {
      if (!this.client) {
        // Create temporary client for test
        if (!this.userId) {
          return err(
            integrationError(
              "INVALID_CHANNEL",
              "No user ID available for connection test",
            ),
          );
        }

        const tempClient = new SlackClient(this.userId);
        await tempClient.initialize();
        // Test by listing channels
        await tempClient.listChannels();
        await tempClient.disconnect();
      } else {
        // Test by listing channels
        await this.client.listChannels();
      }

      const latencyMs = Date.now() - start;
      return ok({ latencyMs });
    } catch (error) {
      return err(
        integrationError(
          "NETWORK_ERROR",
          error instanceof Error ? error.message : "Connection test failed",
          { retryable: true },
        ),
      );
    }
  }

  async getStatus(): Promise<IntegrationStatus> {
    const now = new Date();

    if (!this.initialized || !this.client) {
      return {
        state: "disconnected",
        lastCheckedAt: now,
        tokenStatus: "unknown",
        rateLimits: this.rateLimits,
        consecutiveFailures: this.consecutiveFailures,
        lastError: this.lastError
          ? {
              code: this.lastError.code as any,
              message: this.lastError.message,
              retryable: true,
            }
          : undefined,
      };
    }

    // Test connection
    const testResult = await this.testConnection();

    if (!testResult.success) {
      return {
        state: "error",
        lastCheckedAt: now,
        tokenStatus: "unknown",
        rateLimits: this.rateLimits,
        consecutiveFailures: this.consecutiveFailures + 1,
        lastError: testResult.error,
      };
    }

    return {
      state: "connected",
      lastCheckedAt: now,
      tokenStatus: "valid", // Slack tokens don't expire unless revoked
      rateLimits: this.rateLimits,
      consecutiveFailures: 0,
    };
  }

  getRateLimits(): RateLimitState | null {
    return this.rateLimits;
  }

  async refreshTokenIfNeeded(): Promise<Result<boolean>> {
    // Slack bot tokens don't expire, so no refresh needed
    // User tokens may need refresh, but this is handled differently
    return ok(false);
  }

  /**
   * Sync messages from Slack.
   * Delegates to SlackSyncService which has mature sync logic including:
   * - Channel sync
   * - User mention resolution
   * - Thread message handling
   * - Bot access error handling
   */
  async sync(options?: SyncOptions): Promise<Result<SyncResult>> {
    if (!this.initialized || !this.syncService) {
      return err(
        integrationError("INVALID_CHANNEL", "Adapter not initialized"),
      );
    }

    try {
      const startTime = Date.now();

      // Delegate to sync service
      const result = await this.syncService.syncMessages(options?.since);

      return ok({
        conversationsSynced: result.channels,
        messagesSynced: result.synced,
        errors:
          result.errors > 0
            ? [
                {
                  conversationId: "unknown",
                  error: {
                    code: "SYNC_ERROR",
                    message: `${result.errors} messages failed to sync`,
                  },
                },
              ]
            : [],
        hasMore: false, // Sync service handles pagination internally
        durationMs: Date.now() - startTime,
      });
    } catch (error) {
      return err(
        integrationError(
          "UNKNOWN",
          error instanceof Error ? error.message : "Sync failed",
        ),
      );
    }
  }

  async getLastCheckpoint(
    conversationId: string,
  ): Promise<SyncCheckpoint | null> {
    // Check database for last synced message
    const lastMessage = await prisma.message.findFirst({
      where: {
        conversation: {
          externalId: conversationId,
          channel: { id: this.channelId! },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    if (!lastMessage) {
      return null;
    }

    return {
      conversationId,
      lastMessageId: lastMessage.externalId || lastMessage.id,
      lastSyncedAt: lastMessage.createdAt,
    };
  }

  /**
   * Send a message via Slack.
   * Delegates to SlackSyncService.sendMessage for consistent behavior.
   */
  async send(options: SendOptions): Promise<Result<SendResult>> {
    if (!this.initialized || !this.syncService) {
      return err(
        integrationError("INVALID_CHANNEL", "Adapter not initialized"),
      );
    }

    try {
      // Delegate to sync service which handles message saving
      await this.syncService.sendMessage(
        options.conversationId,
        options.content,
        options.threadId,
      );

      // Sync service doesn't return the timestamp, so we generate an ID
      const timestamp = Date.now().toString();

      return ok({
        messageId: `slack_${options.conversationId}_${timestamp}`,
        externalId: timestamp,
        sentAt: new Date(),
        threadId: options.threadId,
      });
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : "Send failed";

      // Detect specific error types
      if (
        errorMessage.includes("ratelimited") ||
        errorMessage.includes("rate_limited")
      ) {
        this.updateRateLimits({
          remaining: 0,
          resetAt: new Date(Date.now() + 60000), // Assume 1 minute reset
        });
        return err(
          integrationError("RATE_LIMITED", errorMessage, { retryable: true }),
        );
      }

      if (errorMessage.includes("channel_not_found")) {
        return err(integrationError("CHANNEL_NOT_FOUND", errorMessage));
      }

      if (errorMessage.includes("not_in_channel")) {
        return err(integrationError("PERMISSION_DENIED", errorMessage));
      }

      return err(integrationError("UNKNOWN", errorMessage));
    }
  }

  // Note: Slack uses Events API / Socket Mode for real-time, which requires
  // webhook configuration. This adapter doesn't implement subscribe() as
  // Slack real-time requires server-side webhook handling, not client polling.

  // Private helpers

  private updateRateLimits(state: RateLimitState): void {
    this.rateLimits = state;
  }
}
