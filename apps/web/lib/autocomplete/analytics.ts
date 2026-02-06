/**
 * Analytics Module for Autocomplete Metrics
 *
 * Provides metrics aggregation and dashboard data for the autocomplete system.
 * Tracks the full suggestion lifecycle: SHOWN -> ACCEPTED -> MODIFIED
 *
 * Key Features:
 * - Suggestion lifecycle tracking with correlation
 * - Acceptance rate computation by mode and channel
 * - Modification tracking (accept then edit within time window)
 * - Latency metrics (time from shown to accepted)
 * - Downgrade/block reason analysis
 * - Threshold adjustment recommendations
 * - Dashboard data export
 *
 * @module autocomplete/analytics
 */

import type { ValidatedCandidate } from "./validator";
import type { UIMode, UIModeType } from "./mode-selector";

// =============================================================================
// CHANNEL TYPE
// =============================================================================

/**
 * Channel types supported by the analytics module.
 * Matches the Prisma ChannelType enum.
 */
export type ChannelType =
  | "GMAIL"
  | "SLACK"
  | "DISCORD"
  | "TWITTER"
  | "OUTLOOK"
  | "TEAMS"
  | "IMESSAGE"
  | "WHATSAPP"
  | "TELEGRAM"
  | "SIGNAL"
  | "MATRIX"
  | "GOOGLEMESSAGES"
  | "GOOGLEVOICE"
  | "LINKEDIN";

// =============================================================================
// DURATION UTILITIES
// =============================================================================

/**
 * Duration representation for time windows.
 */
export interface Duration {
  /** Number of milliseconds */
  milliseconds?: number;
  /** Number of seconds */
  seconds?: number;
  /** Number of minutes */
  minutes?: number;
  /** Number of hours */
  hours?: number;
  /** Number of days */
  days?: number;
}

/**
 * Convert a Duration to milliseconds.
 *
 * @param duration - The duration to convert
 * @returns Total milliseconds
 */
export function durationToMs(duration: Duration): number {
  let ms = duration.milliseconds ?? 0;
  ms += (duration.seconds ?? 0) * 1000;
  ms += (duration.minutes ?? 0) * 60 * 1000;
  ms += (duration.hours ?? 0) * 60 * 60 * 1000;
  ms += (duration.days ?? 0) * 24 * 60 * 60 * 1000;
  return ms;
}

// =============================================================================
// LIFECYCLE EVENT TYPES
// =============================================================================

/**
 * Lifecycle state of a suggestion.
 */
export type SuggestionLifecycleState =
  | "shown"
  | "accepted"
  | "modified"
  | "rejected"
  | "expired"
  | "superseded";

/**
 * Event representing a suggestion being shown to the user.
 */
export interface SuggestionShownEvent {
  /** Type discriminator */
  type: "shown";
  /** Unique candidate identifier */
  candidateId: string;
  /** Content hash for deduplication */
  candidateHash: string;
  /** UI mode when shown */
  mode: UIModeType;
  /** Channel where shown */
  channel: ChannelType;
  /** Timestamp when shown */
  timestamp: number;
  /** Session ID for correlation */
  sessionId: string;
  /** Confidence score when shown */
  confidence: number;
  /** Character length of the suggestion */
  suggestionLength: number;
}

/**
 * Event representing a suggestion being accepted by the user.
 */
export interface SuggestionAcceptedEvent {
  /** Type discriminator */
  type: "accepted";
  /** Unique candidate identifier */
  candidateId: string;
  /** Content hash for correlation */
  candidateHash: string;
  /** Timestamp when accepted */
  timestamp: number;
  /** Time from shown to accepted (ms) */
  timeToAcceptMs: number;
  /** Whether any modification was made during acceptance */
  modifiedOnAccept: boolean;
}

/**
 * Event representing a suggestion being modified after acceptance.
 */
export interface SuggestionModifiedEvent {
  /** Type discriminator */
  type: "modified";
  /** Unique candidate identifier */
  candidateId: string;
  /** Content hash for correlation */
  candidateHash: string;
  /** Timestamp when modified */
  timestamp: number;
  /** Time from acceptance to modification (ms) */
  timeFromAcceptMs: number;
  /** Percentage of original text changed (0-100) */
  modificationPercentage: number;
  /** Type of modification */
  modificationType: "append" | "delete" | "replace" | "mixed";
}

/**
 * Event representing a suggestion being rejected by the user.
 */
export interface SuggestionRejectedEvent {
  /** Type discriminator */
  type: "rejected";
  /** Unique candidate identifier */
  candidateId: string;
  /** Content hash for correlation */
  candidateHash: string;
  /** Timestamp when rejected */
  timestamp: number;
  /** Reason for rejection */
  rejectionReason:
    | "explicit_dismiss"
    | "typed_different"
    | "escaped"
    | "timeout";
}

/**
 * Union of all lifecycle events.
 */
export type SuggestionLifecycleEvent =
  | SuggestionShownEvent
  | SuggestionAcceptedEvent
  | SuggestionModifiedEvent
  | SuggestionRejectedEvent;

// =============================================================================
// METRICS TYPES
// =============================================================================

/**
 * Acceptance rate metrics with breakdowns.
 */
export interface AcceptanceMetrics {
  /** Overall acceptance rate (0-1) */
  overallRate: number;
  /** Acceptance rate by UI mode */
  rateByMode: Record<UIModeType, number>;
  /** Acceptance rate by channel */
  rateByChannel: Record<ChannelType, number>;
  /** Rate of accepted suggestions that were modified */
  modificationRate: number;
  /** Total suggestions shown */
  totalShown: number;
  /** Total suggestions accepted */
  totalAccepted: number;
  /** Total accepted then modified */
  totalModified: number;
}

/**
 * Latency metrics for time-to-accept.
 */
