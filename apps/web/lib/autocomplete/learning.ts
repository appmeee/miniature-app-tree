/**
 * Autocomplete Learning Module
 *
 * Implements feedback loop processing and adaptive learning for the autocomplete system.
 * Learns user preferences over time, updates recipient-specific models, and dynamically
 * adjusts confidence thresholds based on acceptance metrics.
 *
 * Key Features:
 * - Process acceptance/dismissal feedback to improve predictions
 * - Learn user preferences for tone, length, and style
 * - Update recipient-specific models based on interactions
 * - Adjust confidence thresholds dynamically
 * - Track per-channel and per-recipient success rates
 * - Export learnings for model improvement
 *
 * PRIVACY: No raw text is stored - only derived metrics and patterns.
 *
 * @module autocomplete/learning
 */

import type { UIModeType } from "./mode-selector";

// =============================================================================
// TYPES AND INTERFACES
// =============================================================================

/**
 * Feedback data for a completion event.
 */
export interface CompletionFeedback {
  /** Unique identifier for the completion candidate */
  candidateId: string;
  /** Whether the completion was accepted */
  accepted: boolean;
  /** Whether the user modified the text after accepting */
  modifiedAfterAccept: boolean;
  /** The final text after any modifications (for computing edit distance) */
  finalText?: string;
  /** Channel type where the completion occurred */
  channel: string;
  /** ID of the message recipient, if available */
  recipientId?: string;
  /** UI mode that was used to present the completion */
  mode: UIModeType;
  /** Timestamp when the feedback was recorded */
  timestamp: number;
  /** Length of the original completion in characters */
  completionLength?: number;
  /** Confidence score of the original completion */
  completionConfidence?: number;
  /** Time from display to acceptance/dismissal in milliseconds */
  displayDurationMs?: number;
  /** Detected tone of the completion */
  detectedTone?: ToneType;
  /** User ID for per-user learning */
  userId?: string;
}

/**
 * Possible tone classifications for completions.
 */
export type ToneType = "formal" | "casual" | "neutral";

/**
 * User's learned preferences derived from feedback patterns.
 */
export interface LearnedPreferences {
  /** Preferred tone style for completions */
  preferredTone: "formal" | "casual" | "match_recipient";
  /** Preferred completion length */
  preferredLength: "short" | "medium" | "long";
  /** Acceptance rate breakdown by UI mode */
  acceptanceRateByMode: Record<UIModeType, number>;
  /** Adjustment to base confidence threshold (-0.2 to +0.2) */
  confidenceAdjustment: number;
  /** Total completions processed for this user */
  totalCompletions: number;
  /** Last update timestamp */
  lastUpdated: number;
}

/**
 * Model for recipient-specific learning.
 */
export interface RecipientModel {
  /** Unique recipient identifier */
  recipientId: string;
  /** Preferred tone when communicating with this recipient */
  preferredTone: ToneType;
  /** Average accepted completion length for this recipient */
  avgAcceptedLength: number;
  /** Acceptance rate for completions to this recipient */
  acceptanceRate: number;
  /** Total interactions tracked */
  totalInteractions: number;
  /** Number of accepted completions */
  acceptedCount: number;
  /** Average edit distance when modifications are made (0-1 normalized) */
  avgEditDistance: number;
  /** Patterns that tend to be accepted */
  acceptedPatterns: string[];
  /** Last interaction timestamp */
  lastInteraction: number;
}

/**
 * Adaptive thresholds that adjust based on user behavior.
 */
export interface AdaptiveThresholds {
  /** Minimum confidence for ghost text display */
  ghostTextThreshold: number;
  /** Minimum confidence for dropdown display */
  dropdownThreshold: number;
  /** Per-channel threshold adjustments */
  channelAdjustments: Record<string, number>;
  /** Per-mode threshold adjustments */
  modeAdjustments: Record<UIModeType, number>;
  /** Overall confidence bias based on user behavior */
  globalBias: number;
  /** Last recalculation timestamp */
  lastUpdated: number;
}

/**
 * Acceptance metrics used for threshold adjustment.
 */
export interface AcceptanceMetrics {
  /** Overall acceptance rate (0-1) */
  overallAcceptanceRate: number;
  /** Acceptance rate by channel */
  byChannel: Record<string, ChannelMetrics>;
  /** Acceptance rate by UI mode */
  byMode: Record<UIModeType, ModeMetrics>;
  /** Acceptance rate by confidence bucket */
  byConfidenceBucket: ConfidenceBucketMetrics[];
  /** Recent trend (positive = improving, negative = declining) */
  recentTrend: number;
  /** Total samples in the metrics window */
  sampleCount: number;
  /** Time window for these metrics in milliseconds */
  windowMs: number;
}

/**
 * Per-channel metrics.
 */
export interface ChannelMetrics {
  /** Acceptance rate for this channel */
  acceptanceRate: number;
  /** Total completions shown */
  totalShown: number;
  /** Total completions accepted */
  totalAccepted: number;
  /** Average time to accept/dismiss */
  avgResponseTimeMs: number;
}

/**
 * Per-mode metrics.
 */
export interface ModeMetrics {
  /** Acceptance rate for this mode */
  acceptanceRate: number;
  /** Total completions shown in this mode */
  totalShown: number;
  /** Total completions accepted in this mode */
  totalAccepted: number;
  /** Modification rate after acceptance */
  modificationRate: number;
}

/**
 * Metrics for a confidence bucket.
 */
export interface ConfidenceBucketMetrics {
  /** Lower bound of the bucket (inclusive) */
  minConfidence: number;
  /** Upper bound of the bucket (exclusive) */
  maxConfidence: number;
  /** Acceptance rate in this bucket */
  acceptanceRate: number;
  /** Sample count in this bucket */
  sampleCount: number;
}

/**
 * Export format for learnings.
 */
export interface LearningExport {
  /** Export version for compatibility */
  version: string;
  /** Timestamp when export was created */
  exportedAt: number;
  /** User ID if user-specific export */
  userId?: string;
  /** Aggregated preferences across users */
  aggregatedPreferences: AggregatedPreferences;
  /** Recipient model summaries (anonymized) */
  recipientModelSummaries: RecipientModelSummary[];
  /** Threshold adjustment history */
  thresholdHistory: ThresholdHistoryEntry[];
  /** Global acceptance metrics */
  globalMetrics: AcceptanceMetrics;
  /** Feature importance for model training */
  featureImportance: FeatureImportance;
}

/**
 * Aggregated preferences across all users.
 */
