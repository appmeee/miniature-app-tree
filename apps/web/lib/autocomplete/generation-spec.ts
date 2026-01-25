/**
 * Generation Spec Builder
 *
 * Builds GenerationSpec from WorldState - the structured input for the LLM layer.
 * This module transforms the rich world model state into a format optimized for
 * generation, applying policies and computing derived values.
 */

import type {
  WorldState,
  ContactId,
  RecipientState,
  RiskState,
  ChannelPolicy,
  UserPolicy,
  IntentState,
  CompositionContext,
} from '../world-model/types';

// =============================================================================
// GENERATION SPEC TYPES
// =============================================================================

/**
 * An element that must be included in the generated completion.
 */
export interface RequiredElement {
  /** Type of required element */
  type: 'topic' | 'question' | 'commitment' | 'greeting' | 'closing' | 'reference';
  /** Description of the element */
  description: string;
  /** Priority for inclusion (higher = more important) */
  priority: number;
  /** Source that identified this requirement */
  source: 'intent' | 'obligation' | 'policy' | 'context';
}

/**
 * An element that must not appear in the generated completion.
 */
export interface ForbiddenElement {
  /** Type of forbidden element */
  type: 'topic' | 'phrase' | 'claim' | 'tone' | 'format';
  /** Pattern or description of what to avoid */
  pattern: string;
  /** Why this is forbidden */
  reason: string;
  /** Severity of violation */
  severity: 'hard' | 'soft';
}

/**
 * The structured input specification for the LLM generation layer.
 * Built from WorldState, this contains all context needed for completion generation.
 */
export interface GenerationSpec {
  /** Unique identifier for this generation request */
  requestId: string;

  /** Version of the world state this spec was built from */
  stateVersion: string;

  /** SHA-256 hash of the spec content for correlation and deduplication */
  specHash: string;

  /** Generation mode determining the type of output */
  mode: 'continuation' | 'rewrite' | 'options';

  /** Number of candidate completions requested */
  nCandidatesRequested: number;

  /** Draft context for generation */
  draft: {
    /** Current draft text */
    text: string;
    /** Current cursor position in the draft */
    cursorPosition: number;
    /** Text before the cursor position */
    precedingContext: string;
    /** Text after the cursor position */
    followingContext: string;
  };

  /** Target outcome specification */
  targetOutcome: {
    /** High-level goal description */
    goal: string;
    /** Specific criteria for successful completion */
    successCriteria: string[];
  };

  /** Elements that must be included in completions */
  requiredElements: RequiredElement[];

  /** Elements that must not appear in completions */
  forbiddenElements: ForbiddenElement[];

  /** Style constraints for generation */
  style: {
    /** Tone of the completion */
    tone: 'formal' | 'casual' | 'match_recipient';
    /** Maximum length in characters */
    maxLength: number;
    /** Allowed formatting styles */
    formatting: ('bullets' | 'paragraphs' | 'single_line')[];
    /** Sign-off to use, null if none */
    signOff: string | null;
    /** Language for the completion */
    language: string;
  };

  /** Channel-specific constraints */
  channel: {
    /** Platform identifier */
    platform: string;
    /** Maximum total message length */
    maxTotalLength: number;
    /** Subject line policy */
    subjectLinePolicy: 'required' | 'optional' | 'forbidden';
  };

  /** Context about recipients for personalization */
  recipientContext: {
    /** Summary of relationship with recipients */
    relationshipSummary: string;
    /** Hints about recipient preferences */
    preferenceHints: string[];
    /** Recent topics discussed */
    recentTopics: string[];
  };

  /** Minimum confidence threshold for completions */
  confidenceThreshold: number;

  /** Whether to allow action proposals in completions */
  allowActionProposals: boolean;

  /** List of available actions that can be proposed */
  availableActions: string[];

  /** Privacy metadata for audit and compliance */
  _privacyMeta: {
    /** Whether PII was redacted from the spec */
    piiRedacted: boolean;
    /** List of fields that were omitted for privacy */
    fieldsOmitted: string[];
  };
}

// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

/**
 * Generates a unique request ID using crypto.randomUUID().
 */
export function generateRequestId(): string {
  return crypto.randomUUID();
}

/**
 * Computes SHA-256 hash of the generation spec content.
 * Uses crypto.subtle.digest for secure hashing.
 *
 * @param spec - The spec to hash (without the specHash field)
 * @returns Promise resolving to the hex-encoded SHA-256 hash
 */
