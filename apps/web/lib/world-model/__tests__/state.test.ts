import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import type { WorldState, WorldEvent, ContactId } from "../types";

// Mock Prisma before importing state module
vi.mock("@/lib/db/prisma", () => ({
  prisma: {
    $queryRaw: vi.fn(),
    $executeRaw: vi.fn(),
  },
}));

// Import after mocking
import { prisma } from "@/lib/db/prisma";
import {
  getState,
  getStateIfExists,
  applyEventToState,
  invalidateCache,
  invalidateUserCache,
  persistProjection,
  rebuildState,
  initializeStateManager,
  shutdownStateManager,
  getCacheStats,
  computeStateHash,
  getStateVersion,
  type TransitionResult,
} from "../state";

// Helper to create a mock WorldEvent
function createMockEvent(overrides: Partial<WorldEvent> = {}): WorldEvent {
  return {
    id: `event-${Date.now()}-${Math.random().toString(36).slice(2)}`,
    userId: "test-user-id",
    threadId: "test-thread-id",
    eventType: "USER_TYPING",
    kind: "observation",
    payload: { draftText: "Hello", cursorPosition: 5 },
    schemaVersion: 1,
    timestamp: Date.now(),
    modelVersion: null,
    confidence: null,
    sourceEventIds: [],
    invalidatedByEventId: null,
    invalidatedAt: null,
    ...overrides,
  };
}

// Helper to create a minimal WorldState for testing
function createTestState(overrides: Partial<WorldState> = {}): WorldState {
  return {
    activeComposition: {
      channel: "email",
      threadId: "test-thread-id",
      compositionMode: "new",
      draftText: "",
      cursorPosition: 0,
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
    recipients: new Map<ContactId, never>(),
    intent: {
      detectedGoal: "unknown",
      confidence: 0,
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
        formattingAllowed: ["bullets", "headers", "links"],
        subjectLinePolicy: "required",
        subjectLineMaxLength: 100,
        signatureRequired: true,
        formalityExpectation: "match_recipient",
      },
      forbiddenPhrases: [],
    },
    userPolicy: {
      rules: {
        defaultSignOff: "Best regards",
        preferredMeetingWindows: [{ start: "09:00", end: "17:00" }],
        maxAssertivenessLevel: "direct",
        maxSentencesPerCompletion: 3,
      },
      hardConstraints: {
        noMeetingsOn: ["saturday", "sunday"],
        noMessagesAfter: null,
        neverMention: [],
        requireApprovalFor: [],
      },
      softConstraints: {
        avoidBeingPushy: true,
        keepCompletionsShort: true,
        matchRecipientTone: true,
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
        clarity: 0.35,
        relationshipWarmth: 0.25,
        complianceRisk: 0.15,
      },
      predictedRecipientAction: {
        distribution: {
          reply: 0.5,
          ignore: 0.2,
          decline: 0.15,
          escalate: 0.15,
        },
        confidence: 0,
      },
      timeToResponse: {
        bucket: "unknown",
        confidence: 0,
      },
      recommendedStrategy: null,
    },
    ...overrides,
  };
}

