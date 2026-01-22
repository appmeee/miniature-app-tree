/**
 * Agent Orchestrator
 *
 * The main coordinator for the agentic system. Handles the full lifecycle:
 * 1. Receive event
 * 2. Build context
 * 3. Make decision
 * 4. Run safety checks
 * 5. Execute or queue for approval
 * 6. Log and learn
 *
 * Design Pattern: Orchestrator (coordinates multiple components)
 * Integrates with existing RateLimiter and AuditLogger for consistency.
 */

import type { AgentEvent, AgentContext, AgentDecision, AgentActionPayload, ActionResult } from './types';
import type { AgentSettingsWithRelations } from '@/types/agent';
import { contextManager } from '../context/manager';
import { decisionEngine } from '../decision/engine';
import { actionExecutor } from '../action/executor';
import { queueForApproval, approveAction } from '../action/confirmation';
import { capabilityRegistry } from '../capabilities/registry';
import { safetyGuard } from '../safety/guard';
import { auditLogger } from '@/lib/monitoring/audit-logger';
import { matrixAdapter } from '../adapters/matrix-adapter';
import { prisma } from '@/lib/db/prisma';
import { dispatchWebhook } from '@/lib/api/webhook-dispatcher';
import { LRUCache } from 'lru-cache';

// Types only - capabilities are loaded dynamically to reduce bundle size
import type { PrioritizeOutput } from '../capabilities/prioritize';
import type { SummarizeOutput } from '../capabilities/summarize';
import { categorizeMessage, type Message as AIMessage } from '@/lib/ai/gemini-service';

import { getUserLimits } from '@/lib/billing/subscription';
import type { PlanLimits } from '@/lib/billing/plans';
import {
  checkQuotaByChannel,
  recordAiUsageByChannel,
  getAiCategory,
} from '@/lib/billing/usage';

// ═══════════════════════════════════════════════════════════════════════════
// ANALYSIS THROTTLING & RATE LIMITING
// Prevents excessive AI API calls by:
// 1. Throttling per-conversation (based on user's plan)
// 2. Rate limiting per-user (based on plan's aiAnalysesPerHour)
// 3. Filtering for relevance (only analyze DMs, mentions, recent messages)
//
// Limits are now plan-based - higher tiers get more generous limits
// ═══════════════════════════════════════════════════════════════════════════

// Default fallback limits (used if plan lookup fails)
const DEFAULT_THROTTLE_MS = 5 * 60 * 1000; // 5 minutes
const DEFAULT_MAX_ANALYSES_PER_HOUR = 30;
const DEFAULT_MAX_MESSAGE_AGE_DAYS = 30;

// LRU cache configuration - max 10000 entries to prevent unbounded memory growth
const LRU_MAX_SIZE = 10000;
const LIMITS_CACHE_TTL = 5 * 60 * 1000; // 5 minutes

// Track when conversations were last analyzed (LRU cache with TTL)
const conversationAnalysisCache = new LRUCache<string, number>({
  max: LRU_MAX_SIZE,
  ttl: DEFAULT_THROTTLE_MS * 2, // Auto-expire after 2x throttle period
});

// Track per-user analysis counts (resets hourly) - LRU cache
const userAnalysisCounts = new LRUCache<string, { count: number; resetAt: number; limit: number }>({
  max: LRU_MAX_SIZE,
  ttl: 60 * 60 * 1000, // 1 hour TTL matches reset period
});

// Cache user limits to avoid repeated DB calls - LRU cache with TTL
const userLimitsCache = new LRUCache<string, { limits: PlanLimits; expiresAt: number }>({
  max: LRU_MAX_SIZE,
  ttl: LIMITS_CACHE_TTL,
});

// Track background analysis failures for retry logic and metrics
const analysisFailureTracker = new LRUCache<string, { count: number; lastAttempt: number }>({
  max: LRU_MAX_SIZE,
  ttl: 30 * 60 * 1000, // 30 minute TTL
});

// Metrics for monitoring
let backgroundAnalysisMetrics = {
  totalAttempts: 0,
  successCount: 0,
  failureCount: 0,
  retriedCount: 0,
  lastResetAt: Date.now(),
};

const MAX_BACKGROUND_RETRIES = 2;
const BACKGROUND_RETRY_DELAY_MS = 2000;

/**
 * Get user's plan limits (with caching)
 */