export interface LatencyMetrics {
  /** Average time to accept (ms) */
  avgTimeToAcceptMs: number;
  /** Median time to accept (ms) */
  medianTimeToAcceptMs: number;
  /** 90th percentile time to accept (ms) */
  p90TimeToAcceptMs: number;
  /** 95th percentile time to accept (ms) */
  p95TimeToAcceptMs: number;
  /** Minimum time to accept (ms) */
  minTimeToAcceptMs: number;
  /** Maximum time to accept (ms) */
  maxTimeToAcceptMs: number;
  /** Distribution buckets */
  distribution: LatencyBucket[];
}

/**
 * A bucket in the latency distribution.
 */
export interface LatencyBucket {
  /** Bucket range start (ms) */
  from: number;
  /** Bucket range end (ms) */
  to: number;
  /** Count of events in this bucket */
  count: number;
  /** Percentage of total */
  percentage: number;
}

/**
 * Downgrade frequency metrics.
 */
export interface DowngradeMetrics {
  /** Total downgrade events */
  totalDowngrades: number;
  /** Downgrade rate (downgrades / total validations) */
  downgradeRate: number;
  /** Distribution by original mode */
  byOriginalMode: Record<UIModeType, number>;
  /** Distribution by target mode */
  byTargetMode: Record<UIModeType, number>;
  /** Most common downgrade paths */
  topDowngradePaths: Array<{
    from: UIModeType;
    to: UIModeType;
    count: number;
    percentage: number;
  }>;
}

/**
 * Distribution of block reasons.
 */
export interface BlockReasonDistribution {
  /** Total blocks */
  totalBlocks: number;
  /** Block rate (blocks / total validations) */
  blockRate: number;
  /** Distribution by reason code */
  byReason: Record<string, number>;
  /** Distribution by reason with percentages */
  byReasonWithPercentage: Array<{
    reason: string;
    count: number;
    percentage: number;
  }>;
  /** Trend over time (daily counts) */
  trend: Array<{
    date: string;
    count: number;
  }>;
}

/**
 * Threshold adjustment recommendation.
 */
export interface ThresholdRecommendation {
  /** Name of the threshold */
  thresholdName: string;
  /** Current value */
  currentValue: number;
  /** Recommended value */
  recommendedValue: number;
  /** Confidence in this recommendation (0-1) */
  confidence: number;
  /** Rationale for the recommendation */
  rationale: string;
  /** Expected impact if applied */
  expectedImpact: {
    acceptanceRateChange: number;
    blockRateChange: number;
    downgradeRateChange: number;
  };
}

// =============================================================================
// DOWNGRADE AND BLOCK EVENT TYPES
// =============================================================================

/**
 * Event representing a validation downgrade.
 */
export interface DowngradeEvent {
  /** Request ID for correlation */
  requestId: string;
  /** Timestamp */
  timestamp: number;
  /** Original intended mode */
  originalMode: UIModeType;
  /** Mode after downgrade */
  downgradedTo: UIModeType;
  /** Reason for downgrade */
  reason: string;
  /** Error code if applicable */
  errorCode?: string;
  /** Channel where this occurred */
  channel: ChannelType;
}

/**
 * Event representing a validation block.
 */
export interface BlockEvent {
  /** Request ID for correlation */
  requestId: string;
  /** Timestamp */
  timestamp: number;
  /** Reason for block */
  reason: string;
  /** Error code */
  errorCode: string;
  /** Channel where this occurred */
  channel: ChannelType;
}

// =============================================================================
// DASHBOARD EXPORT TYPES
// =============================================================================

/**
 * Complete dashboard data export.
 */
export interface DashboardExport {
  /** Export metadata */
  metadata: {
    generatedAt: number;
    timeWindow: Duration;
    startTime: number;
    endTime: number;
    version: string;
  };
  /** Acceptance metrics */
  acceptance: AcceptanceMetrics;
  /** Latency metrics */
  latency: LatencyMetrics;
  /** Downgrade metrics */
  downgrades: DowngradeMetrics;
  /** Block reason distribution */
  blocks: BlockReasonDistribution;
  /** Threshold recommendations */
  recommendations: ThresholdRecommendation[];
  /** Time series data for charts */
  timeSeries: {
    /** Acceptance rate over time */
    acceptanceRate: Array<{ timestamp: number; value: number }>;
    /** Suggestion count over time */
    suggestionCount: Array<{ timestamp: number; value: number }>;
    /** Average latency over time */
    avgLatency: Array<{ timestamp: number; value: number }>;
  };
}

// =============================================================================
// ANALYTICS PIPELINE INTERFACE
// =============================================================================

/**
 * Analytics pipeline for metrics aggregation and dashboards.
 */
export interface AnalyticsPipeline {
  /**
   * Track a suggestion through its lifecycle.
   * Correlates SHOWN -> ACCEPTED -> MODIFIED events.
   *
   * @param candidateId - Unique candidate identifier
   * @param candidateHash - Content hash for correlation
   */
  trackSuggestionLifecycle(candidateId: string, candidateHash: string): void;

  /**
   * Compute acceptance rate metrics for a time window.
   *
   * @param timeWindow - Duration to compute metrics over
   * @returns Acceptance metrics with breakdowns
   */
  computeAcceptanceRate(timeWindow: Duration): AcceptanceMetrics;

  /**
   * Compute time-to-accept latency metrics.
   *
   * @param timeWindow - Duration to compute metrics over
   * @returns Latency metrics with percentiles
   */
  computeTimeToAccept(timeWindow: Duration): LatencyMetrics;

  /**
   * Compute downgrade frequency metrics.
   *
   * @returns Downgrade metrics with distribution
   */
  computeDowngradeFrequency(): DowngradeMetrics;

  /**
   * Analyze block reason distribution.
   *
   * @returns Block reason distribution with trends
   */
  analyzeBlockReasons(): BlockReasonDistribution;

  /**
   * Generate threshold adjustment recommendations.
   *
   * @returns Array of recommendations based on data analysis
   */
  suggestThresholdAdjustments(): ThresholdRecommendation[];
}

// =============================================================================
// ANALYTICS CONFIGURATION
// =============================================================================

/**
 * Configuration for the analytics service.
 */