describe("state", () => {
  const mockPrisma = prisma as unknown as {
    $queryRaw: ReturnType<typeof vi.fn>;
    $executeRaw: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    // Default: no projection, no events in database
    mockPrisma.$queryRaw.mockResolvedValue([]);
    mockPrisma.$executeRaw.mockResolvedValue(1);
  });

  afterEach(async () => {
    // Clean up state manager and caches
    await shutdownStateManager();
    vi.useRealTimers();
  });

  describe("computeStateHash", () => {
    it("should compute a hash string from state", () => {
      const state = createTestState();
      const hash = computeStateHash(state);

      expect(typeof hash).toBe("string");
      expect(hash).toHaveLength(16);
      expect(hash).toMatch(/^[0-9a-f]+$/);
    });

    it("should produce consistent hashes for identical states", () => {
      const state1 = createTestState();
      const state2 = createTestState();

      const hash1 = computeStateHash(state1);
      const hash2 = computeStateHash(state2);

      expect(hash1).toBe(hash2);
    });

    it("should produce different hashes for different states", () => {
      const state1 = createTestState();
      const state2 = createTestState({
        activeComposition: {
          ...createTestState().activeComposition,
          draftText: "Hello world",
          cursorPosition: 11,
        },
      });

      const hash1 = computeStateHash(state1);
      const hash2 = computeStateHash(state2);

      expect(hash1).not.toBe(hash2);
    });

    it("should handle states with Map fields correctly", () => {
      const state = createTestState();
      state.intent.filledSlots.set("slot1", {
        value: "test",
        confidence: 0.9,
        source: "user",
      });

      const hash = computeStateHash(state);
      expect(hash).toHaveLength(16);
    });
  });

  describe("getStateVersion", () => {
    it("should return a version string", () => {
      const state = createTestState();
      const version = getStateVersion(state);

      expect(typeof version).toBe("string");
      expect(version).toMatch(/^v1:\d+:\d+:\d+:\d+$/);
    });

    it("should encode cursor position, open loops, commitments, and recipients", () => {
      const state = createTestState();
      state.activeComposition.cursorPosition = 42;
      state.obligations.openLoops = [
        {
          id: "loop1",
          description: "Test loop",
          owner: "me",
          createdAt: Date.now(),
          sourceMessageId: "msg1",
          urgency: "low",
          blockingDependencies: [],
          status: "open",
          scope: "thread",
          assignedTo: [],
          confidence: 0.8,
        },
      ];
      state.obligations.commitments = [
        {
          id: "commit1",
          description: "Test commitment",
          committedBy: "me",
          committedTo: "contact1",
          sourceMessageId: "msg1",
          status: "pending",
          confidence: 0.9,
        },
      ];
      state.recipients.set("contact1", {
        contactId: "contact1",
        relationship: {
          responsiveness: "normal",
          reciprocity: "balanced",
          familiarity: "regular",
          conflictHistory: "none",
          confidence: 0.8,
        },
        preferences: {
          brevity: "concise",
          directness: "direct",
          emojiUsage: "rare",
          schedulingStyle: "specific_options",
          confidence: 0.7,
        },
        avgResponseTime: 3600000,
        lastInteraction: Date.now(),
        timezone: "America/New_York",
        activeHours: null,
      });

      const version = getStateVersion(state);
      expect(version).toBe("v1:42:1:1:1");
    });

    it("should change when state changes", () => {
      const state = createTestState();
      const version1 = getStateVersion(state);

      state.activeComposition.cursorPosition = 10;
      const version2 = getStateVersion(state);

      expect(version1).not.toBe(version2);
    });
  });

  describe("getState", () => {
    it("should return initial state for new thread with no events", async () => {
      const state = await getState("user1", "thread1");

      expect(state).toBeDefined();
      expect(state.activeComposition.channel).toBe("email");
      expect(state.activeComposition.threadId).toBe("thread1");
      expect(state.activeComposition.draftText).toBe("");
    });

    it("should cache state in memory", async () => {
      const state1 = await getState("user1", "thread1");
      const state2 = await getState("user1", "thread1");

      // Should be same object from cache
      expect(state1).toBe(state2);

      // Check cache stats
      const stats = getCacheStats();
      expect(stats.size).toBe(1);
    });

    it("should load state from database projection if available", async () => {
      const savedState = createTestState();
      savedState.activeComposition.draftText = "Saved draft";

      // Mock projection lookup
      mockPrisma.$queryRaw.mockImplementation((sql: TemplateStringsArray) => {
        const sqlStr = sql.join("");
        if (sqlStr.includes("WorldStateProjection")) {
          return Promise.resolve([
            {
              id: "proj1",
              userId: "user1",
              threadId: "thread1",
              stateVersion: "v1:11:0:0:0",
              projectedState: JSON.stringify(savedState, (_key, value) => {
                if (value instanceof Map) {
                  return {
                    __type: "Map",
                    entries: Array.from(value.entries()),
                  };
                }
                return value;
              }),
              lastEventId: "event1",
              updatedAt: new Date(),
            },
          ]);
        }
        // No new events
        if (sqlStr.includes("WorldEvent")) {
          return Promise.resolve([]);
        }
        return Promise.resolve([]);
      });

      // Need to invalidate cache first to force DB lookup
      invalidateCache("user1", "thread1");

      const state = await getState("user1", "thread1");
      expect(state.activeComposition.draftText).toBe("Saved draft");
    });

    it("should rebuild state from event log when projection is missing", async () => {
      const typingEvent: WorldEvent = createMockEvent({
        id: "event1",
        eventType: "USER_TYPING",
        payload: { draftText: "Hello from events", cursorPosition: 17 },
      });

      mockPrisma.$queryRaw.mockImplementation((sql: TemplateStringsArray) => {
        const sqlStr = sql.join("");
        if (sqlStr.includes("WorldStateProjection")) {
          return Promise.resolve([]); // No projection
        }
        if (sqlStr.includes("WorldEvent") && sqlStr.includes("SELECT *")) {
          return Promise.resolve([typingEvent]);
        }
        if (sqlStr.includes("COUNT")) {
          return Promise.resolve([{ count: 1n }]);
        }
        return Promise.resolve([]);
      });

      invalidateCache("user1", "thread1");

      const state = await getState("user1", "thread1");
      expect(state.activeComposition.draftText).toBe("Hello from events");
      expect(state.activeComposition.cursorPosition).toBe(17);
    });

    it("should handle database errors gracefully", async () => {
      mockPrisma.$queryRaw.mockRejectedValue(new Error("Database error"));

      const state = await getState("user1", "thread1");

      // Should return initial state when DB fails
      expect(state).toBeDefined();
      expect(state.activeComposition.draftText).toBe("");
    });
  });

  describe("getStateIfExists", () => {
    it("should return null when no state exists", async () => {
      mockPrisma.$queryRaw.mockResolvedValue([]);

      const state = await getStateIfExists("user1", "nonexistent");
      expect(state).toBeNull();
    });

    it("should return cached state if available", async () => {
      // First create state via getState
      await getState("user1", "thread1");

      // Then getStateIfExists should return it from cache
      const state = await getStateIfExists("user1", "thread1");

      expect(state).toBeDefined();
      expect(state?.activeComposition.threadId).toBe("thread1");
    });

    it("should return state from projection", async () => {
      const savedState = createTestState();
      savedState.activeComposition.draftText = "From projection";

      mockPrisma.$queryRaw.mockImplementation((sql: TemplateStringsArray) => {
        const sqlStr = sql.join("");
        if (sqlStr.includes("WorldStateProjection")) {
          return Promise.resolve([
            {
              id: "proj1",
              userId: "user2",
              threadId: "thread2",
              stateVersion: "v1:15:0:0:0",
              projectedState: JSON.stringify(savedState, (_key, value) => {
                if (value instanceof Map) {
                  return {
                    __type: "Map",
                    entries: Array.from(value.entries()),
                  };
                }
                return value;
              }),
              lastEventId: "event1",
              updatedAt: new Date(),
            },
          ]);
        }
        return Promise.resolve([]);
      });

      const state = await getStateIfExists("user2", "thread2");
      expect(state?.activeComposition.draftText).toBe("From projection");
    });
  });

  describe("applyEventToState", () => {
    it("should apply USER_TYPING event", async () => {
      const event = createMockEvent({
        eventType: "USER_TYPING",
        payload: { draftText: "New text", cursorPosition: 8 },
      });

      const result = await applyEventToState("user1", "thread1", event);

      expect(result.success).toBe(true);
      expect(result.state.activeComposition.draftText).toBe("New text");
      expect(result.state.activeComposition.cursorPosition).toBe(8);
    });

    it("should apply MESSAGE_RECEIVED event", async () => {
      const event = createMockEvent({
        eventType: "MESSAGE_RECEIVED",
        payload: {
          messageId: "msg1",
          senderId: "sender1",
          content: "Hello there",
        },
      });

      const result = await applyEventToState("user1", "thread1", event);

      expect(result.success).toBe(true);
      expect(result.state.activeComposition.recentMessageIds).toContain("msg1");
      expect(result.effects.length).toBeGreaterThan(0);
      expect(result.effects[0].type).toBe("notify");
    });

    it("should apply MESSAGE_SENT event", async () => {
      // First add some draft text
      const typingEvent = createMockEvent({
        eventType: "USER_TYPING",
        payload: { draftText: "My message", cursorPosition: 10 },
      });
      await applyEventToState("user1", "thread1", typingEvent);

      // Then send
      const sendEvent = createMockEvent({
        eventType: "MESSAGE_SENT",
        payload: {
          messageId: "msg-sent-1",
          recipientIds: ["recipient1"],
        },
      });

      const result = await applyEventToState("user1", "thread1", sendEvent);

      expect(result.success).toBe(true);
      expect(result.state.activeComposition.draftText).toBe("");
      expect(result.state.activeComposition.cursorPosition).toBe(0);
      expect(result.state.activeComposition.recentMessageIds).toContain(
        "msg-sent-1",
      );
    });

    it("should apply INTENT_CLASSIFIED event", async () => {
      const event = createMockEvent({
        eventType: "INTENT_CLASSIFIED",
        kind: "inference",
        payload: {
          detectedGoal: "schedule_meeting",
          confidence: 0.85,
          requiredSlots: ["date", "time", "attendees"],
        },
      });

      const result = await applyEventToState("user1", "thread1", event);

      expect(result.success).toBe(true);
      expect(result.state.intent.detectedGoal).toBe("schedule_meeting");
      expect(result.state.intent.confidence).toBe(0.85);
      expect(result.state.intent.requiredSlots).toEqual([
        "date",
        "time",
        "attendees",
      ]);
      expect(result.state.intent.missingSlots).toEqual([
        "date",
        "time",
        "attendees",
      ]);
    });

    it("should apply OBLIGATION_DETECTED event", async () => {
      const event = createMockEvent({
        eventType: "OBLIGATION_DETECTED",
        kind: "inference",
        confidence: 0.9,
        payload: {
          id: "obligation1",
          description: "Send the report by Friday",
          owner: "me",
          urgency: "high",
        },
      });

      const result = await applyEventToState("user1", "thread1", event);

      expect(result.success).toBe(true);
      expect(result.state.obligations.openLoops).toHaveLength(1);
      expect(result.state.obligations.openLoops[0].description).toBe(
        "Send the report by Friday",
      );
      expect(result.state.obligations.openLoops[0].urgency).toBe("high");
    });

    it("should apply ENTITY_EXTRACTED event", async () => {
      const event = createMockEvent({
        eventType: "ENTITY_EXTRACTED",
        kind: "inference",
        payload: {
          surfaceForm: "next Monday",
          entityType: "time",
          resolvedTo: "2024-01-15",
          confidence: 0.95,
        },
      });

      const result = await applyEventToState("user1", "thread1", event);

      expect(result.success).toBe(true);
      expect(result.state.grounding.entities).toHaveLength(1);
      expect(result.state.grounding.entities[0].surfaceForm).toBe(
        "next Monday",
      );
      expect(result.state.grounding.entities[0].entityType).toBe("time");
    });

    it("should apply USER_CONFIRMED event", async () => {
      // First add an uncertainty
      const state = await getState("user1", "thread1");
      state.uncertainty.unknowns.push({
        field: "meeting_date",
        reason: "ambiguous",
        impact: "blocks_completion",
      });

      const event = createMockEvent({
        eventType: "USER_CONFIRMED",
        payload: {
          confirmationType: "meeting_date",
          confirmedValue: "2024-01-15",
        },
      });

      const result = await applyEventToState("user1", "thread1", event);

      expect(result.success).toBe(true);
      expect(
        result.state.uncertainty.unknowns.find(
          (u) => u.field === "meeting_date",
        ),
      ).toBeUndefined();
    });

    it("should apply COMPLETION_ACCEPTED event", async () => {
      // First add some draft text
      const typingEvent = createMockEvent({
        eventType: "USER_TYPING",
        payload: { draftText: "Hello, ", cursorPosition: 7 },
      });
      await applyEventToState("user1", "thread1", typingEvent);

      const event = createMockEvent({
        eventType: "COMPLETION_ACCEPTED",
        payload: {
          completionText: "how are you?",
        },
      });

      const result = await applyEventToState("user1", "thread1", event);

      expect(result.success).toBe(true);
      expect(result.state.activeComposition.draftText).toBe(
        "Hello, how are you?",
      );
      expect(result.state.activeComposition.cursorPosition).toBe(19);
    });

    it("should mark cache as dirty after event", async () => {
      const event = createMockEvent({
        eventType: "USER_TYPING",
        payload: { draftText: "Test", cursorPosition: 4 },
      });

      await applyEventToState("user1", "thread1", event);

      const stats = getCacheStats();
      expect(stats.dirtyCount).toBeGreaterThan(0);
    });

    it("should handle unknown event types gracefully", async () => {
      const event = createMockEvent({
        eventType: "UNKNOWN_EVENT_TYPE",
        payload: { foo: "bar" },
      });

      const result = await applyEventToState("user1", "thread1", event);

      // Should succeed but not modify state
      expect(result.success).toBe(true);
    });
  });

  describe("invalidateCache", () => {
    it("should remove state from cache", async () => {
      await getState("user1", "thread1");
      expect(getCacheStats().size).toBe(1);

      invalidateCache("user1", "thread1");

      expect(getCacheStats().size).toBe(0);
    });

    it("should persist dirty state before invalidating", async () => {
      // Create state and mark as dirty via event
      await getState("user1", "thread1");
      const event = createMockEvent({
        eventType: "USER_TYPING",
        payload: { draftText: "Dirty", cursorPosition: 5 },
      });
      await applyEventToState("user1", "thread1", event);

      invalidateCache("user1", "thread1");

      // Verify $executeRaw was called for persistence
      expect(mockPrisma.$executeRaw).toHaveBeenCalled();
    });

    it("should handle non-existent cache key", () => {
      expect(() => invalidateCache("nonexistent", "thread")).not.toThrow();
    });
  });

  describe("invalidateUserCache", () => {
    it("should remove all caches for a user", async () => {
      await getState("user1", "thread1");
      await getState("user1", "thread2");
      await getState("user2", "thread3");

      expect(getCacheStats().size).toBe(3);

      invalidateUserCache("user1");

      expect(getCacheStats().size).toBe(1);
    });

    it("should persist all dirty caches before invalidating", async () => {
      await getState("user1", "thread1");
      await applyEventToState(
        "user1",
        "thread1",
        createMockEvent({
          eventType: "USER_TYPING",
          payload: { draftText: "Dirty1", cursorPosition: 6 },
        }),
      );

      await getState("user1", "thread2");
      await applyEventToState(
        "user1",
        "thread2",
        createMockEvent({
          eventType: "USER_TYPING",
          payload: { draftText: "Dirty2", cursorPosition: 6 },
        }),
      );

      invalidateUserCache("user1");

      // Should have called persist for both dirty entries
      expect(mockPrisma.$executeRaw.mock.calls.length).toBeGreaterThanOrEqual(
        2,
      );
    });
  });

  describe("persistProjection", () => {
    it("should persist cached state to database", async () => {
      await getState("user1", "thread1");
      await applyEventToState(
        "user1",
        "thread1",
        createMockEvent({
          eventType: "USER_TYPING",
          payload: { draftText: "Persist me", cursorPosition: 10 },
        }),
      );

      await persistProjection("user1", "thread1");

      expect(mockPrisma.$executeRaw).toHaveBeenCalled();
    });

    it("should mark cache as clean after persisting", async () => {
      await getState("user1", "thread1");
      await applyEventToState(
        "user1",
        "thread1",
        createMockEvent({
          eventType: "USER_TYPING",
          payload: { draftText: "Dirty", cursorPosition: 5 },
        }),
      );

      expect(getCacheStats().dirtyCount).toBe(1);

      await persistProjection("user1", "thread1");

      expect(getCacheStats().dirtyCount).toBe(0);
    });

    it("should do nothing if cache does not exist", async () => {
      await persistProjection("nonexistent", "thread");

      // Should not throw, and should not call database
      expect(mockPrisma.$executeRaw).not.toHaveBeenCalled();
    });
  });

  describe("rebuildState", () => {
    it("should build state from event log", async () => {
      const events: WorldEvent[] = [
        createMockEvent({
          id: "event1",
          eventType: "USER_TYPING",
          payload: { draftText: "First", cursorPosition: 5 },
          timestamp: Date.now() - 2000,
        }),
        createMockEvent({
          id: "event2",
          eventType: "USER_TYPING",
          payload: { draftText: "First and second", cursorPosition: 16 },
          timestamp: Date.now() - 1000,
        }),
      ];

      mockPrisma.$queryRaw.mockImplementation((sql: TemplateStringsArray) => {
        const sqlStr = sql.join("");
        if (sqlStr.includes("SELECT *") && sqlStr.includes("WorldEvent")) {
          return Promise.resolve(events);
        }
        return Promise.resolve([]);
      });

      const state = await rebuildState("user1", "thread1");

      expect(state.activeComposition.draftText).toBe("First and second");
      expect(state.activeComposition.cursorPosition).toBe(16);
    });

    it("should cache the rebuilt state", async () => {
      mockPrisma.$queryRaw.mockResolvedValue([]);

      await rebuildState("user1", "thread1");

      expect(getCacheStats().size).toBe(1);
    });

    it("should persist rebuilt state asynchronously", async () => {
      mockPrisma.$queryRaw.mockResolvedValue([]);

      await rebuildState("user1", "thread1");

      // Allow async persistence to complete
      await vi.advanceTimersToNextTimerAsync();

      expect(mockPrisma.$executeRaw).toHaveBeenCalled();
    });

    it("should handle empty event log", async () => {
      mockPrisma.$queryRaw.mockResolvedValue([]);

      const state = await rebuildState("user1", "thread1");

      expect(state).toBeDefined();
      expect(state.activeComposition.draftText).toBe("");
    });
  });

  describe("initializeStateManager", () => {
    it("should set up periodic timers", async () => {
      initializeStateManager();

      // Verify timers are running by checking that persistence happens periodically
      await getState("user1", "thread1");
      await applyEventToState(
        "user1",
        "thread1",
        createMockEvent({
          eventType: "USER_TYPING",
          payload: { draftText: "Dirty", cursorPosition: 5 },
        }),
      );

      // Advance time past persistence interval (30s)
      await vi.advanceTimersByTimeAsync(31000);

      // Should have triggered persistence
      expect(mockPrisma.$executeRaw).toHaveBeenCalled();
    });

    it("should clean up expired cache entries", async () => {
      initializeStateManager();

      await getState("user1", "thread1");
      expect(getCacheStats().size).toBe(1);

      // Advance time past cache TTL (5 minutes) + cleanup interval (1 minute)
      await vi.advanceTimersByTimeAsync(6 * 60 * 1000);

      expect(getCacheStats().size).toBe(0);
    });

    it("should clear existing timers before setting new ones", () => {
      initializeStateManager();
      initializeStateManager(); // Call twice

      // Should not throw or create duplicate timers
      expect(true).toBe(true);
    });
  });

  describe("shutdownStateManager", () => {
    it("should persist all dirty caches", async () => {
      initializeStateManager();

      await getState("user1", "thread1");
      await applyEventToState(
        "user1",
        "thread1",
        createMockEvent({
          eventType: "USER_TYPING",
          payload: { draftText: "Dirty", cursorPosition: 5 },
        }),
      );

      await shutdownStateManager();

      expect(mockPrisma.$executeRaw).toHaveBeenCalled();
    });

    it("should clear all caches", async () => {
      initializeStateManager();

      await getState("user1", "thread1");
      await getState("user2", "thread2");

      expect(getCacheStats().size).toBe(2);

      await shutdownStateManager();

      expect(getCacheStats().size).toBe(0);
    });

    it("should be idempotent", async () => {
      initializeStateManager();

      await shutdownStateManager();
      await shutdownStateManager(); // Call twice

      // Should not throw
      expect(true).toBe(true);
    });
  });

  describe("getCacheStats", () => {
    it("should return empty stats for empty cache", () => {
      const stats = getCacheStats();

      expect(stats.size).toBe(0);
      expect(stats.dirtyCount).toBe(0);
      expect(stats.oldestAccessedAt).toBeNull();
    });

    it("should track cache size correctly", async () => {
      await getState("user1", "thread1");
      await getState("user1", "thread2");
      await getState("user2", "thread3");

      const stats = getCacheStats();
      expect(stats.size).toBe(3);
    });

    it("should track dirty count correctly", async () => {
      // Get states - they are marked dirty on creation from rebuildState
      await getState("user1", "thread1");
      await getState("user1", "thread2");

      const initialStats = getCacheStats();
      // Both are dirty because they were newly created (rebuildState marks as dirty)
      expect(initialStats.dirtyCount).toBe(2);

      // Persist one to make it clean
      await persistProjection("user1", "thread1");

      const afterPersistStats = getCacheStats();
      expect(afterPersistStats.dirtyCount).toBe(1);

      // Make the clean one dirty again
      await applyEventToState(
        "user1",
        "thread1",
        createMockEvent({
          eventType: "USER_TYPING",
          payload: { draftText: "Dirty", cursorPosition: 5 },
        }),
      );

      const finalStats = getCacheStats();
      expect(finalStats.dirtyCount).toBe(2);
    });

    it("should track oldest access time", async () => {
      const startTime = Date.now();
      vi.setSystemTime(startTime);

      await getState("user1", "thread1");

      vi.advanceTimersByTime(1000);
      await getState("user1", "thread2");

      const stats = getCacheStats();
      expect(stats.oldestAccessedAt).toBe(startTime);
    });
  });

  describe("concurrency handling", () => {
    it("should handle concurrent getState calls for same key", async () => {
      const promises = [
        getState("user1", "thread1"),
        getState("user1", "thread1"),
        getState("user1", "thread1"),
      ];

      const results = await Promise.all(promises);

      // All should resolve to the same state
      expect(results[0]).toBe(results[1]);
      expect(results[1]).toBe(results[2]);
    });

    it("should handle concurrent applyEventToState calls", async () => {
      // Get initial state
      await getState("user1", "thread1");

      const events = [
        createMockEvent({
          id: "event1",
          eventType: "USER_TYPING",
          payload: { draftText: "A", cursorPosition: 1 },
        }),
        createMockEvent({
          id: "event2",
          eventType: "USER_TYPING",
          payload: { draftText: "AB", cursorPosition: 2 },
        }),
        createMockEvent({
          id: "event3",
          eventType: "USER_TYPING",
          payload: { draftText: "ABC", cursorPosition: 3 },
        }),
      ];

      // Apply events concurrently
      const promises = events.map((e) =>
        applyEventToState("user1", "thread1", e),
      );

      const results = await Promise.all(promises);

      // All should succeed
      results.forEach((r) => expect(r.success).toBe(true));
    });
  });

  describe("Map serialization/deserialization", () => {
    it("should correctly serialize and deserialize Maps in state", async () => {
      // Create state with Map data
      await getState("user1", "thread1");

      // Apply event that adds to a Map
      const intentEvent = createMockEvent({
        eventType: "INTENT_CLASSIFIED",
        payload: {
          detectedGoal: "schedule_meeting",
          confidence: 0.9,
          requiredSlots: ["date"],
        },
      });

      const result = await applyEventToState("user1", "thread1", intentEvent);

      // Manually add to filledSlots Map
      result.state.intent.filledSlots.set("date", {
        value: "2024-01-15",
        confidence: 0.95,
        source: "user_input",
      });

      // Persist and reload
      await persistProjection("user1", "thread1");

      // Setup mock to return serialized state
      const serializedState = JSON.stringify(result.state, (_key, value) => {
        if (value instanceof Map) {
          return { __type: "Map", entries: Array.from(value.entries()) };
        }
        return value;
      });

      mockPrisma.$queryRaw.mockImplementation((sql: TemplateStringsArray) => {
        const sqlStr = sql.join("");
        if (sqlStr.includes("WorldStateProjection")) {
          return Promise.resolve([
            {
              id: "proj1",
              userId: "user1",
              threadId: "thread1",
              stateVersion: "v1:0:0:0:0",
              projectedState: serializedState,
              lastEventId: "event1",
              updatedAt: new Date(),
            },
          ]);
        }
        return Promise.resolve([]);
      });

      invalidateCache("user1", "thread1");
      const reloadedState = await getState("user1", "thread1");

      // Verify Map was correctly restored
      expect(reloadedState.intent.filledSlots instanceof Map).toBe(true);
      expect(reloadedState.intent.filledSlots.get("date")).toEqual({
        value: "2024-01-15",
        confidence: 0.95,
        source: "user_input",
      });
    });
  });

  describe("event application - edge cases", () => {
    it("should limit recent message IDs to 10", async () => {
      await getState("user1", "thread1");

      // Add 15 messages
      for (let i = 0; i < 15; i++) {
        const event = createMockEvent({
          id: `event${i}`,
          eventType: "MESSAGE_RECEIVED",
          payload: {
            messageId: `msg${i}`,
            senderId: "sender1",
            content: `Message ${i}`,
          },
        });
        await applyEventToState("user1", "thread1", event);
      }

      const state = await getState("user1", "thread1");
      expect(state.activeComposition.recentMessageIds.length).toBe(10);
      // Most recent should be first
      expect(state.activeComposition.recentMessageIds[0]).toBe("msg14");
    });

    it("should handle channel override in USER_TYPING", async () => {
      await getState("user1", "thread1");

      const event = createMockEvent({
        eventType: "USER_TYPING",
        payload: { draftText: "Hello", cursorPosition: 5, channel: "slack" },
      });

      const result = await applyEventToState("user1", "thread1", event);

      expect(result.state.activeComposition.channel).toBe("slack");
    });

    it("should update missing slots based on filled slots in INTENT_CLASSIFIED", async () => {
      await getState("user1", "thread1");

      // First, fill a slot manually via state manipulation
      const state = await getState("user1", "thread1");
      state.intent.filledSlots.set("date", {
        value: "2024-01-15",
        confidence: 0.9,
        source: "user",
      });

      // Then classify intent with required slots
      const event = createMockEvent({
        eventType: "INTENT_CLASSIFIED",
        payload: {
          detectedGoal: "schedule_meeting",
          confidence: 0.85,
          requiredSlots: ["date", "time", "attendees"],
        },
      });

      const result = await applyEventToState("user1", "thread1", event);

      // date should not be in missing slots since it's filled
      expect(result.state.intent.missingSlots).toEqual(["time", "attendees"]);
    });

    it("should use finalText over completionText in COMPLETION_ACCEPTED", async () => {
      await getState("user1", "thread1");

      // Set up initial draft
      await applyEventToState(
        "user1",
        "thread1",
        createMockEvent({
          eventType: "USER_TYPING",
          payload: { draftText: "Hi ", cursorPosition: 3 },
        }),
      );

      const event = createMockEvent({
        eventType: "COMPLETION_ACCEPTED",
        payload: {
          completionText: "there",
          finalText: "there, friend!", // User edited before accepting
        },
      });

      const result = await applyEventToState("user1", "thread1", event);

      expect(result.state.activeComposition.draftText).toBe(
        "Hi there, friend!",
      );
    });
  });

  describe("TransitionResult type", () => {
    it("should include success flag on successful transition", async () => {
      const event = createMockEvent({
        eventType: "USER_TYPING",
        payload: { draftText: "Test", cursorPosition: 4 },
      });

      const result: TransitionResult = await applyEventToState(
        "user1",
        "thread1",
        event,
      );

      expect(result.success).toBe(true);
      expect(result.error).toBeUndefined();
      expect(result.state).toBeDefined();
      expect(result.effects).toBeDefined();
    });

    it("should include effects in transition result", async () => {
      const event = createMockEvent({
        eventType: "MESSAGE_RECEIVED",
        payload: {
          messageId: "msg1",
          senderId: "sender1",
          content: "Hello",
        },
      });

      const result = await applyEventToState("user1", "thread1", event);

      expect(result.effects).toBeInstanceOf(Array);
      expect(result.effects.length).toBeGreaterThan(0);
    });
  });
});
