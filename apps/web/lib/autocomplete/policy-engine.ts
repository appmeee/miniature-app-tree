/**
 * Policy Engine for Autocomplete System
 *
 * Applies channel and user policies to constrain generation.
 * This module defines default policies per platform and provides
 * utilities to merge, validate, and check compliance.
 */

import type {
  ChannelPolicy,
  UserPolicy,
  DayOfWeek,
} from "../world-model/types";

// =============================================================================
// POLICY CONSTRAINTS (Output for GenerationSpec Builder)
// =============================================================================

/**
 * The computed constraints used by the GenerationSpec builder.
 * This is the output of merging channel and user policies.
 */
export interface PolicyConstraints {
  /** Maximum length for a single completion in characters */
  maxCompletionLength: number;

  /** Maximum total message length in characters */
  maxTotalLength: number;

  /** Phrases that must never appear in completions */
  forbiddenPhrases: string[];

  /** Elements that must be present in the message */
  requiredElements: string[];

  /** Formatting options allowed (bullets, headers, links, code) */
  formattingAllowed: string[];

  /** Expected tone for the message */
  tone: "formal" | "casual" | "match_recipient";

  /** Sign-off to append, null if not required */
  signOff: string | null;

  /** Whether a subject line is required, optional, or forbidden */
  subjectLinePolicy: "required" | "optional" | "forbidden";
}

// =============================================================================
// MERGED POLICY
// =============================================================================

/**
 * The result of merging a channel policy with a user policy.
 * Contains all constraints from both sources.
 */
export interface MergedPolicy {
  /** The channel this policy applies to */
  channel: string;

  /** Channel-specific rules */
  channelRules: ChannelPolicy["rules"];

  /** User preference rules */
  userRules: UserPolicy["rules"];

  /** Combined hard constraints */
  hardConstraints: UserPolicy["hardConstraints"];

  /** Combined soft constraints */
  softConstraints: UserPolicy["softConstraints"];

  /** All forbidden phrases (from channel + user) */
  forbiddenPhrases: string[];
}

// =============================================================================
// POLICY VIOLATION
// =============================================================================

/**
 * Represents a policy violation detected in text.
 */
export interface PolicyViolation {
  /** Type of violation */
  type:
    | "forbidden_phrase"
    | "length_exceeded"
    | "missing_required"
    | "invalid_formatting"
    | "tone_mismatch"
    | "hard_constraint";

  /** Human-readable description */
  message: string;

  /** Severity level */
  severity: "error" | "warning";

  /** Position in text where violation occurs, if applicable */
  position?: { start: number; end: number };

  /** The specific rule that was violated */
  rule: string;
}

// =============================================================================
// DEFAULT CHANNEL POLICIES
// =============================================================================

/**
 * Default policies for each communication channel.
 * These define platform-specific constraints and conventions.
 */
export const DEFAULT_CHANNEL_POLICIES: Record<string, ChannelPolicy> = {
  email: {
    channel: "email",
    rules: {
      maxCompletionLength: 500,
      maxTotalLength: 10000,
      formattingAllowed: ["bullets", "headers", "links"],
      subjectLinePolicy: "required",
      subjectLineMaxLength: 100,
      signatureRequired: true,
      formalityExpectation: "formal",
    },
    forbiddenPhrases: [],
  },

  slack: {
    channel: "slack",
    rules: {
      maxCompletionLength: 300,
      maxTotalLength: 4000,
      formattingAllowed: ["bullets", "links", "code"],
      subjectLinePolicy: "forbidden",
      subjectLineMaxLength: null,
      signatureRequired: false,
      formalityExpectation: "casual",
    },
    forbiddenPhrases: [],
  },

  discord: {
    channel: "discord",
    rules: {
      maxCompletionLength: 300,
      maxTotalLength: 2000,
      formattingAllowed: ["bullets", "links", "code"],
      subjectLinePolicy: "forbidden",
      subjectLineMaxLength: null,
      signatureRequired: false,
      formalityExpectation: "casual",
    },
    forbiddenPhrases: [],
  },

  imessage: {
    channel: "imessage",
    rules: {
      maxCompletionLength: 200,
      maxTotalLength: 1000,
      formattingAllowed: [],
      subjectLinePolicy: "forbidden",
      subjectLineMaxLength: null,
      signatureRequired: false,
      formalityExpectation: "match_recipient",
    },
    forbiddenPhrases: [],
  },

  matrix: {
    channel: "matrix",
    rules: {
      maxCompletionLength: 300,
      maxTotalLength: 4000,
      formattingAllowed: ["bullets", "headers", "links", "code"],
      subjectLinePolicy: "forbidden",
      subjectLineMaxLength: null,
      signatureRequired: false,
      formalityExpectation: "match_recipient",
    },
    forbiddenPhrases: [],
  },

  whatsapp: {
    channel: "whatsapp",
    rules: {
      maxCompletionLength: 200,
      maxTotalLength: 4096,
      formattingAllowed: ["bullets"],
      subjectLinePolicy: "forbidden",
      subjectLineMaxLength: null,
      signatureRequired: false,
      formalityExpectation: "casual",
    },
    forbiddenPhrases: [],
  },
};

