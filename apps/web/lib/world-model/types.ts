/**
 * World Model Types
 *
 * Type definitions for the intelligent auto-complete system's world model architecture.
 * These types represent the complete state of the user's communication context,
 * including recipients, intents, obligations, and risk assessment.
 */

// =============================================================================
// PRIMITIVE TYPES
// =============================================================================

/** Unique identifier for a contact */
export type ContactId = string;

/** Unix timestamp in milliseconds */
export type Timestamp = number;

/** Duration in milliseconds */
export type Duration = number;

/** IANA timezone format (e.g., 'America/New_York') */
export type Timezone = string;

/** Time in HH:MM format (e.g., '09:00') */
export type Time = string;

/** Day of the week */
export type DayOfWeek =
  | "sunday"
  | "monday"
  | "tuesday"
  | "wednesday"
  | "thursday"
  | "friday"
  | "saturday";

// =============================================================================
// SUPPORTING TYPES
// =============================================================================

/** Time range with start and end times */
export interface TimeRange {
  start: Time;
  end: Time;
}

/** A slot value with confidence and source tracking */
export interface SlotValue {
  value: unknown;
  confidence: number;
  source: string;
}

/** An action that may be available to the user */
export interface SupportedAction {
  type: string;
  available: boolean;
  reason?: string;
}

/** Candidate entity for disambiguation */
export interface Candidate {
  id: string;
  label: string;
  score: number;
}

// =============================================================================
// EVENT PAYLOAD TYPES
// =============================================================================

/** Payload for an incoming message event */
export interface IncomingMessage {
  messageId: string;
  threadId: string | null;
  channel: CompositionContext["channel"];
  senderId: ContactId;
  content: string;
  timestamp: Timestamp;
  metadata?: Record<string, unknown>;
}

/** Payload for an outgoing message event */
export interface OutgoingMessage {
  messageId: string;
  threadId: string | null;
  channel: CompositionContext["channel"];
  recipientIds: ContactId[];
  content: string;
  timestamp: Timestamp;
  metadata?: Record<string, unknown>;
}

/** Payload for a calendar synchronization event */
export interface CalendarUpdate {
  events: CalendarEvent[];
  syncedAt: Timestamp;
}

/** A calendar event from sync */
export interface CalendarEvent {
  eventId: string;
  title: string;
  startTime: Timestamp;
  endTime: Timestamp;
  attendees: ContactId[];
  location?: string;
  isAllDay: boolean;
}

/** Payload for a user typing event */
export interface PartialComposition {
  draftText: string;
  cursorPosition: number;
  channel: CompositionContext["channel"];
  threadId: string | null;
}

/** Payload for a user confirmation event */
export interface Confirmation {
  confirmationType: "entity" | "intent" | "commitment" | "other";
  confirmedValue: unknown;
  originalQuestion?: string;
}

/** Payload for an accepted completion event */
export interface AcceptedCompletion {
  completionId: string;
  completionText: string;
  acceptedAt: Timestamp;
  modifiedBeforeAccepting: boolean;
  finalText?: string;
}

// =============================================================================
// COMPOSITION CONTEXT
// =============================================================================

/**
 * The current composition context representing the active message being drafted.
 * Contains information about the channel, recipients, and composition state.
 */
export interface CompositionContext {
  /** The communication channel being used */
  channel: "email" | "slack" | "discord" | "whatsapp" | "imessage" | "matrix";

  /** Thread identifier, null for new conversations */
  threadId: string | null;

  /** Whether this is a new message, reply, or forward */
  compositionMode: "new" | "reply" | "forward";

  /** Current draft text content */
  draftText: string;

  /** Current cursor position in the draft */
  cursorPosition: number;

  /** Selected text range, if any */
  selectionRange: { start: number; end: number } | null;

  /** Set of recipient contact IDs */
  recipientSet: ContactId[];

  /** Whether this is a group conversation */
  isGroupThread: boolean;

  /** Recent message IDs for context */
  recentMessageIds: string[];

