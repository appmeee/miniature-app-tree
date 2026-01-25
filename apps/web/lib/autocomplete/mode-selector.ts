/**
 * UI Mode Selector Module
 *
 * Implements the decision matrix for ghost text vs dropdown vs nudge vs none.
 * This module determines how completions should be presented to the user
 * based on validation results and world state.
 *
 * Key Design Principles:
 * - Disambiguation checks run BEFORE ghost-text eligibility
 * - All blocking errors prevent any suggestion display
 * - Ghost text requires ALL eligibility conditions to be true
 * - Downgrades are deterministic and predictable
 */

import type { WorldState } from '../world-model/types';
import type { ValidationResult, ValidatedCandidate } from './validator';

// =============================================================================
// CONFIGURATION
// =============================================================================

/**
 * Configuration for mode selection thresholds and behavior.
 */
export interface ModeSelectorConfig {
  /** Minimum confidence required for ghost text display */
  ghostTextConfidenceThreshold: number;

  /** Minimum confidence for dropdown suggestions */
  dropdownConfidenceThreshold: number;

  /** Maximum number of candidates to show in dropdown */
  maxDropdownCandidates: number;

  /** Whether to allow ghost text for short completions only */
  ghostTextMaxTokens: number;

  /** Debounce delay for ghost text appearance (ms) */
  ghostTextDebounceMs: number;

  /** Whether to show disambiguation dropdown for ambiguous entities */
  enableDisambiguation: boolean;

  /** Whether to show nudges for missing elements */
  enableMissingElementNudges: boolean;

  /** Whether to show nudges for assumptions */
  enableAssumptionNudges: boolean;
}

/**
 * Default configuration values.
 */
export const DEFAULT_MODE_SELECTOR_CONFIG: ModeSelectorConfig = {
  ghostTextConfidenceThreshold: 0.75,
  dropdownConfidenceThreshold: 0.5,
  maxDropdownCandidates: 3,
  ghostTextMaxTokens: 50,
  ghostTextDebounceMs: 300,
  enableDisambiguation: true,
  enableMissingElementNudges: true,
  enableAssumptionNudges: true,
};

// =============================================================================
// UI MODE TYPES
// =============================================================================

/**
 * Possible UI display modes for completions.
 */
export type UIModeType = 'ghost_text' | 'dropdown' | 'nudge' | 'none';

/**
 * Variants for dropdown display.
 */
export type DropdownVariant =
  | 'options' // Multiple completion options
  | 'disambiguation' // Ambiguous reference resolution
  | 'intent_selection'; // Multiple possible intents

/**
 * Variants for nudge display.
 */
export type NudgeVariant =
  | 'missing_element' // Required element not present
  | 'confirm_assumption' // Assumption needs confirmation
  | 'tone_drift' // Tone doesn't match expectations
  | 'slot_needed'; // User input needed for slot

/**
 * Ghost text UI mode configuration.
 */
export interface GhostTextMode {
  mode: 'ghost_text';
  /** The candidate to display as ghost text */
  candidate: ValidatedCandidate;
  /** Estimated token count for length limiting */
  estimatedTokens: number;
  /** Whether this is a continuation of existing text */
  isContinuation: boolean;
}

/**
 * Dropdown UI mode configuration.
 */
export interface DropdownMode {
  mode: 'dropdown';
  /** The variant determines dropdown behavior */
  variant: DropdownVariant;
  /** Candidates to show in dropdown */
  candidates: ValidatedCandidate[];
  /** For disambiguation: the ambiguous entities */
  ambiguousEntities?: AmbiguousEntity[];
  /** For intent selection: the possible intents */
  possibleIntents?: string[];
}

/**
 * Nudge UI mode configuration.
 */
export interface NudgeMode {
  mode: 'nudge';
  /** The variant determines nudge content */
  variant: NudgeVariant;
  /** Nudge message to display */
  message: string;
  /** Optional action buttons */
  actions?: NudgeAction[];
  /** The element or field this nudge relates to */
  relatedField?: string;
  /** Candidate that triggered this nudge */
  candidate?: ValidatedCandidate;
}

