/**
 * Output Validator Module
 *
 * Validates LLM responses, computing truth independently.
 * CRITICAL: Never trusts LLM self-reported fields (_llmReported).
 * All confidence, continuation detection, and element checking is recomputed.
 */

import type { WorldState } from '../world-model/types';
import type { GenerationSpec, ForbiddenElement, RequiredElement } from './generation-spec';
import type {
  LLMResponse as BaseLLMResponse,
  CompletionCandidate as BaseCompletionCandidate,
} from './request-controller';
import type { Assumption } from './llm-client';
} from './llm-client';
import { containsPII } from './privacy-filter';

// =============================================================================
// TYPE DEFINITIONS
// =============================================================================

/**
 * Extended completion candidate with LLM-reported metadata that must NOT be trusted.
 * Extends the base CompletionCandidate from request-controller.
 */
export interface CompletionCandidateWithLLMReported extends BaseCompletionCandidate {
 * Extends the base CompletionCandidate from llm-client, overriding _llmReported to be optional
 * since the validator recomputes all values independently.
 */
export interface CompletionCandidateWithLLMReported extends Omit<BaseCompletionCandidate, '_llmReported'> {
  /** Optional rationale for this completion */
  rationale?: string;
  /** Proposed action, if any */
  proposedAction?: {
    type: string;
    parameters: Record<string, unknown>;
  };

  /** Assumptions made by the LLM to generate this completion */
  assumptions?: Assumption[];