async function getCachedUserLimits(userId: string): Promise<PlanLimits> {
  const cached = userLimitsCache.get(userId);
  if (cached && Date.now() < cached.expiresAt) {
    return cached.limits;
  }

  try {
    const limits = await getUserLimits(userId);
    userLimitsCache.set(userId, {
      limits,
      expiresAt: Date.now() + LIMITS_CACHE_TTL,
    });
    return limits;
  } catch (error) {
    console.error('[Orchestrator] Error fetching user limits:', error);
    // Return default free tier limits on error
    return {
      aiAnalysesPerHour: DEFAULT_MAX_ANALYSES_PER_HOUR,
      aiAnalysesPerDay: 50,
      conversationThrottleMinutes: 5,
      // Category-specific AI limits (free tier defaults)
      emailAiAnalysesPerHour: 5,
      emailAiAnalysesPerDay: 25,
      emailSummarizationEnabled: false,
      messageAiAnalysesPerHour: 20,
      messageAiAnalysesPerDay: 100,
      messagePrioritizationEnabled: true,
      messageSummarizationEnabled: false,
      accountsPerIntegration: {
        discord: 1, slack: 1, gmail: 1, outlook: 1, teams: 0,
        googlemessages: 0, googlevoice: 0, linkedin: 0,
        whatsapp: 1, imessage: 1, signal: 1, matrix: 1,
        googlecalendar: 1, calcom: 1,
      },
      discordSyncDays: DEFAULT_MAX_MESSAGE_AGE_DAYS,
      discordMessagesPerChannel: 20,
      discordGuildsAllowed: 3,
      slackSyncDays: DEFAULT_MAX_MESSAGE_AGE_DAYS,
      slackMessagesPerChannel: 20,
      slackWorkspacesAllowed: 3,
      totalIntegrationsAllowed: 3,
      smartRepliesPerDay: 10,
      messageHistoryDays: 30,
      autoReplyEnabled: false,
      prioritizationEnabled: true,
      summarizationEnabled: false,
      webhooksEnabled: false,
      apiAccessEnabled: false,
      customRulesEnabled: false,
      teamMembersAllowed: 1,
      desktop: {
        customThemes: false,
        customAccentColor: false,
        focusMode: false,
        messageScheduling: false,
        messageTemplates: 3,
        quickCompose: false,
        multiWindow: false,
        prioritySync: false,
        enhancedNotifications: false,
      },
    };
  }
}

interface OrchestratorOptions {
  // Whether to auto-execute approved actions
  autoExecute?: boolean;
  // Whether to run safety checks
  enableSafetyChecks?: boolean;
  // Event callback for real-time updates
  onEvent?: (event: OrchestratorEvent) => void;
}

interface OrchestratorEvent {
  type: 'processing' | 'decision' | 'safety_blocked' | 'queued' | 'executed' | 'error' | 'backgroundAnalysisFailed';
  timestamp: Date;
  data: Record<string, unknown>;
}

export class AgentOrchestrator {
  private options: Required<OrchestratorOptions>;

  constructor(options: OrchestratorOptions = {}) {
    this.options = {
      autoExecute: true,
      enableSafetyChecks: true,
      onEvent: options.onEvent ?? (() => {}),
      ...options,
    };

    // Register capabilities with decision engine
    const capabilities = capabilityRegistry.getAll();
    for (const capability of capabilities) {
      decisionEngine.registerCapability(capability);
    }

    // Register platform adapters with action executor
    actionExecutor.registerAdapter(matrixAdapter);
    // TODO: Register other adapters (Gmail, Slack, Discord, iMessage)
  }

