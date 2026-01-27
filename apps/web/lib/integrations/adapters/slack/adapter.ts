/**
 * Slack Integration Adapter
 * Implements IntegrationAdapter interface wrapping the existing SlackClient.
 */

import type { ChannelType } from '@prisma/client';
import { prisma } from '@/lib/db/prisma';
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
} from '../../types';
import { SlackClient, type SlackMessage } from '../../slack/client';
import { createSlackNormalizer } from '../../normalizers/slack';

/**
 * Slack adapter implementing the unified IntegrationAdapter interface.
 */
export class SlackAdapter implements IntegrationAdapter {
  readonly type: ChannelType = 'SLACK';
  readonly capabilities: ChannelCapabilities = SLACK_CAPABILITIES;

  private client: SlackClient | null = null;
  private channelId: string | null = null;
  private userId: string | null = null;
  private initialized = false;
  private rateLimits: RateLimitState | null = null;
  private consecutiveFailures = 0;
  private lastError: { code: string; message: string } | undefined;
  private teamId: string | null = null;
  private botUserId: string | null = null;

  private normalizer = createSlackNormalizer('unknown');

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
        return err(integrationError('INVALID_CHANNEL', `Channel not found: ${channelId}`));
      }

      this.channelId = channelId;
      this.userId = channel.userId;

      // Create and initialize the underlying client
      this.client = new SlackClient(channel.userId);
      await this.client.initialize();

      // Get team info for normalizer
      this.teamId = this.client.getTeamId() || null;
      this.botUserId = this.client.getBotUserId() || null;

      // Update normalizer with team ID
      if (this.teamId) {
        this.normalizer.setTeamId(this.teamId);
      }

      this.initialized = true;
      this.consecutiveFailures = 0;
      this.lastError = undefined;

      return ok(undefined);
    } catch (error) {
      this.consecutiveFailures++;
      this.lastError = {
        code: 'UNKNOWN',
        message: error instanceof Error ? error.message : 'Initialization failed',
      };

      return err(integrationError(
        'UNKNOWN',
        `Failed to initialize Slack adapter: ${this.lastError.message}`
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
    this.teamId = null;
    this.botUserId = null;
  }

  async testConnection(): Promise<Result<{ latencyMs: number }>> {
    const start = Date.now();

    try {
      if (!this.client) {
        // Create temporary client for test
        if (!this.userId) {
          return err(integrationError('INVALID_CHANNEL', 'No user ID available for connection test'));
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
      return err(integrationError(
        'NETWORK_ERROR',
        error instanceof Error ? error.message : 'Connection test failed',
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
          retryable: true,
        } : undefined,
      };
    }

    // Test connection
    const testResult = await this.testConnection();

    if (!testResult.success) {
      return {
        state: 'error',
        lastCheckedAt: now,
        tokenStatus: 'unknown',
        rateLimits: this.rateLimits,
        consecutiveFailures: this.consecutiveFailures + 1,
        lastError: testResult.error,
      };
    }

    return {
      state: 'connected',
      lastCheckedAt: now,
      tokenStatus: 'valid', // Slack tokens don't expire unless revoked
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

  async sync(options?: SyncOptions): Promise<Result<SyncResult>> {
    if (!this.initialized || !this.client) {
      return err(integrationError('INVALID_CHANNEL', 'Adapter not initialized'));
    }

    try {
      const startTime = Date.now();
      let messagesSynced = 0;
      let conversationsSynced = 0;
      const errors: SyncResult['errors'] = [];

      // Get channels to sync
      const channels = await this.client.listChannels();
      const channelsToSync = options?.conversationIds
        ? channels.filter(c => options.conversationIds!.includes(c.id))
        : channels;

      const limit = options?.limit ?? 100;

      for (const slackChannel of channelsToSync) {
        try {
          // Convert Date to Slack timestamp if needed
          const oldest = options?.since
            ? (options.since.getTime() / 1000).toString()
            : undefined;

          const messages = await this.client.getMessages(slackChannel.id, {
            limit,
            oldest,
          });

          // Store messages in database
          for (const msg of messages) {
            await this.storeMessage(msg, slackChannel.id, slackChannel.name);
            messagesSynced++;
          }

          conversationsSynced++;
        } catch (error) {
          errors.push({
            conversationId: slackChannel.id,
            error: {
              code: 'UNKNOWN',
              message: error instanceof Error ? error.message : 'Sync failed',
            },
          });
        }
      }

      return ok({
        conversationsSynced,
        messagesSynced,
        errors,
        hasMore: false, // Could implement pagination
        durationMs: Date.now() - startTime,
      });
    } catch (error) {
      return err(integrationError(
        'UNKNOWN',
        error instanceof Error ? error.message : 'Sync failed'
      ));
    }
  }

  async getLastCheckpoint(conversationId: string): Promise<SyncCheckpoint | null> {
    // Check database for last synced message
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
      const timestamp = await this.client.sendMessage(
        options.conversationId,
        options.content,
        options.threadId
      );

      return ok({
        messageId: `slack_${options.conversationId}_${timestamp}`,
        externalId: timestamp,
        sentAt: new Date(),
        threadId: options.threadId,
      });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Send failed';

      // Detect specific error types
      if (errorMessage.includes('ratelimited') || errorMessage.includes('rate_limited')) {
        this.updateRateLimits({
          remaining: 0,
          resetAt: new Date(Date.now() + 60000), // Assume 1 minute reset
        });
        return err(integrationError('RATE_LIMITED', errorMessage, { retryable: true }));
      }

      if (errorMessage.includes('channel_not_found')) {
        return err(integrationError('CHANNEL_NOT_FOUND', errorMessage));
      }

      if (errorMessage.includes('not_in_channel')) {
        return err(integrationError('PERMISSION_DENIED', errorMessage));
      }

      return err(integrationError('UNKNOWN', errorMessage));
    }
  }

  // Note: Slack uses Events API / Socket Mode for real-time, which requires
  // webhook configuration. This adapter doesn't implement subscribe() as
  // Slack real-time requires server-side webhook handling, not client polling.

  // Private helpers

  private async storeMessage(
    msg: SlackMessage,
    slackChannelId: string,
    channelName: string
  ): Promise<void> {
    if (!this.channelId || !this.userId) return;

    // Find or create conversation
    let conversation = await prisma.conversation.findFirst({
      where: {
        externalId: slackChannelId,
        channelId: this.channelId,
      },
    });

    if (!conversation) {
      conversation = await prisma.conversation.create({
        data: {
          externalId: slackChannelId,
          channelId: this.channelId,
          userId: this.userId,
          title: channelName || `Slack Channel ${slackChannelId}`,
          lastMessageAt: msg.date,
        },
      });
    }

    // Determine if message is from us (the bot)
    const isFromMe = this.botUserId ? msg.userId === this.botUserId : false;

    // Upsert message using channelId + externalId compound unique
    await prisma.message.upsert({
      where: {
        channelId_externalId: {
          channelId: this.channelId,
          externalId: msg.id,
        },
      },
      update: {
        content: msg.text,
      },
      create: {
        userId: this.userId,
        channelId: this.channelId,
        conversationId: conversation.id,
        externalId: msg.id,
        from: msg.userName,
        content: msg.text,
        direction: isFromMe ? 'OUTBOUND' : 'INBOUND',
        sentAt: msg.date,
        metadata: {
          slackUserId: msg.userId,
          teamId: this.teamId,
          timestamp: msg.timestamp,
          threadTimestamp: msg.threadTimestamp,
          attachments: msg.attachments,
          reactions: msg.reactions,
        },
      },
    });
  }

  private updateRateLimits(state: RateLimitState): void {
    this.rateLimits = state;
  }
}
