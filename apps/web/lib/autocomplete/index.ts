/**
 * Autocomplete Module
 *
 * Intelligent auto-complete system powered by the world model.
 * Provides context-aware completions with policy constraints and privacy protection.
 *
 * Architecture:
 * - Generation Spec: Builds structured LLM input from WorldState
 * - Privacy Filter: Redacts PII before sending to LLM
 * - Policy Engine: Applies channel/user constraints
 *
 * @module autocomplete
 */

// =============================================================================
// GENERATION SPEC
// =============================================================================

export {
  buildGenerationSpec,
  buildGenerationSpecSync,
  generateRequestId,
  computeSpecHash,
} from './generation-spec';

export type {
  GenerationSpec,
  RequiredElement,
  ForbiddenElement,
} from './generation-spec';

// =============================================================================
// PRIVACY FILTER
// =============================================================================

export {
  detectPII,
  redactPII,
  redactCompositionContext,
  redactRecipientData,
  containsPII,
  redactObjectPII,
  getSensitivityLevel,
  isSensitiveField,
} from './privacy-filter';

export type {
  PIIType,
  PIIDetectionResult,
  RedactionResult,
  CompositionRedactionResult,
  RecipientRedactionResult,
} from './privacy-filter';

// =============================================================================
// POLICY ENGINE
// =============================================================================

export {
  PolicyEngine,
  createDefaultPolicyEngine,
  getDefaultConstraints,
  checkPolicyCompliance,
  isValidUserPolicy,
  isValidChannelPolicy,
  DEFAULT_CHANNEL_POLICIES,
  DEFAULT_USER_POLICY,
} from './policy-engine';

export type {
  PolicyConstraints,
  PolicyViolation,
  MergedPolicy,
} from './policy-engine';
