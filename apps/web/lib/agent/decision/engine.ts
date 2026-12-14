/**
 * Decision Engine
 *
 * The brain of the agentic system. Evaluates context and rules to decide:
 * 1. Should the agent act?
 * 2. What action should it take?
 * 3. Does it need approval?
 * 4. What content should it propose?
 */

import type { AgentAction } from "@prisma/client";
import { AIConnectionError } from "@/lib/ai/connection-errors";
import { noteConnectionFailure } from "@/lib/ai/connection-failure-log";
import type {
  AgentContext,
  AgentEvent,
  AgentDecision,
  AgentCapability,
  CrossPlatformContext,
} from "../core/types";
import {
  evaluateModeRules,
  evaluateContactRules,
  evaluatePlatformRules,
  getConfidenceThresholds,
} from "./rules";

// ═══════════════════════════════════════════════════════════════════════════
// CROSS-PLATFORM CONTEXT FORMATTING
// Format cross-platform context for AI prompt to enable unified decision-making
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Format cross-platform context for AI prompt
 * This gives the AI visibility into conversations on other platforms
 */
function formatCrossPlatformContext(
  crossPlatform?: CrossPlatformContext,
): string {
  if (!crossPlatform || crossPlatform.relatedConversations.length === 0) {
    return "";
  }

  const lines: string[] = [
    "",
    "## Cross-Platform Relationship Context",
    `Contact: ${crossPlatform.contact.name} (${crossPlatform.contact.platforms.join(", ")})`,
    `Total interactions: ${crossPlatform.relationshipSignals.totalInteractions}`,
  ];

  if (crossPlatform.relationshipSignals.primaryPlatform) {
    lines.push(
      `Primary platform: ${crossPlatform.relationshipSignals.primaryPlatform}`,
    );
  }

  if (crossPlatform.relationshipSignals.lastInteraction) {
    const lastDate = new Date(
      crossPlatform.relationshipSignals.lastInteraction,
    );
    lines.push(`Last interaction: ${lastDate.toLocaleDateString()}`);
  }

  if (crossPlatform.relatedConversations.length > 0) {
    lines.push("");
    lines.push("### Recent conversations on other platforms:");

    for (const conv of crossPlatform.relatedConversations) {
      lines.push(
        `**${conv.platform}** - ${conv.title || "Untitled"} (${conv.messageCount} messages)`,
      );

      for (const msg of conv.recentMessages) {
        const sender = msg.isFromUser ? "You" : msg.sender;
        const preview =
          msg.content.substring(0, 100) +
          (msg.content.length > 100 ? "..." : "");
        lines.push(`  - ${sender}: ${preview}`);
      }
    }
  }

  if (crossPlatform.relationshipSignals.pendingCommitments?.length) {
    lines.push("");
    lines.push("### Pending commitments:");
    for (const commitment of crossPlatform.relationshipSignals
      .pendingCommitments) {
      lines.push(`  - ${commitment}`);
    }
  }

  return lines.join("\n");
}

interface DecisionEngineOptions {
  // Minimum confidence to propose any action
  fallbackMinConfidence?: number;
}

const DEFAULT_OPTIONS: Required<DecisionEngineOptions> = {
  fallbackMinConfidence: 0.5,
};

// ═══════════════════════════════════════════════════════════════════════════
// IMPORTANCE FILTERING FOR AUTO-REPLY
// Only auto-reply to messages that are actually important
// This saves AI API calls and prevents spammy/unwanted auto-replies
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Check if a message is important enough to warrant auto-reply
 * Uses cheap heuristics to filter out low-value messages
 */
