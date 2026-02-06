/**
 * Rules Engine for Text Extraction
 *
 * Unified interface for extracting time expressions and commitment language from text.
 * Provides pattern-based extraction with confidence scoring.
 */

// =============================================================================
// RE-EXPORTS
// =============================================================================

export * from "./time-patterns";
export * from "./commitment-patterns";

// =============================================================================
// IMPORTS FOR RULE ENGINE
// =============================================================================

import {
  extractTimeExpressions,
  parseRelativeTime,
  combineDateAndTime,
  TIME_PATTERNS,
  type TimeExpression,
} from "./time-patterns";

import {
  extractCommitmentPhrases,
  hasCommitmentLanguage,
  getCommitmentsByType,
  getCommitmentsByOwner,
  analyzeCommitmentBalance,
  COMMITMENT_PATTERNS,
  type CommitmentPhrase,
  type CommitmentType,
  type OwnerRole,
} from "./commitment-patterns";

// =============================================================================
// RULE EXTRACTION RESULT TYPES
// =============================================================================

/**
 * Combined extraction result from all rules
 */
export interface RuleExtractionResult {
  /** Source text that was analyzed */
  sourceText: string;
  /** When the extraction was performed */
  extractedAt: Date;
  /** Reference time used for relative date calculations */
  referenceTime: Date;

  /** Time expressions extracted from the text */
  timeExpressions: TimeExpression[];

  /** Commitment phrases extracted from the text */
  commitmentPhrases: CommitmentPhrase[];

  /** Overall extraction confidence (0-1) */
  overallConfidence: number;

  /** Summary statistics */
  summary: {
    /** Total number of extractions */
    totalExtractions: number;
    /** Number of time expressions */
    timeCount: number;
    /** Number of commitment phrases */
    commitmentCount: number;
    /** Whether any deadlines were found */
    hasDeadlines: boolean;
    /** Whether any promises were found */
    hasPromises: boolean;
    /** Whether any requests were found */
    hasRequests: boolean;
    /** Types of commitments found */
    commitmentTypes: CommitmentType[];
    /** Roles involved in commitments */
    ownerRoles: OwnerRole[];
  };

  /** Detected scheduling intent (if time + commitment) */
  schedulingIntent: {
    detected: boolean;
    suggestedDateTime?: Date;
    duration?: number;
    description?: string;
  };
}

/**
 * Configuration options for the rule engine
 */
export interface RuleEngineConfig {
  /** Minimum confidence threshold for including extractions */
  minConfidence?: number;
  /** Reference time for relative date calculations */
  referenceTime?: Date;
  /** Whether to include low-confidence extractions */
  includeLowConfidence?: boolean;
}

// =============================================================================
// RULE ENGINE CLASS
// =============================================================================

/**
 * Unified rule engine for text extraction.
 *
 * Applies all patterns to text and returns structured extraction results
 * with confidence scoring.
 *
 * @example
 * ```typescript
 * const engine = new RuleEngine();
 * const result = engine.extract("I'll send the report by Friday at 3pm");
 *
 * console.log(result.timeExpressions);
 * // [{ text: "Friday", type: "relative_date", ... }, { text: "3pm", type: "time", ... }]
 *
 * console.log(result.commitmentPhrases);
 * // [{ text: "I'll send the report", type: "promise", ... }, { text: "by Friday", type: "deadline", ... }]
 * ```
 */
export class RuleEngine {
  private config: Required<RuleEngineConfig>;

  constructor(config: RuleEngineConfig = {}) {
    this.config = {
      minConfidence: config.minConfidence ?? 0.5,
      referenceTime: config.referenceTime ?? new Date(),
      includeLowConfidence: config.includeLowConfidence ?? false,
    };
  }