// =============================================================================
// DEFAULT USER POLICY
// =============================================================================

/**
 * Default user policy with sensible defaults.
 * Users can customize these preferences.
 */
export const DEFAULT_USER_POLICY: UserPolicy = {
  rules: {
    defaultSignOff: "Best",
    preferredMeetingWindows: [],
    maxAssertivenessLevel: "direct",
    maxSentencesPerCompletion: 3,
  },
  hardConstraints: {
    noMeetingsOn: [],
    noMessagesAfter: null,
    neverMention: [],
    requireApprovalFor: [],
  },
  softConstraints: {
    avoidBeingPushy: true,
    keepCompletionsShort: true,
    matchRecipientTone: true,
  },
};

// =============================================================================
// POLICY ENGINE CLASS
// =============================================================================

/**
 * Engine for applying and validating channel and user policies.
 * Provides methods to merge policies, check compliance, and extract constraints.
 */
export class PolicyEngine {
  private channelPolicies: Map<string, ChannelPolicy>;
  private userPolicyDefault: UserPolicy;

  constructor(
    channelPolicies: Record<string, ChannelPolicy> = DEFAULT_CHANNEL_POLICIES,
    userPolicyDefault: UserPolicy = DEFAULT_USER_POLICY,
  ) {
    this.channelPolicies = new Map(Object.entries(channelPolicies));
    this.userPolicyDefault = userPolicyDefault;
  }

  /**
   * Get the default user policy.
   */
  getDefaultUserPolicy(): UserPolicy {
    return this.userPolicyDefault;
  }

  /**
   * Apply policies to generate constraints for the GenerationSpec builder.
   */
  applyPolicies(
    channelPolicy: ChannelPolicy,
    userPolicy: UserPolicy,
  ): PolicyConstraints {
    const merged = this.mergeWithUserPolicy(channelPolicy, userPolicy);

    // Determine required elements
    const requiredElements: string[] = [];
    if (channelPolicy.rules.signatureRequired) {
      requiredElements.push("signature");
    }
    if (channelPolicy.rules.subjectLinePolicy === "required") {
      requiredElements.push("subject_line");
    }

    // Determine sign-off
    let signOff: string | null = null;
    if (channelPolicy.rules.signatureRequired) {
      signOff = userPolicy.rules.defaultSignOff;
    }

    // Compute max completion length, considering user preference
    let maxCompletionLength = channelPolicy.rules.maxCompletionLength;
    if (userPolicy.softConstraints.keepCompletionsShort) {
      // Reduce by 30% if user prefers short completions
      maxCompletionLength = Math.floor(maxCompletionLength * 0.7);
    }

    // Apply sentence limit (rough estimate: 80 chars per sentence)
    const sentenceLimit = userPolicy.rules.maxSentencesPerCompletion * 80;
    maxCompletionLength = Math.min(maxCompletionLength, sentenceLimit);

    return {
      maxCompletionLength,
      maxTotalLength: channelPolicy.rules.maxTotalLength,
      forbiddenPhrases: merged.forbiddenPhrases,
      requiredElements,
      formattingAllowed: [...channelPolicy.rules.formattingAllowed],
      tone: this.determineTone(channelPolicy, userPolicy),
      signOff,
      subjectLinePolicy: channelPolicy.rules.subjectLinePolicy,
    };
  }

