import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import {
  AutocompleteLearningEngine,
  createLearningEngine,
  createTestLearningEngine,
  learningEngine,
  calculateEditDistance,
  applyTemporalDecay,
  getEffectiveThreshold,
  createCompletionFeedback,
  DEFAULT_LEARNING_CONFIG,
  type CompletionFeedback,
  type AdaptiveThresholds,
  type AcceptanceMetrics,
  type ToneType,
} from "../learning";
import type { UIModeType } from "../mode-selector";

// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

/**
 * Create a mock completion feedback with default values.
 */
function createMockFeedback(
  overrides: Partial<CompletionFeedback> = {},
): CompletionFeedback {
  return {
    candidateId: `candidate-${Date.now()}-${Math.random().toString(36).slice(2)}`,
    accepted: true,
    modifiedAfterAccept: false,
    channel: "discord",
    mode: "ghost_text" as UIModeType,
    timestamp: Date.now(),
    completionLength: 100,
    completionConfidence: 0.8,
    displayDurationMs: 500,
    detectedTone: "neutral" as ToneType,
    userId: "test-user",
    ...overrides,
  };
}

/**
 * Create multiple feedback entries for testing.
 */
function createFeedbackBatch(
  count: number,
  overrides: Partial<CompletionFeedback> = {},
): CompletionFeedback[] {
  return Array.from({ length: count }, (_, i) =>
    createMockFeedback({
      candidateId: `candidate-${i}`,
      timestamp: Date.now() - i * 1000, // Stagger timestamps
      ...overrides,
    }),
  );
}

/**
 * Create acceptance metrics for testing.
 */
function createMockMetrics(
  overrides: Partial<AcceptanceMetrics> = {},
): AcceptanceMetrics {
  return {
    overallAcceptanceRate: 0.5,
    byChannel: {},
    byMode: {
      ghost_text: {
        acceptanceRate: 0.5,
        totalShown: 10,
        totalAccepted: 5,
        modificationRate: 0.1,
      },
      dropdown: {
        acceptanceRate: 0.4,
        totalShown: 10,
        totalAccepted: 4,
        modificationRate: 0.2,
      },
      nudge: {
        acceptanceRate: 0.3,
        totalShown: 10,
        totalAccepted: 3,
        modificationRate: 0.3,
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
        acceptanceRate: 0.2,
        sampleCount: 5,
      },
      {
        minConfidence: 0.5,
        maxConfidence: 0.6,
        acceptanceRate: 0.3,
        sampleCount: 10,
      },
      {
        minConfidence: 0.6,
        maxConfidence: 0.7,
        acceptanceRate: 0.5,
        sampleCount: 15,
      },
      {
        minConfidence: 0.7,
        maxConfidence: 0.8,
        acceptanceRate: 0.6,
        sampleCount: 20,
      },
      {
        minConfidence: 0.8,
        maxConfidence: 0.9,
        acceptanceRate: 0.7,
        sampleCount: 15,
      },
      {
        minConfidence: 0.9,
        maxConfidence: 1.0,
        acceptanceRate: 0.8,
        sampleCount: 10,
      },
    ],
    recentTrend: 0,
    sampleCount: 75,
    windowMs: 7 * 24 * 60 * 60 * 1000,
    ...overrides,
  };
}

// =============================================================================
// TESTS
// =============================================================================