  /** Primary language of the composition */
  language: string;

  /** User-specified style override */
  styleOverride: "formal" | "casual" | null;

  /** Reference timestamp for time-based calculations */
  referenceTime: Timestamp;

  /** Assumptions for parsing time references */
  timeParsingAssumptions: {
    locale: string;
    businessHoursStart: number;
    businessHoursEnd: number;
    weekStartsOn: "sunday" | "monday";
  };
}

// =============================================================================
// RECIPIENT STATE
// =============================================================================

/**
 * State representing a recipient's relationship, preferences, and interaction patterns.
 * Used to personalize completions and predict responses.
 */
export interface RecipientState {
  /** The recipient's contact ID */
  contactId: string;

  /** Relationship dynamics with this recipient */
  relationship: {
    /** How quickly they typically respond */
    responsiveness: "fast" | "normal" | "slow" | "unknown";

    /** Balance of who initiates conversations */
    reciprocity: "balanced" | "i_initiate_more" | "they_initiate_more";

    /** Level of familiarity in the relationship */
    familiarity: "new" | "occasional" | "regular" | "close";

    /** History of conflicts or disagreements */
    conflictHistory: "none" | "minor" | "significant";

    /** Confidence in this relationship assessment (0-1) */
    confidence: number;
  };

  /** Communication preferences for this recipient */
  preferences: {
    /** Preferred message length */
    brevity: "concise" | "detailed" | "unknown";

    /** Preferred communication directness */
    directness: "direct" | "diplomatic" | "unknown";

    /** Emoji usage patterns */
    emojiUsage: "frequent" | "rare" | "never" | "unknown";

    /** Preferred scheduling approach */
    schedulingStyle: "specific_options" | "open_ended" | "unknown";

    /** Confidence in preference assessment (0-1) */
    confidence: number;
  };

  /** Average response time in milliseconds, null if unknown */
  avgResponseTime: Duration | null;

  /** Timestamp of last interaction */
  lastInteraction: Timestamp;

  /** Recipient's timezone, null if unknown */
  timezone: Timezone | null;

  /** Recipient's typical active hours, null if unknown */
  activeHours: TimeRange[] | null;
}

// =============================================================================
// INTENT STATE
// =============================================================================

/**
 * The detected intent and goal structure of the current message.
 * Includes slot-filling for structured actions like scheduling.
 */
export interface IntentState {
  /** The primary detected goal of the message */
  detectedGoal:
    | "schedule_meeting"
    | "request_action"
    | "request_information"
    | "provide_update"
    | "follow_up"
    | "confirm_receipt"
    | "make_introduction"
    | "maintain_relationship"
    | "decline_gracefully"
    | "unknown";

  /** Confidence in the detected goal (0-1) */
  confidence: number;

  /** Slots required to complete this intent */
  requiredSlots: string[];

  /** Slots that have been filled with values */
  filledSlots: Map<string, SlotValue>;

  /** Slots that still need values */
  missingSlots: string[];

  /** Who owns/initiated this goal */
  goalOwner: "me" | "them" | "shared";

  /** Description of what success looks like */
  successCriteria: string;

  /** Actions available for this intent */
  supportedActions: SupportedAction[];
}

// =============================================================================
// OBLIGATION LEDGER
// =============================================================================

/**
 * An open loop representing an unresolved item requiring attention.
 * Examples: unanswered questions, pending decisions, follow-up items.
 */
export interface OpenLoop {
  /** Unique identifier for this open loop */
  id: string;

  /** Human-readable description of the open item */
  description: string;

  /** Who is responsible for resolving this */
  owner: "me" | "them" | "shared";

  /** When this open loop was created */
  createdAt: Timestamp;

  /** The message that created this open loop */
  sourceMessageId: string;

  /** When this should be resolved by, if applicable */
  dueDate?: Timestamp;

  /** How urgent this open loop is */
  urgency: "low" | "medium" | "high";

  /** Other items that must be resolved first */
  blockingDependencies: string[];

