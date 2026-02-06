/**
 * Auto-BCC Rules - Automatic BCC for CRM integration
 *
 * Automatically adds BCC addresses to outgoing emails based on configurable rules.
 * Common use cases:
 * - CRM integration (log all customer communications)
 * - Compliance (archive certain email categories)
 * - Team oversight (manager copies)
 */

import { prisma } from "@/lib/db/prisma";

// ═══════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════

export type ConditionType = "domain" | "keyword" | "label";
export type ConditionField = "to" | "cc" | "subject" | "from";
export type ConditionOperator =
  | "contains"
  | "equals"
  | "starts_with"
  | "ends_with"
  | "matches"
  | "not_contains";

export interface AutoBccCondition {
  type: ConditionType;
  field?: ConditionField;
  operator: ConditionOperator;
  value: string;
}

export interface AutoBccRule {
  id: string;
  name: string;
  conditions: AutoBccCondition[];
  bccAddresses: string[];
  enabled: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface EmailContext {
  to: string[];
  cc?: string[];
  subject?: string;
  from?: string;
  labels?: string[];
}

export interface CreateAutoBccRuleInput {
  name: string;
  conditions: AutoBccCondition[];
  bccAddresses: string[];
  enabled?: boolean;
}

export interface UpdateAutoBccRuleInput {
  name?: string;
  conditions?: AutoBccCondition[];
  bccAddresses?: string[];
  enabled?: boolean;
}

// ═══════════════════════════════════════════════════════════════════════════
// CRUD OPERATIONS
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Get all auto-BCC rules for a user
 */
export async function getAutoBccRules(userId: string): Promise<AutoBccRule[]> {
  const rules = await prisma.autoBccRule.findMany({
    where: { userId },
    orderBy: { createdAt: "asc" },
  });

  return rules.map((rule) => ({
    id: rule.id,
    name: rule.name,
    conditions: rule.conditions as unknown as AutoBccCondition[],
    bccAddresses: rule.bccAddresses,
    enabled: rule.enabled,
    createdAt: rule.createdAt,
    updatedAt: rule.updatedAt,
  }));
}

/**
 * Get a single auto-BCC rule by ID
 */
export async function getAutoBccRule(
  userId: string,
  ruleId: string,
): Promise<AutoBccRule | null> {
  const rule = await prisma.autoBccRule.findFirst({
    where: { id: ruleId, userId },
  });

  if (!rule) return null;

  return {
    id: rule.id,
    name: rule.name,
    conditions: rule.conditions as unknown as AutoBccCondition[],
    bccAddresses: rule.bccAddresses,
    enabled: rule.enabled,
    createdAt: rule.createdAt,
    updatedAt: rule.updatedAt,
  };
}

/**
 * Create a new auto-BCC rule
 */
export async function createAutoBccRule(
  userId: string,
  input: CreateAutoBccRuleInput,
): Promise<AutoBccRule> {
  const rule = await prisma.autoBccRule.create({
    data: {
      userId,
      name: input.name,
      conditions: input.conditions as unknown as object,
      bccAddresses: input.bccAddresses,
      enabled: input.enabled ?? true,
    },
  });

  return {
    id: rule.id,
    name: rule.name,
    conditions: rule.conditions as unknown as AutoBccCondition[],
    bccAddresses: rule.bccAddresses,
    enabled: rule.enabled,
    createdAt: rule.createdAt,
    updatedAt: rule.updatedAt,
  };
}

/**
 * Update an existing auto-BCC rule
 */
export async function updateAutoBccRule(
  userId: string,
  ruleId: string,
  input: UpdateAutoBccRuleInput,
): Promise<AutoBccRule | null> {
  // Verify ownership
  const existing = await prisma.autoBccRule.findFirst({
    where: { id: ruleId, userId },
  });

  if (!existing) return null;

  const rule = await prisma.autoBccRule.update({
    where: { id: ruleId },
    data: {
      ...(input.name !== undefined && { name: input.name }),
      ...(input.conditions !== undefined && {
        conditions: input.conditions as unknown as object,
      }),
      ...(input.bccAddresses !== undefined && {
        bccAddresses: input.bccAddresses,
      }),
      ...(input.enabled !== undefined && { enabled: input.enabled }),
    },
  });

  return {
    id: rule.id,
    name: rule.name,
    conditions: rule.conditions as unknown as AutoBccCondition[],
    bccAddresses: rule.bccAddresses,
    enabled: rule.enabled,
    createdAt: rule.createdAt,
    updatedAt: rule.updatedAt,
  };
}

/**
 * Delete an auto-BCC rule
 */
export async function deleteAutoBccRule(
  userId: string,
  ruleId: string,
): Promise<boolean> {
  // Verify ownership
  const existing = await prisma.autoBccRule.findFirst({
    where: { id: ruleId, userId },
  });

  if (!existing) return false;

  await prisma.autoBccRule.delete({
    where: { id: ruleId },
  });

  return true;
}

/**
 * Save auto-BCC rules (bulk update - for backward compatibility)
 */
export async function saveAutoBccRules(
  userId: string,
  rules: AutoBccRule[],
): Promise<void> {
  // Delete all existing rules and recreate
  await prisma.$transaction(async (tx) => {
    await tx.autoBccRule.deleteMany({
      where: { userId },
    });

    if (rules.length > 0) {
      await tx.autoBccRule.createMany({
        data: rules.map((rule) => ({
          id: rule.id,
          userId,
          name: rule.name,
          conditions: rule.conditions as unknown as object,
          bccAddresses: rule.bccAddresses,
          enabled: rule.enabled,
        })),
      });
    }
  });
}

// ═══════════════════════════════════════════════════════════════════════════
// RULE EVALUATION
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Evaluate all rules and return BCC addresses to add
 */
export async function evaluateRules(
  userId: string,
  email: EmailContext,
): Promise<string[]> {
  const rules = await getAutoBccRules(userId);
  const bccAddresses = new Set<string>();

  for (const rule of rules) {
    if (!rule.enabled) continue;

    if (ruleMatches(rule, email)) {
      for (const addr of rule.bccAddresses) {
        bccAddresses.add(addr.toLowerCase());
      }
    }
  }

  // Exclude sender and recipients from BCC
  const excludeAddresses = new Set(
    [
      email.from?.toLowerCase(),
      ...email.to.map((e) => e.toLowerCase()),
      ...(email.cc || []).map((e) => e.toLowerCase()),
    ].filter(Boolean) as string[],
  );

  return Array.from(bccAddresses).filter((addr) => !excludeAddresses.has(addr));
}

/**
 * Check if an email matches a rule's conditions
 */
function ruleMatches(rule: AutoBccRule, email: EmailContext): boolean {
  // If no conditions, rule always matches
  if (rule.conditions.length === 0) {
    return true;
  }

  // All conditions must match (AND logic)
  return rule.conditions.every((condition) =>
    conditionMatches(condition, email),
  );
}

/**
 * Check if an email matches a single condition
 */
function conditionMatches(
  condition: AutoBccCondition,
  email: EmailContext,
): boolean {
  const value = condition.value.toLowerCase();

  switch (condition.type) {
    case "domain": {
      // Extract domains from recipients
      const allRecipients = [...email.to, ...(email.cc || [])];
      const domains = allRecipients
        .map((e) => e.split("@")[1]?.toLowerCase())
        .filter(Boolean);

      return domains.some((domain) =>
        matchesOperator(domain, condition.operator, value),
      );
    }

    case "keyword": {
      // Check keyword in specified field
      const field = condition.field || "subject";
      let fieldValue = "";

      switch (field) {
        case "to":
          fieldValue = email.to.join(" ").toLowerCase();
          break;
        case "cc":
          fieldValue = (email.cc || []).join(" ").toLowerCase();
          break;
        case "subject":
          fieldValue = (email.subject || "").toLowerCase();
          break;
        case "from":
          fieldValue = (email.from || "").toLowerCase();
          break;
      }

      return matchesOperator(fieldValue, condition.operator, value);
    }

    case "label": {
      // Check if email has specific label
      if (!email.labels || email.labels.length === 0) return false;
      const labels = email.labels.map((l) => l.toLowerCase());
      return labels.some((label) =>
        matchesOperator(label, condition.operator, value),
      );
    }

    default:
      return false;
  }
}

/**
 * Apply an operator to compare values
 */
function matchesOperator(
  fieldValue: string,
  operator: ConditionOperator,
  conditionValue: string,
): boolean {
  switch (operator) {
    case "contains":
      return fieldValue.includes(conditionValue);
    case "not_contains":
      return !fieldValue.includes(conditionValue);
    case "equals":
      return fieldValue === conditionValue;
    case "starts_with":
      return fieldValue.startsWith(conditionValue);
    case "ends_with":
      return fieldValue.endsWith(conditionValue);
    case "matches":
      try {
        const regex = new RegExp(conditionValue, "i");
        return regex.test(fieldValue);
      } catch {
        return false;
      }
    default:
      return false;
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// HELPER: Create rule helper (for backward compatibility)
// ═══════════════════════════════════════════════════════════════════════════

export function createRule(
  name: string,
  bccAddress: string,
  conditions: AutoBccCondition[] = [],
): AutoBccRule {
  return {
    id: crypto.randomUUID(),
    name,
    bccAddresses: [bccAddress],
    conditions,
    enabled: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// PRESET RULES
// ═══════════════════════════════════════════════════════════════════════════

export const PRESET_RULES = {
  /**
   * CRM Integration - BCC all external emails
   */
  crmAllExternal: (
    bccAddress: string,
    internalDomains: string[],
  ): AutoBccRule => ({
    id: crypto.randomUUID(),
    name: "CRM - External Emails",
    bccAddresses: [bccAddress],
    enabled: true,
    conditions: internalDomains.map((domain) => ({
      type: "domain" as const,
      operator: "not_contains" as const,
      value: domain,
    })),
    createdAt: new Date(),
    updatedAt: new Date(),
  }),

  /**
   * Sales team - BCC manager on deals
   */
  salesManagerCopy: (managerEmail: string): AutoBccRule => ({
    id: crypto.randomUUID(),
    name: "Sales - Manager Copy",
    bccAddresses: [managerEmail],
    enabled: true,
    conditions: [
      {
        type: "keyword" as const,
        field: "subject" as const,
        operator: "matches" as const,
        value: "(proposal|quote|pricing|deal|contract)",
      },
    ],
    createdAt: new Date(),
    updatedAt: new Date(),
  }),

  /**
   * Compliance - Archive all emails to specific domains
   */
  complianceArchive: (
    archiveEmail: string,
    domains: string[],
  ): AutoBccRule => ({
    id: crypto.randomUUID(),
    name: "Compliance Archive",
    bccAddresses: [archiveEmail],
    enabled: true,
    conditions: domains.map((domain) => ({
      type: "domain" as const,
      operator: "equals" as const,
      value: domain,
    })),
    createdAt: new Date(),
    updatedAt: new Date(),
  }),
};