export interface AnalyticsConfig {
  /** Time window for modification tracking after acceptance (ms) */
  modificationWindowMs: number;
  /** Maximum events to store in memory */
  maxEventsInMemory: number;
  /** Time window for suggestions to be considered expired (ms) */
  suggestionExpiryMs: number;
  /** Whether to persist events to storage */
  persistEvents: boolean;
  /** Batch size for persistence */
  persistBatchSize: number;
  /** Minimum samples required for threshold recommendations */
  minSamplesForRecommendation: number;
  /** Latency bucket boundaries (ms) */
  latencyBuckets: number[];
}

/**
 * Default analytics configuration.
 */
export const DEFAULT_ANALYTICS_CONFIG: AnalyticsConfig = {
  modificationWindowMs: 5000, // 5 seconds
  maxEventsInMemory: 10000,
  suggestionExpiryMs: 60000, // 1 minute
  persistEvents: false,
  persistBatchSize: 100,
  minSamplesForRecommendation: 100,
  latencyBuckets: [100, 250, 500, 1000, 2000, 5000, 10000],
};

// =============================================================================
// SUGGESTION TRACKER
// =============================================================================

/**
 * Tracks the lifecycle state of a single suggestion.
 */
interface SuggestionTracker {
  /** Candidate ID */
  candidateId: string;
  /** Candidate hash */
  candidateHash: string;
  /** Current lifecycle state */
  state: SuggestionLifecycleState;
  /** Shown event if tracked */
  shownEvent?: SuggestionShownEvent;
  /** Accepted event if tracked */
  acceptedEvent?: SuggestionAcceptedEvent;
  /** Modified event if tracked */
  modifiedEvent?: SuggestionModifiedEvent;
  /** Rejected event if tracked */
  rejectedEvent?: SuggestionRejectedEvent;
  /** Creation timestamp */
  createdAt: number;
}

// =============================================================================
// AUTOCOMPLETE ANALYTICS SERVICE
// =============================================================================

/**
 * Autocomplete analytics service for metrics aggregation and dashboards.
 *
 * Provides comprehensive tracking of the suggestion lifecycle and computes
 * various metrics for monitoring and optimization.
 */
export class AutocompleteAnalytics implements AnalyticsPipeline {
  private config: AnalyticsConfig;
  private lifecycleEvents: SuggestionLifecycleEvent[] = [];
  private downgradeEvents: DowngradeEvent[] = [];
  private blockEvents: BlockEvent[] = [];
  private suggestionTrackers: Map<string, SuggestionTracker> = new Map();
  private totalValidations = 0;

  constructor(config: Partial<AnalyticsConfig> = {}) {
    this.config = { ...DEFAULT_ANALYTICS_CONFIG, ...config };
  }

  // -------------------------------------------------------------------------
  // Lifecycle Tracking
  // -------------------------------------------------------------------------

  /**
   * Track a suggestion through its lifecycle.
   * Creates a tracker for correlating SHOWN -> ACCEPTED -> MODIFIED events.
   *
   * @param candidateId - Unique candidate identifier
   * @param candidateHash - Content hash for correlation
   */
  trackSuggestionLifecycle(candidateId: string, candidateHash: string): void {
    const tracker: SuggestionTracker = {
      candidateId,
      candidateHash,
      state: "shown",
      createdAt: Date.now(),
    };
    this.suggestionTrackers.set(candidateId, tracker);

    // Clean up expired trackers
    this.cleanupExpiredTrackers();
  }

  /**
   * Record a suggestion shown event.
   *
   * @param event - The shown event to record
   */
  recordShown(event: SuggestionShownEvent): void {
    this.lifecycleEvents.push(event);
    this.enforceEventLimit();

    const tracker = this.suggestionTrackers.get(event.candidateId);
    if (tracker) {
      tracker.shownEvent = event;
      tracker.state = "shown";
    } else {
      // Create tracker if not exists
      this.suggestionTrackers.set(event.candidateId, {
        candidateId: event.candidateId,
        candidateHash: event.candidateHash,
        state: "shown",
        shownEvent: event,
        createdAt: event.timestamp,
      });
    }
  }

  /**
   * Record a suggestion accepted event.
   *
   * @param event - The accepted event to record
   */
  recordAccepted(event: SuggestionAcceptedEvent): void {
    this.lifecycleEvents.push(event);
    this.enforceEventLimit();

    const tracker = this.suggestionTrackers.get(event.candidateId);
    if (tracker) {
      tracker.acceptedEvent = event;
      tracker.state = "accepted";

      // Calculate time to accept if we have the shown event
      if (tracker.shownEvent && event.timeToAcceptMs === 0) {
        const timeToAccept = event.timestamp - tracker.shownEvent.timestamp;
        event.timeToAcceptMs = timeToAccept;
      }
    }
  }

  /**
   * Record a suggestion modified event.
   *
   * @param event - The modified event to record
   */
  recordModified(event: SuggestionModifiedEvent): void {
    const tracker = this.suggestionTrackers.get(event.candidateId);

    // Only track modification if within the window after acceptance
    if (tracker?.acceptedEvent) {
      const timeSinceAccept = event.timestamp - tracker.acceptedEvent.timestamp;
      if (timeSinceAccept <= this.config.modificationWindowMs) {
        this.lifecycleEvents.push(event);
        this.enforceEventLimit();
        tracker.modifiedEvent = event;
        tracker.state = "modified";
        event.timeFromAcceptMs = timeSinceAccept;
      }
    }
  }

  /**
   * Record a suggestion rejected event.
   *
   * @param event - The rejected event to record
   */
  recordRejected(event: SuggestionRejectedEvent): void {
    this.lifecycleEvents.push(event);
    this.enforceEventLimit();

    const tracker = this.suggestionTrackers.get(event.candidateId);
    if (tracker) {
      tracker.rejectedEvent = event;
      tracker.state = "rejected";
    }
  }

  /**
   * Record a downgrade event.
   *
   * @param event - The downgrade event to record
   */
  recordDowngrade(event: DowngradeEvent): void {
    this.downgradeEvents.push(event);
    this.totalValidations++;

    // Enforce limit on downgrade events
    if (this.downgradeEvents.length > this.config.maxEventsInMemory) {
      this.downgradeEvents = this.downgradeEvents.slice(
        -this.config.maxEventsInMemory,
      );
    }
  }