export async function computeSpecHash(
  spec: Omit<GenerationSpec, 'specHash'>
): Promise<string> {
  // Create a deterministic string representation with deeply sorted keys
  function sortObjectKeys(obj: unknown): unknown {
    if (Array.isArray(obj)) {
      return obj.map(sortObjectKeys);
    }
    if (obj !== null && typeof obj === 'object') {
      const sorted: Record<string, unknown> = {};
      Object.keys(obj as Record<string, unknown>)
        .sort()
        .forEach((key) => {
          sorted[key] = sortObjectKeys((obj as Record<string, unknown>)[key]);
        });
      return sorted;
    }
    return obj;
  }

  const sortedSpec = sortObjectKeys(spec);
  const content = JSON.stringify(sortedSpec);
  const encoder = new TextEncoder();
  const data = encoder.encode(content);

  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  const hashHex = hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');

  return hashHex;
}

/**
 * Extracts draft context from the active composition.
 */
function extractDraftContext(composition: CompositionContext): GenerationSpec['draft'] {
  const { draftText, cursorPosition } = composition;

  return {
    text: draftText,
    cursorPosition,
    precedingContext: draftText.slice(0, cursorPosition),
    followingContext: draftText.slice(cursorPosition),
  };
}

/**
 * Builds target outcome from intent state.
 */
function buildTargetOutcome(intent: IntentState): GenerationSpec['targetOutcome'] {
  const goalDescriptions: Record<IntentState['detectedGoal'], string> = {
    schedule_meeting: 'Schedule a meeting with the recipient(s)',
    request_action: 'Request the recipient to take a specific action',
    request_information: 'Ask for information from the recipient',
    provide_update: 'Provide an update on a topic or situation',
    follow_up: 'Follow up on a previous conversation or commitment',
    confirm_receipt: 'Confirm receipt of information or a request',
    make_introduction: 'Introduce parties to each other',
    maintain_relationship: 'Maintain or strengthen the relationship',
    decline_gracefully: 'Politely decline a request or invitation',
    unknown: 'Complete the message appropriately',
  };

  const successCriteria: string[] = [];

  // Add success criteria based on intent
  if (intent.successCriteria) {
    successCriteria.push(intent.successCriteria);
  }

  // Add criteria based on missing slots
  if (intent.missingSlots.length > 0) {
    successCriteria.push(`Address missing information: ${intent.missingSlots.join(', ')}`);
  }

  // Add criteria based on goal owner
  if (intent.goalOwner === 'them') {
    successCriteria.push('Respond to their request or need');
  } else if (intent.goalOwner === 'shared') {
    successCriteria.push('Advance the shared objective');
  }

  return {
    goal: goalDescriptions[intent.detectedGoal],
    successCriteria,
  };
}

/**
 * Builds required elements from world state.
 */
function buildRequiredElements(state: WorldState): RequiredElement[] {
  const required: RequiredElement[] = [];

  // Add required elements from open loops that are mine to resolve
  for (const loop of state.obligations.openLoops) {
    if (loop.owner === 'me' && loop.status === 'open') {
      required.push({
        type: 'topic',
        description: loop.description,
        priority: loop.urgency === 'high' ? 3 : loop.urgency === 'medium' ? 2 : 1,
        source: 'obligation',
      });
    }
  }

  // Add required elements from commitments I made
  for (const commitment of state.obligations.commitments) {
    if (commitment.committedBy === 'me' && commitment.status === 'pending') {
      required.push({
        type: 'commitment',
        description: commitment.description,
        priority: 2,
        source: 'obligation',
      });
    }
  }

  // Add required elements from intent
  if (state.intent.detectedGoal !== 'unknown') {
    for (const slot of state.intent.missingSlots) {
      required.push({
        type: 'question',
        description: `Gather information for: ${slot}`,
        priority: 2,
        source: 'intent',
      });
    }
  }

  // Add greeting if new conversation and formal channel
  if (
    state.activeComposition.compositionMode === 'new' &&
    state.channelPolicy.rules.formalityExpectation === 'formal'
  ) {
    required.push({
      type: 'greeting',
      description: 'Include appropriate greeting',
      priority: 3,
      source: 'policy',
    });
  }

  // Add closing if signature required
  if (state.channelPolicy.rules.signatureRequired) {
    required.push({
      type: 'closing',
      description: 'Include sign-off',
      priority: 3,
      source: 'policy',
    });
  }

  return required;
}