  /**
   * Process an incoming event through the full agent pipeline
   */
  async process(
    event: AgentEvent
  ): Promise<{
    decision: AgentDecision | null;
    action: 'executed' | 'queued' | 'skipped' | 'blocked';
    result?: ActionResult;
    pendingId?: string;
    error?: string;
    safetyResult?: { blockedBy?: string; blockReason?: string };
  }> {
    const startTime = Date.now();

    try {
      // Emit processing event
      this.emit('processing', { eventId: event.id, eventType: event.type });
      console.log('[Orchestrator] Processing event:', { id: event.id, type: event.type, userId: event.userId });

      // Step 1: Get user's agent settings
      const settings = await this.getSettings(event.userId);
      if (!settings) {
        console.log('[Orchestrator] No settings found for user:', event.userId);
        return { decision: null, action: 'skipped', error: 'Agent not configured' };
      }
      console.log('[Orchestrator] Settings loaded:', {
        controlMode: settings.controlMode,
        isPaused: settings.isPaused,
        minConfidence: settings.minConfidenceThreshold,
        autoApproval: settings.autoApprovalThreshold
      });

      // Step 2: Build context
      const context = await contextManager.buildContext(event, settings);
      console.log('[Orchestrator] Context built:', {
        controlMode: context.controlMode,
        isWithinOperatingHours: context.time.isWithinOperatingHours,
        hasContact: !!context.contact,
        recentMessagesCount: context.conversation.recentMessages.length
      });

      // Step 2.5: Run background analysis for message events (fire-and-forget with retry)
      // This runs prioritize/summarize in parallel with the main decision
      if (event.type === 'message') {
        this.runBackgroundAnalysisWithRetry(event, context, settings);
      }

      // Step 3: Make decision
      console.log('[Orchestrator] Making decision...');
      const decision = await decisionEngine.decide(event, context);

      if (!decision) {
        console.log('[Orchestrator] No decision made - skipping');
        return { decision: null, action: 'skipped' };
      }
      console.log('[Orchestrator] Decision made:', {
        action: decision.action,
        confidence: decision.confidence,
        requiresApproval: decision.requiresApproval,
        reasoning: decision.reasoning
      });

      // Emit decision event
      this.emit('decision', {
        action: decision.action,
        confidence: decision.confidence,
        requiresApproval: decision.requiresApproval,
      });

      // Step 4: Run safety checks
      if (this.options.enableSafetyChecks) {
        const safetyResult = await safetyGuard.validate(decision, context, event);

        if (!safetyResult.passed) {
          this.emit('safety_blocked', {
            blockedBy: safetyResult.blockedBy,
            reason: safetyResult.blockReason,
            action: decision.action,
          });

          // Log safety block via existing AuditLogger
          await auditLogger.log({
            userId: context.user.id,
            action: 'SUSPICIOUS_ACTIVITY',
            level: 'WARNING',
            message: `Agent action blocked: ${safetyResult.blockReason}`,
            metadata: {
              agentAction: decision.action,
              blockedBy: safetyResult.blockedBy,
              confidence: decision.confidence,
              checksRun: safetyResult.checksRun,
            },
          });

          return {
            decision,
            action: 'blocked',
            safetyResult: {
              blockedBy: safetyResult.blockedBy,
              blockReason: safetyResult.blockReason,
            },
          };
        }

        // Log warnings if any
        if (safetyResult.warnings.length > 0) {
          decision.safetyChecks.warnings = safetyResult.warnings.map(w => w.message);
        }
      }

      // Step 5: Execute or queue based on approval requirement
      if (decision.requiresApproval) {
        const pendingId = await queueForApproval(decision, context, event);

        this.emit('queued', { pendingId, action: decision.action });

        // Log pending action
        await auditLogger.log({
          userId: context.user.id,
          action: 'SMART_REPLY_GENERATED',
          level: 'INFO',
          message: `Agent action queued for approval: ${decision.action}`,
          metadata: {
            pendingId,
            agentAction: decision.action,
            confidence: decision.confidence,
          },
        });

        // Dispatch webhook for pending action (fire-and-forget)
        dispatchWebhook(event.userId, 'agent.action_pending', {
          pendingId,
          action: decision.action,
          confidence: decision.confidence,
          proposedContent: decision.proposedContent,
          reasoning: decision.reasoning,
          conversationId: event.source.conversationId,
          platform: event.source.platform,
          createdAt: new Date().toISOString(),
        }).catch(err => console.error('[Orchestrator] Webhook dispatch error:', err));

        return { decision, action: 'queued', pendingId };
      }

      // Auto-execute if enabled
      if (this.options.autoExecute) {
        const payload = this.buildPayload(decision, event);
        const result = await actionExecutor.execute(payload, context);

        this.emit('executed', {
          success: result.success,
          action: decision.action,
          durationMs: Date.now() - startTime,
        });

        // Log execution via existing AuditLogger
        await auditLogger.log({
          userId: context.user.id,
          action: result.success ? 'MESSAGE_SENT' : 'CHANNEL_ERROR',
          level: result.success ? 'INFO' : 'ERROR',
          message: result.success
            ? `Agent executed: ${decision.action}`
            : `Agent action failed: ${result.error}`,
          metadata: {
            agentAction: decision.action,
            confidence: decision.confidence,
            durationMs: Date.now() - startTime,
            success: result.success,
          },
        });

        // Log learning data for successful auto-executions
        if (result.success) {
          await this.logLearningData(settings.id, decision, 'USED');

          // Dispatch webhook for executed action (fire-and-forget)
          dispatchWebhook(event.userId, 'agent.action_executed', {
            action: decision.action,
            confidence: decision.confidence,
            content: decision.proposedContent,
            reasoning: decision.reasoning,
            conversationId: event.source.conversationId,
            platform: event.source.platform,
            executedAt: new Date().toISOString(),
            wasAutoApproved: true,
          }).catch(err => console.error('[Orchestrator] Webhook dispatch error:', err));
        }

        return { decision, action: 'executed', result };
      }

      return { decision, action: 'skipped' };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';

      this.emit('error', { error: errorMessage, eventId: event.id });

      // Log error via existing AuditLogger
      await auditLogger.logError(
        'CHANNEL_ERROR',
        `Agent processing error: ${errorMessage}`,
        error instanceof Error ? error : undefined,
        { eventId: event.id }
      );

      return { decision: null, action: 'skipped', error: errorMessage };
    }
  }

