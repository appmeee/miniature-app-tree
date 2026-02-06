/**
 * Commitment Pattern Extraction Rules
 *
 * Regex patterns and utilities for extracting commitment-related language from text.
 * Handles promises, agreements, offers, requests, and deadlines.
 */

// =============================================================================
// COMMITMENT TYPES
// =============================================================================

/**
 * Types of commitment language that can be extracted
 */
export type CommitmentType =
  | "promise" // "I will", "I'll", "I'm going to"
  | "agreement" // "sounds good", "let's do it", "I'm in"
  | "offer" // "I can help", "let me", "I'd be happy to"
  | "request" // "could you", "would you", "please"
  | "deadline"; // "by Friday", "by EOD", "ASAP"

/**
 * The role of the commitment owner
 */
export type OwnerRole = "speaker" | "listener" | "shared";

/**
 * A commitment pattern definition
 */
export interface CommitmentPattern {
  /** The regex pattern to match (case-insensitive by default) */
  pattern: RegExp;
  /** The type of commitment language */
  type: CommitmentType;
  /** Who owns/is responsible for this commitment */
  ownerRole: OwnerRole;
  /** Optional strength indicator (0-1) */
  strength?: number;
}

/**
 * A commitment phrase extracted from text
 */
export interface CommitmentPhrase {
  /** The original text that was matched */
  text: string;
  /** Start position in the source text */
  startIndex: number;
  /** End position in the source text */
  endIndex: number;
  /** The type of commitment */
  type: CommitmentType;
  /** Who owns this commitment */
  ownerRole: OwnerRole;
  /** Confidence score (0-1) */
  confidence: number;
  /** Strength of the commitment (0-1) */
  strength: number;
  /** The action or task being committed to (if extractable) */
  action?: string;
  /** The deadline (if extractable) */
  deadline?: string;
}

// =============================================================================
// COMMITMENT PATTERNS
// =============================================================================

/**
 * Collection of all commitment patterns for extraction
 */
