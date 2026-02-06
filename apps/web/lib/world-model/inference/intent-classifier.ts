/**
 * Intent Classifier
 *
 * Classifies the intent/goal of a message or draft using a rules-first approach
 * with keyword and pattern matching. Extracts slots for structured intents and
 * determines available actions based on detected intent.
 */

import type {
  IntentState,
  SlotValue,
  SupportedAction,
  InferenceProvenance,
} from "../types";

// =============================================================================
// TYPES
// =============================================================================

/** Result of intent classification with provenance tracking */
export interface InferenceResult<T> {
  result: T;
  provenance: InferenceProvenance;
}

/** Pattern definition for intent matching */
interface IntentPattern {
  intent: IntentState["detectedGoal"];
  patterns: RegExp[];
  keywords: string[];
  weight: number;
}

/** Slot extraction pattern */
interface SlotPattern {
  slotName: string;
  patterns: RegExp[];
  extractor: (match: RegExpMatchArray) => unknown;
}

/** Match result with confidence scoring */
interface IntentMatch {
  intent: IntentState["detectedGoal"];
  score: number;
  matchedPatterns: string[];
}

// =============================================================================
// CONSTANTS
// =============================================================================

const MODEL_VERSION = "1.0.0";

/** Required slots for each intent type */
const REQUIRED_SLOTS: Record<IntentState["detectedGoal"], string[]> = {
  schedule_meeting: ["time", "participants"],
  request_action: ["action"],
  request_information: ["information_needed"],
  provide_update: [],
  follow_up: ["topic"],
  confirm_receipt: [],
  make_introduction: ["introduced_parties"],
  maintain_relationship: [],
  decline_gracefully: ["declined_item"],
  unknown: [],
};

/** Supported actions for each intent type */
const INTENT_ACTIONS: Record<IntentState["detectedGoal"], SupportedAction[]> = {
  schedule_meeting: [
    { type: "propose_times", available: true },
    { type: "check_calendar", available: true },
    { type: "send_calendar_invite", available: true },
    { type: "suggest_duration", available: true },
  ],
  request_action: [
    { type: "acknowledge_request", available: true },
    { type: "clarify_requirements", available: true },
    { type: "provide_timeline", available: true },
  ],
  request_information: [
    { type: "provide_answer", available: true },
    { type: "redirect_to_resource", available: true },
    { type: "request_clarification", available: true },
  ],
  provide_update: [
    { type: "acknowledge_update", available: true },
    { type: "request_more_details", available: true },
  ],
  follow_up: [
    { type: "provide_status", available: true },
    { type: "apologize_for_delay", available: true },
    { type: "set_reminder", available: true },
  ],
  confirm_receipt: [{ type: "acknowledge", available: true }],
  make_introduction: [
    { type: "accept_introduction", available: true },
    { type: "suggest_meeting_time", available: true },
  ],
  maintain_relationship: [
    { type: "reciprocate_greeting", available: true },
    { type: "share_update", available: true },
  ],
  decline_gracefully: [
    { type: "offer_alternative", available: true },
    { type: "suggest_future_time", available: true },
  ],
  unknown: [{ type: "request_clarification", available: true }],
};

// =============================================================================
// INTENT PATTERNS
// =============================================================================