  /** Current status of this open loop */
  status: "open" | "resolved" | "stale";

  /** Whether this applies to the thread or specific recipient */
  scope: "thread" | "recipient";

  /** Contacts assigned to this open loop */
  assignedTo: ContactId[];

  /** Confidence in this detection (0-1) */
  confidence: number;
}

/**
 * A commitment made by either party that should be tracked.
 * Examples: promises to send documents, agreed meeting times.
 */
export interface Commitment {
  /** Unique identifier for this commitment */
  id: string;

  /** Human-readable description of the commitment */
  description: string;

  /** Who made this commitment */
  committedBy: "me" | "them";

  /** Who the commitment was made to */
  committedTo: ContactId;

  /** When the commitment should be fulfilled, if applicable */
  dueDate?: Timestamp;

  /** The message containing this commitment */
  sourceMessageId: string;

  /** Current status of this commitment */
  status: "pending" | "fulfilled" | "broken";

  /** Confidence in this detection (0-1) */
  confidence: number;
}

/**
 * Ledger tracking all open loops and commitments in the conversation.
 */
export interface ObligationLedger {
  /** Unresolved items requiring attention */
  openLoops: OpenLoop[];

  /** Promises and agreements being tracked */
  commitments: Commitment[];
}

// =============================================================================
// GROUNDING STATE
// =============================================================================

/**
 * An entity mentioned in the conversation that may need resolution.
 */
export interface EntityMention {
  /** The text as it appears in the message */
  surfaceForm: string;

  /** The type of entity */
  entityType: "person" | "document" | "event" | "time" | "place" | "project";

  /** The resolved entity ID, null if not resolved */
  resolvedTo: string | null;

  /** Candidate entities for disambiguation */
  candidates: Candidate[];

  /** Confidence in the resolution (0-1) */
  confidence: number;

  /** Whether disambiguation is needed */
  isAmbiguous: boolean;
}

/**
 * A resolved reference (pronoun, demonstrative, etc.) to an entity.
 */
export interface ResolvedReference {
  /** The entity this reference points to */
  referent: string;

  /** Confidence in the resolution (0-1) */
  confidence: number;

  /** Whether user confirmation should be requested */
  needsConfirmation: boolean;
}

/**
 * State tracking entity mentions and coreference resolution.
 */
export interface GroundingState {
  /** All entity mentions in the current context */
  entities: EntityMention[];

  /** Map of surface forms to their resolved references */
  coreferences: Map<string, ResolvedReference>;
}

// =============================================================================
// RISK STATE
// =============================================================================

/**
 * Risk assessment for the current composition.
 * Determines what types of completions are safe to show.
 */
export interface RiskState {
  /** Flags for sensitive content detection */
  sensitivityFlags: {
    containsPII: boolean;
    containsFinancial: boolean;
    containsLegal: boolean;
    containsHealth: boolean;
    containsConfidential: boolean;
  };

  /** Claims that should never be made in completions */
  forbiddenClaims: string[];

  /** Risk assessment for the recipient(s) */
  recipientRisk: {
    isExternalDomain: boolean;
    isUnknownContact: boolean;
    isLargeGroup: boolean;
    riskLevel: "low" | "medium" | "high";
  };

  /** Which suggestion modes are allowed given current risk */
  allowedSuggestionModes: {
    ghostText: boolean;
    dropdown: boolean;
    nudge: boolean;
    outcomePreview: boolean;
  };

  /** Reasons why ghost text may be blocked */
  ghostTextBlockers: string[];
}

// =============================================================================
// OUTCOME MODEL
// =============================================================================

/**
 * Predictions and recommendations for message outcomes.
 */
export interface OutcomeModel {
  /** Weights for different optimization objectives */
  objectiveWeights: {
    responseSpeed: number;
    clarity: number;
    relationshipWarmth: number;
    complianceRisk: number;
  };

  /** Predicted recipient action distribution */
  predictedRecipientAction: {
    distribution: {
      reply: number;
      ignore: number;
      decline: number;
      escalate: number;
    };
    confidence: number;
  };

