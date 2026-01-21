// ═══════════════════════════════════════════════════════════════════════════
// Label Types & Constants (Client-safe - no Prisma imports)
// ═══════════════════════════════════════════════════════════════════════════

import { z } from 'zod'

export interface Label {
  id: string
  name: string
  color: string
  icon?: string | null
  userId: string
  createdAt: Date
  updatedAt: Date
}

export interface ConversationLabel {
  conversationId: string
  labelId: string
  createdAt: Date
}

export const createLabelSchema = z.object({
  name: z.string().min(1, 'Label name is required').max(50, 'Label name too long'),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/, 'Invalid hex color format'),
  icon: z.string().max(50).optional(),
})

export const updateLabelSchema = z.object({
  name: z.string().min(1).max(50).optional(),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
  icon: z.string().max(50).optional().nullable(),
})

export type CreateLabelInput = z.infer<typeof createLabelSchema>
export type UpdateLabelInput = z.infer<typeof updateLabelSchema>

// Default label colors for the picker
export const DEFAULT_LABEL_COLORS = [
  '#ef4444', // red
  '#f97316', // orange
  '#f59e0b', // amber
  '#eab308', // yellow
  '#84cc16', // lime
  '#22c55e', // green
  '#14b8a6', // teal
  '#06b6d4', // cyan
  '#0ea5e9', // sky
  '#3b82f6', // blue
  '#6366f1', // indigo
  '#8b5cf6', // violet
  '#a855f7', // purple
  '#d946ef', // fuchsia
  '#ec4899', // pink
  '#64748b', // slate
]
