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

// Types only - capabilities are loaded dynamically to reduce bundle size
import type { PrioritizeOutput } from '../capabilities/prioritize';
import type { SummarizeOutput } from '../capabilities/summarize';

interface OrchestratorOptions {
  // Whether to auto-execute approved actions
  autoExecute?: boolean;
  // Whether to run safety checks
  enableSafetyChecks?: boolean;
  // Event callback for real-time updates
  onEvent?: (event: OrchestratorEvent) => void;
}

interface OrchestratorEvent {
  type: 'processing' | 'decision' | 'safety_blocked' | 'queued' | 'executed' | 'error';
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

      // Step 2.5: Run background analysis for message events (fire-and-forget)
      // This runs prioritize/summarize in parallel with the main decision
      if (event.type === 'message') {
        this.runBackgroundAnalysis(event, context, settings).catch(error => {
          console.error('[Orchestrator] Background analysis error:', error);
        });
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
   * Run background analysis (prioritize + summarize) for a message event
   * This runs in parallel with the main decision and stores results in conversation metadata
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

    console.log('[Orchestrator] Running background analysis:', {
      prioritize: !!prioritizeEnabled,
      summarize: !!summarizeEnabled,
      conversationId: event.source?.conversationId,
    });

    const analysisResults: {
      priority?: PrioritizeOutput;
      summary?: SummarizeOutput;
      analyzedAt: string;
    } = {
      analyzedAt: new Date().toISOString(),
    };

    // Run analysis capabilities in parallel
    // Note: We bypass canHandle() here because it returns false for 'message' events
    // to prevent competing with AUTO_REPLY in the decision engine
    // Capabilities are dynamically imported to reduce initial bundle size
    const promises: Promise<void>[] = [];

    // Prioritize: needs content of at least 5 chars
    const content = event.payload?.content || '';
    const canPrioritize = prioritizeEnabled && content.trim().length >= 5;

    if (canPrioritize) {
      promises.push(
        import('../capabilities/prioritize')
          .then(({ prioritizeCapability }) => prioritizeCapability.execute({ event }, context))
          .then(result => {
            analysisResults.priority = result;
            console.log('[Orchestrator] Priority analysis complete:', result.priority);
          })
          .catch(error => {
            console.error('[Orchestrator] Priority analysis failed:', error);
          })
      );
    }

    // Summarize: needs at least 3 messages with 200+ chars total
    const recentMessages = context.conversation.recentMessages || [];
    const totalContent = recentMessages.map(m => m.content).join(' ');
    const canSummarize = summarizeEnabled &&
                         recentMessages.length >= 3 &&
                         totalContent.length >= 200;

    if (canSummarize) {
      promises.push(
        import('../capabilities/summarize')
          .then(({ summarizeCapability }) => summarizeCapability.execute({ event }, context))
          .then(result => {
            analysisResults.summary = result;
            console.log('[Orchestrator] Summary analysis complete');
          })
          .catch(error => {
            console.error('[Orchestrator] Summary analysis failed:', error);
          })
      );
    }

    // Wait for all analysis to complete
    await Promise.all(promises);

    // Store results in conversation metadata
    if (analysisResults.priority || analysisResults.summary) {
      try {
        const conversationId = event.source?.conversationId;
        if (conversationId) {
          // Get existing metadata
          const conversation = await prisma.conversation.findUnique({
            where: { id: conversationId },
            select: { metadata: true },
          });

          const existingMetadata = (conversation?.metadata as Record<string, unknown>) || {};

          // Serialize to plain JSON to satisfy Prisma's JSON type requirements
          const serializedResults = JSON.parse(JSON.stringify(analysisResults));

          // Update metadata with analysis results
          await prisma.conversation.update({
            where: { id: conversationId },
            data: {
              metadata: {
                ...existingMetadata,
                agentAnalysis: serializedResults,
              },
            },
          });

          console.log('[Orchestrator] Analysis results stored in conversation metadata');
        }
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
