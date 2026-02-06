/**
 * Gmail Integration Adapter
 * Implements IntegrationAdapter interface by delegating to the existing GmailSyncService.
 *
 * The adapter provides a unified interface with:
 * - Result<T> type for explicit error handling
 * - Health/status probes
 * - Capabilities declaration
 * - Rate limit tracking
 *
 * While delegating actual sync/send operations to the mature GmailSyncService.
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
  GMAIL_CAPABILITIES,
  ok,
  err,
  integrationError,
} from "../../types";
import { GmailClient } from "../../gmail/client";
import { GmailSyncService } from "../../gmail/sync";

/**
 * Gmail adapter implementing the unified IntegrationAdapter interface.
 * Delegates to GmailSyncService for sync operations.
 */
export class GmailAdapter implements IntegrationAdapter {
  readonly type: ChannelType = "GMAIL";
  readonly capabilities: ChannelCapabilities = GMAIL_CAPABILITIES;

  private client: GmailClient | null = null;
  private syncService: GmailSyncService | null = null;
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
      // Get channel from database to find userId and accountId (email)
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
      this.syncService = new GmailSyncService(channel.userId);

      // Also create a client for direct operations (testConnection, etc.)
      this.client = new GmailClient(channel.userId);
      await this.client.initialize();

      // Get token expiry from credentials
      if (channel.credentials) {
        const creds = await decryptCredentials(channel.credentials as string);
        if (creds.expiry_date) {
          this.tokenExpiresAt = new Date(creds.expiry_date);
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
        errorMessage.includes("revoked")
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
          `Failed to initialize Gmail adapter: ${this.lastError.message}`,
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

        const tempClient = new GmailClient(this.userId);
        await tempClient.initialize();
        // Test by listing a single message
        await tempClient.listMessageIds("in:inbox", 1);
      } else {
        // Test by listing a single message
        await this.client.listMessageIds("in:inbox", 1);
      }

      const latencyMs = Date.now() - start;
      return ok({ latencyMs });
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : "Connection test failed";

      if (
        errorMessage.includes("expired") ||
        errorMessage.includes("revoked")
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
    // Gmail client handles token refresh automatically during initialize()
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
        const newExpiry = creds.expiry_date
          ? new Date(creds.expiry_date)
          : null;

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
   * Sync messages from Gmail.
   * Delegates to GmailSyncService which has mature sync logic including:
   * - AI auto-labeling
   * - Retry logic with exponential backoff
   * - Transaction-based updates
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

      if (errorMessage.includes("quota") || errorMessage.includes("rate")) {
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
   * Send a message via Gmail.
   * For replies, delegates to syncService.sendReply.
   * For new emails, uses the client directly.
   */
  async send(options: SendOptions): Promise<Result<SendResult>> {
    if (!this.initialized || !this.client) {
      return err(
        integrationError("INVALID_CHANNEL", "Adapter not initialized"),
      );
    }

    try {
      let messageId: string;

      // Check if this is a reply (has threadId)
      if (options.threadId) {
        messageId = await this.client.replyToThread(
          options.threadId,
          options.content,
        );
      } else {
        // New email - need recipient
        if (!options.recipient) {
          return err(
            integrationError("INVALID_CONTENT", "Email recipient is required"),
          );
        }

        messageId = await this.client.sendMessage(
          options.recipient,
          options.subject || "(No Subject)",
          options.content,
          {
            htmlBody: options.htmlContent,
          },
        );
      }

      return ok({
        messageId: `gmail_${messageId}`,
        externalId: messageId,
        sentAt: new Date(),
        threadId: options.threadId,
      });
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : "Send failed";

      // Detect specific error types
      if (errorMessage.includes("quota") || errorMessage.includes("rate")) {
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
        errorMessage.includes("revoked")
      ) {
        return err(integrationError("AUTH_EXPIRED", errorMessage));
      }

      return err(integrationError("UNKNOWN", errorMessage));
    }
  }

  // Note: Gmail doesn't support real-time subscriptions in this adapter.
  // For production, use Gmail Push Notifications (Pub/Sub) which requires
  // server-side webhook configuration.

  // Private helpers

  private updateRateLimits(state: RateLimitState): void {
    this.rateLimits = state;
  }
}
