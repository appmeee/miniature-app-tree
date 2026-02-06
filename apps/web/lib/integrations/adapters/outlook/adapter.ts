/**
 * Outlook Integration Adapter
 * Implements IntegrationAdapter interface by delegating to the existing OutlookSyncService.
 *
 * The adapter provides a unified interface with:
 * - Result<T> type for explicit error handling
 * - Health/status probes
 * - Capabilities declaration
 * - Rate limit tracking
 *
 * While delegating actual sync/send operations to the mature OutlookSyncService.
 */

import type { ChannelType } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { decryptCredentials } from "@/lib/security/encryption";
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
  OUTLOOK_CAPABILITIES,
  ok,
  err,
  integrationError,
} from "../../types";
import { OutlookClient } from "../../outlook/client";
import { OutlookSyncService } from "../../outlook/sync";

/**
 * Outlook adapter implementing the unified IntegrationAdapter interface.
 * Delegates to OutlookSyncService for sync operations.
 */
export class OutlookAdapter implements IntegrationAdapter {
  readonly type: ChannelType = "OUTLOOK";
  readonly capabilities: ChannelCapabilities = OUTLOOK_CAPABILITIES;

  private client: OutlookClient | null = null;
  private syncService: OutlookSyncService | null = null;
  private channelId: string | null = null;
  private userId: string | null = null;
  private initialized = false;
  private rateLimits: RateLimitState | null = null;
  private consecutiveFailures = 0;
  private lastError: { code: string; message: string } | undefined;
  private tokenExpiresAt: Date | null = null;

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

      // Create the sync service (which creates and manages its own client)
      this.syncService = new OutlookSyncService(channel.userId);

      // Also create a client for direct operations (testConnection, etc.)
      this.client = new OutlookClient(channel.userId);
      await this.client.initialize();

      // Get token expiry from credentials
      if (channel.credentials) {
        const creds = await decryptCredentials(channel.credentials as string);
        if (creds.expires_at) {
          this.tokenExpiresAt = new Date(creds.expires_at);
        }
      }

      this.initialized = true;
      this.consecutiveFailures = 0;
      this.lastError = undefined;