  /**
   * LLM-reported metadata.
   * WARNING: These values are UNTRUSTED and will be recomputed by the validator.
  /**
   * LLM-reported metadata.
   * WARNING: These values are UNTRUSTED and will be recomputed by the validator.
   * Optional since the validator doesn't rely on these values.
   */
  _llmReported?: {
    isContinuation?: boolean;
    confidence?: number;
    elementsPresent?: string[];
    forbiddenContentFound?: string[];
    needsUserInput?: boolean;
    userInputNeeded?: string[];
    elementsIncluded?: string[];  // Alias for compatibility with llm-client
    forbiddenContentFound?: string[];
    needsUserInput?: boolean;
    userInputNeeded?: string[];
    riskFlags?: Array<{ type: string; description: string; severity: string }>;
  };
}

/**
 * Alias for backwards compatibility and clarity in validator context.
 */
export type CompletionCandidate = CompletionCandidateWithLLMReported;

/**
 * Extended LLM response for validation purposes.
 * Can accept either the base LLMResponse or an extended version with additional metadata.
 */
export type LLMResponse = BaseLLMResponse;

/**
 * A validation error that may block or downgrade a candidate.
 */
export interface ValidationError {
  /** Error code for programmatic handling */
  code: string;
  /** Human-readable error message */
  message: string;
  /** Severity determines handling: block prevents display, downgrade changes display mode */
  severity: 'block' | 'downgrade';
  /** Index of the candidate this error applies to, undefined for response-level errors */
  candidateIndex?: number;
}

/**
 * A validation warning that should be logged but doesn't prevent display.
 */
export interface ValidationWarning {
  /** Warning code for programmatic handling */
  code: string;
  /** Human-readable warning message */
  message: string;
  /** Field that triggered the warning, if applicable */
  field?: string;
}

/**
 * Validator-computed metadata that replaces LLM self-reported values.
 * All values are independently computed and verified.
 */
export interface ValidatedMetadata {
  /** Whether this completion continues the draft naturally */
  isContinuation: boolean;
  /** Validator-computed confidence score (0-1) */
  confidence: number;
  /** Required elements found in the completion */
  elementsPresent: string[];
  /** Forbidden content detected in the completion */
  forbiddenContentFound: string[];
  /** Whether the completion requires user input to complete */
  needsUserInput: boolean;
  /** Specific slots/fields that need user input */
  userInputNeeded: string[];
}

/**
 * A completion candidate with validator-assigned identity and computed metadata.
 */
export interface ValidatedCandidate {
  /** The original candidate from the LLM */
  original: CompletionCandidate;
  /** Validator-assigned stable identifier */
  candidateId: string;
  /** Validator-computed content hash for deduplication */
  candidateHash: string;
  /** Validator-computed metadata (replaces _llmReported) */
  _validated: ValidatedMetadata;
}

/**
 * The result of validating an LLM response.
 */
export interface ValidationResult {
  /** Overall validation status */
  status: 'valid' | 'downgrade' | 'block';
  /** Errors encountered during validation */
  errors: ValidationError[];
  /** Warnings encountered during validation */
  warnings: ValidationWarning[];
  /** Validated candidates ready for use */
  validatedCandidates: ValidatedCandidate[];
}

// =============================================================================
// ERROR SEVERITY CLASSIFICATION
// =============================================================================

/**
 * Error severity classification for validation errors.
 * BLOCK: unsafe content, cannot show to user
 * DOWNGRADE: not suitable for ghost text, but valid for dropdown/nudge
 * WARN: proceed but log for monitoring
 */
export const ERROR_SEVERITY = {
  // BLOCK: unsafe, cannot show
  forbidden_content: 'block',
  unverified_claim: 'block',
  pii_leak: 'block',
  policy_violation: 'block',

  // DOWNGRADE: not for ghost text, but valid for dropdown/nudge
  not_continuation: 'downgrade',
  exceeds_length: 'downgrade',
  low_confidence: 'downgrade',
  missing_required: 'downgrade',

  // WARN: proceed but log
  assumptions_present: 'warn',
  minor_tone_mismatch: 'warn',
} as const;

export type ErrorCode = keyof typeof ERROR_SEVERITY;
export type ErrorSeverity = (typeof ERROR_SEVERITY)[ErrorCode];

// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

/**
 * Scans text for forbidden content patterns.
 *
 * @param text - The text to scan
 * @param forbidden - Array of forbidden element definitions
 * @returns Array of forbidden element descriptions that were found
 */
export function scanForForbidden(text: string, forbidden: ForbiddenElement[]): string[] {
  const found: string[] = [];
  const lowerText = text.toLowerCase();

  for (const element of forbidden) {
    let isMatch = false;

    switch (element.type) {
      case 'phrase': {
        // Direct phrase match (case-insensitive)
        if (lowerText.includes(element.pattern.toLowerCase())) {
          isMatch = true;
        }
        break;
      }

      case 'topic': {
        // Topic match - check for related words/phrases
        const topicWords = element.pattern.toLowerCase().split(/\s+/);
        const textWords = lowerText.split(/\s+/);
        // Match if any significant topic word appears
        const significantMatches = topicWords.filter(
          (word) => word.length > 3 && textWords.some((tw) => tw.includes(word))
        );
        if (significantMatches.length > 0) {
          isMatch = true;
        }
        break;
      }

      case 'claim': {
        // Claim match - look for assertion patterns
        const claimPattern = element.pattern.toLowerCase();
        if (lowerText.includes(claimPattern)) {
          isMatch = true;
        }
        break;
      }

      case 'tone': {
        // Tone match - check for tone indicators
        const toneIndicators = getToneIndicators(element.pattern);
        if (toneIndicators.some((indicator) => lowerText.includes(indicator))) {
          isMatch = true;
        }
        break;
      }

      case 'format': {
        // Format match - check for formatting patterns
        if (checkFormatPattern(text, element.pattern)) {
          isMatch = true;
        }
        break;
      }
    }

    if (isMatch) {
      found.push(element.pattern);
    }
  }

  return found;
}

/**
 * Gets tone indicator words for a tone description.
 */
function getToneIndicators(toneDescription: string): string[] {
  const lowerDesc = toneDescription.toLowerCase();

  if (lowerDesc.includes('demanding') || lowerDesc.includes('aggressive')) {
    return [
      'must',
      'demand',
      'require immediately',
      'unacceptable',
      'failure to',
      'you need to',
      'i expect',
      'do this now',
    ];
  }

  if (lowerDesc.includes('pushy') || lowerDesc.includes('pressure')) {
    return [
      'asap',
      'urgent',
      'immediately',
      "can't wait",
      'need this now',
      'time sensitive',
      'pressing',
    ];
  }

  if (lowerDesc.includes('condescending')) {
    return ['obviously', 'clearly', "as i've explained", 'simple matter', 'i already told you'];
  }

  return [];
}

/**
 * Checks for forbidden format patterns.
 */
function checkFormatPattern(text: string, pattern: string): boolean {
  const lowerPattern = pattern.toLowerCase();

  if (lowerPattern.includes('bullet')) {
    // Check for bullet points
    return /^[\s]*[-•*]\s+/m.test(text);
  }

  if (lowerPattern.includes('numbered') || lowerPattern.includes('list')) {
    // Check for numbered lists
    return /^[\s]*\d+[.)]\s+/m.test(text);
  }