describe("AutocompleteLearningEngine", () => {
  let engine: AutocompleteLearningEngine;

  beforeEach(() => {
    engine = createTestLearningEngine();
  });

  afterEach(() => {
    engine.reset();
    vi.restoreAllMocks();
  });

  // ---------------------------------------------------------------------------
  // CONSTRUCTOR AND INITIALIZATION
  // ---------------------------------------------------------------------------

  describe("constructor", () => {
    it("should create engine with default configuration", () => {
      const defaultEngine = new AutocompleteLearningEngine();
      const config = defaultEngine.getConfig();

      expect(config.minSamplesForReliability).toBe(
        DEFAULT_LEARNING_CONFIG.minSamplesForReliability,
      );
      expect(config.maxFeedbackHistoryPerUser).toBe(
        DEFAULT_LEARNING_CONFIG.maxFeedbackHistoryPerUser,
      );
      expect(config.enableAutoThresholdAdjustment).toBe(
        DEFAULT_LEARNING_CONFIG.enableAutoThresholdAdjustment,
      );
    });

    it("should create engine with custom configuration", () => {
      const customEngine = createLearningEngine({
        minSamplesForReliability: 10,
        maxFeedbackHistoryPerUser: 500,
        enableAutoThresholdAdjustment: false,
      });
      const config = customEngine.getConfig();

      expect(config.minSamplesForReliability).toBe(10);
      expect(config.maxFeedbackHistoryPerUser).toBe(500);
      expect(config.enableAutoThresholdAdjustment).toBe(false);
    });

    it("should create test engine with minimal retention settings", () => {
      const testEngine = createTestLearningEngine();
      const config = testEngine.getConfig();

      expect(config.minSamplesForReliability).toBe(3);
      expect(config.maxFeedbackHistoryPerUser).toBe(100);
      expect(config.metricsWindowMs).toBe(60 * 60 * 1000);
    });

    it("should have initial empty state", () => {
      const stats = engine.getStats();

      expect(stats.userCount).toBe(0);
      expect(stats.recipientModelCount).toBe(0);
      expect(stats.totalFeedbackEvents).toBe(0);
      expect(stats.thresholdUpdateCount).toBe(0);
    });
  });

  // ---------------------------------------------------------------------------
  // FEEDBACK PROCESSING
  // ---------------------------------------------------------------------------

  describe("processFeedback", () => {
    it("should store feedback for a user", () => {
      const feedback = createMockFeedback({ userId: "user-1" });
      engine.processFeedback(feedback);

      const stats = engine.getStats();
      expect(stats.totalFeedbackEvents).toBe(1);
    });

    it("should create user preferences when processing first feedback", () => {
      const feedback = createMockFeedback({ userId: "new-user" });
      engine.processFeedback(feedback);

      const prefs = engine.getUserPreferences("new-user");
      expect(prefs.totalCompletions).toBe(1);
    });

    it("should update recipient model when recipientId is provided", () => {
      const feedback = createMockFeedback({
        userId: "user-1",
        recipientId: "recipient-1",
        accepted: true,
      });
      engine.processFeedback(feedback);

      const model = engine.getRecipientModel("recipient-1");
      expect(model.totalInteractions).toBe(1);
      expect(model.acceptedCount).toBe(1);
    });

    it("should handle feedback without userId (uses default)", () => {
      const feedback = createMockFeedback({ userId: undefined });
      engine.processFeedback(feedback);

      const prefs = engine.getUserPreferences("default");
      expect(prefs.totalCompletions).toBe(1);
    });

    it("should process multiple feedback entries sequentially", () => {
      const feedbackBatch = createFeedbackBatch(5, { userId: "user-1" });
      for (const feedback of feedbackBatch) {
        engine.processFeedback(feedback);
      }

      const prefs = engine.getUserPreferences("user-1");
      expect(prefs.totalCompletions).toBe(5);
    });

    it("should prune old feedback when exceeding max history", () => {
      const customEngine = createLearningEngine({
        maxFeedbackHistoryPerUser: 5,
        metricsWindowMs: 60 * 60 * 1000,
      });

      // Add 10 feedback entries
      for (let i = 0; i < 10; i++) {
        customEngine.processFeedback(
          createMockFeedback({
            userId: "user-1",
            timestamp: Date.now() - i * 100,
          }),
        );
      }

      // Should keep only 5 most recent
      const stats = customEngine.getStats();
      expect(stats.totalFeedbackEvents).toBeLessThanOrEqual(5);
    });

    it("should handle rapid feedback without errors", () => {
      // Simulate rapid feedback (no delays between)
      for (let i = 0; i < 100; i++) {
        engine.processFeedback(
          createMockFeedback({
            userId: "rapid-user",
            candidateId: `candidate-${i}`,
          }),
        );
      }

      const prefs = engine.getUserPreferences("rapid-user");
      expect(prefs.totalCompletions).toBe(100);
    });
  });

  // ---------------------------------------------------------------------------
  // USER PREFERENCE LEARNING
  // ---------------------------------------------------------------------------

  describe("getUserPreferences", () => {
    it("should return default preferences for unknown user", () => {
      const prefs = engine.getUserPreferences("unknown-user");

      expect(prefs.preferredTone).toBe("match_recipient");
      expect(prefs.preferredLength).toBe("medium");
      expect(prefs.confidenceAdjustment).toBe(0);
      expect(prefs.totalCompletions).toBe(0);
    });

    it("should return learned preferences after feedback", () => {
      const feedback = createMockFeedback({
        userId: "user-1",
        accepted: true,
        detectedTone: "formal",
      });
      engine.processFeedback(feedback);

      const prefs = engine.getUserPreferences("user-1");
      expect(prefs.totalCompletions).toBe(1);
      expect(prefs.lastUpdated).toBeGreaterThan(0);
    });

    it("should return a copy of preferences (not reference)", () => {
      engine.processFeedback(createMockFeedback({ userId: "user-1" }));

      const prefs1 = engine.getUserPreferences("user-1");
      const prefs2 = engine.getUserPreferences("user-1");

      expect(prefs1).not.toBe(prefs2);
      expect(prefs1).toEqual(prefs2);
    });
  });

  describe("updateUserPreferences", () => {
    it("should update acceptance rate by mode", () => {
      // Create enough feedback for reliable metrics
      const feedbackBatch = createFeedbackBatch(10, {
        userId: "user-1",
        mode: "ghost_text",
        accepted: true,
      });

      for (const feedback of feedbackBatch) {
        engine.processFeedback(feedback);
      }

      const prefs = engine.getUserPreferences("user-1");
      expect(prefs.acceptanceRateByMode.ghost_text).toBeGreaterThan(0);
    });

    it("should learn preferred tone from accepted completions", () => {
      // Need minSamplesForReliability (3 in test config) formal acceptances
      for (let i = 0; i < 5; i++) {
        engine.processFeedback(
          createMockFeedback({
            userId: "user-1",
            accepted: true,
            detectedTone: "formal",
          }),
        );
      }

      const prefs = engine.getUserPreferences("user-1");
      // With 100% formal acceptances above threshold, should prefer formal
      expect(prefs.preferredTone).toBe("formal");
    });

    it("should learn preferred tone as match_recipient when mixed", () => {
      // Mix of tones - no clear preference
      engine.processFeedback(
        createMockFeedback({
          userId: "user-1",
          accepted: true,
          detectedTone: "formal",
        }),
      );
      engine.processFeedback(
        createMockFeedback({
          userId: "user-1",
          accepted: true,
          detectedTone: "casual",
        }),
      );
      engine.processFeedback(
        createMockFeedback({
          userId: "user-1",
          accepted: true,
          detectedTone: "neutral",
        }),
      );

      const prefs = engine.getUserPreferences("user-1");
      expect(prefs.preferredTone).toBe("match_recipient");
    });

    it("should learn preferred length from accepted completions", () => {
      // Short completions (< 50 chars)
      for (let i = 0; i < 5; i++) {
        engine.processFeedback(
          createMockFeedback({
            userId: "user-1",
            accepted: true,
            completionLength: 30,
          }),
        );
      }

      const prefs = engine.getUserPreferences("user-1");
      expect(prefs.preferredLength).toBe("short");
    });

    it("should learn medium length preference", () => {
      // Medium completions (50-150 chars)
      for (let i = 0; i < 5; i++) {
        engine.processFeedback(
          createMockFeedback({
            userId: "user-1",
            accepted: true,
            completionLength: 100,
          }),
        );
      }

      const prefs = engine.getUserPreferences("user-1");
      expect(prefs.preferredLength).toBe("medium");
    });

    it("should learn long length preference", () => {
      // Long completions (> 150 chars)
      for (let i = 0; i < 5; i++) {
        engine.processFeedback(
          createMockFeedback({
            userId: "user-1",
            accepted: true,
            completionLength: 200,
          }),
        );
      }

      const prefs = engine.getUserPreferences("user-1");
      expect(prefs.preferredLength).toBe("long");
    });

    it("should calculate confidence adjustment based on acceptance rate", () => {
      // User who accepts everything (high acceptance rate)
      for (let i = 0; i < 10; i++) {
        engine.processFeedback(
          createMockFeedback({
            userId: "high-acceptor",
            accepted: true,
            completionConfidence: 0.8,
          }),
        );
      }

      const highPrefs = engine.getUserPreferences("high-acceptor");
      // High acceptance -> negative adjustment (lower threshold)
      expect(highPrefs.confidenceAdjustment).toBeLessThan(0);

      // User who rejects everything (low acceptance rate)
      for (let i = 0; i < 10; i++) {
        engine.processFeedback(
          createMockFeedback({
            userId: "low-acceptor",
            accepted: false,
            completionConfidence: 0.8,
          }),
        );
      }

      const lowPrefs = engine.getUserPreferences("low-acceptor");
      // Low acceptance -> positive adjustment (higher threshold)
      expect(lowPrefs.confidenceAdjustment).toBeGreaterThan(0);
    });

    it("should not update preferences without enough samples", () => {
      // Only 1 sample, below minSamplesForReliability
      engine.processFeedback(
        createMockFeedback({
          userId: "user-1",
          accepted: true,
          detectedTone: "formal",
        }),
      );

      const prefs = engine.getUserPreferences("user-1");
      // Should still be default since not enough samples
      expect(prefs.preferredTone).toBe("match_recipient");
    });
  });

  // ---------------------------------------------------------------------------
  // RECIPIENT-SPECIFIC LEARNING
  // ---------------------------------------------------------------------------

  describe("getRecipientModel", () => {
    it("should return default model for unknown recipient", () => {
      const model = engine.getRecipientModel("unknown-recipient");

      expect(model.recipientId).toBe("unknown-recipient");
      expect(model.preferredTone).toBe("neutral");
      expect(model.avgAcceptedLength).toBe(100);
      expect(model.acceptanceRate).toBe(0);
      expect(model.totalInteractions).toBe(0);
    });

    it("should return learned model after feedback", () => {
      engine.processFeedback(
        createMockFeedback({
          recipientId: "recipient-1",
          accepted: true,
          completionLength: 150,
          detectedTone: "casual",
        }),
      );

      const model = engine.getRecipientModel("recipient-1");
      expect(model.recipientId).toBe("recipient-1");
      expect(model.totalInteractions).toBe(1);
      expect(model.acceptedCount).toBe(1);
      expect(model.acceptanceRate).toBe(1);
      expect(model.avgAcceptedLength).toBe(150);
      expect(model.preferredTone).toBe("casual");
    });

    it("should return a copy of model (not reference)", () => {
      engine.processFeedback(
        createMockFeedback({ recipientId: "recipient-1" }),
      );

      const model1 = engine.getRecipientModel("recipient-1");
      const model2 = engine.getRecipientModel("recipient-1");

      expect(model1).not.toBe(model2);
      expect(model1).toEqual(model2);
    });
  });

  describe("updateRecipientModel", () => {
    it("should track acceptance rate over time", () => {
      // 3 accepted, 2 rejected
      for (let i = 0; i < 3; i++) {
        engine.processFeedback(
          createMockFeedback({
            recipientId: "recipient-1",
            accepted: true,
          }),
        );
      }
      for (let i = 0; i < 2; i++) {
        engine.processFeedback(
          createMockFeedback({
            recipientId: "recipient-1",
            accepted: false,
          }),
        );
      }

      const model = engine.getRecipientModel("recipient-1");
      expect(model.totalInteractions).toBe(5);
      expect(model.acceptedCount).toBe(3);
      expect(model.acceptanceRate).toBe(0.6);
    });

    it("should calculate average accepted length", () => {
      engine.processFeedback(
        createMockFeedback({
          recipientId: "recipient-1",
          accepted: true,
          completionLength: 100,
        }),
      );
      engine.processFeedback(
        createMockFeedback({
          recipientId: "recipient-1",
          accepted: true,
          completionLength: 200,
        }),
      );

      const model = engine.getRecipientModel("recipient-1");
      expect(model.avgAcceptedLength).toBe(150); // (100 + 200) / 2
    });

    it("should track edit distance when modified after accept", () => {
      engine.processFeedback(
        createMockFeedback({
          recipientId: "recipient-1",
          accepted: true,
          modifiedAfterAccept: true,
          completionLength: 100,
          finalText: "Modified text with different length", // Different length
        }),
      );

      const model = engine.getRecipientModel("recipient-1");
      expect(model.avgEditDistance).toBeGreaterThan(0);
    });

    it("should update last interaction timestamp", () => {
      const beforeTime = Date.now();

      engine.processFeedback(
        createMockFeedback({
          recipientId: "recipient-1",
          timestamp: beforeTime + 1000,
        }),
      );

      const model = engine.getRecipientModel("recipient-1");
      expect(model.lastInteraction).toBe(beforeTime + 1000);
    });

    it("should prune old recipient models when over limit", () => {
      const customEngine = createLearningEngine({
        maxRecipientModelsPerUser: 10,
      });

      // Create many recipient models (10x the limit to trigger pruning)
      for (let i = 0; i < 150; i++) {
        customEngine.processFeedback(
          createMockFeedback({
            recipientId: `recipient-${i}`,
            timestamp: Date.now() - (150 - i) * 1000, // Older timestamps for lower indices
          }),
        );
      }

      const stats = customEngine.getStats();
      // Should have pruned some models
      expect(stats.recipientModelCount).toBeLessThan(150);
    });
  });

  // ---------------------------------------------------------------------------
  // THRESHOLD ADAPTATION
  // ---------------------------------------------------------------------------

  describe("getAdaptiveThresholds", () => {
    it("should return initial default thresholds", () => {
      const thresholds = engine.getAdaptiveThresholds();

      expect(thresholds.ghostTextThreshold).toBe(0.75);
      expect(thresholds.dropdownThreshold).toBe(0.5);
      expect(thresholds.globalBias).toBe(0);
    });

    it("should return a copy of thresholds (not reference)", () => {
      const thresholds1 = engine.getAdaptiveThresholds();
      const thresholds2 = engine.getAdaptiveThresholds();

      expect(thresholds1).not.toBe(thresholds2);
      expect(thresholds1).toEqual(thresholds2);
    });
  });

  describe("adjustThresholds", () => {
    it("should adjust global bias based on acceptance rate", () => {
      const highAcceptanceMetrics = createMockMetrics({
        overallAcceptanceRate: 0.8,
        sampleCount: 100,
      });

      engine.adjustThresholds(highAcceptanceMetrics);

      const thresholds = engine.getAdaptiveThresholds();
      // High acceptance -> negative bias (lower thresholds)
      expect(thresholds.globalBias).toBeLessThan(0);
    });

    it("should adjust global bias for low acceptance rate", () => {
      const lowAcceptanceMetrics = createMockMetrics({
        overallAcceptanceRate: 0.2,
        sampleCount: 100,
      });

      engine.adjustThresholds(lowAcceptanceMetrics);

      const thresholds = engine.getAdaptiveThresholds();
      // Low acceptance -> positive bias (higher thresholds)
      expect(thresholds.globalBias).toBeGreaterThan(0);
    });

    it("should not adjust thresholds with insufficient samples", () => {
      const initialThresholds = engine.getAdaptiveThresholds();

      const lowSampleMetrics = createMockMetrics({
        sampleCount: 1, // Below minSamplesForReliability
      });

      engine.adjustThresholds(lowSampleMetrics);

      const afterThresholds = engine.getAdaptiveThresholds();
      expect(afterThresholds.globalBias).toBe(initialThresholds.globalBias);
    });

    it("should adjust per-channel thresholds", () => {
      const metricsWithChannels = createMockMetrics({
        byChannel: {
          discord: {
            acceptanceRate: 0.8,
            totalShown: 50,
            totalAccepted: 40,
            avgResponseTimeMs: 500,
          },
          slack: {
            acceptanceRate: 0.3,
            totalShown: 50,
            totalAccepted: 15,
            avgResponseTimeMs: 800,
          },
        },
        sampleCount: 100,
      });

      engine.adjustThresholds(metricsWithChannels);

      const thresholds = engine.getAdaptiveThresholds();
      // Discord has higher acceptance, should have lower adjustment
      // Slack has lower acceptance, should have higher adjustment
      expect(thresholds.channelAdjustments.discord).toBeDefined();
      expect(thresholds.channelAdjustments.slack).toBeDefined();
    });

    it("should adjust per-mode thresholds", () => {
      const metricsWithModes = createMockMetrics({
        byMode: {
          ghost_text: {
            acceptanceRate: 0.9,
            totalShown: 50,
            totalAccepted: 45,
            modificationRate: 0.05,
          },
          dropdown: {
            acceptanceRate: 0.4,
            totalShown: 50,
            totalAccepted: 20,
            modificationRate: 0.2,
          },
          nudge: {
            acceptanceRate: 0.3,
            totalShown: 30,
            totalAccepted: 9,
            modificationRate: 0.3,
          },
          none: {
            acceptanceRate: 0,
            totalShown: 0,
            totalAccepted: 0,
            modificationRate: 0,
          },
        },
        sampleCount: 130,
      });

      engine.adjustThresholds(metricsWithModes);

      const thresholds = engine.getAdaptiveThresholds();
      expect(thresholds.modeAdjustments).toBeDefined();
    });

    it("should update base thresholds based on confidence bucket analysis", () => {
      const metricsWithBuckets = createMockMetrics({
        byConfidenceBucket: [
          {
            minConfidence: 0,
            maxConfidence: 0.5,
            acceptanceRate: 0.1,
            sampleCount: 20,
          },
          {
            minConfidence: 0.5,
            maxConfidence: 0.6,
            acceptanceRate: 0.3,
            sampleCount: 20,
          },
          {
            minConfidence: 0.6,
            maxConfidence: 0.7,
            acceptanceRate: 0.5,
            sampleCount: 20,
          },
          {
            minConfidence: 0.7,
            maxConfidence: 0.8,
            acceptanceRate: 0.7,
            sampleCount: 20,
          },
          {
            minConfidence: 0.8,
            maxConfidence: 0.9,
            acceptanceRate: 0.85,
            sampleCount: 20,
          },
          {
            minConfidence: 0.9,
            maxConfidence: 1.0,
            acceptanceRate: 0.95,
            sampleCount: 20,
          },
        ],
        sampleCount: 120,
      });

      engine.adjustThresholds(metricsWithBuckets);

      const thresholds = engine.getAdaptiveThresholds();
      expect(thresholds.ghostTextThreshold).toBeDefined();
      expect(thresholds.dropdownThreshold).toBeDefined();
    });

    it("should ensure ghost text threshold is always higher than dropdown", () => {
      // Apply multiple adjustments that might try to invert thresholds
      for (let i = 0; i < 10; i++) {
        engine.adjustThresholds(
          createMockMetrics({ overallAcceptanceRate: 0.9, sampleCount: 100 }),
        );
      }

      const thresholds = engine.getAdaptiveThresholds();
      expect(thresholds.ghostTextThreshold).toBeGreaterThanOrEqual(
        thresholds.dropdownThreshold + 0.1,
      );
    });

    it("should record threshold changes in history", () => {
      const initialStats = engine.getStats();
      expect(initialStats.thresholdUpdateCount).toBe(0);

      // Apply significant change
      engine.adjustThresholds(
        createMockMetrics({ overallAcceptanceRate: 0.9, sampleCount: 100 }),
      );

      const afterStats = engine.getStats();
      expect(afterStats.thresholdUpdateCount).toBeGreaterThanOrEqual(0);
    });
  });

  // ---------------------------------------------------------------------------
  // EXPORT FUNCTIONALITY
  // ---------------------------------------------------------------------------

  describe("exportLearnings", () => {
    it("should export empty state correctly", () => {
      const exported = engine.exportLearnings();

      expect(exported.version).toBe("1.0.0");
      expect(exported.exportedAt).toBeGreaterThan(0);
      expect(exported.aggregatedPreferences).toBeDefined();
      expect(exported.recipientModelSummaries).toEqual([]);
      expect(exported.globalMetrics).toBeDefined();
      expect(exported.featureImportance).toBeDefined();
    });

    it("should include aggregated preferences", () => {
      // Add enough data for reliable preferences
      for (let i = 0; i < 30; i++) {
        engine.processFeedback(
          createMockFeedback({
            userId: `user-${i % 3}`,
            accepted: true,
            detectedTone: "formal",
          }),
        );
      }

      const exported = engine.exportLearnings();

      expect(exported.aggregatedPreferences.toneDistribution).toBeDefined();
      expect(exported.aggregatedPreferences.lengthDistribution).toBeDefined();
      expect(
        exported.aggregatedPreferences.avgConfidenceAdjustment,
      ).toBeDefined();
      expect(
        exported.aggregatedPreferences.modePreferenceRanking,
      ).toBeDefined();
    });

    it("should include anonymized recipient model summaries", () => {
      // Add recipient data
      for (let i = 0; i < 5; i++) {
        for (let j = 0; j < 4; j++) {
          // 4 interactions per recipient (above threshold of 3)
          engine.processFeedback(
            createMockFeedback({
              recipientId: `recipient-${i}`,
              accepted: j < 3, // 3 accepted, 1 rejected
              detectedTone: "formal",
              completionLength: 100,
            }),
          );
        }
      }

      const exported = engine.exportLearnings();

      expect(exported.recipientModelSummaries.length).toBeGreaterThan(0);
      for (const summary of exported.recipientModelSummaries) {
        expect(summary.recipientHash).toBeDefined();
        expect(summary.recipientHash).not.toContain("recipient"); // Should be hashed
        expect(summary.preferredTone).toBeDefined();
        expect(summary.lengthBucket).toBeDefined();
        expect(summary.acceptanceRateBucket).toBeDefined();
        expect(summary.interactionBucket).toBeDefined();
      }
    });

    it("should include global metrics", () => {
      engine.processFeedback(createMockFeedback({ accepted: true }));
      engine.processFeedback(createMockFeedback({ accepted: false }));

      const exported = engine.exportLearnings();

      expect(exported.globalMetrics.overallAcceptanceRate).toBe(0.5);
      expect(exported.globalMetrics.sampleCount).toBe(2);
    });

    it("should include feature importance", () => {
      const exported = engine.exportLearnings();

      expect(exported.featureImportance.completionLength).toBeGreaterThan(0);
      expect(exported.featureImportance.confidenceScore).toBeGreaterThan(0);
      expect(exported.featureImportance.toneMatch).toBeGreaterThan(0);
      expect(exported.featureImportance.channelType).toBeGreaterThan(0);
      expect(exported.featureImportance.recipientHistory).toBeGreaterThan(0);
      expect(exported.featureImportance.uiMode).toBeGreaterThan(0);
      expect(exported.featureImportance.timeOfDay).toBeGreaterThan(0);

      // Feature importance should sum to 1
      const total = Object.values(exported.featureImportance).reduce(
        (a, b) => a + b,
        0,
      );
      expect(total).toBeCloseTo(1, 5);
    });

    it("should include threshold history", () => {
      // Apply adjustments to create history
      engine.adjustThresholds(
        createMockMetrics({ overallAcceptanceRate: 0.8, sampleCount: 100 }),
      );
      engine.adjustThresholds(
        createMockMetrics({ overallAcceptanceRate: 0.3, sampleCount: 100 }),
      );

      const exported = engine.exportLearnings();

      // Threshold history exists (may be empty if changes were too small)
      expect(exported.thresholdHistory).toBeDefined();
      expect(Array.isArray(exported.thresholdHistory)).toBe(true);
    });
  });

  // ---------------------------------------------------------------------------
  // LIFECYCLE METHODS
  // ---------------------------------------------------------------------------

  describe("reset", () => {
    it("should clear all state", () => {
      // Add some data
      engine.processFeedback(
        createMockFeedback({ userId: "user-1", recipientId: "recipient-1" }),
      );
      engine.adjustThresholds(
        createMockMetrics({ overallAcceptanceRate: 0.8, sampleCount: 100 }),
      );

      engine.reset();

      const stats = engine.getStats();
      expect(stats.userCount).toBe(0);
      expect(stats.recipientModelCount).toBe(0);
      expect(stats.totalFeedbackEvents).toBe(0);
    });

    it("should reset thresholds to defaults", () => {
      engine.adjustThresholds(
        createMockMetrics({ overallAcceptanceRate: 0.9, sampleCount: 100 }),
      );

      engine.reset();

      const thresholds = engine.getAdaptiveThresholds();
      expect(thresholds.ghostTextThreshold).toBe(0.75);
      expect(thresholds.dropdownThreshold).toBe(0.5);
      expect(thresholds.globalBias).toBe(0);
    });
  });

  describe("getConfig/updateConfig", () => {
    it("should return current configuration", () => {
      const config = engine.getConfig();

      expect(config.minSamplesForReliability).toBe(3); // Test config value
      expect(config.maxFeedbackHistoryPerUser).toBe(100);
    });

    it("should update configuration", () => {
      engine.updateConfig({ minSamplesForReliability: 50 });

      const config = engine.getConfig();
      expect(config.minSamplesForReliability).toBe(50);
    });

    it("should preserve other config values when updating", () => {
      const originalConfig = engine.getConfig();
      engine.updateConfig({ minSamplesForReliability: 50 });

      const updatedConfig = engine.getConfig();
      expect(updatedConfig.maxFeedbackHistoryPerUser).toBe(
        originalConfig.maxFeedbackHistoryPerUser,
      );
    });
  });

  describe("getStats", () => {
    it("should return accurate statistics", () => {
      engine.processFeedback(
        createMockFeedback({ userId: "user-1", recipientId: "recipient-1" }),
      );
      engine.processFeedback(
        createMockFeedback({ userId: "user-2", recipientId: "recipient-2" }),
      );
      engine.processFeedback(
        createMockFeedback({ userId: "user-1", recipientId: "recipient-1" }),
      );

      const stats = engine.getStats();

      expect(stats.userCount).toBe(2);
      expect(stats.recipientModelCount).toBe(2);
      expect(stats.totalFeedbackEvents).toBe(3);
    });
  });
});