/**
 * No display mode (blocked or insufficient data).
 */
export interface NoneMode {
  mode: 'none';
  /** Reason why no suggestion is shown */
  reason: string;
  /** The specific error or condition that caused this */
  causeCode?: string;
}

/**
 * Union type for all UI modes.
 */
export type UIMode = GhostTextMode | DropdownMode | NudgeMode | NoneMode;

/**
 * An action button that can appear in a nudge.
 */
export interface NudgeAction {
  /** Label for the button */
  label: string;
  /** Action type for handling */
  action: 'dismiss' | 'apply_suggestion' | 'show_options' | 'provide_input';
  /** Optional payload for the action */
  payload?: unknown;
}

/**
 * Information about an ambiguous entity for disambiguation UI.
 */
export interface AmbiguousEntity {
  /** The surface form that is ambiguous */
  surfaceForm: string;
  /** The entity type */
  entityType: string;
  /** Possible resolutions */
  candidates: Array<{
    id: string;
    label: string;
    score: number;
  }>;
}

// =============================================================================
// MODE SELECTION RESULT
// =============================================================================

/**
 * Complete result of mode selection including diagnostics.
 */
export interface ModeSelectorResult {
  /** The selected UI mode */
  mode: UIMode;
  /** Diagnostic information about the selection */
  diagnostics: ModeSelectorDiagnostics;
}

/**
 * Diagnostic information for debugging and telemetry.
 */
export interface ModeSelectorDiagnostics {
  /** Why this mode was selected */
  selectionReason: string;
  /** All conditions that were checked */
  conditionsChecked: ConditionCheck[];
  /** Time taken for mode selection (ms) */
  selectionTimeMs: number;
  /** The configuration used */
  configUsed: ModeSelectorConfig;
}

/**
 * A condition that was checked during mode selection.
 */
export interface ConditionCheck {
  /** Name of the condition */
  name: string;
  /** Whether it passed */
  passed: boolean;
  /** Reason for the result */
  reason: string;
}

// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

/**
 * Estimate token count for a text string.
 * Uses simple word-based estimation (roughly 1.3 tokens per word).
 */
function estimateTokens(text: string): number {
  const words = text.split(/\s+/).filter((w) => w.length > 0);
  return Math.ceil(words.length * 1.3);
}

/**
 * Check if any entities in the grounding state are ambiguous.
 */
function hasAmbiguousEntities(state: WorldState): boolean {
  return state.grounding.entities.some((e) => e.isAmbiguous);
}

/**
 * Get all ambiguous entities from the grounding state.
 */
function getAmbiguousEntities(state: WorldState): AmbiguousEntity[] {
  return state.grounding.entities
    .filter((e) => e.isAmbiguous)
    .map((e) => ({
      surfaceForm: e.surfaceForm,
      entityType: e.entityType,
      candidates: e.candidates.map((c) => ({
        id: c.id,
        label: c.label,
        score: c.score,
      })),
    }));
}

/**
 * Check if there are unknowns that block completion.
 */
function hasBlockingUnknowns(state: WorldState): boolean {
  return state.uncertainty.unknowns.some((u) => u.impact === 'blocks_completion');
}

/**
 * Get blocking unknown descriptions for diagnostics.
 */
function getBlockingUnknownReasons(state: WorldState): string[] {
  return state.uncertainty.unknowns
    .filter((u) => u.impact === 'blocks_completion')
    .map((u) => `${u.field}: ${u.reason}`);
}

/**
 * Check if the candidate needs user input.
 */
function candidateNeedsInput(candidate: ValidatedCandidate): boolean {
  return candidate._validated.needsUserInput;
}

/**
 * Get the list of inputs needed from the candidate.
 */
function getNeededInputs(candidate: ValidatedCandidate): string[] {
  return candidate._validated.userInputNeeded;
}

/**
 * Check if the candidate has assumptions that need confirmation.
 */