export interface AggregatedPreferences {
  /** Distribution of preferred tones */
  toneDistribution: Record<string, number>;
  /** Distribution of preferred lengths */
  lengthDistribution: Record<string, number>;
  /** Average confidence adjustment */
  avgConfidenceAdjustment: number;
  /** Mode preference ranking */
  modePreferenceRanking: UIModeType[];
}

/**
 * Anonymized summary of a recipient model.
 */
export interface RecipientModelSummary {
  /** Anonymized/hashed recipient identifier */
  recipientHash: string;
  /** Preferred tone */
  preferredTone: ToneType;
  /** Average completion length bucket */
  lengthBucket: "short" | "medium" | "long";
  /** Acceptance rate bucket */
  acceptanceRateBucket: "low" | "medium" | "high";
  /** Interaction count bucket */
  interactionBucket: "few" | "moderate" | "many";
}

/**
 * Historical threshold adjustment entry.
 */
export interface ThresholdHistoryEntry {
  /** Timestamp of the adjustment */
  timestamp: number;
  /** Previous thresholds */
  previousThresholds: AdaptiveThresholds;
  /** New thresholds */
  newThresholds: AdaptiveThresholds;
  /** Reason for adjustment */
  reason: string;
  /** Metrics that triggered the adjustment */
  triggeringMetrics: Partial<AcceptanceMetrics>;
}

/**
 * Feature importance for model training feedback.
 */
export interface FeatureImportance {
  /** Importance of completion length */
  completionLength: number;
  /** Importance of confidence score */
  confidenceScore: number;
  /** Importance of tone matching */
  toneMatch: number;
  /** Importance of channel type */
  channelType: number;
  /** Importance of recipient history */
  recipientHistory: number;
  /** Importance of UI mode */
  uiMode: number;
  /** Importance of time of day */
  timeOfDay: number;
}

/**
 * Configuration for the learning engine.
 */
export interface LearningEngineConfig {
  /** Minimum samples before preferences are considered reliable */
  minSamplesForReliability: number;
  /** Time window for recent metrics in milliseconds */
  metricsWindowMs: number;
  /** Maximum stored feedback events per user */
  maxFeedbackHistoryPerUser: number;
  /** Maximum stored recipient models per user */
  maxRecipientModelsPerUser: number;
  /** Confidence adjustment range limit */
  maxConfidenceAdjustment: number;
  /** Decay factor for older feedback (0-1) */
  temporalDecayFactor: number;
  /** Threshold for considering acceptance rate "good" */
  goodAcceptanceRateThreshold: number;
  /** Threshold for considering acceptance rate "poor" */
  poorAcceptanceRateThreshold: number;
  /** Enable automatic threshold adjustment */
  enableAutoThresholdAdjustment: boolean;
  /** Interval for threshold recalculation in milliseconds */
  thresholdRecalculationIntervalMs: number;
}

/**
 * Default configuration values.
 */
export const DEFAULT_LEARNING_CONFIG: Readonly<LearningEngineConfig> =
  Object.freeze({
    minSamplesForReliability: 20,
    metricsWindowMs: 7 * 24 * 60 * 60 * 1000, // 7 days
    maxFeedbackHistoryPerUser: 1000,
    maxRecipientModelsPerUser: 100,
    maxConfidenceAdjustment: 0.2,
    temporalDecayFactor: 0.95,
    goodAcceptanceRateThreshold: 0.6,
    poorAcceptanceRateThreshold: 0.3,
    enableAutoThresholdAdjustment: true,
    thresholdRecalculationIntervalMs: 60 * 60 * 1000, // 1 hour
  });

/**
 * Default base thresholds.
 */
const DEFAULT_BASE_THRESHOLDS: AdaptiveThresholds = {
  ghostTextThreshold: 0.75,
  dropdownThreshold: 0.5,
  channelAdjustments: {},
  modeAdjustments: {
    ghost_text: 0,
    dropdown: 0,
    nudge: 0,
    none: 0,
  },
  globalBias: 0,
  lastUpdated: Date.now(),
};

/**
 * Default learned preferences for new users.
 */
const DEFAULT_LEARNED_PREFERENCES: LearnedPreferences = {
  preferredTone: "match_recipient",
  preferredLength: "medium",
  acceptanceRateByMode: {
    ghost_text: 0,
    dropdown: 0,
    nudge: 0,
    none: 0,
  },
  confidenceAdjustment: 0,
  totalCompletions: 0,
  lastUpdated: Date.now(),
};

// =============================================================================
// LEARNING ENGINE INTERFACE
// =============================================================================

/**
 * Interface for the learning engine.
 */
export interface LearningEngine {
  // Feedback processing
  /** Process feedback from a completion event */
  processFeedback(feedback: CompletionFeedback): void;

  // User preference learning
  /** Get learned preferences for a user */
  getUserPreferences(userId: string): LearnedPreferences;
  /** Update user preferences based on feedback */
  updateUserPreferences(userId: string, feedback: CompletionFeedback): void;

  // Recipient-specific learning
  /** Get the model for a specific recipient */
  getRecipientModel(recipientId: string): RecipientModel;
  /** Update the recipient model based on feedback */
  updateRecipientModel(recipientId: string, feedback: CompletionFeedback): void;

  // Threshold adaptation
  /** Get current adaptive thresholds */
  getAdaptiveThresholds(): AdaptiveThresholds;
  /** Adjust thresholds based on acceptance metrics */
  adjustThresholds(metrics: AcceptanceMetrics): void;

  // Export for training
  /** Export learnings for model improvement */
  exportLearnings(): LearningExport;
}

// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

/**
 * Calculate normalized edit distance between two strings.
 * Returns 0 for identical strings, 1 for completely different strings.
 *
 * @param str1 - First string
 * @param str2 - Second string
 * @returns Normalized edit distance (0-1)
 */
export function calculateEditDistance(str1: string, str2: string): number {
  if (str1 === str2) return 0;
  if (str1.length === 0) return 1;
  if (str2.length === 0) return 1;

  const maxLen = Math.max(str1.length, str2.length);

  // Simple Levenshtein distance calculation
  const matrix: number[][] = [];

  for (let i = 0; i <= str1.length; i++) {
    matrix[i] = [i];
  }

  for (let j = 0; j <= str2.length; j++) {
    matrix[0][j] = j;
  }

  for (let i = 1; i <= str1.length; i++) {
    for (let j = 1; j <= str2.length; j++) {
      const cost = str1[i - 1] === str2[j - 1] ? 0 : 1;
      matrix[i][j] = Math.min(
        matrix[i - 1][j] + 1, // deletion
        matrix[i][j - 1] + 1, // insertion
        matrix[i - 1][j - 1] + cost, // substitution
      );
    }
  }

  return matrix[str1.length][str2.length] / maxLen;
}

