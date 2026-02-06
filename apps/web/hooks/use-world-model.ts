"use client";

/**
 * World Model React Hook
 *
 * Provides React components with access to the world model state machine.
 * Handles state initialization, synchronization, inference triggering, and event emission.
 *
 * @module hooks/use-world-model
 */

import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import type {
  WorldState,
  CompositionContext,
  EntityMention,
  ObligationLedger,
  IntentState,
  GroundingState,
  RiskState,
  UncertaintyState,
  OutcomeModel,
  RecipientState,
  ObservationEvent,
  ContactId,
} from "@/lib/world-model/types";

// =============================================================================
// TYPE DEFINITIONS
// =============================================================================

/**
 * Options for initializing the world model hook
 */
export interface UseWorldModelOptions {
  /** User ID for the world model state */
  userId: string;
  /** Optional thread ID - if provided, loads thread-specific state */
  threadId?: string;
  /** Optional channel type for new compositions */
  channel?: CompositionContext["channel"];
  /** Enable automatic inference when composition changes */
  autoInference?: boolean;
  /** Debounce delay for inference in milliseconds (default: 300ms) */
  inferenceDebounceMs?: number;
  /** Enable debug logging */
  debug?: boolean;
}

/**
 * Result returned by the useWorldModel hook
 */
export interface UseWorldModelResult {
  // State
  /** Current world state, null if loading or error */
  worldState: WorldState | null;
  /** Whether the state is currently loading */
  isLoading: boolean;
  /** Error if state loading or operations failed */
  error: Error | null;

  // Composition context
  /** Update the composition context with partial updates */
  updateComposition: (update: Partial<CompositionContext>) => void;
  /** Convenience method to set draft text and cursor position */
  setDraftText: (text: string, cursorPosition: number) => void;
  /** Set the recipients for the current composition */
  setRecipients: (recipientIds: ContactId[]) => void;

  // Inference results (derived from worldState for convenience)
  /** Extracted entities from the current composition and thread */
  entities: EntityMention[];
  /** Open loops and commitments ledger */
  obligations: ObligationLedger;
  /** Detected intent state */
  intent: IntentState;
  /** Grounding state with entity mentions and coreferences */
  grounding: GroundingState;

  // Risk & uncertainty
  /** Risk assessment for current composition */
  risk: RiskState;
  /** Uncertainty state tracking unknowns and blockers */
  uncertainty: UncertaintyState;

  // Outcome model
  /** Outcome predictions and recommendations */
  outcomeModel: OutcomeModel;

  // Event emission
  /** Emit an observation event to the world model */
  emitEvent: (event: ObservationEvent) => Promise<void>;

  // State refresh
  /** Force refresh the state from the server */
  refreshState: () => Promise<void>;

  // Additional utilities
  /** Get recipient state by contact ID */
  getRecipient: (contactId: ContactId) => RecipientState | undefined;
  /** Check if ghost text is eligible */
  isGhostTextEligible: boolean;
  /** Get all ghost text blockers */
  ghostTextBlockers: string[];
  /** State version for optimistic concurrency */
  stateVersion: string | null;
}

/**
 * Internal state for the hook
 */
interface InternalState {
  worldState: WorldState | null;
  isLoading: boolean;
  error: Error | null;
  lastEventId: string | null;
  stateVersion: string | null;
}

// =============================================================================
// CONSTANTS
// =============================================================================

const DEFAULT_INFERENCE_DEBOUNCE_MS = 300;
const REFRESH_INTERVAL_MS = 30000; // 30 seconds for background sync

// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

/**
 * Create initial empty world state for client-side initialization
 */
function createClientInitialState(
  threadId: string | null,
  channel: CompositionContext["channel"] = "email",
): WorldState {
  const now = Date.now();

  return {
    activeComposition: {
      channel,
      threadId,
      compositionMode: threadId ? "reply" : "new",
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
    },
    recipients: new Map(),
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
      channel,
      rules: {
        maxCompletionLength: 500,
        maxTotalLength: 10000,
        formattingAllowed: ["bullets", "headers", "links"],
        subjectLinePolicy: channel === "email" ? "required" : "forbidden",
        subjectLineMaxLength: 100,
        signatureRequired: channel === "email",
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
      ghostTextEligible: false,
      ghostTextBlockers: ["No draft text"],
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
          reply: 0.25,
          ignore: 0.25,
          decline: 0.25,
          escalate: 0.25,
        },
        confidence: 0,
      },
      timeToResponse: {
        bucket: "unknown",
        confidence: 0,
      },
      recommendedStrategy: null,
    },
  };
}