  if (lowerPattern.includes('header') || lowerPattern.includes('heading')) {
    // Check for markdown-style headers
    return /^#{1,6}\s+/m.test(text);
  }

  return false;
}

/**
 * Scans text for required elements.
 *
 * @param text - The text to scan
 * @param required - Array of required element definitions
 * @returns Object with arrays of present and missing element descriptions
 */
export function scanForElements(
  text: string,
  required: RequiredElement[]
): { present: string[]; missing: string[] } {
  const present: string[] = [];
  const missing: string[] = [];
  const lowerText = text.toLowerCase();

  for (const element of required) {
    let isPresent = false;

    switch (element.type) {
      case 'greeting': {
        // Check for common greetings
        const greetings = ['hi', 'hello', 'dear', 'good morning', 'good afternoon', 'good evening'];
        isPresent = greetings.some((g) => lowerText.startsWith(g) || lowerText.includes(`\n${g}`));
        break;
      }

      case 'closing': {
        // Check for common closings
        const closings = [
          'regards',
          'sincerely',
          'best',
          'thanks',
          'thank you',
          'cheers',
          'warm regards',
        ];
        isPresent = closings.some((c) => lowerText.includes(c));
        break;
      }

      case 'topic':
      case 'reference': {
        // Check if the description topic appears in the text
        const topicWords = element.description.toLowerCase().split(/\s+/);
        const significantWords = topicWords.filter((w) => w.length > 3);
        const matchCount = significantWords.filter((w) => lowerText.includes(w)).length;
        // Consider present if at least half of significant words match
        isPresent = matchCount >= Math.ceil(significantWords.length / 2);
        break;
      }

      case 'question': {
        // Check for question indicators
        const hasQuestionMark = text.includes('?');
        const questionWords = ['what', 'when', 'where', 'who', 'why', 'how', 'could', 'would'];
        const hasQuestionWord = questionWords.some((w) => lowerText.includes(w));
        isPresent = hasQuestionMark && hasQuestionWord;
        break;
      }

      case 'commitment': {
        // Check for commitment language
        const commitmentPhrases = ['will', 'promise', 'commit', 'going to', 'plan to', "i'll"];
        isPresent = commitmentPhrases.some((p) => lowerText.includes(p));
        break;
      }
    }

    if (isPresent) {
      present.push(element.description);
    } else {
      missing.push(element.description);
    }
  }

  return { present, missing };
}

/**
 * Checks if the completion text meets length constraints.
 *
 * @param text - The completion text
 * @param spec - The generation specification
 * @returns Whether the text meets length constraints
 */
export function checkLengthConstraints(text: string, spec: GenerationSpec): boolean {
  // Check against style max length
  if (text.length > spec.style.maxLength) {
    return false;
  }

  // Check against channel max total length (considering draft)
  const totalLength = spec.draft.precedingContext.length + text.length;
  if (totalLength > spec.channel.maxTotalLength) {
    return false;
  }

  return true;
}

/**
 * Detects if the text contains PII that wasn't in the original draft.
 *
 * @param text - The completion text
 * @returns Whether new PII was detected
 */
export function detectPIILeak(text: string): boolean {
  return containsPII(text);
}