const INTENT_PATTERNS: IntentPattern[] = [
  // Schedule Meeting
  {
    intent: "schedule_meeting",
    patterns: [
      /\b(let'?s?\s+)?meet\b/i,
      /\bschedule\s+(a\s+)?(meeting|call|chat|sync)\b/i,
      /\b(can|could)\s+we\s+(meet|talk|chat|hop\s+on\s+a\s+call)\b/i,
      /\bfind\s+(a\s+)?time\s+(to\s+)?(meet|talk|discuss)\b/i,
      /\b(set\s+up|arrange|book)\s+(a\s+)?(meeting|call)\b/i,
      /\bwhen\s+(are\s+you|would\s+you\s+be)\s+available\b/i,
      /\bput\s+(something\s+)?on\s+(the\s+)?calendar\b/i,
      /\bhow\s+about\s+(we\s+)?(meet|talk|chat)\b/i,
      /\b(zoom|teams|google\s+meet)\s+call\b/i,
    ],
    keywords: [
      "meet",
      "meeting",
      "call",
      "schedule",
      "calendar",
      "availability",
      "sync",
      "catch up",
    ],
    weight: 1.0,
  },

  // Request Action
  {
    intent: "request_action",
    patterns: [
      /\b(please|pls|kindly)\s+\w+/i,
      /\b(can|could|would)\s+you\s+(please\s+)?\w+/i,
      /\b(i\s+)?need\s+you\s+to\b/i,
      /\bmake\s+sure\s+(to|that)\b/i,
      /\bdon'?t\s+forget\s+to\b/i,
      /\bremember\s+to\b/i,
      /\b(send|share|forward|provide|complete|finish|review|approve|submit)\b/i,
      /\b(i'?d\s+)?like\s+you\s+to\b/i,
      /\bwould\s+you\s+mind\b/i,
      /\b(asap|urgently|immediately)\b/i,
    ],
    keywords: [
      "please",
      "need",
      "send",
      "share",
      "complete",
      "review",
      "approve",
      "submit",
      "forward",
      "asap",
    ],
    weight: 0.9,
  },

  // Request Information
  {
    intent: "request_information",
    patterns: [
      /^(who|what|when|where|why|how|which)\b/i,
      /\b(who|what|when|where|why|how|which)\s+(is|are|was|were|do|does|did|can|could|would|should)\b/i,
      /\?$/,
      /\b(can|could)\s+you\s+(tell|explain|clarify|describe)\b/i,
      /\bdo\s+you\s+know\b/i,
      /\bany\s+(idea|thoughts|info|information)\s+(on|about)\b/i,
      /\bwondering\s+(if|about|whether)\b/i,
      /\bcurious\s+(about|to\s+know)\b/i,
      /\bwhat'?s\s+the\s+(status|update)\b/i,
    ],
    keywords: [
      "who",
      "what",
      "when",
      "where",
      "why",
      "how",
      "which",
      "status",
      "update",
    ],
    weight: 0.85,
  },

  // Provide Update
  {
    intent: "provide_update",
    patterns: [
      /\b(just\s+)?(wanted\s+to\s+)?(update|let\s+you\s+know|inform\s+you)\b/i,
      /\bfyi\b/i,
      /\b(heads\s+up|quick\s+update|status\s+update)\b/i,
      /\b(wanted\s+to\s+)?share\s+(an?\s+)?(update|news)\b/i,
      /\bjust\s+so\s+you\s+know\b/i,
      /\b(for\s+your\s+information|for\s+your\s+reference)\b/i,
      /\bthe\s+latest\s+(is|update)\b/i,
      /\bto\s+keep\s+you\s+(in\s+the\s+loop|informed|posted)\b/i,
    ],
    keywords: [
      "update",
      "fyi",
      "letting you know",
      "heads up",
      "share",
      "inform",
      "news",
    ],
    weight: 0.8,
  },

  // Follow Up
  {
    intent: "follow_up",
    patterns: [
      /\b(following\s+up|follow-?up|circling\s+back)\b/i,
      /\b(checking|just\s+checking)\s+(in|on)\b/i,
      /\bany\s+(update|progress|news)\s*(on|about|regarding)?\b/i,
      /\b(gentle\s+)?reminder\b/i,
      /\bwanted\s+to\s+(check|see|follow)\b/i,
      /\bbumping\s+this\b/i,
      /\bloop(ing)?\s+back\b/i,
      /\bwhere\s+(are\s+we|do\s+we\s+stand)\b/i,
      /\bstatus\s+check\b/i,
    ],
    keywords: [
      "following up",
      "checking in",
      "reminder",
      "any update",
      "circling back",
      "bump",
    ],
    weight: 0.85,
  },

  // Confirm Receipt
  {
    intent: "confirm_receipt",
    patterns: [
      /\b(got\s+it|received|noted)\b/i,
      /\b(thanks\s+for\s+)?sending\b/i,
      /\b(confirming|confirmed)\s+(receipt|i\s+received)\b/i,
      /\bthis\s+is\s+to\s+confirm\b/i,
      /\backnowledged\b/i,
      /\bwill\s+(do|take\s+a\s+look|review)\b/i,
      /\b(sounds\s+good|perfect|great|excellent)\b/i,
    ],
    keywords: [
      "got it",
      "received",
      "confirmed",
      "acknowledged",
      "thanks for sending",
      "will do",
    ],
    weight: 0.75,
  },

  // Make Introduction
  {
    intent: "make_introduction",
    patterns: [
      /\b(i'?d?\s+like\s+to\s+)?introduc(e|ing)\b/i,
      /\bmeet\s+\w+\s*,\s*\w+/i, // "Meet John, he..."
      /\bconnect(ing)?\s+you\s+with\b/i,
      /\bputting\s+you\s+(two\s+)?in\s+touch\b/i,
      /\b(this\s+is|here'?s)\s+\w+\s*(from|at|who)\b/i,
      /\bi\s+think\s+you\s+(two\s+)?should\s+(meet|connect)\b/i,
      /\byou\s+should\s+(meet|know|talk\s+to)\b/i,
    ],
    keywords: [
      "introducing",
      "meet",
      "connect you with",
      "in touch",
      "this is",
    ],
    weight: 0.9,
  },

  // Maintain Relationship
  {
    intent: "maintain_relationship",
    patterns: [
      /^(hi|hey|hello|good\s+(morning|afternoon|evening))\b/i,
      /\bhow\s+(are\s+you|have\s+you\s+been|is\s+everything)\b/i,
      /\bhope\s+(you'?re?|this\s+finds\s+you)\s+well\b/i,
      /\b(long\s+time|it'?s\s+been\s+a\s+while)\b/i,
      /\bthinking\s+(of|about)\s+you\b/i,
      /\bjust\s+(saying\s+)?hi\b/i,
      /\bhope\s+all\s+is\s+well\b/i,
      /\bhappy\s+(monday|friday|weekend|holidays?|birthday|new\s+year)\b/i,
    ],
    keywords: [
      "hi",
      "hello",
      "how are you",
      "hope you're well",
      "long time",
      "checking in",
    ],
    weight: 0.7,
  },

  // Decline Gracefully
  {
    intent: "decline_gracefully",
    patterns: [
      /\bunfortunately\b/i,
      /\b(i\s+)?can'?t\s+(make\s+it|attend|do\s+that|help)\b/i,
      /\bwon'?t\s+be\s+able\s+to\b/i,
      /\b(i\s+)?regret\s+(to\s+)?inform\b/i,
      /\bi'?m\s+(sorry|afraid)\s+(but\s+)?i\b/i,
      /\bnot\s+(possible|available|going\s+to\s+work)\b/i,
      /\bhave\s+to\s+(pass|decline)\b/i,
      /\bnot\s+(right\s+now|at\s+this\s+time|this\s+time)\b/i,
      /\bi'?ll\s+have\s+to\s+(pass|decline|say\s+no)\b/i,
    ],
    keywords: [
      "unfortunately",
      "can't",
      "won't be able",
      "regret",
      "sorry but",
      "pass",
      "decline",
    ],
    weight: 0.85,
  },
];

// =============================================================================
// SLOT EXTRACTION PATTERNS
// =============================================================================

const TIME_PATTERNS: SlotPattern[] = [
  {
    slotName: "time",
    patterns: [
      /\b(at\s+)?(\d{1,2})(:\d{2})?\s*(am|pm|a\.m\.|p\.m\.)\b/i,
      /\b(at\s+)?(\d{1,2})(:\d{2})?\s*(o'?clock)?\b/i,
      /\b(tomorrow|today|tonight|this\s+week|next\s+week)\b/i,
      /\b(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i,
      /\b(morning|afternoon|evening|noon|midnight)\b/i,
      /\b(\d{1,2})[\/\-](\d{1,2})([\/\-](\d{2,4}))?\b/,
      /\bin\s+(\d+)\s+(minutes?|hours?|days?|weeks?)\b/i,
    ],
    extractor: (match) => match[0],
  },
  {
    slotName: "duration",
    patterns: [
      /\b(for\s+)?(\d+)\s*(minutes?|mins?|hours?|hrs?)\b/i,
      /\b(half\s+an?\s+hour|an?\s+hour|30\s+min(ute)?s?)\b/i,
      /\b(quick|brief|short)\s+(call|chat|meeting)\b/i,
    ],
    extractor: (match) => match[0],
  },
  {
    slotName: "location",
    patterns: [
      /\b(on\s+)?(zoom|teams|google\s+meet|skype|webex)\b/i,
      /\b(at|in)\s+(the\s+)?(office|conference\s+room|room\s+\w+)\b/i,
      /\b(virtual|in-person|video\s+call|phone\s+call)\b/i,
    ],
    extractor: (match) => match[0],
  },
  {
    slotName: "participants",
    patterns: [
      /\bwith\s+(\w+(?:\s+(?:and|&)\s+\w+)*)\b/i,
      /\binvite\s+(\w+(?:\s*,\s*\w+)*)\b/i,
      /\bincluding\s+(\w+(?:\s*,\s*\w+)*)\b/i,
    ],
    extractor: (match) =>
      match[1]?.split(/\s*(?:,|and|&)\s*/i).filter(Boolean) || [],
  },
];

const ACTION_PATTERNS: SlotPattern[] = [
  {
    slotName: "action",
    patterns: [
      /\b(please|pls|kindly)\s+(\w+(?:\s+\w+){0,5})/i,
      /\b(can|could|would)\s+you\s+(?:please\s+)?(\w+(?:\s+\w+){0,5})/i,
      /\b(need\s+you\s+to)\s+(\w+(?:\s+\w+){0,5})/i,
      /\b(send|share|forward|review|approve|submit|complete|finish)\s+(?:the\s+)?(\w+(?:\s+\w+){0,3})/i,
    ],
    extractor: (match) => match[2] || match[0],
  },
];

const INFORMATION_PATTERNS: SlotPattern[] = [
  {
    slotName: "information_needed",
    patterns: [
      /\b(what|when|where|who|how|why|which)\s+(is|are|was|were|do|does|did|can|could|would|should)\s+(\w+(?:\s+\w+){0,10})/i,
      /\b(can|could)\s+you\s+(tell|explain|clarify)\s+(\w+(?:\s+\w+){0,10})/i,
      /\bwhat'?s\s+(the\s+)?(\w+(?:\s+\w+){0,5})/i,
    ],
    extractor: (match) => match[3] || match[2] || match[0],
  },
];

const FOLLOW_UP_PATTERNS: SlotPattern[] = [
  {
    slotName: "topic",
    patterns: [
      /\b(following\s+up|checking\s+in)\s+(on|about|regarding)\s+(\w+(?:\s+\w+){0,5})/i,
      /\bany\s+(update|progress)\s+(on|about|regarding)\s+(\w+(?:\s+\w+){0,5})/i,
      /\breminder\s+(about|regarding)\s+(\w+(?:\s+\w+){0,5})/i,
    ],
    extractor: (match) => match[3] || match[2] || "previous conversation",
  },
];

const INTRODUCTION_PATTERNS: SlotPattern[] = [
  {
    slotName: "introduced_parties",
    patterns: [
      /\bintroduc(?:e|ing)\s+(\w+)\s+(?:to|and)\s+(\w+)/i,
      /\bconnect(?:ing)?\s+(\w+)\s+with\s+(\w+)/i,
      /\bmeet\s+(\w+)/i,
    ],
    extractor: (match) => [match[1], match[2]].filter(Boolean),
  },
];

const DECLINE_PATTERNS: SlotPattern[] = [
  {
    slotName: "declined_item",
    patterns: [
      /\bcan'?t\s+(make\s+it\s+to|attend|do)\s+(?:the\s+)?(\w+(?:\s+\w+){0,3})/i,
      /\bwon'?t\s+be\s+able\s+to\s+(attend|join|make)\s+(?:the\s+)?(\w+(?:\s+\w+){0,3})/i,
      /\bhave\s+to\s+(pass|decline)\s+(?:on\s+)?(?:the\s+)?(\w+(?:\s+\w+){0,3})/i,
    ],
    extractor: (match) => match[2] || match[1] || "request",
  },
];

// =============================================================================
// INTENT CLASSIFIER CLASS
// =============================================================================

/**
 * IntentClassifier uses a rules-first approach with keyword and pattern matching
 * to classify message intent and extract relevant slots.
 */
export class IntentClassifier {
  private patterns: IntentPattern[];
  private slotPatterns: Map<string, SlotPattern[]>;

  constructor() {
    this.patterns = INTENT_PATTERNS;
    this.slotPatterns = new Map([
      ["schedule_meeting", TIME_PATTERNS],
      ["request_action", ACTION_PATTERNS],
      ["request_information", INFORMATION_PATTERNS],
      ["follow_up", FOLLOW_UP_PATTERNS],
      ["make_introduction", INTRODUCTION_PATTERNS],
      ["decline_gracefully", DECLINE_PATTERNS],
    ]);
  }

  /**
   * Classify the intent of a text message or draft.
   * Returns the detected intent with confidence scoring and provenance.
   */
  classifyIntent(text: string): InferenceResult<IntentState> {
    const normalizedText = this.normalizeText(text);
    const matches = this.findAllMatches(normalizedText);

    // Sort by score descending
    matches.sort((a, b) => b.score - a.score);

    const bestMatch = matches[0];
    const secondBestMatch = matches[1];

    // Determine confidence based on score gap
    const confidence = bestMatch
      ? this.calculateConfidence(bestMatch, secondBestMatch)
      : 0;

    const detectedGoal = bestMatch?.intent ?? "unknown";

    // Extract slots for the detected intent
    const filledSlots = this.extractSlots(text, detectedGoal);
    const requiredSlots = REQUIRED_SLOTS[detectedGoal];
    const missingSlots = requiredSlots.filter((slot) => !filledSlots.has(slot));

    // Determine goal owner heuristically
    const goalOwner = this.inferGoalOwner(text, detectedGoal);

    // Generate success criteria based on intent
    const successCriteria = this.generateSuccessCriteria(
      detectedGoal,
      filledSlots,
    );

    // Get supported actions
    const supportedActions = this.getSupportedActions(detectedGoal);

    const result: IntentState = {
      detectedGoal,
      confidence,
      requiredSlots,
      filledSlots,
      missingSlots,
      goalOwner,
      successCriteria,
      supportedActions,
    };

    const provenance: InferenceProvenance = {
      modelVersion: MODEL_VERSION,
      confidence,
      sourceMessageIds: [],
      sourceEventIds: [],
      canBeInvalidated: true,
    };

    return { result, provenance };
  }

  /**
   * Extract slots from text based on the detected intent.
   * Returns a map of slot names to their extracted values with confidence.
   */
  extractSlots(text: string, intent: string): Map<string, SlotValue> {
    const slots = new Map<string, SlotValue>();
    const patterns = this.slotPatterns.get(intent);

    if (!patterns) {
      return slots;
    }

    for (const pattern of patterns) {
      for (const regex of pattern.patterns) {
        const match = text.match(regex);
        if (match) {
          const value = pattern.extractor(match);
          if (
            value &&
            (!slots.has(pattern.slotName) ||
              this.isMoreSpecific(value, slots.get(pattern.slotName)?.value))
          ) {
            slots.set(pattern.slotName, {
              value,
              confidence: 0.8, // Base confidence for pattern match
              source: "pattern_extraction",
            });
          }
        }
      }
    }

    return slots;
  }

  /**
   * Get available actions for a given intent type.
   */
  getSupportedActions(intent: string): SupportedAction[] {
    return (
      INTENT_ACTIONS[intent as IntentState["detectedGoal"]] ??
      INTENT_ACTIONS.unknown
    );
  }

  // =========================================================================
  // PRIVATE METHODS
  // =========================================================================

  private normalizeText(text: string): string {
    return text.toLowerCase().replace(/\s+/g, " ").trim();
  }

  private findAllMatches(text: string): IntentMatch[] {
    const matches: IntentMatch[] = [];
    const HIGH_CONFIDENCE_THRESHOLD = 0.8;

    for (const intentPattern of this.patterns) {
      let score = 0;
      const matchedPatterns: string[] = [];

      // Check regex patterns
      for (const pattern of intentPattern.patterns) {
        if (pattern.test(text)) {
          score += intentPattern.weight * 0.4;
          matchedPatterns.push(pattern.source);
        }
      }

      // Early exit if high confidence match found after pattern matching
      if (score > HIGH_CONFIDENCE_THRESHOLD) {
        return [
          {
            intent: intentPattern.intent,
            score,
            matchedPatterns,
          },
        ];
      }

      // Check keywords only if needed
      for (const keyword of intentPattern.keywords) {
        if (text.includes(keyword.toLowerCase())) {
          score += intentPattern.weight * 0.15;
          matchedPatterns.push(`keyword:${keyword}`);
        }
      }

      // Early exit if high confidence match found after keyword matching
      if (score > HIGH_CONFIDENCE_THRESHOLD) {
        return [
          {
            intent: intentPattern.intent,
            score,
            matchedPatterns,
          },
        ];
      }

      if (score > 0) {
        matches.push({
          intent: intentPattern.intent,
          score,
          matchedPatterns,
        });
      }
    }

    return matches;
  }

  private calculateConfidence(
    bestMatch: IntentMatch,
    secondBest?: IntentMatch,
  ): number {
    const baseConfidence = Math.min(bestMatch.score, 1);

    if (!secondBest) {
      return baseConfidence;
    }

    // Reduce confidence if there's a close second match
    const gap = bestMatch.score - secondBest.score;
    const gapPenalty = gap < 0.2 ? 0.15 : gap < 0.4 ? 0.05 : 0;

    return Math.max(0.1, Math.min(1, baseConfidence - gapPenalty));
  }

  private inferGoalOwner(
    text: string,
    intent: IntentState["detectedGoal"],
  ): "me" | "them" | "shared" {
    const normalizedText = text.toLowerCase();

    // Check for explicit ownership indicators
    const iMePatterns = /\bi('| a)m\b|\bmy\b|\bi('ll| will)\b|\bi need\b/i;
    const theyPatterns =
      /\byou('re| are)\b|\byour\b|\byou('ll| will)\b|\byou need\b/i;

    const iIndicators = (normalizedText.match(iMePatterns) || []).length;
    const theyIndicators = (normalizedText.match(theyPatterns) || []).length;

    // Intent-specific defaults
    if (intent === "request_action" || intent === "request_information") {
      return iIndicators > theyIndicators ? "me" : "them";
    }

    if (intent === "provide_update" || intent === "follow_up") {
      return "me";
    }

    if (intent === "schedule_meeting" || intent === "make_introduction") {
      return "shared";
    }

    // Default heuristic
    if (iIndicators > theyIndicators) return "me";
    if (theyIndicators > iIndicators) return "them";
    return "shared";
  }

  private generateSuccessCriteria(
    intent: IntentState["detectedGoal"],
    filledSlots: Map<string, SlotValue>,
  ): string {
    switch (intent) {
      case "schedule_meeting": {
        const time = filledSlots.get("time")?.value;
        return time
          ? `Meeting scheduled for ${time}`
          : "Meeting time agreed upon and calendar invite sent";
      }
      case "request_action": {
        const action = filledSlots.get("action")?.value;
        return action
          ? `Requested action "${action}" completed`
          : "Requested action acknowledged and completed";
      }
      case "request_information":
        return "Question answered satisfactorily";
      case "provide_update":
        return "Update acknowledged by recipient";
      case "follow_up":
        return "Status or response received";
      case "confirm_receipt":
        return "Receipt confirmed and any next steps acknowledged";
      case "make_introduction":
        return "Both parties connected and introduction acknowledged";
      case "maintain_relationship":
        return "Friendly exchange completed";
      case "decline_gracefully":
        return "Decline accepted without relationship damage";
      case "unknown":
      default:
        return "Intent unclear - clarification may be needed";
    }
  }

  private isMoreSpecific(newValue: unknown, existingValue: unknown): boolean {
    // Simple heuristic: longer values are more specific
    const newStr = String(newValue);
    const existingStr = String(existingValue);
    return newStr.length > existingStr.length;
  }
}

// =============================================================================
// SINGLETON AND CONVENIENCE EXPORTS
// =============================================================================

/** Singleton instance of IntentClassifier */
export const intentClassifier = new IntentClassifier();

/**
 * Classify the intent of a text message.
 * Convenience function using the singleton instance.
 */
export function classifyIntent(text: string): InferenceResult<IntentState> {
  return intentClassifier.classifyIntent(text);
}

/**
 * Extract slots from text for a given intent.
 * Convenience function using the singleton instance.
 */
export function extractSlots(
  text: string,
  intent: string,
): Map<string, SlotValue> {
  return intentClassifier.extractSlots(text, intent);
}

/**
 * Get supported actions for a given intent.
 * Convenience function using the singleton instance.
 */
export function getSupportedActions(intent: string): SupportedAction[] {
  return intentClassifier.getSupportedActions(intent);
}

/**
 * Quick intent detection returning just the intent type and confidence.
 * Useful for lightweight classification without full slot extraction.
 */
export function detectIntent(text: string): {
  intent: IntentState["detectedGoal"];
  confidence: number;
} {
  const result = intentClassifier.classifyIntent(text);
  return {
    intent: result.result.detectedGoal,
    confidence: result.result.confidence,
  };
}