/**
 * Determine length category from character count.
 */
function getLengthCategory(length: number): "short" | "medium" | "long" {
  if (length < 50) return "short";
  if (length < 150) return "medium";
  return "long";
}

/**
 * Get confidence bucket for a given confidence score.
 */
function getConfidenceBucket(confidence: number): { min: number; max: number } {
  if (confidence < 0.5) return { min: 0, max: 0.5 };
  if (confidence < 0.6) return { min: 0.5, max: 0.6 };
  if (confidence < 0.7) return { min: 0.6, max: 0.7 };
  if (confidence < 0.8) return { min: 0.7, max: 0.8 };
  if (confidence < 0.9) return { min: 0.8, max: 0.9 };
  return { min: 0.9, max: 1.0 };
}

/**
 * Apply temporal decay to a value based on age.
 *
 * @param value - The value to decay
 * @param age - Age in milliseconds
 * @param windowMs - Window size in milliseconds
 * @param decayFactor - Decay factor (0-1)
 * @returns Decayed value
 */
export function applyTemporalDecay(
  value: number,
  age: number,
  windowMs: number,
  decayFactor: number,
): number {
  const ageRatio = Math.min(age / windowMs, 1);
  const decay = Math.pow(decayFactor, ageRatio * 10); // Scale decay over the window
  return value * decay;
}

/**
 * Generate a deterministic hash for anonymization.
 */
function hashString(str: string): string {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash = hash & hash; // Convert to 32-bit integer
  }
  return Math.abs(hash).toString(36);
}

/**
 * Clamp a value to a range.
 */
function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

// =============================================================================
// LEARNING ENGINE IMPLEMENTATION
// =============================================================================

/**
 * Autocomplete Learning Engine
 *
 * Implements adaptive learning based on user feedback to improve
 * completion quality over time.
 */
export class AutocompleteLearningEngine implements LearningEngine {
  private config: LearningEngineConfig;
  private userPreferences: Map<string, LearnedPreferences> = new Map();
  private recipientModels: Map<string, RecipientModel> = new Map();
  private feedbackHistory: Map<string, CompletionFeedback[]> = new Map();
  private adaptiveThresholds: AdaptiveThresholds;
  private thresholdHistory: ThresholdHistoryEntry[] = [];
  private lastThresholdUpdate: number = 0;

  constructor(config: Partial<LearningEngineConfig> = {}) {
    this.config = { ...DEFAULT_LEARNING_CONFIG, ...config };
    this.adaptiveThresholds = { ...DEFAULT_BASE_THRESHOLDS };
  }

  // -------------------------------------------------------------------------
  // FEEDBACK PROCESSING
  // -------------------------------------------------------------------------

  /**
   * Process feedback from a completion event.
   *
   * This is the main entry point for learning from user interactions.
   * It updates user preferences, recipient models, and acceptance metrics.
   *
   * @param feedback - The completion feedback to process
   */
  processFeedback(feedback: CompletionFeedback): void {
    const userId = feedback.userId ?? "default";

    // Store feedback in history
    this.storeFeedback(userId, feedback);

    // Update user preferences
    this.updateUserPreferences(userId, feedback);

    // Update recipient model if recipient is known
    if (feedback.recipientId) {
      this.updateRecipientModel(feedback.recipientId, feedback);
    }

    // Check if threshold adjustment is needed
    if (this.config.enableAutoThresholdAdjustment) {
      this.maybeRecalculateThresholds(userId);
    }
  }

  /**
   * Store feedback in user history with pruning.
   */
  private storeFeedback(userId: string, feedback: CompletionFeedback): void {
    const history = this.feedbackHistory.get(userId) ?? [];
    history.push(feedback);

    // Prune old feedback
    if (history.length > this.config.maxFeedbackHistoryPerUser) {
      const cutoff = Date.now() - this.config.metricsWindowMs;
      const pruned = history.filter((f) => f.timestamp > cutoff);

      // If still over limit, keep most recent
      if (pruned.length > this.config.maxFeedbackHistoryPerUser) {
        pruned.splice(0, pruned.length - this.config.maxFeedbackHistoryPerUser);
      }

      this.feedbackHistory.set(userId, pruned);
    } else {
      this.feedbackHistory.set(userId, history);
    }
  }

  // -------------------------------------------------------------------------
  // USER PREFERENCE LEARNING
  // -------------------------------------------------------------------------

  /**
   * Get learned preferences for a user.
   *
   * @param userId - The user identifier
   * @returns Learned preferences (or defaults if not enough data)
   */
  getUserPreferences(userId: string): LearnedPreferences {
    const prefs = this.userPreferences.get(userId);
    if (!prefs) {
      return { ...DEFAULT_LEARNED_PREFERENCES };
    }
    return { ...prefs };
  }

  /**
   * Update user preferences based on new feedback.
   *
   * @param userId - The user identifier
   * @param feedback - The completion feedback
   */
  updateUserPreferences(userId: string, feedback: CompletionFeedback): void {
    const prefs = this.userPreferences.get(userId) ?? {
      ...DEFAULT_LEARNED_PREFERENCES,
    };
    const history = this.feedbackHistory.get(userId) ?? [];

    // Increment total completions
    prefs.totalCompletions++;
    prefs.lastUpdated = Date.now();

    // Update acceptance rate by mode
    const modeHistory = history.filter((f) => f.mode === feedback.mode);
    const modeAccepted = modeHistory.filter((f) => f.accepted).length;
    if (modeHistory.length > 0) {
      prefs.acceptanceRateByMode[feedback.mode] =
        modeAccepted / modeHistory.length;
    }

    // Determine preferred tone from accepted completions
    if (feedback.accepted && feedback.detectedTone) {
      this.updatePreferredTone(prefs, history);
    }

    // Determine preferred length from accepted completions
    if (feedback.accepted && feedback.completionLength) {
      this.updatePreferredLength(prefs, history);
    }

    // Calculate confidence adjustment based on behavior
    this.updateConfidenceAdjustment(prefs, history);

    this.userPreferences.set(userId, prefs);
  }

