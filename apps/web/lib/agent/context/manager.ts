/**
 * Context Manager
 *
 * Builds comprehensive context for AI decision-making by gathering:
 * - Agent settings and control mode
 * - Conversation history (sliding window)
 * - Contact relationship information
 * - User preferences and timezone
 * - Time-based signals (operating hours)
 * - Message urgency and categorization
 */

import { prisma } from '@/lib/db/prisma';
import { detectUrgency, categorizeMessage } from '@/lib/ai/gemini-service';
import type {
  AgentContext,
  AgentEvent,
  ConversationMessage,
} from '../core/types';
import type { AgentSettingsWithRelations } from '@/types/agent';

interface ContextManagerOptions {
  // Max messages to include in context window
  messageWindowSize?: number;
  // Whether to run AI analysis (urgency, categorization)
  enableAIAnalysis?: boolean;
  // Cache TTL in milliseconds
  cacheTTL?: number;
}

const DEFAULT_OPTIONS: Required<ContextManagerOptions> = {
  messageWindowSize: 10,
  enableAIAnalysis: true,
  cacheTTL: 60000, // 1 minute
};

// Simple in-memory cache for context
const contextCache = new Map<
  string,
  { context: AgentContext; expiresAt: Date }
>();

export class ContextManager {
  private options: Required<ContextManagerOptions>;

  constructor(options: ContextManagerOptions = {}) {
    this.options = { ...DEFAULT_OPTIONS, ...options };
  }

  /**
   * Build complete context for an incoming event
   */
  async buildContext(
    event: AgentEvent,
    settings: AgentSettingsWithRelations
  ): Promise<AgentContext> {
    // Check cache
    const cacheKey = this.getCacheKey(event);
    const cached = this.getFromCache(cacheKey);
    if (cached) {
      return cached;
    }

    // Build context in parallel where possible
    const [conversation, contact, user, timeContext, signals] =
      await Promise.all([
        this.buildConversationContext(event),
        this.buildContactContext(event, settings),
        this.buildUserContext(event.userId),
        this.buildTimeContext(settings),
        this.options.enableAIAnalysis
          ? this.buildSignals(event)
          : Promise.resolve({}),
      ]);

    const context: AgentContext = {
      settings,
      controlMode: settings.controlMode,
      conversation,
      contact,
      user,
      time: timeContext,
      signals,
    };

    // Cache the context
    this.setCache(cacheKey, context);

    return context;
  }

  /**
   * Build conversation context with message history
   */
  private async buildConversationContext(
    event: AgentEvent
  ): Promise<AgentContext['conversation']> {
    const { conversationId, platform } = event.source;

    // Fetch recent messages
    const messages = await prisma.message.findMany({
      where: { conversationId },
      orderBy: { sentAt: 'desc' },
      take: this.options.messageWindowSize,
      select: {
        id: true,
        content: true,
        from: true,
        direction: true,
        sentAt: true,
      },
    });

    // Convert to context format (reverse to chronological order)
    const recentMessages: ConversationMessage[] = messages
      .reverse()
      .map((msg) => ({
        id: msg.id,
        content: msg.content,
        sender: msg.from,
        isFromUser: msg.direction === 'OUTBOUND',
        timestamp: msg.sentAt,
      }));

    // Get conversation details
    const conversation = await prisma.conversation.findUnique({
      where: { id: conversationId },
      select: {
        id: true,
        title: true,
      },
    });

    return {
      id: conversationId,
      platform,
      recentMessages,
      summary: conversation?.title ?? undefined,
    };
  }

  /**
   * Build contact context with relationship info
   */
  private async buildContactContext(
    event: AgentEvent,
    settings: AgentSettingsWithRelations
  ): Promise<AgentContext['contact'] | undefined> {
    const { sender } = event.payload;

    // Find contact by email
    const contact = sender.email
      ? await prisma.contact.findFirst({
          where: {
            userId: event.userId,
            email: sender.email,
          },
        })
      : null;

    if (!contact) {
      return undefined;
    }

    // Check for contact rules
    const contactRule = settings.contactRules.find(
      (rule) => rule.contactId === contact.id
    );

    // Get message count for this contact
    const messageCount = await prisma.message.count({
      where: {
        userId: event.userId,
        from: contact.email ?? contact.name ?? undefined,
      },
    });

    // Get last interaction
    const lastMessage = await prisma.message.findFirst({
      where: {
        userId: event.userId,
        from: contact.email ?? contact.name ?? undefined,
      },
      orderBy: { sentAt: 'desc' },
      select: { sentAt: true },
    });

    return {
      id: contact.id,
      name: contact.name ?? sender.name,
      email: contact.email ?? sender.email,
      ruleType: contactRule?.ruleType,
      notes: contactRule?.contextNotes ?? undefined,
      interactionHistory: {
        totalMessages: messageCount,
        lastInteraction: lastMessage?.sentAt,
      },
    };
  }