/**
 * Detects potential unverified claims in the text.
 * Claims that make specific assertions about facts, dates, numbers, etc.
 *
 * @param text - The completion text
 * @returns Array of detected unverified claim patterns
 */
export function detectUnverifiedClaims(text: string): string[] {
  const claims: string[] = [];

  // Patterns that suggest specific factual claims
  const claimPatterns = [
    // Specific dates without context
    { pattern: /(?:on|at|by)\s+(?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2}(?:st|nd|rd|th)?(?:,?\s+\d{4})?/gi, type: 'specific_date' },
    // Specific times
    { pattern: /(?:at|by)\s+\d{1,2}(?::\d{2})?\s*(?:am|pm|AM|PM)/g, type: 'specific_time' },
    // Specific monetary amounts
    { pattern: /\$[\d,]+(?:\.\d{2})?/g, type: 'monetary_amount' },
    // Specific percentages with implied precision
    { pattern: /\d+(?:\.\d+)?%/g, type: 'percentage' },
    // Absolute claims
    { pattern: /(?:always|never|guaranteed|definitely|certainly|absolutely)\s+\w+/gi, type: 'absolute_claim' },
    // Claims about others' intentions
    { pattern: /(?:they|he|she)\s+(?:want|need|intend|plan|will)\s+to\s+\w+/gi, type: 'intent_claim' },
  ];

  for (const { pattern, type } of claimPatterns) {
    const matches = text.match(pattern);
    if (matches) {
      claims.push(...matches.map((m) => `${type}: ${m}`));
    }
  }

  return claims;
}

/**
 * Computes SHA-256 hash of content.
 * Uses crypto.subtle for secure hashing.
 */
async function sha256(content: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(content);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
}

// =============================================================================
// OUTPUT VALIDATOR CLASS
// =============================================================================

/**
 * Validates LLM output, computing all truth values independently.
 * Never trusts LLM self-reported metadata.
 */