function isMessageImportantForReply(
  event: AgentEvent,
  context: AgentContext,
): { important: boolean; reason: string } {
  const content = event.payload?.content?.trim() || "";

  // Skip very short messages
  if (content.length < 15) {
    return { important: false, reason: "Message too short" };
  }

  const lowercaseContent = content.toLowerCase();

  // Skip low-value/casual messages
  const casualPatterns = [
    /^(lol|haha|nice|cool|ok|okay|sure|thanks|ty|np|gg|rip|yes|no|yeah|nah|yep|nope|k|kk)$/i,
    /^[\p{Emoji}\s]+$/u, // Emoji-only
    /^(hi|hey|hello|yo|sup|good morning|good night|gn|gm|morning)$/i,
    /^(brb|gtg|afk|bbl|ttyl|idk|nvm|wb)$/i, // Chat abbreviations
    /^\+1$/i, // Just +1
  ];

  for (const pattern of casualPatterns) {
    if (pattern.test(content)) {
      return { important: false, reason: "Casual/acknowledgment message" };
    }
  }

  // Direct messages (small conversations) are more likely important
  const recentMessages = context.conversation?.recentMessages || [];
  const uniqueSenders = new Set(recentMessages.map((m) => m.sender));
  const isDM = uniqueSenders.size <= 2;

  // Check if message requires a response (questions, requests)
  const requiresResponsePatterns = [
    /\?$/, // Ends with question mark
    /\b(can you|could you|would you|will you|please|help|need)\b/i,
    /\b(what|when|where|who|how|why)\s/i, // Question words
    /\b(urgent|asap|important|critical|deadline)\b/i,
    /\b(meeting|call|schedule|tomorrow|today)\b/i,
  ];

  let requiresResponse = false;
  for (const pattern of requiresResponsePatterns) {
    if (pattern.test(lowercaseContent)) {
      requiresResponse = true;
      break;
    }
  }

  // For DMs, we're more lenient
  if (isDM) {
    // DMs with requests or questions are important
    if (requiresResponse) {
      return { important: true, reason: "DM with question/request" };
    }
    // DMs that are reasonably long might need a response
    if (content.length > 100) {
      return { important: true, reason: "Long DM message" };
    }
  }

  // For group chats, only respond to messages that clearly require response
  if (!isDM) {
    // Check if user is mentioned
    const userName = context.user?.name?.toLowerCase() || "";
    const userEmail = context.user?.email?.toLowerCase() || "";

    const userMentioned =
      (userName && lowercaseContent.includes(`@${userName}`)) ||
      (userEmail && lowercaseContent.includes(userEmail.split("@")[0]));

    if (userMentioned && requiresResponse) {
      return {
        important: true,
        reason: "User mentioned with question/request",
      };
    }

    // Busy channels (5+ participants) - only respond if directly asked
    if (uniqueSenders.size > 5) {
      return { important: false, reason: "Busy channel - not directly asked" };
    }

    // For smaller groups, respond if it requires response
    if (requiresResponse) {
      return { important: true, reason: "Group message requiring response" };
    }
  }

  // Default: not important enough for auto-reply
  return { important: false, reason: "No clear response needed" };
}

export class DecisionEngine {
  private options: Required<DecisionEngineOptions>;
  private capabilities: Map<AgentAction, AgentCapability>;

  constructor(options: DecisionEngineOptions = {}) {
    this.options = { ...DEFAULT_OPTIONS, ...options };
    this.capabilities = new Map();
  }

  /**
   * Register a capability with the engine
   */
  registerCapability(capability: AgentCapability): void {
    this.capabilities.set(capability.action, capability);
  }

  /**
   * Get all registered capabilities
   */
  getCapabilities(): AgentCapability[] {
    return Array.from(this.capabilities.values());
  }

