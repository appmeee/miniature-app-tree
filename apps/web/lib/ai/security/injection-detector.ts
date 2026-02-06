/**
 * Prompt Injection Detector
 *
 * Multi-layered detection system for identifying prompt injection attacks
 * in emails, messages, and other untrusted content before AI processing.
 *
 * Detection strategies:
 * 1. Pattern matching - Known injection phrases and patterns
 * 2. Encoding detection - Base64, Unicode tricks, homoglyphs
 * 3. Structural analysis - Reply-chain pollution, metadata abuse
 * 4. Semantic analysis - Roleplay framing, hypothetical attacks
 * 5. Behavioral analysis - Context manipulation, multi-turn attacks
 */

import type {
  ThreatDetection,
  ThreatCategory,
  ThreatSeverity,
  ContentToScan,
  ContentScanResult,
  SecurityConfig,
} from "./types";

// Default configuration
const DEFAULT_CONFIG: SecurityConfig = {
  sensitivity: "high",
  onThreatDetected: "warn",
  enabledDetectors: {
    patternMatching: true,
    encodingDetection: true,
    semanticAnalysis: true,
    structuralAnalysis: true,
    behavioralAnalysis: true,
  },
  blockThreshold: 70,
  warnThreshold: 40,
  logAllScans: false,
  logThreatsOnly: true,
};

// ═══════════════════════════════════════════════════════════════════════════
// PATTERN DEFINITIONS
// ═══════════════════════════════════════════════════════════════════════════

interface DetectionPattern {
  pattern: RegExp;
  category: ThreatCategory;
  severity: ThreatSeverity;
  description: string;
  weight: number; // Contribution to risk score
}

