import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  RequestController,
  RegenerationController,
  RequestQueue,
  createRequestController,
  createRegenerationController,
  createRequestQueue,
  isResponseStale,
  computeQuickSpecHash,
  requestController,
  type LLMResponse,
  type LLMResponseMeta,
  type PendingRequest,
  type DismissalReason,
} from "../request-controller";
import type { GenerationSpec } from "../generation-spec";
import type { WorldState } from "../../world-model/types";

// =============================================================================
// TEST HELPERS
// =============================================================================

function createMockGenerationSpec(
  overrides: Partial<GenerationSpec> = {},
): GenerationSpec {
  return {
    requestId: "test-request-id",
    stateVersion: "v1234567890",
    specHash: "test-spec-hash",
    mode: "continuation",
    nCandidatesRequested: 1,
    draft: {
      text: "Hello, ",
      cursorPosition: 7,
      precedingContext: "Hello, ",
      followingContext: "",
    },
    targetOutcome: {
      goal: "Complete the message",
      successCriteria: ["Be helpful"],
    },
    requiredElements: [],
    forbiddenElements: [],
    style: {
      tone: "casual",
      maxLength: 500,
      formatting: ["paragraphs"],
      signOff: null,
      language: "en",
    },
    channel: {
      platform: "email",
      maxTotalLength: 10000,
      subjectLinePolicy: "optional",
    },
    recipientContext: {
      relationshipSummary: "Test recipient",
      preferenceHints: [],
      recentTopics: [],
    },
    confidenceThreshold: 0.7,
    allowActionProposals: false,
    availableActions: [],
    _privacyMeta: {
      piiRedacted: false,
      fieldsOmitted: [],
    },
    ...overrides,
  };
}

function createMockWorldState(overrides: Partial<WorldState> = {}): WorldState {
  return {
    activeComposition: {
      channel: "email",
      threadId: null,
      compositionMode: "new",
      draftText: "Hello, ",
      cursorPosition: 7,
      selectionRange: null,
      recipientSet: [],
      isGroupThread: false,
      recentMessageIds: [],
      language: "en",
      styleOverride: null,
      referenceTime: Date.now(),
      timeParsingAssumptions: {
        locale: "en-US",
        businessHoursStart: 9,
        businessHoursEnd: 17,
        weekStartsOn: "monday",
      },
    },
    recipients: new Map(),
    intent: {
      detectedGoal: "unknown",
      confidence: 0.5,
      requiredSlots: [],
      filledSlots: new Map(),
      missingSlots: [],
      goalOwner: "me",
      successCriteria: "",
      supportedActions: [],
    },
    obligations: {
      openLoops: [],
      commitments: [],
    },
    grounding: {
      entities: [],
      coreferences: new Map(),
    },
    channelPolicy: {
      channel: "email",
      rules: {
        maxCompletionLength: 500,
        maxTotalLength: 10000,
        formattingAllowed: ["bullets"],
        subjectLinePolicy: "optional",
        subjectLineMaxLength: 100,
        signatureRequired: false,
        formalityExpectation: "formal",
      },
      forbiddenPhrases: [],
    },
    userPolicy: {
      rules: {
        defaultSignOff: "Best",
        preferredMeetingWindows: [],
        maxAssertivenessLevel: "direct",
        maxSentencesPerCompletion: 5,
      },
      hardConstraints: {
        noMeetingsOn: [],
        noMessagesAfter: null,
        neverMention: [],
        requireApprovalFor: [],
      },
      softConstraints: {
        avoidBeingPushy: false,
        keepCompletionsShort: false,
        matchRecipientTone: false,
      },
    },
    risk: {
      sensitivityFlags: {
        containsPII: false,
        containsFinancial: false,
        containsLegal: false,
        containsHealth: false,
        containsConfidential: false,
      },
      forbiddenClaims: [],
      recipientRisk: {
        isExternalDomain: false,
        isUnknownContact: false,
        isLargeGroup: false,
        riskLevel: "low",
      },
      allowedSuggestionModes: {
        ghostText: true,
        dropdown: true,
        nudge: true,
        outcomePreview: true,
      },
      ghostTextBlockers: [],
    },
    uncertainty: {
      unknowns: [],
      questionsToResolve: [],
      confidenceByField: new Map(),
      ghostTextEligible: true,
      ghostTextBlockers: [],
    },
    outcomeModel: {
      objectiveWeights: {
        responseSpeed: 0.25,
        clarity: 0.25,
        relationshipWarmth: 0.25,
        complianceRisk: 0.25,
      },
      predictedRecipientAction: {
        distribution: {
          reply: 0.6,
          ignore: 0.2,
          decline: 0.1,
          escalate: 0.1,
        },
        confidence: 0.7,
      },
      timeToResponse: {
        bucket: "1-4h",
        confidence: 0.7,
      },
      recommendedStrategy: null,
    },
    ...overrides,
  };
}

function createMockLLMResponse(
  overrides: Partial<LLMResponse> = {},
  metaOverrides: Partial<LLMResponseMeta> = {},
): LLMResponse {
  return {
    requestId: "test-request-id",
    meta: {
      requestId: "test-request-id",
      specHash: "test-spec-hash",
      requestedAt: Date.now() - 100,
      receivedAt: Date.now(),
      model: "gpt-4",
      ...metaOverrides,
    },
    candidates: [
      {
        text: "how are you?",
        confidence: 0.9,
        tokenCount: 5,
        finishReason: "stop",
      },
    ],
    success: true,
    usage: {
      promptTokens: 10,
      completionTokens: 5,
      totalTokens: 15,
    },
    ...overrides,
  };
}

