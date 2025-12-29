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