  /** Predicted time to response */
  timeToResponse: {
    bucket: "<1h" | "1-4h" | "4-24h" | "1-3d" | ">3d" | "unknown";
    confidence: number;
  };

  /** Recommended communication strategy */
  recommendedStrategy:
    | "direct_ask"
    | "soften_tone"
    | "add_options"
    | "provide_context_first"
    | "wait_for_response"
    | null;
}

// =============================================================================
// UNCERTAINTY STATE
// =============================================================================

/**
 * An unknown or uncertain piece of information.
 */
export interface Unknown {
  /** The field or piece of information that is unknown */
  field: string;

  /** Why this information is unknown */
  reason: "missing_data" | "ambiguous" | "stale" | "conflicting";

  /** How this unknown affects completion quality */
  impact: "blocks_completion" | "reduces_quality" | "cosmetic";
}

/**
 * A question that could clarify uncertainty.
 */
export interface ClarifyingQuestion {
  /** Unique identifier for this question */
  id: string;

  /** The question to ask */
  question: string;

  /** Possible answer options, if applicable */
  options: string[];

  /** Priority for asking this question */
  priority: "high" | "medium" | "low";
}

/**
 * State tracking uncertainty and information gaps.
 */
export interface UncertaintyState {
  /** List of unknown or uncertain information */
  unknowns: Unknown[];

  /** Questions that could resolve uncertainty */
  questionsToResolve: ClarifyingQuestion[];

  /** Confidence levels for each field in the world state */
  confidenceByField: Map<string, number>;

  /** Whether ghost text can be shown given current uncertainty */
  ghostTextEligible: boolean;

  /** Reasons why ghost text may be blocked */
  ghostTextBlockers: string[];
}

// =============================================================================
// POLICY DEFINITIONS
// =============================================================================

/**
 * Policy rules specific to a communication channel.
 */
export interface ChannelPolicy {
  /** The channel this policy applies to */
  channel: string;

  /** Rules for this channel */
  rules: {
    /** Maximum length for a single completion */
    maxCompletionLength: number;

    /** Maximum total message length */
    maxTotalLength: number;

    /** Formatting options allowed in this channel */
    formattingAllowed: ("bullets" | "headers" | "links" | "code")[];

    /** Whether a subject line is required, optional, or forbidden */
    subjectLinePolicy: "required" | "optional" | "forbidden";

    /** Maximum subject line length, null if not applicable */
    subjectLineMaxLength: number | null;

    /** Whether a signature is required */
    signatureRequired: boolean;

    /** Expected formality level */
    formalityExpectation: "formal" | "casual" | "match_recipient";
  };

  /** Phrases that should never appear in completions for this channel */
  forbiddenPhrases: string[];
}

/**
 * User-defined policy preferences and constraints.
 */
export interface UserPolicy {
  /** User preference rules */
  rules: {
    /** Default sign-off for messages */
    defaultSignOff: string;

    /** Preferred meeting time windows */
    preferredMeetingWindows: TimeRange[];

    /** Maximum assertiveness level for completions */
    maxAssertivenessLevel: "gentle" | "direct" | "firm";

    /** Maximum sentences per completion */
    maxSentencesPerCompletion: number;
  };

  /** Hard constraints that must never be violated */
  hardConstraints: {
    /** Days when meetings should not be scheduled */
    noMeetingsOn: DayOfWeek[];

    /** Time after which messages should not be sent, null if no limit */
    noMessagesAfter: Time | null;

    /** Topics or terms to never mention */
    neverMention: string[];

    /** Content types requiring explicit approval before sending */
    requireApprovalFor: string[];
  };

  /** Soft constraints that should be followed when possible */
  softConstraints: {
    /** Avoid pushy or aggressive language */
    avoidBeingPushy: boolean;

    /** Prefer shorter completions */
    keepCompletionsShort: boolean;

    /** Match the recipient's communication style */
    matchRecipientTone: boolean;
  };
}

