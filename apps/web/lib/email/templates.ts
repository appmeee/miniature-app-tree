// ═══════════════════════════════════════════════════════════════════════════
// EMAIL TEMPLATES (SERVER-ONLY)
// ═══════════════════════════════════════════════════════════════════════════
// This file contains server-only database operations.
// For client-safe utilities, import from './templates.shared'

import { prisma } from "@/lib/db/prisma";
import { z } from "zod";

// Re-export all client-safe types and functions
export {
  type EmailTemplate,
  type TemplateCategory,
  type VariableValues,
  createTemplateSchema,
  updateTemplateSchema,
  listTemplatesSchema,
  extractVariables,
  extractAllVariables,
  applyVariables,
  applyTemplate,
  getMissingVariables,
  DEFAULT_TEMPLATES,
} from "./templates.shared";

// Import for local use
import {
  type EmailTemplate,
  createTemplateSchema,
  updateTemplateSchema,
  listTemplatesSchema,
  extractAllVariables,
  DEFAULT_TEMPLATES,
} from "./templates.shared";

// ═══════════════════════════════════════════════════════════════════════════
// CRUD OPERATIONS (SERVER-ONLY)
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Create a new email template
 */
export async function createTemplate(
  userId: string,
  data: z.infer<typeof createTemplateSchema>,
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
  templateId: string,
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
  options: Partial<z.infer<typeof listTemplatesSchema>> = {},
): Promise<{
  templates: EmailTemplate[];
  total: number;
  categories: string[];
}> {
  const { search, category, limit = 50, offset = 0 } = options;

  // Build where clause
  const where: Record<string, unknown> = { userId };

  if (category) {
    where.category = category;
  }

  if (search) {
    where.OR = [
      { name: { contains: search, mode: "insensitive" } },
      { subject: { contains: search, mode: "insensitive" } },
      { body: { contains: search, mode: "insensitive" } },
    ];
  }

  // Execute queries in parallel
  const [templates, total, allTemplates] = await Promise.all([
    prisma.emailTemplate.findMany({
      where,
      orderBy: [{ usageCount: "desc" }, { updatedAt: "desc" }],
      skip: offset,
      take: limit,
    }),
    prisma.emailTemplate.count({ where }),
    // Get all categories for this user
    prisma.emailTemplate.findMany({
      where: { userId },
      select: { category: true },
      distinct: ["category"],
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
  data: z.infer<typeof updateTemplateSchema>,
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
  templateId: string,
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
  templateId: string,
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

/**
 * Initialize default templates for a new user
 */
export async function initializeDefaultTemplates(
  userId: string,
): Promise<void> {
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

/**
 * Add any missing default templates for an existing user.
 * Compares by name to avoid duplicates. Returns count of newly added templates.
 */
export async function addMissingDefaultTemplates(
  userId: string,
): Promise<number> {
  const existing = await prisma.emailTemplate.findMany({
    where: { userId },
    select: { name: true },
  });

  const existingNames = new Set(existing.map((t) => t.name));
  const missing = DEFAULT_TEMPLATES.filter((t) => !existingNames.has(t.name));

  if (missing.length === 0) return 0;

  await prisma.emailTemplate.createMany({
    data: missing.map((t) => ({ ...t, userId })),
  });

  return missing.length;
}
