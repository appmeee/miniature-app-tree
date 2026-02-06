/**
 * Entity Extractor - Named Entity Recognition (NER)
 *
 * Extracts entities from text using a RULES-FIRST approach (regex + heuristics).
 * This is the V1 implementation focusing on deterministic, pattern-based extraction.
 *
 * All inference operations emit InferenceProvenance for traceability.
 */

import type { EntityMention, InferenceProvenance, Candidate } from "../types";

// =============================================================================
// INFERENCE RESULT TYPE
// =============================================================================

/**
 * Result wrapper for inference operations with confidence and provenance tracking.
 */
export interface InferenceResult<T> {
  /** The extracted/inferred value */
  value: T;
  /** Overall confidence in the result (0-1) */
  confidence: number;
  /** Provenance information for traceability */
  provenance: InferenceProvenance;
}

// =============================================================================
// PATTERN DEFINITIONS
// =============================================================================

/** Entity type supported by the extractor */
type EntityType =
  | "person"
  | "document"
  | "event"
  | "time"
  | "place"
  | "project";

/** Pattern definition with confidence weight */
interface PatternDefinition {
  pattern: RegExp;
  confidence: number;
  type: EntityType;
  /** Optional function to clean/normalize the extracted surface form */
  normalize?: (match: string) => string;
}

// Person patterns
const PERSON_PATTERNS: PatternDefinition[] = [
  // @mentions (highest confidence)
  {
    pattern: /@([a-zA-Z][a-zA-Z0-9_-]{1,30})/g,
    confidence: 0.95,
    type: "person",
    normalize: (m) => m.replace("@", ""),
  },
  // Email addresses (high confidence - clearly identifies a person)
  {
    pattern: /\b([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})\b/g,
    confidence: 0.9,
    type: "person",
  },
  // Capitalized names with titles (Dr., Mr., Mrs., Ms., Prof.)
  {
    pattern:
      /\b((?:Dr\.|Mr\.|Mrs\.|Ms\.|Prof\.)\s+[A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)\b/g,
    confidence: 0.85,
    type: "person",
  },
  // Two capitalized words together (likely a name) - moderate confidence
  {
    pattern: /\b([A-Z][a-z]+\s+[A-Z][a-z]+)\b/g,
    confidence: 0.6,
    type: "person",
  },
  // Single capitalized word after possessive pronouns (his/her NAME, my colleague NAME)
  {
    pattern:
      /\b(?:his|her|my|our)\s+(?:colleague|friend|boss|manager|assistant|partner)\s+([A-Z][a-z]+)\b/gi,
    confidence: 0.7,
    type: "person",
  },
];

// Time patterns
const TIME_PATTERNS: PatternDefinition[] = [
  // ISO dates (highest confidence)
  {
    pattern:
      /\b(\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(?::\d{2})?(?:Z|[+-]\d{2}:?\d{2})?)?)\b/g,
    confidence: 0.95,
    type: "time",
  },
  // Common date formats (MM/DD/YYYY, DD/MM/YYYY, MM-DD-YYYY)
  {
    pattern: /\b(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4})\b/g,
    confidence: 0.85,
    type: "time",
  },
  // Month Day, Year (January 15, 2024)
  {
    pattern:
      /\b((?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2}(?:st|nd|rd|th)?,?\s*\d{4})\b/gi,
    confidence: 0.9,
    type: "time",
  },
  // Month Day (January 15, January 15th)
  {
    pattern:
      /\b((?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2}(?:st|nd|rd|th)?)\b/gi,
    confidence: 0.85,
    type: "time",
  },
  // Abbreviated month formats (Jan 15, Feb 3rd)
  {
    pattern:
      /\b((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\.?\s+\d{1,2}(?:st|nd|rd|th)?(?:,?\s*\d{4})?)\b/gi,
    confidence: 0.8,
    type: "time",
  },
  // Time expressions (3:00 PM, 15:30, 3pm)
  {
    pattern: /\b(\d{1,2}:\d{2}(?:\s*[AaPp][Mm])?|\d{1,2}\s*[AaPp][Mm])\b/g,
    confidence: 0.85,
    type: "time",
  },
  // Relative time expressions (highest confidence for these common patterns)
  {
    pattern:
      /\b(today|tonight|tomorrow|yesterday|this morning|this afternoon|this evening)\b/gi,
    confidence: 0.95,
    type: "time",
  },
  // Next/last + day of week
  {
    pattern:
      /\b((?:next|last|this)\s+(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday))\b/gi,
    confidence: 0.9,
    type: "time",
  },
  // Day of week standalone
  {
    pattern:
      /\b(on\s+(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday))\b/gi,
    confidence: 0.8,
    type: "time",
    normalize: (m) => m.replace(/^on\s+/i, ""),
  },
  // Next/this week/month/year
  {
    pattern: /\b((?:next|this|last)\s+(?:week|month|year|quarter))\b/gi,
    confidence: 0.9,
    type: "time",
  },
  // In X days/weeks/months
  {
    pattern: /\b(in\s+\d+\s+(?:days?|weeks?|months?|hours?|minutes?))\b/gi,
    confidence: 0.85,
    type: "time",
  },
  // X days/weeks ago
  {
    pattern: /\b(\d+\s+(?:days?|weeks?|months?|hours?|minutes?)\s+ago)\b/gi,
    confidence: 0.85,
    type: "time",
  },
  // End of day/week/month
  {
    pattern:
      /\b((?:end of|by the end of)\s+(?:day|week|month|year|the day|the week|the month))\b/gi,
    confidence: 0.8,
    type: "time",
  },
  // Morning/afternoon/evening
  {
    pattern: /\b((?:in the\s+)?(?:morning|afternoon|evening))\b/gi,
    confidence: 0.7,
    type: "time",
  },
  // ASAP, EOD, COB
  {
    pattern: /\b(ASAP|EOD|COB|EOM|EOW)\b/g,
    confidence: 0.85,
    type: "time",
  },
];