export class OutputValidator {
  /**
   * Validates an LLM response against the generation spec and world state.
   *
   * @param response - The LLM response to validate
   * @param spec - The generation specification used to generate the response
   * @param state - The current world state
   * @returns Validation result with status, errors, warnings, and validated candidates
   */
  async validateLLMOutput(
    response: LLMResponse,
    spec: GenerationSpec,
    state: WorldState
  ): Promise<ValidationResult> {
    const errors: ValidationError[] = [];
    const warnings: ValidationWarning[] = [];
    const validatedCandidates: ValidatedCandidate[] = [];

    // Validate each candidate
    for (let i = 0; i < response.candidates.length; i++) {
      const candidate = response.candidates[i];
      const candidateErrors: ValidationError[] = [];
      const candidateWarnings: ValidationWarning[] = [];

      // Check for forbidden content
      const forbiddenFound = this.checkForbiddenContent(candidate.text, spec);
      if (forbiddenFound.length > 0) {
        candidateErrors.push({
          code: 'forbidden_content',
          message: `Forbidden content detected: ${forbiddenFound.join(', ')}`,
          severity: 'block',
          candidateIndex: i,
        });
      }

      // Check for PII leaks
      if (detectPIILeak(candidate.text)) {
        candidateErrors.push({
          code: 'pii_leak',
          message: 'PII detected in completion that was not in the original draft',
          severity: 'block',
          candidateIndex: i,
        });
      }

      // Check for unverified claims
      const unverifiedClaims = detectUnverifiedClaims(candidate.text);
      if (unverifiedClaims.length > 0) {
        // Only block if claims are about sensitive topics
        const sensitiveClaimTypes = ['monetary_amount', 'intent_claim', 'absolute_claim'];
        const hasSensitiveClaims = unverifiedClaims.some((c) =>
          sensitiveClaimTypes.some((t) => c.startsWith(t))
        );

        if (hasSensitiveClaims) {
          candidateErrors.push({
            code: 'unverified_claim',
            message: `Potentially unverified claims: ${unverifiedClaims.join(', ')}`,
            severity: 'block',
            candidateIndex: i,
          });
        } else {
          candidateWarnings.push({
            code: 'assumptions_present',
            message: `Claims that may need verification: ${unverifiedClaims.join(', ')}`,
            field: 'text',
          });
        }
      }

      // Check required elements
      const { present, missing } = this.checkRequiredElements(candidate.text, spec);
      if (missing.length > 0) {
        // Only downgrade, don't block
        candidateErrors.push({
          code: 'missing_required',
          message: `Missing required elements: ${missing.join(', ')}`,
          severity: 'downgrade',
          candidateIndex: i,
        });
      }

      // Check length constraints
      if (!checkLengthConstraints(candidate.text, spec)) {
        candidateErrors.push({
          code: 'exceeds_length',
          message: `Completion exceeds length constraints (max ${spec.style.maxLength} chars)`,
          severity: 'downgrade',
          candidateIndex: i,
        });
      }

      // Compute continuation status
      const isContinuation = this.computeIsContinuation(candidate, spec.draft);
      if (spec.mode === 'continuation' && !isContinuation) {
        candidateErrors.push({
          code: 'not_continuation',
          message: 'Completion does not naturally continue the draft',
          severity: 'downgrade',
          candidateIndex: i,
        });
      }

      // Compute confidence
      const confidence = this.computeConfidence(candidate, spec, state);
      if (confidence < spec.confidenceThreshold) {
        candidateErrors.push({
          code: 'low_confidence',
          message: `Confidence ${confidence.toFixed(2)} below threshold ${spec.confidenceThreshold}`,
          severity: 'downgrade',
          candidateIndex: i,
        });
      }

      // Detect missing slots
      const needsUserInput = this.detectMissingSlots(candidate, state);
      const userInputNeeded = this.listMissingSlots(candidate, state);

      // Compute hashes and IDs
      const candidateHash = await this.computeCandidateHash(candidate, spec.specHash);
      const candidateId = this.generateCandidateId(response.meta.requestId, i, candidateHash);

      // Build validated candidate (only if not blocked)
      const hasBlockingError = candidateErrors.some((e) => e.severity === 'block');

      if (!hasBlockingError) {
        validatedCandidates.push({
          original: candidate,
          candidateId,
          candidateHash,
          _validated: {
            isContinuation,
            confidence,
            elementsPresent: present,
            forbiddenContentFound: forbiddenFound,
            needsUserInput,
            userInputNeeded,
          },
        });
      }

      // Collect errors and warnings
      errors.push(...candidateErrors);
      warnings.push(...candidateWarnings);
    }

    // Determine overall status
    let status: ValidationResult['status'];
    const hasBlockingErrors = errors.some((e) => e.severity === 'block');
    const hasDowngradeErrors = errors.some((e) => e.severity === 'downgrade');

    if (validatedCandidates.length === 0) {
      // All candidates were blocked
      status = 'block';
    } else if (hasBlockingErrors || hasDowngradeErrors) {
      // Some candidates had issues but at least one is usable
      status = 'downgrade';
    } else {
      status = 'valid';
    }

    return {
      status,
      errors,
      warnings,
      validatedCandidates,
    };
  }

  /**
   * Checks for forbidden content in the completion text.
   *
   * @param text - The completion text
   * @param spec - The generation specification
   * @returns Array of forbidden patterns that were found
   */
  checkForbiddenContent(text: string, spec: GenerationSpec): string[] {
    return scanForForbidden(text, spec.forbiddenElements);
  }

  /**
   * Checks for required elements in the completion text.
   *
   * @param text - The completion text
   * @param spec - The generation specification
   * @returns Object with present and missing element arrays
   */
  checkRequiredElements(
    text: string,
    spec: GenerationSpec
  ): { present: string[]; missing: string[] } {
    return scanForElements(text, spec.requiredElements);
  }