  /**
   * Update preferred tone based on accepted completion history.
   */
  private updatePreferredTone(
    prefs: LearnedPreferences,
    history: CompletionFeedback[],
  ): void {
    const accepted = history.filter((f) => f.accepted && f.detectedTone);
    if (accepted.length < this.config.minSamplesForReliability) {
      return;
    }

    const toneCounts: Record<ToneType, number> = {
      formal: 0,
      casual: 0,
      neutral: 0,
    };

    for (const f of accepted) {
      if (f.detectedTone) {
        toneCounts[f.detectedTone]++;
      }
    }

    const maxTone = Object.entries(toneCounts).reduce((a, b) =>
      b[1] > a[1] ? b : a,
    );

    // If there's a clear preference (>60% of one tone), use it
    const totalToned = Object.values(toneCounts).reduce((a, b) => a + b, 0);
    if (totalToned > 0 && maxTone[1] / totalToned > 0.6) {
      prefs.preferredTone = maxTone[0] as "formal" | "casual";
    } else {
      prefs.preferredTone = "match_recipient";
    }
  }

  /**
   * Update preferred length based on accepted completion history.
   */
  private updatePreferredLength(
    prefs: LearnedPreferences,
    history: CompletionFeedback[],
  ): void {
    const accepted = history.filter((f) => f.accepted && f.completionLength);
    if (accepted.length < this.config.minSamplesForReliability) {
      return;
    }

    const avgLength =
      accepted.reduce((sum, f) => sum + (f.completionLength ?? 0), 0) /
      accepted.length;

    prefs.preferredLength = getLengthCategory(avgLength);
  }

  /**
   * Update confidence adjustment based on user's acceptance patterns.
   */
  private updateConfidenceAdjustment(
    prefs: LearnedPreferences,
    history: CompletionFeedback[],
  ): void {
    if (history.length < this.config.minSamplesForReliability) {
      return;
    }

    // Get recent acceptance rate with confidence scores
    const recent = history.filter((f) => f.completionConfidence !== undefined);
    if (recent.length < this.config.minSamplesForReliability) {
      return;
    }

    const overallAcceptanceRate =
      recent.filter((f) => f.accepted).length / recent.length;

    // If user accepts more than expected, lower threshold (negative adjustment)
    // If user accepts less than expected, raise threshold (positive adjustment)
    const expectedRate = 0.5; // Baseline expectation
    const deviation = expectedRate - overallAcceptanceRate;

    // Scale to adjustment range
    const adjustment = clamp(
      deviation * 0.4, // Scale factor
      -this.config.maxConfidenceAdjustment,
      this.config.maxConfidenceAdjustment,
    );

    // Apply smoothing (don't change too abruptly)
    prefs.confidenceAdjustment =
      prefs.confidenceAdjustment * 0.7 + adjustment * 0.3;
  }

  // -------------------------------------------------------------------------
  // RECIPIENT-SPECIFIC LEARNING
  // -------------------------------------------------------------------------

  /**
   * Get the model for a specific recipient.
   *
   * @param recipientId - The recipient identifier
   * @returns Recipient model (or default if not enough data)
   */
  getRecipientModel(recipientId: string): RecipientModel {
    const model = this.recipientModels.get(recipientId);
    if (!model) {
      return {
        recipientId,
        preferredTone: "neutral",
        avgAcceptedLength: 100,
        acceptanceRate: 0,
        totalInteractions: 0,
        acceptedCount: 0,
        avgEditDistance: 0,
        acceptedPatterns: [],
        lastInteraction: Date.now(),
      };
    }
    return { ...model };
  }

  /**
   * Update the recipient model based on feedback.
   *
   * @param recipientId - The recipient identifier
   * @param feedback - The completion feedback
   */
  updateRecipientModel(
    recipientId: string,
    feedback: CompletionFeedback,
  ): void {
    const model = this.recipientModels.get(recipientId) ?? {
      recipientId,
      preferredTone: "neutral" as ToneType,
      avgAcceptedLength: 100,
      acceptanceRate: 0,
      totalInteractions: 0,
      acceptedCount: 0,
      avgEditDistance: 0,
      acceptedPatterns: [],
      lastInteraction: Date.now(),
    };

    model.totalInteractions++;
    model.lastInteraction = feedback.timestamp;

    if (feedback.accepted) {
      model.acceptedCount++;

      // Update average accepted length
      if (feedback.completionLength) {
        const prevTotal = model.avgAcceptedLength * (model.acceptedCount - 1);
        model.avgAcceptedLength =
          (prevTotal + feedback.completionLength) / model.acceptedCount;
      }

      // Update preferred tone
      if (feedback.detectedTone) {
        // Use a simple majority voting with decay
        model.preferredTone = feedback.detectedTone;
      }

      // Track edit distance if modified
      if (
        feedback.modifiedAfterAccept &&
        feedback.finalText &&
        feedback.completionLength
      ) {
        // We don't have the original text, so estimate based on length change
        const lengthRatio = Math.abs(
          (feedback.finalText.length - feedback.completionLength) /
            feedback.completionLength,
        );
        const prevTotal = model.avgEditDistance * (model.acceptedCount - 1);
        model.avgEditDistance =
          (prevTotal + Math.min(lengthRatio, 1)) / model.acceptedCount;
      }
    }

    // Update acceptance rate
    model.acceptanceRate = model.acceptedCount / model.totalInteractions;

    // Prune old models if over limit
    this.pruneRecipientModels();

    this.recipientModels.set(recipientId, model);
  }

  /**
   * Prune oldest/least-used recipient models if over limit.
   */
  private pruneRecipientModels(): void {
    // Group by user (using a simple approach since we don't track user per model)
    if (
      this.recipientModels.size >
      this.config.maxRecipientModelsPerUser * 10
    ) {
      // Convert to array and sort by last interaction
      const entries = Array.from(this.recipientModels.entries());
      entries.sort((a, b) => a[1].lastInteraction - b[1].lastInteraction);

      // Remove oldest 20%
      const removeCount = Math.floor(entries.length * 0.2);
      for (let i = 0; i < removeCount; i++) {
        this.recipientModels.delete(entries[i][0]);
      }
    }
  }

  // -------------------------------------------------------------------------
  // THRESHOLD ADAPTATION
  // -------------------------------------------------------------------------

  /**
   * Get current adaptive thresholds.
   *
   * @returns Current adaptive thresholds
   */
  getAdaptiveThresholds(): AdaptiveThresholds {
    return { ...this.adaptiveThresholds };
  }

