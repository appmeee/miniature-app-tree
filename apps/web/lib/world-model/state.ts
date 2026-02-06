/**
 * World Model State Management
 *
 * High-level API for getting and updating WorldState. Integrates the event log,
 * state machine, and projection caching to provide fast state access (<10ms target).
 *
 * Architecture:
 * - In-memory cache for active sessions (fastest access)
 * - Database projections for persistence
 * - Event log replay for rebuilding state
 */

import { createHash } from "crypto";
import { prisma } from "@/lib/db/prisma";
import type {
  WorldState,
  WorldEvent,
  CompositionContext,
  RecipientState,
  IntentState,
  ObligationLedger,
  GroundingState,
  ChannelPolicy,
  UserPolicy,
  RiskState,
  UncertaintyState,
  OutcomeModel,
  ContactId,
} from "./types";

// Import types from state-machine to avoid duplication
import type {
  TransitionResult as StateMachineTransitionResult,
  StateEffect,
} from "./state-machine";

// Re-export for consumers that expect these from state.ts
export type { StateEffect };

// =============================================================================
// TYPE DEFINITIONS
// =============================================================================

/**
 * Extended transition result with success/error tracking for the state manager.
 * Extends the base TransitionResult from state-machine with error handling.
 */
export interface TransitionResult extends StateMachineTransitionResult {
  /** Whether the transition was successful */
  success: boolean;
  /** Error message if transition failed */
  error?: string;
}

/**
 * Cached state entry with metadata for TTL and dirty tracking
 */
interface CachedState {
  /** The materialized world state */
  state: WorldState;
  /** ID of the last event applied to this state */
  lastEventId: string;
  /** Timestamp of last access for LRU eviction */
  lastAccessedAt: number;
  /** Whether the state has changes not yet persisted */
  isDirty: boolean;
  /** Timestamp when the state was last persisted */
  lastPersistedAt: number;
}

/**
 * Database projection record
 * Matches the WorldStateProjection Prisma model
 */
interface ProjectionRecord {
  id: string;
  userId: string;
  threadId: string;
  stateVersion: string;
  projectedState: string; // JSON serialized WorldState
  lastEventId: string;
  updatedAt: Date;
}

// =============================================================================
// CACHE CONFIGURATION
// =============================================================================

/** Time-to-live for cached states (5 minutes) */
const CACHE_TTL_MS = 5 * 60 * 1000;

/** Maximum number of states to keep in cache */
const MAX_CACHE_SIZE = 100;

/** Interval for persistence of dirty states (30 seconds) */
const PERSISTENCE_INTERVAL_MS = 30 * 1000;

/** Interval for cache cleanup (1 minute) */
const CLEANUP_INTERVAL_MS = 60 * 1000;

// =============================================================================
// STATE CACHE
// =============================================================================

/** In-memory cache for active sessions */
const activeSessionCache = new Map<string, CachedState>();

/** Timer reference for periodic persistence */
let persistenceTimer: NodeJS.Timeout | null = null;

/** Timer reference for cache cleanup */
let cleanupTimer: NodeJS.Timeout | null = null;

/** Lock for concurrent access control */
const operationLocks = new Map<string, Promise<unknown>>();

// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

/**
 * Generate cache key from user and thread IDs
 */
function getCacheKey(userId: string, threadId: string): string {
  return `${userId}:${threadId}`;
}

/**
 * Acquire a lock for an operation on a specific key
 */
async function withLock<T>(
  key: string,
  operation: () => Promise<T>,
): Promise<T> {
  // Wait for any existing operation on this key
  const existingLock = operationLocks.get(key);
  if (existingLock) {
    await existingLock;
  }

  // Create new lock for this operation
  const lockPromise = operation();
  operationLocks.set(key, lockPromise);

  try {
    const result = await lockPromise;
    return result;
  } finally {
    operationLocks.delete(key);
  }
}

/**
 * Serialize WorldState to JSON, handling Maps
 */
