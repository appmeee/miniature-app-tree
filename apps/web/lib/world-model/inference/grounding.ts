/**
 * Grounding Resolver
 *
 * Handles coreference resolution - resolving pronouns and definite references
 * to their actual entity referents. Uses a RULES-FIRST approach with recency
 * bias and confidence-based disambiguation.
 *
 * @module world-model/inference/grounding
 */

import type {
  GroundingState,
  EntityMention,
  ResolvedReference,
  Candidate,
  InferenceProvenance,
} from "../types";

// =============================================================================
// TYPES
// =============================================================================

/**
 * Result of an inference operation with provenance tracking
 */
export interface InferenceResult<T> {
  result: T;
  provenance: InferenceProvenance;
}

/**
 * Context from prior messages for coreference resolution
 */
export interface ConversationContext {
  /** Recent messages in chronological order (oldest first) */
  recentMessages: Array<{
    messageId: string;
    senderId: string;
    text: string;
    timestamp: number;
  }>;
  /** Entities mentioned in prior messages */
  priorEntities: EntityMention[];
  /** Current user ID for determining "me" vs "them" */
  currentUserId: string;
}

/**
 * Gender classification for pronoun resolution
 */
type Gender = "male" | "female" | "neutral" | "unknown";

/**
 * Internal entity with computed properties for resolution
 */
interface EnrichedEntity extends EntityMention {
  /** Position in text (character offset) */
  position: number;
  /** Recency score (higher = more recent) */
  recencyScore: number;
  /** Inferred gender for person entities */
  gender?: Gender;
}

// =============================================================================
// CONSTANTS
// =============================================================================

const MODEL_VERSION = "1.0.0";

/** Confidence thresholds */
const HIGH_CONFIDENCE_THRESHOLD = 0.85;
const MEDIUM_CONFIDENCE_THRESHOLD = 0.6;
const LOW_CONFIDENCE_THRESHOLD = 0.4;

/** Pronoun classification patterns */
const MALE_PRONOUNS = new Set(["he", "him", "his", "himself"]);
const FEMALE_PRONOUNS = new Set(["she", "her", "hers", "herself"]);
const NEUTRAL_PRONOUNS = new Set([
  "they",
  "them",
  "their",
  "theirs",
  "themselves",
]);
const INANIMATE_PRONOUNS = new Set([
  "it",
  "its",
  "itself",
  "this",
  "that",
  "these",
  "those",
]);

/** Definite reference patterns */
const MEETING_PATTERNS =
  /\b(?:the\s+)?(?:meeting|call|appointment|session|sync|standup|huddle)\b/i;
const DOCUMENT_PATTERNS =
  /\b(?:the\s+)?(?:document|doc|file|attachment|pdf|spreadsheet|slide|deck|report)\b/i;
const PROJECT_PATTERNS =
  /\b(?:the\s+)?(?:project|initiative|program|workstream|task|ticket|issue)\b/i;
const PLACE_PATTERNS =
  /\b(?:the\s+)?(?:office|room|building|location|place|venue|site)\b/i;
const TIME_PATTERNS =
  /\b(?:the\s+)?(?:deadline|date|time|schedule|timeline)\b/i;

/** Common male and female names for gender inference */
const MALE_NAMES = new Set([
  "james",
  "john",
  "robert",
  "michael",
  "david",
  "william",
  "richard",
  "joseph",
  "thomas",
  "charles",
  "christopher",
  "daniel",
  "matthew",
  "anthony",
  "mark",
  "donald",
  "steven",
  "paul",
  "andrew",
  "joshua",
  "kenneth",
  "kevin",
  "brian",
  "george",
  "timothy",
  "ronald",
  "edward",
  "jason",
  "jeffrey",
  "ryan",
  "jacob",
  "gary",
  "nicholas",
  "eric",
  "jonathan",
  "stephen",
  "larry",
  "justin",
  "scott",
  "brandon",
  "benjamin",
  "samuel",
  "raymond",
  "gregory",
  "frank",
  "alexander",
  "patrick",
  "jack",
  "dennis",
  "jerry",
]);

const FEMALE_NAMES = new Set([
  "mary",
  "patricia",
  "jennifer",
  "linda",
  "elizabeth",
  "barbara",
  "susan",
  "jessica",
  "sarah",
  "karen",
  "lisa",
  "nancy",
  "betty",
  "margaret",
  "sandra",
  "ashley",
  "kimberly",
  "emily",
  "donna",
  "michelle",
  "dorothy",
  "carol",
  "amanda",
  "melissa",
  "deborah",
  "stephanie",
  "rebecca",
  "sharon",
  "laura",
  "cynthia",
  "kathleen",
  "amy",
  "angela",
  "shirley",
  "anna",
  "brenda",
  "pamela",
  "emma",
  "nicole",
  "helen",
  "samantha",
  "katherine",
  "christine",
  "debra",
  "rachel",
  "carolyn",
  "janet",
  "catherine",
  "maria",
  "heather",
]);