// =============================================================================
// EVENT TAXONOMY
// =============================================================================

/**
 * Provenance information for inference events.
 * Tracks how inferences were made and whether they can be invalidated.
 */
export interface InferenceProvenance {
  /** Version of the model that made this inference */
  modelVersion: string;

  /** Confidence in this inference (0-1) */
  confidence: number;

  /** Message IDs that contributed to this inference */
  sourceMessageIds: string[];

  /** Event IDs that contributed to this inference */
  sourceEventIds: string[];

  /** Whether this inference can be invalidated by new information */
  canBeInvalidated: boolean;

  /** Event ID that invalidated this inference, if applicable */
  invalidatedBy?: string;
}

/**
 * Observation events represent ground truth that is immutable.
 * These are direct observations of user or system actions.
 */
export type ObservationEvent =
  | { type: "MESSAGE_RECEIVED"; payload: IncomingMessage; timestamp: Timestamp }
  | { type: "MESSAGE_SENT"; payload: OutgoingMessage; timestamp: Timestamp }
  | { type: "CALENDAR_SYNC"; payload: CalendarUpdate; timestamp: Timestamp }
  | { type: "USER_TYPING"; payload: PartialComposition; timestamp: Timestamp }
  | { type: "USER_CONFIRMED"; payload: Confirmation; timestamp: Timestamp }
  | {
      type: "COMPLETION_ACCEPTED";
      payload: AcceptedCompletion;
      timestamp: Timestamp;
    };

/**
 * Inference events are derived from observations and can be invalidated.
 */
export type InferenceEvent = {
  type:
    | "ENTITY_EXTRACTED"
    | "OBLIGATION_DETECTED"
    | "REFERENCE_RESOLVED"
    | "INTENT_CLASSIFIED";
  payload: unknown;
  provenance: InferenceProvenance;
};

/**
 * Unified world event that can be either an observation or inference.
 * This is the primary event type stored in the event log.
 */
export interface WorldEvent {
  /** Unique identifier for this event */
  id: string;

  /** User ID this event belongs to */
  userId: string;

  /** Thread ID this event is associated with, null for global events */
  threadId: string | null;

  /** The type of event (e.g., 'MESSAGE_RECEIVED', 'ENTITY_EXTRACTED') */
  eventType: string;

  /** Whether this is an observation (ground truth) or inference (derived) */
  kind: "observation" | "inference";

  /** The event payload data */
  payload: unknown;

  /** Schema version for payload interpretation */
  schemaVersion: number;

  /** When this event occurred */
  timestamp: Timestamp;

  // Inference-specific fields (null for observations)

  /** Model version that produced this inference, null for observations */
  modelVersion: string | null;

  /** Confidence in this inference, null for observations */
  confidence: number | null;

  /** Event IDs that contributed to this inference */
  sourceEventIds: string[];

  /** Event ID that invalidated this inference, null if still valid */
  invalidatedByEventId: string | null;

  /** When this inference was invalidated, null if still valid */
  invalidatedAt: Timestamp | null;
}

// =============================================================================
// CORE WORLD STATE
// =============================================================================

/**
 * The complete world state representing all context for the auto-complete system.
 * This is the primary data structure that drives completion generation.
 */
export interface WorldState {
  /** Current composition context */
  activeComposition: CompositionContext;

  /** State for each recipient in the conversation */
  recipients: Map<ContactId, RecipientState>;

  /** Detected intent and goal structure */
  intent: IntentState;

  /** Open loops and commitments */
  obligations: ObligationLedger;

  /** Entity mentions and coreference resolution */
  grounding: GroundingState;

  /** Channel-specific policy rules */
  channelPolicy: ChannelPolicy;

  /** User-defined policy preferences */
  userPolicy: UserPolicy;

  /** Risk assessment for current composition */
  risk: RiskState;

  /** Uncertainty and information gaps */
  uncertainty: UncertaintyState;

  /** Outcome predictions and recommendations */
  outcomeModel: OutcomeModel;
}