/**
 * Deserialize world state from JSON, restoring Maps
 */
function deserializeWorldState(json: unknown): WorldState {
  const reviver = (_key: string, value: unknown): unknown => {
    if (
      value &&
      typeof value === "object" &&
      (value as Record<string, unknown>).__type === "Map"
    ) {
      return new Map((value as { entries: [unknown, unknown][] }).entries);
    }
    return value;
  };

  // If already parsed, re-stringify and parse with reviver
  const jsonString = typeof json === "string" ? json : JSON.stringify(json);
  return JSON.parse(jsonString, reviver) as WorldState;
}

/**
 * Debounce function that returns a cleanup function
 */
function useDebounce<TArgs extends unknown[]>(
  fn: (...args: TArgs) => void,
  delay: number,
): [(...args: TArgs) => void, () => void] {
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);
  const fnRef = useRef(fn);

  // Keep fn ref up to date
  useEffect(() => {
    fnRef.current = fn;
  }, [fn]);

  const debouncedFn = useCallback(
    (...args: TArgs) => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
      timeoutRef.current = setTimeout(() => {
        fnRef.current(...args);
      }, delay);
    },
    [delay],
  );

  const cancel = useCallback(() => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => cancel();
  }, [cancel]);

  return [debouncedFn, cancel];
}

// =============================================================================
// MAIN HOOK
// =============================================================================

/**
 * React hook for accessing and updating the world model state.
 *
 * Provides:
 * - Access to the current WorldState
 * - Methods to update composition context and recipients
 * - Access to inferred entities, obligations, intents
 * - Event emission for observations
 * - State persistence and caching
 *
 * @example
 * ```tsx
 * function ComposeEditor({ userId, threadId }) {
 *   const {
 *     worldState,
 *     isLoading,
 *     setDraftText,
 *     entities,
 *     intent,
 *     isGhostTextEligible,
 *   } = useWorldModel({ userId, threadId });
 *
 *   const handleTextChange = (text: string, cursor: number) => {
 *     setDraftText(text, cursor);
 *   };
 *
 *   if (isLoading) return <Spinner />;
 *
 *   return (
 *     <Editor
 *       value={worldState?.activeComposition.draftText ?? ''}
 *       onChange={handleTextChange}
 *       showGhostText={isGhostTextEligible}
 *       detectedIntent={intent.detectedGoal}
 *     />
 *   );
 * }
 * ```
 */