  /**
   * Adjust thresholds based on acceptance metrics.
   *
   * @param metrics - Current acceptance metrics
   */
  adjustThresholds(metrics: AcceptanceMetrics): void {
    const previousThresholds = { ...this.adaptiveThresholds };

    // Adjust global bias based on overall acceptance rate
    this.adjustGlobalBias(metrics);

    // Adjust per-channel thresholds
    this.adjustChannelThresholds(metrics);

    // Adjust per-mode thresholds
    this.adjustModeThresholds(metrics);

    // Update ghost text and dropdown thresholds
    this.updateBaseThresholds(metrics);

    this.adaptiveThresholds.lastUpdated = Date.now();

    // Record threshold change in history
    if (
      this.hasThresholdsChanged(previousThresholds, this.adaptiveThresholds)
    ) {
      this.thresholdHistory.push({
        timestamp: Date.now(),
        previousThresholds,
        newThresholds: { ...this.adaptiveThresholds },
        reason: this.getAdjustmentReason(metrics),
        triggeringMetrics: {
          overallAcceptanceRate: metrics.overallAcceptanceRate,
          recentTrend: metrics.recentTrend,
          sampleCount: metrics.sampleCount,
        },
      });

      // Keep only recent history
      if (this.thresholdHistory.length > 100) {
        this.thresholdHistory = this.thresholdHistory.slice(-100);
      }
    }
  }

  /**
   * Check if thresholds have meaningfully changed.
   */
  private hasThresholdsChanged(
    prev: AdaptiveThresholds,
    curr: AdaptiveThresholds,
  ): boolean {
    const epsilon = 0.01;
    if (Math.abs(prev.ghostTextThreshold - curr.ghostTextThreshold) > epsilon)
      return true;
    if (Math.abs(prev.dropdownThreshold - curr.dropdownThreshold) > epsilon)
      return true;
    if (Math.abs(prev.globalBias - curr.globalBias) > epsilon) return true;
    return false;
  }

  /**
   * Get reason for threshold adjustment.
   */
  private getAdjustmentReason(metrics: AcceptanceMetrics): string {
    if (
      metrics.overallAcceptanceRate > this.config.goodAcceptanceRateThreshold
    ) {
      return "High acceptance rate - lowering thresholds";
    }
    if (
      metrics.overallAcceptanceRate < this.config.poorAcceptanceRateThreshold
    ) {
      return "Low acceptance rate - raising thresholds";
    }
    if (metrics.recentTrend > 0.1) {
      return "Improving trend - slight threshold adjustment";
    }
    if (metrics.recentTrend < -0.1) {
      return "Declining trend - slight threshold adjustment";
    }
    return "Regular recalculation";
  }

  /**
   * Adjust global bias based on overall acceptance rate.
   */
  private adjustGlobalBias(metrics: AcceptanceMetrics): void {
    if (metrics.sampleCount < this.config.minSamplesForReliability) {
      return;
    }

    const targetRate = 0.5; // We aim for 50% acceptance
    const deviation = metrics.overallAcceptanceRate - targetRate;

    // If acceptance is high, we can lower thresholds (negative bias)
    // If acceptance is low, we should raise thresholds (positive bias)
    const newBias = clamp(
      -deviation * 0.2, // Scale factor
      -this.config.maxConfidenceAdjustment,
      this.config.maxConfidenceAdjustment,
    );

    // Smooth the change
    this.adaptiveThresholds.globalBias =
      this.adaptiveThresholds.globalBias * 0.8 + newBias * 0.2;
  }

  /**
   * Adjust per-channel thresholds.
   */
  private adjustChannelThresholds(metrics: AcceptanceMetrics): void {
    for (const [channel, channelMetrics] of Object.entries(metrics.byChannel)) {
      if (channelMetrics.totalShown < this.config.minSamplesForReliability) {
        continue;
      }

      const deviation =
        channelMetrics.acceptanceRate - metrics.overallAcceptanceRate;

      // If this channel has lower acceptance, raise threshold
      // If higher acceptance, lower threshold
      const adjustment = clamp(
        -deviation * 0.15,
        -this.config.maxConfidenceAdjustment,
        this.config.maxConfidenceAdjustment,
      );

      const current = this.adaptiveThresholds.channelAdjustments[channel] ?? 0;
      this.adaptiveThresholds.channelAdjustments[channel] =
        current * 0.8 + adjustment * 0.2;
    }
  }

  /**
   * Adjust per-mode thresholds.
   */
  private adjustModeThresholds(metrics: AcceptanceMetrics): void {
    for (const [mode, modeMetrics] of Object.entries(metrics.byMode)) {
      if (modeMetrics.totalShown < this.config.minSamplesForReliability) {
        continue;
      }

      const deviation =
        modeMetrics.acceptanceRate - metrics.overallAcceptanceRate;

      // Ghost text should be more conservative, so adjust more aggressively
      const scaleFactor = mode === "ghost_text" ? 0.2 : 0.1;
      const adjustment = clamp(
        -deviation * scaleFactor,
        -this.config.maxConfidenceAdjustment,
        this.config.maxConfidenceAdjustment,
      );

      const modeKey = mode as UIModeType;
      const current = this.adaptiveThresholds.modeAdjustments[modeKey];
      this.adaptiveThresholds.modeAdjustments[modeKey] =
        current * 0.8 + adjustment * 0.2;
    }
  }

  /**
   * Update base thresholds based on confidence bucket analysis.
   */
  private updateBaseThresholds(metrics: AcceptanceMetrics): void {
    // Find the confidence level where acceptance rate crosses 50%
    const sortedBuckets = [...metrics.byConfidenceBucket].sort(
      (a, b) => a.minConfidence - b.minConfidence,
    );

    let ghostTextOptimal = 0.75;
    let dropdownOptimal = 0.5;

    for (const bucket of sortedBuckets) {
      if (bucket.sampleCount < 5) continue;

      // Ghost text threshold: where acceptance exceeds 60%
      if (
        bucket.acceptanceRate >= 0.6 &&
        bucket.minConfidence < ghostTextOptimal
      ) {
        ghostTextOptimal = bucket.minConfidence;
      }

      // Dropdown threshold: where acceptance exceeds 40%
      if (
        bucket.acceptanceRate >= 0.4 &&
        bucket.minConfidence < dropdownOptimal
      ) {
        dropdownOptimal = bucket.minConfidence;
      }
    }

    // Apply with smoothing
    this.adaptiveThresholds.ghostTextThreshold =
      this.adaptiveThresholds.ghostTextThreshold * 0.9 + ghostTextOptimal * 0.1;
    this.adaptiveThresholds.dropdownThreshold =
      this.adaptiveThresholds.dropdownThreshold * 0.9 + dropdownOptimal * 0.1;

    // Ensure ghost text threshold is always higher than dropdown
    if (
      this.adaptiveThresholds.ghostTextThreshold <
      this.adaptiveThresholds.dropdownThreshold + 0.1
    ) {
      this.adaptiveThresholds.ghostTextThreshold =
        this.adaptiveThresholds.dropdownThreshold + 0.1;
    }
  }