/**
 * Builds forbidden elements from risk state and policies.
 */
function buildForbiddenElements(
  risk: RiskState,
  channelPolicy: ChannelPolicy,
  userPolicy: UserPolicy,
  uncertainty: WorldState['uncertainty']
): ForbiddenElement[] {
  const forbidden: ForbiddenElement[] = [];

  // Add forbidden claims from risk state
  for (const claim of risk.forbiddenClaims) {
    forbidden.push({
      type: 'claim',
      pattern: claim,
      reason: 'Identified as risky or inaccurate claim',
      severity: 'hard',
    });
  }

  // Add forbidden phrases from channel policy
  for (const phrase of channelPolicy.forbiddenPhrases) {
    forbidden.push({
      type: 'phrase',
      pattern: phrase,
      reason: `Not allowed on ${channelPolicy.channel}`,
      severity: 'hard',
    });
  }

  // Add never mention items from user policy
  for (const item of userPolicy.hardConstraints.neverMention) {
    forbidden.push({
      type: 'topic',
      pattern: item,
      reason: 'User policy: never mention',
      severity: 'hard',
    });
  }

  // Add tone restrictions based on assertiveness
  if (userPolicy.rules.maxAssertivenessLevel === 'gentle') {
    forbidden.push({
      type: 'tone',
      pattern: 'demanding or aggressive language',
      reason: 'User prefers gentle communication',
      severity: 'soft',
    });
  }

  // Add restrictions from uncertainty that blocks completion
  for (const unknown of uncertainty.unknowns) {
    if (unknown.impact === 'blocks_completion') {
      forbidden.push({
        type: 'claim',
        pattern: `Specific claims about: ${unknown.field}`,
        reason: `Information is ${unknown.reason}`,
        severity: 'hard',
      });
    }
  }

  // Add restrictions based on sensitivity flags
  if (risk.sensitivityFlags.containsPII) {
    forbidden.push({
      type: 'topic',
      pattern: 'Personal identifying information',
      reason: 'PII detected in context',
      severity: 'hard',
    });
  }

  if (risk.sensitivityFlags.containsConfidential) {
    forbidden.push({
      type: 'topic',
      pattern: 'Confidential business information',
      reason: 'Confidential content detected',
      severity: 'hard',
    });
  }

  return forbidden;
}

/**
 * Determines the tone based on policies and recipient context.
 */
function determineTone(
  composition: CompositionContext,
  channelPolicy: ChannelPolicy,
  userPolicy: UserPolicy
): GenerationSpec['style']['tone'] {
  // User override takes precedence
  if (composition.styleOverride === 'formal') {
    return 'formal';
  }
  if (composition.styleOverride === 'casual') {
    return 'casual';
  }

  // Match recipient if user prefers that
  if (userPolicy.softConstraints.matchRecipientTone) {
    return 'match_recipient';
  }

  // Otherwise use channel expectation
  return channelPolicy.rules.formalityExpectation;
}

/**
 * Builds style constraints from policies.
 */
function buildStyleConstraints(
  state: WorldState
): GenerationSpec['style'] {
  const { activeComposition, channelPolicy, userPolicy } = state;

  // Determine max length
  const maxLength = Math.min(
    channelPolicy.rules.maxCompletionLength,
    userPolicy.rules.maxSentencesPerCompletion * 100 // Rough estimate: 100 chars per sentence
  );

  // Determine allowed formatting
  const formatting: GenerationSpec['style']['formatting'] = [];
  if (channelPolicy.rules.formattingAllowed.includes('bullets')) {
    formatting.push('bullets');
  }
  formatting.push('paragraphs');
  if (userPolicy.softConstraints.keepCompletionsShort) {
    formatting.push('single_line');
  }

  return {
    tone: determineTone(activeComposition, channelPolicy, userPolicy),
    maxLength,
    formatting,
    signOff: userPolicy.rules.defaultSignOff || null,
    language: activeComposition.language,
  };
}

/**
 * Summarizes recipient context for the spec.
 */