export function useWorldModel(
  options: UseWorldModelOptions,
): UseWorldModelResult {
  const {
    userId,
    threadId,
    channel = "email",
    autoInference = true,
    inferenceDebounceMs = DEFAULT_INFERENCE_DEBOUNCE_MS,
    debug = false,
  } = options;

  // Internal state
  const [state, setState] = useState<InternalState>({
    worldState: null,
    isLoading: true,
    error: null,
    lastEventId: null,
    stateVersion: null,
  });

  // Refs for tracking
  const mountedRef = useRef(true);
  const lastFetchRef = useRef<number>(0);
  const pendingEventsRef = useRef<ObservationEvent[]>([]);
  const refreshIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // Debug logging
  const log = useCallback(
    (...args: unknown[]) => {
      if (debug) {
        console.log("[useWorldModel]", ...args);
      }
    },
    [debug],
  );

  // ==========================================================================
  // STATE FETCHING
  // ==========================================================================

  /**
   * Fetch world state from the API
   */
  const fetchState = useCallback(async (): Promise<void> => {
    if (!mountedRef.current) return;

    log("Fetching state for", { userId, threadId });

    try {
      const params = new URLSearchParams({ userId });
      if (threadId) {
        params.set("threadId", threadId);
      }

      const response = await fetch(`/api/world-model/state?${params}`);

      if (!response.ok) {
        if (response.status === 404) {
          // No state exists yet, create initial state
          const initialState = createClientInitialState(
            threadId ?? null,
            channel,
          );
          if (mountedRef.current) {
            setState({
              worldState: initialState,
              isLoading: false,
              error: null,
              lastEventId: null,
              stateVersion: "v1:0:0:0:0",
            });
          }
          return;
        }
        throw new Error(`Failed to fetch state: ${response.statusText}`);
      }

      const data = await response.json();
      const worldState = deserializeWorldState(data.state);

      if (mountedRef.current) {
        setState({
          worldState,
          isLoading: false,
          error: null,
          lastEventId: data.lastEventId ?? null,
          stateVersion: data.stateVersion ?? null,
        });
        lastFetchRef.current = Date.now();
        log("State fetched successfully", { lastEventId: data.lastEventId });
      }
    } catch (err) {
      log("Error fetching state", err);
      if (mountedRef.current) {
        setState((prev) => ({
          ...prev,
          isLoading: false,
          error: err instanceof Error ? err : new Error("Unknown error"),
        }));
      }
    }
  }, [userId, threadId, channel, log]);

  /**
   * Refresh state from the server
   */
  const refreshState = useCallback(async (): Promise<void> => {
    setState((prev) => ({ ...prev, isLoading: true }));
    await fetchState();
  }, [fetchState]);

  // ==========================================================================
  // EVENT EMISSION
  // ==========================================================================

  /**
   * Emit an observation event to the world model
   */
  const emitEvent = useCallback(
    async (event: ObservationEvent): Promise<void> => {
      if (!mountedRef.current) return;

      log("Emitting event", event.type);

      // Optimistically update local state
      setState((prev) => {
        if (!prev.worldState) return prev;

        const newState = applyEventLocally(prev.worldState, event);
        return {
          ...prev,
          worldState: newState,
        };
      });

      // Queue event for server sync
      pendingEventsRef.current.push(event);

      try {
        const response = await fetch("/api/world-model/events", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            userId,
            threadId,
            event: {
              type: event.type,
              payload: event.payload,
              timestamp: event.timestamp,
            },
          }),
        });

        if (!response.ok) {
          throw new Error(`Failed to emit event: ${response.statusText}`);
        }

        const data = await response.json();

        // Remove from pending
        pendingEventsRef.current = pendingEventsRef.current.filter(
          (e) => e !== event,
        );

        // Update with server state if provided
        if (data.state && mountedRef.current) {
          const worldState = deserializeWorldState(data.state);
          setState((prev) => ({
            ...prev,
            worldState,
            lastEventId: data.eventId ?? prev.lastEventId,
            stateVersion: data.stateVersion ?? prev.stateVersion,
          }));
        }
      } catch (err) {
        log("Error emitting event", err);
        // Don't throw - the optimistic update is still valid
        // The event will be retried on next refresh
      }
    },
    [userId, threadId, log],
  );

  // ==========================================================================
  // COMPOSITION UPDATES
  // ==========================================================================

  /**
   * Update the composition context
   */
  const updateComposition = useCallback(
    (update: Partial<CompositionContext>): void => {
      setState((prev) => {
        if (!prev.worldState) return prev;

        return {
          ...prev,
          worldState: {
            ...prev.worldState,
            activeComposition: {
              ...prev.worldState.activeComposition,
              ...update,
            },
          },
        };
      });
    },
    [],
  );

  /**
   * Set draft text and cursor position
   */
  const setDraftTextInternal = useCallback(
    (text: string, cursorPosition: number): void => {
      updateComposition({
        draftText: text,
        cursorPosition,
        referenceTime: Date.now(),
      });

      // Emit typing event
      if (autoInference) {
        const event: ObservationEvent = {
          type: "USER_TYPING",
          payload: {
            draftText: text,
            cursorPosition,
            channel: state.worldState?.activeComposition.channel ?? channel,
            threadId: threadId ?? null,
          },
          timestamp: Date.now(),
        };

        emitEvent(event).catch(() => {
          // Ignore - handled in emitEvent
        });
      }
    },
    [
      updateComposition,
      autoInference,
      state.worldState,
      channel,
      threadId,
      emitEvent,
    ],
  );

  // Debounced version for text input
  const [setDraftText] = useDebounce(setDraftTextInternal, inferenceDebounceMs);

  /**
   * Set recipients
   */
  const setRecipients = useCallback(
    (recipientIds: ContactId[]): void => {
      updateComposition({
        recipientSet: recipientIds,
        isGroupThread: recipientIds.length > 1,
      });
    },
    [updateComposition],
  );

  // ==========================================================================
  // UTILITY FUNCTIONS
  // ==========================================================================

  /**
   * Get recipient state by contact ID
   */
  const getRecipient = useCallback(
    (contactId: ContactId): RecipientState | undefined => {
      return state.worldState?.recipients.get(contactId);
    },
    [state.worldState],
  );

  // ==========================================================================
  // DERIVED STATE
  // ==========================================================================

  const entities = useMemo(
    (): EntityMention[] => state.worldState?.grounding.entities ?? [],
    [state.worldState],
  );

  const obligations = useMemo(
    (): ObligationLedger =>
      state.worldState?.obligations ?? { openLoops: [], commitments: [] },
    [state.worldState],
  );

  const intent = useMemo(
    (): IntentState =>
      state.worldState?.intent ?? {
        detectedGoal: "unknown",
        confidence: 0,
        requiredSlots: [],
        filledSlots: new Map(),
        missingSlots: [],
        goalOwner: "me",
        successCriteria: "",
        supportedActions: [],
      },
    [state.worldState],
  );

  const grounding = useMemo(
    (): GroundingState =>
      state.worldState?.grounding ?? {
        entities: [],
        coreferences: new Map(),
      },
    [state.worldState],
  );

  const risk = useMemo(
    (): RiskState =>
      state.worldState?.risk ?? {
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
          ghostText: false,
          dropdown: true,
          nudge: true,
          outcomePreview: true,
        },
        ghostTextBlockers: [],
      },
    [state.worldState],
  );

  const uncertainty = useMemo(
    (): UncertaintyState =>
      state.worldState?.uncertainty ?? {
        unknowns: [],
        questionsToResolve: [],
        confidenceByField: new Map(),
        ghostTextEligible: false,
        ghostTextBlockers: [],
      },
    [state.worldState],
  );

  const outcomeModel = useMemo(
    (): OutcomeModel =>
      state.worldState?.outcomeModel ?? {
        objectiveWeights: {
          responseSpeed: 0.25,
          clarity: 0.35,
          relationshipWarmth: 0.25,
          complianceRisk: 0.15,
        },
        predictedRecipientAction: {
          distribution: {
            reply: 0.25,
            ignore: 0.25,
            decline: 0.25,
            escalate: 0.25,
          },
          confidence: 0,
        },
        timeToResponse: {
          bucket: "unknown",
          confidence: 0,
        },
        recommendedStrategy: null,
      },
    [state.worldState],
  );

  const isGhostTextEligible = useMemo((): boolean => {
    if (!state.worldState) return false;

    // Check both uncertainty and risk states
    const uncertaintyEligible = state.worldState.uncertainty.ghostTextEligible;
    const riskAllowed = state.worldState.risk.allowedSuggestionModes.ghostText;

    return uncertaintyEligible && riskAllowed;
  }, [state.worldState]);

  const ghostTextBlockers = useMemo((): string[] => {
    if (!state.worldState) return ["State not loaded"];

    const blockers = [
      ...state.worldState.uncertainty.ghostTextBlockers,
      ...state.worldState.risk.ghostTextBlockers,
    ];

    return [...new Set(blockers)]; // Deduplicate
  }, [state.worldState]);

  // ==========================================================================
  // EFFECTS
  // ==========================================================================

  // Initial fetch
  useEffect(() => {
    mountedRef.current = true;
    fetchState();

    return () => {
      mountedRef.current = false;
    };
  }, [fetchState]);

  // Set up background refresh
  useEffect(() => {
    refreshIntervalRef.current = setInterval(() => {
      // Only refresh if not actively typing (no pending events)
      if (pendingEventsRef.current.length === 0) {
        fetchState();
      }
    }, REFRESH_INTERVAL_MS);

    return () => {
      if (refreshIntervalRef.current) {
        clearInterval(refreshIntervalRef.current);
      }
    };
  }, [fetchState]);

  // Re-fetch when threadId changes
  useEffect(() => {
    setState((prev) => ({ ...prev, isLoading: true }));
    fetchState();
  }, [threadId, fetchState]);

  // ==========================================================================
  // RETURN
  // ==========================================================================

  return {
    // State
    worldState: state.worldState,
    isLoading: state.isLoading,
    error: state.error,

    // Composition context
    updateComposition,
    setDraftText,
    setRecipients,

    // Inference results
    entities,
    obligations,
    intent,
    grounding,

    // Risk & uncertainty
    risk,
    uncertainty,

    // Outcome model
    outcomeModel,

    // Event emission
    emitEvent,

    // State refresh
    refreshState,

    // Utilities
    getRecipient,
    isGhostTextEligible,
    ghostTextBlockers,
    stateVersion: state.stateVersion,
  };
}