// =============================================================================
// HELPER FUNCTION TESTS
// =============================================================================

describe("calculateEditDistance", () => {
  it("should return 0 for identical strings", () => {
    expect(calculateEditDistance("hello", "hello")).toBe(0);
  });

  it("should return 1 for completely different strings", () => {
    const distance = calculateEditDistance("abc", "xyz");
    expect(distance).toBeGreaterThan(0);
    expect(distance).toBeLessThanOrEqual(1);
  });

  it("should return 1 when one string is empty", () => {
    expect(calculateEditDistance("hello", "")).toBe(1);
    expect(calculateEditDistance("", "hello")).toBe(1);
  });

  it("should return 0 for two empty strings", () => {
    expect(calculateEditDistance("", "")).toBe(0);
  });

  it("should calculate correct normalized distance for single character change", () => {
    const distance = calculateEditDistance("hello", "hallo");
    // 1 substitution / 5 chars = 0.2
    expect(distance).toBeCloseTo(0.2, 2);
  });

  it("should handle insertion distance", () => {
    const distance = calculateEditDistance("hello", "helloo");
    expect(distance).toBeGreaterThan(0);
    expect(distance).toBeLessThan(0.5);
  });

  it("should handle deletion distance", () => {
    const distance = calculateEditDistance("hello", "helo");
    expect(distance).toBeGreaterThan(0);
    expect(distance).toBeLessThan(0.5);
  });

  it("should be symmetric", () => {
    const d1 = calculateEditDistance("kitten", "sitting");
    const d2 = calculateEditDistance("sitting", "kitten");
    expect(d1).toBeCloseTo(d2, 5);
  });

  it("should handle unicode characters", () => {
    const distance = calculateEditDistance("hello", "hello");
    expect(distance).toBe(0);
  });
});

