// ═══════════════════════════════════════════════════════════════════════════
// Label Types & Constants (Client-safe - no Prisma imports)
// ═══════════════════════════════════════════════════════════════════════════

import { z } from "zod";

export interface Label {
  id: string;
  name: string;
  color: string;
  icon?: string | null;
  userId: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface ConversationLabel {
  conversationId: string;
  labelId: string;
  createdAt: Date;
}

// ═══════════════════════════════════════════════════════════════════════════
// I18N TRANSLATION KEY CONSTANTS
// These keys map to translations in /lib/i18n/dictionaries/*.json
// Use these with the translation function on the client side.
// ═══════════════════════════════════════════════════════════════════════════

/** Translation keys for label validation messages */
export const LABEL_VALIDATION_I18N_KEYS = {
  nameRequired: "labels.validation.nameRequired",
  nameTooLong: "labels.validation.nameTooLong",
  invalidHexColor: "labels.validation.invalidHexColor",
} as const;

/** Default validation messages (English fallback for server-side) */
export const LABEL_VALIDATION_DEFAULTS = {
  nameRequired: "Label name is required",
  nameTooLong: "Label name too long",
  invalidHexColor: "Invalid hex color format",
} as const;

export const createLabelSchema = z.object({
  name: z
    .string()
    .min(1, LABEL_VALIDATION_DEFAULTS.nameRequired)
    .max(50, LABEL_VALIDATION_DEFAULTS.nameTooLong),
  color: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/, LABEL_VALIDATION_DEFAULTS.invalidHexColor),
  icon: z.string().max(50).optional(),
});

export const updateLabelSchema = z.object({
  name: z.string().min(1).max(50).optional(),
  color: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/)
    .optional(),
  icon: z.string().max(50).optional().nullable(),
});

export type CreateLabelInput = z.infer<typeof createLabelSchema>;
export type UpdateLabelInput = z.infer<typeof updateLabelSchema>;

/** Translator function type for i18n support */
export type TranslatorFn = (
  key: string,
  params?: Record<string, string>,
) => string;

/**
 * Creates a label schema with translated validation messages.
 * Use this on the client side with your translator function.
 * @param t - Translator function from i18n hook
 */
export function createLocalizedLabelSchema(t: TranslatorFn) {
  return z.object({
    name: z
      .string()
      .min(1, t(LABEL_VALIDATION_I18N_KEYS.nameRequired))
      .max(50, t(LABEL_VALIDATION_I18N_KEYS.nameTooLong)),
    color: z
      .string()
      .regex(
        /^#[0-9A-Fa-f]{6}$/,
        t(LABEL_VALIDATION_I18N_KEYS.invalidHexColor),
      ),
    icon: z.string().max(50).optional(),
  });
}

// Default label colors for the picker
export const DEFAULT_LABEL_COLORS = [
  "#ef4444", // red
  "#f97316", // orange
  "#f59e0b", // amber
  "#eab308", // yellow
  "#84cc16", // lime
  "#22c55e", // green
  "#4A8968", // jade
  "#06b6d4", // cyan
  "#0ea5e9", // sky
  "#3b82f6", // blue
  "#6366f1", // indigo
  "#8b5cf6", // violet
  "#a855f7", // purple
  "#d946ef", // fuchsia
  "#ec4899", // pink
  "#64748b", // slate
];