function serializeState(state: WorldState): string {
  return JSON.stringify(state, (_key, value) => {
    if (value instanceof Map) {
      return {
        __type: "Map",
        entries: Array.from(value.entries()),
      };
    }
    return value;
  });
}

/**
 * Deserialize JSON to WorldState, restoring Maps
 */
function deserializeState(json: string): WorldState {
  return JSON.parse(json, (_key, value) => {
    if (value && typeof value === "object" && value.__type === "Map") {
      return new Map(value.entries);
    }
    return value;
  });
}

/**
 * Compute a hash of the state for change detection
 */
export function computeStateHash(state: WorldState): string {
  const serialized = serializeState(state);
  return createHash("sha256").update(serialized).digest("hex").slice(0, 16);
}

/**
 * Get a version string for optimistic concurrency control
 */
export function getStateVersion(state: WorldState): string {
  const cursorPos = state.activeComposition.cursorPosition;
  const openLoopCount = state.obligations.openLoops.length;
  const commitmentCount = state.obligations.commitments.length;
  const recipientCount = state.recipients.size;

  return `v1:${cursorPos}:${openLoopCount}:${commitmentCount}:${recipientCount}`;
}

// =============================================================================
// INITIAL STATE CREATION
// =============================================================================

/**
 * Create the default initial state for a new thread
 */
function createInitialState(userId: string, threadId: string): WorldState {
  const now = Date.now();

  const activeComposition: CompositionContext = {
    channel: "email",
    threadId,
    compositionMode: "new",
    draftText: "",
    cursorPosition: 0,
    selectionRange: null,
    recipientSet: [],
    isGroupThread: false,
    recentMessageIds: [],
    language: "en",
    styleOverride: null,
    referenceTime: now,
    timeParsingAssumptions: {
      locale: "en-US",
      businessHoursStart: 9,
      businessHoursEnd: 17,
      weekStartsOn: "monday",
    },
  };

  const intent: IntentState = {
    detectedGoal: "unknown",
    confidence: 0,
    requiredSlots: [],
    filledSlots: new Map(),
    missingSlots: [],
    goalOwner: "me",
    successCriteria: "",
    supportedActions: [],
  };

  const obligations: ObligationLedger = {
    openLoops: [],
    commitments: [],
  };

  const grounding: GroundingState = {
    entities: [],
    coreferences: new Map(),
  };

  const channelPolicy: ChannelPolicy = {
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
  };

  const userPolicy: UserPolicy = {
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
  };

  const risk: RiskState = {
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
  };

  const uncertainty: UncertaintyState = {
    unknowns: [],
    questionsToResolve: [],
    confidenceByField: new Map(),
    ghostTextEligible: true,
    ghostTextBlockers: [],
  };

  const outcomeModel: OutcomeModel = {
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
  };

  return {
    activeComposition,
    recipients: new Map<ContactId, RecipientState>(),
    intent,
    obligations,
    grounding,
    channelPolicy,
    userPolicy,
    risk,
    uncertainty,
    outcomeModel,
  };
}

// =============================================================================
// EVENT APPLICATION (State Machine Integration)
// =============================================================================

/**
 * Apply a single event to a state
 * This is a simplified state machine - in production, import from ./state-machine
 */