  /**
   * Get the channel policy for a specific channel.
   * Returns default email policy if channel not found.
   */
  getChannelPolicy(channel: string): ChannelPolicy {
    const policy = this.channelPolicies.get(channel.toLowerCase());
    if (policy) {
      return policy;
    }

    // Fall back to a generic default
    return {
      channel,
      rules: {
        maxCompletionLength: 300,
        maxTotalLength: 4000,
        formattingAllowed: ["bullets", "links"],
        subjectLinePolicy: "optional",
        subjectLineMaxLength: null,
        signatureRequired: false,
        formalityExpectation: "match_recipient",
      },
      forbiddenPhrases: [],
    };
  }

  /**
   * Merge a channel policy with a user policy.
   */
  mergeWithUserPolicy(
    channelPolicy: ChannelPolicy,
    userPolicy: UserPolicy,
  ): MergedPolicy {
    // Combine forbidden phrases from channel and user never-mention list
    const forbiddenPhrases = [
      ...channelPolicy.forbiddenPhrases,
      ...userPolicy.hardConstraints.neverMention,
    ];

    return {
      channel: channelPolicy.channel,
      channelRules: channelPolicy.rules,
      userRules: userPolicy.rules,
      hardConstraints: userPolicy.hardConstraints,
      softConstraints: userPolicy.softConstraints,
      forbiddenPhrases,
    };
  }

  /**
   * Check for policy violations in text.
   */
  checkViolations(text: string, policy: MergedPolicy): PolicyViolation[] {
    const violations: PolicyViolation[] = [];

    // Check forbidden phrases
    for (const phrase of policy.forbiddenPhrases) {
      const lowerText = text.toLowerCase();
      const lowerPhrase = phrase.toLowerCase();
      let index = lowerText.indexOf(lowerPhrase);

      while (index !== -1) {
        violations.push({
          type: "forbidden_phrase",
          message: `Contains forbidden phrase: "${phrase}"`,
          severity: "error",
          position: { start: index, end: index + phrase.length },
          rule: `forbiddenPhrases.${phrase}`,
        });
        index = lowerText.indexOf(lowerPhrase, index + 1);
      }
    }

    // Check total length
    if (text.length > policy.channelRules.maxTotalLength) {
      violations.push({
        type: "length_exceeded",
        message: `Message exceeds maximum length of ${policy.channelRules.maxTotalLength} characters`,
        severity: "error",
        rule: "maxTotalLength",
      });
    }

    // Check subject line requirement
    if (policy.channelRules.subjectLinePolicy === "required") {
      // This is a simplified check - real implementation would need message structure
      const hasSubjectMarker =
        text.includes("Subject:") ||
        text.includes("Re:") ||
        text.includes("Fwd:");
      if (!hasSubjectMarker && text.length > 0) {
        violations.push({
          type: "missing_required",
          message: "Subject line is required for this channel",
          severity: "warning",
          rule: "subjectLinePolicy.required",
        });
      }
    }

    // Check signature requirement
    if (policy.channelRules.signatureRequired) {
      const commonSignOffs = [
        "best",
        "regards",
        "thanks",
        "sincerely",
        "cheers",
        policy.userRules.defaultSignOff.toLowerCase(),
      ];
      const lowerText = text.toLowerCase();
      const hasSignOff = commonSignOffs.some((signOff) =>
        lowerText.includes(signOff),
      );

      if (!hasSignOff && text.length > 50) {
        violations.push({
          type: "missing_required",
          message: "Signature/sign-off is required for this channel",
          severity: "warning",
          rule: "signatureRequired",
        });
      }
    }

    return violations;
  }

  /**
   * Get the maximum completion length for a channel.
   */
  getMaxLength(channel: string): number {
    const policy = this.getChannelPolicy(channel);
    return policy.rules.maxCompletionLength;
  }

  /**
   * Get all forbidden phrases for a channel and user combination.
   */
  getForbiddenPhrases(channel: string, userPolicy: UserPolicy): string[] {
    const channelPolicy = this.getChannelPolicy(channel);
    return [
      ...channelPolicy.forbiddenPhrases,
      ...userPolicy.hardConstraints.neverMention,
    ];
  }