  /**
   * Make a decision for an incoming event
   */
  async decide(
    event: AgentEvent,
    context: AgentContext,
  ): Promise<AgentDecision | null> {
    console.log("[DecisionEngine] Starting decision for event:", event.id);

    // Step 1: Pre-flight checks
    const preflightResult = this.runPreflightChecks(context, event);
    if (!preflightResult.canProceed) {
      console.log(
        "[DecisionEngine] Pre-flight failed:",
        preflightResult.warnings,
      );
      return null;
    }
    console.log(
      "[DecisionEngine] Pre-flight passed, warnings:",
      preflightResult.warnings,
    );

    // Step 2: Find applicable capabilities
    const applicableCapabilities = this.findApplicableCapabilities(
      context,
      event,
    );
    console.log(
      "[DecisionEngine] Found capabilities:",
      applicableCapabilities.map((c) => c.name),
    );

    if (applicableCapabilities.length === 0) {
      console.log("[DecisionEngine] No applicable capabilities found");
      return null;
    }

    // Step 3: Estimate confidence for each capability
    const scoredCapabilities = await this.scoreCapabilities(
      applicableCapabilities,
      context,
      event,
    );
    console.log(
      "[DecisionEngine] Scored capabilities:",
      scoredCapabilities.map((s) => ({
        name: s.capability.name,
        confidence: s.confidence,
      })),
    );

    // Step 4: Select best capability
    const bestCapability = this.selectBestCapability(scoredCapabilities);
    if (!bestCapability) {
      console.log(
        "[DecisionEngine] No best capability selected (confidence too low?)",
      );
      return null;
    }
    console.log(
      "[DecisionEngine] Best capability:",
      bestCapability.capability.name,
      "confidence:",
      bestCapability.confidence,
    );

    // Step 5: Evaluate rules for the selected action
    const actionRules = this.evaluateActionRules(
      bestCapability.capability.action,
      context,
      event,
    );
    console.log("[DecisionEngine] Action rules result:", actionRules);

    if (!actionRules.allowed) {
      console.log("[DecisionEngine] Action not allowed by rules");
      return null;
    }

    // Step 6: Build the decision
    const { minConfidence, autoApprovalThreshold } =
      getConfidenceThresholds(context);
    console.log("[DecisionEngine] Thresholds:", {
      minConfidence,
      autoApprovalThreshold,
      capabilityConfidence: bestCapability.confidence,
    });

    // Check if confidence is too low
    if (bestCapability.confidence < minConfidence) {
      console.log(
        "[DecisionEngine] Confidence too low:",
        bestCapability.confidence,
        "<",
        minConfidence,
      );
      return null;
    }

    // Step 7: Execute capability to get proposed content
    let proposedContent: string | undefined;
    let proposedMetadata: Record<string, unknown> | undefined;

    try {
      console.log(
        "[DecisionEngine] Executing capability to generate content...",
      );
      const capabilityResult = await bestCapability.capability.execute(
        { event },
        context,
      );

      // Extract content based on action type
      if (bestCapability.capability.action === "AUTO_REPLY") {
        // GeneratedReply uses 'suggestion' not 'content'
        const replyResult = capabilityResult as {
          selectedReply?: { suggestion: string; confidence: number };
          replies?: Array<{ suggestion: string; confidence: number }>;
        };
        proposedContent =
          replyResult.selectedReply?.suggestion ||
          replyResult.replies?.[0]?.suggestion;
        proposedMetadata = { allReplies: replyResult.replies };
      } else if (bestCapability.capability.action === "AUTO_SUMMARIZE") {
        // SummarizeOutput uses 'summary' field
        const summaryResult = capabilityResult as {
          summary: string;
          keyPoints?: string[];
          actionItems?: unknown[];
        };
        proposedContent = summaryResult.summary;
        proposedMetadata = capabilityResult as Record<string, unknown>;
      } else if (bestCapability.capability.action === "AUTO_PRIORITIZE") {
        // PrioritizeOutput uses 'reasoning' for display
        const priorityResult = capabilityResult as {
          priority: string;
          score: number;
          reasoning: string;
        };
        proposedContent = `Priority: ${priorityResult.priority} (${priorityResult.score}%) - ${priorityResult.reasoning}`;
        proposedMetadata = capabilityResult as Record<string, unknown>;
      } else {
        // Generic content extraction
        proposedContent = (capabilityResult as { content?: string }).content;
        proposedMetadata = capabilityResult as Record<string, unknown>;
      }

      console.log(
        "[DecisionEngine] Generated content:",
        proposedContent?.substring(0, 100),
      );
    } catch (error) {
      if (error instanceof AIConnectionError) {
        noteConnectionFailure(event.userId, error);
      } else {
        console.error("[DecisionEngine] Failed to execute capability:", error);
      }
      // Continue with decision but without content - will need manual input
    }

    // Determine if approval is required
    const requiresApproval = this.determineApprovalRequired(
      bestCapability.confidence,
      autoApprovalThreshold,
      actionRules.requiresApproval,
      context,
    );

    const decision: AgentDecision = {
      action: bestCapability.capability.action,
      requiresApproval,
      confidence: bestCapability.confidence,
      proposedContent,
      proposedMetadata,
      reasoning: this.buildReasoning(
        bestCapability.capability,
        context,
        event,
        actionRules,
      ),
      safetyChecks: {
        passed: true,
        failedChecks: [],
        warnings: preflightResult.warnings,
      },
    };

    return decision;
  }