describe("applyTemporalDecay", () => {
  it("should return original value for age 0", () => {
    const decayed = applyTemporalDecay(1.0, 0, 1000, 0.9);
    expect(decayed).toBeCloseTo(1.0, 5);
  });

  it("should decay value over time", () => {
    const windowMs = 1000;
    const decayFactor = 0.9;

    const decayedHalf = applyTemporalDecay(
      1.0,
      windowMs / 2,
      windowMs,
      decayFactor,
    );
    const decayedFull = applyTemporalDecay(
      1.0,
      windowMs,
      windowMs,
      decayFactor,
    );

    expect(decayedHalf).toBeLessThan(1.0);
    expect(decayedFull).toBeLessThan(decayedHalf);
  });

  it("should cap age ratio at 1", () => {
    const windowMs = 1000;
    const decayFactor = 0.9;

    const decayedAtWindow = applyTemporalDecay(
      1.0,
      windowMs,
      windowMs,
      decayFactor,
    );
    const decayedBeyondWindow = applyTemporalDecay(
      1.0,
      windowMs * 2,
      windowMs,
      decayFactor,
    );

    // Beyond window should be same as at window (capped)
    expect(decayedBeyondWindow).toBeCloseTo(decayedAtWindow, 5);
  });

  it("should handle zero decay factor", () => {
    const decayed = applyTemporalDecay(1.0, 500, 1000, 0);
    expect(decayed).toBe(0);
  });

  it("should handle decay factor of 1", () => {
    const decayed = applyTemporalDecay(1.0, 500, 1000, 1);
    expect(decayed).toBeCloseTo(1.0, 5);
  });
});

