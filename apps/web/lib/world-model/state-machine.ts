/**
 * World Model State Machine
 *
 * Pure state transition functions for the world model architecture.
 * Given a current state and an event, produces a new state deterministically.
 * All transitions are side-effect free and immutable.
 */

import {
  WorldState,
  WorldEvent,
  CompositionContext,
  RecipientState,
  IntentState,
  ObligationLedger,
  GroundingState,
  RiskState,
  UncertaintyState,
  OutcomeModel,
  ChannelPolicy,
  UserPolicy,
  OpenLoop,
  Commitment,
  EntityMention,
  ContactId,
  IncomingMessage,
  OutgoingMessage,
  PartialComposition,
  CalendarUpdate,
  AcceptedCompletion,
  ResolvedReference,
  Unknown,
  ClarifyingQuestion,
  Timestamp,
} from "./types";

// =============================================================================
// RESULT AND EFFECT TYPES
// =============================================================================

/**
 * Side effects that should be executed after state update.
 * These are returned alongside the new state but not executed by the state machine.
 */
export interface StateEffect {
  type: "log" | "notify" | "invalidate_inference" | "trigger_recompute";
  payload: unknown;
}

/**
 * Result of a state transition, containing the new state and any effects to execute.
 */
export interface TransitionResult {
  state: WorldState;
  effects: StateEffect[];
}

// =============================================================================
// EVENT HANDLER TYPE
// =============================================================================

/**
 * Event handler function signature.
 * Takes current state and an event, returns new state and effects.
 */
type EventHandler = (state: WorldState, event: WorldEvent) => TransitionResult;

// =============================================================================
// HANDLER REGISTRY
// =============================================================================

/**
 * Registry mapping event types to their handlers.
 */
const handlerRegistry = new Map<string, EventHandler>([
  ["MESSAGE_RECEIVED", handleMessageReceived],
  ["MESSAGE_SENT", handleMessageSent],
  ["USER_TYPING", handleUserTyping],
  ["CALENDAR_SYNC", handleCalendarSync],
  ["ENTITY_EXTRACTED", handleEntityExtracted],
  ["OBLIGATION_DETECTED", handleObligationDetected],
  ["INTENT_CLASSIFIED", handleIntentClassified],
  ["REFERENCE_RESOLVED", handleReferenceResolved],
  ["COMPLETION_ACCEPTED", handleCompletionAccepted],
]);

/**
 * Get the handler for an event type.
 */
function getHandler(eventType: string): EventHandler | undefined {
  return handlerRegistry.get(eventType);
}

// =============================================================================
// MAIN TRANSITION FUNCTIONS
// =============================================================================

/**
 * Main state transition function.
 * Pure function: state + event -> new state + effects.
 *
 * @param state - Current world state
 * @param event - Event to apply
 * @returns New state and any side effects to execute
 */
export function applyEvent(
  state: WorldState,
  event: WorldEvent,
): TransitionResult {
  const handler = getHandler(event.eventType);

  if (!handler) {
    // Unknown event type - return state unchanged with a log effect
    return {
      state,
      effects: [
        {
          type: "log",
          payload: {
            level: "warn",
            message: `Unknown event type: ${event.eventType}`,
            eventId: event.id,
          },
        },
      ],
    };
  }

  const result = handler(state, event);

  // Recompute derived states after any transition
  const stateWithUncertainty = {
    ...result.state,
    uncertainty: recomputeUncertainty(result.state),
  };

  const finalState = {
    ...stateWithUncertainty,
    risk: recomputeRisk(stateWithUncertainty),
  };

  return {
    state: finalState,
    effects: result.effects,
  };
}

/**
 * Apply multiple events in sequence.
 * Each event sees the state produced by the previous event.
 *
 * @param state - Initial world state
 * @param events - Events to apply in order
 * @returns Final state and accumulated effects
 */
export function applyEvents(
  state: WorldState,
  events: WorldEvent[],
): TransitionResult {
  let currentState = state;
  const allEffects: StateEffect[] = [];

  for (const event of events) {
    const result = applyEvent(currentState, event);
    currentState = result.state;
    allEffects.push(...result.effects);
  }

  return { state: currentState, effects: allEffects };
}

// =============================================================================
// INITIAL STATE CREATION
// =============================================================================

/**
 * Create initial empty world state for a user and thread.
 *
 * @param userId - User ID for the state
 * @param threadId - Thread ID, null for new conversations
 * @returns Fresh WorldState with defaults
 */