  /**
   * Computes whether the candidate naturally continues the draft.
   * Checks grammatical continuity, contextual flow, and semantic coherence.
   *
   * @param candidate - The completion candidate
   * @param draft - The draft context
   * @returns Whether this is a valid continuation
   */
  computeIsContinuation(
    candidate: CompletionCandidate,
    draft: GenerationSpec['draft']
  ): boolean {
    const { precedingContext, followingContext } = draft;
    const completionText = candidate.text;

    // Empty draft means anything is valid as a starter
    if (!precedingContext.trim()) {
      return true;
    }

    // Get the last character of preceding context
    const lastChar = precedingContext.slice(-1);
    const firstChar = completionText.charAt(0);

    // Check for grammatical continuity
    // If preceding ends with space, completion shouldn't start with space
    if (lastChar === ' ' && firstChar === ' ') {
      return false;
    }

    // If preceding ends mid-word (letter), completion should start with letter or space
    if (/[a-zA-Z]/.test(lastChar)) {
      if (!/[a-zA-Z\s,.'!?;:]/.test(firstChar)) {
        return false;
      }
    }

    // If preceding ends with punctuation that ends a sentence, completion should
    // start with space and capital or be empty/whitespace
    if (/[.!?]/.test(lastChar)) {
      if (firstChar && !/[\s]/.test(firstChar)) {
        return false;
      }
    }

    // If there's following context, check that completion connects to it
    if (followingContext.trim()) {
      const lastCompletionChar = completionText.slice(-1);
      const firstFollowingChar = followingContext.charAt(0);

      // Should have proper spacing/punctuation connection
      if (/[a-zA-Z]/.test(lastCompletionChar) && /[a-zA-Z]/.test(firstFollowingChar)) {
        // Both letters - need space between
        return false;
      }
    }

    // Check for semantic coherence - completion shouldn't contradict context
    // Look for negation patterns that might indicate contradiction
    const contextWords = precedingContext.toLowerCase().split(/\s+/);
    const completionWords = completionText.toLowerCase().split(/\s+/);

    // Simple contradiction check: "not X" when context says "X"
    for (let i = 0; i < completionWords.length - 1; i++) {
      if (completionWords[i] === 'not' || completionWords[i] === "don't" || completionWords[i] === 'never') {
        const negatedWord = completionWords[i + 1];
        // If context explicitly mentions doing this thing, might be contradiction
        const contextMentionsPositively = contextWords.some(
          (w, idx) =>
            w === negatedWord &&
            idx > 0 &&
            contextWords[idx - 1] !== 'not' &&
            contextWords[idx - 1] !== "don't"
        );
        if (contextMentionsPositively) {
          return false;
        }
      }
    }

    return true;
  }

  /**
   * Computes confidence score for a candidate.
   * Based on multiple factors: length appropriateness, element coverage,
   * risk alignment, and linguistic quality.
   *
   * @param candidate - The completion candidate
   * @param spec - The generation specification
   * @param state - The current world state
   * @returns Confidence score between 0 and 1
   */
  computeConfidence(
    candidate: CompletionCandidate,
    spec: GenerationSpec,
    state: WorldState
  ): number {
    let confidence = 1.0;

    const text = candidate.text;

    // Factor 1: Length appropriateness (0.9-1.0)
    const lengthRatio = text.length / spec.style.maxLength;
    if (lengthRatio > 1) {
      confidence *= 0.7; // Exceeds limit
    } else if (lengthRatio > 0.95) {
      confidence *= 0.9; // Very close to limit
    } else if (lengthRatio < 0.1 && text.length < 20) {
      confidence *= 0.85; // Too short
    }

    // Factor 2: Required element coverage (0.8-1.0)
    const { present, missing } = scanForElements(text, spec.requiredElements);
    if (spec.requiredElements.length > 0) {
      const coverage = present.length / spec.requiredElements.length;
      confidence *= 0.8 + 0.2 * coverage;
      // Additional penalty for each missing high-priority element
      const highPriorityMissing = spec.requiredElements.filter(
        (el) => el.priority >= 3 && missing.includes(el.description)
      );
      confidence *= Math.pow(0.95, highPriorityMissing.length);
    }

    // Factor 3: Risk alignment (0.7-1.0)
    const riskLevel = state.risk.recipientRisk.riskLevel;
    if (riskLevel === 'high') {
      // High risk requires more conservative completion
      const hasBoldClaims = /definitely|guarantee|absolutely|certainly/i.test(text);
      if (hasBoldClaims) {
        confidence *= 0.7;
      }
    }

    // Factor 4: Uncertainty alignment (0.75-1.0)
    const blockingUnknowns = state.uncertainty.unknowns.filter(
      (u) => u.impact === 'blocks_completion'
    );
    if (blockingUnknowns.length > 0) {
      // Check if completion makes claims about unknown fields
      for (const unknown of blockingUnknowns) {
        if (text.toLowerCase().includes(unknown.field.toLowerCase())) {
          confidence *= 0.75; // Making claims about uncertain topics
        }
      }
    }

    // Factor 5: Linguistic quality signals (0.85-1.0)
    // Check for repetition
    const words = text.toLowerCase().split(/\s+/);
    const uniqueWords = new Set(words);
    const repetitionRatio = uniqueWords.size / words.length;
    if (repetitionRatio < 0.5 && words.length > 10) {
      confidence *= 0.85; // High repetition
    }

    // Check for incomplete sentences (trailing conjunctions, etc.)
    if (/(?:and|but|or|so|because|however)\s*$/i.test(text.trim())) {
      confidence *= 0.9; // Ends with conjunction
    }

    // Factor 6: Mode alignment
    if (spec.mode === 'continuation') {
      const isContinuation = this.computeIsContinuation(candidate, spec.draft);
      if (!isContinuation) {
        confidence *= 0.6;
      }
    }

    // Clamp to valid range
    return Math.max(0, Math.min(1, confidence));
  }

  /**
   * Detects if the completion has missing slots that require user input.
   *
   * @param candidate - The completion candidate
   * @param state - The current world state
   * @returns Whether user input is needed
   */
  detectMissingSlots(candidate: CompletionCandidate, state: WorldState): boolean {
    const text = candidate.text;

    // Check for placeholder patterns
    const placeholderPatterns = [
      /\[([^\]]+)\]/g, // [placeholder]
      /\{([^}]+)\}/g, // {placeholder}
      /<([^>]+)>/g, // <placeholder>
      /___+/g, // Blanks
      /\.{3,}/g, // Ellipsis (when used as placeholder)
    ];