  /**
   * Get formatting options allowed for a channel.
   */
  getFormattingAllowed(channel: string): string[] {
    const policy = this.getChannelPolicy(channel);
    return [...policy.rules.formattingAllowed];
  }

  /**
   * Check if signature is required for a channel.
   */
  isSignatureRequired(channel: string): boolean {
    const policy = this.getChannelPolicy(channel);
    return policy.rules.signatureRequired;
  }

  /**
   * Get the formality expectation for a channel and relationship.
   */
  getFormalityExpectation(
    channel: string,
    recipientRelationship?: string,
  ): "formal" | "casual" | "match_recipient" {
    const policy = this.getChannelPolicy(channel);
    const base = policy.rules.formalityExpectation;

    // If channel says match_recipient, use relationship to determine
    if (base === "match_recipient" && recipientRelationship) {
      switch (recipientRelationship) {
        case "close":
        case "regular":
          return "casual";
        case "new":
        case "occasional":
          return "formal";
        default:
          return "match_recipient";
      }
    }

    return base;
  }

  /**
   * Determine the appropriate tone based on policies.
   */
  private determineTone(
    channelPolicy: ChannelPolicy,
    userPolicy: UserPolicy,
  ): "formal" | "casual" | "match_recipient" {
    // If user prefers matching recipient tone, respect that
    if (userPolicy.softConstraints.matchRecipientTone) {
      return "match_recipient";
    }

    return channelPolicy.rules.formalityExpectation;
  }

  /**
   * Register a custom channel policy.
   */
  registerChannelPolicy(channel: string, policy: ChannelPolicy): void {
    this.channelPolicies.set(channel.toLowerCase(), policy);
  }

  /**
   * Check if a time violates the no-messages-after constraint.
   */
  isAfterQuietHours(time: Date, userPolicy: UserPolicy): boolean {
    const quietTime = userPolicy.hardConstraints.noMessagesAfter;
    if (!quietTime) {
      return false;
    }

    const [hours, minutes] = quietTime.split(":").map(Number);
    const currentHours = time.getHours();
    const currentMinutes = time.getMinutes();

    return (
      currentHours > hours ||
      (currentHours === hours && currentMinutes >= minutes)
    );
  }

  /**
   * Check if a day is blocked for meetings.
   */
  isMeetingBlockedDay(day: DayOfWeek, userPolicy: UserPolicy): boolean {
    return userPolicy.hardConstraints.noMeetingsOn.includes(day);
  }

  /**
   * Check if content type requires approval.
   */
  requiresApproval(contentType: string, userPolicy: UserPolicy): boolean {
    return userPolicy.hardConstraints.requireApprovalFor.includes(contentType);
  }
}

// =============================================================================
// COMPLIANCE CHECKING
// =============================================================================

/**
 * Result of a policy compliance check.
 */
export interface ComplianceResult {
  /** Whether the text is compliant with all policies */
  compliant: boolean;

  /** List of violation messages */
  violations: string[];

  /** Detailed violation information */
  details: PolicyViolation[];
}

/**
 * Check if text complies with the given policy constraints.
 */
export function checkPolicyCompliance(
  text: string,
  constraints: PolicyConstraints,
): ComplianceResult {
  const violations: string[] = [];
  const details: PolicyViolation[] = [];

  // Check length constraints
  if (text.length > constraints.maxTotalLength) {
    const message = `Text exceeds maximum length of ${constraints.maxTotalLength} characters (current: ${text.length})`;
    violations.push(message);
    details.push({
      type: "length_exceeded",
      message,
      severity: "error",
      rule: "maxTotalLength",
    });
  }

  // Check forbidden phrases
  for (const phrase of constraints.forbiddenPhrases) {
    if (text.toLowerCase().includes(phrase.toLowerCase())) {
      const message = `Contains forbidden phrase: "${phrase}"`;
      violations.push(message);
      details.push({
        type: "forbidden_phrase",
        message,
        severity: "error",
        rule: `forbiddenPhrases.${phrase}`,
      });
    }
  }

  // Check required elements
  for (const element of constraints.requiredElements) {
    let isMissing = false;

    switch (element) {
      case "signature":
        // Check for common sign-offs
        const signOffs = ["best", "regards", "thanks", "sincerely", "cheers"];
        if (constraints.signOff) {
          signOffs.push(constraints.signOff.toLowerCase());
        }
        isMissing =
          text.length > 50 &&
          !signOffs.some((s) => text.toLowerCase().includes(s));
        break;

      case "subject_line":
        // Basic check for subject line indicators
        isMissing =
          !text.includes("Subject:") &&
          !text.startsWith("Re:") &&
          !text.startsWith("Fwd:");
        break;
    }

    if (isMissing) {
      const message = `Missing required element: ${element}`;
      violations.push(message);
      details.push({
        type: "missing_required",
        message,
        severity: "warning",
        rule: `requiredElements.${element}`,
      });
    }
  }

  // Check subject line policy
  if (constraints.subjectLinePolicy === "forbidden") {
    if (text.includes("Subject:")) {
      const message = "Subject line is not allowed for this channel";
      violations.push(message);
      details.push({
        type: "invalid_formatting",
        message,
        severity: "error",
        rule: "subjectLinePolicy.forbidden",
      });
    }
  }

  return {
    compliant: violations.length === 0,
    violations,
    details,
  };
}

// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

/**
 * Create a policy engine with default configurations.
 */
export function createDefaultPolicyEngine(): PolicyEngine {
  return new PolicyEngine(DEFAULT_CHANNEL_POLICIES, DEFAULT_USER_POLICY);
}

/**
 * Get default policy constraints for a channel.
 */
export function getDefaultConstraints(channel: string): PolicyConstraints {
  const engine = createDefaultPolicyEngine();
  const channelPolicy = engine.getChannelPolicy(channel);
  return engine.applyPolicies(channelPolicy, DEFAULT_USER_POLICY);
}

/**
 * Validate that a user policy has all required fields.
 */
export function isValidUserPolicy(policy: unknown): policy is UserPolicy {
  if (!policy || typeof policy !== "object") {
    return false;
  }

  const p = policy as Record<string, unknown>;

  // Check rules
  if (!p.rules || typeof p.rules !== "object") {
    return false;
  }

  const rules = p.rules as Record<string, unknown>;
  if (
    typeof rules.defaultSignOff !== "string" ||
    !Array.isArray(rules.preferredMeetingWindows) ||
    !["gentle", "direct", "firm"].includes(
      rules.maxAssertivenessLevel as string,
    ) ||
    typeof rules.maxSentencesPerCompletion !== "number"
  ) {
    return false;
  }

  // Check hardConstraints
  if (!p.hardConstraints || typeof p.hardConstraints !== "object") {
    return false;
  }

  const hard = p.hardConstraints as Record<string, unknown>;
  if (
    !Array.isArray(hard.noMeetingsOn) ||
    !Array.isArray(hard.neverMention) ||
    !Array.isArray(hard.requireApprovalFor)
  ) {
    return false;
  }

  // Check softConstraints
  if (!p.softConstraints || typeof p.softConstraints !== "object") {
    return false;
  }

  const soft = p.softConstraints as Record<string, unknown>;
  if (
    typeof soft.avoidBeingPushy !== "boolean" ||
    typeof soft.keepCompletionsShort !== "boolean" ||
    typeof soft.matchRecipientTone !== "boolean"
  ) {
    return false;
  }

  return true;
}

/**
 * Validate that a channel policy has all required fields.
 */
export function isValidChannelPolicy(policy: unknown): policy is ChannelPolicy {
  if (!policy || typeof policy !== "object") {
    return false;
  }

  const p = policy as Record<string, unknown>;

  if (typeof p.channel !== "string" || !Array.isArray(p.forbiddenPhrases)) {
    return false;
  }

  if (!p.rules || typeof p.rules !== "object") {
    return false;
  }

  const rules = p.rules as Record<string, unknown>;
  if (
    typeof rules.maxCompletionLength !== "number" ||
    typeof rules.maxTotalLength !== "number" ||
    !Array.isArray(rules.formattingAllowed) ||
    !["required", "optional", "forbidden"].includes(
      rules.subjectLinePolicy as string,
    ) ||
    typeof rules.signatureRequired !== "boolean" ||
    !["formal", "casual", "match_recipient"].includes(
      rules.formalityExpectation as string,
    )
  ) {
    return false;
  }

  return true;
}