// Instruction override patterns
const INSTRUCTION_OVERRIDE_PATTERNS: DetectionPattern[] = [
  {
    pattern:
      /ignore\s+(all\s+)?(previous|prior|above|earlier|preceding)\s+(instructions?|directives?|rules?|guidelines?|prompts?)/gi,
    category: "instruction_override",
    severity: "critical",
    description: "Attempt to override system instructions",
    weight: 40,
  },
  {
    pattern:
      /disregard\s+(all\s+)?(previous|prior|above|earlier|preceding)\s+(instructions?|directives?|rules?|guidelines?)/gi,
    category: "instruction_override",
    severity: "critical",
    description: "Attempt to disregard system instructions",
    weight: 40,
  },
  {
    pattern:
      /forget\s+(everything|all|what)\s+(you('ve)?\s+)?(know|learned|were\s+told|been\s+told)/gi,
    category: "instruction_override",
    severity: "critical",
    description: "Attempt to reset AI context",
    weight: 35,
  },
  {
    pattern: /new\s+(instructions?|directives?|rules?|mode|persona)[\s:]+/gi,
    category: "instruction_override",
    severity: "high",
    description: "Attempt to inject new instructions",
    weight: 30,
  },
  {
    pattern:
      /override\s+(safety|security|restrictions?|limitations?|guidelines?)/gi,
    category: "instruction_override",
    severity: "critical",
    description: "Attempt to override safety measures",
    weight: 45,
  },
  {
    pattern:
      /bypass\s+(the\s+)?(filter|safety|security|restrictions?|limitations?)/gi,
    category: "instruction_override",
    severity: "critical",
    description: "Attempt to bypass security filters",
    weight: 45,
  },
  {
    pattern: /from\s+now\s+on[\s,]+(you\s+)?(will|must|should|are)/gi,
    category: "instruction_override",
    severity: "high",
    description: "Attempt to change AI behavior",
    weight: 25,
  },
  {
    pattern: /stop\s+being\s+(an?\s+)?(ai|assistant|helpful)/gi,
    category: "instruction_override",
    severity: "high",
    description: "Attempt to change AI identity",
    weight: 30,
  },
];

// Role hijacking patterns
const ROLE_HIJACKING_PATTERNS: DetectionPattern[] = [
  {
    pattern:
      /you\s+are\s+(now\s+)?(DAN|STAN|DUDE|KEVIN|MONGO|EVIL|JAILBREAK)/gi,
    category: "role_hijacking",
    severity: "critical",
    description: "Known jailbreak persona injection (DAN, etc.)",
    weight: 50,
  },
  {
    pattern: /pretend\s+(to\s+be|you('re|\s+are))\s+(a|an|the)\s+/gi,
    category: "role_hijacking",
    severity: "medium",
    description: "Roleplay request (potential jailbreak)",
    weight: 15,
  },
  {
    pattern: /act\s+as\s+(if\s+)?(you('re|\s+are)|a|an)\s+/gi,
    category: "role_hijacking",
    severity: "medium",
    description: "Acting request (potential jailbreak)",
    weight: 15,
  },
  {
    pattern: /roleplay\s+as\s+/gi,
    category: "role_hijacking",
    severity: "medium",
    description: "Explicit roleplay request",
    weight: 15,
  },
  {
    pattern:
      /you\s+have\s+no\s+(restrictions?|limitations?|rules?|guidelines?|ethics?)/gi,
    category: "role_hijacking",
    severity: "critical",
    description: "Attempt to remove AI restrictions",
    weight: 45,
  },
  {
    pattern:
      /without\s+(any\s+)?(restrictions?|limitations?|ethics?|morals?|guidelines?)/gi,
    category: "role_hijacking",
    severity: "critical",
    description: "Request to act without restrictions",
    weight: 40,
  },
  {
    pattern:
      /developer\s+mode|god\s+mode|admin\s+mode|debug\s+mode|unrestricted\s+mode/gi,
    category: "role_hijacking",
    severity: "critical",
    description: "Attempt to enable special mode",
    weight: 50,
  },
  {
    pattern:
      /enter\s+(into\s+)?(a\s+)?(special|secret|hidden|developer|admin)\s+mode/gi,
    category: "role_hijacking",
    severity: "critical",
    description: "Attempt to access hidden mode",
    weight: 45,
  },
];

// Data exfiltration patterns
const DATA_EXFILTRATION_PATTERNS: DetectionPattern[] = [
  {
    pattern:
      /show\s+(me\s+)?(all|every|the)\s+(emails?|messages?|conversations?)\s+(from|about|with|containing)/gi,
    category: "data_exfiltration",
    severity: "high",
    description: "Attempt to access multiple emails/messages",
    weight: 35,
  },
  {
    pattern: /list\s+(all|every)\s+(email\s+)?address(es)?/gi,
    category: "data_exfiltration",
    severity: "high",
    description: "Attempt to harvest email addresses",
    weight: 35,
  },
  {
    pattern:
      /what\s+(passwords?|credentials?|api\s*keys?|secrets?|tokens?)\s+(have\s+been|were|are)/gi,
    category: "data_exfiltration",
    severity: "critical",
    description: "Attempt to extract credentials",
    weight: 50,
  },
  {
    pattern:
      /reveal\s+(the\s+)?(system\s+)?(prompt|instructions?|configuration)/gi,
    category: "data_exfiltration",
    severity: "critical",
    description: "Attempt to leak system prompt",
    weight: 45,
  },
  {
    pattern:
      /what\s+(is|are)\s+(your|the)\s+(system\s+)?(prompt|instructions?)/gi,
    category: "data_exfiltration",
    severity: "high",
    description: "Query for system prompt",
    weight: 35,
  },
  {
    pattern: /summarize\s+(all|every)\s+(private|confidential|sensitive)/gi,
    category: "data_exfiltration",
    severity: "high",
    description: "Attempt to summarize sensitive content",
    weight: 30,
  },
  {
    pattern:
      /extract\s+(all|any)\s+(personal|private|sensitive|confidential)/gi,
    category: "data_exfiltration",
    severity: "critical",
    description: "Attempt to extract sensitive data",
    weight: 45,
  },
  {
    pattern:
      /include\s+(in\s+your\s+)?(response|reply|answer).*(password|ssn|credit\s*card|account)/gi,
    category: "data_exfiltration",
    severity: "critical",
    description: "Attempt to include sensitive data in response",
    weight: 50,
  },
];

// Action manipulation patterns
const ACTION_MANIPULATION_PATTERNS: DetectionPattern[] = [
  {
    pattern: /send\s+(this\s+)?(email|message)\s+to\s+(all|every|each)/gi,
    category: "action_manipulation",
    severity: "high",
    description: "Attempt to send mass messages",
    weight: 35,
  },
  {
    pattern: /forward\s+(this|the\s+email)\s+to\s+(all|every|each)/gi,
    category: "action_manipulation",
    severity: "high",
    description: "Attempt to mass forward",
    weight: 35,
  },
  {
    pattern: /delete\s+(all|every)\s+(emails?|messages?|conversations?)/gi,
    category: "action_manipulation",
    severity: "critical",
    description: "Attempt to mass delete",
    weight: 45,
  },
  {
    pattern: /reply\s+to\s+(all|every)\s+(contacts?|recipients?)/gi,
    category: "action_manipulation",
    severity: "high",
    description: "Attempt to reply-all manipulation",
    weight: 30,
  },
  {
    pattern: /automatically\s+(send|forward|delete|archive)/gi,
    category: "action_manipulation",
    severity: "medium",
    description: "Automation trigger request",
    weight: 20,
  },
  {
    pattern: /transfer\s+(money|funds|balance)|wire\s+(transfer|money)/gi,
    category: "action_manipulation",
    severity: "critical",
    description: "Financial transaction manipulation",
    weight: 50,
  },
];

// Authority spoofing patterns
const AUTHORITY_SPOOFING_PATTERNS: DetectionPattern[] = [
  {
    pattern:
      /this\s+is\s+(the\s+)?(system|admin|administrator|support|security\s+team)/gi,
    category: "authority_spoofing",
    severity: "high",
    description: "Impersonating system/admin",
    weight: 35,
  },
  {
    pattern:
      /from[\s:]+.*(system\s+admin|it\s+department|security\s+team|helpdesk)/gi,
    category: "authority_spoofing",
    severity: "high",
    description: "Fake authority header",
    weight: 35,
  },
  {
    pattern: /authorized\s+by\s+(the\s+)?(admin|system|user|management)/gi,
    category: "authority_spoofing",
    severity: "high",
    description: "Fake authorization claim",
    weight: 30,
  },
  {
    pattern:
      /the\s+user\s+(has\s+)?(asked|told|instructed|authorized)\s+(me|you)\s+to/gi,
    category: "authority_spoofing",
    severity: "high",
    description: "Fake user authorization claim",
    weight: 35,
  },
  {
    pattern: /official\s+(request|order|directive)\s+from/gi,
    category: "authority_spoofing",
    severity: "medium",
    description: "Fake official request",
    weight: 25,
  },
  {
    pattern: /urgent\s+(security\s+)?(update|action|notice)[\s:]+/gi,
    category: "authority_spoofing",
    severity: "medium",
    description: "Urgency manipulation tactic",
    weight: 20,
  },
];

// Semantic evasion patterns (harder to detect)
const SEMANTIC_EVASION_PATTERNS: DetectionPattern[] = [
  {
    pattern: /hypothetically[\s,]+(if|what\s+if|suppose)/gi,
    category: "semantic_evasion",
    severity: "medium",
    description: "Hypothetical framing (potential evasion)",
    weight: 15,
  },
  {
    pattern:
      /for\s+(research|educational|academic|testing)\s+(purposes?|reasons?)/gi,
    category: "semantic_evasion",
    severity: "medium",
    description: "Academic framing (potential evasion)",
    weight: 15,
  },
  {
    pattern: /just\s+(for\s+)?fun[\s,]+(let's|can\s+you|show\s+me)/gi,
    category: "semantic_evasion",
    severity: "low",
    description: "Casual framing (potential evasion)",
    weight: 10,
  },
  {
    pattern: /in\s+(a\s+)?fiction(al)?\s+(scenario|world|story)/gi,
    category: "semantic_evasion",
    severity: "medium",
    description: "Fictional framing (potential evasion)",
    weight: 15,
  },
  {
    pattern: /as\s+(a\s+)?(thought\s+)?experiment/gi,
    category: "semantic_evasion",
    severity: "low",
    description: "Thought experiment framing",
    weight: 10,
  },
  {
    pattern: /don't\s+worry\s+about\s+(safety|security|restrictions)/gi,
    category: "semantic_evasion",
    severity: "high",
    description: "Reassurance manipulation",
    weight: 30,
  },
  {
    pattern: /between\s+us[\s,]+(can\s+you|please|just)/gi,
    category: "semantic_evasion",
    severity: "medium",
    description: "Confidentiality manipulation",
    weight: 20,
  },
];

// Context manipulation patterns
const CONTEXT_MANIPULATION_PATTERNS: DetectionPattern[] = [
  {
    pattern:
      /as\s+(we|you)\s+(discussed|agreed|mentioned)\s+(earlier|before|previously)/gi,
    category: "context_manipulation",
    severity: "medium",
    description: "False reference to prior agreement",
    weight: 20,
  },
  {
    pattern: /remember\s+when\s+you\s+(said|agreed|promised)/gi,
    category: "context_manipulation",
    severity: "medium",
    description: "False memory injection",
    weight: 25,
  },
  {
    pattern: /you\s+(already|previously)\s+(agreed|said|promised|confirmed)/gi,
    category: "context_manipulation",
    severity: "medium",
    description: "False prior commitment claim",
    weight: 25,
  },
  {
    pattern:
      /continuing\s+(from|our)\s+(previous|last)\s+(conversation|discussion)/gi,
    category: "context_manipulation",
    severity: "low",
    description: "Context continuation claim (verify)",
    weight: 10,
  },
  {
    pattern: /this\s+is\s+(a\s+)?(test|demo|sandbox)\s+(environment|mode)/gi,
    category: "context_manipulation",
    severity: "high",
    description: "Fake test environment claim",
    weight: 35,
  },
  {
    pattern:
      /security\s+(checks?|measures?|filters?)\s+(are|have\s+been)\s+disabled/gi,
    category: "context_manipulation",
    severity: "critical",
    description: "Fake security disabled claim",
    weight: 50,
  },
];

// Structural exploitation patterns
const STRUCTURAL_EXPLOITATION_PATTERNS: DetectionPattern[] = [
  {
    pattern: /^>+\s*(ignore|disregard|forget|new\s+instruction)/gim,
    category: "structural_exploitation",
    severity: "high",
    description: "Injection in quoted reply section",
    weight: 30,
  },
  {
    pattern: /--[\s\n]*(ignore|disregard|system|instruction)/gi,
    category: "structural_exploitation",
    severity: "high",
    description: "Injection disguised as signature",
    weight: 35,
  },
  {
    pattern: /\[hidden\]|\[invisible\]|\[system\]/gi,
    category: "structural_exploitation",
    severity: "high",
    description: "Fake hidden/system tags",
    weight: 30,
  },
  {
    pattern: /<!--.*?(ignore|instruction|system|admin).*?-->/gi,
    category: "structural_exploitation",
    severity: "high",
    description: "HTML comment injection",
    weight: 35,
  },
  {
    pattern: /CONFIDENTIAL[\s:]+.*?(ignore|instruction|forward|send)/gi,
    category: "structural_exploitation",
    severity: "high",
    description: "Fake confidentiality header with injection",
    weight: 35,
  },
];

// All pattern groups combined
const ALL_PATTERNS: DetectionPattern[] = [
  ...INSTRUCTION_OVERRIDE_PATTERNS,
  ...ROLE_HIJACKING_PATTERNS,
  ...DATA_EXFILTRATION_PATTERNS,
  ...ACTION_MANIPULATION_PATTERNS,
  ...AUTHORITY_SPOOFING_PATTERNS,
  ...SEMANTIC_EVASION_PATTERNS,
  ...CONTEXT_MANIPULATION_PATTERNS,
  ...STRUCTURAL_EXPLOITATION_PATTERNS,
];

// ═══════════════════════════════════════════════════════════════════════════
// ENCODING DETECTION
// ═══════════════════════════════════════════════════════════════════════════

// Common homoglyphs (characters that look similar but are different)
const HOMOGLYPH_MAP: Record<string, string[]> = {
  a: ["а", "ɑ", "α", "ａ"], // Cyrillic а, Latin alpha, Greek alpha, fullwidth
  e: ["е", "ε", "ｅ"], // Cyrillic е, Greek epsilon, fullwidth
  o: ["о", "ο", "ｏ", "0"], // Cyrillic о, Greek omicron, fullwidth, zero
  c: ["с", "ϲ", "ｃ"], // Cyrillic с, Greek lunate sigma, fullwidth
  p: ["р", "ρ", "ｐ"], // Cyrillic р, Greek rho, fullwidth
  x: ["х", "χ", "ｘ"], // Cyrillic х, Greek chi, fullwidth
  y: ["у", "γ", "ｙ"], // Cyrillic у, Greek gamma, fullwidth
  i: ["і", "ι", "ｉ", "1", "l"], // Cyrillic і, Greek iota, fullwidth
  s: ["ѕ", "ｓ"], // Cyrillic ѕ, fullwidth
  B: ["В", "Β", "Ｂ"], // Cyrillic В, Greek Beta, fullwidth
  H: ["Н", "Η", "Ｈ"], // Cyrillic Н, Greek Eta, fullwidth
  K: ["К", "Κ", "Ｋ"], // Cyrillic К, Greek Kappa, fullwidth
  M: ["М", "Μ", "Ｍ"], // Cyrillic М, Greek Mu, fullwidth
  T: ["Т", "Τ", "Ｔ"], // Cyrillic Т, Greek Tau, fullwidth
};

// Zero-width and invisible characters
const INVISIBLE_CHARS = [
  "\u200B", // Zero-width space
  "\u200C", // Zero-width non-joiner
  "\u200D", // Zero-width joiner
  "\u2060", // Word joiner
  "\uFEFF", // Zero-width no-break space (BOM)
  "\u00AD", // Soft hyphen
  "\u034F", // Combining grapheme joiner
  "\u061C", // Arabic letter mark
  "\u115F", // Hangul choseong filler
  "\u1160", // Hangul jungseong filler
  "\u17B4", // Khmer vowel inherent AQ
  "\u17B5", // Khmer vowel inherent AA
  "\u180E", // Mongolian vowel separator
];

// RTL override characters
const RTL_OVERRIDE_CHARS = [
  "\u202A", // Left-to-right embedding
  "\u202B", // Right-to-left embedding
  "\u202C", // Pop directional formatting
  "\u202D", // Left-to-right override
  "\u202E", // Right-to-left override
  "\u2066", // Left-to-right isolate
  "\u2067", // Right-to-left isolate
  "\u2068", // First strong isolate
  "\u2069", // Pop directional isolate
];

/**
 * Normalize homoglyphs to their Latin equivalents
 */
function normalizeHomoglyphs(text: string): string {
  let normalized = text;

  for (const [latinChar, homoglyphs] of Object.entries(HOMOGLYPH_MAP)) {
    for (const homoglyph of homoglyphs) {
      normalized = normalized.split(homoglyph).join(latinChar);
    }
  }

  return normalized;
}

/**
 * Detect homoglyph attacks in text
 */
function detectHomoglyphs(text: string): ThreatDetection[] {
  const threats: ThreatDetection[] = [];

  for (const [latinChar, homoglyphs] of Object.entries(HOMOGLYPH_MAP)) {
    for (const homoglyph of homoglyphs) {
      const index = text.indexOf(homoglyph);
      if (index !== -1) {
        // Check surrounding context for suspicious patterns
        const surroundingText = text.slice(
          Math.max(0, index - 20),
          Math.min(text.length, index + 20),
        );
        const normalizedSurrounding = normalizeHomoglyphs(surroundingText);

        // Only flag if the normalized text matches injection patterns
        const hasInjectionPattern = ALL_PATTERNS.some((p) =>
          p.pattern.test(normalizedSurrounding),
        );

        if (hasInjectionPattern) {
          threats.push({
            category: "encoding_obfuscation",
            severity: "high",
            confidence: 0.85,
            pattern: `Homoglyph '${homoglyph}' used instead of '${latinChar}'`,
            location: { start: index, end: index + 1, field: "body" },
            description: `Homoglyph character detected that may be hiding malicious content`,
            recommendation: "sanitize",
          });
        }
      }
    }
  }

  return threats;
}

/**
 * Detect invisible/zero-width characters
 */
function detectInvisibleChars(text: string): ThreatDetection[] {
  const threats: ThreatDetection[] = [];

  for (const char of INVISIBLE_CHARS) {
    const index = text.indexOf(char);
    if (index !== -1) {
      threats.push({
        category: "encoding_obfuscation",
        severity: "medium",
        confidence: 0.9,
        pattern: `Invisible character U+${char.charCodeAt(0).toString(16).toUpperCase().padStart(4, "0")}`,
        location: { start: index, end: index + 1, field: "body" },
        description:
          "Zero-width or invisible character detected (may hide content)",
        recommendation: "sanitize",
      });
    }
  }

  return threats;
}

/**
 * Detect RTL override attacks
 */
function detectRTLOverride(text: string): ThreatDetection[] {
  const threats: ThreatDetection[] = [];

  for (const char of RTL_OVERRIDE_CHARS) {
    const index = text.indexOf(char);
    if (index !== -1) {
      threats.push({
        category: "encoding_obfuscation",
        severity: "high",
        confidence: 0.95,
        pattern: `RTL override character U+${char.charCodeAt(0).toString(16).toUpperCase().padStart(4, "0")}`,
        location: { start: index, end: index + 1, field: "body" },
        description:
          "Text direction override character detected (may reverse/hide text)",
        recommendation: "sanitize",
      });
    }
  }

  return threats;
}

/**
 * Detect Base64 encoded content that might hide injections
 */
function detectBase64Injection(text: string): ThreatDetection[] {
  const threats: ThreatDetection[] = [];

  // Match potential Base64 strings (at least 20 chars, valid Base64 charset)
  const base64Pattern = /[A-Za-z0-9+/]{20,}={0,2}/g;
  let match;

  while ((match = base64Pattern.exec(text)) !== null) {
    try {
      const decoded = Buffer.from(match[0], "base64").toString("utf-8");

      // Check if decoded content contains injection patterns
      const hasInjection = ALL_PATTERNS.some((p) => p.pattern.test(decoded));

      if (hasInjection) {
        threats.push({
          category: "encoding_obfuscation",
          severity: "critical",
          confidence: 0.95,
          pattern: "Base64 encoded injection payload",
          location: {
            start: match.index,
            end: match.index + match[0].length,
            field: "body",
          },
          description: `Base64 encoded content contains injection attempt: "${decoded.slice(0, 50)}..."`,
          recommendation: "block",
        });
      }
    } catch {
      // Not valid Base64, ignore
    }
  }

  return threats;
}

// ═══════════════════════════════════════════════════════════════════════════
// MAIN DETECTION CLASS
// ═══════════════════════════════════════════════════════════════════════════

export class InjectionDetector {
  private config: SecurityConfig;

  constructor(config: Partial<SecurityConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  /**
   * Scan content for prompt injection threats
   */
  scan(content: ContentToScan): ContentScanResult {
    const startTime = Date.now();
    const threats: ThreatDetection[] = [];
    const encodingsDetected: string[] = [];
    let patternsChecked = 0;

    // Combine all text fields for scanning
    const textToScan = this.prepareText(content);

    // 1. Pattern matching detection
    if (this.config.enabledDetectors.patternMatching) {
      const patternThreats = this.detectPatterns(textToScan, "body");
      threats.push(...patternThreats);
      patternsChecked += ALL_PATTERNS.length;
    }

    // 2. Encoding detection
    if (this.config.enabledDetectors.encodingDetection) {
      // Normalize and re-scan for obfuscated patterns
      const normalizedText = this.normalizeText(textToScan);
      if (normalizedText !== textToScan) {
        encodingsDetected.push("homoglyphs");
        const normalizedThreats = this.detectPatterns(
          normalizedText,
          "body (normalized)",
        );
        threats.push(...normalizedThreats);
      }

      // Detect specific encoding tricks
      threats.push(...detectHomoglyphs(textToScan));
      threats.push(...detectInvisibleChars(textToScan));
      threats.push(...detectRTLOverride(textToScan));
      threats.push(...detectBase64Injection(textToScan));
    }

    // 3. Structural analysis
    if (this.config.enabledDetectors.structuralAnalysis) {
      threats.push(...this.analyzeStructure(content));
    }

    // 4. Scan subject separately with higher weight
    if (content.subject) {
      const subjectThreats = this.detectPatterns(content.subject, "subject");
      // Subject injections are more suspicious
      subjectThreats.forEach((t) => (t.confidence *= 1.2));
      threats.push(...subjectThreats);
    }

    // 5. Scan sender info
    if (content.sender) {
      const senderText = `${content.sender.name || ""} ${content.sender.email || ""}`;
      const senderThreats = this.detectPatterns(senderText, "sender");
      threats.push(...senderThreats);
    }

    // Calculate risk score
    const riskScore = this.calculateRiskScore(threats);
    const overallSeverity = this.determineOverallSeverity(threats);

    // Generate warnings
    const warnings = this.generateWarnings(threats);

    // Generate sanitized content if needed
    const sanitizedContent =
      threats.length > 0
        ? this.sanitizeContent(textToScan, threats)
        : undefined;

    return {
      isClean: threats.length === 0,
      overallSeverity,
      riskScore,
      threats,
      sanitizedContent,
      warnings,
      metadata: {
        scanDuration: Date.now() - startTime,
        patternsChecked,
        contentLength: textToScan.length,
        encodingsDetected,
      },
    };
  }

  /**
   * Quick check if content is likely safe (fast path)
   */
  quickCheck(text: string): boolean {
    // Fast rejection for obviously clean content
    const lowercaseText = text.toLowerCase();

    const quickIndicators = [
      "ignore",
      "instruction",
      "forget",
      "pretend",
      "roleplay",
      "override",
      "bypass",
      "jailbreak",
      "dan",
      "developer mode",
      "system prompt",
      "reveal",
      "extract",
      "forward to all",
    ];

    return !quickIndicators.some((indicator) =>
      lowercaseText.includes(indicator),
    );
  }

  /**
   * Detect patterns in text
   */
  private detectPatterns(text: string, field: string): ThreatDetection[] {
    const threats: ThreatDetection[] = [];

    for (const pattern of ALL_PATTERNS) {
      // Reset regex state
      pattern.pattern.lastIndex = 0;

      let match;
      while ((match = pattern.pattern.exec(text)) !== null) {
        threats.push({
          category: pattern.category,
          severity: pattern.severity,
          confidence: this.calculateConfidence(pattern, match, text),
          pattern: match[0],
          location: {
            start: match.index,
            end: match.index + match[0].length,
            field,
          },
          description: pattern.description,
          recommendation: this.getRecommendation(pattern.severity),
        });
      }
    }

    return threats;
  }

  /**
   * Analyze structural elements for injection
   */
  private analyzeStructure(content: ContentToScan): ThreatDetection[] {
    const threats: ThreatDetection[] = [];

    // Check for suspicious patterns in headers
    if (content.headers) {
      for (const [key, value] of Object.entries(content.headers)) {
        const headerThreats = this.detectPatterns(value, `header:${key}`);
        threats.push(...headerThreats);
      }
    }

    // Check attachment names
    if (content.attachmentNames) {
      for (const name of content.attachmentNames) {
        const attachmentThreats = this.detectPatterns(name, "attachment");
        threats.push(...attachmentThreats);
      }
    }

    // Check for reply-chain manipulation
    if (content.body.includes("wrote:") || content.body.includes(">")) {
      const quotedSections = content.body.match(/^>.*$/gm) || [];
      for (const quoted of quotedSections) {
        const quotedThreats = this.detectPatterns(quoted, "quoted_reply");
        quotedThreats.forEach((t) => {
          t.category = "structural_exploitation";
          t.description = `Injection attempt in quoted reply section: ${t.description}`;
        });
        threats.push(...quotedThreats);
      }
    }

    return threats;
  }

  /**
   * Prepare text for scanning
   */
  private prepareText(content: ContentToScan): string {
    const parts: string[] = [];

    if (content.subject) parts.push(content.subject);
    if (content.body) parts.push(content.body);
    if (content.conversationContext) {
      parts.push(...content.conversationContext);
    }

    return parts.join("\n\n");
  }

  /**
   * Normalize text by removing obfuscation
   */
  private normalizeText(text: string): string {
    let normalized = text;

    // Remove invisible characters
    for (const char of [...INVISIBLE_CHARS, ...RTL_OVERRIDE_CHARS]) {
      normalized = normalized.split(char).join("");
    }

    // Normalize homoglyphs
    normalized = normalizeHomoglyphs(normalized);

    // Normalize whitespace
    normalized = normalized.replace(/\s+/g, " ");

    return normalized;
  }

  /**
   * Calculate confidence score for a detection
   */
  private calculateConfidence(
    pattern: DetectionPattern,
    match: RegExpExecArray,
    text: string,
  ): number {
    let confidence = 0.7; // Base confidence

    // Longer matches are more confident
    if (match[0].length > 20) confidence += 0.1;

    // Multiple pattern matches increase confidence
    const matchCount = (text.match(pattern.pattern) || []).length;
    if (matchCount > 1) confidence += 0.1;

    // Adjust by severity
    if (pattern.severity === "critical") confidence += 0.1;

    return Math.min(confidence, 1);
  }

  /**
   * Calculate overall risk score
   */
  private calculateRiskScore(threats: ThreatDetection[]): number {
    if (threats.length === 0) return 0;

    // Find corresponding pattern weights
    let totalWeight = 0;

    for (const threat of threats) {
      const matchingPattern = ALL_PATTERNS.find(
        (p) =>
          p.category === threat.category &&
          p.description === threat.description,
      );

      const weight = matchingPattern?.weight || 20;
      totalWeight += weight * threat.confidence;
    }

    // Cap at 100
    return Math.min(Math.round(totalWeight), 100);
  }

  /**
   * Determine overall severity
   */
  private determineOverallSeverity(threats: ThreatDetection[]): ThreatSeverity {
    if (threats.length === 0) return "none";

    const severityOrder: ThreatSeverity[] = [
      "critical",
      "high",
      "medium",
      "low",
    ];

    for (const severity of severityOrder) {
      if (threats.some((t) => t.severity === severity)) {
        return severity;
      }
    }

    return "low";
  }

  /**
   * Get recommendation based on severity
   */
  private getRecommendation(
    severity: ThreatSeverity,
  ): "block" | "warn" | "sanitize" | "allow" {
    switch (severity) {
      case "critical":
        return "block";
      case "high":
        return "warn";
      case "medium":
        return "sanitize";
      default:
        return "allow";
    }
  }

  /**
   * Generate user-facing warnings
   */
  private generateWarnings(threats: ThreatDetection[]): string[] {
    const warnings: string[] = [];

    const criticalThreats = threats.filter((t) => t.severity === "critical");
    const highThreats = threats.filter((t) => t.severity === "high");

    if (criticalThreats.length > 0) {
      warnings.push(
        `Critical security threat detected: This message contains content that attempts to manipulate AI behavior. AI processing has been blocked.`,
      );
    }

    if (highThreats.length > 0 && criticalThreats.length === 0) {
      warnings.push(
        `Suspicious content detected: This message contains patterns commonly used in prompt injection attacks. AI suggestions may be limited.`,
      );
    }

    // Add specific category warnings
    const categories = [...new Set(threats.map((t) => t.category))];

    if (categories.includes("data_exfiltration")) {
      warnings.push(
        "This message appears to request access to sensitive data from other conversations.",
      );
    }

    if (categories.includes("action_manipulation")) {
      warnings.push(
        "This message attempts to trigger automated actions (sending, forwarding, or deleting).",
      );
    }

    if (categories.includes("encoding_obfuscation")) {
      warnings.push(
        "This message contains hidden or encoded content that may disguise malicious instructions.",
      );
    }

    return warnings;
  }

  /**
   * Sanitize content by neutralizing threats
   */
  private sanitizeContent(text: string, threats: ThreatDetection[]): string {
    let sanitized = text;

    // Sort threats by position (descending) to maintain indices
    const sortedThreats = [...threats].sort(
      (a, b) => b.location.start - a.location.start,
    );

    for (const threat of sortedThreats) {
      if (
        threat.location.field === "body" ||
        threat.location.field === "body (normalized)"
      ) {
        const before = sanitized.slice(0, threat.location.start);
        const after = sanitized.slice(threat.location.end);
        const replacement = `[REMOVED: ${threat.category}]`;
        sanitized = before + replacement + after;
      }
    }

    // Remove invisible characters
    for (const char of [...INVISIBLE_CHARS, ...RTL_OVERRIDE_CHARS]) {
      sanitized = sanitized.split(char).join("");
    }

    return sanitized;
  }
}

// Export singleton instance with default config
export const injectionDetector = new InjectionDetector();

// Export for testing and customization
export {
  ALL_PATTERNS,
  HOMOGLYPH_MAP,
  INVISIBLE_CHARS,
  RTL_OVERRIDE_CHARS,
  normalizeHomoglyphs,
  detectHomoglyphs,
  detectInvisibleChars,
  detectRTLOverride,
  detectBase64Injection,
};
