// ═══════════════════════════════════════════════════════════════════════════
// SHARED TEMPLATE UTILITIES (CLIENT-SAFE)
// ═══════════════════════════════════════════════════════════════════════════
// This file contains pure functions and types that can be used in both
// client components and server-side code. No Prisma/database imports.

import { z } from "zod";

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
  | "sales"
  | "support"
  | "follow-up"
  | "introduction"
  | "scheduling"
  | "custom";

export const TEMPLATE_CATEGORIES = [
  "sales",
  "support",
  "follow-up",
  "introduction",
  "scheduling",
  "custom",
] as const;

/**
 * Variable values for template application
 */
export type VariableValues = Record<string, string>;

// ═══════════════════════════════════════════════════════════════════════════
// I18N TRANSLATION KEY CONSTANTS
// These keys map to translations in /lib/i18n/dictionaries/*.json
// Use these with the translation function on the client side.
// ═══════════════════════════════════════════════════════════════════════════

/** Translation keys for template validation messages */
export const TEMPLATE_VALIDATION_I18N_KEYS = {
  nameRequired: "templates.validation.nameRequired",
  nameTooLong: "templates.validation.nameTooLong",
  subjectTooLong: "templates.validation.subjectTooLong",
  bodyRequired: "templates.validation.bodyRequired",
  bodyTooLong: "templates.validation.bodyTooLong",
} as const;

/** Default validation messages (English fallback for server-side) */
export const TEMPLATE_VALIDATION_DEFAULTS = {
  nameRequired: "Name is required",
  nameTooLong: "Name too long",
  subjectTooLong: "Subject too long",
  bodyRequired: "Body is required",
  bodyTooLong: "Body too long",
} as const;

// ═══════════════════════════════════════════════════════════════════════════
// VALIDATION SCHEMAS
// ═══════════════════════════════════════════════════════════════════════════

const templateFields = {
  name: z
    .string()
    .min(1, TEMPLATE_VALIDATION_DEFAULTS.nameRequired)
    .max(100, TEMPLATE_VALIDATION_DEFAULTS.nameTooLong),
  subject: z.string().max(500, TEMPLATE_VALIDATION_DEFAULTS.subjectTooLong),
  body: z
    .string()
    .min(1, TEMPLATE_VALIDATION_DEFAULTS.bodyRequired)
    .max(50000, TEMPLATE_VALIDATION_DEFAULTS.bodyTooLong),
  category: z.string().max(50).nullable().optional(),
};

export const createTemplateSchema = z.object({
  ...templateFields,
  subject: templateFields.subject.default(""),
});

export const updateTemplateSchema = z.object(templateFields).partial();

export const listTemplatesSchema = z.object({
  search: z.string().optional(),
  category: z.string().optional(),
  limit: z.number().min(1).max(100).default(50),
  offset: z.number().min(0).default(0),
});

/** Translator function type for i18n support */
export type TranslatorFn = (
  key: string,
  params?: Record<string, string>,
) => string;

/**
 * Creates a template schema with translated validation messages.
 * Use this on the client side with your translator function.
 * @param t - Translator function from i18n hook
 */