  /**
   * Build user context
   */
  private async buildUserContext(
    userId: string
  ): Promise<AgentContext['user']> {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        email: true,
      },
    });

    return {
      id: userId,
      name: user?.name ?? undefined,
      email: user?.email ?? undefined,
      timezone: undefined, // TODO: Add user timezone to User model
    };
  }

  /**
   * Build time context for operating hours awareness
   */
  private buildTimeContext(
    settings: AgentSettingsWithRelations
  ): AgentContext['time'] {
    const now = new Date();
    const timezone = settings.operatingTimezone ?? 'UTC';

    // Calculate user's local time
    let userLocalTime: Date;
    try {
      const formatter = new Intl.DateTimeFormat('en-US', {
        timeZone: timezone,
        hour: 'numeric',
        minute: 'numeric',
        hour12: false,
      });
      const parts = formatter.formatToParts(now);
      const hour = parseInt(
        parts.find((p) => p.type === 'hour')?.value ?? '0'
      );
      const minute = parseInt(
        parts.find((p) => p.type === 'minute')?.value ?? '0'
      );

      userLocalTime = new Date(now);
      userLocalTime.setHours(hour, minute);
    } catch {
      userLocalTime = now;
    }

    // Check operating hours
    const isWithinOperatingHours = this.checkOperatingHours(
      settings,
      userLocalTime
    );

    return {
      current: now,
      isWithinOperatingHours,
      userLocalTime,
    };
  }

  /**
   * Check if current time is within operating hours
   */
  private checkOperatingHours(
    settings: AgentSettingsWithRelations,
    localTime: Date
  ): boolean {
    // If no operating hours set, always active
    if (
      settings.operatingStartHour === null ||
      settings.operatingEndHour === null
    ) {
      return true;
    }

    const currentHour = localTime.getHours();
    const currentDay = localTime.getDay();

    // Check operating days
    if (
      settings.operatingDays &&
      settings.operatingDays.length > 0 &&
      !settings.operatingDays.includes(currentDay)
    ) {
      return false;
    }

    // Check operating hours
    const start = settings.operatingStartHour;
    const end = settings.operatingEndHour;

    if (start <= end) {
      // Normal hours (e.g., 9-17)
      return currentHour >= start && currentHour < end;
    } else {
      // Overnight hours (e.g., 22-6)
      return currentHour >= start || currentHour < end;
    }
  }

  /**
   * Build AI-derived signals (urgency, categories)
   */
  private async buildSignals(
    event: AgentEvent
  ): Promise<AgentContext['signals']> {
    try {
      // Run urgency detection and categorization in parallel
      const [urgencyResult, categoryResult] = await Promise.all([
        detectUrgency({
          id: event.id,
          content: event.payload.content,
          sender: event.payload.sender.id,
          senderName: event.payload.sender.name,
          timestamp: event.payload.timestamp,
          channel: event.source.platform,
        }),
        categorizeMessage({
          id: event.id,
          content: event.payload.content,
          sender: event.payload.sender.id,
          senderName: event.payload.sender.name,
          timestamp: event.payload.timestamp,
          channel: event.source.platform,
        }),
      ]);

      return {
        urgencyScore: urgencyResult.isUrgent
          ? urgencyResult.confidence
          : 1 - urgencyResult.confidence,
        urgencyIndicators: urgencyResult.indicators,
        categories: categoryResult.categories,
        tags: categoryResult.tags,
      };
    } catch (error) {
      console.error('[ContextManager] Error building signals:', error);
      return {};
    }
  }

  /**
   * Generate cache key for an event
   */
  private getCacheKey(event: AgentEvent): string {
    return `${event.userId}:${event.source.conversationId}:${event.id}`;
  }

  /**
   * Get context from cache if not expired
   */
  private getFromCache(key: string): AgentContext | undefined {
    const cached = contextCache.get(key);
    if (!cached) return undefined;

    if (new Date() > cached.expiresAt) {
      contextCache.delete(key);
      return undefined;
    }

    return cached.context;
  }

  /**
   * Store context in cache
   */
  private setCache(key: string, context: AgentContext): void {
    contextCache.set(key, {
      context,
      expiresAt: new Date(Date.now() + this.options.cacheTTL),
    });
  }

  /**
   * Clear cache (useful for testing or force refresh)
   */
  clearCache(): void {
    contextCache.clear();
  }
}

// Export singleton instance
export const contextManager = new ContextManager();
