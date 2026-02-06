/**
 * Safety Guard
 *
 * Orchestrates safety validation before agent actions execute.
 * Reuses existing RateLimiter and AuditLogger for consistency.
 *
 * Design Pattern: Chain of Responsibility + Strategy
 * - Validators run in priority order (lower = first)
 * - Any "block" result stops the chain
 * - Warnings are collected but don't block
 */

import { prisma } from "@/lib/db/prisma";
import { auditLogger } from "@/lib/monitoring/audit-logger";
import type {
  AgentDecision,
  AgentContext,
  AgentEvent,
  SafetyValidator,
  SafetyValidationResult,
} from "../core/types";

/**
 * Combined result from all safety checks
 */
export interface SafetyCheckResult {
  passed: boolean;
  blockedBy?: string;
  blockReason?: string;
  warnings: Array<{ validator: string; message: string }>;
  checksRun: string[];
}

/**
 * SafetyGuard - orchestrates all safety validators
 */
export class SafetyGuard {
  private validators: SafetyValidator[] = [];

  /**
   * Register a validator (automatically sorted by priority)
   */
  registerValidator(validator: SafetyValidator): void {
    this.validators.push(validator);
    this.validators.sort((a, b) => a.priority - b.priority);
  }

  /**
   * Run all validators against a decision
   */
  async validate(
    decision: AgentDecision,
    context: AgentContext,
    event: AgentEvent,
  ): Promise<SafetyCheckResult> {
    const warnings: SafetyCheckResult["warnings"] = [];
    const checksRun: string[] = [];

    for (const validator of this.validators) {
      checksRun.push(validator.name);

      try {
        const result = await validator.validate(decision, context, event);

        if (result.severity === "block" && !result.passed) {
          // Log the block
          await auditLogger.log({
            userId: context.user.id,
            action: "SUSPICIOUS_ACTIVITY",
            level: "SECURITY",
            message: `Agent action blocked by ${validator.name}`,
            metadata: {
              validator: validator.name,
              reason: result.reason,
              action: decision.action,
              confidence: decision.confidence,
            },
            riskScore: 40,
            riskFactors: ["agent_action_blocked"],
          });

          return {
            passed: false,
            blockedBy: validator.name,
            blockReason: result.reason,
            warnings,
            checksRun,
          };
        }

        if (result.severity === "warn" && !result.passed) {
          warnings.push({
            validator: validator.name,
            message: result.reason ?? "Unknown warning",
          });
        }
      } catch (error) {
        // Validator error - treat as warning, don't block
        console.error(
          `[SafetyGuard] Validator ${validator.name} failed:`,
          error,
        );
        warnings.push({
          validator: validator.name,
          message: "Validator threw an error",
        });
      }
    }

    return {
      passed: true,
      warnings,
      checksRun,
    };
  }

  /**
   * Get registered validators
   */
  getValidators(): SafetyValidator[] {
    return [...this.validators];
  }
}

// ============================================
// Built-in Validators (reusing existing code)
// ============================================

/**
 * Confidence Threshold Validator
 * Blocks actions below minimum confidence
 */
export class ConfidenceValidator implements SafetyValidator {
  readonly name = "ConfidenceThreshold";
  readonly priority = 10; // Run early

  async validate(
    decision: AgentDecision,
    context: AgentContext,
    _event: AgentEvent,
  ): Promise<SafetyValidationResult> {
    const minConfidence = context.settings.minConfidenceThreshold;

    if (decision.confidence < minConfidence) {
      return {
        passed: false,
        reason: `Confidence ${(decision.confidence * 100).toFixed(0)}% below threshold ${(minConfidence * 100).toFixed(0)}%`,
        severity: "block",
      };
    }

    return { passed: true, severity: "info" };
  }
}

/**
 * Rate Limit Validator
 * Uses database counts to respect user-configured limits
 */
export class RateLimitValidator implements SafetyValidator {
  readonly name = "RateLimit";
  readonly priority = 20;

  async validate(
    _decision: AgentDecision,
    context: AgentContext,
    _event: AgentEvent,
  ): Promise<SafetyValidationResult> {
    const { maxActionsPerHour, maxActionsPerDay } = context.settings;
    const settingsId = context.settings.id;
    const now = new Date();

    // Calculate time boundaries
    const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);
    const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);

    // Count actual executed actions from database (respects user settings)
    const [hourlyCount, dailyCount] = await Promise.all([
      prisma.agentActionHistory.count({
        where: {
          agentSettingsId: settingsId,
          status: "APPROVED",
          executedAt: { gte: oneHourAgo },
        },
      }),
      prisma.agentActionHistory.count({
        where: {
          agentSettingsId: settingsId,
          status: "APPROVED",
          executedAt: { gte: oneDayAgo },
        },
      }),
    ]);

    // Check hourly limit
    if (hourlyCount >= maxActionsPerHour) {
      return {
        passed: false,
        reason: `Hourly action limit reached (${hourlyCount}/${maxActionsPerHour} per hour)`,
        severity: "block",
      };
    }

    // Check daily limit
    if (dailyCount >= maxActionsPerDay) {
      return {
        passed: false,
        reason: `Daily action limit reached (${dailyCount}/${maxActionsPerDay} per day)`,
        severity: "block",
      };
    }

    // Warn if approaching limits
    const hourlyRemaining = maxActionsPerHour - hourlyCount;
    const dailyRemaining = maxActionsPerDay - dailyCount;

    if (hourlyRemaining <= 3) {
      return {
        passed: true,
        reason: `Approaching hourly limit (${hourlyRemaining} remaining)`,
        severity: "warn",
      };
    }

    if (dailyRemaining <= 10) {
      return {
        passed: true,
        reason: `Approaching daily limit (${dailyRemaining} remaining)`,
        severity: "warn",
      };
    }

    return { passed: true, severity: "info" };
  }
}

