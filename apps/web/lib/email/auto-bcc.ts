/**
 * Auto-Bcc - Automatic BCC for CRM integration
 *
 * Automatically adds BCC addresses to outgoing emails based on configurable rules.
 * Common use cases:
 * - CRM integration (log all customer communications)
 * - Compliance (archive certain email categories)
 * - Team oversight (manager copies)
 */

export interface AutoBccRule {
  id: string;
  name: string;
  bccAddress: string;
  isEnabled: boolean;
  conditions: AutoBccCondition[];
  createdAt: Date;
  updatedAt: Date;
}

export interface AutoBccCondition {
  field: 'to' | 'from' | 'subject' | 'domain' | 'label';
  operator: 'contains' | 'equals' | 'starts_with' | 'ends_with' | 'matches';
  value: string;
  negate?: boolean;
}

interface EmailContext {
  to: string[];
  cc?: string[];
  subject?: string;
  from?: string;
  labels?: string[];
}

/**
 * Get all auto-bcc rules for a user
 * Note: Rules are passed from client-side storage or API request
 */
export async function getAutoBccRules(_userId: string): Promise<AutoBccRule[]> {
  // Rules are stored client-side in localStorage and passed to API
  // This function is a placeholder for consistency with the API pattern
  return [];
}

/**
 * Save auto-bcc rules for a user
 * Note: Rules are stored client-side
 */
export async function saveAutoBccRules(
  _userId: string,
  _rules: AutoBccRule[]
): Promise<void> {
  // Rules are stored client-side in localStorage
  // This function is a placeholder for consistency with the API pattern
}

/**
 * Get BCC addresses that should be added based on email context
 */
export async function getAutoBccAddresses(
  userId: string,
  context: EmailContext
): Promise<string[]> {
  const rules = await getAutoBccRules(userId);
  const bccAddresses: Set<string> = new Set();

  for (const rule of rules) {
    if (!rule.isEnabled) continue;

    if (matchesRule(rule, context)) {
      bccAddresses.add(rule.bccAddress.toLowerCase());
    }
  }

  // Don't BCC the sender or any of the recipients
  const excludeAddresses = new Set([
    context.from?.toLowerCase(),
    ...context.to.map((e) => e.toLowerCase()),
    ...(context.cc || []).map((e) => e.toLowerCase()),
  ].filter(Boolean) as string[]);

  return Array.from(bccAddresses).filter((addr) => !excludeAddresses.has(addr));
}

/**
 * Check if an email matches a rule's conditions
 */
function matchesRule(rule: AutoBccRule, context: EmailContext): boolean {
  // If no conditions, rule always matches
  if (rule.conditions.length === 0) {
    return true;
  }

  // All conditions must match (AND logic)
  return rule.conditions.every((condition) => {
    const matches = matchesCondition(condition, context);
    return condition.negate ? !matches : matches;
  });
}

/**
 * Check if an email matches a single condition
 */
function matchesCondition(
  condition: AutoBccCondition,
  context: EmailContext
): boolean {
  const value = condition.value.toLowerCase();

  switch (condition.field) {
    case 'to': {
      const toAddresses = context.to.map((e) => e.toLowerCase());
      return toAddresses.some((addr) => matchesOperator(addr, condition.operator, value));
    }

    case 'from': {
      if (!context.from) return false;
      return matchesOperator(context.from.toLowerCase(), condition.operator, value);
    }

    case 'subject': {
      if (!context.subject) return false;
      return matchesOperator(context.subject.toLowerCase(), condition.operator, value);
    }

    case 'domain': {
      // Extract domain from all recipients
      const domains = context.to
        .map((e) => e.split('@')[1]?.toLowerCase())
        .filter(Boolean);
      return domains.some((domain) => matchesOperator(domain, condition.operator, value));
    }

    case 'label': {
      if (!context.labels || context.labels.length === 0) return false;
      const labels = context.labels.map((l) => l.toLowerCase());
      return labels.some((label) => matchesOperator(label, condition.operator, value));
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
  operator: AutoBccCondition['operator'],
  conditionValue: string
): boolean {
  switch (operator) {
    case 'contains':
      return fieldValue.includes(conditionValue);
    case 'equals':
      return fieldValue === conditionValue;
    case 'starts_with':
      return fieldValue.startsWith(conditionValue);
    case 'ends_with':
      return fieldValue.endsWith(conditionValue);
    case 'matches':
      try {
        const regex = new RegExp(conditionValue, 'i');
        return regex.test(fieldValue);
      } catch {
        return false;
      }
    default:
      return false;
  }
}

/**
 * Create a new auto-bcc rule
 */
export function createRule(
  name: string,
  bccAddress: string,
  conditions: AutoBccCondition[] = []
): AutoBccRule {
  return {
    id: crypto.randomUUID(),
    name,
    bccAddress,
    isEnabled: true,
    conditions,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
}

/**
 * Preset rules for common use cases
 */
export const PRESET_RULES = {
  // CRM Integration - BCC all external emails
  crmAllExternal: (bccAddress: string, internalDomains: string[]): AutoBccRule => ({
    id: crypto.randomUUID(),
    name: 'CRM - External Emails',
    bccAddress,
    isEnabled: true,
    conditions: internalDomains.map((domain) => ({
      field: 'domain' as const,
      operator: 'equals' as const,
      value: domain,
      negate: true, // BCC if NOT an internal domain
    })),
    createdAt: new Date(),
    updatedAt: new Date(),
  }),

  // Sales team - BCC manager on deals
  salesManagerCopy: (managerEmail: string): AutoBccRule => ({
    id: crypto.randomUUID(),
    name: 'Sales - Manager Copy',
    bccAddress: managerEmail,
    isEnabled: true,
    conditions: [
      {
        field: 'subject' as const,
        operator: 'matches' as const,
        value: '(proposal|quote|pricing|deal|contract)',
      },
    ],
    createdAt: new Date(),
    updatedAt: new Date(),
  }),

  // Compliance - Archive all emails to specific domains
  complianceArchive: (archiveEmail: string, domains: string[]): AutoBccRule => ({
    id: crypto.randomUUID(),
    name: 'Compliance Archive',
    bccAddress: archiveEmail,
    isEnabled: true,
    conditions: domains.map((domain) => ({
      field: 'domain' as const,
      operator: 'equals' as const,
      value: domain,
    })),
    createdAt: new Date(),
    updatedAt: new Date(),
  }),
};
