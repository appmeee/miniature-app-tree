/**
 * Discord Integration Adapter
 * Implements IntegrationAdapter interface by delegating to the existing DiscordSyncService.
 *
 * The adapter provides a unified interface with:
 * - Result<T> type for explicit error handling
 * - Health/status probes
 * - Capabilities declaration
 * - Rate limit tracking
 * - Real-time subscription support
 *
 * While delegating actual sync/send operations to the mature DiscordSyncService.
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
  type NormalizedMessage,
  DISCORD_CAPABILITIES,
  ok,
  err,
  integrationError,
} from "../../types";
import { DiscordClient, type DiscordMessageData } from "../../discord/client";
import { DiscordSyncService } from "../../discord/sync";
import { getDiscordNormalizer } from "../../normalizers/discord";

/**
 * Discord adapter implementing the unified IntegrationAdapter interface.
 * Delegates to DiscordSyncService for sync operations.
 */
export class DiscordAdapter implements IntegrationAdapter {
  readonly type: ChannelType = "DISCORD";
  readonly capabilities: ChannelCapabilities = DISCORD_CAPABILITIES;

  private client: DiscordClient | null = null;
  private syncService: DiscordSyncService | null = null;
  private channelId: string | null = null;
  private userId: string | null = null;
  private initialized = false;
  private rateLimits: RateLimitState | null = null;
  private consecutiveFailures = 0;
  private lastError: { code: string; message: string } | undefined;
  private botUserId: string | null = null;

  private normalizer = getDiscordNormalizer();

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
      this.syncService = new DiscordSyncService(channel.userId);

      // Also create a client for direct operations (testConnection, subscribe, etc.)
      this.client = new DiscordClient(channel.userId);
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
          `Failed to initialize Discord adapter: ${this.lastError.message}`,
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

        const tempClient = new DiscordClient(this.userId);
        await tempClient.initialize();
        await tempClient.disconnect();
      } else {
        // Test by fetching guilds
        await this.client.getGuilds();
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
      tokenStatus: "valid", // Bot token doesn't expire
      rateLimits: this.rateLimits,
      consecutiveFailures: 0,
    };
  }

  getRateLimits(): RateLimitState | null {
    return this.rateLimits;
  }

  async refreshTokenIfNeeded(): Promise<Result<boolean>> {
    // Discord bot tokens don't expire, so no refresh needed
    return ok(false);
  }

  /**
   * Sync messages from Discord.
   * Delegates to DiscordSyncService which has mature sync logic including:
   * - Guild filtering and preferences
   * - Message limit optimization
   * - Date cutoff handling
   * - User/channel/role mention resolution
   * - Realtime handlers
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
   * Send a message via Discord.
   * Delegates to DiscordSyncService.sendMessage for consistent behavior.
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
        options.replyToId,
      );

      // Sync service doesn't return the message ID directly
      const timestamp = Date.now().toString();

      return ok({
        messageId: `discord_${timestamp}`,
        externalId: timestamp,
        sentAt: new Date(),
        threadId: options.threadId,
      });
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : "Send failed";

      // Detect specific error types
      if (errorMessage.includes("rate limit")) {
        this.updateRateLimits({
          remaining: 0,
          resetAt: new Date(Date.now() + 60000), // Assume 1 minute reset
        });
        return err(
          integrationError("RATE_LIMITED", errorMessage, { retryable: true }),
        );
      }

      if (errorMessage.includes("not found")) {
        return err(integrationError("CHANNEL_NOT_FOUND", errorMessage));
      }

      return err(integrationError("UNKNOWN", errorMessage));
    }
  }

  /**
   * Subscribe to real-time message updates.
   * Uses the client's realtime handlers while normalizing messages
   * for the unified message format.
   *
   * Note: DiscordSyncService.startRealtimeSync() also exists but
   * it stores messages to DB internally. This method provides a
   * callback-based API for immediate message handling.
   */
  subscribe(onMessage: (msg: NormalizedMessage) => void): () => void {
    if (!this.client) {
      throw new Error("Adapter not initialized");
    }

    this.client.setupRealtimeHandlers(
      // On new message
      (message: DiscordMessageData) => {
        const normalized = this.normalizer.normalize(message);
        // Set isFromMe based on bot user ID
        if (this.botUserId && message.author.id === this.botUserId) {
          normalized.isFromMe = true;
        }
        onMessage(normalized);
      },
      // Update handler - could emit update event
      (_oldMsg, newMsg) => {
        const normalized = this.normalizer.normalize(newMsg);
        onMessage(normalized);
      },
      // Delete handler - could emit delete event
      (_messageId, _channelId) => {
        // Handle deletion - not emitting for now
      },
    );

    // Return unsubscribe function
    return () => {
      // Discord.js doesn't provide a clean way to unsubscribe specific handlers
      // The handlers will be cleaned up when disconnect() is called
    };
  }

  // Private helpers

  private updateRateLimits(state: RateLimitState): void {
    this.rateLimits = state;
  }
}