// Place patterns
const PLACE_PATTERNS: PatternDefinition[] = [
  // Street addresses (123 Main St, 456 Oak Avenue)
  {
    pattern:
      /\b(\d+\s+[A-Z][a-z]+(?:\s+[A-Z][a-z]+)?\s+(?:St(?:reet)?|Ave(?:nue)?|Rd|Road|Blvd|Boulevard|Dr(?:ive)?|Ln|Lane|Way|Ct|Court|Pl(?:ace)?|Cir(?:cle)?))\.?\b/gi,
    confidence: 0.9,
    type: "place",
  },
  // City, State/Country patterns
  {
    pattern:
      /\b([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?,\s+(?:[A-Z]{2}|[A-Z][a-z]+(?:\s+[A-Z][a-z]+)?))\b/g,
    confidence: 0.7,
    type: "place",
  },
  // Conference rooms / meeting rooms
  {
    pattern:
      /\b((?:conference|meeting|board)\s+room\s+[A-Z0-9][A-Za-z0-9-]*)\b/gi,
    confidence: 0.85,
    type: "place",
  },
  // Room number patterns
  {
    pattern: /\b(room\s+\d+[A-Z]?)\b/gi,
    confidence: 0.8,
    type: "place",
  },
  // Building names
  {
    pattern:
      /\b((?:the\s+)?[A-Z][a-z]+\s+(?:Building|Tower|Center|Centre|Campus|Office|HQ|Headquarters))\b/gi,
    confidence: 0.75,
    type: "place",
  },
  // Floor references
  {
    pattern: /\b((?:\d+(?:st|nd|rd|th)|ground|first|second|third)\s+floor)\b/gi,
    confidence: 0.75,
    type: "place",
  },
  // Location keywords with proper noun
  {
    pattern: /\b(?:at|in|from)\s+(the\s+[A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)\b/gi,
    confidence: 0.6,
    type: "place",
  },
];

// Document patterns
const DOCUMENT_PATTERNS: PatternDefinition[] = [
  // File extensions (high confidence)
  {
    pattern:
      /\b([A-Za-z0-9_-]+\.(?:pdf|doc|docx|xls|xlsx|ppt|pptx|txt|csv|json|xml|md|html|zip|tar|gz|png|jpg|jpeg|gif|svg|mp4|mov|mp3|wav))\b/gi,
    confidence: 0.95,
    type: "document",
  },
  // Quoted document names
  {
    pattern:
      /"([^"]+(?:document|file|report|spec|proposal|contract|agreement|presentation|spreadsheet|draft)[^"]*)"/gi,
    confidence: 0.85,
    type: "document",
    normalize: (m) => m.replace(/^"|"$/g, ""),
  },
  // The document/file/report patterns
  {
    pattern:
      /\b(the\s+(?:document|file|report|spec|specification|proposal|contract|agreement|presentation|spreadsheet|draft|attachment|brief))\b/gi,
    confidence: 0.75,
    type: "document",
  },
  // Named documents (Q4 Report, Budget 2024)
  {
    pattern:
      /\b((?:Q[1-4]|[A-Z][a-z]+)\s+(?:report|document|spreadsheet|presentation|brief))\b/gi,
    confidence: 0.8,
    type: "document",
  },
  // Version patterns (v1.0, version 2)
  {
    pattern: /\b([A-Za-z_-]+\s+v(?:ersion)?\s*\d+(?:\.\d+)*)\b/gi,
    confidence: 0.85,
    type: "document",
  },
];

// Project patterns
const PROJECT_PATTERNS: PatternDefinition[] = [
  // Project X / the X project
  {
    pattern: /\b(project\s+[A-Z][A-Za-z0-9_-]+)\b/gi,
    confidence: 0.9,
    type: "project",
  },
  {
    pattern: /\b(the\s+[A-Z][A-Za-z0-9_-]+\s+project)\b/gi,
    confidence: 0.85,
    type: "project",
  },
  // Code names (Operation X, Initiative Y)
  {
    pattern:
      /\b((?:Operation|Initiative|Phase|Sprint|Milestone)\s+[A-Z][A-Za-z0-9_-]+)\b/gi,
    confidence: 0.85,
    type: "project",
  },
  // JIRA-style project keys (ABC-123)
  {
    pattern: /\b([A-Z]{2,10}-\d+)\b/g,
    confidence: 0.9,
    type: "project",
  },
  // Hashtag projects (#project-name)
  {
    pattern: /#([a-zA-Z][a-zA-Z0-9_-]+)/g,
    confidence: 0.8,
    type: "project",
  },
];

// Event patterns
const EVENT_PATTERNS: PatternDefinition[] = [
  // The meeting/call/sync/standup
  {
    pattern:
      /\b(the\s+(?:meeting|call|sync|standup|stand-up|review|demo|presentation|interview|appointment|session|workshop|conference|webinar|training|onboarding))\b/gi,
    confidence: 0.8,
    type: "event",
  },
  // Named meetings (team meeting, 1:1, one-on-one)
  {
    pattern:
      /\b((?:team|staff|all-hands|weekly|daily|monthly|quarterly|annual|kickoff|kick-off|wrap-up|status|planning|retrospective|retro|sprint|1:1|one-on-one|1-on-1)\s+(?:meeting|call|sync|standup|review))\b/gi,
    confidence: 0.85,
    type: "event",
  },
  // Calendar event patterns
  {
    pattern:
      /\b((?:our|the|my)\s+(?:scheduled|upcoming|next)\s+(?:meeting|call|sync|appointment))\b/gi,
    confidence: 0.8,
    type: "event",
  },
  // Specific event types
  {
    pattern:
      /\b((?:job|phone|video|zoom|teams|google meet)\s+(?:interview|call|meeting))\b/gi,
    confidence: 0.85,
    type: "event",
  },
  // Event with person (meeting with X)
  {
    pattern:
      /\b((?:meeting|call|sync|chat)\s+with\s+[A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)\b/gi,
    confidence: 0.85,
    type: "event",
  },
  // Deadline/due date events
  {
    pattern:
      /\b(the\s+(?:deadline|due date|delivery date|release date|launch date))\b/gi,
    confidence: 0.8,
    type: "event",
  },
];

// =============================================================================
// ENTITY EXTRACTOR CLASS
// =============================================================================

/** Model version for provenance tracking */
const MODEL_VERSION = "entity-extractor-v1.0.0";

/**
 * Extracts named entities from text using pattern-based rules.
 * Uses a deterministic approach for V1, ensuring same input produces same output.
 */
export class EntityExtractor {
  /** All pattern definitions grouped by type */
  private readonly patterns: Map<EntityType, PatternDefinition[]>;

  /** Words to exclude from person name matching (common words that happen to be capitalized) */
  private readonly excludedPersonWords: Set<string>;

  /** Cache for compiled regex patterns to avoid recompilation on every call */
  private readonly regexCache: Map<string, RegExp>;

  constructor() {
    this.patterns = new Map([
      ["person", PERSON_PATTERNS],
      ["time", TIME_PATTERNS],
      ["place", PLACE_PATTERNS],
      ["document", DOCUMENT_PATTERNS],
      ["project", PROJECT_PATTERNS],
      ["event", EVENT_PATTERNS],
    ]);

    // Initialize regex cache
    this.regexCache = new Map();

    // Common words that shouldn't be treated as person names
    this.excludedPersonWords = new Set([
      // Sentence starters
      "The",
      "This",
      "That",
      "These",
      "Those",
      "There",
      "Here",
      // Common words often capitalized
      "Monday",
      "Tuesday",
      "Wednesday",
      "Thursday",
      "Friday",
      "Saturday",
      "Sunday",
      "January",
      "February",
      "March",
      "April",
      "May",
      "June",
      "July",
      "August",
      "September",
      "October",
      "November",
      "December",
      // Other
      "Dear",
      "Hello",
      "Hi",
      "Hey",
      "Thanks",
      "Thank",
      "Please",
      "Best",
      "Regards",
      "Sincerely",
      "Cheers",
    ]);
  }

  /**
   * Extract entities from the given text.
   * @param text - The text to extract entities from
   * @returns InferenceResult containing array of EntityMention with provenance
   */
  extractEntities(text: string): InferenceResult<EntityMention[]> {
    const entities: EntityMention[] = [];
    const seenSurfaces = new Set<string>();

    // Process each entity type
    for (const [entityType, patterns] of this.patterns) {
      for (const patternDef of patterns) {
        const matches = this.extractMatches(text, patternDef);

        for (const match of matches) {
          // Normalize the surface form
          const normalizedSurface = patternDef.normalize
            ? patternDef.normalize(match.surface)
            : match.surface;

          // Skip duplicates (case-insensitive)
          const surfaceKey = `${entityType}:${normalizedSurface.toLowerCase()}`;
          if (seenSurfaces.has(surfaceKey)) {
            continue;
          }

          // Apply type-specific filtering
          if (
            entityType === "person" &&
            this.shouldExcludePersonName(normalizedSurface)
          ) {
            continue;
          }

          seenSurfaces.add(surfaceKey);

          // Check for ambiguity (could this be a different entity type?)
          const { isAmbiguous, candidates } = this.checkAmbiguity(
            normalizedSurface,
            entityType,
            text,
          );

          const entity: EntityMention = {
            surfaceForm: normalizedSurface,
            entityType,
            resolvedTo: null, // Resolution happens in a separate phase
            candidates,
            confidence: this.adjustConfidence(match.confidence, isAmbiguous),
            isAmbiguous,
          };

          entities.push(entity);
        }
      }
    }

    // Sort by confidence (descending) for consistent output
    entities.sort((a, b) => b.confidence - a.confidence);

    // Calculate overall confidence
    const overallConfidence = this.calculateOverallConfidence(entities);

    return {
      value: entities,
      confidence: overallConfidence,
      provenance: this.createProvenance(overallConfidence),
    };
  }

  /**
   * Get a cached compiled regex for a pattern definition.
   * Creates the regex on first access and reuses it on subsequent calls.
   */
  private getCompiledRegex(patternDef: PatternDefinition): RegExp {
    const key = patternDef.pattern.source + "|" + patternDef.pattern.flags;
    let regex = this.regexCache.get(key);
    if (!regex) {
      regex = new RegExp(patternDef.pattern.source, patternDef.pattern.flags);
      this.regexCache.set(key, regex);
    }
    // Reset lastIndex for stateful regex (those with 'g' flag)
    regex.lastIndex = 0;
    return regex;
  }

  /**
   * Extract all matches for a pattern from text.
   */
  private extractMatches(
    text: string,
    patternDef: PatternDefinition,
  ): Array<{ surface: string; confidence: number }> {
    const matches: Array<{ surface: string; confidence: number }> = [];

    // Use cached regex (lastIndex is reset by getCompiledRegex)
    const regex = this.getCompiledRegex(patternDef);

    let match: RegExpExecArray | null;
    while ((match = regex.exec(text)) !== null) {
      // Use the first capture group if present, otherwise the full match
      const surface = match[1] ?? match[0];

      // Skip empty matches
      if (!surface.trim()) {
        continue;
      }

      matches.push({
        surface: surface.trim(),
        confidence: patternDef.confidence,
      });
    }

    return matches;
  }

  /**
   * Check if a person name should be excluded (common words, sentence starters).
   */
  private shouldExcludePersonName(name: string): boolean {
    const words = name.split(/\s+/);

    // Single word that's in excluded list
    if (words.length === 1 && this.excludedPersonWords.has(words[0])) {
      return true;
    }

    // First word is an excluded word (likely sentence starter)
    if (words.length >= 2 && this.excludedPersonWords.has(words[0])) {
      return true;
    }

    return false;
  }

  /**
   * Check if the entity could be interpreted as multiple types (ambiguity).
   * Returns candidates if ambiguous.
   */
  private checkAmbiguity(
    surface: string,
    primaryType: EntityType,
    _text: string,
  ): { isAmbiguous: boolean; candidates: Candidate[] } {
    const candidates: Candidate[] = [];
    let isAmbiguous = false;

    // Check if this surface matches other entity type patterns
    for (const [otherType, patterns] of this.patterns) {
      if (otherType === primaryType) continue;

      for (const patternDef of patterns) {
        const regex = this.getCompiledRegex(patternDef);
        if (regex.test(surface)) {
          isAmbiguous = true;
          candidates.push({
            id: `${otherType}:${surface}`,
            label: `${surface} (${otherType})`,
            score: patternDef.confidence * 0.8, // Lower score for alternative interpretation
          });
          break; // Only need one match per type
        }
      }
    }

    // Add primary type as top candidate if ambiguous
    if (isAmbiguous) {
      candidates.unshift({
        id: `${primaryType}:${surface}`,
        label: `${surface} (${primaryType})`,
        score: 1.0,
      });
    }

    return { isAmbiguous, candidates };
  }

  /**
   * Adjust confidence based on ambiguity.
   */
  private adjustConfidence(
    baseConfidence: number,
    isAmbiguous: boolean,
  ): number {
    if (isAmbiguous) {
      // Reduce confidence by 20% for ambiguous entities
      return Math.max(0.3, baseConfidence * 0.8);
    }
    return baseConfidence;
  }

  /**
   * Calculate overall confidence for the extraction result.
   */
  private calculateOverallConfidence(entities: EntityMention[]): number {
    if (entities.length === 0) {
      return 1.0; // High confidence that there are no entities
    }

    // Average confidence of all extracted entities
    const avgConfidence =
      entities.reduce((sum, e) => sum + e.confidence, 0) / entities.length;

    // Penalize slightly if many entities are ambiguous
    const ambiguousRatio =
      entities.filter((e) => e.isAmbiguous).length / entities.length;
    const ambiguityPenalty = ambiguousRatio * 0.1;

    return Math.max(0.3, avgConfidence - ambiguityPenalty);
  }

  /**
   * Create provenance information for the inference.
   */
  private createProvenance(confidence: number): InferenceProvenance {
    return {
      modelVersion: MODEL_VERSION,
      confidence,
      sourceMessageIds: [], // Populated by caller
      sourceEventIds: [], // Populated by caller
      canBeInvalidated: true, // Entity extraction can be corrected
    };
  }
}

// =============================================================================
// SINGLETON INSTANCE & EXPORTS
// =============================================================================

/** Singleton instance of the entity extractor */
export const entityExtractor = new EntityExtractor();

/**
 * Extract entities from text.
 * Convenience function that uses the singleton extractor instance.
 *
 * @param text - The text to extract entities from
 * @returns InferenceResult containing array of EntityMention with provenance
 *
 * @example
 * ```typescript
 * const result = extractEntities("Let's meet with John Smith tomorrow at 3pm");
 * // result.value contains:
 * // - { surfaceForm: "John Smith", entityType: "person", ... }
 * // - { surfaceForm: "tomorrow", entityType: "time", ... }
 * // - { surfaceForm: "3pm", entityType: "time", ... }
 * ```
 */
export function extractEntities(
  text: string,
): InferenceResult<EntityMention[]> {
  return entityExtractor.extractEntities(text);
}
