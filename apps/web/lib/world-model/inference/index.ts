/**
 * Inference Module
 *
 * Rules-first inference layer for the world model. Extracts entities,
 * detects obligations, classifies intent, and resolves references.
 *
 * Design Principle: Rules-first for V1 (deterministic, verifiable, reproducible).
 * LLM-assisted inference is optional and always emits InferenceEvent with provenance.
 *
 * @module inference
 */

// =============================================================================
// ENTITY EXTRACTION
// =============================================================================

export {
  EntityExtractor,
  entityExtractor,
  extractEntities,
} from './entity-extractor';
export type { InferenceResult } from './entity-extractor';

// =============================================================================
// OBLIGATION DETECTION
// =============================================================================

export {
  ObligationDetector,
  obligationDetector,
  detectOpenLoops,
  detectCommitments,
  extractDueDate,
  detectUrgency,
} from './obligation-detector';

// =============================================================================
// INTENT CLASSIFICATION
// =============================================================================

export {
  IntentClassifier,
  intentClassifier,
  classifyIntent,
  extractSlots,
  getSupportedActions,
  detectIntent,
} from './intent-classifier';

// =============================================================================
// GROUNDING (COREFERENCE RESOLUTION)
// =============================================================================

export {
  GroundingResolver,
  groundingResolver,
  resolveGrounding,
} from './grounding';
export type { ConversationContext } from './grounding';

// =============================================================================
// RULES ENGINE
// =============================================================================

export {
  // Time patterns
  TIME_PATTERNS,
  extractTimeExpressions,
  parseRelativeTime,
  // Commitment patterns
  COMMITMENT_PATTERNS,
  extractCommitmentPhrases,
  hasCommitmentLanguage,
  getCommitmentsByType,
  getCommitmentsByOwner,
  analyzeCommitmentBalance,
  // Unified engine
  RuleEngine,
  ruleEngine,
  applyRules,
  hasTimeExpressions,
  hasSchedulingIntent,
  extractMeetingTime,
} from './rules';

export type {
  TimePattern,
  TimeExpression,
  TimeExpressionType,
  TimeExpressionValue,
  CommitmentPattern,
  CommitmentPhrase,
  CommitmentType,
  OwnerRole,
  RuleExtractionResult,
  RuleEngineConfig,
} from './rules';

// =============================================================================
// UNIFIED INFERENCE PIPELINE
// =============================================================================

import { entityExtractor, type InferenceResult } from './entity-extractor';
import {
  obligationDetector,
  type InferenceResult as ObligationInferenceResult,
} from './obligation-detector';
import {
  intentClassifier,
  type InferenceResult as IntentInferenceResult,
} from './intent-classifier';
import {
  groundingResolver,
  type ConversationContext,
  type InferenceResult as GroundingInferenceResult,
} from './grounding';
import { ruleEngine } from './rules';
import type {
  EntityMention,
  IntentState,
  OpenLoop,
  Commitment,
  GroundingState,
  InferenceProvenance,
} from '../types';

/**
 * Complete inference result from all extractors
 */
export interface FullInferenceResult {
  /** Extracted entities (people, times, places, documents, projects, events) */
  entities: InferenceResult<EntityMention[]>;

  /** Detected open loops (questions, pending actions) */
  openLoops: ObligationInferenceResult<OpenLoop[]>;

  /** Detected commitments (promises, agreements) */
  commitments: ObligationInferenceResult<Commitment[]>;

  /** Classified intent and slots */
  intent: IntentInferenceResult<IntentState>;

  /** Grounded references with coreference resolution */
  grounding: GroundingInferenceResult<GroundingState>;

  /** Combined provenance from all inference steps */
  provenance: InferenceProvenance;

  /** Overall confidence (min of all sub-confidences) */
  confidence: number;
}

/**
 * Run the full inference pipeline on a text.
 *
 * This performs all inference steps in sequence:
 * 1. Entity extraction
 * 2. Obligation detection (open loops + commitments)
 * 3. Intent classification
 * 4. Grounding (coreference resolution using extracted entities)
 *
 * @param text - The text to analyze
 * @param messageId - Unique identifier for the source message
 * @param context - Optional conversation context for coreference resolution
 * @returns Complete inference results from all extractors
 *
 * @example
 * ```typescript
 * const result = runInference(
 *   "Can you send me the report by Friday? I'll review it over the weekend.",
 *   "msg-123"
 * );
 *
 * // Note: Different modules use different field names:
 * // - entities: uses .value
 * // - intent/grounding: uses .result
 * // - openLoops/commitments: uses .data
 * console.log(result.intent.result.detectedGoal); // 'request_action'
 * console.log(result.openLoops.data.length); // 1
 * console.log(result.commitments.data.length); // 1
 * ```
 */
export function runInference(
  text: string,
  messageId: string,
  context?: ConversationContext
): FullInferenceResult {
  const timestamp = Date.now();

  // Step 1: Extract entities
  const entities = entityExtractor.extractEntities(text);

  // Step 2: Detect obligations
  const openLoops = obligationDetector.detectOpenLoops(text, messageId, timestamp);
  const commitments = obligationDetector.detectCommitments(text, messageId, timestamp);

  // Step 3: Classify intent
  const intent = intentClassifier.classifyIntent(text);

  // Step 4: Resolve grounding using extracted entities
  const grounding = groundingResolver.resolveReferences(
    text,
    entities.value,
    context
  );

  // Compute overall confidence as minimum of all sub-confidences
  // Each module has slightly different result shapes:
  // - entities: { value, confidence, provenance }
  // - openLoops/commitments: { data, provenance: { confidence }, hasDetections }
  // - intent/grounding: { result, provenance: { confidence } }
  const confidence = Math.min(
    entities.confidence,
    openLoops.provenance.confidence,
    commitments.provenance.confidence,
    intent.provenance.confidence,
    grounding.provenance.confidence
  );

  // Combine provenance
  const provenance: InferenceProvenance = {
    modelVersion: 'rules-v1.0.0',
    confidence,
    sourceMessageIds: [messageId],
    sourceEventIds: [],
    canBeInvalidated: true,
  };

  return {
    entities,
    openLoops,
    commitments,
    intent,
    grounding,
    provenance,
    confidence,
  };
}

/**
 * Lightweight inference for quick analysis.
 * Only runs entity extraction and intent classification.
 *
 * @param text - The text to analyze
 * @returns Entities and intent only
 */
export function runLightInference(text: string): {
  entities: InferenceResult<EntityMention[]>;
  intent: IntentInferenceResult<IntentState>;
  confidence: number;
} {
  const entities = entityExtractor.extractEntities(text);
  const intent = intentClassifier.classifyIntent(text);
  const confidence = Math.min(entities.confidence, intent.provenance.confidence);

  return { entities, intent, confidence };
}

/**
 * Check if text contains scheduling-related content.
 * Quick check useful for determining if full inference is needed.
 *
 * @param text - The text to check
 * @returns true if text appears to involve scheduling
 */
export function hasSchedulingContent(text: string): boolean {
  return ruleEngine.extract(text).schedulingIntent.detected;
}