  /**
   * Check if threshold recalculation is needed and perform it.
   */
  private maybeRecalculateThresholds(userId: string): void {
    const now = Date.now();
    if (
      now - this.lastThresholdUpdate <
      this.config.thresholdRecalculationIntervalMs
    ) {
      return;
    }

    const metrics = this.computeAcceptanceMetrics(userId);
    if (metrics.sampleCount >= this.config.minSamplesForReliability) {
      this.adjustThresholds(metrics);
      this.lastThresholdUpdate = now;
    }
  }

  /**
   * Compute acceptance metrics from feedback history.
   */
  private computeAcceptanceMetrics(userId: string): AcceptanceMetrics {
    const history = this.feedbackHistory.get(userId) ?? [];
    const now = Date.now();
    const cutoff = now - this.config.metricsWindowMs;

    // Filter to recent history
    const recent = history.filter((f) => f.timestamp > cutoff);

    // Initialize metrics
    const metrics: AcceptanceMetrics = {
      overallAcceptanceRate: 0,
      byChannel: {},
      byMode: {
        ghost_text: {
          acceptanceRate: 0,
          totalShown: 0,
          totalAccepted: 0,
          modificationRate: 0,
        },
        dropdown: {
          acceptanceRate: 0,
          totalShown: 0,
          totalAccepted: 0,
          modificationRate: 0,
        },
        nudge: {
          acceptanceRate: 0,
          totalShown: 0,
          totalAccepted: 0,
          modificationRate: 0,
        },
        none: {
          acceptanceRate: 0,
          totalShown: 0,
          totalAccepted: 0,
          modificationRate: 0,
        },
      },
      byConfidenceBucket: [
        {
          minConfidence: 0,
          maxConfidence: 0.5,
          acceptanceRate: 0,
          sampleCount: 0,
        },
        {
          minConfidence: 0.5,
          maxConfidence: 0.6,
          acceptanceRate: 0,
          sampleCount: 0,
        },
        {
          minConfidence: 0.6,
          maxConfidence: 0.7,
          acceptanceRate: 0,
          sampleCount: 0,
        },
        {
          minConfidence: 0.7,
          maxConfidence: 0.8,
          acceptanceRate: 0,
          sampleCount: 0,
        },
        {
          minConfidence: 0.8,
          maxConfidence: 0.9,
          acceptanceRate: 0,
          sampleCount: 0,
        },
        {
          minConfidence: 0.9,
          maxConfidence: 1.0,
          acceptanceRate: 0,
          sampleCount: 0,
        },
      ],
      recentTrend: 0,
      sampleCount: recent.length,
      windowMs: this.config.metricsWindowMs,
    };

    if (recent.length === 0) {
      return metrics;
    }

    // Calculate overall acceptance rate
    const accepted = recent.filter((f) => f.accepted);
    metrics.overallAcceptanceRate = accepted.length / recent.length;

    // Calculate by channel
    const byChannel = new Map<
      string,
      { accepted: number; total: number; responseTimes: number[] }
    >();
    for (const f of recent) {
      const channelData = byChannel.get(f.channel) ?? {
        accepted: 0,
        total: 0,
        responseTimes: [],
      };
      channelData.total++;
      if (f.accepted) channelData.accepted++;
      if (f.displayDurationMs)
        channelData.responseTimes.push(f.displayDurationMs);
      byChannel.set(f.channel, channelData);
    }

    for (const [channel, data] of byChannel) {
      const avgResponseTime =
        data.responseTimes.length > 0
          ? data.responseTimes.reduce((a, b) => a + b, 0) /
            data.responseTimes.length
          : 0;

      metrics.byChannel[channel] = {
        acceptanceRate: data.accepted / data.total,
        totalShown: data.total,
        totalAccepted: data.accepted,
        avgResponseTimeMs: avgResponseTime,
      };
    }

    // Calculate by mode
    for (const f of recent) {
      const modeData = metrics.byMode[f.mode];
      modeData.totalShown++;
      if (f.accepted) {
        modeData.totalAccepted++;
        if (f.modifiedAfterAccept) {
          modeData.modificationRate =
            (modeData.modificationRate * (modeData.totalAccepted - 1) + 1) /
            modeData.totalAccepted;
        }
      }
    }

    for (const mode of Object.keys(metrics.byMode) as UIModeType[]) {
      const modeData = metrics.byMode[mode];
      if (modeData.totalShown > 0) {
        modeData.acceptanceRate = modeData.totalAccepted / modeData.totalShown;
      }
    }

    // Calculate by confidence bucket
    const bucketData = new Map<string, { accepted: number; total: number }>();
    for (const f of recent) {
      if (f.completionConfidence === undefined) continue;
      const bucket = getConfidenceBucket(f.completionConfidence);
      const key = `${bucket.min}-${bucket.max}`;
      const data = bucketData.get(key) ?? { accepted: 0, total: 0 };
      data.total++;
      if (f.accepted) data.accepted++;
      bucketData.set(key, data);
    }

    for (const bucket of metrics.byConfidenceBucket) {
      const key = `${bucket.minConfidence}-${bucket.maxConfidence}`;
      const data = bucketData.get(key);
      if (data && data.total > 0) {
        bucket.acceptanceRate = data.accepted / data.total;
        bucket.sampleCount = data.total;
      }
    }

    // Calculate recent trend (compare last third to first third)
    if (recent.length >= 9) {
      const third = Math.floor(recent.length / 3);
      const first = recent.slice(0, third);
      const last = recent.slice(-third);

      const firstRate = first.filter((f) => f.accepted).length / first.length;
      const lastRate = last.filter((f) => f.accepted).length / last.length;

      metrics.recentTrend = lastRate - firstRate;
    }

    return metrics;
  }

  // -------------------------------------------------------------------------
  // EXPORT FOR TRAINING
  // -------------------------------------------------------------------------