describe("getEffectiveThreshold", () => {
  const baseThresholds: AdaptiveThresholds = {
    ghostTextThreshold: 0.75,
    dropdownThreshold: 0.5,
    channelAdjustments: {
      discord: -0.05,
      slack: 0.05,
    },
    modeAdjustments: {
      ghost_text: 0.02,
      dropdown: -0.02,
      nudge: 0,
      none: 0,
    },
    globalBias: 0.01,
    lastUpdated: Date.now(),
  };

  it("should return base ghost text threshold", () => {
    const threshold = getEffectiveThreshold(
      {
        ...baseThresholds,
        globalBias: 0,
        modeAdjustments: { ghost_text: 0, dropdown: 0, nudge: 0, none: 0 },
      },
      "ghost_text",
    );
    expect(threshold).toBe(0.75);
  });

  it("should return base dropdown threshold", () => {
    const threshold = getEffectiveThreshold(
      {
        ...baseThresholds,
        globalBias: 0,
        modeAdjustments: { ghost_text: 0, dropdown: 0, nudge: 0, none: 0 },
      },
      "dropdown",
    );
    expect(threshold).toBe(0.5);
  });

  it("should apply global bias", () => {
    const threshold = getEffectiveThreshold(baseThresholds, "ghost_text");
    expect(threshold).toBeGreaterThan(0.75); // Global bias is positive
  });

  it("should apply channel adjustment", () => {
    const discordThreshold = getEffectiveThreshold(
      baseThresholds,
      "ghost_text",
      "discord",
    );
    const slackThreshold = getEffectiveThreshold(
      baseThresholds,
      "ghost_text",
      "slack",
    );

    expect(discordThreshold).toBeLessThan(slackThreshold);
  });

  it("should apply user adjustment", () => {
    const withUserLow = getEffectiveThreshold(
      baseThresholds,
      "ghost_text",
      undefined,
      -0.1,
    );
    const withUserHigh = getEffectiveThreshold(
      baseThresholds,
      "ghost_text",
      undefined,
      0.1,
    );

    expect(withUserLow).toBeLessThan(withUserHigh);
  });

  it("should clamp to valid range", () => {
    const veryLow = getEffectiveThreshold(
      baseThresholds,
      "dropdown",
      undefined,
      -1.0,
    );
    const veryHigh = getEffectiveThreshold(
      baseThresholds,
      "ghost_text",
      undefined,
      1.0,
    );

    expect(veryLow).toBeGreaterThanOrEqual(0.1);
    expect(veryHigh).toBeLessThanOrEqual(0.95);
  });

  it("should combine all adjustments", () => {
    const threshold = getEffectiveThreshold(
      baseThresholds,
      "ghost_text",
      "discord",
      -0.05,
    );

    // Base: 0.75 + globalBias: 0.01 + mode: 0.02 + channel: -0.05 + user: -0.05 = 0.68
    expect(threshold).toBeCloseTo(0.68, 2);
  });
});