export function createLocalizedTemplateSchema(t: TranslatorFn) {
  return z.object({
    name: z
      .string()
      .min(1, t(TEMPLATE_VALIDATION_I18N_KEYS.nameRequired))
      .max(100, t(TEMPLATE_VALIDATION_I18N_KEYS.nameTooLong)),
    subject: z
      .string()
      .max(500, t(TEMPLATE_VALIDATION_I18N_KEYS.subjectTooLong))
      .default(""),
    body: z
      .string()
      .min(1, t(TEMPLATE_VALIDATION_I18N_KEYS.bodyRequired))
      .max(50000, t(TEMPLATE_VALIDATION_I18N_KEYS.bodyTooLong)),
    category: z.string().max(50).nullable().optional(),
  });
}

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
export function applyVariables(
  content: string,
  values: VariableValues,
): string {
  if (!content) return "";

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
  template: Pick<EmailTemplate, "subject" | "body">,
  values: VariableValues,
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
  template: Pick<EmailTemplate, "variables">,
  values: VariableValues,
): string[] {
  return template.variables.filter(
    (v) => values[v] === undefined || values[v] === "",
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// PRESET TEMPLATES
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Default template presets for new users
 */
export const DEFAULT_TEMPLATES: Omit<
  EmailTemplate,
  "id" | "userId" | "createdAt" | "updatedAt"
>[] = [
  {
    name: "Meeting Follow-up",
    subject: "Great meeting {today}, {firstName}!",
    body: `Hi {firstName},

Thank you for taking the time to meet with me {today}. I really enjoyed our conversation about {topic}.

As discussed, here are the next steps:
- {action1}
- {action2}

Please let me know if you have any questions or need anything else from my end.

Looking forward to staying in touch!

Best regards`,
    variables: ["today", "firstName", "topic", "action1", "action2"],
    category: "follow-up",
  },
  {
    name: "Introduction",
    subject: "Introduction: {myName} from {company}",
    body: `Hi {firstName},

I hope this email finds you well. My name is {myName}, and I'm reaching out from {company}.

{introduction}

I'd love to schedule a brief call to discuss how we might be able to work together. Would you have 15 minutes this week?

Best regards,
{myName}`,
    variables: ["firstName", "myName", "company", "introduction"],
    category: "introduction",
  },
  {
    name: "Meeting Request",
    subject: "Quick call about {topic}?",
    body: `Hi {firstName},

I wanted to reach out about {topic}.

Would you be available for a quick {duration} call sometime this week? I'm flexible on timing and can work around your schedule.

Here are a few slots that work for me:
- {slot1}
- {slot2}
- {slot3}

Let me know what works best for you, or feel free to suggest an alternative time.

Thanks!`,
    variables: ["firstName", "topic", "duration", "slot1", "slot2", "slot3"],
    category: "scheduling",
  },
  {
    name: "Thank You",
    subject: "Thank you, {firstName}!",
    body: `Hi {firstName},

I just wanted to take a moment to thank you for {reason}.

{personalNote}

It really means a lot, and I truly appreciate it.

Warm regards`,
    variables: ["firstName", "reason", "personalNote"],
    category: "follow-up",
  },
  {
    name: "Cold Outreach",
    subject: "Helping {company} with {painPoint}",
    body: `Hi {firstName},

I came across {company} and noticed you might be dealing with {painPoint}.

At {myCompany}, we've helped similar teams solve this by {solution}.

Would you be open to a quick 10-minute chat to see if we could help? No pressure at all.

Best,
{myName}`,
    variables: ["firstName", "company", "painPoint", "myCompany", "solution", "myName"],
    category: "sales",
  },
  {
    name: "Payment Reminder",
    subject: "Friendly reminder: Invoice #{invoiceNumber} due {dueDate}",
    body: `Hi {firstName},

I hope you're doing well. I wanted to send a quick reminder that invoice #{invoiceNumber} for {amount} is due on {dueDate}.

If you've already sent the payment, please disregard this message. Otherwise, please let me know if you have any questions or need anything from our side.

Thank you!`,
    variables: ["firstName", "invoiceNumber", "amount", "dueDate"],
    category: "follow-up",
  },
  {
    name: "Project Update",
    subject: "Update on {projectName}: {status}",
    body: `Hi {firstName},

I wanted to give you a quick update on {projectName}.

Current status: {status}

Key progress since last update:
- {highlight1}
- {highlight2}

Next milestone: {nextMilestone}

Let me know if you have any questions or concerns.

Best regards`,
    variables: ["firstName", "projectName", "status", "highlight1", "highlight2", "nextMilestone"],
    category: "follow-up",
  },
  {
    name: "Job Application Follow-up",
    subject: "Following up on my application for {position}",
    body: `Hi {firstName},

I recently applied for the {position} role at {companyName} and wanted to follow up to express my continued interest.

I'm excited about the opportunity and believe my experience in {relevantSkill} would be a great fit for your team.

I'd love the chance to discuss how I can contribute. Please let me know if there's any additional information I can provide.

Thank you for your time and consideration!`,
    variables: ["firstName", "position", "companyName", "relevantSkill"],
    category: "follow-up",
  },
  {
    name: "Event Invitation",
    subject: "You're invited: {eventName} on {date}",
    body: `Hi {firstName},

I'd love to invite you to {eventName}!

Date: {date}
Time: {time}
Location: {location}

{eventDescription}

It would be great to have you there. Please let me know if you can make it.

Looking forward to seeing you!`,
    variables: ["firstName", "eventName", "date", "time", "location", "eventDescription"],
    category: "scheduling",
  },
  {
    name: "Feedback Request",
    subject: "Quick feedback on {productName}?",
    body: `Hi {firstName},

I hope you've been enjoying {productName}! We're always looking to improve, and your feedback would mean a lot.

Would you mind taking a couple of minutes to share your thoughts? Specifically, I'd love to know:
- What's working well for you?
- Anything you'd like to see improved?

You can reply directly to this email or fill out our quick survey: {surveyLink}

Thank you so much for your time!`,
    variables: ["firstName", "productName", "surveyLink"],
    category: "follow-up",
  },
  {
    name: "Apology / Issue Resolution",
    subject: "We're sorry about {issue}",
    body: `Hi {firstName},

I want to sincerely apologize for {issue}. I understand how frustrating this must have been, and I take full responsibility.

Here's what we've done to resolve it:
{resolution}

To make it right, {compensation}.

Please don't hesitate to reach out if there's anything else I can do. We value your trust and want to make sure you're taken care of.

Best regards`,
    variables: ["firstName", "issue", "resolution", "compensation"],
    category: "support",
  },
  {
    name: "Proposal Submission",
    subject: "Proposal: {proposalTopic} for {company}",
    body: `Hi {firstName},

Thank you for the opportunity to put together this proposal for {company}.

Based on our conversation, here's a summary of what we're proposing:

{proposalSummary}

Timeline: {timeline}
Investment: {investment}

I've attached the detailed proposal document for your review. I'd love to walk you through it at your convenience.

Looking forward to your thoughts!

Best regards,
{myName}`,
    variables: ["firstName", "company", "proposalTopic", "proposalSummary", "timeline", "investment", "myName"],
    category: "sales",
  },
  {
    name: "Welcome Onboarding",
    subject: "Welcome to {company}, {firstName}!",
    body: `Hi {firstName},

Welcome aboard! We're thrilled to have you join {company}.

Here are a few things to help you get started:
1. Check out our getting started guide: {resourceLink}
2. Join our team channel for introductions
3. Feel free to reach out with any questions

Your onboarding buddy is {buddyName}, who will be your go-to person for the first few weeks.

We're excited to have you on the team!

Best regards`,
    variables: ["firstName", "company", "resourceLink", "buddyName"],
    category: "introduction",
  },
  {
    name: "Referral Request",
    subject: "Could you connect me with {referralName}?",
    body: `Hi {firstName},

I hope you're doing well! I'm reaching out because {context}.

I noticed you're connected with {referralName}, and I think a conversation with them could be really valuable. Would you be comfortable making an introduction?

Of course, no pressure at all — I completely understand if it's not the right time.

Thank you so much for considering it!

Best regards`,
    variables: ["firstName", "referralName", "context"],
    category: "introduction",
  },
  {
    name: "Quick Check-in",
    subject: "Quick check-in, {firstName}",
    body: `Hi {firstName},

Just wanted to drop a quick note to see how things are going on your end.

It's been a while since we last connected, and I'd love to catch up. Any updates or anything I can help with?

Hope all is well!

Best regards`,
    variables: ["firstName"],
    category: "follow-up",
  },
];