  /**
   * Execute an approved pending action
   */
  async executeApproved(
    pendingId: string,
    userId: string,
    modifiedContent?: string
  ): Promise<ActionResult | null> {
    // Get the action payload
    const payload = await approveAction(pendingId, userId, modifiedContent);
    if (!payload) {
      return null;
    }

    // Get settings for context
    const settings = await this.getSettings(userId);
    if (!settings) {
      return null;
    }

    // Build minimal context for execution
    const context: AgentContext = {
      settings,
      controlMode: settings.controlMode,
      conversation: {
        id: payload.targetConversationId,
        platform: payload.targetPlatform,
        recentMessages: [],
      },
      user: {
        id: userId,
      },
      time: {
        current: new Date(),
        isWithinOperatingHours: true,
        userLocalTime: new Date(),
      },
      signals: {},
    };

    // Execute the action
    const result = await actionExecutor.execute(payload, context);

    // Log via AuditLogger
    await auditLogger.log({
      userId,
      action: result.success ? 'SMART_REPLY_USED' : 'CHANNEL_ERROR',
      level: result.success ? 'INFO' : 'ERROR',
      message: result.success
        ? `Approved action executed: ${payload.action}`
        : `Approved action failed: ${result.error}`,
      metadata: {
        pendingId,
        agentAction: payload.action,
        wasModified: !!modifiedContent,
      },
    });

    // Log learning data
    if (result.success) {
      await this.logLearningData(
        settings.id,
        {
          action: payload.action,
          confidence: payload.confidence,
          proposedContent: payload.content,
        },
        modifiedContent ? 'EDITED' : 'USED'
      );

      // Dispatch webhooks for approval and execution (fire-and-forget)
      dispatchWebhook(userId, 'agent.action_approved', {
        pendingId,
        action: payload.action,
        confidence: payload.confidence,
        wasModified: !!modifiedContent,
        approvedAt: new Date().toISOString(),
      }).catch(err => console.error('[Orchestrator] Webhook dispatch error:', err));

      dispatchWebhook(userId, 'agent.action_executed', {
        action: payload.action,
        confidence: payload.confidence,
        content: modifiedContent || payload.content,
        conversationId: payload.targetConversationId,
        platform: payload.targetPlatform,
        executedAt: new Date().toISOString(),
        wasAutoApproved: false,
        wasModified: !!modifiedContent,
      }).catch(err => console.error('[Orchestrator] Webhook dispatch error:', err));
    }

    return result;
  }

  /**
   * Get agent settings for a user
   */
  private async getSettings(userId: string): Promise<AgentSettingsWithRelations | null> {
    const settings = await prisma.agentSettings.findUnique({
      where: { userId },
      include: {
        featureSettings: true,
        platformSettings: true,
        contactRules: true,
      },
    });

    return settings as AgentSettingsWithRelations | null;
  }