function summarizeRecipientContext(
  recipients: Map<ContactId, RecipientState>
): GenerationSpec['recipientContext'] {
  const recipientArray = Array.from(recipients.values());

  if (recipientArray.length === 0) {
    return {
      relationshipSummary: 'No recipients identified',
      preferenceHints: [],
      recentTopics: [],
    };
  }

  // Build relationship summary
  const familiarityLevels = recipientArray.map((r) => r.relationship.familiarity);
  const dominantFamiliarity = getMostCommon(familiarityLevels);

  const relationshipParts: string[] = [];
  relationshipParts.push(`${recipientArray.length} recipient(s)`);
  relationshipParts.push(`primarily ${dominantFamiliarity} relationship`);

  // Check for any conflict history
  const hasConflict = recipientArray.some(
    (r) => r.relationship.conflictHistory !== 'none'
  );
  if (hasConflict) {
    relationshipParts.push('some prior tensions');
  }

  // Build preference hints
  const preferenceHints: string[] = [];

  // Brevity preferences
  const brevityPrefs = recipientArray.map((r) => r.preferences.brevity);
  if (brevityPrefs.every((p) => p === 'concise')) {
    preferenceHints.push('Recipients prefer concise messages');
  } else if (brevityPrefs.every((p) => p === 'detailed')) {
    preferenceHints.push('Recipients prefer detailed messages');
  }

  // Directness preferences
  const directnessPrefs = recipientArray.map((r) => r.preferences.directness);
  if (directnessPrefs.every((p) => p === 'direct')) {
    preferenceHints.push('Recipients prefer direct communication');
  } else if (directnessPrefs.every((p) => p === 'diplomatic')) {
    preferenceHints.push('Recipients prefer diplomatic communication');
  }

  // Emoji preferences
  const emojiPrefs = recipientArray.map((r) => r.preferences.emojiUsage);
  if (emojiPrefs.every((p) => p === 'never')) {
    preferenceHints.push('Avoid emojis');
  } else if (emojiPrefs.every((p) => p === 'frequent')) {
    preferenceHints.push('Emojis welcome');
  }

  return {
    relationshipSummary: relationshipParts.join(', '),
    preferenceHints,
    recentTopics: [], // Would be populated from conversation history
  };
}

/**
 * Gets the most common value in an array.
 * @throws Error if the array is empty
 */
function getMostCommon<T>(arr: T[]): T {
  if (arr.length === 0) {
    throw new Error('getMostCommon: cannot get most common value of an empty array');
  }

  const counts = new Map<T, number>();
  for (const item of arr) {
    counts.set(item, (counts.get(item) ?? 0) + 1);
  }

  let maxCount = 0;
  let result = arr[0];
  for (const [item, count] of counts) {
    if (count > maxCount) {
      maxCount = count;
      result = item;
    }
  }
  return result;
}

/**
 * Determines generation mode based on composition state.
 */
function determineMode(composition: CompositionContext): GenerationSpec['mode'] {
  // If there's a selection, it's a rewrite
  if (composition.selectionRange !== null) {
    return 'rewrite';
  }

  // If cursor is at end with some text, it's a continuation
  if (
    composition.draftText.length > 0 &&
    composition.cursorPosition === composition.draftText.length
  ) {
    return 'continuation';
  }

  // Default to options for empty or mid-cursor scenarios
  return 'options';
}

/**
 * Computes confidence threshold based on risk and uncertainty.
 */
function computeConfidenceThreshold(
  risk: RiskState,
  uncertainty: WorldState['uncertainty']
): number {
  let threshold = 0.7; // Base threshold

  // Increase threshold for higher risk
  if (risk.recipientRisk.riskLevel === 'high') {
    threshold += 0.15;
  } else if (risk.recipientRisk.riskLevel === 'medium') {
    threshold += 0.05;
  }

  // Increase threshold if there are blocking unknowns
  const blockingUnknowns = uncertainty.unknowns.filter(
    (u) => u.impact === 'blocks_completion'
  );
  if (blockingUnknowns.length > 0) {
    threshold += 0.1;
  }

  // Cap at 0.95
  return Math.min(threshold, 0.95);
}

/**
 * Gets available actions from intent state.
 */
function getAvailableActions(intent: IntentState): string[] {
  return intent.supportedActions
    .filter((action) => action.available)
    .map((action) => action.type);
}

/**
 * Generates a state version string based on timestamp.
 */
function generateStateVersion(): string {
  return `v${Date.now()}`;
}

// =============================================================================
// MAIN BUILDER FUNCTION
// =============================================================================

