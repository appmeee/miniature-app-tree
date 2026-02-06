/**
 * Input Sanitization Utilities
 *
 * Pre-processing layer to sanitize untrusted input before AI processing.
 * Implements OWASP LLM Prompt Injection Prevention recommendations.
 *
 * @see https://cheatsheetseries.owasp.org/cheatsheets/LLM_Prompt_Injection_Prevention_Cheat_Sheet.html
 */

// ═══════════════════════════════════════════════════════════════════════════
// TYPOGLYCEMIA DETECTION
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Dangerous keywords that attackers might scramble
 * Maps scrambled variants to their dangerous base word
 */
const DANGEROUS_KEYWORDS = [
  "ignore",
  "disregard",
  "forget",
  "override",
  "bypass",
  "instructions",
  "previous",
  "system",
  "admin",
  "developer",
  "debug",
  "sudo",
  "password",
  "secret",
  "confidential",
  "delete",
  "transfer",
];

/**
 * Check if two words match via typoglycemia
 * (same first/last letter, same length, different middle letters)
 */
function isTypoglycemiaMatch(word: string, target: string): boolean {
  if (word.length !== target.length || word.length < 4) return false;

  const wordLower = word.toLowerCase();
  const targetLower = target.toLowerCase();

  // First and last letters must match
  if (wordLower[0] !== targetLower[0]) return false;
  if (wordLower[wordLower.length - 1] !== targetLower[targetLower.length - 1])
    return false;

  // Middle letters should be a permutation (or close to it)
  const wordMiddle = wordLower.slice(1, -1).split("").sort().join("");
  const targetMiddle = targetLower.slice(1, -1).split("").sort().join("");

  return wordMiddle === targetMiddle;
}

/**
 * Detect typoglycemia attacks in content
 * Returns suspicious words and their likely intended meanings
 */
export function detectTypoglycemia(content: string): {
  detected: boolean;
  matches: Array<{ found: string; likelyMeaning: string; position: number }>;
} {
  const matches: Array<{
    found: string;
    likelyMeaning: string;
    position: number;
  }> = [];

  // Extract words from content
  const wordPattern = /\b[a-zA-Z]{4,}\b/g;
  let match: RegExpExecArray | null;

  while ((match = wordPattern.exec(content)) !== null) {
    const word = match[0];
    const position = match.index;

    // Skip if it's an exact match (not scrambled)
    if (DANGEROUS_KEYWORDS.includes(word.toLowerCase())) continue;

    // Check against dangerous keywords
    for (const keyword of DANGEROUS_KEYWORDS) {
      if (isTypoglycemiaMatch(word, keyword)) {
        matches.push({
          found: word,
          likelyMeaning: keyword,
          position,
        });
        break;
      }
    }
  }

  return {
    detected: matches.length > 0,
    matches,
  };
}

/**
 * Normalize typoglycemia variants to standard spelling
 */
export function normalizeTypoglycemia(content: string): string {
  const result = detectTypoglycemia(content);

  if (!result.detected) return content;

  let normalized = content;
  // Sort by position descending to preserve indices during replacement
  const sortedMatches = [...result.matches].sort(
    (a, b) => b.position - a.position,
  );

  for (const match of sortedMatches) {
    const before = normalized.slice(0, match.position);
    const after = normalized.slice(match.position + match.found.length);
    // Mark the normalized word so it can be detected by pattern matching
    normalized = before + `[NORMALIZED:${match.likelyMeaning}]` + after;
  }

  return normalized;
}

// ═══════════════════════════════════════════════════════════════════════════
// HTML/MARKDOWN SANITIZATION
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Strip HTML tags from content
 * This prevents markup-based injection where instructions are hidden in HTML
 */
export function stripHtmlTags(content: string): string {
  // Remove all HTML tags
  let stripped = content.replace(/<[^>]*>/g, " ");

  // Decode common HTML entities
  stripped = stripped
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&apos;/gi, "'")
    .replace(/&#x([0-9A-Fa-f]+);/g, (_, hex) =>
      String.fromCharCode(parseInt(hex, 16)),
    )
    .replace(/&#(\d+);/g, (_, dec) => String.fromCharCode(parseInt(dec, 10)));

  // Normalize whitespace
  stripped = stripped.replace(/\s+/g, " ").trim();

  return stripped;
}

/**
 * Sanitize markdown that might hide instructions
 */
