/**
 * Gmail Integration Adapter
 * Implements IntegrationAdapter interface wrapping the existing GmailClient.
 */

import type { ChannelType } from '@prisma/client';
import { prisma } from '@/lib/db/prisma';
import { decryptCredentials } from '@/lib/security/encryption';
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
} from '../../types';
import { GmailClient, type GmailMessage } from '../../gmail/client';

/**
 * Gmail adapter implementing the unified IntegrationAdapter interface.
 */
export class GmailAdapter implements IntegrationAdapter {
  readonly type: ChannelType = 'GMAIL';
  readonly capabilities: ChannelCapabilities = GMAIL_CAPABILITIES;

  private client: GmailClient | null = null;
  private channelId: string | null = null;
  private userId: string | null = null;
  private accountEmail: string | null = null;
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
        return err(integrationError('INVALID_CHANNEL', `Channel not found: ${channelId}`));
      }

      this.channelId = channelId;
      this.userId = channel.userId;
      this.accountEmail = channel.accountId || null;

      // Create and initialize the underlying client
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
      const errorMessage = error instanceof Error ? error.message : 'Initialization failed';

      // Detect auth errors
      if (errorMessage.includes('expired') || errorMessage.includes('revoked')) {
        this.lastError = {
          code: 'AUTH_EXPIRED',
          message: errorMessage,
        };
        return err(integrationError('AUTH_EXPIRED', errorMessage));
      }

      this.lastError = {
        code: 'UNKNOWN',
        message: errorMessage,
      };

      return err(integrationError(
        'UNKNOWN',
        `Failed to initialize Gmail adapter: ${this.lastError.message}`
      ));
    }
  }

  async disconnect(): Promise<void> {
    if (this.client) {
      await this.client.disconnect();
      this.client = null;
    }
    this.initialized = false;
    this.channelId = null;
    this.userId = null;
    this.accountEmail = null;
    this.tokenExpiresAt = null;
  }

  async testConnection(): Promise<Result<{ latencyMs: number }>> {
    const start = Date.now();

    try {
      if (!this.client) {
        // Create temporary client for test
        if (!this.userId) {
          return err(integrationError('INVALID_CHANNEL', 'No user ID available for connection test'));
        }

        const tempClient = new GmailClient(this.userId);
        await tempClient.initialize();
        // Test by listing a single message
        await tempClient.listMessageIds('in:inbox', 1);
      } else {
        // Test by listing a single message
        await this.client.listMessageIds('in:inbox', 1);
      }

      const latencyMs = Date.now() - start;
      return ok({ latencyMs });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Connection test failed';

      if (errorMessage.includes('expired') || errorMessage.includes('revoked')) {
        return err(integrationError('AUTH_EXPIRED', errorMessage));
      }

      return err(integrationError(
        'NETWORK_ERROR',
        errorMessage,
        { retryable: true }
      ));
    }
  }

  async getStatus(): Promise<IntegrationStatus> {
    const now = new Date();

    if (!this.initialized || !this.client) {
      return {
        state: 'disconnected',
        lastCheckedAt: now,
        tokenStatus: 'unknown',
        rateLimits: this.rateLimits,
        consecutiveFailures: this.consecutiveFailures,
        lastError: this.lastError ? {
          code: this.lastError.code as any,
          message: this.lastError.message,
          retryable: this.lastError.code !== 'AUTH_EXPIRED',
        } : undefined,
      };
    }

    // Check token expiry
    let tokenStatus: 'valid' | 'expiring_soon' | 'expired' | 'unknown' = 'unknown';
    if (this.tokenExpiresAt) {
      const timeUntilExpiry = this.tokenExpiresAt.getTime() - now.getTime();
      if (timeUntilExpiry <= 0) {
        tokenStatus = 'expired';
      } else if (timeUntilExpiry <= 5 * 60 * 1000) { // 5 minutes
        tokenStatus = 'expiring_soon';
      } else {
        tokenStatus = 'valid';
      }
    }

    // Test connection
    const testResult = await this.testConnection();

    if (!testResult.success) {
      return {
        state: testResult.error.code === 'AUTH_EXPIRED' ? 'token_expired' : 'error',
        lastCheckedAt: now,
        tokenStatus: testResult.error.code === 'AUTH_EXPIRED' ? 'expired' : tokenStatus,
        tokenExpiresAt: this.tokenExpiresAt || undefined,
        rateLimits: this.rateLimits,
        consecutiveFailures: this.consecutiveFailures + 1,
        lastError: testResult.error,
      };
    }

    return {
      state: 'connected',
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
        const newExpiry = creds.expiry_date ? new Date(creds.expiry_date) : null;

        if (newExpiry && (!this.tokenExpiresAt || newExpiry > this.tokenExpiresAt)) {
          this.tokenExpiresAt = newExpiry;
          return ok(true);
        }
      }

      return ok(false);
    } catch (error) {
      return err(integrationError(
        'AUTH_EXPIRED',
        error instanceof Error ? error.message : 'Token refresh failed'
      ));
    }
  }

  async sync(options?: SyncOptions): Promise<Result<SyncResult>> {
    if (!this.initialized || !this.client) {
      return err(integrationError('INVALID_CHANNEL', 'Adapter not initialized'));
    }

    try {
      const startTime = Date.now();
      let messagesSynced = 0;
      const conversationsSynced = new Set<string>();
      const errors: SyncResult['errors'] = [];

      // Build query
      let query = 'in:inbox';
      if (options?.since) {
        // Gmail uses after:YYYY/MM/DD format
        const afterDate = options.since.toISOString().split('T')[0].replace(/-/g, '/');
        query += ` after:${afterDate}`;
      }

      const limit = options?.limit ?? 50;

      // Get message IDs first (efficient)
      const messageRefs = await this.client.listMessageIds(query, limit);

      // If specific threads requested, filter
      const refsToFetch = options?.conversationIds
        ? messageRefs.filter(ref => options.conversationIds!.includes(ref.threadId))
        : messageRefs;

      // Check which messages already exist in DB
      const existingMessages = await prisma.message.findMany({
        where: {
          externalId: { in: refsToFetch.map(r => r.id) },
          conversation: {
            channel: { id: this.channelId! },
          },
        },
        select: { externalId: true },
      });

      const existingIds = new Set(existingMessages.map(m => m.externalId));
      const newMessageIds = refsToFetch
        .filter(ref => !existingIds.has(ref.id))
        .map(ref => ref.id);

      if (newMessageIds.length > 0) {
        // Fetch only new messages
        const messages = await this.client.getMessagesBatch(newMessageIds);

        // Store messages
        for (const msg of messages) {
          try {
            await this.storeMessage(msg);
            messagesSynced++;
            conversationsSynced.add(msg.threadId);
          } catch (error) {
            errors.push({
              conversationId: msg.threadId,
              error: {
                code: 'UNKNOWN',
                message: error instanceof Error ? error.message : 'Failed to store message',
              },
            });
          }
        }
      }

      return ok({
        conversationsSynced: conversationsSynced.size,
        messagesSynced,
        errors,
        hasMore: messageRefs.length >= limit,
        durationMs: Date.now() - startTime,
      });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Sync failed';

      if (errorMessage.includes('quota') || errorMessage.includes('rate')) {
        this.updateRateLimits({
          remaining: 0,
          resetAt: new Date(Date.now() + 60000),
        });
        return err(integrationError('RATE_LIMITED', errorMessage, { retryable: true }));
      }

      return err(integrationError('UNKNOWN', errorMessage));
    }
  }

  async getLastCheckpoint(conversationId: string): Promise<SyncCheckpoint | null> {
    // Check database for last synced message in thread
    const lastMessage = await prisma.message.findFirst({
      where: {
        conversation: {
          externalId: conversationId,
          channel: { id: this.channelId! },
        },
      },
      orderBy: { createdAt: 'desc' },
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

  async send(options: SendOptions): Promise<Result<SendResult>> {
    if (!this.initialized || !this.client) {
      return err(integrationError('INVALID_CHANNEL', 'Adapter not initialized'));
    }

    try {
      let messageId: string;

      // Check if this is a reply (has threadId)
      if (options.threadId) {
        messageId = await this.client.replyToThread(options.threadId, options.content);
      } else {
        // New email - need recipient
        if (!options.recipient) {
          return err(integrationError('INVALID_CONTENT', 'Email recipient is required'));
        }

        messageId = await this.client.sendMessage(
          options.recipient,
          options.subject || '(No Subject)',
          options.content,
          {
            htmlBody: options.htmlContent,
          }
        );
      }

      return ok({
        messageId: `gmail_${messageId}`,
        externalId: messageId,
        sentAt: new Date(),
        threadId: options.threadId,
      });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Send failed';

      // Detect specific error types
      if (errorMessage.includes('quota') || errorMessage.includes('rate')) {
        this.updateRateLimits({
          remaining: 0,
          resetAt: new Date(Date.now() + 60000),
        });
        return err(integrationError('RATE_LIMITED', errorMessage, { retryable: true }));
      }

      if (errorMessage.includes('invalid') && errorMessage.includes('address')) {
        return err(integrationError('RECIPIENT_NOT_FOUND', errorMessage));
      }

      if (errorMessage.includes('expired') || errorMessage.includes('revoked')) {
        return err(integrationError('AUTH_EXPIRED', errorMessage));
      }

      return err(integrationError('UNKNOWN', errorMessage));
    }
  }

  // Note: Gmail doesn't support real-time subscriptions in this adapter.
  // For production, use Gmail Push Notifications (Pub/Sub) which requires
  // server-side webhook configuration.

  // Private helpers

  private async storeMessage(msg: GmailMessage): Promise<void> {
    if (!this.channelId || !this.userId) return;

    // Find or create conversation (thread)
    let conversation = await prisma.conversation.findFirst({
      where: {
        externalId: msg.threadId,
        channelId: this.channelId,
      },
    });

    if (!conversation) {
      conversation = await prisma.conversation.create({
        data: {
          externalId: msg.threadId,
          channelId: this.channelId,
          userId: this.userId,
          title: msg.subject || '(No Subject)',
          lastMessageAt: msg.date,
        },
      });
    } else if (conversation.lastMessageAt && msg.date > conversation.lastMessageAt) {
      // Update last message time
      await prisma.conversation.update({
        where: { id: conversation.id },
        data: { lastMessageAt: msg.date },
      });
    }

    // Parse sender email
    const senderMatch = msg.from.match(/<([^>]+)>/) || [null, msg.from.trim()];
    const senderEmail = senderMatch[1] || msg.from.trim();

    // Determine direction
    const isFromMe = this.accountEmail
      ? senderEmail.toLowerCase() === this.accountEmail.toLowerCase()
      : false;

    // Upsert message using channelId + externalId compound unique
    await prisma.message.upsert({
      where: {
        channelId_externalId: {
          channelId: this.channelId,
          externalId: msg.id,
        },
      },
      update: {
        content: msg.body,
      },
      create: {
        userId: this.userId,
        channelId: this.channelId,
        conversationId: conversation.id,
        externalId: msg.id,
        from: msg.from,
        content: msg.body,
        htmlContent: msg.body.includes('<') ? msg.body : null, // Store HTML if present
        direction: isFromMe ? 'OUTBOUND' : 'INBOUND',
        sentAt: msg.date,
        metadata: {
          subject: msg.subject,
          to: msg.to,
          cc: msg.cc,
          snippet: msg.snippet,
          labels: msg.labels,
          attachments: msg.attachments,
        },
      },
    });
  }

  private updateRateLimits(state: RateLimitState): void {
    this.rateLimits = state;
  }
}
