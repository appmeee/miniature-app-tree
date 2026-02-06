/**
 * Obligation Detector
 *
 * Detects open loops (unanswered questions, pending tasks) and commitments
 * from message text using a RULES-FIRST approach with pattern matching.
 *
 * This module provides deterministic detection of obligations without relying
 * on ML models, ensuring predictable and explainable results.
 *
 * Responsibilities:
 * - Detect questions and action requests (open loops)
 * - Detect promises and commitments
 * - Extract due dates from text using time patterns
 * - Assign confidence scores based on pattern strength
 */

import type {
  OpenLoop,
  Commitment,
  InferenceProvenance,
  Timestamp,
} from "../types";

// =============================================================================
// INFERENCE RESULT TYPE
// =============================================================================

/**
 * Result of an inference operation, including provenance information.
 */
export interface InferenceResult<T> {
  /** The inferred data */
  data: T;

  /** Provenance information for the inference */
  provenance: InferenceProvenance;

  /** Whether any detections were made */
  hasDetections: boolean;
}

// =============================================================================
// PATTERN DEFINITIONS
// =============================================================================

/**
 * Pattern definition with confidence weight
 */
interface DetectionPattern {
  /** Regular expression pattern to match */
  pattern: RegExp;

  /** Base confidence score (0-1) */
  confidence: number;

  /** Pattern category for description generation */
  category: string;
}

// Question patterns - detect questions in text
const QUESTION_PATTERNS: DetectionPattern[] = [
  // Direct questions ending with ?
  { pattern: /\?$/, confidence: 0.95, category: "direct_question" },
  { pattern: /\?\s*$/, confidence: 0.95, category: "direct_question" },

  // Polite requests
  {
    pattern: /\bcould you\b/i,
    confidence: 0.85,
    category: "polite_request",
  },
  {
    pattern: /\bwould you\b/i,
    confidence: 0.85,
    category: "polite_request",
  },
  {
    pattern: /\bcan you\b/i,
    confidence: 0.8,
    category: "polite_request",
  },
  {
    pattern: /\bwill you\b/i,
    confidence: 0.8,
    category: "polite_request",
  },
  {
    pattern: /\bplease\b/i,
    confidence: 0.7,
    category: "polite_request",
  },
  {
    pattern: /\bmight you\b/i,
    confidence: 0.75,
    category: "polite_request",
  },

  // Question words without question mark
  {
    pattern: /\bwhat\s+(?:is|are|was|were|do|does|did|would|should|could)\b/i,
    confidence: 0.75,
    category: "wh_question",
  },
  {
    pattern: /\bwhen\s+(?:is|are|was|were|do|does|did|will|can|should)\b/i,
    confidence: 0.75,
    category: "wh_question",
  },
  {
    pattern: /\bwhere\s+(?:is|are|was|were|do|does|did|can|should)\b/i,
    confidence: 0.75,
    category: "wh_question",
  },
  {
    pattern:
      /\bhow\s+(?:is|are|was|were|do|does|did|can|should|would|many|much)\b/i,
    confidence: 0.75,
    category: "wh_question",
  },
  {
    pattern: /\bwhy\s+(?:is|are|was|were|do|does|did|would|should)\b/i,
    confidence: 0.75,
    category: "wh_question",
  },
  {
    pattern: /\bwho\s+(?:is|are|was|were|will|can|should)\b/i,
    confidence: 0.75,
    category: "wh_question",
  },
];