  /**
   * Record a block event.
   *
   * @param event - The block event to record
   */
  recordBlock(event: BlockEvent): void {
    this.blockEvents.push(event);
    this.totalValidations++;

    // Enforce limit on block events
    if (this.blockEvents.length > this.config.maxEventsInMemory) {
      this.blockEvents = this.blockEvents.slice(-this.config.maxEventsInMemory);
    }
  }

  /**
   * Record a successful validation (no downgrade or block).
   */
  recordSuccessfulValidation(): void {
    this.totalValidations++;
  }

  // -------------------------------------------------------------------------
  // Metrics Computation
  // -------------------------------------------------------------------------

  /**
   * Compute acceptance rate metrics for a time window.
   *
   * @param timeWindow - Duration to compute metrics over
   * @returns Acceptance metrics with breakdowns
   */
  computeAcceptanceRate(timeWindow: Duration): AcceptanceMetrics {
    const windowMs = durationToMs(timeWindow);
    const cutoff = Date.now() - windowMs;

    // Filter events in time window
    const shownEvents = this.lifecycleEvents.filter(
      (e): e is SuggestionShownEvent =>
        e.type === "shown" && e.timestamp >= cutoff,
    );
    const acceptedEvents = this.lifecycleEvents.filter(
      (e): e is SuggestionAcceptedEvent =>
        e.type === "accepted" && e.timestamp >= cutoff,
    );
    const modifiedEvents = this.lifecycleEvents.filter(
      (e): e is SuggestionModifiedEvent =>
        e.type === "modified" && e.timestamp >= cutoff,
    );

    const totalShown = shownEvents.length;
    const totalAccepted = acceptedEvents.length;
    const totalModified = modifiedEvents.length;

    // Overall rate
    const overallRate = totalShown > 0 ? totalAccepted / totalShown : 0;

    // Rate by mode
    const rateByMode = this.computeRateByMode(shownEvents, acceptedEvents);

    // Rate by channel
    const rateByChannel = this.computeRateByChannel(
      shownEvents,
      acceptedEvents,
    );

    // Modification rate (of accepted)
    const modificationRate =
      totalAccepted > 0 ? totalModified / totalAccepted : 0;

    return {
      overallRate,
      rateByMode,
      rateByChannel,
      modificationRate,
      totalShown,
      totalAccepted,
      totalModified,
    };
  }

  /**
   * Compute time-to-accept latency metrics.
   *
   * @param timeWindow - Duration to compute metrics over
   * @returns Latency metrics with percentiles
   */
  computeTimeToAccept(timeWindow: Duration): LatencyMetrics {
    const windowMs = durationToMs(timeWindow);
    const cutoff = Date.now() - windowMs;

    // Get accepted events with valid time-to-accept values
    const acceptedEvents = this.lifecycleEvents.filter(
      (e): e is SuggestionAcceptedEvent =>
        e.type === "accepted" && e.timestamp >= cutoff && e.timeToAcceptMs > 0,
    );

    if (acceptedEvents.length === 0) {
      return this.emptyLatencyMetrics();
    }

    const latencies = acceptedEvents
      .map((e) => e.timeToAcceptMs)
      .sort((a, b) => a - b);

    const sum = latencies.reduce((acc, l) => acc + l, 0);
    const avg = sum / latencies.length;
    const median = this.percentile(latencies, 50);
    const p90 = this.percentile(latencies, 90);
    const p95 = this.percentile(latencies, 95);
    const min = latencies[0];
    const max = latencies[latencies.length - 1];

    // Compute distribution buckets
    const distribution = this.computeLatencyDistribution(latencies);

    return {
      avgTimeToAcceptMs: avg,
      medianTimeToAcceptMs: median,
      p90TimeToAcceptMs: p90,
      p95TimeToAcceptMs: p95,
      minTimeToAcceptMs: min,
      maxTimeToAcceptMs: max,
      distribution,
    };
  }

  /**
   * Compute downgrade frequency metrics.
   *
   * @returns Downgrade metrics with distribution
   */
  computeDowngradeFrequency(): DowngradeMetrics {
    const totalDowngrades = this.downgradeEvents.length;
    const downgradeRate =
      this.totalValidations > 0 ? totalDowngrades / this.totalValidations : 0;

    // By original mode
    const byOriginalMode = this.initModeRecord();
    for (const event of this.downgradeEvents) {
      byOriginalMode[event.originalMode]++;
    }

    // By target mode
    const byTargetMode = this.initModeRecord();
    for (const event of this.downgradeEvents) {
      byTargetMode[event.downgradedTo]++;
    }

    // Compute downgrade paths
    const pathCounts = new Map<string, number>();
    for (const event of this.downgradeEvents) {
      const path = `${event.originalMode}->${event.downgradedTo}`;
      pathCounts.set(path, (pathCounts.get(path) ?? 0) + 1);
    }

    const topDowngradePaths = Array.from(pathCounts.entries())
      .map(([path, count]) => {
        const [from, to] = path.split("->") as [UIModeType, UIModeType];
        return {
          from,
          to,
          count,
          percentage: totalDowngrades > 0 ? (count / totalDowngrades) * 100 : 0,
        };
      })
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    return {
      totalDowngrades,
      downgradeRate,
      byOriginalMode,
      byTargetMode,
      topDowngradePaths,
    };
  }

  /**
   * Analyze block reason distribution.
   *
   * @returns Block reason distribution with trends
   */
  analyzeBlockReasons(): BlockReasonDistribution {
    const totalBlocks = this.blockEvents.length;
    const blockRate =
      this.totalValidations > 0 ? totalBlocks / this.totalValidations : 0;

    // Count by reason
    const byReason: Record<string, number> = {};
    for (const event of this.blockEvents) {
      byReason[event.errorCode] = (byReason[event.errorCode] ?? 0) + 1;
    }

    // Convert to sorted array with percentages
    const byReasonWithPercentage = Object.entries(byReason)
      .map(([reason, count]) => ({
        reason,
        count,
        percentage: totalBlocks > 0 ? (count / totalBlocks) * 100 : 0,
      }))
      .sort((a, b) => b.count - a.count);

    // Compute daily trend
    const trend = this.computeBlockTrend();

    return {
      totalBlocks,
      blockRate,
      byReason,
      byReasonWithPercentage,
      trend,
    };
  }