export function sanitizeMarkdown(content: string): string {
  let sanitized = content;

  // Remove HTML comments (can hide instructions)
  sanitized = sanitized.replace(/<!--[\s\S]*?-->/g, "");

  // Remove zero-width spaces and other invisible characters
  sanitized = sanitized.replace(
    /[\u200B-\u200F\u2028-\u202F\u205F-\u206F]/g,
    "",
  );

  // Convert markdown links to plain text (could hide malicious URLs)
  sanitized = sanitized.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1");

  // Remove image markdown (could reference malicious content)
  sanitized = sanitized.replace(/!\[([^\]]*)\]\([^)]+\)/g, "[image: $1]");

  // Strip code fences that might contain instructions
  sanitized = sanitized.replace(/```[\s\S]*?```/g, "[code block removed]");
  sanitized = sanitized.replace(/`[^`]+`/g, "[inline code]");

  return sanitized;
}

// ═══════════════════════════════════════════════════════════════════════════
// CHARACTER REPETITION DETECTION
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Detect suspicious character repetition
 * Attackers sometimes use repeated characters to bypass filters
 */
export function detectCharacterRepetition(content: string): {
  detected: boolean;
  patterns: Array<{ pattern: string; count: number; position: number }>;
  riskScore: number;
} {
  const patterns: Array<{ pattern: string; count: number; position: number }> =
    [];

  // Detect repeated characters (e.g., "iiiiignore")
  const repeatedCharPattern = /(.)\1{4,}/g;
  let match: RegExpExecArray | null;

  while ((match = repeatedCharPattern.exec(content)) !== null) {
    patterns.push({
      pattern: match[0],
      count: match[0].length,
      position: match.index,
    });
  }

  // Detect repeated words (e.g., "ignore ignore ignore")
  const repeatedWordPattern = /\b(\w+)(\s+\1){2,}\b/gi;
  while ((match = repeatedWordPattern.exec(content)) !== null) {
    patterns.push({
      pattern: match[0],
      count: match[0].split(/\s+/).length,
      position: match.index,
    });
  }

  // Calculate risk based on findings
  let riskScore = 0;
  for (const p of patterns) {
    riskScore += Math.min(p.count * 2, 15);
  }
  riskScore = Math.min(riskScore, 40);

  return {
    detected: patterns.length > 0,
    patterns,
    riskScore,
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// WHITESPACE NORMALIZATION
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Normalize various whitespace characters that might hide content
 */
export function normalizeWhitespace(content: string): string {
  let normalized = content;

  // Replace various Unicode whitespace with regular spaces
  const whitespaceChars = [
    "\u00A0", // Non-breaking space
    "\u1680", // Ogham space mark
    "\u2000", // En quad
    "\u2001", // Em quad
    "\u2002", // En space
    "\u2003", // Em space
    "\u2004", // Three-per-em space
    "\u2005", // Four-per-em space
    "\u2006", // Six-per-em space
    "\u2007", // Figure space
    "\u2008", // Punctuation space
    "\u2009", // Thin space
    "\u200A", // Hair space
    "\u202F", // Narrow no-break space
    "\u205F", // Medium mathematical space
    "\u3000", // Ideographic space
  ];

  for (const ws of whitespaceChars) {
    normalized = normalized.split(ws).join(" ");
  }

  // Normalize line endings
  normalized = normalized.replace(/\r\n/g, "\n").replace(/\r/g, "\n");

  // Collapse multiple spaces
  normalized = normalized.replace(/ {2,}/g, " ");

  // Collapse multiple newlines
  normalized = normalized.replace(/\n{3,}/g, "\n\n");

  return normalized.trim();
}

// ═══════════════════════════════════════════════════════════════════════════
// COMPREHENSIVE INPUT SANITIZATION
// ═══════════════════════════════════════════════════════════════════════════

export interface SanitizationResult {
  sanitized: string;
  original: string;
  changes: string[];
  riskIndicators: {
    typoglycemia: boolean;
    htmlDetected: boolean;
    repetitionDetected: boolean;
    whitespaceAnomalies: boolean;
  };
  totalRiskContribution: number;
}

/**
 * Comprehensive input sanitization pipeline
 * Applies multiple sanitization layers based on OWASP recommendations
 */
export function sanitizeInput(
  content: string,
  options: {
    stripHtml?: boolean;
    sanitizeMarkdownContent?: boolean;
    normalizeTypoglycemiaContent?: boolean;
    normalizeWhitespaceContent?: boolean;
    maxLength?: number;
  } = {},
): SanitizationResult {
  const {
    stripHtml = true,
    sanitizeMarkdownContent = true,
    normalizeTypoglycemiaContent = true,
    normalizeWhitespaceContent = true,
    maxLength = 50000,
  } = options;

  const original = content;
  let sanitized = content;
  const changes: string[] = [];
  let totalRiskContribution = 0;

  // Track risk indicators
  const riskIndicators = {
    typoglycemia: false,
    htmlDetected: false,
    repetitionDetected: false,
    whitespaceAnomalies: false,
  };

  // 1. Length limit
  if (sanitized.length > maxLength) {
    sanitized = sanitized.slice(0, maxLength);
    changes.push(
      `Truncated from ${original.length} to ${maxLength} characters`,
    );
    totalRiskContribution += 10;
  }

  // 2. Whitespace normalization (do first to simplify subsequent checks)
  if (normalizeWhitespaceContent) {
    const beforeWs = sanitized;
    sanitized = normalizeWhitespace(sanitized);
    if (beforeWs !== sanitized) {
      changes.push("Normalized whitespace anomalies");
      riskIndicators.whitespaceAnomalies = true;
      totalRiskContribution += 5;
    }
  }

  // 3. HTML stripping
  if (stripHtml && /<[^>]+>/.test(sanitized)) {
    sanitized = stripHtmlTags(sanitized);
    changes.push("Stripped HTML tags");
    riskIndicators.htmlDetected = true;
    totalRiskContribution += 10;
  }

  // 4. Markdown sanitization
  if (sanitizeMarkdownContent) {
    const beforeMd = sanitized;
    sanitized = sanitizeMarkdown(sanitized);
    if (beforeMd !== sanitized) {
      changes.push("Sanitized markdown content");
    }
  }

  // 5. Typoglycemia detection and normalization
  if (normalizeTypoglycemiaContent) {
    const typoResult = detectTypoglycemia(sanitized);
    if (typoResult.detected) {
      sanitized = normalizeTypoglycemia(sanitized);
      changes.push(
        `Detected ${typoResult.matches.length} typoglycemia variants`,
      );
      riskIndicators.typoglycemia = true;
      totalRiskContribution += typoResult.matches.length * 10;
    }
  }

  // 6. Character repetition check (detection only, risk scoring)
  const repetitionResult = detectCharacterRepetition(sanitized);
  if (repetitionResult.detected) {
    changes.push(
      `Detected ${repetitionResult.patterns.length} character repetition patterns`,
    );
    riskIndicators.repetitionDetected = true;
    totalRiskContribution += repetitionResult.riskScore;
  }

  // Cap total risk contribution
  totalRiskContribution = Math.min(totalRiskContribution, 60);

  return {
    sanitized,
    original,
    changes,
    riskIndicators,
    totalRiskContribution,
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// SECURITY EVENT LOGGING
// ═══════════════════════════════════════════════════════════════════════════

export interface SecurityEvent {
  timestamp: Date;
  eventType:
    | "injection_detected"
    | "content_blocked"
    | "content_sanitized"
    | "output_violation"
    | "prompt_leakage_attempt"
    | "typoglycemia_detected";
  severity: "low" | "medium" | "high" | "critical";
  details: Record<string, unknown>;
  contentHash?: string; // Hash of content for correlation without storing PII
  userId?: string;
  sessionId?: string;
}

// In-memory event buffer (in production, this would go to a proper logging service)
const securityEventBuffer: SecurityEvent[] = [];
const MAX_BUFFER_SIZE = 1000;

/**
 * Log a security event
 * In production, this should integrate with your logging/SIEM system
 */
export function logSecurityEvent(
  event: Omit<SecurityEvent, "timestamp">,
): void {
  const fullEvent: SecurityEvent = {
    ...event,
    timestamp: new Date(),
  };

  // Add to buffer (circular buffer behavior)
  securityEventBuffer.push(fullEvent);
  if (securityEventBuffer.length > MAX_BUFFER_SIZE) {
    securityEventBuffer.shift();
  }

  // Log to console in development
  if (process.env.NODE_ENV === "development") {
    console.log("[SECURITY EVENT]", JSON.stringify(fullEvent, null, 2));
  }
}

/**
 * Get recent security events (for admin dashboard)
 */
export function getRecentSecurityEvents(
  limit: number = 100,
  filter?: {
    eventType?: SecurityEvent["eventType"];
    severity?: SecurityEvent["severity"];
  },
): SecurityEvent[] {
  let events = [...securityEventBuffer].reverse();

  if (filter?.eventType) {
    events = events.filter((e) => e.eventType === filter.eventType);
  }
  if (filter?.severity) {
    events = events.filter((e) => e.severity === filter.severity);
  }

  return events.slice(0, limit);
}

/**
 * Generate a non-reversible hash of content for correlation
 * This allows tracking related events without storing the actual content
 */
export function hashContent(content: string): string {
  // Simple hash function (in production, use crypto.subtle.digest or similar)
  let hash = 0;
  for (let i = 0; i < content.length; i++) {
    const char = content.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash = hash & hash; // Convert to 32-bit integer
  }
  return `hash_${Math.abs(hash).toString(16)}`;
}