// Action request patterns - detect requests for action
const ACTION_REQUEST_PATTERNS: DetectionPattern[] = [
  // Direct requests
  {
    pattern: /\bneed you to\b/i,
    confidence: 0.9,
    category: "direct_request",
  },
  {
    pattern: /\bwaiting for\b/i,
    confidence: 0.85,
    category: "waiting",
  },
  {
    pattern: /\bplease send\b/i,
    confidence: 0.9,
    category: "send_request",
  },
  {
    pattern: /\blet me know\b/i,
    confidence: 0.85,
    category: "info_request",
  },
  {
    pattern: /\bget back to me\b/i,
    confidence: 0.85,
    category: "response_request",
  },
  {
    pattern: /\breply\s+(?:to|with|by)\b/i,
    confidence: 0.8,
    category: "response_request",
  },
  {
    pattern: /\bconfirm\b/i,
    confidence: 0.8,
    category: "confirmation_request",
  },
  {
    pattern: /\bfollow up\b/i,
    confidence: 0.75,
    category: "follow_up",
  },

  // Deadline-oriented requests
  {
    pattern:
      /\bby\s+(?:end of day|eod|tomorrow|monday|tuesday|wednesday|thursday|friday)\b/i,
    confidence: 0.85,
    category: "deadline_request",
  },
  {
    pattern: /\bdue\s+(?:by|on|before)\b/i,
    confidence: 0.85,
    category: "deadline_request",
  },

  // Task assignments
  {
    pattern:
      /\bplease\s+(?:review|check|update|complete|finish|submit|approve)\b/i,
    confidence: 0.85,
    category: "task_assignment",
  },
  {
    pattern: /\bi need\s+(?:you|your)\b/i,
    confidence: 0.8,
    category: "need_statement",
  },
  {
    pattern: /\bcan you\s+(?:send|share|provide|give)\b/i,
    confidence: 0.85,
    category: "share_request",
  },
];

// Urgency patterns - detect urgency indicators
const URGENCY_PATTERNS: {
  pattern: RegExp;
  urgency: "high" | "medium" | "low";
}[] = [
  // High urgency
  { pattern: /\basap\b/i, urgency: "high" },
  { pattern: /\burgent\b/i, urgency: "high" },
  { pattern: /\bimmediately\b/i, urgency: "high" },
  { pattern: /\bright away\b/i, urgency: "high" },
  { pattern: /\bcritical\b/i, urgency: "high" },
  { pattern: /\bemergency\b/i, urgency: "high" },
  { pattern: /\btoday\b/i, urgency: "high" },
  { pattern: /\bnow\b/i, urgency: "high" },

  // Medium urgency
  { pattern: /\bsoon\b/i, urgency: "medium" },
  { pattern: /\btomorrow\b/i, urgency: "medium" },
  { pattern: /\bthis week\b/i, urgency: "medium" },
  {
    pattern: /\bby\s+(?:monday|tuesday|wednesday|thursday|friday)\b/i,
    urgency: "medium",
  },
  { pattern: /\bimportant\b/i, urgency: "medium" },
  { pattern: /\bpriority\b/i, urgency: "medium" },

  // Low urgency (explicit non-urgency)
  { pattern: /\bwhen you get a chance\b/i, urgency: "low" },
  { pattern: /\bno rush\b/i, urgency: "low" },
  { pattern: /\bwhen you can\b/i, urgency: "low" },
  { pattern: /\bat your convenience\b/i, urgency: "low" },
  { pattern: /\bwhenever\b/i, urgency: "low" },
  { pattern: /\bnext week\b/i, urgency: "low" },
];

// Commitment patterns - detect promises and commitments
const COMMITMENT_PATTERNS: DetectionPattern[] = [
  // Strong commitments
  {
    pattern: /\bi will\b/i,
    confidence: 0.9,
    category: "promise",
  },
  {
    pattern: /\bi'll\b/i,
    confidence: 0.9,
    category: "promise",
  },
  {
    pattern: /\bi'm going to\b/i,
    confidence: 0.85,
    category: "promise",
  },
  {
    pattern: /\bi am going to\b/i,
    confidence: 0.85,
    category: "promise",
  },
  {
    pattern: /\bi can do\b/i,
    confidence: 0.8,
    category: "offer",
  },
  {
    pattern: /\bi can send\b/i,
    confidence: 0.85,
    category: "offer",
  },

  // Conditional commitments
  {
    pattern: /\bi'll get back to you\b/i,
    confidence: 0.9,
    category: "follow_up_promise",
  },
  {
    pattern: /\blet me\s+(?:check|look into|get back|follow up)\b/i,
    confidence: 0.8,
    category: "action_promise",
  },
  {
    pattern: /\bi'm on it\b/i,
    confidence: 0.85,
    category: "acknowledgment",
  },
  {
    pattern: /\bwill do\b/i,
    confidence: 0.85,
    category: "acknowledgment",
  },

  // Planning statements
  {
    pattern: /\bplan to\b/i,
    confidence: 0.75,
    category: "plan",
  },
  {
    pattern: /\bplanning to\b/i,
    confidence: 0.75,
    category: "plan",
  },
  {
    pattern: /\bintend to\b/i,
    confidence: 0.7,
    category: "intention",
  },

  // Guarantees
  {
    pattern: /\bi promise\b/i,
    confidence: 0.95,
    category: "guarantee",
  },
  {
    pattern: /\bi guarantee\b/i,
    confidence: 0.95,
    category: "guarantee",
  },
  {
    pattern: /\byou have my word\b/i,
    confidence: 0.95,
    category: "guarantee",
  },
];

