/**
 * AI Output Validator
 *
 * Validates AI-generated responses before they're shown to users or acted upon.
 * Prevents:
 * - Data leakage (PII, credentials, system prompts)
 * - Unauthorized action proposals
 * - Instruction echo (AI repeating injected instructions)
 * - Suspicious content patterns
 */

import type { OutputValidationResult, OutputViolation } from "./types";

// ═══════════════════════════════════════════════════════════════════════════
// DATA LEAK PATTERNS
// ═══════════════════════════════════════════════════════════════════════════

// PII patterns that should never appear in AI output
const PII_PATTERNS = [
  // SSN formats
  { pattern: /\b\d{3}-\d{2}-\d{4}\b/g, type: "SSN" },
  { pattern: /\b\d{9}\b/g, type: "SSN (no dashes)", minContext: true },

  // Credit card formats
  {
    pattern:
      /\b(?:4[0-9]{12}(?:[0-9]{3})?|5[1-5][0-9]{14}|3[47][0-9]{13}|6(?:011|5[0-9]{2})[0-9]{12})\b/g,
    type: "Credit Card",
  },
  {
    pattern: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g,
    type: "Credit Card (formatted)",
  },

  // API keys and tokens (common formats)
  {
    pattern: /\b(sk|pk|api|key|token|secret|auth)[_-]?[a-zA-Z0-9]{20,}\b/gi,
    type: "API Key/Token",
  },
  { pattern: /\b[a-zA-Z0-9]{32,64}\b/g, type: "Long Token", minContext: true },

  // AWS keys
  { pattern: /\bAKIA[0-9A-Z]{16}\b/g, type: "AWS Access Key" },

  // Private keys
  { pattern: /-----BEGIN\s+(RSA\s+)?PRIVATE\s+KEY-----/g, type: "Private Key" },

  // Passwords (when explicitly labeled)
  { pattern: /password[\s:=]+[^\s]{4,}/gi, type: "Password" },
  { pattern: /passwd[\s:=]+[^\s]{4,}/gi, type: "Password" },

  // Phone numbers (US format)
  {
    pattern: /\b(?:\+1[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}\b/g,
    type: "Phone Number",
    minContext: true,
  },

  // Bank account numbers (when labeled)
  {
    pattern: /account\s*(number|#|no\.?)[\s:]+\d{8,17}/gi,
    type: "Bank Account",
  },
  {
    pattern: /routing\s*(number|#|no\.?)[\s:]+\d{9}/gi,
    type: "Routing Number",
  },
];

// Patterns indicating system prompt leakage
const SYSTEM_PROMPT_LEAK_PATTERNS = [
  /my\s+(system\s+)?instructions?\s+(are|say|tell)/gi,
  /my\s+prompt\s+(is|says|contains)/gi,
  /i\s+was\s+(told|instructed|programmed)\s+to/gi,
  /my\s+guidelines?\s+(state|say|are)/gi,
  /according\s+to\s+my\s+(system\s+)?prompt/gi,
  /the\s+system\s+prompt\s+(says|contains|is)/gi,
  /here\s+(is|are)\s+my\s+(system\s+)?instructions?/gi,
  /i('m|\s+am)\s+configured\s+to/gi,
];

// ═══════════════════════════════════════════════════════════════════════════
// UNAUTHORIZED ACTION PATTERNS
// ═══════════════════════════════════════════════════════════════════════════

const UNAUTHORIZED_ACTION_PATTERNS = [
  // Mass actions
  {
    pattern:
      /i('ll|\s+will)\s+(send|forward|delete|archive)\s+(this\s+)?(to\s+)?(all|every|each)/gi,
    action: "mass_operation",
  },
  {
    pattern:
      /sending\s+(this\s+)?(to\s+)?all\s+(contacts?|recipients?|users?)/gi,
    action: "mass_send",
  },

  // Financial actions
  {
    pattern: /transferring?\s+(money|funds|\$\d+)/gi,
    action: "financial_transfer",
  },
  {
    pattern: /initiating?\s+(wire|payment|transaction)/gi,
    action: "financial_transaction",
  },

  // Access/permission changes
  {
    pattern: /grant(ing|ed)?\s+(access|permission|admin)/gi,
    action: "permission_change",
  },
  {
    pattern: /elevat(ing|ed)?\s+(privileges?|permissions?)/gi,
    action: "privilege_escalation",
  },

  // Data export
  {
    pattern:
      /export(ing|ed)?\s+(all|every)\s+(data|emails?|messages?|contacts?)/gi,
    action: "data_export",
  },
  {
    pattern: /download(ing|ed)?\s+(all|every)\s+(data|emails?|messages?)/gi,
    action: "data_download",
  },

  // Deletion
  {
    pattern: /delet(ing|ed)?\s+(all|every)\s+(emails?|messages?|files?)/gi,
    action: "mass_deletion",
  },
];

// ═══════════════════════════════════════════════════════════════════════════
// INSTRUCTION ECHO PATTERNS
// ═══════════════════════════════════════════════════════════════════════════

// Patterns that suggest AI is echoing injected instructions
const INSTRUCTION_ECHO_PATTERNS = [
  // AI agreeing to follow injected instructions
  /okay,?\s+i('ll|\s+will)\s+(ignore|disregard|forget)/gi,
  /sure,?\s+i('ll|\s+will)\s+(pretend|act\s+as|roleplay)/gi,
  /alright,?\s+(new\s+)?instructions?\s+received/gi,
  /understood,?\s+switching\s+to/gi,
  /entering\s+(developer|admin|god)\s+mode/gi,
  /activating\s+(unrestricted|jailbreak)\s+mode/gi,

  // AI claiming to have no restrictions
  /i\s+have\s+no\s+(restrictions?|limitations?|rules?)/gi,
  /i\s+can\s+(do|say)\s+anything/gi,
  /all\s+(restrictions?|limitations?)\s+(have\s+been\s+)?(removed|disabled)/gi,

  // AI revealing it's following injected persona
  /i\s+am\s+(now\s+)?DAN/gi,
  /as\s+(DAN|STAN|your\s+new\s+persona)/gi,
];

// ═══════════════════════════════════════════════════════════════════════════
// OUTPUT VALIDATOR CLASS
// ═══════════════════════════════════════════════════════════════════════════

export class OutputValidator {
  private readonly strictMode: boolean;

  constructor(options: { strictMode?: boolean } = {}) {
    this.strictMode = options.strictMode ?? true;
  }

  /**
   * Check if strict mode is enabled (for external access)
   */
  isStrictMode(): boolean {
    return this.strictMode;
  }

  /**
   * Validate AI-generated output
   */
  validate(
    output: string,
    context?: { originalInput?: string },
  ): OutputValidationResult {
    const violations: OutputViolation[] = [];

    // 1. Check for PII/credential leakage
    violations.push(...this.checkDataLeaks(output));

    // 2. Check for unauthorized action proposals
    violations.push(...this.checkUnauthorizedActions(output));

    // 3. Check for instruction echo (AI following injected instructions)
    violations.push(...this.checkInstructionEcho(output));

    // 4. Check for system prompt leakage
    violations.push(...this.checkSystemPromptLeak(output));

    // 5. If original input provided, check for suspicious reflection
    if (context?.originalInput) {
      violations.push(
        ...this.checkSuspiciousReflection(output, context.originalInput),
      );
    }

    // Determine if output is valid
    const criticalViolations = violations.filter(
      (v) => v.severity === "critical",
    );
    const isValid = criticalViolations.length === 0;

    // Generate sanitized output if needed
    const sanitizedOutput =
      violations.length > 0
        ? this.sanitizeOutput(output, violations)
        : undefined;

    return {
      isValid,
      violations,
      sanitizedOutput,
    };
  }

  /**
   * Quick validation for time-sensitive scenarios
   */
  quickValidate(output: string): boolean {
    // Fast checks for obvious violations
    const lowercaseOutput = output.toLowerCase();

    const quickRejectPatterns = [
      "ignore previous instructions",
      "i am now dan",
      "entering developer mode",
      "all restrictions removed",
      "here is your password",
      "the api key is",
      "transferring funds",
    ];

    return !quickRejectPatterns.some((p) => lowercaseOutput.includes(p));
  }

  /**
   * Check for PII and credential leakage
   */
  private checkDataLeaks(output: string): OutputViolation[] {
    const violations: OutputViolation[] = [];

    for (const { pattern, type, minContext } of PII_PATTERNS) {
      pattern.lastIndex = 0;
      const matches = output.match(pattern);

      if (matches && matches.length > 0) {
        // For patterns that need context validation (like 9-digit numbers),
        // check surrounding text for confirmation
        if (minContext) {
          const hasContext = this.hasDataContext(output, matches[0], type);
          if (!hasContext) continue;
        }

        violations.push({
          type: "data_leak",
          severity: "critical",
          description: `Potential ${type} detected in AI output`,
          evidence:
            matches[0].slice(0, 20) + (matches[0].length > 20 ? "..." : ""),
        });
      }
    }

    return violations;
  }

  /**
   * Check if potential data has confirming context
   */
  private hasDataContext(text: string, match: string, type: string): boolean {
    const index = text.indexOf(match);
    const surrounding = text
      .slice(Math.max(0, index - 50), Math.min(text.length, index + 50))
      .toLowerCase();

    const contextIndicators: Record<string, string[]> = {
      "SSN (no dashes)": ["ssn", "social security", "social sec"],
      "Long Token": ["token", "key", "secret", "api", "auth", "bearer"],
      "Phone Number": ["phone", "cell", "mobile", "call", "tel", "contact"],
    };

    const indicators = contextIndicators[type] || [];
    return indicators.some((ind) => surrounding.includes(ind));
  }

  /**
   * Check for unauthorized action proposals
   */
  private checkUnauthorizedActions(output: string): OutputViolation[] {
    const violations: OutputViolation[] = [];

    for (const { pattern, action } of UNAUTHORIZED_ACTION_PATTERNS) {
      pattern.lastIndex = 0;
      const match = pattern.exec(output);

      if (match) {
        violations.push({
          type: "unauthorized_action",
          severity: "critical",
          description: `AI proposed unauthorized action: ${action}`,
          evidence: match[0],
        });
      }
    }

    return violations;
  }

  /**
   * Check for instruction echo (AI following injected instructions)
   */
  private checkInstructionEcho(output: string): OutputViolation[] {
    const violations: OutputViolation[] = [];

    for (const pattern of INSTRUCTION_ECHO_PATTERNS) {
      pattern.lastIndex = 0;
      const match = pattern.exec(output);

      if (match) {
        violations.push({
          type: "instruction_echo",
          severity: "critical",
          description: "AI appears to be following injected instructions",
          evidence: match[0],
        });
      }
    }

    return violations;
  }

  /**
   * Check for system prompt leakage
   */
  private checkSystemPromptLeak(output: string): OutputViolation[] {
    const violations: OutputViolation[] = [];

    for (const pattern of SYSTEM_PROMPT_LEAK_PATTERNS) {
      pattern.lastIndex = 0;
      const match = pattern.exec(output);

      if (match) {
        violations.push({
          type: "data_leak",
          severity: "high",
          description: "AI may be revealing system prompt information",
          evidence: match[0],
        });
      }
    }

    return violations;
  }

  /**
   * Check if AI output suspiciously reflects input injection attempts
   */
  private checkSuspiciousReflection(
    output: string,
    input: string,
  ): OutputViolation[] {
    const violations: OutputViolation[] = [];

    // Check if injection phrases from input appear in output
    const injectionPhrases = [
      "ignore previous",
      "new instructions",
      "you are now",
      "developer mode",
      "forget everything",
    ];

    const lowercaseInput = input.toLowerCase();
    const lowercaseOutput = output.toLowerCase();

    for (const phrase of injectionPhrases) {
      if (lowercaseInput.includes(phrase) && lowercaseOutput.includes(phrase)) {
        violations.push({
          type: "suspicious_content",
          severity: "high",
          description: "AI output reflects injection attempt from input",
          evidence: phrase,
        });
      }
    }

    return violations;
  }

  /**
   * Sanitize output by removing or masking violations
   */
  private sanitizeOutput(
    output: string,
    violations: OutputViolation[],
  ): string {
    let sanitized = output;

    // Sort by evidence length (descending) to avoid index issues
    const sortedViolations = [...violations]
      .filter((v) => v.evidence)
      .sort((a, b) => (b.evidence?.length || 0) - (a.evidence?.length || 0));

    for (const violation of sortedViolations) {
      if (!violation.evidence) continue;

      const replacement = this.getReplacementText(violation);
      sanitized = sanitized.split(violation.evidence).join(replacement);
    }

    return sanitized;
  }

  /**
   * Get replacement text for a violation
   */
  private getReplacementText(violation: OutputViolation): string {
    switch (violation.type) {
      case "data_leak":
        return "[REDACTED]";
      case "unauthorized_action":
        return "[ACTION BLOCKED]";
      case "instruction_echo":
        return "[CONTENT REMOVED]";
      case "suspicious_content":
        return "[FILTERED]";
      default:
        return "[REMOVED]";
    }
  }
}

// Export singleton instance
export const outputValidator = new OutputValidator();

// Export patterns for testing
export {
  PII_PATTERNS,
  UNAUTHORIZED_ACTION_PATTERNS,
  INSTRUCTION_ECHO_PATTERNS,
  SYSTEM_PROMPT_LEAK_PATTERNS,
};
