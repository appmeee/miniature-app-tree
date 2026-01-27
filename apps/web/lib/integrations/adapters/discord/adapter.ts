/**
 * Discord Integration Adapter
 * Implements IntegrationAdapter interface wrapping the existing DiscordClient.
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
  type NormalizedMessage,
  DISCORD_CAPABILITIES,
  ok,
  err,
  integrationError,
} from '../../types';
import { DiscordClient, type DiscordMessageData } from '../../discord/client';
import { getDiscordNormalizer } from '../../normalizers/discord';

/**
 * Discord adapter implementing the unified IntegrationAdapter interface.
 */
export class DiscordAdapter implements IntegrationAdapter {
  readonly type: ChannelType = 'DISCORD';
  readonly capabilities: ChannelCapabilities = DISCORD_CAPABILITIES;

  private client: DiscordClient | null = null;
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
        return err(integrationError('INVALID_CHANNEL', `Channel not found: ${channelId}`));
      }

      this.channelId = channelId;
      this.userId = channel.userId;

      // Create and initialize the underlying client
      this.client = new DiscordClient(channel.userId);
      await this.client.initialize();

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
        `Failed to initialize Discord adapter: ${this.lastError.message}`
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
  }

  async testConnection(): Promise<Result<{ latencyMs: number }>> {
    const start = Date.now();

    try {
      if (!this.client) {
        // Create temporary client for test
        if (!this.userId) {
          return err(integrationError('INVALID_CHANNEL', 'No user ID available for connection test'));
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
      tokenStatus: 'valid', // Bot token doesn't expire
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
      const channels = await this.client.getChannels();
      const channelsToSync = options?.conversationIds
        ? channels.filter(c => options.conversationIds!.includes(c.id))
        : channels;

      const limit = options?.limit ?? 100;

      for (const channel of channelsToSync) {
        try {
          const messages = await this.client.getMessages(channel.id, limit);

          // Filter by date if specified
          const filteredMessages = options?.since
            ? messages.filter(m => m.createdAt >= options.since!)
            : messages;

          // Store messages in database
          for (const msg of filteredMessages) {
            await this.storeMessage(msg, channel.id);
            messagesSynced++;
          }

          conversationsSynced++;
        } catch (error) {
          errors.push({
            conversationId: channel.id,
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
        hasMore: false, // Discord doesn't paginate in this implementation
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
      const messageId = await this.client.sendMessage(
        options.conversationId,
        options.content,
        options.replyToId
      );

      return ok({
        messageId: `discord_${messageId}`,
        externalId: messageId,
        sentAt: new Date(),
        threadId: options.threadId,
      });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Send failed';

      // Detect specific error types
      if (errorMessage.includes('rate limit')) {
        this.updateRateLimits({
          remaining: 0,
          resetAt: new Date(Date.now() + 60000), // Assume 1 minute reset
        });
        return err(integrationError('RATE_LIMITED', errorMessage, { retryable: true }));
      }

      if (errorMessage.includes('not found')) {
        return err(integrationError('CHANNEL_NOT_FOUND', errorMessage));
      }

      return err(integrationError('UNKNOWN', errorMessage));
    }
  }

  subscribe(onMessage: (msg: NormalizedMessage) => void): () => void {
    if (!this.client) {
      throw new Error('Adapter not initialized');
    }

    this.client.setupRealtimeHandlers(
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
      }
    );

    // Return unsubscribe function
    return () => {
      // Discord.js doesn't provide a clean way to unsubscribe specific handlers
      // The handlers will be cleaned up when disconnect() is called
    };
  }

  // Private helpers

  private async storeMessage(msg: DiscordMessageData, discordChannelId: string): Promise<void> {
    if (!this.channelId || !this.userId) return;

    // Find or create conversation
    let conversation = await prisma.conversation.findFirst({
      where: {
        externalId: discordChannelId,
        channelId: this.channelId,
      },
    });

    if (!conversation) {
      const channelInfo = await this.client!.getChannelInfo(discordChannelId);
      conversation = await prisma.conversation.create({
        data: {
          externalId: discordChannelId,
          channelId: this.channelId,
          userId: this.userId,
          title: channelInfo?.name || `Discord Channel ${discordChannelId}`,
          lastMessageAt: msg.createdAt,
        },
      });
    }

    // Determine if message is from us (the bot)
    const isFromMe = this.botUserId ? msg.author.id === this.botUserId : false;

    // Build sender identifier (Discord doesn't use email, use username#discriminator format)
    const senderFrom = msg.author.username;

    // Upsert message using channelId + externalId compound unique
    await prisma.message.upsert({
      where: {
        channelId_externalId: {
          channelId: this.channelId,
          externalId: msg.id,
        },
      },
      update: {
        content: msg.content,
      },
      create: {
        userId: this.userId,
        channelId: this.channelId,
        conversationId: conversation.id,
        externalId: msg.id,
        from: senderFrom,
        content: msg.content,
        direction: isFromMe ? 'OUTBOUND' : 'INBOUND',
        sentAt: msg.createdAt,
        metadata: {
          authorId: msg.author.id,
          authorAvatar: msg.author.avatar
            ? `https://cdn.discordapp.com/avatars/${msg.author.id}/${msg.author.avatar}.png`
            : null,
          guildId: msg.guildId,
          threadId: msg.threadId,
          attachments: msg.attachments,
        },
      },
    });
  }

  private updateRateLimits(state: RateLimitState): void {
    this.rateLimits = state;
  }
}