  /**
   * Run pre-flight checks before decision making
   */
  private runPreflightChecks(
    context: AgentContext,
    event: AgentEvent,
  ): { canProceed: boolean; warnings: string[] } {
    const warnings: string[] = [];

    // Check if agent is paused
    if (context.settings.isPaused) {
      return { canProceed: false, warnings: ["Agent is paused"] };
    }

    // Check if in manual mode
    if (context.controlMode === "MANUAL") {
      return { canProceed: false, warnings: ["Manual mode active"] };
    }

    // OPTIMIZATION: Check if message is important enough for auto-reply
    // This saves AI API calls by filtering out low-value messages early
    if (event.type === "message") {
      const importanceCheck = isMessageImportantForReply(event, context);
      if (!importanceCheck.important) {
        console.log(
          "[DecisionEngine] Skipping - message not important:",
          importanceCheck.reason,
        );
        return { canProceed: false, warnings: [importanceCheck.reason] };
      }
      console.log(
        "[DecisionEngine] Message is important:",
        importanceCheck.reason,
      );
    }

    // Check operating hours
    if (!context.time.isWithinOperatingHours) {
      warnings.push("Outside operating hours");
      // In Full Auto, we might still allow based on urgency
      if (context.controlMode !== "FULL_AUTO") {
        return { canProceed: false, warnings };
      }
      // Check if urgent
      if ((context.signals.urgencyScore ?? 0) < 0.8) {
        return { canProceed: false, warnings };
      }
      warnings.push("Proceeding due to high urgency despite outside hours");
    }

    // Check platform rules
    const platformRules = evaluatePlatformRules(context, event);
    if (!platformRules.allowed) {
      return { canProceed: false, warnings: [platformRules.reason] };
    }

    // Check contact rules
    const contactRules = evaluateContactRules(context, event);
    if (!contactRules.allowed) {
      return { canProceed: false, warnings: [contactRules.reason] };
    }

    if (contactRules.requiresApproval) {
      warnings.push(contactRules.reason);
    }

    return { canProceed: true, warnings };
  }

  /**
   * Find capabilities that can handle this event
   */
  private findApplicableCapabilities(
    context: AgentContext,
    event: AgentEvent,
  ): AgentCapability[] {
    const applicable: AgentCapability[] = [];

    for (const capability of this.capabilities.values()) {
      if (capability.canHandle(context, event)) {
        applicable.push(capability);
      }
    }

    return applicable;
  }

  /**
   * Score capabilities by estimated confidence
   */
  private async scoreCapabilities(
    capabilities: AgentCapability[],
    context: AgentContext,
    event: AgentEvent,
  ): Promise<Array<{ capability: AgentCapability; confidence: number }>> {
    const scored = await Promise.all(
      capabilities.map(async (capability) => {
        let confidence = 0.5; // Default confidence

        if (capability.estimateConfidence) {
          try {
            confidence = await capability.estimateConfidence(context, event);
          } catch (error) {
            console.error(
              `[DecisionEngine] Error estimating confidence for ${capability.name}:`,
              error,
            );
          }
        }

        return { capability, confidence };
      }),
    );

    // Sort by confidence descending
    return scored.sort((a, b) => b.confidence - a.confidence);
  }