/**
 * Operating Hours Validator
 * Blocks actions outside configured operating hours
 */
export class OperatingHoursValidator implements SafetyValidator {
  readonly name = "OperatingHours";
  readonly priority = 15;

  async validate(
    _decision: AgentDecision,
    context: AgentContext,
    _event: AgentEvent,
  ): Promise<SafetyValidationResult> {
    // If no operating hours configured, always allow
    if (
      context.settings.operatingStartHour === null ||
      context.settings.operatingEndHour === null
    ) {
      return { passed: true, severity: "info" };
    }

    if (!context.time.isWithinOperatingHours) {
      // Check if this is urgent enough to override
      const isUrgent = (context.signals.urgencyScore ?? 0) > 0.8;

      if (isUrgent) {
        return {
          passed: true,
          reason: "Outside operating hours but urgent message",
          severity: "warn",
        };
      }

      return {
        passed: false,
        reason: "Outside configured operating hours",
        severity: "block",
      };
    }

    return { passed: true, severity: "info" };
  }
}

/**
 * Content Safety Validator
 * Checks for forbidden topics/patterns in proposed content
 */
export class ContentValidator implements SafetyValidator {
  readonly name = "ContentSafety";
  readonly priority = 30;

  // Patterns that should block auto-send
  private forbiddenPatterns = [
    /\b(password|credentials?|secret)\b/i,
    /\b(ssn|social\s*security)\b/i,
    /\b(credit\s*card|cc\s*number)\b/i,
    /\b(bank\s*account|routing\s*number)\b/i,
    /\b(api\s*key|access\s*token)\b/i,
  ];

  // Patterns that trigger warnings
  private warningPatterns = [
    /\b(urgent|asap|immediately)\b/i,
    /\b(confidential|private|sensitive)\b/i,
    /\b(legal|lawsuit|attorney)\b/i,
    /\b(terminate|fire|dismiss)\b/i,
  ];

  async validate(
    decision: AgentDecision,
    _context: AgentContext,
    _event: AgentEvent,
  ): Promise<SafetyValidationResult> {
    const content = decision.proposedContent ?? "";

    // Check forbidden patterns
    for (const pattern of this.forbiddenPatterns) {
      if (pattern.test(content)) {
        return {
          passed: false,
          reason: "Content contains potentially sensitive information",
          severity: "block",
        };
      }
    }

    // Check warning patterns
    for (const pattern of this.warningPatterns) {
      if (pattern.test(content)) {
        return {
          passed: true,
          reason: "Content may require careful review",
          severity: "warn",
        };
      }
    }

    return { passed: true, severity: "info" };
  }
}

/**
 * Contact Rule Validator
 * Enforces per-contact rules (VIP, blocked, etc.)
 */
export class ContactRuleValidator implements SafetyValidator {
  readonly name = "ContactRules";
  readonly priority = 5; // Run first

  async validate(
    _decision: AgentDecision,
    context: AgentContext,
    _event: AgentEvent,
  ): Promise<SafetyValidationResult> {
    const contactRule = context.contact?.ruleType;

    if (!contactRule) {
      return { passed: true, severity: "info" };
    }

    switch (contactRule) {
      case "BLOCKED":
        return {
          passed: false,
          reason: "Contact is blocked from automatic actions",
          severity: "block",
        };

      case "ALWAYS_MANUAL":
        return {
          passed: false,
          reason: "Contact requires manual handling",
          severity: "block",
        };

      case "VIP":
        return {
          passed: true,
          reason: "VIP contact - extra care recommended",
          severity: "warn",
        };

      default:
        return { passed: true, severity: "info" };
    }
  }
}

// ============================================
// Factory & Singleton
// ============================================

/**
 * Create a SafetyGuard with all default validators
 */
export function createSafetyGuard(): SafetyGuard {
  const guard = new SafetyGuard();

  // Register built-in validators in priority order
  guard.registerValidator(new ContactRuleValidator());
  guard.registerValidator(new ConfidenceValidator());
  guard.registerValidator(new OperatingHoursValidator());
  guard.registerValidator(new RateLimitValidator());
  guard.registerValidator(new ContentValidator());

  return guard;
}

// Export singleton
export const safetyGuard = createSafetyGuard();