function applyEvent(state: WorldState, event: WorldEvent): TransitionResult {
  const effects: StateEffect[] = [];
  const newState = structuredClone(state);

  // Restore Maps after structuredClone (which converts them to objects)
  newState.recipients = new Map(state.recipients);
  newState.intent.filledSlots = new Map(state.intent.filledSlots);
  newState.grounding.coreferences = new Map(state.grounding.coreferences);
  newState.uncertainty.confidenceByField = new Map(
    state.uncertainty.confidenceByField,
  );

  try {
    switch (event.eventType) {
      case "USER_TYPING": {
        const payload = event.payload as {
          draftText: string;
          cursorPosition: number;
          channel?: string;
        };
        newState.activeComposition.draftText = payload.draftText;
        newState.activeComposition.cursorPosition = payload.cursorPosition;
        if (payload.channel) {
          newState.activeComposition.channel =
            payload.channel as CompositionContext["channel"];
        }
        break;
      }

      case "MESSAGE_RECEIVED": {
        const payload = event.payload as {
          messageId: string;
          senderId: string;
          content: string;
        };
        newState.activeComposition.recentMessageIds = [
          payload.messageId,
          ...newState.activeComposition.recentMessageIds.slice(0, 9),
        ];
        // Trigger recipient state update
        effects.push({
          type: "notify",
          payload: { type: "update_recipient", contactId: payload.senderId },
        });
        break;
      }

      case "MESSAGE_SENT": {
        const payload = event.payload as {
          messageId: string;
          recipientIds: string[];
        };
        newState.activeComposition.recentMessageIds = [
          payload.messageId,
          ...newState.activeComposition.recentMessageIds.slice(0, 9),
        ];
        // Reset draft after sending
        newState.activeComposition.draftText = "";
        newState.activeComposition.cursorPosition = 0;
        break;
      }

      case "INTENT_CLASSIFIED": {
        const payload = event.payload as {
          detectedGoal: IntentState["detectedGoal"];
          confidence: number;
          requiredSlots?: string[];
        };
        newState.intent.detectedGoal = payload.detectedGoal;
        newState.intent.confidence = payload.confidence;
        if (payload.requiredSlots) {
          newState.intent.requiredSlots = payload.requiredSlots;
          newState.intent.missingSlots = payload.requiredSlots.filter(
            (slot) => !newState.intent.filledSlots.has(slot),
          );
        }
        break;
      }

      case "OBLIGATION_DETECTED": {
        const payload = event.payload as {
          id: string;
          description: string;
          owner: "me" | "them" | "shared";
          urgency: "low" | "medium" | "high";
        };
        newState.obligations.openLoops.push({
          id: payload.id,
          description: payload.description,
          owner: payload.owner,
          createdAt: event.timestamp,
          sourceMessageId: event.id,
          urgency: payload.urgency,
          blockingDependencies: [],
          status: "open",
          scope: "thread",
          assignedTo: [],
          confidence: event.confidence ?? 0.8,
        });
        break;
      }

      case "ENTITY_EXTRACTED": {
        const payload = event.payload as {
          surfaceForm: string;
          entityType:
            | "person"
            | "document"
            | "event"
            | "time"
            | "place"
            | "project";
          resolvedTo?: string;
          confidence: number;
        };
        newState.grounding.entities.push({
          surfaceForm: payload.surfaceForm,
          entityType: payload.entityType,
          resolvedTo: payload.resolvedTo ?? null,
          candidates: [],
          confidence: payload.confidence,
          isAmbiguous: !payload.resolvedTo,
        });
        break;
      }

      case "USER_CONFIRMED": {
        const payload = event.payload as {
          confirmationType: string;
          confirmedValue: unknown;
        };
        // Mark relevant uncertainties as resolved
        newState.uncertainty.unknowns = newState.uncertainty.unknowns.filter(
          (u) => u.field !== payload.confirmationType,
        );
        break;
      }

      case "COMPLETION_ACCEPTED": {
        const payload = event.payload as {
          completionText: string;
          finalText?: string;
        };
        const text = payload.finalText ?? payload.completionText;
        newState.activeComposition.draftText += text;
        newState.activeComposition.cursorPosition += text.length;
        break;
      }

      default:
        // Unknown event type - no state change
        break;
    }

    return {
      state: newState,
      effects,
      success: true,
    };
  } catch (error) {
    return {
      state,
      effects: [],
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

/**
 * Apply multiple events to a state in order
 */
function applyEvents(
  state: WorldState,
  events: WorldEvent[],
): TransitionResult {
  let currentState = state;
  const allEffects: StateEffect[] = [];

  for (const event of events) {
    const result = applyEvent(currentState, event);
    if (!result.success) {
      return result;
    }
    currentState = result.state;
    allEffects.push(...result.effects);
  }

  return {
    state: currentState,
    effects: allEffects,
    success: true,
  };
}

// =============================================================================
// PROJECTION MANAGEMENT
// =============================================================================

/**
 * Load projection from database
 */
async function loadProjection(
  userId: string,
  threadId: string,
): Promise<{ state: WorldState; lastEventId: string } | null> {
  try {
    // Use raw query since WorldStateProjection may not be in schema yet
    const result = await prisma.$queryRaw<ProjectionRecord[]>`
      SELECT "id", "userId", "threadId", "stateVersion", "projectedState", "lastEventId", "updatedAt"
      FROM "WorldStateProjection"
      WHERE "userId" = ${userId} AND "threadId" = ${threadId}
      LIMIT 1
    `;

    if (result.length === 0) {
      return null;
    }

    const record = result[0];
    return {
      state: deserializeState(record.projectedState),
      lastEventId: record.lastEventId,
    };
  } catch {
    // Table may not exist yet - return null
    return null;
  }
}

/**
 * Save projection to database
 */
async function saveProjection(
  userId: string,
  threadId: string,
  state: WorldState,
  lastEventId: string,
): Promise<void> {
  const serializedState = serializeState(state);
  const stateVersion = getStateVersion(state);
  const now = new Date();

  try {
    // Use upsert pattern with auto-generated ID on insert
    // The unique constraint on (userId, threadId) handles conflicts
    await prisma.$executeRaw`
      INSERT INTO "WorldStateProjection" ("id", "userId", "threadId", "stateVersion", "projectedState", "lastEventId", "updatedAt")
      VALUES (gen_random_uuid()::text, ${userId}, ${threadId}, ${stateVersion}, ${serializedState}::jsonb, ${lastEventId}, ${now})
      ON CONFLICT ("userId", "threadId")
      DO UPDATE SET
        "stateVersion" = ${stateVersion},
        "projectedState" = ${serializedState}::jsonb,
        "lastEventId" = ${lastEventId},
        "updatedAt" = ${now}
    `;
  } catch {
    // Projection table may not exist - silently fail
    // In production, this should log and alert
  }
}

/**
 * Check if projection is up to date by comparing last event IDs
 */
async function isProjectionCurrent(
  userId: string,
  threadId: string,
  lastEventId: string,
): Promise<boolean> {
  try {
    const result = await prisma.$queryRaw<{ id: string }[]>`
      SELECT "id" FROM "WorldEvent"
      WHERE "userId" = ${userId}
        AND ("threadId" = ${threadId} OR "threadId" IS NULL)
        AND "invalidatedAt" IS NULL
      ORDER BY "timestamp" DESC
      LIMIT 1
    `;

    if (result.length === 0) {
      // No events - projection is current if lastEventId is empty
      return lastEventId === "";
    }

    return result[0].id === lastEventId;
  } catch {
    // Event table may not exist - assume not current
    return false;
  }
}

/**
 * Get new events since the given event ID
 */
async function getEventsSince(
  userId: string,
  threadId: string,
  lastEventId: string,
): Promise<WorldEvent[]> {
  try {
    // Get events after the last known event
    const events = await prisma.$queryRaw<WorldEvent[]>`
      SELECT * FROM "WorldEvent"
      WHERE "userId" = ${userId}
        AND ("threadId" = ${threadId} OR "threadId" IS NULL)
        AND "invalidatedAt" IS NULL
        AND (
          ${lastEventId} = ''
          OR "timestamp" > (
            SELECT "timestamp" FROM "WorldEvent" WHERE "id" = ${lastEventId}
          )
        )
      ORDER BY "timestamp" ASC
    `;

    return events;
  } catch {
    // Event table may not exist
    return [];
  }
}

/**
 * Apply incremental events to update projection
 */
async function updateProjection(
  userId: string,
  threadId: string,
  currentState: WorldState,
  lastEventId: string,
): Promise<WorldState> {
  const newEvents = await getEventsSince(userId, threadId, lastEventId);

  if (newEvents.length === 0) {
    return currentState;
  }

  const result = applyEvents(currentState, newEvents);

  if (!result.success) {
    // If incremental update fails, rebuild from scratch
    return rebuildState(userId, threadId);
  }

  return result.state;
}

// =============================================================================
// CACHE MANAGEMENT
// =============================================================================

/**
 * Remove expired entries from cache
 */
function cleanupCache(): void {
  const now = Date.now();
  const entriesToRemove: string[] = [];

  for (const [key, cached] of activeSessionCache.entries()) {
    if (now - cached.lastAccessedAt > CACHE_TTL_MS) {
      entriesToRemove.push(key);
    }
  }

  // Persist dirty entries before removing
  for (const key of entriesToRemove) {
    const cached = activeSessionCache.get(key);
    if (cached?.isDirty) {
      const [userId, threadId] = key.split(":");
      // Fire and forget persistence
      saveProjection(userId, threadId, cached.state, cached.lastEventId).catch(
        () => {
          // Log error in production
        },
      );
    }
    activeSessionCache.delete(key);
  }

  // LRU eviction if still over limit
  if (activeSessionCache.size > MAX_CACHE_SIZE) {
    const entries = Array.from(activeSessionCache.entries()).sort(
      (a, b) => a[1].lastAccessedAt - b[1].lastAccessedAt,
    );

    const toEvict = entries.slice(0, entries.length - MAX_CACHE_SIZE);
    for (const [key, cached] of toEvict) {
      if (cached.isDirty) {
        const [userId, threadId] = key.split(":");
        saveProjection(
          userId,
          threadId,
          cached.state,
          cached.lastEventId,
        ).catch(() => {});
      }
      activeSessionCache.delete(key);
    }
  }
}

/**
 * Persist all dirty cache entries
 */
async function persistDirtyCaches(): Promise<void> {
  const dirtyEntries: Array<[string, CachedState]> = [];

  for (const [key, cached] of activeSessionCache.entries()) {
    if (cached.isDirty) {
      dirtyEntries.push([key, cached]);
    }
  }

  await Promise.all(
    dirtyEntries.map(async ([key, cached]) => {
      const [userId, threadId] = key.split(":");
      try {
        await saveProjection(
          userId,
          threadId,
          cached.state,
          cached.lastEventId,
        );
        cached.isDirty = false;
        cached.lastPersistedAt = Date.now();
      } catch {
        // Log error in production
      }
    }),
  );
}

// =============================================================================
// PUBLIC API
// =============================================================================

/**
 * Get the current WorldState for a thread.
 *
 * Uses a multi-tier caching strategy:
 * 1. Check in-memory cache
 * 2. Check database projection
 * 3. Rebuild from event log if needed
 *
 * Target latency: <10ms for cached access
 */
export async function getState(
  userId: string,
  threadId: string,
): Promise<WorldState> {
  const cacheKey = getCacheKey(userId, threadId);

  return withLock(cacheKey, async () => {
    // 1. Check in-memory cache
    const cached = activeSessionCache.get(cacheKey);
    if (cached) {
      cached.lastAccessedAt = Date.now();

      // Check for new events to apply incrementally
      const isCurrent = await isProjectionCurrent(
        userId,
        threadId,
        cached.lastEventId,
      );

      if (isCurrent) {
        return cached.state;
      }

      // Apply new events incrementally
      const updatedState = await updateProjection(
        userId,
        threadId,
        cached.state,
        cached.lastEventId,
      );

      const newEvents = await getEventsSince(
        userId,
        threadId,
        cached.lastEventId,
      );
      const lastEvent = newEvents[newEvents.length - 1];

      cached.state = updatedState;
      cached.lastEventId = lastEvent?.id ?? cached.lastEventId;
      cached.isDirty = true;

      return updatedState;
    }

    // 2. Check database projection
    const projection = await loadProjection(userId, threadId);
    if (projection) {
      const isCurrent = await isProjectionCurrent(
        userId,
        threadId,
        projection.lastEventId,
      );

      let state = projection.state;
      let lastEventId = projection.lastEventId;

      if (!isCurrent) {
        // Apply new events incrementally
        state = await updateProjection(
          userId,
          threadId,
          projection.state,
          projection.lastEventId,
        );

        const newEvents = await getEventsSince(
          userId,
          threadId,
          projection.lastEventId,
        );
        const lastEvent = newEvents[newEvents.length - 1];
        lastEventId = lastEvent?.id ?? lastEventId;
      }

      // Cache in memory
      activeSessionCache.set(cacheKey, {
        state,
        lastEventId,
        lastAccessedAt: Date.now(),
        isDirty: !isCurrent,
        lastPersistedAt: Date.now(),
      });

      return state;
    }

    // 3. No projection exists - rebuild from event log or create initial
    const state = await rebuildState(userId, threadId);
    return state;
  });
}

/**
 * Get state without creating one if it doesn't exist.
 * Returns null if no state exists for this thread.
 */
export async function getStateIfExists(
  userId: string,
  threadId: string,
): Promise<WorldState | null> {
  const cacheKey = getCacheKey(userId, threadId);

  // Check cache first
  const cached = activeSessionCache.get(cacheKey);
  if (cached) {
    cached.lastAccessedAt = Date.now();
    return cached.state;
  }

  // Check projection
  const projection = await loadProjection(userId, threadId);
  if (projection) {
    return projection.state;
  }

  // Check if any events exist for this thread
  try {
    const events = await prisma.$queryRaw<{ count: bigint }[]>`
      SELECT COUNT(*) as count FROM "WorldEvent"
      WHERE "userId" = ${userId}
        AND ("threadId" = ${threadId} OR "threadId" IS NULL)
        AND "invalidatedAt" IS NULL
    `;

    if (events.length > 0 && events[0].count > 0n) {
      // Events exist, rebuild state
      return rebuildState(userId, threadId);
    }
  } catch {
    // Event table may not exist
  }

  return null;
}

/**
 * Apply a new event and update state.
 * Returns the updated state and any side effects that should be executed.
 */
export async function applyEventToState(
  userId: string,
  threadId: string,
  event: WorldEvent,
): Promise<TransitionResult> {
  const cacheKey = getCacheKey(userId, threadId);

  return withLock(cacheKey, async () => {
    // Get current state
    const currentState = await getState(userId, threadId);

    // Apply the event
    const result = applyEvent(currentState, event);

    if (!result.success) {
      return result;
    }

    // Update cache
    const cached = activeSessionCache.get(cacheKey);
    if (cached) {
      cached.state = result.state;
      cached.lastEventId = event.id;
      cached.lastAccessedAt = Date.now();
      cached.isDirty = true;
    } else {
      activeSessionCache.set(cacheKey, {
        state: result.state,
        lastEventId: event.id,
        lastAccessedAt: Date.now(),
        isDirty: true,
        lastPersistedAt: 0,
      });
    }

    return result;
  });
}

/**
 * Invalidate cached state for a thread.
 * Forces rebuild on next access.
 */
export function invalidateCache(userId: string, threadId: string): void {
  const cacheKey = getCacheKey(userId, threadId);
  const cached = activeSessionCache.get(cacheKey);

  // Persist if dirty before invalidating
  if (cached?.isDirty) {
    saveProjection(userId, threadId, cached.state, cached.lastEventId).catch(
      () => {},
    );
  }

  activeSessionCache.delete(cacheKey);
}

/**
 * Invalidate all caches for a user.
 */
export function invalidateUserCache(userId: string): void {
  const keysToRemove: string[] = [];

  for (const [key, cached] of activeSessionCache.entries()) {
    if (key.startsWith(`${userId}:`)) {
      keysToRemove.push(key);

      // Persist if dirty
      if (cached.isDirty) {
        const [, threadId] = key.split(":");
        saveProjection(
          userId,
          threadId,
          cached.state,
          cached.lastEventId,
        ).catch(() => {});
      }
    }
  }

  for (const key of keysToRemove) {
    activeSessionCache.delete(key);
  }
}

/**
 * Persist the current cached state to the database projection.
 */
export async function persistProjection(
  userId: string,
  threadId: string,
): Promise<void> {
  const cacheKey = getCacheKey(userId, threadId);
  const cached = activeSessionCache.get(cacheKey);

  if (!cached) {
    return;
  }

  await saveProjection(userId, threadId, cached.state, cached.lastEventId);
  cached.isDirty = false;
  cached.lastPersistedAt = Date.now();
}

/**
 * Rebuild state from event log.
 * Used when projection is stale or missing.
 */
export async function rebuildState(
  userId: string,
  threadId: string,
): Promise<WorldState> {
  const cacheKey = getCacheKey(userId, threadId);

  // Start with initial state
  let state = createInitialState(userId, threadId);
  let lastEventId = "";

  try {
    // Get all valid events for this thread
    const events = await prisma.$queryRaw<WorldEvent[]>`
      SELECT * FROM "WorldEvent"
      WHERE "userId" = ${userId}
        AND ("threadId" = ${threadId} OR "threadId" IS NULL)
        AND "invalidatedAt" IS NULL
      ORDER BY "timestamp" ASC
    `;

    if (events.length > 0) {
      const result = applyEvents(state, events);
      if (result.success) {
        state = result.state;
        lastEventId = events[events.length - 1].id;
      }
    }
  } catch {
    // Event table may not exist - use initial state
  }

  // Cache the rebuilt state
  activeSessionCache.set(cacheKey, {
    state,
    lastEventId,
    lastAccessedAt: Date.now(),
    isDirty: true,
    lastPersistedAt: 0,
  });

  // Persist to database asynchronously
  saveProjection(userId, threadId, state, lastEventId).catch(() => {});

  return state;
}

/**
 * Initialize state management.
 * Call this on application startup to set up periodic tasks.
 */
export function initializeStateManager(): void {
  // Clear any existing timers
  if (persistenceTimer) {
    clearInterval(persistenceTimer);
  }
  if (cleanupTimer) {
    clearInterval(cleanupTimer);
  }

  // Set up periodic persistence of dirty caches
  persistenceTimer = setInterval(() => {
    persistDirtyCaches().catch(() => {});
  }, PERSISTENCE_INTERVAL_MS);

  // Set up periodic cache cleanup
  cleanupTimer = setInterval(() => {
    cleanupCache();
  }, CLEANUP_INTERVAL_MS);

  // Handle process shutdown gracefully
  if (typeof process !== "undefined") {
    const shutdown = async () => {
      await persistDirtyCaches();
      if (persistenceTimer) clearInterval(persistenceTimer);
      if (cleanupTimer) clearInterval(cleanupTimer);
    };

    process.on("beforeExit", shutdown);
    process.on("SIGTERM", () => {
      shutdown().then(() => process.exit(0));
    });
    process.on("SIGINT", () => {
      shutdown().then(() => process.exit(0));
    });
  }
}

/**
 * Shutdown state management gracefully.
 * Persists all dirty caches and clears timers.
 */
export async function shutdownStateManager(): Promise<void> {
  await persistDirtyCaches();

  if (persistenceTimer) {
    clearInterval(persistenceTimer);
    persistenceTimer = null;
  }

  if (cleanupTimer) {
    clearInterval(cleanupTimer);
    cleanupTimer = null;
  }

  activeSessionCache.clear();
}

/**
 * Get cache statistics for monitoring.
 */
export function getCacheStats(): {
  size: number;
  dirtyCount: number;
  oldestAccessedAt: number | null;
} {
  let dirtyCount = 0;
  let oldestAccessedAt: number | null = null;

  for (const cached of activeSessionCache.values()) {
    if (cached.isDirty) {
      dirtyCount++;
    }
    if (oldestAccessedAt === null || cached.lastAccessedAt < oldestAccessedAt) {
      oldestAccessedAt = cached.lastAccessedAt;
    }
  }

  return {
    size: activeSessionCache.size,
    dirtyCount,
    oldestAccessedAt,
  };
}