// =============================================================================
// UTILITY FUNCTIONS
// =============================================================================

/**
 * Extract first name from a full name for gender inference
 */
function extractFirstName(fullName: string): string {
  return fullName.split(/\s+/)[0].toLowerCase();
}

/**
 * Infer gender from a person's name
 */
function inferGenderFromName(name: string): Gender {
  const firstName = extractFirstName(name);

  if (MALE_NAMES.has(firstName)) {
    return "male";
  }
  if (FEMALE_NAMES.has(firstName)) {
    return "female";
  }
  return "unknown";
}

/**
 * Calculate recency score - higher values for more recent entities
 */
function calculateRecencyScore(position: number, totalLength: number): number {
  if (totalLength === 0) return 1;
  return (position / totalLength) * 0.5 + 0.5;
}

/**
 * Find entity position in text
 */
function findEntityPosition(text: string, surfaceForm: string): number {
  const index = text.toLowerCase().indexOf(surfaceForm.toLowerCase());
  return index >= 0 ? index : 0;
}

/**
 * Determine the entity type a definite reference expects
 */
function getExpectedEntityType(
  reference: string,
): EntityMention["entityType"] | null {
  const lower = reference.toLowerCase();

  if (MEETING_PATTERNS.test(lower)) return "event";
  if (DOCUMENT_PATTERNS.test(lower)) return "document";
  if (PROJECT_PATTERNS.test(lower)) return "project";
  if (PLACE_PATTERNS.test(lower)) return "place";
  if (TIME_PATTERNS.test(lower)) return "time";

  return null;
}

/**
 * Check if text is a pronoun
 */
function isPronoun(text: string): boolean {
  const lower = text.toLowerCase();
  return (
    MALE_PRONOUNS.has(lower) ||
    FEMALE_PRONOUNS.has(lower) ||
    NEUTRAL_PRONOUNS.has(lower) ||
    INANIMATE_PRONOUNS.has(lower)
  );
}

// =============================================================================
// GROUNDING RESOLVER CLASS
// =============================================================================

/**
 * GroundingResolver handles coreference resolution using a rules-first approach.
 *
 * Key features:
 * - Pronoun resolution based on gender and entity type matching
 * - Definite reference resolution based on semantic type
 * - Recency bias for preferring recent mentions
 * - Confidence-based disambiguation with candidate tracking
 *
 * @example
 * ```typescript
 * import { groundingResolver, resolveGrounding } from './grounding';
 *
 * const entities: EntityMention[] = [
 *   { surfaceForm: 'John', entityType: 'person', resolvedTo: 'contact_123', ... },
 *   { surfaceForm: 'the meeting', entityType: 'event', resolvedTo: 'event_456', ... },
 * ];
 *
 * const result = resolveGrounding('Can he attend it?', entities);
 * // result.result.coreferences contains resolved references
 * ```
 */
export class GroundingResolver {
  private modelVersion: string;

  constructor(modelVersion = MODEL_VERSION) {
    this.modelVersion = modelVersion;
  }

  /**
   * Resolve all references in text to their entity referents.
   *
   * @param text - The text containing pronouns and references to resolve
   * @param entities - Entity mentions that could be referents
   * @param context - Optional conversation context for cross-message resolution
   * @returns InferenceResult containing GroundingState with resolved coreferences
   */
  resolveReferences(
    text: string,
    entities: EntityMention[],
    context?: ConversationContext,
  ): InferenceResult<GroundingState> {
    const sourceMessageIds: string[] =
      context?.recentMessages.map((m) => m.messageId) || [];

    // Combine current entities with prior context entities
    const allEntities = this.enrichEntities(text, entities, context);

    // Find pronouns and definite references in the text
    const references = this.findReferences(text);

    // Build coreference map
    const coreferences = new Map<string, ResolvedReference>();

    for (const reference of references) {
      const resolved = isPronoun(reference)
        ? this.resolvePronoun(reference, allEntities)
        : this.resolveDefiniteReference(reference, allEntities);

      if (resolved.referent !== "") {
        coreferences.set(reference, resolved);
      }
    }

    // Update entities with ambiguity information
    // Use Map for O(1) lookups instead of O(n) find() calls
    const enrichedMap = new Map(allEntities.map((e) => [e.surfaceForm, e]));
    const updatedEntities = entities.map((entity) => {
      const enriched = enrichedMap.get(entity.surfaceForm);
      if (enriched && enriched.candidates.length > 1) {
        return this.markAmbiguous(entity, enriched.candidates);
      }
      return entity;
    });

    const result: GroundingState = {
      entities: updatedEntities,
      coreferences,
    };

    const provenance: InferenceProvenance = {
      modelVersion: this.modelVersion,
      confidence: this.calculateOverallConfidence(coreferences),
      sourceMessageIds,
      sourceEventIds: [],
      canBeInvalidated: true,
    };

    return { result, provenance };
  }