  /**
   * Select the best capability based on scoring
   */
  private selectBestCapability(
    scored: Array<{ capability: AgentCapability; confidence: number }>,
  ): { capability: AgentCapability; confidence: number } | null {
    if (scored.length === 0) {
      return null;
    }

    const best = scored[0];

    // Only return if confidence meets fallback minimum
    if (best.confidence < this.options.fallbackMinConfidence) {
      return null;
    }

    return best;
  }

  /**
   * Evaluate all rules for an action
   *
   * Runs all rule evaluations in parallel for performance, then applies
   * short-circuit logic to determine final result.
   */
  private evaluateActionRules(
    action: AgentAction,
    context: AgentContext,
    event: AgentEvent,
  ): { allowed: boolean; requiresApproval: boolean; reasons: string[] } {
    // Run all rule evaluations in parallel - they are independent of each other
    // This improves performance when rule evaluators become async in the future
    const [modeResult, contactResult, platformResult] = [
      evaluateModeRules(action, context.controlMode, context),
      evaluateContactRules(context, event, action),
      evaluatePlatformRules(context, event),
    ];

    const reasons: string[] = [
      modeResult.reason,
      contactResult.reason,
      platformResult.reason,
    ];

    // Apply short-circuit logic: if any rule disallows, action is not allowed
    // Check in priority order: mode -> contact -> platform
    if (!modeResult.allowed) {
      return { allowed: false, requiresApproval: false, reasons };
    }

    if (!contactResult.allowed) {
      return { allowed: false, requiresApproval: false, reasons };
    }

    if (!platformResult.allowed) {
      return { allowed: false, requiresApproval: false, reasons };
    }

    // Combine approval requirements from all passing rules
    const requiresApproval =
      modeResult.requiresApproval ||
      contactResult.requiresApproval ||
      platformResult.requiresApproval;

    return { allowed: true, requiresApproval, reasons };
  }

  /**
   * Determine if approval is required based on all factors
   */
  private determineApprovalRequired(
    confidence: number,
    autoApprovalThreshold: number,
    rulesRequireApproval: boolean,
    context: AgentContext,
  ): boolean {
    // If rules require approval, always require it
    if (rulesRequireApproval) {
      return true;
    }

    // If confidence is below auto-approval threshold, require approval
    if (confidence < autoApprovalThreshold) {
      return true;
    }

    // In Semi-Auto mode, default to requiring approval
    if (context.controlMode === "SEMI_AUTO") {
      return true;
    }

    // High confidence in Full Auto mode - no approval needed
    return false;
  }

  /**
   * Build human-readable reasoning for the decision
   */
  private buildReasoning(
    capability: AgentCapability,
    context: AgentContext,
    event: AgentEvent,
    actionRules: { reasons: string[] },
  ): string {
    const parts: string[] = [];

    parts.push(`Selected action: ${capability.name}`);
    parts.push(`Control mode: ${context.controlMode}`);

    if (context.contact?.ruleType) {
      parts.push(`Contact type: ${context.contact.ruleType}`);
    }

    if (context.signals.urgencyScore) {
      parts.push(
        `Urgency: ${(context.signals.urgencyScore * 100).toFixed(0)}%`,
      );
    }

    if (context.signals.categories?.length) {
      parts.push(`Categories: ${context.signals.categories.join(", ")}`);
    }

    // Add cross-platform context summary if available
    if (context.crossPlatform?.relatedConversations.length) {
      const cp = context.crossPlatform;
      parts.push(
        `Cross-platform: ${cp.relatedConversations.length} related conversations on ${cp.contact.platforms.join(", ")}`,
      );
    }

    parts.push(...actionRules.reasons);

    return parts.join(" | ");
  }

  /**
   * Get formatted cross-platform context for AI prompt enhancement
   * This is exposed publicly so capabilities can include it in their prompts
   */
  getFormattedCrossPlatformContext(context: AgentContext): string {
    return formatCrossPlatformContext(context.crossPlatform);
  }
}

// Export singleton instance
export const decisionEngine = new DecisionEngine();