  /**
   * Build action payload from decision
   */
  private buildPayload(decision: AgentDecision, event: AgentEvent): AgentActionPayload {
    return {
      id: `action_${Date.now()}`,
      action: decision.action,
      targetPlatform: event.source.platform,
      targetConversationId: event.source.conversationId,
      targetMessageId: event.payload.messageId,
      content: decision.proposedContent,
      metadata: decision.proposedMetadata,
      confidence: decision.confidence,
      reasoning: decision.reasoning,
      createdAt: new Date(),
      expiresAt: new Date(Date.now() + 60 * 60 * 1000), // 1 hour
    };
  }

  /**
   * Log learning data for feedback loop
   */
  private async logLearningData(
    settingsId: string,
    decision: { action: string; confidence: number; proposedContent?: string },
    feedbackType: 'USED' | 'EDITED' | 'REJECTED'
  ): Promise<void> {
    try {
      await prisma.agentLearningData.create({
        data: {
          agentSettingsId: settingsId,
          action: decision.action as any,
          feedbackType,
          proposedContent: decision.proposedContent,
          confidence: decision.confidence,
        },
      });
    } catch (error) {
      console.error('[Orchestrator] Error logging learning data:', error);
    }
  }

  /**
   * Check if message is relevant enough to analyze
   * Only analyze: DMs, mentions, replies to user, or high-intent messages
   */
  private isMessageRelevantForAnalysis(event: AgentEvent, context: AgentContext): boolean {
    const content = event.payload?.content?.toLowerCase() || '';
    const userName = context.user?.name?.toLowerCase() || '';
    const userEmail = context.user?.email?.toLowerCase() || '';

    // Always analyze direct messages (conversations with few participants)
    const recentMessages = context.conversation?.recentMessages || [];
    const uniqueSenders = new Set(recentMessages.map(m => m.sender));
    if (uniqueSenders.size <= 2) {
      return true; // Likely a DM or small group
    }

    // Check for user mentions
    if (userName && content.includes(`@${userName}`)) return true;
    if (userEmail && content.includes(userEmail.split('@')[0])) return true;

    // Check for high-intent indicators
    const highIntentPatterns = [
      /\b(urgent|asap|important|critical|deadline|help|please|need|required)\b/i,
      /\b(question|asking|wondering|could you|can you|would you)\b/i,
      /\?$/, // Ends with question mark
    ];

    for (const pattern of highIntentPatterns) {
      if (pattern.test(content)) return true;
    }

    // Skip generic/low-value messages
    const lowValuePatterns = [
      /^(lol|haha|nice|cool|ok|okay|sure|thanks|ty|np|gg|rip)$/i,
      /^[\p{Emoji}\s]+$/u, // Emoji-only messages
    ];

    for (const pattern of lowValuePatterns) {
      if (pattern.test(content.trim())) return false;
    }

    // Skip messages from busy channels (many recent messages from different senders)
    if (uniqueSenders.size > 5 && recentMessages.length >= 10) {
      return false; // Busy channel, probably not relevant
    }

    return true; // Default to analyzing if no clear signal
  }

  /**
   * Check if user is within their hourly analysis rate limit (plan-based)
   */
  private async checkUserAnalysisRateLimit(userId: string): Promise<boolean> {
    const now = Date.now();
    const userData = userAnalysisCounts.get(userId);

    // Get user's plan limits
    const limits = await getCachedUserLimits(userId);
    const maxPerHour = limits.aiAnalysesPerHour;

    // -1 means unlimited
    if (maxPerHour === -1) {
      return true;
    }

    if (!userData || now >= userData.resetAt) {
      // Reset or initialize counter
      userAnalysisCounts.set(userId, {
        count: 1,
        resetAt: now + 60 * 60 * 1000, // Reset in 1 hour
        limit: maxPerHour,
      });
      return true;
    }

    if (userData.count >= maxPerHour) {
      console.log(`[Orchestrator] User ${userId} exceeded analysis rate limit (${userData.count}/${maxPerHour}/hr)`);
      return false;
    }

    userData.count++;
    return true;
  }

  /**
   * Check if conversation was recently analyzed (throttle - plan-based)
   */
  private async isConversationThrottled(conversationId: string, userId: string): Promise<boolean> {
    const lastAnalyzed = conversationAnalysisCache.get(conversationId);
    if (!lastAnalyzed) return false;

    // Get user's plan limits
    const limits = await getCachedUserLimits(userId);
    const throttleMs = limits.conversationThrottleMinutes * 60 * 1000;

    const elapsed = Date.now() - lastAnalyzed;
    if (elapsed < throttleMs) {
      console.log(`[Orchestrator] Conversation ${conversationId} throttled (analyzed ${Math.round(elapsed / 1000)}s ago, throttle: ${limits.conversationThrottleMinutes}min)`);
      return true;
    }

    return false;
  }