export function createInitialState(
  userId: string,
  threadId: string | null,
): WorldState {
  const now = Date.now();

  const activeComposition: CompositionContext = {
    channel: "email",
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
    unknowns: [
      {
        field: "intent",
        reason: "missing_data",
        impact: "reduces_quality",
      },
      {
        field: "recipients",
        reason: "missing_data",
        impact: "reduces_quality",
      },
    ],
    questionsToResolve: [],
    confidenceByField: new Map([
      ["intent", 0],
      ["recipients", 0],
      ["obligations", 0.5],
      ["grounding", 0.5],
    ]),
    ghostTextEligible: false,
    ghostTextBlockers: ["No draft text", "Intent unknown"],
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
  };

  return {
    activeComposition,
    recipients: new Map(),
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
// EVENT HANDLERS
// =============================================================================

/**
 * Handle MESSAGE_RECEIVED event.
 * Updates: recipients, obligations, grounding, outcomeModel.
 */
function handleMessageReceived(
  state: WorldState,
  event: WorldEvent,
): TransitionResult {
  const payload = event.payload as IncomingMessage;
  const effects: StateEffect[] = [];

  // Update or create recipient state
  const existingRecipient = state.recipients.get(payload.senderId);
  const updatedRecipient: RecipientState = existingRecipient
    ? {
        ...existingRecipient,
        lastInteraction: payload.timestamp,
      }
    : createDefaultRecipientState(payload.senderId, payload.timestamp);

  const updatedRecipients = new Map(state.recipients);
  updatedRecipients.set(payload.senderId, updatedRecipient);

  // Update composition context with thread info
  const updatedComposition: CompositionContext = {
    ...state.activeComposition,
    threadId: payload.threadId ?? state.activeComposition.threadId,
    channel: payload.channel,
    compositionMode: "reply",
    recentMessageIds: [
      payload.messageId,
      ...state.activeComposition.recentMessageIds.slice(0, 9),
    ],
  };

  // Update outcome model with response time data
  const updatedOutcomeModel: OutcomeModel = {
    ...state.outcomeModel,
    predictedRecipientAction: {
      distribution: {
        reply: 0.6,
        ignore: 0.2,
        decline: 0.15,
        escalate: 0.05,
      },
      confidence: 0.5,
    },
  };

  // Add effect to trigger inference for the new message
  effects.push({
    type: "trigger_recompute",
    payload: {
      reason: "new_message_received",
      messageId: payload.messageId,
      triggeredInferences: [
        "entity_extraction",
        "obligation_detection",
        "intent_classification",
      ],
    },
  });

  return {
    state: {
      ...state,
      activeComposition: updatedComposition,
      recipients: updatedRecipients,
      outcomeModel: updatedOutcomeModel,
    },
    effects,
  };
}

/**
 * Handle MESSAGE_SENT event.
 * Updates: obligations (commitments made), outcomeModel.
 */
function handleMessageSent(
  state: WorldState,
  event: WorldEvent,
): TransitionResult {
  const payload = event.payload as OutgoingMessage;
  const effects: StateEffect[] = [];

  // Update recipient last interaction times
  const updatedRecipients = new Map(state.recipients);
  for (const recipientId of payload.recipientIds) {
    const existingRecipient = updatedRecipients.get(recipientId);
    if (existingRecipient) {
      updatedRecipients.set(recipientId, {
        ...existingRecipient,
        lastInteraction: payload.timestamp,
      });
    }
  }

  // Update composition context
  const updatedComposition: CompositionContext = {
    ...state.activeComposition,
    threadId: payload.threadId ?? state.activeComposition.threadId,
    draftText: "", // Clear draft after sending
    cursorPosition: 0,
    selectionRange: null,
    recentMessageIds: [
      payload.messageId,
      ...state.activeComposition.recentMessageIds.slice(0, 9),
    ],
  };

  // Update outcome model - reset predictions for new context
  const updatedOutcomeModel: OutcomeModel = {
    ...state.outcomeModel,
    timeToResponse: {
      bucket: "unknown",
      confidence: 0.3,
    },
  };

  // Add effect to trigger commitment extraction
  effects.push({
    type: "trigger_recompute",
    payload: {
      reason: "message_sent",
      messageId: payload.messageId,
      triggeredInferences: ["commitment_extraction"],
    },
  });

  return {
    state: {
      ...state,
      activeComposition: updatedComposition,
      recipients: updatedRecipients,
      outcomeModel: updatedOutcomeModel,
    },
    effects,
  };
}

/**
 * Handle USER_TYPING event.
 * Updates: activeComposition, intent (partial detection).
 */
function handleUserTyping(
  state: WorldState,
  event: WorldEvent,
): TransitionResult {
  const payload = event.payload as PartialComposition;
  const effects: StateEffect[] = [];

  // Update composition context with new draft
  const updatedComposition: CompositionContext = {
    ...state.activeComposition,
    draftText: payload.draftText,
    cursorPosition: payload.cursorPosition,
    channel: payload.channel,
    threadId: payload.threadId ?? state.activeComposition.threadId,
    referenceTime: event.timestamp,
  };

  // Attempt lightweight intent detection based on draft
  const detectedIntent = detectIntentFromDraft(payload.draftText);
  const updatedIntent: IntentState =
    detectedIntent.confidence > state.intent.confidence
      ? {
          ...state.intent,
          detectedGoal: detectedIntent.goal,
          confidence: detectedIntent.confidence,
        }
      : state.intent;

  // Only trigger recompute if draft changed significantly
  if (
    Math.abs(
      payload.draftText.length - state.activeComposition.draftText.length,
    ) > 10 ||
    payload.draftText.length === 0
  ) {
    effects.push({
      type: "trigger_recompute",
      payload: {
        reason: "significant_draft_change",
        draftLength: payload.draftText.length,
      },
    });
  }

  return {
    state: {
      ...state,
      activeComposition: updatedComposition,
      intent: updatedIntent,
    },
    effects,
  };
}

/**
 * Handle CALENDAR_SYNC event.
 * Updates: userPolicy (availability), outcomeModel.
 */
function handleCalendarSync(
  state: WorldState,
  event: WorldEvent,
): TransitionResult {
  const payload = event.payload as CalendarUpdate;
  const effects: StateEffect[] = [];

  // Extract busy days from calendar events
  const busyDays = extractBusyDays(payload.events);
  const meetingWindows = extractAvailableWindows(payload.events);

  // Update user policy with availability
  const updatedUserPolicy: UserPolicy = {
    ...state.userPolicy,
    rules: {
      ...state.userPolicy.rules,
      preferredMeetingWindows:
        meetingWindows.length > 0
          ? meetingWindows
          : state.userPolicy.rules.preferredMeetingWindows,
    },
  };

  // Update outcome model with scheduling context
  const hasUpcomingMeetings = payload.events.some(
    (e) =>
      e.startTime > event.timestamp &&
      e.startTime < event.timestamp + 24 * 60 * 60 * 1000,
  );

  const updatedOutcomeModel: OutcomeModel = {
    ...state.outcomeModel,
    objectiveWeights: {
      ...state.outcomeModel.objectiveWeights,
      responseSpeed: hasUpcomingMeetings ? 0.15 : 0.25,
    },
  };

  effects.push({
    type: "log",
    payload: {
      level: "info",
      message: "Calendar synced",
      eventCount: payload.events.length,
      busyDays: busyDays.length,
    },
  });

  return {
    state: {
      ...state,
      userPolicy: updatedUserPolicy,
      outcomeModel: updatedOutcomeModel,
    },
    effects,
  };
}

/**
 * Handle ENTITY_EXTRACTED inference event.
 * Updates: grounding.entities.
 */
function handleEntityExtracted(
  state: WorldState,
  event: WorldEvent,
): TransitionResult {
  const payload = event.payload as EntityMention;
  const effects: StateEffect[] = [];

  // Add or update entity in grounding state
  const existingEntityIndex = state.grounding.entities.findIndex(
    (e) =>
      e.surfaceForm === payload.surfaceForm &&
      e.entityType === payload.entityType,
  );

  let updatedEntities: EntityMention[];
  if (existingEntityIndex >= 0) {
    // Update existing entity with new information
    updatedEntities = [
      ...state.grounding.entities.slice(0, existingEntityIndex),
      {
        ...state.grounding.entities[existingEntityIndex],
        resolvedTo:
          payload.resolvedTo ??
          state.grounding.entities[existingEntityIndex].resolvedTo,
        candidates:
          payload.candidates.length > 0
            ? payload.candidates
            : state.grounding.entities[existingEntityIndex].candidates,
        confidence: Math.max(
          payload.confidence,
          state.grounding.entities[existingEntityIndex].confidence,
        ),
        isAmbiguous: payload.isAmbiguous,
      },
      ...state.grounding.entities.slice(existingEntityIndex + 1),
    ];
  } else {
    // Add new entity
    updatedEntities = [...state.grounding.entities, payload];
  }

  const updatedGrounding: GroundingState = {
    ...state.grounding,
    entities: updatedEntities,
  };

  // Add notification if entity is ambiguous
  if (payload.isAmbiguous && payload.candidates.length > 1) {
    effects.push({
      type: "notify",
      payload: {
        type: "disambiguation_needed",
        entityType: payload.entityType,
        surfaceForm: payload.surfaceForm,
        candidates: payload.candidates,
      },
    });
  }

  return {
    state: {
      ...state,
      grounding: updatedGrounding,
    },
    effects,
  };
}

/**
 * Handle OBLIGATION_DETECTED inference event.
 * Updates: obligations.
 */
function handleObligationDetected(
  state: WorldState,
  event: WorldEvent,
): TransitionResult {
  const payload = event.payload as OpenLoop | Commitment;
  const effects: StateEffect[] = [];

  let updatedObligations: ObligationLedger;

  // Determine if this is an open loop or commitment based on payload shape
  if ("owner" in payload && "blockingDependencies" in payload) {
    // It's an OpenLoop
    const openLoop = payload as OpenLoop;
    const existingIndex = state.obligations.openLoops.findIndex(
      (ol) => ol.id === openLoop.id,
    );

    const updatedOpenLoops =
      existingIndex >= 0
        ? [
            ...state.obligations.openLoops.slice(0, existingIndex),
            openLoop,
            ...state.obligations.openLoops.slice(existingIndex + 1),
          ]
        : [...state.obligations.openLoops, openLoop];

    updatedObligations = {
      ...state.obligations,
      openLoops: updatedOpenLoops,
    };

    if (openLoop.urgency === "high") {
      effects.push({
        type: "notify",
        payload: {
          type: "high_urgency_obligation",
          description: openLoop.description,
          dueDate: openLoop.dueDate,
        },
      });
    }
  } else {
    // It's a Commitment
    const commitment = payload as Commitment;
    const existingIndex = state.obligations.commitments.findIndex(
      (c) => c.id === commitment.id,
    );

    const updatedCommitments =
      existingIndex >= 0
        ? [
            ...state.obligations.commitments.slice(0, existingIndex),
            commitment,
            ...state.obligations.commitments.slice(existingIndex + 1),
          ]
        : [...state.obligations.commitments, commitment];

    updatedObligations = {
      ...state.obligations,
      commitments: updatedCommitments,
    };
  }

  return {
    state: {
      ...state,
      obligations: updatedObligations,
    },
    effects,
  };
}

/**
 * Handle INTENT_CLASSIFIED inference event.
 * Updates: intent.
 */
function handleIntentClassified(
  state: WorldState,
  event: WorldEvent,
): TransitionResult {
  const payload = event.payload as Partial<IntentState>;
  const effects: StateEffect[] = [];

  // Only update if new classification has higher confidence or is observation-based
  const shouldUpdate =
    event.kind === "observation" ||
    (payload.confidence !== undefined &&
      payload.confidence > state.intent.confidence);

  if (!shouldUpdate) {
    return { state, effects };
  }

  const updatedIntent: IntentState = {
    ...state.intent,
    detectedGoal: payload.detectedGoal ?? state.intent.detectedGoal,
    confidence: payload.confidence ?? state.intent.confidence,
    requiredSlots: payload.requiredSlots ?? state.intent.requiredSlots,
    filledSlots: payload.filledSlots ?? state.intent.filledSlots,
    missingSlots: payload.missingSlots ?? state.intent.missingSlots,
    goalOwner: payload.goalOwner ?? state.intent.goalOwner,
    successCriteria: payload.successCriteria ?? state.intent.successCriteria,
    supportedActions: payload.supportedActions ?? state.intent.supportedActions,
  };

  // Add effect if intent requires user attention
  if (updatedIntent.missingSlots.length > 0 && updatedIntent.confidence > 0.7) {
    effects.push({
      type: "notify",
      payload: {
        type: "missing_slots",
        intent: updatedIntent.detectedGoal,
        missingSlots: updatedIntent.missingSlots,
      },
    });
  }

  return {
    state: {
      ...state,
      intent: updatedIntent,
    },
    effects,
  };
}

/**
 * Handle REFERENCE_RESOLVED inference event.
 * Updates: grounding.coreferences.
 */
function handleReferenceResolved(
  state: WorldState,
  event: WorldEvent,
): TransitionResult {
  const payload = event.payload as {
    surfaceForm: string;
    resolvedReference: ResolvedReference;
  };
  const effects: StateEffect[] = [];

  // Update coreferences map
  const updatedCoreferences = new Map(state.grounding.coreferences);
  const existingResolution = updatedCoreferences.get(payload.surfaceForm);

  // Only update if new resolution has higher confidence
  if (
    !existingResolution ||
    payload.resolvedReference.confidence > existingResolution.confidence
  ) {
    updatedCoreferences.set(payload.surfaceForm, payload.resolvedReference);

    if (payload.resolvedReference.needsConfirmation) {
      effects.push({
        type: "notify",
        payload: {
          type: "reference_confirmation_needed",
          surfaceForm: payload.surfaceForm,
          proposedReferent: payload.resolvedReference.referent,
        },
      });
    }
  }

  const updatedGrounding: GroundingState = {
    ...state.grounding,
    coreferences: updatedCoreferences,
  };

  return {
    state: {
      ...state,
      grounding: updatedGrounding,
    },
    effects,
  };
}

/**
 * Handle COMPLETION_ACCEPTED event.
 * Updates: activeComposition, learning data.
 */
function handleCompletionAccepted(
  state: WorldState,
  event: WorldEvent,
): TransitionResult {
  const payload = event.payload as AcceptedCompletion;
  const effects: StateEffect[] = [];

  // Update composition with accepted text
  const finalText = payload.finalText ?? payload.completionText;
  const updatedComposition: CompositionContext = {
    ...state.activeComposition,
    draftText: state.activeComposition.draftText + finalText,
    cursorPosition: state.activeComposition.cursorPosition + finalText.length,
    referenceTime: payload.acceptedAt,
  };

  // Log learning data for model improvement
  effects.push({
    type: "log",
    payload: {
      level: "info",
      type: "completion_learning_data",
      completionId: payload.completionId,
      wasModified: payload.modifiedBeforeAccepting,
      originalLength: payload.completionText.length,
      finalLength: finalText.length,
      context: {
        channel: state.activeComposition.channel,
        intent: state.intent.detectedGoal,
        recipientCount: state.recipients.size,
      },
    },
  });

  return {
    state: {
      ...state,
      activeComposition: updatedComposition,
    },
    effects,
  };
}

// =============================================================================
// HELPER FUNCTIONS FOR IMMUTABLE UPDATES
// =============================================================================

/**
 * Update composition context with partial updates.
 */
export function updateComposition(
  state: WorldState,
  updates: Partial<CompositionContext>,
): WorldState {
  return {
    ...state,
    activeComposition: {
      ...state.activeComposition,
      ...updates,
    },
  };
}

/**
 * Update a specific recipient's state.
 */
export function updateRecipient(
  state: WorldState,
  contactId: ContactId,
  updates: Partial<RecipientState>,
): WorldState {
  const existingRecipient = state.recipients.get(contactId);
  if (!existingRecipient) {
    return state;
  }

  const updatedRecipients = new Map(state.recipients);
  updatedRecipients.set(contactId, {
    ...existingRecipient,
    ...updates,
  });

  return {
    ...state,
    recipients: updatedRecipients,
  };
}

/**
 * Add a new open loop to the obligations ledger.
 */
export function addOpenLoop(state: WorldState, loop: OpenLoop): WorldState {
  return {
    ...state,
    obligations: {
      ...state.obligations,
      openLoops: [...state.obligations.openLoops, loop],
    },
  };
}

/**
 * Resolve an open loop by ID.
 */
export function resolveOpenLoop(state: WorldState, loopId: string): WorldState {
  const loopIndex = state.obligations.openLoops.findIndex(
    (ol) => ol.id === loopId,
  );

  if (loopIndex < 0) {
    return state;
  }

  const updatedOpenLoops = [
    ...state.obligations.openLoops.slice(0, loopIndex),
    {
      ...state.obligations.openLoops[loopIndex],
      status: "resolved" as const,
    },
    ...state.obligations.openLoops.slice(loopIndex + 1),
  ];

  return {
    ...state,
    obligations: {
      ...state.obligations,
      openLoops: updatedOpenLoops,
    },
  };
}

/**
 * Add a new commitment to the obligations ledger.
 */
export function addCommitment(
  state: WorldState,
  commitment: Commitment,
): WorldState {
  return {
    ...state,
    obligations: {
      ...state.obligations,
      commitments: [...state.obligations.commitments, commitment],
    },
  };
}

/**
 * Add a new entity to the grounding state.
 */
export function addEntity(
  state: WorldState,
  entity: EntityMention,
): WorldState {
  return {
    ...state,
    grounding: {
      ...state.grounding,
      entities: [...state.grounding.entities, entity],
    },
  };
}

// =============================================================================
// DERIVED STATE COMPUTATIONS
// =============================================================================

/**
 * Recompute uncertainty state based on current world state.
 * Evaluates which fields have low confidence and what questions need resolution.
 */
export function recomputeUncertainty(state: WorldState): UncertaintyState {
  const unknowns: Unknown[] = [];
  const questionsToResolve: ClarifyingQuestion[] = [];
  const confidenceByField = new Map<string, number>();

  // Evaluate intent uncertainty
  confidenceByField.set("intent", state.intent.confidence);
  if (state.intent.confidence < 0.5) {
    unknowns.push({
      field: "intent",
      reason:
        state.intent.detectedGoal === "unknown" ? "missing_data" : "ambiguous",
      impact: "reduces_quality",
    });
  }

  // Evaluate recipient uncertainty
  const recipientConfidence =
    state.recipients.size > 0
      ? Array.from(state.recipients.values()).reduce(
          (sum, r) => sum + r.relationship.confidence,
          0,
        ) / state.recipients.size
      : 0;
  confidenceByField.set("recipients", recipientConfidence);

  if (state.recipients.size === 0) {
    unknowns.push({
      field: "recipients",
      reason: "missing_data",
      impact: "blocks_completion",
    });
    questionsToResolve.push({
      id: "recipient_selection",
      question: "Who would you like to send this message to?",
      options: [],
      priority: "high",
    });
  }

  // Evaluate grounding uncertainty
  const ambiguousEntities = state.grounding.entities.filter(
    (e) => e.isAmbiguous,
  );
  const groundingConfidence =
    state.grounding.entities.length > 0
      ? state.grounding.entities.reduce((sum, e) => sum + e.confidence, 0) /
        state.grounding.entities.length
      : 1;
  confidenceByField.set("grounding", groundingConfidence);

  for (const entity of ambiguousEntities) {
    unknowns.push({
      field: `entity:${entity.surfaceForm}`,
      reason: "ambiguous",
      impact: "reduces_quality",
    });
    questionsToResolve.push({
      id: `disambiguate_${entity.surfaceForm}`,
      question: `Which "${entity.entityType}" did you mean by "${entity.surfaceForm}"?`,
      options: entity.candidates.map((c) => c.label),
      priority: entity.candidates.length > 2 ? "high" : "medium",
    });
  }

  // Evaluate obligation uncertainty
  const obligationConfidence =
    state.obligations.openLoops.length + state.obligations.commitments.length >
    0
      ? (state.obligations.openLoops.reduce(
          (sum, ol) => sum + ol.confidence,
          0,
        ) +
          state.obligations.commitments.reduce(
            (sum, c) => sum + c.confidence,
            0,
          )) /
        (state.obligations.openLoops.length +
          state.obligations.commitments.length)
      : 0.5;
  confidenceByField.set("obligations", obligationConfidence);

  // Check missing slots for intent
  for (const slot of state.intent.missingSlots) {
    unknowns.push({
      field: `slot:${slot}`,
      reason: "missing_data",
      impact: "reduces_quality",
    });
  }

  // Determine ghost text eligibility
  const ghostTextBlockers: string[] = [];

  if (state.activeComposition.draftText.length === 0) {
    ghostTextBlockers.push("No draft text");
  }

  if (state.intent.detectedGoal === "unknown") {
    ghostTextBlockers.push("Intent unknown");
  }

  if (
    state.recipients.size === 0 &&
    state.activeComposition.compositionMode === "new"
  ) {
    ghostTextBlockers.push("No recipients selected");
  }

  if (ambiguousEntities.length > 0) {
    ghostTextBlockers.push("Ambiguous entities need resolution");
  }

  const hasBlockingUnknowns = unknowns.some(
    (u) => u.impact === "blocks_completion",
  );
  if (hasBlockingUnknowns) {
    ghostTextBlockers.push("Critical information missing");
  }

  const ghostTextEligible =
    ghostTextBlockers.length === 0 && state.intent.confidence >= 0.3;

  return {
    unknowns,
    questionsToResolve,
    confidenceByField,
    ghostTextEligible,
    ghostTextBlockers,
  };
}

/**
 * Recompute risk state based on current world state.
 * Evaluates content sensitivity and recipient risk.
 */
export function recomputeRisk(state: WorldState): RiskState {
  const draftText = state.activeComposition.draftText.toLowerCase();

  // Detect sensitive content patterns
  const sensitivityFlags = {
    containsPII: detectPII(draftText),
    containsFinancial: detectFinancialContent(draftText),
    containsLegal: detectLegalContent(draftText),
    containsHealth: detectHealthContent(draftText),
    containsConfidential: detectConfidentialContent(draftText),
  };

  // Evaluate recipient risk
  const recipientCount = state.recipients.size;
  const unknownRecipients = Array.from(state.recipients.values()).filter(
    (r) => r.relationship.familiarity === "new",
  ).length;

  const recipientRisk = {
    isExternalDomain: false, // Would require domain extraction
    isUnknownContact: unknownRecipients > 0,
    isLargeGroup: recipientCount > 10,
    riskLevel: calculateRiskLevel(
      recipientCount,
      unknownRecipients,
      sensitivityFlags,
    ),
  };

  // Determine allowed suggestion modes
  const hasSensitiveContent = Object.values(sensitivityFlags).some(Boolean);
  const isHighRisk = recipientRisk.riskLevel === "high";

  const ghostTextBlockers: string[] = [];

  if (hasSensitiveContent) {
    ghostTextBlockers.push("Sensitive content detected");
  }

  if (isHighRisk) {
    ghostTextBlockers.push("High recipient risk");
  }

  if (recipientRisk.isLargeGroup) {
    ghostTextBlockers.push("Large group message");
  }

  const allowedSuggestionModes = {
    ghostText: !isHighRisk && !sensitivityFlags.containsConfidential,
    dropdown: true,
    nudge: !sensitivityFlags.containsConfidential,
    outcomePreview: !isHighRisk,
  };

  // Collect forbidden claims based on context
  const forbiddenClaims: string[] = [];
  if (sensitivityFlags.containsLegal) {
    forbiddenClaims.push("legal advice");
    forbiddenClaims.push("legal guarantees");
  }
  if (sensitivityFlags.containsFinancial) {
    forbiddenClaims.push("investment advice");
    forbiddenClaims.push("financial guarantees");
  }
  if (sensitivityFlags.containsHealth) {
    forbiddenClaims.push("medical diagnosis");
    forbiddenClaims.push("treatment recommendations");
  }

  return {
    sensitivityFlags,
    forbiddenClaims,
    recipientRisk,
    allowedSuggestionModes,
    ghostTextBlockers,
  };
}

// =============================================================================
// UTILITY FUNCTIONS
// =============================================================================

/**
 * Create a default recipient state for a new contact.
 */
function createDefaultRecipientState(
  contactId: ContactId,
  timestamp: Timestamp,
): RecipientState {
  return {
    contactId,
    relationship: {
      responsiveness: "unknown",
      reciprocity: "balanced",
      familiarity: "new",
      conflictHistory: "none",
      confidence: 0,
    },
    preferences: {
      brevity: "unknown",
      directness: "unknown",
      emojiUsage: "unknown",
      schedulingStyle: "unknown",
      confidence: 0,
    },
    avgResponseTime: null,
    lastInteraction: timestamp,
    timezone: null,
    activeHours: null,
  };
}

/**
 * Simple intent detection from draft text patterns.
 */
function detectIntentFromDraft(draftText: string): {
  goal: IntentState["detectedGoal"];
  confidence: number;
} {
  const text = draftText.toLowerCase();

  if (
    text.includes("meet") ||
    text.includes("schedule") ||
    text.includes("calendar")
  ) {
    return { goal: "schedule_meeting", confidence: 0.6 };
  }

  if (
    text.includes("please") &&
    (text.includes("send") || text.includes("provide"))
  ) {
    return { goal: "request_action", confidence: 0.5 };
  }

  if (
    text.includes("?") ||
    text.includes("what") ||
    text.includes("how") ||
    text.includes("when")
  ) {
    return { goal: "request_information", confidence: 0.4 };
  }

  if (
    text.includes("update") ||
    text.includes("status") ||
    text.includes("progress")
  ) {
    return { goal: "provide_update", confidence: 0.5 };
  }

  if (
    text.includes("follow up") ||
    text.includes("following up") ||
    text.includes("checking in")
  ) {
    return { goal: "follow_up", confidence: 0.6 };
  }

  if (
    text.includes("received") ||
    text.includes("got your") ||
    text.includes("thanks for sending")
  ) {
    return { goal: "confirm_receipt", confidence: 0.6 };
  }

  if (text.includes("introduce") || text.includes("meet")) {
    return { goal: "make_introduction", confidence: 0.4 };
  }

  if (
    text.includes("unfortunately") ||
    text.includes("cannot") ||
    text.includes("can't") ||
    text.includes("decline")
  ) {
    return { goal: "decline_gracefully", confidence: 0.5 };
  }

  return { goal: "unknown", confidence: 0 };
}

/**
 * Extract busy days from calendar events.
 */
function extractBusyDays(events: CalendarUpdate["events"]): string[] {
  const busyDays: Set<string> = new Set();

  for (const event of events) {
    if (event.isAllDay) {
      const date = new Date(event.startTime);
      busyDays.add(date.toISOString().split("T")[0]);
    }
  }

  return Array.from(busyDays);
}

/**
 * Extract available meeting windows from calendar events.
 */
function extractAvailableWindows(
  events: CalendarUpdate["events"],
): { start: string; end: string }[] {
  // Default windows if no calendar data
  if (events.length === 0) {
    return [{ start: "09:00", end: "17:00" }];
  }

  // Simple implementation - return gaps between events
  // A full implementation would analyze patterns and find free slots
  return [
    { start: "09:00", end: "12:00" },
    { start: "13:00", end: "17:00" },
  ];
}

/**
 * Detect PII patterns in text.
 */
function detectPII(text: string): boolean {
  const piiPatterns = [
    /\b\d{3}[-.]?\d{2}[-.]?\d{4}\b/, // SSN
    /\b\d{16}\b/, // Credit card
    /\b[A-Z]{2}\d{6,9}\b/i, // Passport
    /\b\d{9}\b/, // Bank account
  ];

  return piiPatterns.some((pattern) => pattern.test(text));
}

/**
 * Detect financial content patterns in text.
 */
function detectFinancialContent(text: string): boolean {
  const financialKeywords = [
    "invoice",
    "payment",
    "transfer",
    "bank account",
    "routing number",
    "wire",
    "ach",
    "salary",
    "compensation",
    "stock options",
  ];

  return financialKeywords.some((keyword) => text.includes(keyword));
}

/**
 * Detect legal content patterns in text.
 */
function detectLegalContent(text: string): boolean {
  const legalKeywords = [
    "contract",
    "agreement",
    "lawsuit",
    "litigation",
    "attorney",
    "lawyer",
    "legal",
    "liability",
    "indemnify",
    "terminate",
  ];

  return legalKeywords.some((keyword) => text.includes(keyword));
}

/**
 * Detect health content patterns in text.
 */
function detectHealthContent(text: string): boolean {
  const healthKeywords = [
    "diagnosis",
    "prescription",
    "treatment",
    "medical",
    "doctor",
    "hospital",
    "symptoms",
    "condition",
    "medication",
    "therapy",
  ];

  return healthKeywords.some((keyword) => text.includes(keyword));
}

/**
 * Detect confidential content patterns in text.
 */
function detectConfidentialContent(text: string): boolean {
  const confidentialKeywords = [
    "confidential",
    "proprietary",
    "secret",
    "classified",
    "restricted",
    "internal only",
    "do not share",
    "nda",
    "trade secret",
  ];

  return confidentialKeywords.some((keyword) => text.includes(keyword));
}

/**
 * Calculate overall risk level based on multiple factors.
 */
function calculateRiskLevel(
  recipientCount: number,
  unknownRecipients: number,
  sensitivityFlags: RiskState["sensitivityFlags"],
): "low" | "medium" | "high" {
  let riskScore = 0;

  // Recipient factors
  if (recipientCount > 20) riskScore += 2;
  else if (recipientCount > 5) riskScore += 1;

  if (unknownRecipients > 0) riskScore += 1;
  if (unknownRecipients > 3) riskScore += 1;

  // Sensitivity factors
  if (sensitivityFlags.containsPII) riskScore += 3;
  if (sensitivityFlags.containsFinancial) riskScore += 2;
  if (sensitivityFlags.containsLegal) riskScore += 2;
  if (sensitivityFlags.containsHealth) riskScore += 2;
  if (sensitivityFlags.containsConfidential) riskScore += 3;

  if (riskScore >= 5) return "high";
  if (riskScore >= 2) return "medium";
  return "low";
}