  /**
   * Extract all patterns from text.
   *
   * @param text The text to analyze
   * @param referenceTime Optional reference time override
   * @returns Combined extraction result
   */
  extract(text: string, referenceTime?: Date): RuleExtractionResult {
    const refTime = referenceTime ?? this.config.referenceTime;

    // Extract time expressions
    let timeExpressions = extractTimeExpressions(text, refTime);

    // Extract commitment phrases
    let commitmentPhrases = extractCommitmentPhrases(text);

    // Filter by confidence if configured
    if (!this.config.includeLowConfidence) {
      timeExpressions = timeExpressions.filter(
        (e) => e.confidence >= this.config.minConfidence,
      );
      commitmentPhrases = commitmentPhrases.filter(
        (e) => e.confidence >= this.config.minConfidence,
      );
    }

    // Build summary
    const summary = this.buildSummary(timeExpressions, commitmentPhrases);

    // Detect scheduling intent
    const schedulingIntent = this.detectSchedulingIntent(
      timeExpressions,
      commitmentPhrases,
    );

    // Compute overall confidence
    const overallConfidence = this.computeOverallConfidence(
      timeExpressions,
      commitmentPhrases,
    );

    return {
      sourceText: text,
      extractedAt: new Date(),
      referenceTime: refTime,
      timeExpressions,
      commitmentPhrases,
      overallConfidence,
      summary,
      schedulingIntent,
    };
  }

  /**
   * Build summary statistics from extractions
   */
  private buildSummary(
    timeExpressions: TimeExpression[],
    commitmentPhrases: CommitmentPhrase[],
  ): RuleExtractionResult["summary"] {
    const commitmentTypes = [...new Set(commitmentPhrases.map((p) => p.type))];
    const ownerRoles = [...new Set(commitmentPhrases.map((p) => p.ownerRole))];

    return {
      totalExtractions: timeExpressions.length + commitmentPhrases.length,
      timeCount: timeExpressions.length,
      commitmentCount: commitmentPhrases.length,
      hasDeadlines: commitmentPhrases.some((p) => p.type === "deadline"),
      hasPromises: commitmentPhrases.some((p) => p.type === "promise"),
      hasRequests: commitmentPhrases.some((p) => p.type === "request"),
      commitmentTypes,
      ownerRoles,
    };
  }