  /**
   * Generate threshold adjustment recommendations.
   *
   * @returns Array of recommendations based on data analysis
   */
  suggestThresholdAdjustments(): ThresholdRecommendation[] {
    const recommendations: ThresholdRecommendation[] = [];

    // Need minimum samples for reliable recommendations
    const shownCount = this.lifecycleEvents.filter(
      (e) => e.type === "shown",
    ).length;
    if (shownCount < this.config.minSamplesForRecommendation) {
      return recommendations;
    }

    // Analyze ghost text confidence threshold
    const ghostTextRecommendation = this.analyzeGhostTextThreshold();
    if (ghostTextRecommendation) {
      recommendations.push(ghostTextRecommendation);
    }

    // Analyze dropdown confidence threshold
    const dropdownRecommendation = this.analyzeDropdownThreshold();
    if (dropdownRecommendation) {
      recommendations.push(dropdownRecommendation);
    }

    // Analyze token limit threshold
    const tokenLimitRecommendation = this.analyzeTokenLimitThreshold();
    if (tokenLimitRecommendation) {
      recommendations.push(tokenLimitRecommendation);
    }

    return recommendations;
  }

  // -------------------------------------------------------------------------
  // Dashboard Export
  // -------------------------------------------------------------------------

  /**
   * Export complete dashboard data for a time window.
   *
   * @param timeWindow - Duration to export data for
   * @returns Complete dashboard data
   */
  exportDashboard(timeWindow: Duration): DashboardExport {
    const windowMs = durationToMs(timeWindow);
    const endTime = Date.now();
    const startTime = endTime - windowMs;

    return {
      metadata: {
        generatedAt: endTime,
        timeWindow,
        startTime,
        endTime,
        version: "1.0.0",
      },
      acceptance: this.computeAcceptanceRate(timeWindow),
      latency: this.computeTimeToAccept(timeWindow),
      downgrades: this.computeDowngradeFrequency(),
      blocks: this.analyzeBlockReasons(),
      recommendations: this.suggestThresholdAdjustments(),
      timeSeries: this.computeTimeSeries(timeWindow),
    };
  }

  /**
   * Export dashboard data as JSON string.
   *
   * @param timeWindow - Duration to export data for
   * @returns JSON string of dashboard data
   */
  exportDashboardJson(timeWindow: Duration): string {
    return JSON.stringify(this.exportDashboard(timeWindow), null, 2);
  }

  // -------------------------------------------------------------------------
  // High-Level Recording Helpers
  // -------------------------------------------------------------------------

  /**
   * Record a suggestion being shown from a validated candidate and UI mode.
   *
   * @param candidate - The validated candidate
   * @param mode - The UI mode
   * @param channel - The channel type
   * @param sessionId - Session ID for correlation
   */
  recordSuggestionShown(
    candidate: ValidatedCandidate,
    mode: UIMode,
    channel: ChannelType,
    sessionId: string,
  ): void {
    const event: SuggestionShownEvent = {
      type: "shown",
      candidateId: candidate.candidateId,
      candidateHash: candidate.candidateHash,
      mode: mode.mode,
      channel,
      timestamp: Date.now(),
      sessionId,
      confidence: candidate._validated.confidence,
      suggestionLength: candidate.original.text.length,
    };

    this.trackSuggestionLifecycle(
      candidate.candidateId,
      candidate.candidateHash,
    );
    this.recordShown(event);
  }

  /**
   * Record a suggestion being accepted.
   *
   * @param candidateId - The candidate ID
   * @param candidateHash - The candidate hash
   * @param modifiedOnAccept - Whether the user modified during accept
   */
  recordSuggestionAccepted(
    candidateId: string,
    candidateHash: string,
    modifiedOnAccept = false,
  ): void {
    const tracker = this.suggestionTrackers.get(candidateId);
    const timeToAccept = tracker?.shownEvent
      ? Date.now() - tracker.shownEvent.timestamp
      : 0;

    const event: SuggestionAcceptedEvent = {
      type: "accepted",
      candidateId,
      candidateHash,
      timestamp: Date.now(),
      timeToAcceptMs: timeToAccept,
      modifiedOnAccept,
    };

    this.recordAccepted(event);
  }

  /**
   * Record a modification to an accepted suggestion.
   *
   * @param candidateId - The candidate ID
   * @param candidateHash - The candidate hash
   * @param modificationPercentage - Percentage of text changed
   * @param modificationType - Type of modification
   */
  recordSuggestionModified(
    candidateId: string,
    candidateHash: string,
    modificationPercentage: number,
    modificationType: SuggestionModifiedEvent["modificationType"],
  ): void {
    const tracker = this.suggestionTrackers.get(candidateId);
    const timeFromAccept = tracker?.acceptedEvent
      ? Date.now() - tracker.acceptedEvent.timestamp
      : 0;

    const event: SuggestionModifiedEvent = {
      type: "modified",
      candidateId,
      candidateHash,
      timestamp: Date.now(),
      timeFromAcceptMs: timeFromAccept,
      modificationPercentage,
      modificationType,
    };

    this.recordModified(event);
  }

  /**
   * Record a suggestion being rejected.
   *
   * @param candidateId - The candidate ID
   * @param candidateHash - The candidate hash
   * @param reason - Reason for rejection
   */
  recordSuggestionRejected(
    candidateId: string,
    candidateHash: string,
    reason: SuggestionRejectedEvent["rejectionReason"],
  ): void {
    const event: SuggestionRejectedEvent = {
      type: "rejected",
      candidateId,
      candidateHash,
      timestamp: Date.now(),
      rejectionReason: reason,
    };

    this.recordRejected(event);
  }