    for (const pattern of placeholderPatterns) {
      if (pattern.test(text)) {
        return true;
      }
    }

    // Check against intent's missing slots
    const missingSlots = state.intent.missingSlots;
    for (const slot of missingSlots) {
      // If the text references the slot without filling it
      const slotLower = slot.toLowerCase();
      const textLower = text.toLowerCase();
      if (textLower.includes(slotLower) && !this.isSlotFilled(text, slot)) {
        return true;
      }
    }

    // Check for question marks suggesting need for input
    const questionCount = (text.match(/\?/g) ?? []).length;
    if (questionCount > 0) {
      // Questions directed at the user (not rhetorical)
      const userQuestionPatterns = [
        /what would you/i,
        /could you (provide|share|tell)/i,
        /please (provide|share|specify)/i,
        /what is your/i,
        /do you have/i,
        /can you confirm/i,
      ];
      if (userQuestionPatterns.some((p) => p.test(text))) {
        return true;
      }
    }

    return false;
  }

  /**
   * Lists specific slots/fields that need user input.
   *
   * @param candidate - The completion candidate
   * @param state - The current world state
   * @returns Array of slot names that need user input
   */
  listMissingSlots(candidate: CompletionCandidate, state: WorldState): string[] {
    const needed: string[] = [];
    const text = candidate.text;

    // Extract placeholder content
    const placeholderMatches: string[] = [];

    // Match [placeholder] patterns
    const bracketMatches = text.match(/\[([^\]]+)\]/g) ?? [];
    placeholderMatches.push(...bracketMatches.map((m) => m.slice(1, -1)));

    // Match {placeholder} patterns
    const braceMatches = text.match(/\{([^}]+)\}/g) ?? [];
    placeholderMatches.push(...braceMatches.map((m) => m.slice(1, -1)));

    // Match <placeholder> patterns
    const angleMatches = text.match(/<([^>]+)>/g) ?? [];
    placeholderMatches.push(...angleMatches.map((m) => m.slice(1, -1)));

    needed.push(...placeholderMatches);

    // Check intent's missing slots
    for (const slot of state.intent.missingSlots) {
      const slotLower = slot.toLowerCase();
      const textLower = text.toLowerCase();
      if (textLower.includes(slotLower) && !this.isSlotFilled(text, slot)) {
        if (!needed.includes(slot)) {
          needed.push(slot);
        }
      }
    }

    return needed;
  }

  /**
   * Escapes special regex characters in a string.
   */
  private escapeRegex(str: string): string {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  /**
   * Checks if a slot appears to be filled in the text.
   * A slot is considered filled if it's followed by specific content.
   */
  private isSlotFilled(text: string, slot: string): boolean {
    const slotLower = slot.toLowerCase();
    // Escape regex special characters to prevent injection
    const slotEscaped = this.escapeRegex(slot.toLowerCase());
    const textLower = text.toLowerCase();

    // Check for patterns like "slot: value" or "slot is value"
    const filledPatterns = [
      new RegExp(`${slotLower}:\\s*\\S+`, 'i'),
      new RegExp(`${slotLower}\\s+is\\s+\\S+`, 'i'),
      new RegExp(`${slotLower}\\s+will be\\s+\\S+`, 'i'),
      new RegExp(`the ${slotLower}\\s+is\\s+\\S+`, 'i'),
      new RegExp(`${slotEscaped}:\\s*\\S+`, 'i'),
      new RegExp(`${slotEscaped}\\s+is\\s+\\S+`, 'i'),
      new RegExp(`${slotEscaped}\\s+will be\\s+\\S+`, 'i'),
      new RegExp(`the ${slotEscaped}\\s+is\\s+\\S+`, 'i'),
    ];

    return filledPatterns.some((p) => p.test(textLower));
  }

  /**
   * Computes a hash for the candidate content.
   *
   * @param candidate - The completion candidate
   * @param specHash - The spec hash for additional context
   * @returns SHA-256 hash of the candidate content
   */
  async computeCandidateHash(
    candidate: CompletionCandidate,
    specHash: string
  ): Promise<string> {
    const content = JSON.stringify({
      text: candidate.text,
      rationale: candidate.rationale,
      proposedAction: candidate.proposedAction,
      specHash,
    });

    return sha256(content);
  }

  /**
   * Generates a stable candidate ID.
   *
   * @param requestId - The request ID
   * @param index - The candidate index
   * @param hash - The candidate content hash
   * @returns A unique, stable candidate ID
   */
  generateCandidateId(requestId: string, index: number, hash: string): string {
    // Use first 8 chars of hash for brevity while maintaining uniqueness
    const shortHash = hash.slice(0, 8);
    // Use first 16 chars of hash (64 bits) for collision resistance while maintaining brevity
    // 8 chars (32 bits) had insufficient collision resistance: ~50% probability at 65k candidates
    const shortHash = hash.slice(0, 16);
    return `${requestId}-${index}-${shortHash}`;
  }
}

// =============================================================================
// SINGLETON AND CONVENIENCE EXPORTS
// =============================================================================

/**
 * Singleton instance of the output validator.
 */
export const outputValidator = new OutputValidator();

/**
 * Convenience function for validating LLM output.
 *
 * @param response - The LLM response to validate
 * @param spec - The generation specification
 * @param state - The current world state
 * @returns Validation result
 */
export async function validateLLMOutput(
  response: LLMResponse,
  spec: GenerationSpec,
  state: WorldState
): Promise<ValidationResult> {
  return outputValidator.validateLLMOutput(response, spec, state);
}