  /**
   * Detect if the text indicates scheduling intent
   */
  private detectSchedulingIntent(
    timeExpressions: TimeExpression[],
    commitmentPhrases: CommitmentPhrase[],
  ): RuleExtractionResult["schedulingIntent"] {
    // Look for time expressions combined with commitments
    const hasTimeInfo = timeExpressions.length > 0;
    const hasMeetingCommitment = commitmentPhrases.some(
      (p) =>
        p.action?.match(/meet|call|discuss|talk|sync|catch\s+up/i) ||
        p.text.match(/let's\s+(?:meet|talk|discuss|sync)/i),
    );

    if (
      !hasTimeInfo ||
      (!hasMeetingCommitment && commitmentPhrases.length === 0)
    ) {
      return { detected: false };
    }

    // Try to combine date and time expressions
    const dateExpression = timeExpressions.find(
      (e) => e.type === "absolute_date" || e.type === "relative_date",
    );
    const timeExpression = timeExpressions.find((e) => e.type === "time");
    const durationExpression = timeExpressions.find(
      (e) => e.type === "duration",
    );
    const rangeExpression = timeExpressions.find((e) => e.type === "range");

    let suggestedDateTime: Date | undefined;
    let duration: number | undefined;
    let description: string | undefined;

    // Combine date and time if both present
    if (dateExpression && timeExpression) {
      suggestedDateTime =
        combineDateAndTime(dateExpression, timeExpression) ?? undefined;
    } else if (dateExpression?.value.start) {
      suggestedDateTime = dateExpression.value.start;
    } else if (timeExpression?.value.start) {
      suggestedDateTime = timeExpression.value.start;
    } else if (rangeExpression?.value.start) {
      suggestedDateTime = rangeExpression.value.start;
    }

    // Get duration
    if (durationExpression?.value.durationMs) {
      duration = durationExpression.value.durationMs;
    } else if (rangeExpression?.value.start && rangeExpression?.value.end) {
      duration =
        rangeExpression.value.end.getTime() -
        rangeExpression.value.start.getTime();
    }

    // Build description from commitment actions
    const actionCommitment = commitmentPhrases.find((p) => p.action);
    if (actionCommitment?.action) {
      description = actionCommitment.action;
    }

    return {
      detected: true,
      suggestedDateTime,
      duration,
      description,
    };
  }

  /**
   * Compute overall confidence score
   */
  private computeOverallConfidence(
    timeExpressions: TimeExpression[],
    commitmentPhrases: CommitmentPhrase[],
  ): number {
    const allConfidences = [
      ...timeExpressions.map((e) => e.confidence),
      ...commitmentPhrases.map((e) => e.confidence),
    ];

    if (allConfidences.length === 0) {
      return 0;
    }

    // Weighted average, with higher weight for more extractions
    const sum = allConfidences.reduce((a, b) => a + b, 0);
    const avg = sum / allConfidences.length;

    // Boost confidence if we have multiple corroborating extractions
    const boost = Math.min(0.1, allConfidences.length * 0.02);

    return Math.min(1, avg + boost);
  }

  /**
   * Update the reference time used for relative date calculations
   */
  setReferenceTime(time: Date): void {
    this.config.referenceTime = time;
  }

  /**
   * Update the minimum confidence threshold
   */
  setMinConfidence(confidence: number): void {
    this.config.minConfidence = Math.max(0, Math.min(1, confidence));
  }

  /**
   * Get the number of available patterns
   */
  getPatternCount(): { time: number; commitment: number; total: number } {
    return {
      time: TIME_PATTERNS.length,
      commitment: COMMITMENT_PATTERNS.length,
      total: TIME_PATTERNS.length + COMMITMENT_PATTERNS.length,
    };
  }
}

// =============================================================================
// SINGLETON INSTANCE
// =============================================================================

/**
 * Default rule engine singleton
 */
export const ruleEngine = new RuleEngine();

// =============================================================================
// CONVENIENCE FUNCTIONS
// =============================================================================

/**
 * Apply all rules to text and return extraction result.
 *
 * This is a convenience function that uses the default rule engine singleton.
 *
 * @param text The text to analyze
 * @param referenceTime Optional reference time for relative date calculations
 * @returns Combined extraction result
 *
 * @example
 * ```typescript
 * const result = applyRules("Let's meet tomorrow at 3pm for 30 minutes");
 *
 * console.log(result.summary);
 * // { totalExtractions: 3, timeCount: 2, commitmentCount: 1, ... }
 *
 * console.log(result.schedulingIntent);
 * // { detected: true, suggestedDateTime: Date, duration: 1800000 }
 * ```
 */
export function applyRules(
  text: string,
  referenceTime?: Date,
): RuleExtractionResult {
  return ruleEngine.extract(text, referenceTime);
}

/**
 * Quick check if text contains time-related expressions.
 *
 * @param text The text to check
 * @returns True if time expressions are found
 */
export function hasTimeExpressions(text: string): boolean {
  return extractTimeExpressions(text).length > 0;
}

/**
 * Quick check if text contains scheduling-related content.
 *
 * @param text The text to check
 * @returns True if scheduling intent is detected
 */
export function hasSchedulingIntent(text: string): boolean {
  const result = applyRules(text);
  return result.schedulingIntent.detected;
}

/**
 * Extract a suggested meeting time from text.
 *
 * @param text The text to analyze
 * @param referenceTime Optional reference time
 * @returns Suggested meeting time, or null if none found
 */
export function extractMeetingTime(
  text: string,
  referenceTime?: Date,
): Date | null {
  const result = applyRules(text, referenceTime);
  return result.schedulingIntent.suggestedDateTime ?? null;
}

// Re-export utility functions from sub-modules
export {
  extractTimeExpressions,
  parseRelativeTime,
  combineDateAndTime,
  extractCommitmentPhrases,
  hasCommitmentLanguage,
  getCommitmentsByType,
  getCommitmentsByOwner,
  analyzeCommitmentBalance,
};