  // -------------------------------------------------------------------------
  // Configuration
  // -------------------------------------------------------------------------

  /**
   * Update analytics configuration.
   *
   * @param config - Partial configuration to merge
   */
  updateConfig(config: Partial<AnalyticsConfig>): void {
    this.config = { ...this.config, ...config };
  }

  /**
   * Get current configuration.
   *
   * @returns Current configuration
   */
  getConfig(): AnalyticsConfig {
    return { ...this.config };
  }

  /**
   * Reset all analytics data.
   */
  reset(): void {
    this.lifecycleEvents = [];
    this.downgradeEvents = [];
    this.blockEvents = [];
    this.suggestionTrackers.clear();
    this.totalValidations = 0;
  }

  /**
   * Get current event counts for monitoring.
   *
   * @returns Event counts
   */
  getEventCounts(): {
    lifecycleEvents: number;
    downgradeEvents: number;
    blockEvents: number;
    activeTrackers: number;
    totalValidations: number;
  } {
    return {
      lifecycleEvents: this.lifecycleEvents.length,
      downgradeEvents: this.downgradeEvents.length,
      blockEvents: this.blockEvents.length,
      activeTrackers: this.suggestionTrackers.size,
      totalValidations: this.totalValidations,
    };
  }

  // -------------------------------------------------------------------------
  // Private Helpers
  // -------------------------------------------------------------------------

  /**
   * Enforce maximum event limit in memory.
   */
  private enforceEventLimit(): void {
    if (this.lifecycleEvents.length > this.config.maxEventsInMemory) {
      this.lifecycleEvents = this.lifecycleEvents.slice(
        -this.config.maxEventsInMemory,
      );
    }
  }

  /**
   * Clean up expired suggestion trackers.
   */
  private cleanupExpiredTrackers(): void {
    const now = Date.now();
    const expiry = this.config.suggestionExpiryMs;

    for (const [id, tracker] of this.suggestionTrackers) {
      if (now - tracker.createdAt > expiry) {
        // Mark as expired if still in shown state
        if (tracker.state === "shown") {
          tracker.state = "expired";
        }
        this.suggestionTrackers.delete(id);
      }
    }
  }

  /**
   * Compute acceptance rate by UI mode.
   */
  private computeRateByMode(
    shown: SuggestionShownEvent[],
    accepted: SuggestionAcceptedEvent[],
  ): Record<UIModeType, number> {
    const rates: Record<UIModeType, number> = {
      ghost_text: 0,
      dropdown: 0,
      nudge: 0,
      none: 0,
    };

    // Count shown by mode
    const shownByMode: Record<UIModeType, number> = {
      ghost_text: 0,
      dropdown: 0,
      nudge: 0,
      none: 0,
    };

    for (const event of shown) {
      shownByMode[event.mode]++;
    }

    // Map accepted back to shown events to get mode
    const acceptedIds = new Set(accepted.map((e) => e.candidateId));
    const acceptedByMode: Record<UIModeType, number> = {
      ghost_text: 0,
      dropdown: 0,
      nudge: 0,
      none: 0,
    };

    for (const event of shown) {
      if (acceptedIds.has(event.candidateId)) {
        acceptedByMode[event.mode]++;
      }
    }

    // Compute rates
    for (const mode of Object.keys(rates) as UIModeType[]) {
      rates[mode] =
        shownByMode[mode] > 0 ? acceptedByMode[mode] / shownByMode[mode] : 0;
    }

    return rates;
  }

  /**
   * Compute acceptance rate by channel.
   */
  private computeRateByChannel(
    shown: SuggestionShownEvent[],
    accepted: SuggestionAcceptedEvent[],
  ): Record<ChannelType, number> {
    const rates: Partial<Record<ChannelType, number>> = {};

    // Count shown by channel
    const shownByChannel = new Map<ChannelType, number>();
    for (const event of shown) {
      shownByChannel.set(
        event.channel,
        (shownByChannel.get(event.channel) ?? 0) + 1,
      );
    }

    // Map accepted back to shown events to get channel
    const acceptedIds = new Set(accepted.map((e) => e.candidateId));
    const acceptedByChannel = new Map<ChannelType, number>();
    for (const event of shown) {
      if (acceptedIds.has(event.candidateId)) {
        acceptedByChannel.set(
          event.channel,
          (acceptedByChannel.get(event.channel) ?? 0) + 1,
        );
      }
    }

    // Compute rates for each channel seen
    for (const [channel, count] of shownByChannel) {
      const acceptedCount = acceptedByChannel.get(channel) ?? 0;
      rates[channel] = count > 0 ? acceptedCount / count : 0;
    }

    return rates as Record<ChannelType, number>;
  }

  /**
   * Calculate percentile from sorted array.
   */
  private percentile(sortedValues: number[], p: number): number {
    if (sortedValues.length === 0) return 0;
    const index = Math.ceil((p / 100) * sortedValues.length) - 1;
    return sortedValues[Math.max(0, Math.min(index, sortedValues.length - 1))];
  }

  /**
   * Compute latency distribution buckets.
   */
  private computeLatencyDistribution(latencies: number[]): LatencyBucket[] {
    const buckets = this.config.latencyBuckets;
    const distribution: LatencyBucket[] = [];

    let prevBoundary = 0;
    for (const boundary of buckets) {
      const count = latencies.filter(
        (l) => l > prevBoundary && l <= boundary,
      ).length;
      distribution.push({
        from: prevBoundary,
        to: boundary,
        count,
        percentage: latencies.length > 0 ? (count / latencies.length) * 100 : 0,
      });
      prevBoundary = boundary;
    }

    // Add overflow bucket
    const overflowCount = latencies.filter((l) => l > prevBoundary).length;
    distribution.push({
      from: prevBoundary,
      to: Infinity,
      count: overflowCount,
      percentage:
        latencies.length > 0 ? (overflowCount / latencies.length) * 100 : 0,
    });

    return distribution;
  }

  /**
   * Initialize a mode record with zeros.
   */
  private initModeRecord(): Record<UIModeType, number> {
    return {
      ghost_text: 0,
      dropdown: 0,
      nudge: 0,
      none: 0,
    };
  }

