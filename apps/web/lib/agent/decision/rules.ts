/**
 * Decision Rules
 *
 * Mode-based rules that determine what the agent can do automatically.
 * These rules form the foundation of the decision engine.
 */

import type { ControlMode, AgentAction } from "@prisma/client";
import type { AgentContext, AgentEvent } from "../core/types";

/**
 * Rule evaluation result
 */
export interface RuleResult {
  allowed: boolean;
  requiresApproval: boolean;
  reason: string;
}

/**
 * Check if an action is allowed based on control mode
 */
export function evaluateModeRules(
  action: AgentAction,
  mode: ControlMode,
  context: AgentContext,
): RuleResult {
  switch (mode) {
    case "MANUAL":
      return {
        allowed: false,
        requiresApproval: false,
        reason:
          "Agent is in Manual mode - actions require explicit /ai commands",
      };

    case "SEMI_AUTO":
      return evaluateSemiAutoRules(action, context);

    case "FULL_AUTO":
      return evaluateFullAutoRules(action, context);

    default:
      return {
        allowed: false,
        requiresApproval: false,
        reason: `Unknown control mode: ${mode}`,
      };
  }
}

/**
 * Semi-Auto mode: Check feature settings to determine what's enabled
 */
function evaluateSemiAutoRules(
  action: AgentAction,
  context: AgentContext,
): RuleResult {
  const featureSetting = context.settings.featureSettings.find(
    (f) => f.action === action,
  );

  if (!featureSetting || !featureSetting.enabled) {
    return {
      allowed: false,
      requiresApproval: false,
      reason: `${action} is not enabled in Semi-Auto mode`,
    };
  }

  return {
    allowed: true,
    requiresApproval: featureSetting.requiresApproval,
    reason: featureSetting.requiresApproval
      ? `${action} enabled with approval required`
      : `${action} enabled for automatic execution`,
  };
}

/**
 * Full-Auto mode: Most actions allowed with safety checks
 */
function evaluateFullAutoRules(
  action: AgentAction,
  context: AgentContext,
): RuleResult {
  // Check if paused
  if (context.settings.isPaused) {
    return {
      allowed: false,
      requiresApproval: false,
      reason: "Agent is paused",
    };
  }

  // Check operating hours
  if (!context.time.isWithinOperatingHours) {
    return {
      allowed: false,
      requiresApproval: false,
      reason: "Outside operating hours",
    };
  }

  // Check feature settings (can override even in full auto)
  const featureSetting = context.settings.featureSettings.find(
    (f) => f.action === action,
  );

  if (featureSetting && !featureSetting.enabled) {
    return {
      allowed: false,
      requiresApproval: false,
      reason: `${action} is explicitly disabled`,
    };
  }

  // In Full Auto, require approval for sensitive actions
  // These actions are visible in the Pending Actions panel for user review
  const sensitiveActions: AgentAction[] = [
    "AUTO_REPLY", // Sending messages on user's behalf
    "AUTO_CALENDAR", // Creating calendar events
    "AUTO_ARCHIVE", // Archiving messages
  ];

  // Require approval if:
  // 1. It's a sensitive action AND no feature setting explicitly disables approval
  // 2. Feature setting explicitly requires approval
  const requiresApproval = sensitiveActions.includes(action)
    ? (featureSetting?.requiresApproval ?? true)
    : featureSetting?.requiresApproval === true;

  return {
    allowed: true,
    requiresApproval,
    reason: requiresApproval
      ? `${action} requires approval (review in Pending Actions)`
      : `${action} can execute automatically`,
  };
}

/**
 * Check contact rules for specific sender
 */
export function evaluateContactRules(
  context: AgentContext,
  event: AgentEvent,
): RuleResult {
  if (!context.contact?.ruleType) {
    return {
      allowed: true,
      requiresApproval: false,
      reason: "No specific contact rules",
    };
  }

  const ruleType = context.contact.ruleType;

  switch (ruleType) {
    case "BLOCKED":
      return {
        allowed: false,
        requiresApproval: false,
        reason: "Contact is blocked from agent actions",
      };

    case "ALWAYS_MANUAL":
      return {
        allowed: false,
        requiresApproval: false,
        reason: "Contact requires manual handling",
      };

    case "VIP":
      return {
        allowed: true,
        requiresApproval: true, // VIPs always need approval
        reason: "VIP contact - approval required",
      };

    case "TRUSTED":
      return {
        allowed: true,
        requiresApproval: false,
        reason: "Trusted contact - can auto-execute",
      };

    case "WORK":
    case "PERSONAL":
      return {
        allowed: true,
        requiresApproval: false,
        reason: `${ruleType} contact - standard rules apply`,
      };

    default:
      return {
        allowed: true,
        requiresApproval: false,
        reason: "Unknown rule type - allowing with standard rules",
      };
  }
}

/**
 * Check platform-specific rules
 */
export function evaluatePlatformRules(
  context: AgentContext,
  event: AgentEvent,
): RuleResult {
  const platformSetting = context.settings.platformSettings.find(
    (p) => p.platform === event.source.platform,
  );

  if (!platformSetting) {
    return {
      allowed: true,
      requiresApproval: false,
      reason: "No platform-specific rules",
    };
  }

  if (!platformSetting.enabled) {
    return {
      allowed: false,
      requiresApproval: false,
      reason: `Agent disabled for ${event.source.platform}`,
    };
  }

  // Platform can override control mode
  if (platformSetting.controlModeOverride) {
    const overrideMode = platformSetting.controlModeOverride;
    return {
      allowed: overrideMode !== "MANUAL",
      requiresApproval: overrideMode === "SEMI_AUTO",
      reason: `Platform override: ${overrideMode}`,
    };
  }

  return {
    allowed: true,
    requiresApproval: false,
    reason: "Platform enabled with default rules",
  };
}

/**
 * Calculate confidence threshold for auto-approval
 */
export function getConfidenceThresholds(context: AgentContext): {
  minConfidence: number;
  autoApprovalThreshold: number;
} {
  return {
    minConfidence: context.settings.minConfidenceThreshold,
    autoApprovalThreshold: context.settings.autoApprovalThreshold,
  };
}