function hasAssumptions(candidate: ValidatedCandidate): boolean {
  // Check if original candidate has assumptions
  const original = candidate.original;
  return (
    'assumptions' in original &&
    Array.isArray(original.assumptions) &&
    original.assumptions.length > 0
  );
}

/**
 * Get assumptions from the candidate.
 * Maps the LLM Assumption type to the mode-selector expected shape.
 */
function getAssumptions(
  candidate: ValidatedCandidate
): Array<{ description: string; needsConfirmation: boolean }> {
  const original = candidate.original;
  if ('assumptions' in original && Array.isArray(original.assumptions)) {
    return original.assumptions;
    // Map Assumption { field, assumption, confidence, needsConfirmation }
    // to { description, needsConfirmation }
    return original.assumptions.map((a: { assumption?: string; field?: string; needsConfirmation?: boolean }) => ({
      description: a.assumption || a.field || '',
      needsConfirmation: a.needsConfirmation ?? true, // Default to true if not specified
    }));
  }
  return [];
}

// =============================================================================
// CORE MODE SELECTION LOGIC
// =============================================================================

/**
 * Select the appropriate UI mode based on validation results and world state.
 *
 * Decision Matrix:
 * 1. Any blocking error → NONE
 * 2. Any ambiguous entities → DROPDOWN (disambiguation)
 * 3. Any blocking unknowns → NONE
 * 4. Ghost text eligible (all conditions) → GHOST TEXT
 * 5. User input needed → NUDGE (slot_needed)
 * 6. Assumptions need confirmation → NUDGE (confirm_assumption)
 * 7. Multiple valid candidates → DROPDOWN (options)
 * 8. Single valid candidate (not ghost eligible) → NUDGE or DROPDOWN
 *
 * @param result - Validation result from the validator
 * @param state - Current world state
 * @param config - Mode selector configuration
 * @returns Selected UI mode with diagnostics
 */