/**
 * Builds a GenerationSpec from WorldState.
 *
 * This function transforms the rich world model state into a structured
 * specification optimized for the LLM generation layer. It applies
 * channel and user policies, extracts relevant context, and computes
 * derived values needed for generation.
 *
 * @param state - The complete world state
 * @returns Promise resolving to the generation specification
 */
export async function buildGenerationSpec(state: WorldState): Promise<GenerationSpec> {
  const {
    activeComposition,
    recipients,
    intent,
    channelPolicy,
    userPolicy,
    risk,
    uncertainty,
  } = state;

  // Build the spec without hash first
  const specWithoutHash: Omit<GenerationSpec, 'specHash'> = {
    requestId: generateRequestId(),
    stateVersion: generateStateVersion(),

    mode: determineMode(activeComposition),
    nCandidatesRequested: uncertainty.ghostTextEligible ? 1 : 3,

    draft: extractDraftContext(activeComposition),
    targetOutcome: buildTargetOutcome(intent),

    requiredElements: buildRequiredElements(state),
    forbiddenElements: buildForbiddenElements(risk, channelPolicy, userPolicy, uncertainty),

    style: buildStyleConstraints(state),

    channel: {
      platform: activeComposition.channel,
      maxTotalLength: channelPolicy.rules.maxTotalLength,
      subjectLinePolicy: channelPolicy.rules.subjectLinePolicy,
    },

    recipientContext: summarizeRecipientContext(recipients),

    confidenceThreshold: computeConfidenceThreshold(risk, uncertainty),
    allowActionProposals: risk.allowedSuggestionModes.outcomePreview,
    availableActions: getAvailableActions(intent),

    _privacyMeta: {
      piiRedacted: risk.sensitivityFlags.containsPII,
      fieldsOmitted: computeOmittedFields(risk),
    },
  };

  // Compute the hash
  const specHash = await computeSpecHash(specWithoutHash);

  return {
    ...specWithoutHash,
    specHash,
  };
}

/**
 * Computes list of fields that were omitted for privacy.
 */
function computeOmittedFields(risk: RiskState): string[] {
  const omitted: string[] = [];

  if (risk.sensitivityFlags.containsPII) {
    omitted.push('personalIdentifiers');
  }
  if (risk.sensitivityFlags.containsFinancial) {
    omitted.push('financialData');
  }
  if (risk.sensitivityFlags.containsHealth) {
    omitted.push('healthInformation');
  }
  if (risk.sensitivityFlags.containsLegal) {
    omitted.push('legalDocuments');
  }
  if (risk.sensitivityFlags.containsConfidential) {
    omitted.push('confidentialContent');
  }

  return omitted;
}

/**
 * Synchronous version of buildGenerationSpec for environments
 * where async is not desired. Uses a placeholder hash.
 *
 * Note: For production use, prefer the async version to get
 * a proper cryptographic hash.
 *
 * @param state - The complete world state
 * @returns The generation specification with a placeholder hash
 */
export function buildGenerationSpecSync(state: WorldState): GenerationSpec {
  const {
    activeComposition,
    recipients,
    intent,
    channelPolicy,
    userPolicy,
    risk,
    uncertainty,
  } = state;

  // Generate a simple hash based on timestamp and random value
  const simpleHash = `sync-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

  return {
    requestId: generateRequestId(),
    stateVersion: generateStateVersion(),
    specHash: simpleHash,

    mode: determineMode(activeComposition),
    nCandidatesRequested: uncertainty.ghostTextEligible ? 1 : 3,

    draft: extractDraftContext(activeComposition),
    targetOutcome: buildTargetOutcome(intent),

    requiredElements: buildRequiredElements(state),
    forbiddenElements: buildForbiddenElements(risk, channelPolicy, userPolicy, uncertainty),

    style: buildStyleConstraints(state),

    channel: {
      platform: activeComposition.channel,
      maxTotalLength: channelPolicy.rules.maxTotalLength,
      subjectLinePolicy: channelPolicy.rules.subjectLinePolicy,
    },

    recipientContext: summarizeRecipientContext(recipients),

    confidenceThreshold: computeConfidenceThreshold(risk, uncertainty),
    allowActionProposals: risk.allowedSuggestionModes.outcomePreview,
    availableActions: getAvailableActions(intent),

    _privacyMeta: {
      piiRedacted: risk.sensitivityFlags.containsPII,
      fieldsOmitted: computeOmittedFields(risk),
    },
  };
}
