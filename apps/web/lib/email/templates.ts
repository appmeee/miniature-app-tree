import { prisma } from '@/lib/db/prisma';
import { z } from 'zod';

// ═══════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Email template interface with variable placeholders
 */
export interface EmailTemplate {
  id: string;
  userId: string;
  name: string;
  subject: string;
  body: string;
  variables: string[];
  category: string | null;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Template category for organizing templates
 */
export type TemplateCategory =
  | 'sales'
  | 'support'
  | 'follow-up'
  | 'introduction'
  | 'scheduling'
  | 'custom';

/**
 * Variable values for template application
 */
export type VariableValues = Record<string, string>;

// ═══════════════════════════════════════════════════════════════════════════
// VALIDATION SCHEMAS
// ═══════════════════════════════════════════════════════════════════════════

export const createTemplateSchema = z.object({
  name: z.string().min(1, 'Name is required').max(100, 'Name too long'),
  subject: z.string().max(500, 'Subject too long').default(''),
  body: z.string().min(1, 'Body is required').max(50000, 'Body too long'),
  category: z.string().max(50).nullable().optional(),
});

export const updateTemplateSchema = createTemplateSchema.partial();

export const listTemplatesSchema = z.object({
  search: z.string().optional(),
  category: z.string().optional(),
  limit: z.number().min(1).max(100).default(50),
  offset: z.number().min(0).default(0),
});

// ═══════════════════════════════════════════════════════════════════════════
// VARIABLE EXTRACTION
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Variable pattern: {variableName}
 * Supports alphanumeric names with underscores, starting with a letter
 */
const VARIABLE_PATTERN = /\{([a-zA-Z][a-zA-Z0-9_]*)\}/g;

/**
 * Extract unique variable names from template content.
 * Variables use {variableName} syntax.
 *
 * @example
 * extractVariables("Hi {firstName}, welcome to {company}!")
 * // Returns: ["firstName", "company"]
 */
export function extractVariables(content: string): string[] {
  if (!content) return [];

  const matches = content.matchAll(VARIABLE_PATTERN);
  const variables = new Set<string>();

  for (const match of matches) {
    variables.add(match[1]);
  }

  return Array.from(variables).sort();
}

/**
 * Extract variables from both subject and body
 */
export function extractAllVariables(subject: string, body: string): string[] {
  const subjectVars = extractVariables(subject);
  const bodyVars = extractVariables(body);

  const combined = new Set([...subjectVars, ...bodyVars]);
  return Array.from(combined).sort();
}

// ═══════════════════════════════════════════════════════════════════════════
// TEMPLATE APPLICATION
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Apply variable values to template content.
 * Replaces {variableName} with corresponding values.
 *
 * @example
 * applyVariables("Hi {firstName}!", { firstName: "John" })
 * // Returns: "Hi John!"
 */
export function applyVariables(content: string, values: VariableValues): string {
  if (!content) return '';

  return content.replace(VARIABLE_PATTERN, (match, varName) => {
    const value = values[varName];
    // Keep original placeholder if no value provided
    return value !== undefined ? value : match;
  });
}

/**
 * Apply template with variable values.
 * Returns the expanded subject and body.
 */
export function applyTemplate(
  template: Pick<EmailTemplate, 'subject' | 'body'>,
  values: VariableValues
): { subject: string; body: string } {
  return {
    subject: applyVariables(template.subject, values),
    body: applyVariables(template.body, values),
  };
}

/**
 * Get missing required variables for a template
 */
export function getMissingVariables(
  template: Pick<EmailTemplate, 'variables'>,
  values: VariableValues
): string[] {
  return template.variables.filter(
    (v) => values[v] === undefined || values[v] === ''
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// CRUD OPERATIONS
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Create a new email template
 */
export async function createTemplate(
  userId: string,
  data: z.infer<typeof createTemplateSchema>
): Promise<EmailTemplate> {
  const variables = extractAllVariables(data.subject, data.body);

  const template = await prisma.emailTemplate.create({
    data: {
      userId,
      name: data.name,
      subject: data.subject,
      body: data.body,
      variables,
      category: data.category ?? null,
    },
  });

  return template;
}

/**
 * Get a single template by ID
 */
export async function getTemplate(
  userId: string,
  templateId: string
): Promise<EmailTemplate | null> {
  const template = await prisma.emailTemplate.findFirst({
    where: {
      id: templateId,
      userId,
    },
  });

  return template;
}

/**
 * List templates for a user with optional filtering
 */
export async function listTemplates(
  userId: string,
  options: Partial<z.infer<typeof listTemplatesSchema>> = {}
): Promise<{ templates: EmailTemplate[]; total: number; categories: string[] }> {
  const { search, category, limit = 50, offset = 0 } = options;

  // Build where clause
  const where: Record<string, unknown> = { userId };

  if (category) {
    where.category = category;
  }

  if (search) {
    where.OR = [
      { name: { contains: search, mode: 'insensitive' } },
      { subject: { contains: search, mode: 'insensitive' } },
      { body: { contains: search, mode: 'insensitive' } },
    ];
  }

  // Execute queries in parallel
  const [templates, total, allTemplates] = await Promise.all([
    prisma.emailTemplate.findMany({
      where,
      orderBy: [{ updatedAt: 'desc' }],
      skip: offset,
      take: limit,
    }),
    prisma.emailTemplate.count({ where }),
    // Get all categories for this user
    prisma.emailTemplate.findMany({
      where: { userId },
      select: { category: true },
      distinct: ['category'],
    }),
  ]);

  const categories = allTemplates
    .map((t) => t.category)
    .filter((c): c is string => c !== null)
    .sort();

  return { templates, total, categories };
}

/**
 * Update an existing template
 */
export async function updateTemplate(
  userId: string,
  templateId: string,
  data: z.infer<typeof updateTemplateSchema>
): Promise<EmailTemplate | null> {
  // First verify ownership
  const existing = await prisma.emailTemplate.findFirst({
    where: { id: templateId, userId },
  });

  if (!existing) {
    return null;
  }

  // Calculate new variables if subject or body changed
  const subject = data.subject ?? existing.subject;
  const body = data.body ?? existing.body;
  const variables = extractAllVariables(subject, body);

  const template = await prisma.emailTemplate.update({
    where: { id: templateId },
    data: {
      ...data,
      variables,
    },
  });

  return template;
}

/**
 * Delete a template
 */
export async function deleteTemplate(
  userId: string,
  templateId: string
): Promise<boolean> {
  // Verify ownership first
  const existing = await prisma.emailTemplate.findFirst({
    where: { id: templateId, userId },
  });

  if (!existing) {
    return false;
  }

  await prisma.emailTemplate.delete({
    where: { id: templateId },
  });

  return true;
}

/**
 * Duplicate a template
 */
export async function duplicateTemplate(
  userId: string,
  templateId: string
): Promise<EmailTemplate | null> {
  const original = await getTemplate(userId, templateId);

  if (!original) {
    return null;
  }

  return createTemplate(userId, {
    name: `${original.name} (Copy)`,
    subject: original.subject,
    body: original.body,
    category: original.category,
  });
}

// ═══════════════════════════════════════════════════════════════════════════
// PRESET TEMPLATES
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Default template presets for new users
 */
export const DEFAULT_TEMPLATES: Omit<
  EmailTemplate,
  'id' | 'userId' | 'createdAt' | 'updatedAt'
>[] = [
  {
    name: 'Meeting Follow-up',
    subject: 'Great meeting {today}, {firstName}!',
    body: `Hi {firstName},

Thank you for taking the time to meet with me {today}. I really enjoyed our conversation about {topic}.

As discussed, here are the next steps:
- {action1}
- {action2}

Please let me know if you have any questions or need anything else from my end.

Looking forward to staying in touch!

Best regards`,
    variables: ['today', 'firstName', 'topic', 'action1', 'action2'],
    category: 'follow-up',
  },
  {
    name: 'Introduction',
    subject: 'Introduction: {myName} from {company}',
    body: `Hi {firstName},

I hope this email finds you well. My name is {myName}, and I'm reaching out from {company}.

{introduction}

I'd love to schedule a brief call to discuss how we might be able to work together. Would you have 15 minutes this week?

Best regards,
{myName}`,
    variables: ['firstName', 'myName', 'company', 'introduction'],
    category: 'introduction',
  },
  {
    name: 'Meeting Request',
    subject: 'Quick call about {topic}?',
    body: `Hi {firstName},

I wanted to reach out about {topic}.

Would you be available for a quick {duration} call sometime this week? I'm flexible on timing and can work around your schedule.

Here are a few slots that work for me:
- {slot1}
- {slot2}
- {slot3}

Let me know what works best for you, or feel free to suggest an alternative time.

Thanks!`,
    variables: ['firstName', 'topic', 'duration', 'slot1', 'slot2', 'slot3'],
    category: 'scheduling',
  },
  {
    name: 'Thank You',
    subject: 'Thank you, {firstName}!',
    body: `Hi {firstName},

I just wanted to take a moment to thank you for {reason}.

{personalNote}

It really means a lot, and I truly appreciate it.

Warm regards`,
    variables: ['firstName', 'reason', 'personalNote'],
    category: 'follow-up',
  },
];

/**
 * Initialize default templates for a new user
 */
export async function initializeDefaultTemplates(userId: string): Promise<void> {
  const existing = await prisma.emailTemplate.count({ where: { userId } });

  if (existing > 0) {
    return; // User already has templates
  }

  await prisma.emailTemplate.createMany({
    data: DEFAULT_TEMPLATES.map((template) => ({
      ...template,
      userId,
    })),
  });
}