export function selectUIMode(
  result: ValidationResult,
  state: WorldState,
  config: ModeSelectorConfig = DEFAULT_MODE_SELECTOR_CONFIG
): ModeSelectorResult {
  const startTime = performance.now();
  const conditionsChecked: ConditionCheck[] = [];

  // Helper to record condition checks
  const checkCondition = (name: string, passed: boolean, reason: string): boolean => {
    conditionsChecked.push({ name, passed, reason });
    return passed;
  };

  // -------------------------------------------------------------------------
  // 1. Check for blocking errors (top priority)
  // -------------------------------------------------------------------------
  const hasBlockingErrors = result.status === 'block';
  checkCondition(
    'no_blocking_errors',
    !hasBlockingErrors,
    hasBlockingErrors
      ? `Blocked by: ${result.errors.filter((e) => e.severity === 'block').map((e) => e.code).join(', ')}`
      : 'No blocking errors'
  );

  if (hasBlockingErrors) {
    const blockingError = result.errors.find((e) => e.severity === 'block');
    return buildResult(
      {
        mode: 'none',
        reason: blockingError?.message ?? 'Content blocked by validation',
        causeCode: blockingError?.code,
      },
      'Blocked by validation error',
      conditionsChecked,
      startTime,
      config
    );
  }

  // -------------------------------------------------------------------------
  // 2. Check for any candidates
  // -------------------------------------------------------------------------
  const hasCandidates = result.validatedCandidates.length > 0;
  checkCondition(
    'has_candidates',
    hasCandidates,
    hasCandidates
      ? `${result.validatedCandidates.length} candidate(s) available`
      : 'No candidates from LLM'
  );

  if (!hasCandidates) {
    return buildResult(
      { mode: 'none', reason: 'No completion candidates available', causeCode: 'no_candidates' },
      'No candidates available',
      conditionsChecked,
      startTime,
      config
    );
  }

  const primaryCandidate = result.validatedCandidates[0];

  // -------------------------------------------------------------------------
  // 3. DISAMBIGUATION CHECK (runs BEFORE ghost-text eligibility)
  // This is explicit to prevent drift in future refactors.
  // -------------------------------------------------------------------------
  const hasAmbiguous = hasAmbiguousEntities(state);
  checkCondition(
    'no_ambiguous_entities',
    !hasAmbiguous,
    hasAmbiguous
      ? `Ambiguous entities: ${getAmbiguousEntities(state).map((e) => e.surfaceForm).join(', ')}`
      : 'No ambiguous entities'
  );

  if (hasAmbiguous && config.enableDisambiguation) {
    return buildResult(
      {
        mode: 'dropdown',
        variant: 'disambiguation',
        candidates: result.validatedCandidates.slice(0, config.maxDropdownCandidates),
        ambiguousEntities: getAmbiguousEntities(state),
      },
      'Disambiguation needed for ambiguous entities',
      conditionsChecked,
      startTime,
      config
    );
  }

  // -------------------------------------------------------------------------
  // 4. BLOCKING UNKNOWNS CHECK (also before ghost-text)
  // -------------------------------------------------------------------------
  const hasBlocking = hasBlockingUnknowns(state);
  checkCondition(
    'no_blocking_unknowns',
    !hasBlocking,
    hasBlocking
      ? `Blocking unknowns: ${getBlockingUnknownReasons(state).join('; ')}`
      : 'No blocking unknowns'
  );

  if (hasBlocking) {
    return buildResult(
      {
        mode: 'none',
        reason: 'Cannot complete due to missing information',
        causeCode: 'blocking_unknowns',
      },
      'Blocked by uncertainty state',
      conditionsChecked,
      startTime,
      config
    );
  }

  // -------------------------------------------------------------------------
  // 5. GHOST TEXT ELIGIBILITY (complete rules from spec 4.6.3)
  // -------------------------------------------------------------------------
  const ghostTextEligible = checkGhostTextEligibility(
    result,
    state,
    primaryCandidate,
    config,
    checkCondition
  );

  if (ghostTextEligible) {
    const estimatedTokens = estimateTokens(primaryCandidate.original.text);
    return buildResult(
      {
        mode: 'ghost_text',
        candidate: primaryCandidate,
        estimatedTokens,
        isContinuation: primaryCandidate._validated.isContinuation,
      },
      'All ghost text conditions met',
      conditionsChecked,
      startTime,
      config
    );
  }

  // -------------------------------------------------------------------------
  // 6. DOWNGRADE TO NUDGE OR DROPDOWN
  // -------------------------------------------------------------------------

  // 6a. Check if user input is needed
  const needsInput = candidateNeedsInput(primaryCandidate);
  checkCondition(
    'no_input_needed',
    !needsInput,
    needsInput
      ? `Input needed: ${getNeededInputs(primaryCandidate).join(', ')}`
      : 'No user input required'
  );

  if (needsInput && config.enableMissingElementNudges) {
    const neededInputs = getNeededInputs(primaryCandidate);
    return buildResult(
      {
        mode: 'nudge',
        variant: 'slot_needed',
        message: buildSlotNeededMessage(neededInputs),
        relatedField: neededInputs[0],
        candidate: primaryCandidate,
        actions: [
          { label: 'Provide', action: 'provide_input', payload: neededInputs },
          { label: 'Dismiss', action: 'dismiss' },
        ],
      },
      'User input needed for completion',
      conditionsChecked,
      startTime,
      config
    );
  }

  // 6b. Check for assumptions needing confirmation
  const hasUnconfirmedAssumptions = hasAssumptions(primaryCandidate);
  checkCondition(
    'no_unconfirmed_assumptions',
    !hasUnconfirmedAssumptions,
    hasUnconfirmedAssumptions
      ? `Assumptions: ${getAssumptions(primaryCandidate).map((a) => a.description).join('; ')}`
      : 'No assumptions'
  );

  if (hasUnconfirmedAssumptions && config.enableAssumptionNudges) {
    const assumptions = getAssumptions(primaryCandidate);
    const needsConfirmation = assumptions.filter((a) => a.needsConfirmation);

    if (needsConfirmation.length > 0) {
      return buildResult(
        {
          mode: 'nudge',
          variant: 'confirm_assumption',
          message: buildAssumptionMessage(needsConfirmation[0].description),
          candidate: primaryCandidate,
          actions: [
            { label: 'Correct', action: 'apply_suggestion' },
            { label: 'Show options', action: 'show_options' },
            { label: 'Dismiss', action: 'dismiss' },
          ],
        },
        'Assumption needs confirmation',
        conditionsChecked,
        startTime,
        config
      );
    }
  }

  // 6c. Multiple candidates → dropdown options
  const hasMultipleCandidates = result.validatedCandidates.length > 1;
  checkCondition(
    'candidate_count',
    true,
    `${result.validatedCandidates.length} candidate(s) available`
  );

  if (hasMultipleCandidates) {
    return buildResult(
      {
        mode: 'dropdown',
        variant: 'options',
        candidates: result.validatedCandidates.slice(0, config.maxDropdownCandidates),
      },
      'Multiple candidates available, showing dropdown',
      conditionsChecked,
      startTime,
      config
    );
  }

  // 6d. Single candidate that didn't qualify for ghost text
  // Check if confidence is high enough for dropdown
  const confidence = primaryCandidate._validated.confidence;
  const meetsDropdownThreshold = confidence >= config.dropdownConfidenceThreshold;

  checkCondition(
    'meets_dropdown_threshold',
    meetsDropdownThreshold,
    `Confidence ${(confidence * 100).toFixed(1)}% ${meetsDropdownThreshold ? '>=' : '<'} ${config.dropdownConfidenceThreshold * 100}%`
  );

  if (meetsDropdownThreshold) {
    return buildResult(
      {
        mode: 'dropdown',
        variant: 'options',
        candidates: [primaryCandidate],
      },
      'Single candidate in dropdown (did not qualify for ghost text)',
      conditionsChecked,
      startTime,
      config
    );
  }

  // 6e. Confidence too low for any display
  return buildResult(
    {
      mode: 'none',
      reason: 'Confidence too low for suggestions',
      causeCode: 'low_confidence',
    },
    `Confidence ${(confidence * 100).toFixed(1)}% below threshold`,
    conditionsChecked,
    startTime,
    config
  );
}