  /**
   * Resolve a pronoun to its most likely entity referent.
   *
   * Rules:
   * - "he/him/his" -> male person entities
   * - "she/her/hers" -> female person entities
   * - "they/them/their" -> any person or group entity
   * - "it/this/that" -> non-person entities (events, documents, projects)
   *
   * @param pronoun - The pronoun to resolve
   * @param candidates - Candidate entities that could be the referent
   * @returns ResolvedReference with referent ID and confidence
   */
  resolvePronoun(
    pronoun: string,
    candidates: EnrichedEntity[],
  ): ResolvedReference {
    const lowerPronoun = pronoun.toLowerCase();

    // Filter candidates based on pronoun type
    let validCandidates: EnrichedEntity[];

    if (INANIMATE_PRONOUNS.has(lowerPronoun)) {
      // "it", "this", "that" -> non-person entities
      validCandidates = candidates.filter((c) => c.entityType !== "person");
    } else {
      // Personal pronouns -> person entities
      validCandidates = candidates.filter((c) => c.entityType === "person");

      // Further filter by gender for gendered pronouns
      if (MALE_PRONOUNS.has(lowerPronoun)) {
        const genderMatched = validCandidates.filter(
          (c) => c.gender === "male",
        );
        if (genderMatched.length > 0) {
          validCandidates = genderMatched;
        }
      } else if (FEMALE_PRONOUNS.has(lowerPronoun)) {
        const genderMatched = validCandidates.filter(
          (c) => c.gender === "female",
        );
        if (genderMatched.length > 0) {
          validCandidates = genderMatched;
        }
      }
      // "they" can match any person, so no additional filtering
    }

    // No valid candidates
    if (validCandidates.length === 0) {
      return {
        referent: "",
        confidence: 0,
        needsConfirmation: true,
      };
    }

    // Single candidate - high confidence
    if (validCandidates.length === 1) {
      return {
        referent:
          validCandidates[0].resolvedTo || validCandidates[0].surfaceForm,
        confidence: HIGH_CONFIDENCE_THRESHOLD,
        needsConfirmation: false,
      };
    }

    // Multiple candidates - use recency bias
    validCandidates.sort((a, b) => b.recencyScore - a.recencyScore);
    const topCandidate = validCandidates[0];
    const secondCandidate = validCandidates[1];

    // Calculate confidence based on recency gap
    const recencyGap = topCandidate.recencyScore - secondCandidate.recencyScore;
    const confidence = Math.min(
      MEDIUM_CONFIDENCE_THRESHOLD + recencyGap * 0.5,
      HIGH_CONFIDENCE_THRESHOLD,
    );

    return {
      referent: topCandidate.resolvedTo || topCandidate.surfaceForm,
      confidence,
      needsConfirmation: confidence < MEDIUM_CONFIDENCE_THRESHOLD,
    };
  }

  /**
   * Resolve a definite reference to its most likely entity referent.
   *
   * Patterns:
   * - "the meeting/call/appointment" -> event entity
   * - "the document/file/attachment" -> document entity
   * - "the project/task/issue" -> project entity
   *
   * @param reference - The definite reference to resolve
   * @param candidates - Candidate entities that could be the referent
   * @returns ResolvedReference with referent ID and confidence
   */
  resolveDefiniteReference(
    reference: string,
    candidates: EnrichedEntity[],
  ): ResolvedReference {
    const expectedType = getExpectedEntityType(reference);

    // No pattern matched
    if (expectedType === null) {
      return {
        referent: "",
        confidence: 0,
        needsConfirmation: true,
      };
    }

    // Filter candidates by expected entity type
    const typeMatched = candidates.filter((c) => c.entityType === expectedType);

    // No candidates of expected type
    if (typeMatched.length === 0) {
      return {
        referent: "",
        confidence: LOW_CONFIDENCE_THRESHOLD,
        needsConfirmation: true,
      };
    }

    // Single candidate - high confidence
    if (typeMatched.length === 1) {
      return {
        referent: typeMatched[0].resolvedTo || typeMatched[0].surfaceForm,
        confidence: HIGH_CONFIDENCE_THRESHOLD,
        needsConfirmation: false,
      };
    }

    // Multiple candidates - use recency bias
    typeMatched.sort((a, b) => b.recencyScore - a.recencyScore);
    const topCandidate = typeMatched[0];
    const secondCandidate = typeMatched[1];

    // Calculate confidence based on recency gap
    const recencyGap = topCandidate.recencyScore - secondCandidate.recencyScore;
    const confidence = Math.min(
      MEDIUM_CONFIDENCE_THRESHOLD + recencyGap * 0.4,
      HIGH_CONFIDENCE_THRESHOLD - 0.05,
    );

    return {
      referent: topCandidate.resolvedTo || topCandidate.surfaceForm,
      confidence,
      needsConfirmation: confidence < MEDIUM_CONFIDENCE_THRESHOLD,
    };
  }

