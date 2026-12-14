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

import { prisma } from "@/lib/db/prisma";
import {
  detectUrgency,
  categorizeMessage,
  uncategorized,
  urgencyUnknown,
} from "@/lib/ai/gemini-service";
import { fallBackOnConnectionFailure } from "@/lib/ai/connection-failure-log";
import type {
  AgentContext,
  AgentEvent,
  ConversationMessage,
} from "../core/types";
import type { AgentSettingsWithRelations } from "@/types/agent";
import { buildCrossPlatformContext as buildCrossPlatform } from "./cross-platform";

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

// ═══════════════════════════════════════════════════════════════════════════
// SIGNAL ANALYSIS THROTTLING
// The buildSignals() function calls AI (detectUrgency + categorizeMessage)
// This is very expensive - we should only do it for important messages
// ═══════════════════════════════════════════════════════════════════════════

const SIGNAL_ANALYSIS_THROTTLE_MS = 10 * 60 * 1000; // 10 minutes per conversation
const signalAnalysisCache = new Map<string, number>();

// Cleanup old entries
setInterval(() => {
  const now = Date.now();
  for (const [key, timestamp] of signalAnalysisCache) {
    if (now - timestamp > SIGNAL_ANALYSIS_THROTTLE_MS * 2) {
      signalAnalysisCache.delete(key);
    }
  }
}, 120000); // Cleanup every 2 minutes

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
    settings: AgentSettingsWithRelations,
  ): Promise<AgentContext> {
    // Check cache
    const cacheKey = this.getCacheKey(event);
    const cached = this.getFromCache(cacheKey);
    if (cached) {
      return cached;
    }

    // Build context in parallel where possible
    const [conversation, contact, user, timeContext, signals, crossPlatform] =
      await Promise.all([
        this.buildConversationContext(event),
        this.buildContactContext(event, settings),
        this.buildUserContext(event.userId),
        this.buildTimeContext(settings),
        this.options.enableAIAnalysis
          ? this.buildSignals(event)
          : Promise.resolve({}),
        // NEW: Build cross-platform context for unified relationship awareness
        this.buildCrossPlatformContext(event),
      ]);

    const context: AgentContext = {
      settings,
      controlMode: settings.controlMode,
      conversation,
      contact,
      user,
      time: timeContext,
      signals,
      crossPlatform, // NEW: Cross-platform relationship context
    };

    // Cache the context
    this.setCache(cacheKey, context);

    return context;
  }

  /**
   * Build conversation context with message history
   */
  private async buildConversationContext(
    event: AgentEvent,
  ): Promise<AgentContext["conversation"]> {
    const { conversationId, platform } = event.source;

    // Fetch recent messages
    const messages = await prisma.message.findMany({
      where: { conversationId },
      orderBy: { sentAt: "desc" },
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
        isFromUser: msg.direction === "OUTBOUND",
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
    settings: AgentSettingsWithRelations,
  ): Promise<AgentContext["contact"] | undefined> {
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

    // Check for contact rules (by contactId or emailPattern)
    const contactRule =
      settings.contactRules.find(
        (rule) => rule.contactId === contact.id,
      ) ??
      settings.contactRules.find((rule) => {
        if (!rule.emailPattern || !contact.email) return false;
        const pattern = rule.emailPattern;
        // Support wildcard patterns like "*@company.com"
        if (pattern.startsWith("*")) {
          return contact.email.toLowerCase().endsWith(pattern.slice(1).toLowerCase());
        }
        return contact.email.toLowerCase() === pattern.toLowerCase();
      });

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
      orderBy: { sentAt: "desc" },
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
    userId: string,
  ): Promise<AgentContext["user"]> {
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
    settings: AgentSettingsWithRelations,
  ): AgentContext["time"] {
    const now = new Date();
    const timezone = settings.operatingTimezone ?? "UTC";

    // Calculate user's local time
    let userLocalTime: Date;
    try {
      const formatter = new Intl.DateTimeFormat("en-US", {
        timeZone: timezone,
        hour: "numeric",
        minute: "numeric",
        hour12: false,
      });
      const parts = formatter.formatToParts(now);
      const hour = parseInt(parts.find((p) => p.type === "hour")?.value ?? "0");
      const minute = parseInt(
        parts.find((p) => p.type === "minute")?.value ?? "0",
      );

      userLocalTime = new Date(now);
      userLocalTime.setHours(hour, minute);
    } catch {
      userLocalTime = now;
    }

    // Check operating hours
    const isWithinOperatingHours = this.checkOperatingHours(
      settings,
      userLocalTime,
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
    localTime: Date,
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
   * Check if message content indicates importance (cheap heuristic check)
   */
  private isMessageImportant(content: string): boolean {
    if (!content || content.length < 10) return false;

    const lowercaseContent = content.toLowerCase();

    // Skip low-value messages
    const lowValuePatterns = [
      /^(lol|haha|nice|cool|ok|okay|sure|thanks|ty|np|gg|rip|yes|no|yeah|nah)$/i,
      /^[\p{Emoji}\s]+$/u,
      /^(hi|hey|hello|yo|sup)$/i,
    ];

    for (const pattern of lowValuePatterns) {
      if (pattern.test(content.trim())) return false;
    }

    // Check for high-importance indicators
    const importantPatterns = [
      /\b(urgent|asap|important|critical|deadline|emergency)\b/i,
      /\b(help|please|need|required|must|should)\b/i,
      /\b(question|problem|issue|error|bug|broken)\b/i,
      /\?/, // Has a question
      /\b(meeting|call|schedule|tomorrow|today|monday|tuesday|wednesday|thursday|friday)\b/i,
      /\$\d+|\d+\s*(usd|dollars?|euros?|pounds?)/i, // Money amounts
    ];

    for (const pattern of importantPatterns) {
      if (pattern.test(lowercaseContent)) return true;
    }

    // If message is reasonably long, it might be important
    if (content.length > 100) return true;

    return false;
  }

  /**
   * Build AI-derived signals (urgency, categories)
   *
   * OPTIMIZED: Only runs AI analysis for:
   * - Important messages (heuristic check)
   * - Conversations not analyzed in last 10 minutes
   * This dramatically reduces API calls
   */
  private async buildSignals(
    event: AgentEvent,
  ): Promise<AgentContext["signals"]> {
    try {
      const content = event.payload?.content || "";
      const conversationId = event.source?.conversationId;

      // OPTIMIZATION 1: Check if message is important enough for AI analysis
      if (!this.isMessageImportant(content)) {
        console.log(
          "[ContextManager] Skipping signal analysis - message not important",
        );
        return {};
      }

      // OPTIMIZATION 2: Throttle per conversation
      if (conversationId) {
        const lastAnalyzed = signalAnalysisCache.get(conversationId);
        if (lastAnalyzed) {
          const elapsed = Date.now() - lastAnalyzed;
          if (elapsed < SIGNAL_ANALYSIS_THROTTLE_MS) {
            console.log(
              `[ContextManager] Signal analysis throttled (analyzed ${Math.round(elapsed / 1000)}s ago)`,
            );
            return {};
          }
        }
        signalAnalysisCache.set(conversationId, Date.now());
      }

      console.log("[ContextManager] Running AI signal analysis");

      // Run urgency detection and categorization in parallel
      const requester = { userId: event.userId };
      const [urgencyResult, categoryResult] = await Promise.all([
        detectUrgency(requester, {
          id: event.id,
          content: event.payload.content,
          sender: event.payload.sender.id,
          senderName: event.payload.sender.name,
          timestamp: event.payload.timestamp,
          channel: event.source.platform,
        }).catch(fallBackOnConnectionFailure(event.userId, urgencyUnknown)),
        categorizeMessage(requester, {
          id: event.id,
          content: event.payload.content,
          sender: event.payload.sender.id,
          senderName: event.payload.sender.name,
          timestamp: event.payload.timestamp,
          channel: event.source.platform,
        }).catch(fallBackOnConnectionFailure(event.userId, uncategorized)),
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
      console.error("[ContextManager] Error building signals:", error);
      return {};
    }
  }

  /**
   * Build cross-platform context for unified relationship awareness
   *
   * This finds the contact across all platforms and gathers relationship
   * context from each, giving the AI a complete picture of the relationship.
   */
  private async buildCrossPlatformContext(
    event: AgentEvent,
  ): Promise<AgentContext["crossPlatform"]> {
    try {
      const { sender } = event.payload;
      const conversationId = event.source.conversationId;

      return await buildCrossPlatform({
        userId: event.userId,
        senderEmail: sender.email,
        senderName: sender.name,
        currentConversationId: conversationId,
      });
    } catch (error) {
      console.error(
        "[ContextManager] Error building cross-platform context:",
        error,
      );
      return undefined;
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