/**
 * Check all ghost text eligibility conditions.
 * Returns true only if ALL conditions pass.
 */
function checkGhostTextEligibility(
  result: ValidationResult,
  state: WorldState,
  candidate: ValidatedCandidate,
  config: ModeSelectorConfig,
  checkCondition: (name: string, passed: boolean, reason: string) => boolean
): boolean {
  // Condition 1: Validation status must be 'valid'
  const isValid = result.status === 'valid';
  checkCondition(
    'ghost_status_valid',
    isValid,
    isValid ? 'Validation status is valid' : `Status is ${result.status}`
  );
  if (!isValid) return false;

  // Condition 2: Must be a continuation
  const isContinuation = candidate._validated.isContinuation;
  checkCondition(
    'ghost_is_continuation',
    isContinuation,
    isContinuation ? 'Text continues draft naturally' : 'Not a natural continuation'
  );
  if (!isContinuation) return false;

  // Condition 3: Confidence meets threshold
  const confidence = candidate._validated.confidence;
  const meetsConfidence = confidence >= config.ghostTextConfidenceThreshold;
  checkCondition(
    'ghost_confidence',
    meetsConfidence,
    `Confidence ${(confidence * 100).toFixed(1)}% ${meetsConfidence ? '>=' : '<'} ${config.ghostTextConfidenceThreshold * 100}%`
  );
  if (!meetsConfidence) return false;

  // Condition 4: No user input needed
  const noInputNeeded = !candidate._validated.needsUserInput;
  checkCondition(
    'ghost_no_input_needed',
    noInputNeeded,
    noInputNeeded ? 'No user input required' : 'User input required'
  );
  if (!noInputNeeded) return false;

  // Condition 5: Uncertainty state allows ghost text
  const uncertaintyAllows = state.uncertainty.ghostTextEligible;
  checkCondition(
    'ghost_uncertainty_eligible',
    uncertaintyAllows,
    uncertaintyAllows
      ? 'Uncertainty state allows ghost text'
      : `Blocked by: ${state.uncertainty.ghostTextBlockers.join(', ')}`
  );
  if (!uncertaintyAllows) return false;

  // Condition 6: Risk state allows ghost text
  const riskAllows = state.risk.allowedSuggestionModes.ghostText;
  checkCondition(
    'ghost_risk_allowed',
    riskAllows,
    riskAllows
      ? 'Risk state allows ghost text'
      : `Blocked by: ${state.risk.ghostTextBlockers.join(', ')}`
  );
  if (!riskAllows) return false;

  // Condition 7: Token count within limit
  const tokens = estimateTokens(candidate.original.text);
  const withinTokenLimit = tokens <= config.ghostTextMaxTokens;
  checkCondition(
    'ghost_token_limit',
    withinTokenLimit,
    `${tokens} tokens ${withinTokenLimit ? '<=' : '>'} ${config.ghostTextMaxTokens} max`
  );
  if (!withinTokenLimit) return false;

  // All conditions passed
  return true;
}