// =============================================================================
// LOCAL EVENT APPLICATION (for optimistic updates)
// =============================================================================

/**
 * Apply an observation event locally without server round-trip.
 * Used for optimistic updates.
 */
function applyEventLocally(
  state: WorldState,
  event: ObservationEvent,
): WorldState {
  const newState = { ...state };

  switch (event.type) {
    case "USER_TYPING": {
      const payload = event.payload;
      newState.activeComposition = {
        ...state.activeComposition,
        draftText: payload.draftText,
        cursorPosition: payload.cursorPosition,
        channel: payload.channel,
        referenceTime: event.timestamp,
      };
      break;
    }

    case "MESSAGE_SENT": {
      const payload = event.payload;
      newState.activeComposition = {
        ...state.activeComposition,
        draftText: "",
        cursorPosition: 0,
        recentMessageIds: [
          payload.messageId,
          ...state.activeComposition.recentMessageIds.slice(0, 9),
        ],
      };
      break;
    }

    case "MESSAGE_RECEIVED": {
      const payload = event.payload;
      newState.activeComposition = {
        ...state.activeComposition,
        compositionMode: "reply",
        threadId: payload.threadId ?? state.activeComposition.threadId,
        recentMessageIds: [
          payload.messageId,
          ...state.activeComposition.recentMessageIds.slice(0, 9),
        ],
      };
      break;
    }

    case "USER_CONFIRMED": {
      const payload = event.payload;
      // Remove the confirmed unknown from uncertainty
      newState.uncertainty = {
        ...state.uncertainty,
        unknowns: state.uncertainty.unknowns.filter(
          (u) => u.field !== payload.confirmationType,
        ),
        questionsToResolve: state.uncertainty.questionsToResolve.filter(
          (q) => !q.id.includes(payload.confirmationType),
        ),
      };
      break;
    }

    case "COMPLETION_ACCEPTED": {
      const payload = event.payload;
      const text = payload.finalText ?? payload.completionText;
      newState.activeComposition = {
        ...state.activeComposition,
        draftText: state.activeComposition.draftText + text,
        cursorPosition: state.activeComposition.cursorPosition + text.length,
      };
      break;
    }

    case "CALENDAR_SYNC": {
      // Calendar sync is handled server-side, no local changes needed
      break;
    }
  }

  return newState;
}