  /**
   * Compute daily block trend.
   */
  private computeBlockTrend(): Array<{ date: string; count: number }> {
    const dailyCounts = new Map<string, number>();

    for (const event of this.blockEvents) {
      const date = new Date(event.timestamp).toISOString().split("T")[0];
      dailyCounts.set(date, (dailyCounts.get(date) ?? 0) + 1);
    }

    return Array.from(dailyCounts.entries())
      .map(([date, count]) => ({ date, count }))
      .sort((a, b) => a.date.localeCompare(b.date));
  }

  /**
   * Return empty latency metrics.
   */
  private emptyLatencyMetrics(): LatencyMetrics {
    return {
      avgTimeToAcceptMs: 0,
      medianTimeToAcceptMs: 0,
      p90TimeToAcceptMs: 0,
      p95TimeToAcceptMs: 0,
      minTimeToAcceptMs: 0,
      maxTimeToAcceptMs: 0,
      distribution: [],
    };
  }

  /**
   * Analyze ghost text confidence threshold and generate recommendation.
   */
  private analyzeGhostTextThreshold(): ThresholdRecommendation | null {
    const ghostTextShown = this.lifecycleEvents.filter(
      (e): e is SuggestionShownEvent =>
        e.type === "shown" && e.mode === "ghost_text",
    );

    if (ghostTextShown.length < this.config.minSamplesForRecommendation) {
      return null;
    }

    const acceptedIds = new Set(
      this.lifecycleEvents
        .filter((e): e is SuggestionAcceptedEvent => e.type === "accepted")
        .map((e) => e.candidateId),
    );

    // Group by confidence buckets and compute acceptance rate
    const buckets: Array<{
      threshold: number;
      shown: number;
      accepted: number;
    }> = [];
    for (let threshold = 0.5; threshold <= 0.95; threshold += 0.05) {
      const inBucket = ghostTextShown.filter(
        (e) => e.confidence >= threshold && e.confidence < threshold + 0.05,
      );
      const acceptedInBucket = inBucket.filter((e) =>
        acceptedIds.has(e.candidateId),
      );
      buckets.push({
        threshold,
        shown: inBucket.length,
        accepted: acceptedInBucket.length,
      });
    }

    // Find optimal threshold (maximize acceptance rate while maintaining volume)
    const currentThreshold = 0.75; // Default ghost text threshold
    let optimalThreshold = currentThreshold;
    let maxScore = 0;

    for (const bucket of buckets) {
      if (bucket.shown < 10) continue; // Need minimum samples

      const rate = bucket.accepted / bucket.shown;
      // Score balances acceptance rate and volume
      const score = rate * Math.log(bucket.shown + 1);
      if (score > maxScore) {
        maxScore = score;
        optimalThreshold = bucket.threshold;
      }
    }

    // Only recommend if change is significant
    if (Math.abs(optimalThreshold - currentThreshold) < 0.05) {
      return null;
    }

    return {
      thresholdName: "ghostTextConfidenceThreshold",
      currentValue: currentThreshold,
      recommendedValue: optimalThreshold,
      confidence: Math.min(0.9, ghostTextShown.length / 1000),
      rationale:
        optimalThreshold > currentThreshold
          ? "Higher threshold would improve acceptance rate with acceptable volume loss"
          : "Lower threshold would increase volume while maintaining acceptable acceptance rate",
      expectedImpact: {
        acceptanceRateChange: (optimalThreshold - currentThreshold) * 0.2,
        blockRateChange: 0,
        downgradeRateChange: currentThreshold > optimalThreshold ? 0.05 : -0.05,
      },
    };
  }

  /**
   * Analyze dropdown confidence threshold and generate recommendation.
   */
  private analyzeDropdownThreshold(): ThresholdRecommendation | null {
    const dropdownShown = this.lifecycleEvents.filter(
      (e): e is SuggestionShownEvent =>
        e.type === "shown" && e.mode === "dropdown",
    );

    if (dropdownShown.length < this.config.minSamplesForRecommendation) {
      return null;
    }

    const acceptedIds = new Set(
      this.lifecycleEvents
        .filter((e): e is SuggestionAcceptedEvent => e.type === "accepted")
        .map((e) => e.candidateId),
    );

    const currentRate =
      dropdownShown.filter((e) => acceptedIds.has(e.candidateId)).length /
      dropdownShown.length;

    // If acceptance rate is very low, recommend raising threshold
    const currentThreshold = 0.5; // Default dropdown threshold
    if (currentRate < 0.1) {
      return {
        thresholdName: "dropdownConfidenceThreshold",
        currentValue: currentThreshold,
        recommendedValue: 0.6,
        confidence: 0.7,
        rationale:
          "Very low acceptance rate suggests showing too many low-quality suggestions",
        expectedImpact: {
          acceptanceRateChange: 0.1,
          blockRateChange: 0,
          downgradeRateChange: 0.1,
        },
      };
    }

    return null;
  }