export const COMMITMENT_PATTERNS: CommitmentPattern[] = [
  // -------------------------------------------------------------------------
  // PROMISES (speaker commits to do something)
  // -------------------------------------------------------------------------

  // Strong promises: "I will", "I'll"
  {
    pattern:
      /\b(?:I\s+will|I'll)\s+(?:definitely\s+|certainly\s+)?([a-z]+(?:\s+[a-z]+){0,6})/i,
    type: "promise",
    ownerRole: "speaker",
    strength: 0.9,
  },

  // Intent expressions: "I'm going to", "I am going to"
  {
    pattern:
      /\b(?:I'm\s+going\s+to|I\s+am\s+going\s+to)\s+([a-z]+(?:\s+[a-z]+){0,6})/i,
    type: "promise",
    ownerRole: "speaker",
    strength: 0.85,
  },

  // Planning: "I plan to", "I'm planning to"
  {
    pattern:
      /\b(?:I\s+plan\s+to|I'm\s+planning\s+to|I\s+am\s+planning\s+to)\s+([a-z]+(?:\s+[a-z]+){0,6})/i,
    type: "promise",
    ownerRole: "speaker",
    strength: 0.75,
  },

  // Commitment statements: "I commit to", "I promise to"
  {
    pattern:
      /\b(?:I\s+commit\s+to|I\s+promise\s+to|I\s+guarantee)\s+([a-z]+(?:\s+[a-z]+){0,6})/i,
    type: "promise",
    ownerRole: "speaker",
    strength: 0.95,
  },

  // Ability as commitment: "I can", "I'm able to"
  {
    pattern:
      /\b(?:I\s+can|I'm\s+able\s+to|I\s+am\s+able\s+to)\s+([a-z]+(?:\s+[a-z]+){0,6})/i,
    type: "promise",
    ownerRole: "speaker",
    strength: 0.6,
  },

  // Intention: "I intend to", "I mean to"
  {
    pattern:
      /\b(?:I\s+intend\s+to|I\s+mean\s+to)\s+([a-z]+(?:\s+[a-z]+){0,6})/i,
    type: "promise",
    ownerRole: "speaker",
    strength: 0.7,
  },

  // Future tense with "going": "gonna" (informal)
  {
    pattern: /\b(?:I'm\s+gonna|I\s+am\s+gonna)\s+([a-z]+(?:\s+[a-z]+){0,6})/i,
    type: "promise",
    ownerRole: "speaker",
    strength: 0.75,
  },

  // "Make sure to": I'll make sure to
  {
    pattern:
      /\b(?:I'll\s+make\s+sure\s+to|I\s+will\s+make\s+sure\s+to)\s+([a-z]+(?:\s+[a-z]+){0,6})/i,
    type: "promise",
    ownerRole: "speaker",
    strength: 0.9,
  },

  // -------------------------------------------------------------------------
  // AGREEMENTS (speaker agrees to something proposed)
  // -------------------------------------------------------------------------

  // Affirmative agreements
  {
    pattern:
      /\b(?:sounds?\s+good|sounds?\s+great|sounds?\s+perfect|sounds?\s+like\s+a\s+plan)\b/i,
    type: "agreement",
    ownerRole: "speaker",
    strength: 0.85,
  },

  // Action agreements: "let's do it", "let's go"
  {
    pattern:
      /\b(?:let's\s+do\s+(?:it|that|this)|let's\s+go(?:\s+with\s+that)?|let's\s+proceed)\b/i,
    type: "agreement",
    ownerRole: "shared",
    strength: 0.9,
  },

  // Participation: "I'm in", "count me in"
  {
    pattern:
      /\b(?:I'm\s+in|I\s+am\s+in|count\s+me\s+in|you\s+can\s+count\s+(?:on\s+)?me)\b/i,
    type: "agreement",
    ownerRole: "speaker",
    strength: 0.9,
  },

  // Confirmation: "works for me", "that works"
  {
    pattern:
      /\b(?:(?:that\s+)?works(?:\s+for\s+me)?|(?:that\s+)?works\s+perfectly)\b/i,
    type: "agreement",
    ownerRole: "speaker",
    strength: 0.85,
  },

  // Acceptance: "I agree", "agreed", "deal"
  {
    pattern:
      /\b(?:I\s+agree|agreed|deal|you(?:'ve)?\s+got\s+(?:it|a\s+deal))\b/i,
    type: "agreement",
    ownerRole: "speaker",
    strength: 0.9,
  },

  // Approval: "I'm on board", "on board with that"
  {
    pattern:
      /\b(?:I'm\s+on\s+board|on\s+board(?:\s+with\s+that)?|I'm\s+good\s+with\s+that)\b/i,
    type: "agreement",
    ownerRole: "speaker",
    strength: 0.85,
  },

  // Informal agreement: "sure", "absolutely", "definitely"
  {
    pattern:
      /\b(?:sure(?:\s+thing)?|absolutely|definitely|of\s+course|no\s+problem|np)\b/i,
    type: "agreement",
    ownerRole: "speaker",
    strength: 0.75,
  },

  // "Done" or "consider it done"
  {
    pattern: /\b(?:done|consider\s+it\s+done|you\s+got\s+it|will\s+do)\b/i,
    type: "agreement",
    ownerRole: "speaker",
    strength: 0.9,
  },

  // -------------------------------------------------------------------------
  // OFFERS (speaker offers to do something)
  // -------------------------------------------------------------------------

  // Direct offers: "I can help", "I'd be happy to"
  {
    pattern:
      /\b(?:I\s+can\s+help|I\s+could\s+help|I'd\s+be\s+happy\s+to|I\s+would\s+be\s+happy\s+to)\s*([a-z]+(?:\s+[a-z]+){0,6})?/i,
    type: "offer",
    ownerRole: "speaker",
    strength: 0.8,
  },

  // "Let me": "let me know", "let me help", "let me take care of"
  {
    pattern: /\b(?:let\s+me)\s+([a-z]+(?:\s+[a-z]+){0,6})/i,
    type: "offer",
    ownerRole: "speaker",
    strength: 0.75,
  },

  // Volunteering: "I volunteer to", "I'd like to"
  {
    pattern:
      /\b(?:I\s+volunteer\s+to|I'd\s+like\s+to|I\s+would\s+like\s+to)\s+([a-z]+(?:\s+[a-z]+){0,6})/i,
    type: "offer",
    ownerRole: "speaker",
    strength: 0.7,
  },

  // Availability: "I'm available to", "I'm free to"
  {
    pattern:
      /\b(?:I'm\s+available\s+to|I\s+am\s+available\s+to|I'm\s+free\s+to|I\s+am\s+free\s+to)\s*([a-z]+(?:\s+[a-z]+){0,6})?/i,
    type: "offer",
    ownerRole: "speaker",
    strength: 0.7,
  },

  // Willing: "I'm willing to", "happy to help"
  {
    pattern:
      /\b(?:I'm\s+willing\s+to|I\s+am\s+willing\s+to|happy\s+to\s+help)\b/i,
    type: "offer",
    ownerRole: "speaker",
    strength: 0.75,
  },

  // Taking ownership: "I'll take care of", "I'll handle"
  {
    pattern:
      /\b(?:I'll\s+take\s+care\s+of|I\s+will\s+take\s+care\s+of|I'll\s+handle|I\s+will\s+handle)\s*([a-z]+(?:\s+[a-z]+){0,6})?/i,
    type: "offer",
    ownerRole: "speaker",
    strength: 0.85,
  },

  // "I've got this", "I got this"
  {
    pattern:
      /\b(?:I've\s+got\s+(?:this|it)|I\s+got\s+(?:this|it)|leave\s+it\s+to\s+me)\b/i,
    type: "offer",
    ownerRole: "speaker",
    strength: 0.9,
  },

  // -------------------------------------------------------------------------
  // REQUESTS (speaker asks listener to do something)
  // -------------------------------------------------------------------------

  // Polite requests: "could you", "would you"
  {
    pattern:
      /\b(?:could\s+you(?:\s+please)?|would\s+you(?:\s+please)?|can\s+you(?:\s+please)?)\s+([a-z]+(?:\s+[a-z]+){0,8})/i,
    type: "request",
    ownerRole: "listener",
    strength: 0.7,
  },

  // "Please" requests
  {
    pattern: /\b(?:please)\s+([a-z]+(?:\s+[a-z]+){0,8})/i,
    type: "request",
    ownerRole: "listener",
    strength: 0.75,
  },

  // Mind-based requests: "would you mind", "do you mind"
  {
    pattern:
      /\b(?:would\s+you\s+mind|do\s+you\s+mind)\s+(?:if\s+you\s+)?([a-z]+(?:\s+[a-z]+){0,6})/i,
    type: "request",
    ownerRole: "listener",
    strength: 0.65,
  },

  // Ability questions as requests: "are you able to", "is it possible for you to"
  {
    pattern:
      /\b(?:are\s+you\s+able\s+to|is\s+it\s+possible\s+(?:for\s+you\s+)?to)\s+([a-z]+(?:\s+[a-z]+){0,6})/i,
    type: "request",
    ownerRole: "listener",
    strength: 0.6,
  },

  // Need-based: "I need you to", "I'd need you to"
  {
    pattern:
      /\b(?:I\s+need\s+you\s+to|I'd\s+need\s+you\s+to|I\s+would\s+need\s+you\s+to)\s+([a-z]+(?:\s+[a-z]+){0,6})/i,
    type: "request",
    ownerRole: "listener",
    strength: 0.85,
  },

  // Direct imperatives (at start of sentence)
  {
    pattern:
      /(?:^|\.\s+)(?:please\s+)?(send|share|update|review|check|confirm|let\s+me\s+know|get\s+back\s+to\s+me)\b/i,
    type: "request",
    ownerRole: "listener",
    strength: 0.7,
  },

  // Appreciation-prefixed requests: "I'd appreciate if you could"
  {
    pattern:
      /\b(?:I'd\s+appreciate\s+(?:it\s+)?if\s+you\s+(?:could|would)|I\s+would\s+appreciate\s+(?:it\s+)?if\s+you\s+(?:could|would))\s+([a-z]+(?:\s+[a-z]+){0,6})/i,
    type: "request",
    ownerRole: "listener",
    strength: 0.7,
  },

  // Wondering requests: "I was wondering if you could"
  {
    pattern:
      /\b(?:I\s+was\s+wondering\s+if\s+you\s+could|I'm\s+wondering\s+if\s+you\s+could)\s+([a-z]+(?:\s+[a-z]+){0,6})/i,
    type: "request",
    ownerRole: "listener",
    strength: 0.6,
  },

  // -------------------------------------------------------------------------
  // DEADLINES (time-bound commitments)
  // -------------------------------------------------------------------------

  // "By" deadlines: "by Friday", "by end of day", "by tomorrow"
  {
    pattern:
      /\bby\s+(friday|monday|tuesday|wednesday|thursday|saturday|sunday|tomorrow|tonight|end\s+of\s+(?:day|week|month)|eod|eow|eom|close\s+of\s+business|cob|next\s+week)\b/i,
    type: "deadline",
    ownerRole: "shared",
    strength: 0.9,
  },

  // "By" with dates
  {
    pattern:
      /\bby\s+(january|february|march|april|may|june|july|august|september|october|november|december)\s+\d{1,2}(?:st|nd|rd|th)?\b/i,
    type: "deadline",
    ownerRole: "shared",
    strength: 0.95,
  },

  // "Before" deadlines
  {
    pattern:
      /\bbefore\s+(friday|monday|tuesday|wednesday|thursday|saturday|sunday|tomorrow|the\s+(?:end\s+of\s+)?(?:day|week|month)|next\s+week)\b/i,
    type: "deadline",
    ownerRole: "shared",
    strength: 0.9,
  },

  // "No later than"
  {
    pattern: /\bno\s+later\s+than\s+([a-z]+(?:\s+[a-z0-9]+){0,4})\b/i,
    type: "deadline",
    ownerRole: "shared",
    strength: 0.95,
  },

  // "Due" deadlines: "due Friday", "due by"
  {
    pattern:
      /\bdue\s+(?:by\s+)?(friday|monday|tuesday|wednesday|thursday|saturday|sunday|tomorrow|next\s+week|end\s+of\s+(?:day|week|month))\b/i,
    type: "deadline",
    ownerRole: "shared",
    strength: 0.9,
  },

  // Urgency: "ASAP", "as soon as possible", "urgent"
  {
    pattern:
      /\b(?:asap|a\.s\.a\.p\.|as\s+soon\s+as\s+possible|urgently?|immediately|right\s+away)\b/i,
    type: "deadline",
    ownerRole: "shared",
    strength: 0.85,
  },

  // "Within" timeframes: "within 24 hours", "within a week"
  {
    pattern:
      /\bwithin\s+(\d+\s+(?:hour|hours|day|days|week|weeks)|a\s+(?:day|week|few\s+days))\b/i,
    type: "deadline",
    ownerRole: "shared",
    strength: 0.85,
  },

  // "Need it by": "I need this by Friday"
  {
    pattern:
      /\b(?:need\s+(?:it|this|that)\s+by|need\s+by)\s+([a-z]+(?:\s+[a-z0-9]+){0,3})\b/i,
    type: "deadline",
    ownerRole: "shared",
    strength: 0.9,
  },

  // Specific time deadlines: "by 5pm", "by noon"
  {
    pattern:
      /\bby\s+(\d{1,2}(?::\d{2})?\s*(?:am|pm)|noon|midnight|end\s+of\s+(?:business|the\s+day))\b/i,
    type: "deadline",
    ownerRole: "shared",
    strength: 0.9,
  },
];

// =============================================================================
// EXTRACTION FUNCTIONS
// =============================================================================

/**
 * Extract all commitment phrases from a text string.
 *
 * @param text The text to extract commitment phrases from
 * @returns Array of extracted commitment phrases
 *
 * @example
 * ```typescript
 * const phrases = extractCommitmentPhrases("I'll send it by Friday");
 * // Returns:
 * // [
 * //   { text: "I'll send it", type: "promise", ownerRole: "speaker", ... },
 * //   { text: "by Friday", type: "deadline", ownerRole: "shared", ... }
 * // ]
 * ```
 */
export function extractCommitmentPhrases(text: string): CommitmentPhrase[] {
  const phrases: CommitmentPhrase[] = [];
  const usedRanges: Array<{ start: number; end: number }> = [];

  // Helper to check if a range overlaps with already extracted phrases
  const overlapsWithExisting = (start: number, end: number): boolean => {
    return usedRanges.some(
      (range) => !(end <= range.start || start >= range.end),
    );
  };

  // Sort patterns by specificity (longer/more specific patterns first)
  const sortedPatterns = [...COMMITMENT_PATTERNS].sort((a, b) => {
    // Stronger commitments should be checked first
    const strengthDiff = (b.strength ?? 0.5) - (a.strength ?? 0.5);
    if (Math.abs(strengthDiff) > 0.1) return strengthDiff;
    // Then by pattern length (longer = more specific)
    return b.pattern.source.length - a.pattern.source.length;
  });

  for (const pattern of sortedPatterns) {
    // Create a new regex with global flag for iterating
    const globalPattern = new RegExp(pattern.pattern.source, "gi");
    let match;

    while ((match = globalPattern.exec(text)) !== null) {
      const startIndex = match.index;
      const endIndex = startIndex + match[0].length;

      // Skip if this range overlaps with an existing extraction
      if (overlapsWithExisting(startIndex, endIndex)) {
        continue;
      }

      // Extract the action if captured
      const action = match[1]?.trim();

      phrases.push({
        text: match[0],
        startIndex,
        endIndex,
        type: pattern.type,
        ownerRole: pattern.ownerRole,
        confidence: computeCommitmentConfidence(pattern, match[0]),
        strength: pattern.strength ?? 0.5,
        action: action || undefined,
        deadline:
          pattern.type === "deadline"
            ? match[1] || match[0].replace(/^by\s+/i, "")
            : undefined,
      });

      usedRanges.push({ start: startIndex, end: endIndex });
    }
  }

  // Sort by position in text
  phrases.sort((a, b) => a.startIndex - b.startIndex);

  return phrases;
}

/**
 * Compute confidence score for a commitment phrase
 */
function computeCommitmentConfidence(
  pattern: CommitmentPattern,
  matchedText: string,
): number {
  // Base confidence from pattern strength
  let confidence = pattern.strength ?? 0.5;

  // Increase confidence for longer, more explicit commitments
  const wordCount = matchedText.split(/\s+/).length;
  if (wordCount >= 4) {
    confidence = Math.min(1, confidence + 0.1);
  }

  // Increase confidence for explicit commitment words
  const strongWords = [
    "promise",
    "commit",
    "guarantee",
    "definitely",
    "certainly",
    "absolutely",
  ];
  if (strongWords.some((word) => matchedText.toLowerCase().includes(word))) {
    confidence = Math.min(1, confidence + 0.1);
  }

  // Decrease confidence for hedging language
  const hedgeWords = [
    "maybe",
    "might",
    "possibly",
    "perhaps",
    "try to",
    "attempt",
  ];
  if (hedgeWords.some((word) => matchedText.toLowerCase().includes(word))) {
    confidence *= 0.7;
  }

  return confidence;
}

/**
 * Check if text contains any commitment language.
 *
 * @param text The text to check
 * @returns True if the text contains commitment language
 */
export function hasCommitmentLanguage(text: string): boolean {
  return COMMITMENT_PATTERNS.some((pattern) => pattern.pattern.test(text));
}

/**
 * Get all commitments of a specific type from text.
 *
 * @param text The text to extract from
 * @param type The type of commitment to extract
 * @returns Array of commitment phrases of the specified type
 */
export function getCommitmentsByType(
  text: string,
  type: CommitmentType,
): CommitmentPhrase[] {
  return extractCommitmentPhrases(text).filter(
    (phrase) => phrase.type === type,
  );
}

/**
 * Get all commitments owned by a specific role.
 *
 * @param text The text to extract from
 * @param role The owner role to filter by
 * @returns Array of commitment phrases owned by the specified role
 */
export function getCommitmentsByOwner(
  text: string,
  role: OwnerRole,
): CommitmentPhrase[] {
  return extractCommitmentPhrases(text).filter(
    (phrase) => phrase.ownerRole === role,
  );
}

/**
 * Analyze the commitment balance in a message.
 * Returns a summary of who is committing to what.
 *
 * @param text The text to analyze
 * @returns Summary of commitments by role
 */
export function analyzeCommitmentBalance(text: string): {
  speakerCommitments: CommitmentPhrase[];
  listenerCommitments: CommitmentPhrase[];
  sharedCommitments: CommitmentPhrase[];
  hasDeadline: boolean;
  strongestCommitment: CommitmentPhrase | null;
} {
  const phrases = extractCommitmentPhrases(text);

  const speakerCommitments = phrases.filter((p) => p.ownerRole === "speaker");
  const listenerCommitments = phrases.filter((p) => p.ownerRole === "listener");
  const sharedCommitments = phrases.filter((p) => p.ownerRole === "shared");
  const hasDeadline = phrases.some((p) => p.type === "deadline");

  // Find strongest commitment (excluding deadlines)
  const nonDeadlines = phrases.filter((p) => p.type !== "deadline");
  const strongestCommitment = nonDeadlines.reduce<CommitmentPhrase | null>(
    (strongest, current) => {
      if (!strongest) return current;
      return current.strength > strongest.strength ? current : strongest;
    },
    null,
  );

  return {
    speakerCommitments,
    listenerCommitments,
    sharedCommitments,
    hasDeadline,
    strongestCommitment,
  };
}