  /**
   * Mark an entity as ambiguous with multiple candidate referents.
   *
   * @param entity - The entity to mark as ambiguous
   * @param candidates - All candidate referents with their scores
   * @returns Updated EntityMention with ambiguity flag and candidates
   */
  markAmbiguous(entity: EntityMention, candidates: Candidate[]): EntityMention {
    return {
      ...entity,
      isAmbiguous: true,
      candidates: candidates.sort((a, b) => b.score - a.score),
      confidence: Math.max(...candidates.map((c) => c.score)) * 0.8,
    };
  }

  /**
   * Enrich entities with computed properties for resolution
   */
  private enrichEntities(
    text: string,
    entities: EntityMention[],
    context?: ConversationContext,
  ): EnrichedEntity[] {
    const enriched: EnrichedEntity[] = [];
    const textLength = text.length;

    // Enrich current entities
    for (const entity of entities) {
      const position = findEntityPosition(text, entity.surfaceForm);
      const recencyScore = calculateRecencyScore(position, textLength);

      const enrichedEntity: EnrichedEntity = {
        ...entity,
        position,
        recencyScore,
      };

      // Infer gender for person entities
      if (entity.entityType === "person") {
        enrichedEntity.gender = inferGenderFromName(entity.surfaceForm);
      }

      enriched.push(enrichedEntity);
    }

    // Add prior entities from context with lower recency scores
    if (context?.priorEntities) {
      const priorCount = context.priorEntities.length;
      for (let i = 0; i < priorCount; i++) {
        const entity = context.priorEntities[i];
        // Prior entities get lower recency scores (0.1 to 0.5)
        const recencyScore = 0.1 + (i / priorCount) * 0.4;

        const enrichedEntity: EnrichedEntity = {
          ...entity,
          position: -1,
          recencyScore,
        };

        if (entity.entityType === "person") {
          enrichedEntity.gender = inferGenderFromName(entity.surfaceForm);
        }

        enriched.push(enrichedEntity);
      }
    }

    return enriched;
  }

  /**
   * Find all pronouns and definite references in text
   */
  private findReferences(text: string): string[] {
    const references: string[] = [];
    const words = text.split(/\s+/);

    for (let i = 0; i < words.length; i++) {
      const word = words[i].replace(/[.,!?;:'"()[\]{}]/g, "");

      if (isPronoun(word)) {
        references.push(word);
      }
    }

    // Find definite references (multi-word patterns)
    const patterns = [
      MEETING_PATTERNS,
      DOCUMENT_PATTERNS,
      PROJECT_PATTERNS,
      PLACE_PATTERNS,
      TIME_PATTERNS,
    ];

    for (const pattern of patterns) {
      const matches = text.match(new RegExp(pattern, "gi"));
      if (matches) {
        references.push(...matches);
      }
    }

    return [...new Set(references)]; // Deduplicate
  }

  /**
   * Calculate overall confidence from all coreferences
   */
  private calculateOverallConfidence(
    coreferences: Map<string, ResolvedReference>,
  ): number {
    if (coreferences.size === 0) {
      return 1.0; // No references to resolve = full confidence
    }

    let total = 0;
    for (const ref of coreferences.values()) {
      total += ref.confidence;
    }

    return total / coreferences.size;
  }
}

// =============================================================================
// SINGLETON INSTANCE
// =============================================================================

/**
 * Default singleton instance of GroundingResolver.
 *
 * @example
 * ```typescript
 * import { groundingResolver } from '@/lib/world-model/inference/grounding';
 *
 * const result = groundingResolver.resolveReferences(
 *   'John said he would send it tomorrow.',
 *   entities
 * );
 * ```
 */
export const groundingResolver = new GroundingResolver();

/**
 * Convenience function to resolve grounding without accessing the class.
 *
 * @param text - The text containing references to resolve
 * @param entities - Entity mentions that could be referents
 * @param context - Optional conversation context
 * @returns InferenceResult with resolved GroundingState
 *
 * @example
 * ```typescript
 * import { resolveGrounding } from '@/lib/world-model/inference/grounding';
 *
 * const result = resolveGrounding('Can she attend the meeting?', entities);
 * console.log(result.result.coreferences.get('she'));
 * ```
 */
export function resolveGrounding(
  text: string,
  entities: EntityMention[],
  context?: ConversationContext,
): InferenceResult<GroundingState> {
  return groundingResolver.resolveReferences(text, entities, context);
}