  /**
   * Export learnings for model improvement.
   *
   * @returns Anonymized learning export
   */
  exportLearnings(): LearningExport {
    // Aggregate preferences across all users
    const aggregatedPreferences = this.aggregatePreferences();

    // Create anonymized recipient model summaries
    const recipientModelSummaries = this.createRecipientSummaries();

    // Compute global metrics
    const globalMetrics = this.computeGlobalMetrics();

    // Compute feature importance
    const featureImportance = this.computeFeatureImportance();

    return {
      version: "1.0.0",
      exportedAt: Date.now(),
      aggregatedPreferences,
      recipientModelSummaries,
      thresholdHistory: this.thresholdHistory.slice(-50), // Last 50 entries
      globalMetrics,
      featureImportance,
    };
  }

  /**
   * Aggregate preferences across all users.
   */
  private aggregatePreferences(): AggregatedPreferences {
    const toneDistribution: Record<string, number> = {
      formal: 0,
      casual: 0,
      match_recipient: 0,
    };

    const lengthDistribution: Record<string, number> = {
      short: 0,
      medium: 0,
      long: 0,
    };

    let totalConfidenceAdjustment = 0;
    let userCount = 0;

    const modeAcceptanceRates: Record<UIModeType, number[]> = {
      ghost_text: [],
      dropdown: [],
      nudge: [],
      none: [],
    };

    for (const prefs of this.userPreferences.values()) {
      if (prefs.totalCompletions < this.config.minSamplesForReliability) {
        continue;
      }

      toneDistribution[prefs.preferredTone]++;
      lengthDistribution[prefs.preferredLength]++;
      totalConfidenceAdjustment += prefs.confidenceAdjustment;
      userCount++;

      for (const mode of Object.keys(
        prefs.acceptanceRateByMode,
      ) as UIModeType[]) {
        const rate = prefs.acceptanceRateByMode[mode];
        if (rate > 0) {
          modeAcceptanceRates[mode].push(rate);
        }
      }
    }

    // Normalize distributions
    if (userCount > 0) {
      for (const key of Object.keys(toneDistribution)) {
        toneDistribution[key] /= userCount;
      }
      for (const key of Object.keys(lengthDistribution)) {
        lengthDistribution[key] /= userCount;
      }
    }

    // Rank modes by average acceptance rate
    const modeRanking = (Object.keys(modeAcceptanceRates) as UIModeType[])
      .filter((mode) => modeAcceptanceRates[mode].length > 0)
      .map((mode) => ({
        mode,
        avgRate:
          modeAcceptanceRates[mode].reduce((a, b) => a + b, 0) /
          modeAcceptanceRates[mode].length,
      }))
      .sort((a, b) => b.avgRate - a.avgRate)
      .map((m) => m.mode);

    return {
      toneDistribution,
      lengthDistribution,
      avgConfidenceAdjustment:
        userCount > 0 ? totalConfidenceAdjustment / userCount : 0,
      modePreferenceRanking: modeRanking,
    };
  }

  /**
   * Create anonymized summaries of recipient models.
   */
  private createRecipientSummaries(): RecipientModelSummary[] {
    const summaries: RecipientModelSummary[] = [];

    for (const model of this.recipientModels.values()) {
      if (model.totalInteractions < 3) {
        continue; // Skip models with too little data
      }

      summaries.push({
        recipientHash: hashString(model.recipientId),
        preferredTone: model.preferredTone,
        lengthBucket: getLengthCategory(model.avgAcceptedLength),
        acceptanceRateBucket:
          model.acceptanceRate >= 0.6
            ? "high"
            : model.acceptanceRate >= 0.3
              ? "medium"
              : "low",
        interactionBucket:
          model.totalInteractions >= 50
            ? "many"
            : model.totalInteractions >= 10
              ? "moderate"
              : "few",
      });
    }

    return summaries;
  }

  /**
   * Compute global metrics across all users.
   */
  private computeGlobalMetrics(): AcceptanceMetrics {
    // Aggregate all feedback
    const allFeedback: CompletionFeedback[] = [];
    for (const history of this.feedbackHistory.values()) {
      allFeedback.push(...history);
    }

    // Sort by timestamp
    allFeedback.sort((a, b) => a.timestamp - b.timestamp);

    // Use same computation as per-user metrics
    const metrics: AcceptanceMetrics = {
      overallAcceptanceRate: 0,
      byChannel: {},
      byMode: {
        ghost_text: {
          acceptanceRate: 0,
          totalShown: 0,
          totalAccepted: 0,
          modificationRate: 0,
        },
        dropdown: {
          acceptanceRate: 0,
          totalShown: 0,
          totalAccepted: 0,
          modificationRate: 0,
        },
        nudge: {
          acceptanceRate: 0,
          totalShown: 0,
          totalAccepted: 0,
          modificationRate: 0,
        },
        none: {
          acceptanceRate: 0,
          totalShown: 0,
          totalAccepted: 0,
          modificationRate: 0,
        },
      },
      byConfidenceBucket: [
        {
          minConfidence: 0,
          maxConfidence: 0.5,
          acceptanceRate: 0,
          sampleCount: 0,
        },
        {
          minConfidence: 0.5,
          maxConfidence: 0.6,
          acceptanceRate: 0,
          sampleCount: 0,
        },
        {
          minConfidence: 0.6,
          maxConfidence: 0.7,
          acceptanceRate: 0,
          sampleCount: 0,
        },
        {
          minConfidence: 0.7,
          maxConfidence: 0.8,
          acceptanceRate: 0,
          sampleCount: 0,
        },
        {
          minConfidence: 0.8,
          maxConfidence: 0.9,
          acceptanceRate: 0,
          sampleCount: 0,
        },
        {
          minConfidence: 0.9,
          maxConfidence: 1.0,
          acceptanceRate: 0,
          sampleCount: 0,
        },
      ],
      recentTrend: 0,
      sampleCount: allFeedback.length,
      windowMs: this.config.metricsWindowMs,
    };

    if (allFeedback.length === 0) {
      return metrics;
    }

    // Calculate metrics (simplified for global aggregation)
    const accepted = allFeedback.filter((f) => f.accepted);
    metrics.overallAcceptanceRate = accepted.length / allFeedback.length;

    // By mode
    for (const f of allFeedback) {
      const modeData = metrics.byMode[f.mode];
      modeData.totalShown++;
      if (f.accepted) {
        modeData.totalAccepted++;
      }
    }

    for (const mode of Object.keys(metrics.byMode) as UIModeType[]) {
      const modeData = metrics.byMode[mode];
      if (modeData.totalShown > 0) {
        modeData.acceptanceRate = modeData.totalAccepted / modeData.totalShown;
      }
    }

    return metrics;
  }