  /**
   * Run background analysis with retry logic and failure tracking
   * This is the entry point for fire-and-forget background analysis
   */
  private runBackgroundAnalysisWithRetry(
    event: AgentEvent,
    context: AgentContext,
    settings: AgentSettingsWithRelations
  ): void {
    const analysisKey = `${event.userId}:${event.source?.conversationId || event.id}`;

    // Track metrics
    backgroundAnalysisMetrics.totalAttempts++;

    const attemptAnalysis = async (attempt: number = 0): Promise<void> => {
      try {
        await this.runBackgroundAnalysis(event, context, settings);

        // Success - update metrics and clear failure tracker
        backgroundAnalysisMetrics.successCount++;
        analysisFailureTracker.delete(analysisKey);

      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        const isTransient = errorMessage.toLowerCase().includes('timeout') ||
                           errorMessage.toLowerCase().includes('rate limit') ||
                           errorMessage.toLowerCase().includes('network') ||
                           errorMessage.toLowerCase().includes('503') ||
                           errorMessage.toLowerCase().includes('429');

        // Track failure
        const failures = analysisFailureTracker.get(analysisKey) || { count: 0, lastAttempt: 0 };
        failures.count++;
        failures.lastAttempt = Date.now();
        analysisFailureTracker.set(analysisKey, failures);

        // Retry if transient error and under retry limit
        if (isTransient && attempt < MAX_BACKGROUND_RETRIES) {
          backgroundAnalysisMetrics.retriedCount++;
          console.log(`[Orchestrator] Background analysis transient error, retrying (${attempt + 1}/${MAX_BACKGROUND_RETRIES}):`, errorMessage);

          // Exponential backoff
          await new Promise(resolve => setTimeout(resolve, BACKGROUND_RETRY_DELAY_MS * Math.pow(2, attempt)));
          return attemptAnalysis(attempt + 1);
        }

        // Final failure
        backgroundAnalysisMetrics.failureCount++;
        console.error(`[Orchestrator] Background analysis failed after ${attempt + 1} attempts:`, errorMessage);

        // Emit failure event for monitoring
        this.emit('backgroundAnalysisFailed', {
          eventId: event.id,
          userId: event.userId,
          conversationId: event.source?.conversationId,
          error: errorMessage,
          attempts: attempt + 1,
          totalFailures: failures.count,
        });
      }
    };

    // Start analysis (fire-and-forget)
    attemptAnalysis().catch(() => {
      // Catch any unhandled promise rejection (should not happen)
    });
  }

  /**
   * Get background analysis metrics (for monitoring endpoints)
   */
  static getMetrics() {
    return {
      ...backgroundAnalysisMetrics,
      // Reset metrics hourly
      shouldReset: Date.now() - backgroundAnalysisMetrics.lastResetAt > 60 * 60 * 1000,
    };
  }

  /**
   * Reset background analysis metrics
   */
  static resetMetrics() {
    backgroundAnalysisMetrics = {
      totalAttempts: 0,
      successCount: 0,
      failureCount: 0,
      retriedCount: 0,
      lastResetAt: Date.now(),
    };
  }