      return ok(undefined);
    } catch (error) {
      this.consecutiveFailures++;
      const errorMessage =
        error instanceof Error ? error.message : "Initialization failed";

      // Detect auth errors
      if (
        errorMessage.includes("expired") ||
        errorMessage.includes("revoked") ||
        errorMessage.includes("refresh")
      ) {
        this.lastError = {
          code: "AUTH_EXPIRED",
          message: errorMessage,
        };
        return err(integrationError("AUTH_EXPIRED", errorMessage));
      }

      this.lastError = {
        code: "UNKNOWN",
        message: errorMessage,
      };

      return err(
        integrationError(
          "UNKNOWN",
          `Failed to initialize Outlook adapter: ${this.lastError.message}`,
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
    this.tokenExpiresAt = null;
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

        const tempClient = new OutlookClient(this.userId);
        await tempClient.initialize();
        // Test by listing a single message
        await tempClient.listMessages("inbox", 1);
      } else {
        // Test by listing a single message
        await this.client.listMessages("inbox", 1);
      }

      const latencyMs = Date.now() - start;
      return ok({ latencyMs });
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : "Connection test failed";

      if (
        errorMessage.includes("expired") ||
        errorMessage.includes("revoked") ||
        errorMessage.includes("refresh")
      ) {
        return err(integrationError("AUTH_EXPIRED", errorMessage));
      }

      return err(
        integrationError("NETWORK_ERROR", errorMessage, { retryable: true }),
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
              retryable: this.lastError.code !== "AUTH_EXPIRED",
            }
          : undefined,
      };
    }

    // Check token expiry
    let tokenStatus: "valid" | "expiring_soon" | "expired" | "unknown" =
      "unknown";
    if (this.tokenExpiresAt) {
      const timeUntilExpiry = this.tokenExpiresAt.getTime() - now.getTime();
      if (timeUntilExpiry <= 0) {
        tokenStatus = "expired";
      } else if (timeUntilExpiry <= 5 * 60 * 1000) {
        // 5 minutes
        tokenStatus = "expiring_soon";
      } else {
        tokenStatus = "valid";
      }
    }

    // Test connection
    const testResult = await this.testConnection();

    if (!testResult.success) {
      return {
        state:
          testResult.error.code === "AUTH_EXPIRED" ? "token_expired" : "error",
        lastCheckedAt: now,
        tokenStatus:
          testResult.error.code === "AUTH_EXPIRED" ? "expired" : tokenStatus,
        tokenExpiresAt: this.tokenExpiresAt || undefined,
        rateLimits: this.rateLimits,
        consecutiveFailures: this.consecutiveFailures + 1,
        lastError: testResult.error,
      };
    }

    return {
      state: "connected",
      lastCheckedAt: now,
      tokenStatus,
      tokenExpiresAt: this.tokenExpiresAt || undefined,
      rateLimits: this.rateLimits,
      consecutiveFailures: 0,
    };
  }

  getRateLimits(): RateLimitState | null {
    return this.rateLimits;
  }

  async refreshTokenIfNeeded(): Promise<Result<boolean>> {
    // Outlook client handles token refresh automatically during initialize()
    // We can trigger a re-initialize to force refresh
    if (!this.channelId) {
      return ok(false);
    }

    try {
      // Re-initialize will refresh token if needed
      const result = await this.initialize(this.channelId);
      if (!result.success) {
        return err(result.error);
      }

      // Check if token was actually refreshed (expiry changed)
      const channel = await prisma.channel.findUnique({
        where: { id: this.channelId },
      });

      if (channel?.credentials) {
        const creds = await decryptCredentials(channel.credentials as string);
        const newExpiry = creds.expires_at ? new Date(creds.expires_at) : null;

        if (
          newExpiry &&
          (!this.tokenExpiresAt || newExpiry > this.tokenExpiresAt)
        ) {
          this.tokenExpiresAt = newExpiry;
          return ok(true);
        }
      }

      return ok(false);
    } catch (error) {
      return err(
        integrationError(
          "AUTH_EXPIRED",
          error instanceof Error ? error.message : "Token refresh failed",
        ),
      );
    }
  }

  /**
   * Sync messages from Outlook.
   * Delegates to OutlookSyncService which has mature sync logic including:
   * - Conversation threading
   * - Attachment handling
   * - Audit logging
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
        conversationsSynced: result.synced, // Sync service counts messages, not threads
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
      const errorMessage =
        error instanceof Error ? error.message : "Sync failed";

      if (errorMessage.includes("throttl") || errorMessage.includes("rate")) {
        this.updateRateLimits({
          remaining: 0,
          resetAt: new Date(Date.now() + 60000),
        });
        return err(
          integrationError("RATE_LIMITED", errorMessage, { retryable: true }),
        );
      }

      return err(integrationError("UNKNOWN", errorMessage));
    }
  }

  async getLastCheckpoint(
    conversationId: string,
  ): Promise<SyncCheckpoint | null> {
    // Check database for last synced message in thread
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
   * Send a message via Outlook.
   * Uses the client directly for sending.
   */
  async send(options: SendOptions): Promise<Result<SendResult>> {
    if (!this.initialized || !this.client) {
      return err(
        integrationError("INVALID_CHANNEL", "Adapter not initialized"),
      );
    }

    try {
      let messageId: string;

      // Check if this is a reply (has threadId which maps to messageId in Outlook)
      if (options.replyToId) {
        messageId = await this.client.replyToMessage(
          options.replyToId,
          options.content,
          false, // replyAll
        );
      } else {
        // New email - need recipient
        if (!options.recipient) {
          return err(
            integrationError("INVALID_CONTENT", "Email recipient is required"),
          );
        }

        const isHtml = !!options.htmlContent;
        messageId = await this.client.sendMessage(
          [options.recipient],
          options.subject || "(No Subject)",
          isHtml ? options.htmlContent! : options.content,
          isHtml,
        );
      }

      return ok({
        messageId: `outlook_${messageId}`,
        externalId: messageId,
        sentAt: new Date(),
        threadId: options.threadId,
      });
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : "Send failed";

      // Detect specific error types
      if (errorMessage.includes("throttl") || errorMessage.includes("rate")) {
        this.updateRateLimits({
          remaining: 0,
          resetAt: new Date(Date.now() + 60000),
        });
        return err(
          integrationError("RATE_LIMITED", errorMessage, { retryable: true }),
        );
      }

      if (
        errorMessage.includes("invalid") &&
        errorMessage.includes("address")
      ) {
        return err(integrationError("RECIPIENT_NOT_FOUND", errorMessage));
      }

      if (
        errorMessage.includes("expired") ||
        errorMessage.includes("revoked") ||
        errorMessage.includes("refresh")
      ) {
        return err(integrationError("AUTH_EXPIRED", errorMessage));
      }

      return err(integrationError("UNKNOWN", errorMessage));
    }
  }

  // Note: Outlook uses Microsoft Graph subscriptions for real-time notifications,
  // which requires webhook configuration. This adapter doesn't implement subscribe()
  // as it requires server-side webhook handling.

  // Private helpers

  private updateRateLimits(state: RateLimitState): void {
    this.rateLimits = state;
  }
}