/**
 * Build a result with diagnostics.
 */
function buildResult(
  mode: UIMode,
  selectionReason: string,
  conditionsChecked: ConditionCheck[],
  startTime: number,
  config: ModeSelectorConfig
): ModeSelectorResult {
  return {
    mode,
    diagnostics: {
      selectionReason,
      conditionsChecked,
      selectionTimeMs: performance.now() - startTime,
      configUsed: config,
    },
  };
}

/**
 * Build a message for slot-needed nudge.
 */
function buildSlotNeededMessage(neededInputs: string[]): string {
  if (neededInputs.length === 1) {
    return `Please provide: ${formatFieldName(neededInputs[0])}`;
  }
  return `Please provide: ${neededInputs.map(formatFieldName).join(', ')}`;
}

/**
 * Build a message for assumption confirmation nudge.
 */
function buildAssumptionMessage(assumption: string): string {
  return `Assuming: ${assumption}. Is this correct?`;
}

/**
 * Format a field name for display.
 */
function formatFieldName(field: string): string {
  // Convert camelCase or snake_case to readable format
  return field
    .replace(/([A-Z])/g, ' $1')
    .replace(/_/g, ' ')
    .toLowerCase()
    .trim()
    .replace(/^\w/, (c) => c.toUpperCase());
}

// =============================================================================
// MODE SELECTOR CLASS
// =============================================================================

/**
 * Stateful mode selector with configuration management.
 */
export class ModeSelector {
  private config: ModeSelectorConfig;

  constructor(config: Partial<ModeSelectorConfig> = {}) {
    this.config = { ...DEFAULT_MODE_SELECTOR_CONFIG, ...config };
  }

  /**
   * Select the UI mode for the given validation result and state.
   */
  select(result: ValidationResult, state: WorldState): ModeSelectorResult {
    return selectUIMode(result, state, this.config);
  }

  /**
   * Update configuration.
   */
  updateConfig(config: Partial<ModeSelectorConfig>): void {
    this.config = { ...this.config, ...config };
  }

  /**
   * Get current configuration.
   */
  getConfig(): ModeSelectorConfig {
    return { ...this.config };
  }

  /**
   * Reset to default configuration.
   */
  resetConfig(): void {
    this.config = { ...DEFAULT_MODE_SELECTOR_CONFIG };
  }
}

// =============================================================================
// SINGLETON INSTANCE
// =============================================================================

/**
 * Default mode selector instance.
 */
export const modeSelector = new ModeSelector();

/**
 * Create a new mode selector with custom configuration.
 */
export function createModeSelector(config: Partial<ModeSelectorConfig> = {}): ModeSelector {
  return new ModeSelector(config);
}

// =============================================================================
// CONVENIENCE FUNCTIONS
// =============================================================================

/**
 * Quick check if ghost text should be shown.
 * Useful for early exit before full mode selection.
 */