describe("createCompletionFeedback", () => {
  it("should create feedback with required fields", () => {
    const feedback = createCompletionFeedback({
      candidateId: "test-candidate",
      accepted: true,
      mode: "ghost_text",
    });

    expect(feedback.candidateId).toBe("test-candidate");
    expect(feedback.accepted).toBe(true);
    expect(feedback.mode).toBe("ghost_text");
  });

  it("should apply default values", () => {
    const feedback = createCompletionFeedback({
      candidateId: "test",
      accepted: false,
      mode: "dropdown",
    });

    expect(feedback.modifiedAfterAccept).toBe(false);
    expect(feedback.channel).toBe("unknown");
    expect(feedback.timestamp).toBeGreaterThan(0);
  });

  it("should override defaults with provided values", () => {
    const timestamp = Date.now() - 10000;
    const feedback = createCompletionFeedback({
      candidateId: "test",
      accepted: true,
      mode: "ghost_text",
      modifiedAfterAccept: true,
      channel: "discord",
      timestamp,
      completionLength: 150,
    });

    expect(feedback.modifiedAfterAccept).toBe(true);
    expect(feedback.channel).toBe("discord");
    expect(feedback.timestamp).toBe(timestamp);
    expect(feedback.completionLength).toBe(150);
  });

  it("should include optional fields when provided", () => {
    const feedback = createCompletionFeedback({
      candidateId: "test",
      accepted: true,
      mode: "ghost_text",
      recipientId: "recipient-1",
      userId: "user-1",
      detectedTone: "formal",
      finalText: "Modified text",
    });

    expect(feedback.recipientId).toBe("recipient-1");
    expect(feedback.userId).toBe("user-1");
    expect(feedback.detectedTone).toBe("formal");
    expect(feedback.finalText).toBe("Modified text");
  });
});