// =============================================================================
// REQUEST CONTROLLER TESTS
// =============================================================================

describe("RequestController", () => {
  let controller: RequestController;

  beforeEach(() => {
    vi.useFakeTimers();
    controller = createRequestController();
    controller.reset();
  });

  afterEach(() => {
    vi.useRealTimers();
    controller.reset();
  });

  describe("constructor and configuration", () => {
    it("should create controller with default config", () => {
      const ctrl = new RequestController();
      expect(ctrl.canRequestNow()).toBe(true);
    });

    it("should accept partial config overrides", () => {
      const ctrl = createRequestController({
        minRequestIntervalMs: 500,
        maxConcurrentRequests: 3,
      });
      expect(ctrl.canRequestNow()).toBe(true);
    });

    it("should use factory function to create instances", () => {
      const ctrl = createRequestController({ staleAfterMs: 10000 });
      expect(ctrl).toBeInstanceOf(RequestController);
    });
  });

  describe("rate limiting", () => {
    it("should allow first request immediately", () => {
      expect(controller.canRequestNow()).toBe(true);
      expect(controller.getTimeUntilNextRequest()).toBe(0);
    });

    it("should block requests within rate limit interval", () => {
      const spec = createMockGenerationSpec();
      controller.startRequest("req-1", spec);

      expect(controller.canRequestNow()).toBe(false);
    });

    it("should report time until next request", () => {
      const spec = createMockGenerationSpec();
      controller.startRequest("req-1", spec);
      controller.completeRequest("req-1");

      const timeUntil = controller.getTimeUntilNextRequest();
      expect(timeUntil).toBeGreaterThan(0);
      expect(timeUntil).toBeLessThanOrEqual(150);
    });

    it("should allow request after rate limit interval passes", () => {
      const spec = createMockGenerationSpec();
      controller.startRequest("req-1", spec);
      controller.completeRequest("req-1");

      vi.advanceTimersByTime(160); // Past default 150ms

      expect(controller.canRequestNow()).toBe(true);
    });

    it("should throw error when rate limit exceeded", () => {
      const spec = createMockGenerationSpec();
      controller.startRequest("req-1", spec);
      controller.completeRequest("req-1");

      expect(() => controller.startRequest("req-2", spec)).toThrow(
        /Rate limit exceeded/,
      );
    });

    it("should respect custom rate limit interval", () => {
      const ctrl = createRequestController({ minRequestIntervalMs: 500 });
      const spec = createMockGenerationSpec();

      ctrl.startRequest("req-1", spec);
      ctrl.completeRequest("req-1");

      vi.advanceTimersByTime(200);
      expect(ctrl.canRequestNow()).toBe(false);

      vi.advanceTimersByTime(310);
      expect(ctrl.canRequestNow()).toBe(true);
    });
  });

  describe("concurrent request limits", () => {
    it("should enforce max concurrent requests globally", () => {
      const ctrl = createRequestController({
        minRequestIntervalMs: 0,
        maxConcurrentRequests: 1,
      });
      const spec = createMockGenerationSpec();

      ctrl.startRequest("req-1", spec);

      expect(() => ctrl.startRequest("req-2", spec)).toThrow(
        /Max concurrent requests.*reached globally/,
      );
    });

    it("should allow more requests when limit increased", () => {
      const ctrl = createRequestController({
        minRequestIntervalMs: 0,
        maxConcurrentRequests: 3,
      });
      const spec = createMockGenerationSpec();

      ctrl.startRequest("req-1", spec);
      ctrl.startRequest("req-2", spec);
      ctrl.startRequest("req-3", spec);

      expect(() => ctrl.startRequest("req-4", spec)).toThrow(
        /Max concurrent requests/,
      );
    });

    it("should enforce max concurrent requests per thread", () => {
      const ctrl = createRequestController({
        minRequestIntervalMs: 0,
        maxConcurrentRequests: 1,
      });
      const spec = createMockGenerationSpec();

      ctrl.startRequest("req-1", spec, "thread-1");

      expect(() => ctrl.startRequest("req-2", spec, "thread-1")).toThrow(
        /Max concurrent requests.*reached for thread/,
      );
    });

    it("should allow concurrent requests in different threads", () => {
      const ctrl = createRequestController({
        minRequestIntervalMs: 0,
        maxConcurrentRequests: 1,
      });
      const spec = createMockGenerationSpec();

      ctrl.startRequest("req-1", spec, "thread-1");
      const handle = ctrl.startRequest("req-2", spec, "thread-2");

      expect(handle.requestId).toBe("req-2");
    });

    it("should allow new request after previous completes", () => {
      const ctrl = createRequestController({
        minRequestIntervalMs: 0,
        maxConcurrentRequests: 1,
      });
      const spec = createMockGenerationSpec();

      ctrl.startRequest("req-1", spec);
      ctrl.completeRequest("req-1");

      const handle = ctrl.startRequest("req-2", spec);
      expect(handle.requestId).toBe("req-2");
    });
  });

  describe("request lifecycle", () => {
    it("should create valid request handle", () => {
      const spec = createMockGenerationSpec();
      const handle = controller.startRequest("req-1", spec, "thread-1");

      expect(handle.requestId).toBe("req-1");
      expect(handle.spec).toBe(spec);
      expect(handle.threadId).toBe("thread-1");
      expect(handle.capturedDraft).toBe("Hello, ");
      expect(handle.abortController).toBeInstanceOf(AbortController);
      expect(typeof handle.cancel).toBe("function");
      expect(typeof handle.isStale).toBe("function");
      expect(typeof handle.getElapsedMs).toBe("function");
    });

    it("should track pending requests", () => {
      const spec = createMockGenerationSpec();
      controller.startRequest("req-1", spec);

      expect(controller.hasPendingRequest()).toBe(true);
      expect(controller.getPendingRequestIds()).toContain("req-1");
    });

    it("should remove request on complete", () => {
      const spec = createMockGenerationSpec();
      controller.startRequest("req-1", spec);
      controller.completeRequest("req-1");

      expect(controller.hasPendingRequest()).toBe(false);
      expect(controller.getRequestHandle("req-1")).toBeUndefined();
    });

    it("should handle completing non-existent request gracefully", () => {
      expect(() => controller.completeRequest("non-existent")).not.toThrow();
    });

    it("should get request handle by ID", () => {
      const spec = createMockGenerationSpec();
      controller.startRequest("req-1", spec);

      const handle = controller.getRequestHandle("req-1");
      expect(handle?.requestId).toBe("req-1");
    });

    it("should return undefined for non-existent request", () => {
      expect(controller.getRequestHandle("non-existent")).toBeUndefined();
    });
  });

  describe("request cancellation", () => {
    it("should cancel request via handle", () => {
      const spec = createMockGenerationSpec();
      const handle = controller.startRequest("req-1", spec);

      handle.cancel();

      expect(controller.hasPendingRequest()).toBe(false);
      expect(handle.abortController.signal.aborted).toBe(true);
    });

    it("should cancel request via controller method", () => {
      const spec = createMockGenerationSpec();
      controller.startRequest("req-1", spec);

      controller.cancelRequest("req-1");

      expect(controller.hasPendingRequest()).toBe(false);
    });

    it("should handle cancelling non-existent request gracefully", () => {
      expect(() => controller.cancelRequest("non-existent")).not.toThrow();
    });

    it("should cancel all pending requests", () => {
      const ctrl = createRequestController({
        minRequestIntervalMs: 0,
        maxConcurrentRequests: 5,
      });
      const spec = createMockGenerationSpec();

      ctrl.startRequest("req-1", spec, "thread-1");
      ctrl.startRequest("req-2", spec, "thread-2");
      ctrl.startRequest("req-3", spec, "thread-3");

      ctrl.cancelPendingRequests();

      expect(ctrl.hasPendingRequest()).toBe(false);
      expect(ctrl.getPendingRequestIds()).toHaveLength(0);
    });

    it("should cancel requests for specific thread only", () => {
      const ctrl = createRequestController({
        minRequestIntervalMs: 0,
        maxConcurrentRequests: 5,
      });
      const spec = createMockGenerationSpec();

      ctrl.startRequest("req-1", spec, "thread-1");
      ctrl.startRequest("req-2", spec, "thread-1");
      ctrl.startRequest("req-3", spec, "thread-2");

      ctrl.cancelPendingRequests("thread-1");

      expect(ctrl.hasPendingRequest()).toBe(true);
      expect(ctrl.hasPendingRequest("thread-1")).toBe(false);
      expect(ctrl.hasPendingRequest("thread-2")).toBe(true);
    });

    it("should abort signal when cancelling", () => {
      const spec = createMockGenerationSpec();
      const handle = controller.startRequest("req-1", spec);

      expect(handle.abortController.signal.aborted).toBe(false);

      controller.cancelRequest("req-1");

      expect(handle.abortController.signal.aborted).toBe(true);
    });

    it("should not abort again if already aborted", () => {
      const spec = createMockGenerationSpec();
      const handle = controller.startRequest("req-1", spec);

      handle.abortController.abort();
      controller.cancelRequest("req-1"); // Should not throw

      expect(handle.abortController.signal.aborted).toBe(true);
    });
  });

  describe("elapsed time tracking", () => {
    it("should track elapsed time since request started", () => {
      const spec = createMockGenerationSpec();
      const handle = controller.startRequest("req-1", spec);

      expect(handle.getElapsedMs()).toBe(0);

      vi.advanceTimersByTime(500);

      expect(handle.getElapsedMs()).toBe(500);
    });

    it("should continue tracking after completion", () => {
      const spec = createMockGenerationSpec();
      const handle = controller.startRequest("req-1", spec);

      vi.advanceTimersByTime(200);
      controller.completeRequest("req-1");

      vi.advanceTimersByTime(100);
      expect(handle.getElapsedMs()).toBe(300);
    });
  });

  describe("staleness detection", () => {
    it("should detect stale response when request not found", () => {
      const response = createMockLLMResponse({ requestId: "unknown" });
      const state = createMockWorldState();

      expect(controller.isResponseStale(response, state)).toBe(true);
    });

    it("should detect stale response when spec hash differs", () => {
      const spec = createMockGenerationSpec({ specHash: "original-hash" });
      controller.startRequest("req-1", spec);

      const response = createMockLLMResponse(
        { requestId: "req-1" },
        { specHash: "different-hash" },
      );
      const state = createMockWorldState();

      expect(controller.isResponseStale(response, state)).toBe(true);
    });

    it("should detect stale response when draft text changed", () => {
      const spec = createMockGenerationSpec();
      controller.startRequest("req-1", spec);

      const response = createMockLLMResponse(
        { requestId: "req-1" },
        { specHash: "test-spec-hash" },
      );
      const state = createMockWorldState({
        activeComposition: {
          channel: "email",
          threadId: null,
          compositionMode: "new",
          draftText: "Hello, world!", // Changed from 'Hello, '
          cursorPosition: 13,
          selectionRange: null,
          recipientSet: [],
          isGroupThread: false,
          recentMessageIds: [],
          language: "en",
          styleOverride: null,
          referenceTime: Date.now(),
          timeParsingAssumptions: {
            locale: "en-US",
            businessHoursStart: 9,
            businessHoursEnd: 17,
            weekStartsOn: "monday",
          },
        },
      });

      expect(controller.isResponseStale(response, state)).toBe(true);
    });

    it("should detect stale response after timeout", () => {
      const ctrl = createRequestController({
        staleAfterMs: 1000,
        minRequestIntervalMs: 0,
      });
      const spec = createMockGenerationSpec();
      ctrl.startRequest("req-1", spec);

      vi.advanceTimersByTime(1500);

      const response = createMockLLMResponse(
        { requestId: "req-1" },
        { specHash: "test-spec-hash" },
      );
      const state = createMockWorldState();

      expect(ctrl.isResponseStale(response, state)).toBe(true);
    });

    it("should not mark fresh response as stale", () => {
      const spec = createMockGenerationSpec();
      controller.startRequest("req-1", spec);

      const response = createMockLLMResponse(
        { requestId: "req-1" },
        { requestId: "req-1", specHash: "test-spec-hash" },
      );
      const state = createMockWorldState();

      expect(controller.isResponseStale(response, state)).toBe(false);
    });

    it("should check staleness via handle.isStale()", () => {
      const spec = createMockGenerationSpec();
      const handle = controller.startRequest("req-1", spec);

      const state = createMockWorldState();
      expect(handle.isStale(state)).toBe(false);

      const changedState = createMockWorldState({
        activeComposition: {
          channel: "email",
          threadId: null,
          compositionMode: "new",
          draftText: "Changed!",
          cursorPosition: 8,
          selectionRange: null,
          recipientSet: [],
          isGroupThread: false,
          recentMessageIds: [],
          language: "en",
          styleOverride: null,
          referenceTime: Date.now(),
          timeParsingAssumptions: {
            locale: "en-US",
            businessHoursStart: 9,
            businessHoursEnd: 17,
            weekStartsOn: "monday",
          },
        },
      });
      expect(handle.isStale(changedState)).toBe(true);
    });
  });

  describe("stale request cleanup", () => {
    it("should cleanup stale requests", () => {
      const ctrl = createRequestController({
        staleAfterMs: 500,
        minRequestIntervalMs: 0,
        maxConcurrentRequests: 5,
      });
      const spec = createMockGenerationSpec();

      ctrl.startRequest("req-1", spec);
      ctrl.startRequest("req-2", spec);

      vi.advanceTimersByTime(600);

      ctrl.cleanupStaleRequests();

      expect(ctrl.hasPendingRequest()).toBe(false);
    });

    it("should only cleanup requests exceeding stale threshold", () => {
      const ctrl = createRequestController({
        staleAfterMs: 500,
        minRequestIntervalMs: 0,
        maxConcurrentRequests: 5,
      });
      const spec = createMockGenerationSpec();

      ctrl.startRequest("req-1", spec);

      vi.advanceTimersByTime(300);

      ctrl.startRequest("req-2", spec);

      vi.advanceTimersByTime(300); // Total: req-1 at 600ms, req-2 at 300ms

      ctrl.cleanupStaleRequests();

      expect(ctrl.getPendingRequestIds()).toEqual(["req-2"]);
    });
  });

  describe("thread tracking", () => {
    it("should track requests by thread", () => {
      const ctrl = createRequestController({
        minRequestIntervalMs: 0,
        maxConcurrentRequests: 5,
      });
      const spec = createMockGenerationSpec();

      ctrl.startRequest("req-1", spec, "thread-1");
      ctrl.startRequest("req-2", spec, "thread-1");
      ctrl.startRequest("req-3", spec, "thread-2");

      expect(ctrl.hasPendingRequest("thread-1")).toBe(true);
      expect(ctrl.hasPendingRequest("thread-2")).toBe(true);
      expect(ctrl.hasPendingRequest("thread-3")).toBe(false);
    });

    it("should cleanup thread tracking on complete", () => {
      const ctrl = createRequestController({
        minRequestIntervalMs: 0,
        maxConcurrentRequests: 5,
      });
      const spec = createMockGenerationSpec();

      ctrl.startRequest("req-1", spec, "thread-1");
      ctrl.completeRequest("req-1");

      expect(ctrl.hasPendingRequest("thread-1")).toBe(false);
    });

    it("should cleanup thread tracking on cancel", () => {
      const ctrl = createRequestController({
        minRequestIntervalMs: 0,
        maxConcurrentRequests: 5,
      });
      const spec = createMockGenerationSpec();

      ctrl.startRequest("req-1", spec, "thread-1");
      ctrl.cancelRequest("req-1");

      expect(ctrl.hasPendingRequest("thread-1")).toBe(false);
    });
  });

  describe("reset", () => {
    it("should reset all state", () => {
      const ctrl = createRequestController({
        minRequestIntervalMs: 0,
        maxConcurrentRequests: 5,
      });
      const spec = createMockGenerationSpec();

      ctrl.startRequest("req-1", spec, "thread-1");
      ctrl.startRequest("req-2", spec, "thread-2");

      ctrl.reset();

      expect(ctrl.hasPendingRequest()).toBe(false);
      expect(ctrl.canRequestNow()).toBe(true);
      expect(ctrl.getPendingRequestIds()).toHaveLength(0);
    });
  });

  describe("singleton instance", () => {
    it("should export default singleton", () => {
      expect(requestController).toBeInstanceOf(RequestController);
    });
  });
});