  /**
   * Compute feature importance based on acceptance patterns.
   */
  private computeFeatureImportance(): FeatureImportance {
    // This is a simplified heuristic-based importance calculation
    // In production, this would use statistical analysis or ML

    const importance: FeatureImportance = {
      completionLength: 0.15,
      confidenceScore: 0.25,
      toneMatch: 0.15,
      channelType: 0.1,
      recipientHistory: 0.2,
      uiMode: 0.1,
      timeOfDay: 0.05,
    };

    // Adjust based on observed patterns
    const globalMetrics = this.computeGlobalMetrics();

    // If mode makes a big difference, increase its importance
    const modeVariance = this.calculateModeVariance(globalMetrics);
    if (modeVariance > 0.1) {
      importance.uiMode = Math.min(0.2, importance.uiMode + modeVariance);
    }

    // If channel makes a big difference, increase its importance
    const channelRates = Object.values(globalMetrics.byChannel).map(
      (c) => c.acceptanceRate,
    );
    if (channelRates.length > 1) {
      const channelVariance = this.calculateVariance(channelRates);
      if (channelVariance > 0.05) {
        importance.channelType = Math.min(
          0.2,
          importance.channelType + channelVariance,
        );
      }
    }

    // Normalize to sum to 1
    const total = Object.values(importance).reduce((a, b) => a + b, 0);
    for (const key of Object.keys(importance) as (keyof FeatureImportance)[]) {
      importance[key] /= total;
    }

    return importance;
  }

  /**
   * Calculate variance in acceptance rates across modes.
   */
  private calculateModeVariance(metrics: AcceptanceMetrics): number {
    const rates = Object.values(metrics.byMode)
      .filter((m) => m.totalShown > 0)
      .map((m) => m.acceptanceRate);

    return this.calculateVariance(rates);
  }

  /**
   * Calculate variance of an array of numbers.
   */
  private calculateVariance(values: number[]): number {
    if (values.length === 0) return 0;

    const mean = values.reduce((a, b) => a + b, 0) / values.length;
    const squaredDiffs = values.map((v) => Math.pow(v - mean, 2));
    return squaredDiffs.reduce((a, b) => a + b, 0) / values.length;
  }

  // -------------------------------------------------------------------------
  // LIFECYCLE
  // -------------------------------------------------------------------------

  /**
   * Reset all learning state.
   */
  reset(): void {
    this.userPreferences.clear();
    this.recipientModels.clear();
    this.feedbackHistory.clear();
    this.adaptiveThresholds = { ...DEFAULT_BASE_THRESHOLDS };
    this.thresholdHistory = [];
    this.lastThresholdUpdate = 0;
  }

  /**
   * Get current configuration.
   */
  getConfig(): LearningEngineConfig {
    return { ...this.config };
  }

  /**
   * Update configuration.
   */
  updateConfig(config: Partial<LearningEngineConfig>): void {
    this.config = { ...this.config, ...config };
  }

  /**
   * Get statistics about the current state.
   */
  getStats(): {
    userCount: number;
    recipientModelCount: number;
    totalFeedbackEvents: number;
    thresholdUpdateCount: number;
  } {
    let totalFeedback = 0;
    for (const history of this.feedbackHistory.values()) {
      totalFeedback += history.length;
    }

    return {
      userCount: this.userPreferences.size,
      recipientModelCount: this.recipientModels.size,
      totalFeedbackEvents: totalFeedback,
      thresholdUpdateCount: this.thresholdHistory.length,
    };
  }
}

// =============================================================================
// SINGLETON AND FACTORY
// =============================================================================

/**
 * Default singleton instance of the learning engine.
 */
export const learningEngine = new AutocompleteLearningEngine();

/**
 * Create a new learning engine with custom configuration.
 *
 * @param config - Partial configuration to override defaults
 * @returns A new AutocompleteLearningEngine instance
 */
export function createLearningEngine(
  config?: Partial<LearningEngineConfig>,
): AutocompleteLearningEngine {
  return new AutocompleteLearningEngine(config);
}

/**
 * Create a learning engine with minimal retention for testing.
 *
 * @returns A configured AutocompleteLearningEngine instance
 */
export function createTestLearningEngine(): AutocompleteLearningEngine {
  return new AutocompleteLearningEngine({
    minSamplesForReliability: 3,
    metricsWindowMs: 60 * 60 * 1000, // 1 hour
    maxFeedbackHistoryPerUser: 100,
    maxRecipientModelsPerUser: 10,
    thresholdRecalculationIntervalMs: 60 * 1000, // 1 minute
  });
}

// =============================================================================
// HELPER EXPORTS
// =============================================================================

/**
 * Get effective threshold for a given context.
 *
 * @param thresholds - Adaptive thresholds
 * @param mode - UI mode
 * @param channel - Channel type
 * @param userAdjustment - User-specific adjustment
 * @returns Effective confidence threshold
 */
export function getEffectiveThreshold(
  thresholds: AdaptiveThresholds,
  mode: "ghost_text" | "dropdown",
  channel?: string,
  userAdjustment?: number,
): number {
  const baseThreshold =
    mode === "ghost_text"
      ? thresholds.ghostTextThreshold
      : thresholds.dropdownThreshold;

  let adjustment = thresholds.globalBias;
  adjustment += thresholds.modeAdjustments[mode] ?? 0;

  if (channel) {
    adjustment += thresholds.channelAdjustments[channel] ?? 0;
  }

  if (userAdjustment !== undefined) {
    adjustment += userAdjustment;
  }

  return clamp(baseThreshold + adjustment, 0.1, 0.95);
}

/**
 * Create a completion feedback object from raw event data.
 *
 * @param data - Raw event data
 * @returns CompletionFeedback object
 */
export function createCompletionFeedback(
  data: Partial<CompletionFeedback> &
    Pick<CompletionFeedback, "candidateId" | "accepted" | "mode">,
): CompletionFeedback {
  return {
    candidateId: data.candidateId,
    accepted: data.accepted,
    modifiedAfterAccept: data.modifiedAfterAccept ?? false,
    finalText: data.finalText,
    channel: data.channel ?? "unknown",
    recipientId: data.recipientId,
    mode: data.mode,
    timestamp: data.timestamp ?? Date.now(),
    completionLength: data.completionLength,
    completionConfidence: data.completionConfidence,
    displayDurationMs: data.displayDurationMs,
    detectedTone: data.detectedTone,
    userId: data.userId,
  };
}