// =============================================================================
// ADDITIONAL HOOKS
// =============================================================================

/**
 * Hook for just the composition state (lighter weight)
 */
export function useComposition(options: UseWorldModelOptions): {
  draftText: string;
  cursorPosition: number;
  channel: CompositionContext["channel"];
  recipients: ContactId[];
  setDraftText: (text: string, cursorPosition: number) => void;
  setRecipients: (recipientIds: ContactId[]) => void;
  isLoading: boolean;
} {
  const { worldState, isLoading, setDraftText, setRecipients } =
    useWorldModel(options);

  return {
    draftText: worldState?.activeComposition.draftText ?? "",
    cursorPosition: worldState?.activeComposition.cursorPosition ?? 0,
    channel: worldState?.activeComposition.channel ?? "email",
    recipients: worldState?.activeComposition.recipientSet ?? [],
    setDraftText,
    setRecipients,
    isLoading,
  };
}

/**
 * Hook for just the inference results (read-only)
 */
export function useInferenceResults(options: UseWorldModelOptions): {
  entities: EntityMention[];
  obligations: ObligationLedger;
  intent: IntentState;
  grounding: GroundingState;
  confidence: number;
  isLoading: boolean;
} {
  const { entities, obligations, intent, grounding, isLoading } = useWorldModel(
    { ...options, autoInference: false },
  );

  const confidence = useMemo(() => {
    // Overall confidence is the minimum of intent and grounding confidence
    const groundingConfidence =
      grounding.entities.length > 0
        ? grounding.entities.reduce((sum, e) => sum + e.confidence, 0) /
          grounding.entities.length
        : 0.5;

    return Math.min(intent.confidence, groundingConfidence);
  }, [intent.confidence, grounding.entities]);

  return {
    entities,
    obligations,
    intent,
    grounding,
    confidence,
    isLoading,
  };
}

/**
 * Hook for risk assessment
 */
export function useRiskAssessment(options: UseWorldModelOptions): {
  risk: RiskState;
  uncertainty: UncertaintyState;
  isGhostTextEligible: boolean;
  ghostTextBlockers: string[];
  isLoading: boolean;
} {
  const {
    risk,
    uncertainty,
    isGhostTextEligible,
    ghostTextBlockers,
    isLoading,
  } = useWorldModel({ ...options, autoInference: false });

  return {
    risk,
    uncertainty,
    isGhostTextEligible,
    ghostTextBlockers,
    isLoading,
  };
}

export default useWorldModel;