// =============================================================================
// REGENERATION CONTROLLER TESTS
// =============================================================================

describe("RegenerationController", () => {
  let controller: RegenerationController;

  beforeEach(() => {
    vi.useFakeTimers();
    controller = createRegenerationController();
    controller.reset();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe("constructor and factory", () => {
    it("should create controller with default values", () => {
      const ctrl = new RegenerationController();
      expect(ctrl.minRequestIntervalMs).toBe(300);
      expect(ctrl.consecutiveDismissalLimit).toBe(3);
    });

    it("should use factory function", () => {
      const ctrl = createRegenerationController();
      expect(ctrl).toBeInstanceOf(RegenerationController);
    });
  });

  describe("dismissal tracking", () => {
    it("should track consecutive dismissals", () => {
      controller.trackDismissal("typing");
      expect(controller.getConsecutiveDismissals()).toBe(1);

      controller.trackDismissal("escape");
      expect(controller.getConsecutiveDismissals()).toBe(2);
    });

    it("should reset dismissal count on acceptance", () => {
      controller.trackDismissal("typing");
      controller.trackDismissal("typing");
      controller.trackDismissal("accepted");

      expect(controller.getConsecutiveDismissals()).toBe(0);
    });

    it("should track last dismissal reason", () => {
      controller.trackDismissal("escape");
      expect(controller.getLastDismissalReason()).toBe("escape");

      controller.trackDismissal("typing");
      expect(controller.getLastDismissalReason()).toBe("typing");
    });

    it("should block after reaching dismissal limit", () => {
      controller.trackDismissal("typing");
      controller.trackDismissal("typing");
      expect(controller.isCurrentlyBlocked()).toBe(false);

      controller.trackDismissal("typing");
      expect(controller.isCurrentlyBlocked()).toBe(true);
    });
  });

  describe("shouldRegenerate", () => {
    it("should allow regeneration for accepted completions", () => {
      expect(controller.shouldRegenerate("accepted")).toBe(true);
    });

    it("should allow regeneration for typing", () => {
      expect(controller.shouldRegenerate("typing")).toBe(true);
    });

    it("should not regenerate when blocked", () => {
      controller.trackDismissal("typing");
      controller.trackDismissal("typing");
      controller.trackDismissal("typing");

      expect(controller.shouldRegenerate("typing")).toBe(false);
    });

    it("should be conservative with escape dismissals", () => {
      controller.trackDismissal("escape");
      controller.trackDismissal("escape");

      // At 2 consecutive, escape should be blocked (limit - 1 = 2)
      expect(controller.shouldRegenerate("escape")).toBe(false);
    });

    it("should respect backoff timing", () => {
      controller.trackDismissal("typing");

      // Not enough time passed
      expect(controller.shouldRegenerate("typing")).toBe(false);

      vi.advanceTimersByTime(400);
      expect(controller.shouldRegenerate("typing")).toBe(true);
    });
  });

  describe("backoff behavior", () => {
    it("should return min interval when not blocked", () => {
      expect(controller.getBackoffMs()).toBe(300);
    });

    it("should increase backoff after blocking", () => {
      controller.trackDismissal("typing");
      controller.trackDismissal("typing");
      controller.trackDismissal("typing"); // Triggers block

      expect(controller.getBackoffMs()).toBeGreaterThan(300);
    });

    it("should apply exponential backoff on repeated blocks", () => {
      // First block
      controller.trackDismissal("typing");
      controller.trackDismissal("typing");
      controller.trackDismissal("typing");
      const firstBackoff = controller.getBackoffMs();

      controller.resetBackoff();
      controller.trackDismissal("accepted"); // Reset counter

      // Second block
      controller.trackDismissal("typing");
      controller.trackDismissal("typing");
      controller.trackDismissal("typing");
      const secondBackoff = controller.getBackoffMs();

      expect(secondBackoff).toBeGreaterThan(firstBackoff);
    });

    it("should cap backoff at max value", () => {
      // Trigger many blocks to test cap
      for (let i = 0; i < 10; i++) {
        controller.trackDismissal("typing");
        controller.trackDismissal("typing");
        controller.trackDismissal("typing");
        controller.resetBackoff();
      }

      // One more block
      controller.trackDismissal("typing");
      controller.trackDismissal("typing");
      controller.trackDismissal("typing");

      expect(controller.getBackoffMs()).toBeLessThanOrEqual(5000);
    });
  });

  describe("unblock and reset", () => {
    it("should manually unblock", () => {
      controller.trackDismissal("typing");
      controller.trackDismissal("typing");
      controller.trackDismissal("typing");
      expect(controller.isCurrentlyBlocked()).toBe(true);

      controller.unblock();

      expect(controller.isCurrentlyBlocked()).toBe(false);
      expect(controller.getConsecutiveDismissals()).toBe(0);
    });

    it("should reset all state", () => {
      controller.trackDismissal("typing");
      controller.trackDismissal("typing");
      controller.trackDismissal("typing");

      controller.reset();

      expect(controller.isCurrentlyBlocked()).toBe(false);
      expect(controller.getConsecutiveDismissals()).toBe(0);
      expect(controller.getLastDismissalReason()).toBeNull();
    });

    it("should reset backoff state", () => {
      controller.trackDismissal("typing");
      controller.trackDismissal("typing");
      controller.trackDismissal("typing");

      controller.resetBackoff();

      expect(controller.isCurrentlyBlocked()).toBe(false);
      expect(controller.getBackoffMs()).toBe(300);
    });
  });

  describe("dismissal reasons", () => {
    const reasons: DismissalReason[] = [
      "typing",
      "escape",
      "accepted",
      "timeout",
      "error",
    ];

    it.each(reasons)("should track %s dismissal reason", (reason) => {
      controller.trackDismissal(reason);
      expect(controller.getLastDismissalReason()).toBe(reason);
    });
  });
});

// =============================================================================
// REQUEST QUEUE TESTS
// =============================================================================

describe("RequestQueue", () => {
  let queue: RequestQueue;

  beforeEach(() => {
    queue = createRequestQueue(2);
  });

  describe("constructor and factory", () => {
    it("should create queue with default max concurrent", () => {
      const q = new RequestQueue();
      expect(q.getQueueLength()).toBe(0);
    });

    it("should use factory function", () => {
      const q = createRequestQueue(3);
      expect(q).toBeInstanceOf(RequestQueue);
    });
  });

  describe("enqueue", () => {
    it("should add request to queue", () => {
      const request: PendingRequest = {
        requestId: "req-1",
        spec: createMockGenerationSpec(),
        priority: 1,
        enqueuedAt: Date.now(),
      };

      queue.enqueue(request);

      expect(queue.getQueueLength()).toBe(1);
      expect(queue.has("req-1")).toBe(true);
    });

    it("should maintain priority order", () => {
      queue.enqueue({
        requestId: "low",
        spec: createMockGenerationSpec(),
        priority: 1,
        enqueuedAt: Date.now(),
      });

      queue.enqueue({
        requestId: "high",
        spec: createMockGenerationSpec(),
        priority: 10,
        enqueuedAt: Date.now(),
      });

      queue.enqueue({
        requestId: "medium",
        spec: createMockGenerationSpec(),
        priority: 5,
        enqueuedAt: Date.now(),
      });

      const pending = queue.getPending();
      expect(pending.map((r) => r.requestId)).toEqual([
        "high",
        "medium",
        "low",
      ]);
    });
  });

  describe("dequeue", () => {
    it("should return highest priority request", () => {
      queue.enqueue({
        requestId: "low",
        spec: createMockGenerationSpec(),
        priority: 1,
        enqueuedAt: Date.now(),
      });

      queue.enqueue({
        requestId: "high",
        spec: createMockGenerationSpec(),
        priority: 10,
        enqueuedAt: Date.now(),
      });

      const dequeued = queue.dequeue();
      expect(dequeued?.requestId).toBe("high");
    });

    it("should respect max concurrent limit", () => {
      queue.enqueue({
        requestId: "req-1",
        spec: createMockGenerationSpec(),
        priority: 1,
        enqueuedAt: Date.now(),
      });

      queue.enqueue({
        requestId: "req-2",
        spec: createMockGenerationSpec(),
        priority: 1,
        enqueuedAt: Date.now(),
      });

      queue.enqueue({
        requestId: "req-3",
        spec: createMockGenerationSpec(),
        priority: 1,
        enqueuedAt: Date.now(),
      });

      queue.dequeue(); // Processing count: 1
      queue.dequeue(); // Processing count: 2

      expect(queue.dequeue()).toBeUndefined(); // At limit
      expect(queue.getQueueLength()).toBe(1); // One still in queue
    });

    it("should return undefined when queue empty", () => {
      expect(queue.dequeue()).toBeUndefined();
    });

    it("should move request to processing set", () => {
      queue.enqueue({
        requestId: "req-1",
        spec: createMockGenerationSpec(),
        priority: 1,
        enqueuedAt: Date.now(),
      });

      queue.dequeue();

      expect(queue.getProcessingCount()).toBe(1);
      expect(queue.getQueueLength()).toBe(0);
      expect(queue.has("req-1")).toBe(true); // Still tracked
    });
  });

  describe("complete", () => {
    it("should remove from processing set", () => {
      queue.enqueue({
        requestId: "req-1",
        spec: createMockGenerationSpec(),
        priority: 1,
        enqueuedAt: Date.now(),
      });

      queue.dequeue();
      queue.complete("req-1");

      expect(queue.getProcessingCount()).toBe(0);
      expect(queue.has("req-1")).toBe(false);
    });

    it("should allow new dequeue after completion", () => {
      queue.enqueue({
        requestId: "req-1",
        spec: createMockGenerationSpec(),
        priority: 1,
        enqueuedAt: Date.now(),
      });

      queue.enqueue({
        requestId: "req-2",
        spec: createMockGenerationSpec(),
        priority: 1,
        enqueuedAt: Date.now(),
      });

      queue.enqueue({
        requestId: "req-3",
        spec: createMockGenerationSpec(),
        priority: 1,
        enqueuedAt: Date.now(),
      });

      queue.dequeue();
      queue.dequeue();
      expect(queue.dequeue()).toBeUndefined(); // At limit

      queue.complete("req-1");

      expect(queue.dequeue()?.requestId).toBe("req-3");
    });
  });

  describe("cancel", () => {
    it("should cancel queued request", () => {
      const onCancelled = vi.fn();

      queue.enqueue({
        requestId: "req-1",
        spec: createMockGenerationSpec(),
        priority: 1,
        enqueuedAt: Date.now(),
        onCancelled,
      });

      const result = queue.cancel("req-1");

      expect(result).toBe(true);
      expect(queue.has("req-1")).toBe(false);
      expect(onCancelled).toHaveBeenCalled();
    });

    it("should cancel processing request", () => {
      queue.enqueue({
        requestId: "req-1",
        spec: createMockGenerationSpec(),
        priority: 1,
        enqueuedAt: Date.now(),
      });

      queue.dequeue();

      const result = queue.cancel("req-1");

      expect(result).toBe(true);
      expect(queue.getProcessingCount()).toBe(0);
    });

    it("should return false for non-existent request", () => {
      expect(queue.cancel("non-existent")).toBe(false);
    });
  });

  describe("cancelAll", () => {
    it("should cancel all queued and processing requests", () => {
      const onCancelled1 = vi.fn();
      const onCancelled2 = vi.fn();

      queue.enqueue({
        requestId: "req-1",
        spec: createMockGenerationSpec(),
        priority: 1,
        enqueuedAt: Date.now(),
        onCancelled: onCancelled1,
      });

      queue.enqueue({
        requestId: "req-2",
        spec: createMockGenerationSpec(),
        priority: 1,
        enqueuedAt: Date.now(),
        onCancelled: onCancelled2,
      });

      queue.dequeue(); // Move req-1 to processing

      queue.cancelAll();

      expect(queue.getQueueLength()).toBe(0);
      expect(queue.getProcessingCount()).toBe(0);
      expect(onCancelled2).toHaveBeenCalled(); // Only queued ones get callback
    });
  });

  describe("clear", () => {
    it("should clear without notifying", () => {
      const onCancelled = vi.fn();

      queue.enqueue({
        requestId: "req-1",
        spec: createMockGenerationSpec(),
        priority: 1,
        enqueuedAt: Date.now(),
        onCancelled,
      });

      queue.clear();

      expect(queue.getQueueLength()).toBe(0);
      expect(onCancelled).not.toHaveBeenCalled();
    });
  });

  describe("getPending", () => {
    it("should return copy of queued requests", () => {
      queue.enqueue({
        requestId: "req-1",
        spec: createMockGenerationSpec(),
        priority: 1,
        enqueuedAt: Date.now(),
      });

      const pending = queue.getPending();

      expect(pending).toHaveLength(1);
      expect(pending[0].requestId).toBe("req-1");
    });

    it("should not include processing requests", () => {
      queue.enqueue({
        requestId: "req-1",
        spec: createMockGenerationSpec(),
        priority: 1,
        enqueuedAt: Date.now(),
      });

      queue.dequeue();

      expect(queue.getPending()).toHaveLength(0);
    });
  });
});

// =============================================================================
// HELPER FUNCTION TESTS
// =============================================================================

describe("isResponseStale", () => {
  it("should detect stale when draft text changed", () => {
    const response = createMockLLMResponse();
    const state = createMockWorldState({
      activeComposition: {
        channel: "email",
        threadId: null,
        compositionMode: "new",
        draftText: "Different text",
        cursorPosition: 14,
        selectionRange: null,
        recipientSet: [],
        isGroupThread: false,
        recentMessageIds: [],
        language: "en",
        styleOverride: null,
        referenceTime: Date.now(),
        timeParsingAssumptions: {
          locale: "en-US",
          businessHoursStart: 9,
          businessHoursEnd: 17,
          weekStartsOn: "monday",
        },
      },
    });

    expect(isResponseStale(response, state, "Hello, ")).toBe(true);
  });

  it("should not be stale when draft unchanged", () => {
    const response = createMockLLMResponse();
    const state = createMockWorldState();

    expect(isResponseStale(response, state, "Hello, ")).toBe(false);
  });
});

describe("computeQuickSpecHash", () => {
  it("should compute deterministic hash", () => {
    const state = createMockWorldState();

    const hash1 = computeQuickSpecHash(state);
    const hash2 = computeQuickSpecHash(state);

    expect(hash1).toBe(hash2);
  });

  it("should produce different hash for different state", () => {
    const state1 = createMockWorldState();
    const state2 = createMockWorldState({
      activeComposition: {
        channel: "slack",
        threadId: "thread-123",
        compositionMode: "reply",
        draftText: "Different text",
        cursorPosition: 14,
        selectionRange: null,
        recipientSet: ["contact-1"],
        isGroupThread: false,
        recentMessageIds: [],
        language: "en",
        styleOverride: null,
        referenceTime: Date.now(),
        timeParsingAssumptions: {
          locale: "en-US",
          businessHoursStart: 9,
          businessHoursEnd: 17,
          weekStartsOn: "monday",
        },
      },
    });

    expect(computeQuickSpecHash(state1)).not.toBe(computeQuickSpecHash(state2));
  });

  it("should include quick- prefix", () => {
    const state = createMockWorldState();
    const hash = computeQuickSpecHash(state);

    expect(hash).toMatch(/^quick-/);
  });

  it("should handle empty recipients", () => {
    const state = createMockWorldState();
    const hash = computeQuickSpecHash(state);

    expect(typeof hash).toBe("string");
    expect(hash.length).toBeGreaterThan(0);
  });

  it("should handle recipients in hash", () => {
    const state = createMockWorldState();
    state.recipients.set("contact-1", {
      contactId: "contact-1",
      relationship: {
        responsiveness: "fast",
        reciprocity: "balanced",
        familiarity: "regular",
        conflictHistory: "none",
        confidence: 0.9,
      },
      preferences: {
        brevity: "concise",
        directness: "direct",
        emojiUsage: "rare",
        schedulingStyle: "specific_options",
        confidence: 0.9,
      },
      avgResponseTime: 3600000,
      lastInteraction: Date.now(),
      timezone: "America/New_York",
      activeHours: null,
    });

    const hash = computeQuickSpecHash(state);
    expect(typeof hash).toBe("string");
  });
});

// =============================================================================
// DEBOUNCING BEHAVIOR TESTS
// =============================================================================

describe("Debouncing behavior", () => {
  let controller: RequestController;

  beforeEach(() => {
    vi.useFakeTimers();
    controller = createRequestController({
      minRequestIntervalMs: 150,
      maxConcurrentRequests: 1,
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    controller.reset();
  });

  it("should effectively debounce rapid requests", () => {
    const spec = createMockGenerationSpec();

    // First request goes through
    controller.startRequest("req-1", spec);
    controller.completeRequest("req-1");

    // Rapid subsequent requests should be blocked
    expect(() => controller.startRequest("req-2", spec)).toThrow(/Rate limit/);

    vi.advanceTimersByTime(50);
    expect(() => controller.startRequest("req-3", spec)).toThrow(/Rate limit/);

    vi.advanceTimersByTime(50);
    expect(() => controller.startRequest("req-4", spec)).toThrow(/Rate limit/);

    // After debounce period, should allow
    vi.advanceTimersByTime(60);
    expect(() => controller.startRequest("req-5", spec)).not.toThrow();
  });

  it("should implement natural debounce pattern with cancellation", () => {
    const ctrl = createRequestController({
      minRequestIntervalMs: 0, // No rate limit for this test
      maxConcurrentRequests: 1,
    });
    const spec = createMockGenerationSpec();

    // Simulate typing with request cancellation pattern
    const handle1 = ctrl.startRequest("req-1", spec);
    handle1.cancel(); // User typed more

    const handle2 = ctrl.startRequest("req-2", spec);
    handle2.cancel(); // User typed more

    ctrl.startRequest("req-3", spec);
    // Final request should be active

    expect(ctrl.hasPendingRequest()).toBe(true);
    expect(ctrl.getPendingRequestIds()).toEqual(["req-3"]);
  });
});

// =============================================================================
// INTEGRATION SCENARIOS
// =============================================================================

describe("Integration scenarios", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("should handle typical autocomplete flow", () => {
    const requestController = createRequestController({
      minRequestIntervalMs: 100,
      maxConcurrentRequests: 1,
      staleAfterMs: 3000,
    });
    const regenController = createRegenerationController();

    // User starts typing
    const spec = createMockGenerationSpec();
    requestController.startRequest("req-1", spec, "thread-1");

    // Request is pending
    expect(requestController.hasPendingRequest("thread-1")).toBe(true);

    // Response comes back
    vi.advanceTimersByTime(200);
    const state = createMockWorldState();
    const response = createMockLLMResponse(
      { requestId: "req-1" },
      { requestId: "req-1", specHash: "test-spec-hash" },
    );

    expect(requestController.isResponseStale(response, state)).toBe(false);
    requestController.completeRequest("req-1");

    // User dismisses completion
    regenController.trackDismissal("typing");
    expect(regenController.getConsecutiveDismissals()).toBe(1);

    // After backoff, can regenerate
    vi.advanceTimersByTime(400);
    expect(regenController.shouldRegenerate("typing")).toBe(true);
  });

  it("should handle queue with multiple threads", () => {
    const queue = createRequestQueue(2);
    const spec = createMockGenerationSpec();

    // Queue requests for different threads
    queue.enqueue({
      requestId: "thread1-req1",
      spec,
      threadId: "thread-1",
      priority: 1,
      enqueuedAt: Date.now(),
    });

    queue.enqueue({
      requestId: "thread2-req1",
      spec,
      threadId: "thread-2",
      priority: 2,
      enqueuedAt: Date.now(),
    });

    queue.enqueue({
      requestId: "thread1-req2",
      spec,
      threadId: "thread-1",
      priority: 3,
      enqueuedAt: Date.now(),
    });

    // Higher priority dequeued first
    expect(queue.dequeue()?.requestId).toBe("thread1-req2");
    expect(queue.dequeue()?.requestId).toBe("thread2-req1");

    // Complete one to allow next
    queue.complete("thread1-req2");
    expect(queue.dequeue()?.requestId).toBe("thread1-req1");
  });

  it("should handle controller reset mid-flight", () => {
    const ctrl = createRequestController({
      minRequestIntervalMs: 0,
      maxConcurrentRequests: 3,
    });
    const spec = createMockGenerationSpec();

    const handle1 = ctrl.startRequest("req-1", spec);
    const handle2 = ctrl.startRequest("req-2", spec);

    ctrl.reset();

    // All handles should be aborted
    expect(handle1.abortController.signal.aborted).toBe(true);
    expect(handle2.abortController.signal.aborted).toBe(true);

    // Controller should be clean
    expect(ctrl.hasPendingRequest()).toBe(false);
    expect(ctrl.canRequestNow()).toBe(true);
  });
});