export function shouldShowGhostText(
  result: ValidationResult,
  state: WorldState,
  config: ModeSelectorConfig = DEFAULT_MODE_SELECTOR_CONFIG
): boolean {
  // Quick rejections
  if (result.status !== 'valid') return false;
  if (result.validatedCandidates.length === 0) return false;
  if (hasAmbiguousEntities(state)) return false;
  if (hasBlockingUnknowns(state)) return false;
  if (!state.uncertainty.ghostTextEligible) return false;
  if (!state.risk.allowedSuggestionModes.ghostText) return false;

  const candidate = result.validatedCandidates[0];
  if (!candidate._validated.isContinuation) return false;
  if (candidate._validated.confidence < config.ghostTextConfidenceThreshold) return false;
  if (candidate._validated.needsUserInput) return false;

  const tokens = estimateTokens(candidate.original.text);
  if (tokens > config.ghostTextMaxTokens) return false;

  return true;
}

/**
 * Get the reason why ghost text is not being shown.
 * Returns null if ghost text should be shown.
 */
export function getGhostTextBlockReason(
  result: ValidationResult,
  state: WorldState,
  config: ModeSelectorConfig = DEFAULT_MODE_SELECTOR_CONFIG
): string | null {
  if (result.status === 'block') {
    const error = result.errors.find((e) => e.severity === 'block');
    return error?.message ?? 'Content blocked by validation';
  }

  if (result.status === 'downgrade') {
    return 'Validation resulted in downgrade';
  }

  if (result.validatedCandidates.length === 0) {
    return 'No completion candidates available';
  }

  if (hasAmbiguousEntities(state)) {
    const entities = getAmbiguousEntities(state);
    return `Ambiguous references: ${entities.map((e) => e.surfaceForm).join(', ')}`;
  }

  if (hasBlockingUnknowns(state)) {
    return 'Missing required information';
  }

  if (!state.uncertainty.ghostTextEligible) {
    return state.uncertainty.ghostTextBlockers[0] ?? 'Uncertainty blocks ghost text';
  }

  if (!state.risk.allowedSuggestionModes.ghostText) {
    return state.risk.ghostTextBlockers[0] ?? 'Risk assessment blocks ghost text';
  }

  const candidate = result.validatedCandidates[0];

  if (!candidate._validated.isContinuation) {
    return 'Completion is not a natural continuation';
  }

  if (candidate._validated.confidence < config.ghostTextConfidenceThreshold) {
    return `Confidence too low (${(candidate._validated.confidence * 100).toFixed(1)}%)`;
  }

  if (candidate._validated.needsUserInput) {
    return `User input required: ${candidate._validated.userInputNeeded.join(', ')}`;
  }

  const tokens = estimateTokens(candidate.original.text);
  if (tokens > config.ghostTextMaxTokens) {
    return `Completion too long (${tokens} tokens)`;
  }

  return null;
}

/**
 * Determine if the validation result warrants any UI display.
 */
export function hasDisplayableResult(
  result: ValidationResult,
  state: WorldState,
  config: ModeSelectorConfig = DEFAULT_MODE_SELECTOR_CONFIG
): boolean {
  // Blocked results have no display
  if (result.status === 'block') return false;

  // No candidates means nothing to show
  if (result.validatedCandidates.length === 0) return false;

  // Blocking unknowns prevent display
  if (hasBlockingUnknowns(state)) return false;

  // Check if any candidate meets minimum threshold
  const meetsThreshold = result.validatedCandidates.some(
    (c) => c._validated.confidence >= config.dropdownConfidenceThreshold
  );

  return meetsThreshold;
}

/**
 * Get the most appropriate candidate from the validation result.
 * Returns the highest confidence candidate that passes basic checks.
 */
export function getBestCandidate(result: ValidationResult): ValidatedCandidate | null {
  if (result.validatedCandidates.length === 0) return null;

  // Sort by confidence descending
  const sorted = [...result.validatedCandidates].sort(
    (a, b) => b._validated.confidence - a._validated.confidence
  );

  // Return highest confidence that doesn't need input
  const noInputNeeded = sorted.find((c) => !c._validated.needsUserInput);
  if (noInputNeeded) return noInputNeeded;

  // Otherwise return highest confidence overall
  return sorted[0];
}