// Deadline patterns - extract due dates from text
const DEADLINE_PATTERNS: {
  pattern: RegExp;
  extractor: (
    match: RegExpMatchArray,
    referenceTime: Timestamp,
  ) => Timestamp | undefined;
}[] = [
  // Relative days
  {
    pattern: /\bby\s+tomorrow\b/i,
    extractor: (_, ref) => getNextDayTimestamp(ref, 1),
  },
  {
    pattern: /\btomorrow\b/i,
    extractor: (_, ref) => getNextDayTimestamp(ref, 1),
  },
  {
    pattern: /\btoday\b/i,
    extractor: (_, ref) => getEndOfDayTimestamp(ref),
  },
  {
    pattern: /\bby\s+end\s+of\s+day\b/i,
    extractor: (_, ref) => getEndOfDayTimestamp(ref),
  },
  {
    pattern: /\beod\b/i,
    extractor: (_, ref) => getEndOfDayTimestamp(ref),
  },
  {
    pattern: /\bthis\s+week\b/i,
    extractor: (_, ref) => getEndOfWeekTimestamp(ref),
  },
  {
    pattern: /\bnext\s+week\b/i,
    extractor: (_, ref) => getNextWeekTimestamp(ref),
  },

  // Day of week
  {
    pattern:
      /\bby\s+(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i,
    extractor: (match, ref) => getNextDayOfWeekTimestamp(ref, match[1]),
  },
  {
    pattern:
      /\bon\s+(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i,
    extractor: (match, ref) => getNextDayOfWeekTimestamp(ref, match[1]),
  },

  // Relative hours
  {
    pattern: /\bwithin\s+(\d+)\s+hours?\b/i,
    extractor: (match, ref) => ref + parseInt(match[1], 10) * 60 * 60 * 1000,
  },
  {
    pattern: /\bin\s+(\d+)\s+hours?\b/i,
    extractor: (match, ref) => ref + parseInt(match[1], 10) * 60 * 60 * 1000,
  },

  // Relative days (numeric)
  {
    pattern: /\bwithin\s+(\d+)\s+days?\b/i,
    extractor: (match, ref) =>
      ref + parseInt(match[1], 10) * 24 * 60 * 60 * 1000,
  },
  {
    pattern: /\bin\s+(\d+)\s+days?\b/i,
    extractor: (match, ref) =>
      ref + parseInt(match[1], 10) * 24 * 60 * 60 * 1000,
  },
];

// =============================================================================
// TIME CALCULATION HELPERS
// =============================================================================

/**
 * Get timestamp for N days from reference time (end of that day)
 */
function getNextDayTimestamp(
  referenceTime: Timestamp,
  daysFromNow: number,
): Timestamp {
  const date = new Date(referenceTime);
  date.setDate(date.getDate() + daysFromNow);
  date.setHours(23, 59, 59, 999);
  return date.getTime();
}

/**
 * Get end of current day timestamp
 */
function getEndOfDayTimestamp(referenceTime: Timestamp): Timestamp {
  const date = new Date(referenceTime);
  date.setHours(23, 59, 59, 999);
  return date.getTime();
}

/**
 * Get end of current week (Sunday) timestamp
 */
function getEndOfWeekTimestamp(referenceTime: Timestamp): Timestamp {
  const date = new Date(referenceTime);
  const daysUntilSunday = 7 - date.getDay();
  date.setDate(date.getDate() + daysUntilSunday);
  date.setHours(23, 59, 59, 999);
  return date.getTime();
}

/**
 * Get start of next week (Monday) timestamp
 */
function getNextWeekTimestamp(referenceTime: Timestamp): Timestamp {
  const date = new Date(referenceTime);
  const daysUntilMonday = (1 - date.getDay() + 7) % 7 || 7;
  date.setDate(date.getDate() + daysUntilMonday + 6); // End of next week
  date.setHours(23, 59, 59, 999);
  return date.getTime();
}

/**
 * Get next occurrence of a specific day of week
 */
function getNextDayOfWeekTimestamp(
  referenceTime: Timestamp,
  dayName: string,
): Timestamp {
  const dayMap: Record<string, number> = {
    sunday: 0,
    monday: 1,
    tuesday: 2,
    wednesday: 3,
    thursday: 4,
    friday: 5,
    saturday: 6,
  };

  const targetDay = dayMap[dayName.toLowerCase()];
  if (targetDay === undefined) return referenceTime;

  const date = new Date(referenceTime);
  const currentDay = date.getDay();
  let daysUntilTarget = targetDay - currentDay;

  // If the target day is today or has passed this week, go to next week
  if (daysUntilTarget <= 0) {
    daysUntilTarget += 7;
  }

  date.setDate(date.getDate() + daysUntilTarget);
  date.setHours(23, 59, 59, 999);
  return date.getTime();
}

// =============================================================================
// TEXT EXTRACTION HELPERS
// =============================================================================

/**
 * Extract a meaningful description from text around the matched pattern
 */
function extractDescription(text: string, pattern: RegExp): string {
  const match = text.match(pattern);
  if (!match) return text.trim().slice(0, 100);

  const matchIndex = match.index ?? 0;

  // Get the sentence containing the match
  const sentenceStart = Math.max(0, text.lastIndexOf(".", matchIndex) + 1);
  const sentenceEnd = text.indexOf(".", matchIndex + match[0].length);
  const sentence = text
    .slice(sentenceStart, sentenceEnd === -1 ? undefined : sentenceEnd + 1)
    .trim();

  // Clean up and limit length
  const cleaned = sentence.replace(/\s+/g, " ").trim();
  return cleaned.length > 150 ? cleaned.slice(0, 147) + "..." : cleaned;
}

/**
 * Extract commitment description from text
 */
function extractCommitmentDescription(text: string, pattern: RegExp): string {
  const match = text.match(pattern);
  if (!match) return text.trim().slice(0, 100);

  const matchIndex = match.index ?? 0;

  // Get text after the commitment phrase to capture what was committed
  const afterMatch = text.slice(matchIndex);

  // Find the end of the commitment statement (period, comma, newline, or end)
  const endMatch = afterMatch.match(/[.!?\n]/);
  const endIndex = endMatch?.index ?? afterMatch.length;

  const commitment = afterMatch.slice(0, endIndex).trim();
  return commitment.length > 150
    ? commitment.slice(0, 147) + "..."
    : commitment;
}

// =============================================================================
// OBLIGATION DETECTOR CLASS
// =============================================================================

/**
 * Model version for provenance tracking
 */
const MODEL_VERSION = "obligation-detector-v1.0.0";

/**
 * ObligationDetector detects open loops and commitments from message text
 * using rule-based pattern matching.
 *
 * @example
 * ```typescript
 * import { obligationDetector } from './obligation-detector';
 *
 * const openLoops = obligationDetector.detectOpenLoops(
 *   "Could you send me the report by Friday?",
 *   "msg_123",
 *   Date.now()
 * );
 *
 * const commitments = obligationDetector.detectCommitments(
 *   "I'll get the report to you by tomorrow",
 *   "msg_456",
 *   Date.now()
 * );
 * ```
 */
export class ObligationDetector {
  /**
   * Detect open loops (unanswered questions, pending tasks) from message text.
   *
   * @param text - The message text to analyze
   * @param messageId - The source message ID
   * @param timestamp - Reference timestamp for due date calculations
   * @returns Inference result containing detected open loops
   */
  detectOpenLoops(
    text: string,
    messageId: string,
    timestamp: Timestamp,
  ): InferenceResult<OpenLoop[]> {
    const openLoops: OpenLoop[] = [];
    const matchedPatterns: Set<string> = new Set();
    let maxConfidence = 0;

    // Process sentences individually for better detection
    const sentences = this.splitIntoSentences(text);

    for (const sentence of sentences) {
      // Check question patterns
      for (const patternDef of QUESTION_PATTERNS) {
        if (
          patternDef.pattern.test(sentence) &&
          !matchedPatterns.has(sentence)
        ) {
          matchedPatterns.add(sentence);

          const openLoop = this.createOpenLoop(
            sentence,
            patternDef,
            messageId,
            timestamp,
          );
          openLoops.push(openLoop);
          maxConfidence = Math.max(maxConfidence, patternDef.confidence);
        }
      }

      // Check action request patterns
      for (const patternDef of ACTION_REQUEST_PATTERNS) {
        if (
          patternDef.pattern.test(sentence) &&
          !matchedPatterns.has(sentence)
        ) {
          matchedPatterns.add(sentence);

          const openLoop = this.createOpenLoop(
            sentence,
            patternDef,
            messageId,
            timestamp,
          );
          openLoops.push(openLoop);
          maxConfidence = Math.max(maxConfidence, patternDef.confidence);
        }
      }
    }

    // Calculate overall confidence
    const overallConfidence =
      openLoops.length > 0
        ? openLoops.reduce((sum, loop) => sum + loop.confidence, 0) /
          openLoops.length
        : 0;

    return {
      data: openLoops,
      provenance: {
        modelVersion: MODEL_VERSION,
        confidence: overallConfidence,
        sourceMessageIds: [messageId],
        sourceEventIds: [],
        canBeInvalidated: true,
      },
      hasDetections: openLoops.length > 0,
    };
  }

  /**
   * Detect commitments (promises, agreements) from message text.
   *
   * @param text - The message text to analyze
   * @param messageId - The source message ID
   * @param timestamp - Reference timestamp for due date calculations
   * @returns Inference result containing detected commitments
   */
  detectCommitments(
    text: string,
    messageId: string,
    timestamp: Timestamp,
  ): InferenceResult<Commitment[]> {
    const commitments: Commitment[] = [];
    const matchedPatterns: Set<string> = new Set();

    // Process sentences individually
    const sentences = this.splitIntoSentences(text);

    for (const sentence of sentences) {
      for (const patternDef of COMMITMENT_PATTERNS) {
        if (
          patternDef.pattern.test(sentence) &&
          !matchedPatterns.has(sentence)
        ) {
          matchedPatterns.add(sentence);

          const commitment = this.createCommitment(
            sentence,
            patternDef,
            messageId,
            timestamp,
          );
          commitments.push(commitment);
        }
      }
    }

    // Calculate overall confidence
    const overallConfidence =
      commitments.length > 0
        ? commitments.reduce((sum, c) => sum + c.confidence, 0) /
          commitments.length
        : 0;

    return {
      data: commitments,
      provenance: {
        modelVersion: MODEL_VERSION,
        confidence: overallConfidence,
        sourceMessageIds: [messageId],
        sourceEventIds: [],
        canBeInvalidated: true,
      },
      hasDetections: commitments.length > 0,
    };
  }

  /**
   * Extract a due date from text using time patterns.
   *
   * @param text - The text to extract due date from
   * @param referenceTime - Reference timestamp for relative date calculations
   * @returns The extracted due date timestamp, or undefined if none found
   */
  extractDueDate(
    text: string,
    referenceTime: Timestamp,
  ): Timestamp | undefined {
    for (const deadlineDef of DEADLINE_PATTERNS) {
      const match = text.match(deadlineDef.pattern);
      if (match) {
        return deadlineDef.extractor(match, referenceTime);
      }
    }
    return undefined;
  }

  /**
   * Detect urgency level from text.
   *
   * @param text - The text to analyze
   * @returns The detected urgency level
   */
  detectUrgency(text: string): "low" | "medium" | "high" {
    // Check high urgency patterns first
    for (const urgencyDef of URGENCY_PATTERNS) {
      if (urgencyDef.urgency === "high" && urgencyDef.pattern.test(text)) {
        return "high";
      }
    }

    // Then medium
    for (const urgencyDef of URGENCY_PATTERNS) {
      if (urgencyDef.urgency === "medium" && urgencyDef.pattern.test(text)) {
        return "medium";
      }
    }

    // Check for low urgency indicators
    for (const urgencyDef of URGENCY_PATTERNS) {
      if (urgencyDef.urgency === "low" && urgencyDef.pattern.test(text)) {
        return "low";
      }
    }

    // Default to medium if no explicit urgency found
    return "medium";
  }

  /**
   * Split text into sentences for individual processing.
   */
  private splitIntoSentences(text: string): string[] {
    // Split on sentence-ending punctuation but keep the punctuation
    const sentences = text.split(/(?<=[.!?])\s+/);

    return sentences.map((s) => s.trim()).filter((s) => s.length > 0);
  }

  /**
   * Create an OpenLoop from a detected pattern.
   */
  private createOpenLoop(
    sentence: string,
    patternDef: DetectionPattern,
    messageId: string,
    timestamp: Timestamp,
  ): OpenLoop {
    const dueDate = this.extractDueDate(sentence, timestamp);
    const urgency = this.detectUrgency(sentence);

    return {
      id: this.generateId("ol"),
      description: extractDescription(sentence, patternDef.pattern),
      owner: "them", // Questions/requests are typically owned by the other party
      createdAt: timestamp,
      sourceMessageId: messageId,
      dueDate,
      urgency,
      blockingDependencies: [],
      status: "open",
      scope: "thread",
      assignedTo: [],
      confidence: patternDef.confidence,
    };
  }

  /**
   * Create a Commitment from a detected pattern.
   */
  private createCommitment(
    sentence: string,
    patternDef: DetectionPattern,
    messageId: string,
    timestamp: Timestamp,
  ): Commitment {
    const dueDate = this.extractDueDate(sentence, timestamp);

    return {
      id: this.generateId("cm"),
      description: extractCommitmentDescription(sentence, patternDef.pattern),
      committedBy: "me", // First-person commitments are typically from the sender
      committedTo: "", // Will be filled by caller based on context
      dueDate,
      sourceMessageId: messageId,
      status: "pending",
      confidence: patternDef.confidence,
    };
  }

  /**
   * Generate a unique ID with a prefix.
   */
  private generateId(prefix: string): string {
    return `${prefix}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
}

// =============================================================================
// SINGLETON INSTANCE
// =============================================================================

/**
 * Default singleton instance of ObligationDetector.
 */
export const obligationDetector = new ObligationDetector();

// =============================================================================
// CONVENIENCE FUNCTIONS
// =============================================================================

/**
 * Detect open loops from message text.
 * Convenience wrapper around the singleton instance.
 *
 * @param text - The message text to analyze
 * @param messageId - The source message ID
 * @param timestamp - Reference timestamp for due date calculations
 * @returns Inference result containing detected open loops
 */
export function detectOpenLoops(
  text: string,
  messageId: string,
  timestamp: Timestamp = Date.now(),
): InferenceResult<OpenLoop[]> {
  return obligationDetector.detectOpenLoops(text, messageId, timestamp);
}

/**
 * Detect commitments from message text.
 * Convenience wrapper around the singleton instance.
 *
 * @param text - The message text to analyze
 * @param messageId - The source message ID
 * @param timestamp - Reference timestamp for due date calculations
 * @returns Inference result containing detected commitments
 */
export function detectCommitments(
  text: string,
  messageId: string,
  timestamp: Timestamp = Date.now(),
): InferenceResult<Commitment[]> {
  return obligationDetector.detectCommitments(text, messageId, timestamp);
}

/**
 * Extract a due date from text.
 * Convenience wrapper around the singleton instance.
 *
 * @param text - The text to extract due date from
 * @param referenceTime - Reference timestamp for relative date calculations
 * @returns The extracted due date timestamp, or undefined if none found
 */
export function extractDueDate(
  text: string,
  referenceTime: Timestamp = Date.now(),
): Timestamp | undefined {
  return obligationDetector.extractDueDate(text, referenceTime);
}

/**
 * Detect urgency level from text.
 * Convenience wrapper around the singleton instance.
 *
 * @param text - The text to analyze
 * @returns The detected urgency level
 */
export function detectUrgency(text: string): "low" | "medium" | "high" {
  return obligationDetector.detectUrgency(text);
}