  /**
   * Analyze token limit threshold and generate recommendation.
   */
  private analyzeTokenLimitThreshold(): ThresholdRecommendation | null {
    const ghostTextShown = this.lifecycleEvents.filter(
      (e): e is SuggestionShownEvent =>
        e.type === "shown" && e.mode === "ghost_text",
    );

    if (ghostTextShown.length < this.config.minSamplesForRecommendation) {
      return null;
    }

    const acceptedIds = new Set(
      this.lifecycleEvents
        .filter((e): e is SuggestionAcceptedEvent => e.type === "accepted")
        .map((e) => e.candidateId),
    );

    // Analyze acceptance rate by suggestion length
    const shortSuggestions = ghostTextShown.filter(
      (e) => e.suggestionLength < 50,
    );
    const mediumSuggestions = ghostTextShown.filter(
      (e) => e.suggestionLength >= 50 && e.suggestionLength < 150,
    );
    const longSuggestions = ghostTextShown.filter(
      (e) => e.suggestionLength >= 150,
    );

    const shortRate =
      shortSuggestions.length > 0
        ? shortSuggestions.filter((e) => acceptedIds.has(e.candidateId))
            .length / shortSuggestions.length
        : 0;
    const mediumRate =
      mediumSuggestions.length > 0
        ? mediumSuggestions.filter((e) => acceptedIds.has(e.candidateId))
            .length / mediumSuggestions.length
        : 0;
    const longRate =
      longSuggestions.length > 0
        ? longSuggestions.filter((e) => acceptedIds.has(e.candidateId)).length /
          longSuggestions.length
        : 0;

    // If long suggestions have significantly lower acceptance, recommend lower limit
    if (longRate < shortRate * 0.5 && longSuggestions.length >= 20) {
      return {
        thresholdName: "ghostTextMaxTokens",
        currentValue: 50,
        recommendedValue: 35,
        confidence: 0.6,
        rationale:
          "Longer suggestions have significantly lower acceptance rates",
        expectedImpact: {
          acceptanceRateChange: 0.05,
          blockRateChange: 0,
          downgradeRateChange: 0.1,
        },
      };
    }

    // If medium suggestions perform well, could increase limit
    if (mediumRate > shortRate * 0.9 && mediumSuggestions.length >= 50) {
      return {
        thresholdName: "ghostTextMaxTokens",
        currentValue: 50,
        recommendedValue: 75,
        confidence: 0.5,
        rationale:
          "Medium-length suggestions perform nearly as well as short ones",
        expectedImpact: {
          acceptanceRateChange: -0.02,
          blockRateChange: 0,
          downgradeRateChange: -0.05,
        },
      };
    }

    return null;
  }

  /**
   * Compute time series data for dashboard charts.
   */
  private computeTimeSeries(
    timeWindow: Duration,
  ): DashboardExport["timeSeries"] {
    const windowMs = durationToMs(timeWindow);
    const endTime = Date.now();
    const startTime = endTime - windowMs;

    // Determine bucket size based on window
    const bucketCount = 20;
    const bucketSize = windowMs / bucketCount;

    const acceptanceRate: Array<{ timestamp: number; value: number }> = [];
    const suggestionCount: Array<{ timestamp: number; value: number }> = [];
    const avgLatency: Array<{ timestamp: number; value: number }> = [];

    for (let i = 0; i < bucketCount; i++) {
      const bucketStart = startTime + i * bucketSize;
      const bucketEnd = bucketStart + bucketSize;
      const bucketMid = bucketStart + bucketSize / 2;

      // Filter events in this bucket
      const shownInBucket = this.lifecycleEvents.filter(
        (e): e is SuggestionShownEvent =>
          e.type === "shown" &&
          e.timestamp >= bucketStart &&
          e.timestamp < bucketEnd,
      );

      const acceptedInBucket = this.lifecycleEvents.filter(
        (e): e is SuggestionAcceptedEvent =>
          e.type === "accepted" &&
          e.timestamp >= bucketStart &&
          e.timestamp < bucketEnd,
      );

      // Acceptance rate
      const rate =
        shownInBucket.length > 0
          ? acceptedInBucket.length / shownInBucket.length
          : 0;
      acceptanceRate.push({ timestamp: bucketMid, value: rate });

      // Suggestion count
      suggestionCount.push({
        timestamp: bucketMid,
        value: shownInBucket.length,
      });

      // Average latency
      const latenciesInBucket = acceptedInBucket
        .filter((e) => e.timeToAcceptMs > 0)
        .map((e) => e.timeToAcceptMs);
      const avgLat =
        latenciesInBucket.length > 0
          ? latenciesInBucket.reduce((a, b) => a + b, 0) /
            latenciesInBucket.length
          : 0;
      avgLatency.push({ timestamp: bucketMid, value: avgLat });
    }

    return {
      acceptanceRate,
      suggestionCount,
      avgLatency,
    };
  }
}

// =============================================================================
// SINGLETON AND FACTORY
// =============================================================================

/**
 * Default singleton instance of the analytics service.
 */
export const autocompleteAnalytics = new AutocompleteAnalytics();

/**
 * Create a new analytics service with custom configuration.
 *
 * @param config - Partial configuration to override defaults
 * @returns A new AutocompleteAnalytics instance
 */
export function createAutocompleteAnalytics(
  config?: Partial<AnalyticsConfig>,
): AutocompleteAnalytics {
  return new AutocompleteAnalytics(config);
}

// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

/**
 * Compute modification percentage between original and modified text.
 *
 * @param original - Original text
 * @param modified - Modified text
 * @returns Modification percentage (0-100)
 */
export function computeModificationPercentage(
  original: string,
  modified: string,
): number {
  if (original.length === 0) return modified.length > 0 ? 100 : 0;

  // Simple character-level diff
  const maxLen = Math.max(original.length, modified.length);
  let matches = 0;

  const minLen = Math.min(original.length, modified.length);
  for (let i = 0; i < minLen; i++) {
    if (original[i] === modified[i]) {
      matches++;
    }
  }

  const similarity = (matches / maxLen) * 100;
  return 100 - similarity;
}

/**
 * Determine modification type based on original and modified text.
 *
 * @param original - Original text
 * @param modified - Modified text
 * @returns Modification type
 */
export function determineModificationType(
  original: string,
  modified: string,
): SuggestionModifiedEvent["modificationType"] {
  if (modified.length > original.length && modified.startsWith(original)) {
    return "append";
  }

  if (modified.length < original.length && original.startsWith(modified)) {
    return "delete";
  }

  if (modified.length === original.length) {
    return "replace";
  }

  return "mixed";
}

/**
 * Create a duration from hours.
 *
 * @param hours - Number of hours
 * @returns Duration object
 */
export function hours(h: number): Duration {
  return { hours: h };
}

/**
 * Create a duration from days.
 *
 * @param days - Number of days
 * @returns Duration object
 */
export function days(d: number): Duration {
  return { days: d };
}

/**
 * Create a duration from minutes.
 *
 * @param minutes - Number of minutes
 * @returns Duration object
 */
export function minutes(m: number): Duration {
  return { minutes: m };
}