  /**
   * Run background analysis (prioritize + summarize) for a message event
   * This runs in parallel with the main decision and stores results in conversation metadata
   *
   * OPTIMIZATIONS:
   * - Throttle: Don't re-analyze same conversation within 5 minutes
   * - Rate limit: Max 30 analyses per user per hour
   * - Relevance filter: Only analyze DMs, mentions, high-intent messages
   * - Date filter: Only summarize messages within last 30 days
   */
  async runBackgroundAnalysis(
    event: AgentEvent,
    context: AgentContext,
    settings: AgentSettingsWithRelations
  ): Promise<void> {
    // Check if analysis features are enabled
    const prioritizeEnabled = settings.featureSettings?.find(
      f => f.action === 'AUTO_PRIORITIZE' && f.enabled
    );
    const summarizeEnabled = settings.featureSettings?.find(
      f => f.action === 'AUTO_SUMMARIZE' && f.enabled
    );

    if (!prioritizeEnabled && !summarizeEnabled) {
      return;
    }

    const conversationId = event.source?.conversationId;
    const platform = event.source?.platform;

    // OPTIMIZATION 1: Check if conversation was recently analyzed (throttle - plan-based)
    if (conversationId && await this.isConversationThrottled(conversationId, event.userId)) {
      return;
    }

    // OPTIMIZATION 2: Check category-specific quota (email vs messaging)
    if (platform) {
      const category = getAiCategory(platform);
      const quotaResult = await checkQuotaByChannel(event.userId, platform);

      if (!quotaResult.allowed) {
        console.log(`[Orchestrator] ${category} quota exceeded for user ${event.userId}: ${quotaResult.reason}`);
        return;
      }

      console.log(`[Orchestrator] ${category} quota check passed: ${quotaResult.used}/${quotaResult.limit} used today`);
    }

    // OPTIMIZATION 3: Check legacy user's hourly rate limit (plan-based) - fallback
    if (!await this.checkUserAnalysisRateLimit(event.userId)) {
      return;
    }

    // OPTIMIZATION 4: Check if message is relevant enough to analyze
    if (!this.isMessageRelevantForAnalysis(event, context)) {
      console.log('[Orchestrator] Skipping analysis - message not relevant');
      return;
    }

    // OPTIMIZATION 5: Check message age (only analyze recent messages - plan-based)
    const messageTimestamp = event.payload?.timestamp;
    if (messageTimestamp) {
      const limits = await getCachedUserLimits(event.userId);
      const messageAge = Date.now() - new Date(messageTimestamp).getTime();
      const maxAge = limits.messageHistoryDays * 24 * 60 * 60 * 1000;
      if (messageAge > maxAge) {
        console.log(`[Orchestrator] Skipping analysis - message older than ${limits.messageHistoryDays} days`);
        return;
      }
    }

    // Mark conversation as being analyzed
    if (conversationId) {
      conversationAnalysisCache.set(conversationId, Date.now());
    }

    console.log('[Orchestrator] Running background analysis:', {
      prioritize: !!prioritizeEnabled,
      summarize: !!summarizeEnabled,
      conversationId,
    });

    const analysisResults: {
      priority?: PrioritizeOutput;
      summary?: SummarizeOutput;
      category?: { categories: string[]; tags: string[] };
      analyzedAt: string;
    } = {
      analyzedAt: new Date().toISOString(),
    };

    const content = event.payload?.content || '';
    const canPrioritize = prioritizeEnabled && content.trim().length >= 5;

    if (canPrioritize) {
      // Run priority analysis and categorization in parallel since they're independent
      const sender = event.payload?.sender;
      const senderName = typeof sender === 'object' ? sender?.name : String(sender || 'unknown');
      const aiMessage: AIMessage = {
        id: event.payload?.messageId || event.id,
        content: content,
        sender: senderName,
        timestamp: new Date(event.payload?.timestamp || Date.now()),
        channel: event.source?.platform || 'unknown',
      };

      const [priorityResult, categoryResult] = await Promise.allSettled([
        // Priority analysis
        (async () => {
          const { prioritizeCapability } = await import('../capabilities/prioritize');
          const result = await prioritizeCapability.execute({ event }, context);
          console.log('[Orchestrator] Priority analysis complete:', result?.priority);
          // Record usage for priority analysis (category-specific billing)
          if (platform) {
            await recordAiUsageByChannel(event.userId, platform, 'prioritize');
          }
          return result;
        })(),
        // Categorization (runs in parallel with priority)
        (async () => {
          const result = await categorizeMessage(aiMessage);
          console.log('[Orchestrator] Categorization complete:', result);
          // Record usage for categorization (category-specific billing)
          if (platform) {
            await recordAiUsageByChannel(event.userId, platform, 'categorize');
          }
          return result;
        })(),
      ]);

      // Handle priority result
      if (priorityResult.status === 'fulfilled') {
        analysisResults.priority = priorityResult.value;
      } else {
        console.error('[Orchestrator] Priority analysis failed:', priorityResult.reason);
      }

      // Handle category result
      if (categoryResult.status === 'fulfilled') {
        analysisResults.category = categoryResult.value;
      } else {
        console.error('[Orchestrator] Categorization failed:', categoryResult.reason);
      }
    }

    const recentMessages = context.conversation.recentMessages || [];
    const totalContent = recentMessages.map(m => m.content).join(' ');
    let shouldSummarize = summarizeEnabled &&
                          recentMessages.length >= 3 &&
                          totalContent.length >= 200;

    // Skip summarization for low priority
    if (shouldSummarize && analysisResults.priority) {
      const { priority } = analysisResults.priority;
      if (priority === 'LOW' || priority === 'DEFER') {
        console.log(`[Orchestrator] Skipping summarization for ${priority} priority message`);
        shouldSummarize = false;
      }
    }

    // Skip if no new messages since last summary
    if (shouldSummarize) {
      const conversationId = event.source?.conversationId;
      if (conversationId) {
        const conversation = await prisma.conversation.findUnique({
          where: { id: conversationId },
          select: { lastAiSummaryAt: true, lastAiSummaryMsgId: true },
        });

        if (conversation?.lastAiSummaryAt) {
          const hasNewMessages = recentMessages.some(m => {
            const msgTime = new Date(m.timestamp).getTime();
            const lastSummaryTime = conversation.lastAiSummaryAt!.getTime();
            return msgTime > lastSummaryTime;
          });

          if (!hasNewMessages) {
            console.log('[Orchestrator] No new messages since last summary, skipping');
            shouldSummarize = false;
          }
        }
      }
    }

    if (shouldSummarize) {
      try {
        const { summarizeCapability } = await import('../capabilities/summarize');
        analysisResults.summary = await summarizeCapability.execute({ event }, context);
        console.log('[Orchestrator] Summary analysis complete');

        // Record usage for summarization (category-specific billing)
        if (platform) {
          await recordAiUsageByChannel(event.userId, platform, 'summarize');
        }
      } catch (error) {
        console.error('[Orchestrator] Summary analysis failed:', error);
      }
    }

    if (analysisResults.priority || analysisResults.summary) {
      try {
        const conversationId = event.source?.conversationId;
        const messageId = event.payload?.messageId;

        // Batch all DB operations in a single transaction to avoid N+1 queries
        await prisma.$transaction(async (tx) => {
          // Update message with AI analysis results
          if (messageId) {
            const updateData: {
              aiProcessedAt: Date;
              aiPriorityResult?: string;
              aiCategory?: string;
              aiTags?: string[];
            } = {
              aiProcessedAt: new Date(),
            };

            if (analysisResults.priority) {
              updateData.aiPriorityResult = JSON.stringify(analysisResults.priority);
            }
            if (analysisResults.category?.categories?.[0]) {
              updateData.aiCategory = analysisResults.category.categories[0];
            }
            if (analysisResults.category?.tags?.length) {
              updateData.aiTags = analysisResults.category.tags;
            }

            await tx.message.update({
              where: { id: messageId },
              data: updateData,
            });
            console.log('[Orchestrator] Message marked as AI-processed:', messageId);
          }

          // Update conversation metadata with analysis results
          if (conversationId) {
            // Get existing metadata
            const conversation = await tx.conversation.findUnique({
              where: { id: conversationId },
              select: { metadata: true },
            });

            const existingMetadata = (conversation?.metadata as Record<string, unknown>) || {};

            // Serialize to plain JSON to satisfy Prisma's JSON type requirements
            const serializedResults = JSON.parse(JSON.stringify(analysisResults));

            // Update metadata with analysis results + summary tracking
            await tx.conversation.update({
              where: { id: conversationId },
              data: {
                metadata: {
                  ...existingMetadata,
                  agentAnalysis: serializedResults,
                },
                // Track last summary for deduplication (if summary was generated)
                ...(analysisResults.summary && {
                  lastAiSummaryAt: new Date(),
                  lastAiSummaryMsgId: messageId,
                }),
              },
            });

            console.log('[Orchestrator] Analysis results stored in conversation metadata');
          }
        });
      } catch (error) {
        console.error('[Orchestrator] Failed to store analysis results:', error);
      }
    }
  }

  /**
   * Emit event to callback
   */
  private emit(type: OrchestratorEvent['type'], data: Record<string, unknown>): void {
    this.options.onEvent({
      type,
      timestamp: new Date(),
      data,
    });
  }
}

// Export factory function
export function createOrchestrator(options?: OrchestratorOptions): AgentOrchestrator {
  return new AgentOrchestrator(options);
}

// Export singleton for simple use cases
export const orchestrator = new AgentOrchestrator();