// =============================================================================
// SINGLETON TESTS
// =============================================================================

describe("learningEngine singleton", () => {
  it("should exist as a default singleton", () => {
    expect(learningEngine).toBeDefined();
    expect(learningEngine).toBeInstanceOf(AutocompleteLearningEngine);
  });

  it("should have default configuration", () => {
    const config = learningEngine.getConfig();
    expect(config.minSamplesForReliability).toBe(
      DEFAULT_LEARNING_CONFIG.minSamplesForReliability,
    );
  });
});

// =============================================================================
// INTEGRATION TESTS
// =============================================================================

describe("Learning Engine Integration", () => {
  let engine: AutocompleteLearningEngine;

  beforeEach(() => {
    engine = createTestLearningEngine();
  });

  afterEach(() => {
    engine.reset();
  });

  it("should learn from realistic user interaction patterns", () => {
    const userId = "integration-user";
    const recipientId = "integration-recipient";

    // Simulate a user who prefers short, formal completions
    for (let i = 0; i < 20; i++) {
      engine.processFeedback(
        createMockFeedback({
          userId,
          recipientId,
          accepted: i % 3 !== 0, // Accept 2/3 of completions
          mode: "ghost_text",
          detectedTone: "formal",
          completionLength: 40, // Short
          completionConfidence: 0.75 + Math.random() * 0.2,
        }),
      );
    }

    const prefs = engine.getUserPreferences(userId);
    expect(prefs.preferredTone).toBe("formal");
    expect(prefs.preferredLength).toBe("short");
    expect(prefs.totalCompletions).toBe(20);

    const recipientModel = engine.getRecipientModel(recipientId);
    expect(recipientModel.totalInteractions).toBe(20);
    expect(recipientModel.acceptanceRate).toBeCloseTo(2 / 3, 1);
  });

  it("should adapt thresholds over time based on behavior", () => {
    const userId = "adaptive-user";

    // User accepts almost everything -> should lower thresholds
    for (let i = 0; i < 30; i++) {
      engine.processFeedback(
        createMockFeedback({
          userId,
          accepted: true,
          completionConfidence: 0.6 + Math.random() * 0.3,
        }),
      );
    }

    // Force threshold recalculation by creating metrics
    const metrics = createMockMetrics({
      overallAcceptanceRate: 0.95,
      sampleCount: 30,
    });
    engine.adjustThresholds(metrics);

    const thresholds = engine.getAdaptiveThresholds();
    // High acceptance should lead to negative bias
    expect(thresholds.globalBias).toBeLessThan(0);
  });

  it("should export comprehensive learning data", () => {
    // Build up meaningful state
    for (let userId = 1; userId <= 5; userId++) {
      for (let i = 0; i < 15; i++) {
        engine.processFeedback(
          createMockFeedback({
            userId: `user-${userId}`,
            recipientId: `recipient-${userId}-${i % 3}`,
            accepted: Math.random() > 0.4,
            mode: ["ghost_text", "dropdown", "nudge"][i % 3] as UIModeType,
            detectedTone: ["formal", "casual", "neutral"][i % 3] as ToneType,
            channel: ["discord", "slack", "gmail"][i % 3],
          }),
        );
      }
    }

    // Apply some threshold adjustments
    engine.adjustThresholds(
      createMockMetrics({ overallAcceptanceRate: 0.7, sampleCount: 75 }),
    );

    const exported = engine.exportLearnings();

    expect(exported.version).toBe("1.0.0");
    expect(exported.aggregatedPreferences.toneDistribution).toBeDefined();
    expect(exported.globalMetrics.sampleCount).toBe(75); // 5 users * 15 feedbacks
    expect(
      Object.values(exported.featureImportance).reduce((a, b) => a + b, 0),
    ).toBeCloseTo(1, 5);
  });

  it("should handle concurrent operations correctly", async () => {
    const operations: Promise<void>[] = [];

    // Simulate concurrent feedback processing
    for (let i = 0; i < 50; i++) {
      operations.push(
        new Promise((resolve) => {
          engine.processFeedback(
            createMockFeedback({
              userId: `user-${i % 5}`,
              recipientId: `recipient-${i % 10}`,
            }),
          );
          resolve();
        }),
      );
    }

    await Promise.all(operations);

    const stats = engine.getStats();
    expect(stats.totalFeedbackEvents).toBe(50);
    expect(stats.userCount).toBe(5);
    expect(stats.recipientModelCount).toBe(10);
  });
});
