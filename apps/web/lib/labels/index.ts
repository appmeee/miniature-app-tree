import { prisma } from '@/lib/db/prisma'

// Re-export types and constants from client-safe types file
export {
  type Label,
  type ConversationLabel,
  type CreateLabelInput,
  type UpdateLabelInput,
  createLabelSchema,
  updateLabelSchema,
  DEFAULT_LABEL_COLORS,
} from './types'

// Import types for use in this file
import type { Label, ConversationLabel, CreateLabelInput, UpdateLabelInput } from './types'

// ═══════════════════════════════════════════════════════════════════════════
// Label CRUD Operations
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Get all labels for a user
 */
export async function getUserLabels(userId: string): Promise<Label[]> {
  const labels = await prisma.label.findMany({
    where: { userId },
    orderBy: { name: 'asc' },
  })
  return labels
}

/**
 * Get a single label by ID
 */
export async function getLabelById(
  labelId: string,
  userId: string
): Promise<Label | null> {
  const label = await prisma.label.findFirst({
    where: {
      id: labelId,
      userId,
    },
  })
  return label
}

/**
 * Create a new label
 */
export async function createLabel(
  userId: string,
  data: CreateLabelInput
): Promise<Label> {
  // Check for duplicate name
  const existing = await prisma.label.findFirst({
    where: {
      userId,
      name: { equals: data.name, mode: 'insensitive' },
    },
  })

  if (existing) {
    throw new Error('A label with this name already exists')
  }

  const label = await prisma.label.create({
    data: {
      userId,
      name: data.name,
      color: data.color,
      icon: data.icon,
    },
  })

  return label
}

/**
 * Update an existing label
 */
export async function updateLabel(
  labelId: string,
  userId: string,
  data: UpdateLabelInput
): Promise<Label> {
  // Verify ownership
  const existing = await prisma.label.findFirst({
    where: {
      id: labelId,
      userId,
    },
  })

  if (!existing) {
    throw new Error('Label not found')
  }

  // Check for duplicate name if updating name
  if (data.name && data.name !== existing.name) {
    const duplicate = await prisma.label.findFirst({
      where: {
        userId,
        name: { equals: data.name, mode: 'insensitive' },
        NOT: { id: labelId },
      },
    })

    if (duplicate) {
      throw new Error('A label with this name already exists')
    }
  }

  const label = await prisma.label.update({
    where: { id: labelId },
    data: {
      ...(data.name && { name: data.name }),
      ...(data.color && { color: data.color }),
      ...(data.icon !== undefined && { icon: data.icon }),
    },
  })

  return label
}

/**
 * Delete a label and all its associations
 */
export async function deleteLabel(labelId: string, userId: string): Promise<void> {
  // Verify ownership
  const existing = await prisma.label.findFirst({
    where: {
      id: labelId,
      userId,
    },
  })

  if (!existing) {
    throw new Error('Label not found')
  }

  // Delete label (cascade will handle ConversationLabel entries)
  await prisma.label.delete({
    where: { id: labelId },
  })
}

// ═══════════════════════════════════════════════════════════════════════════
// Conversation Label Operations
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Add a label to a conversation
 */
export async function addLabelToConversation(
  conversationId: string,
  labelId: string,
  userId: string
): Promise<ConversationLabel> {
  // Verify label ownership
  const label = await prisma.label.findFirst({
    where: {
      id: labelId,
      userId,
    },
  })

  if (!label) {
    throw new Error('Label not found')
  }

  // Verify conversation ownership
  const conversation = await prisma.conversation.findFirst({
    where: {
      id: conversationId,
      userId,
    },
  })

  if (!conversation) {
    throw new Error('Conversation not found')
  }

  // Check if already applied
  const existing = await prisma.conversationLabel.findUnique({
    where: {
      conversationId_labelId: {
        conversationId,
        labelId,
      },
    },
  })

  if (existing) {
    return existing
  }

  // Create the association
  const conversationLabel = await prisma.conversationLabel.create({
    data: {
      conversationId,
      labelId,
    },
  })

  return conversationLabel
}

/**
 * Remove a label from a conversation
 */
export async function removeLabelFromConversation(
  conversationId: string,
  labelId: string,
  userId: string
): Promise<void> {
  // Verify label ownership
  const label = await prisma.label.findFirst({
    where: {
      id: labelId,
      userId,
    },
  })

  if (!label) {
    throw new Error('Label not found')
  }

  // Verify conversation ownership
  const conversation = await prisma.conversation.findFirst({
    where: {
      id: conversationId,
      userId,
    },
  })

  if (!conversation) {
    throw new Error('Conversation not found')
  }

  // Delete the association (if exists)
  await prisma.conversationLabel.deleteMany({
    where: {
      conversationId,
      labelId,
    },
  })
}

/**
 * Get all labels for a conversation
 */
export async function getLabelsForConversation(
  conversationId: string,
  userId: string
): Promise<Label[]> {
  // Verify conversation ownership
  const conversation = await prisma.conversation.findFirst({
    where: {
      id: conversationId,
      userId,
    },
    select: { id: true },
  })

  if (!conversation) {
    throw new Error('Conversation not found')
  }

  const labels = await prisma.label.findMany({
    where: {
      conversations: {
        some: {
          conversationId,
        },
      },
    },
    orderBy: { name: 'asc' },
  })

  return labels
}

/**
 * Get all conversations with a specific label
 */
export async function getConversationsByLabel(
  labelId: string,
  userId: string,
  options?: {
    limit?: number
    offset?: number
    includeArchived?: boolean
  }
): Promise<{ conversationId: string; labeledAt: Date }[]> {
  const { limit = 50, offset = 0, includeArchived = false } = options || {}

  // Verify label ownership
  const label = await prisma.label.findFirst({
    where: {
      id: labelId,
      userId,
    },
  })

  if (!label) {
    throw new Error('Label not found')
  }

  const conversationLabels = await prisma.conversationLabel.findMany({
    where: {
      labelId,
      conversation: {
        userId,
        ...(includeArchived ? {} : { isArchived: false }),
      },
    },
    select: {
      conversationId: true,
      createdAt: true,
    },
    orderBy: {
      createdAt: 'desc',
    },
    take: limit,
    skip: offset,
  })

  return conversationLabels.map((cl: { conversationId: string; createdAt: Date }) => ({
    conversationId: cl.conversationId,
    labeledAt: cl.createdAt,
  }))
}

/**
 * Get label usage statistics
 */
export async function getLabelStats(
  labelId: string,
  userId: string
): Promise<{ conversationCount: number }> {
  // Verify label ownership
  const label = await prisma.label.findFirst({
    where: {
      id: labelId,
      userId,
    },
  })

  if (!label) {
    throw new Error('Label not found')
  }

  const count = await prisma.conversationLabel.count({
    where: {
      labelId,
      conversation: {
        userId,
      },
    },
  })

  return { conversationCount: count }
}

/**
 * Bulk apply labels to a conversation
 */
export async function setConversationLabels(
  conversationId: string,
  labelIds: string[],
  userId: string
): Promise<void> {
  // Verify conversation ownership
  const conversation = await prisma.conversation.findFirst({
    where: {
      id: conversationId,
      userId,
    },
  })

  if (!conversation) {
    throw new Error('Conversation not found')
  }

  // Verify all labels belong to user
  const labels = await prisma.label.findMany({
    where: {
      id: { in: labelIds },
      userId,
    },
    select: { id: true },
  })

  const validLabelIds = new Set(labels.map((l: { id: string }) => l.id))
  const invalidIds = labelIds.filter((id) => !validLabelIds.has(id))

  if (invalidIds.length > 0) {
    throw new Error(`Invalid label IDs: ${invalidIds.join(', ')}`)
  }

  // Transaction: remove all existing labels, add new ones
  await prisma.$transaction([
    prisma.conversationLabel.deleteMany({
      where: { conversationId },
    }),
    prisma.conversationLabel.createMany({
      data: labelIds.map((labelId) => ({
        conversationId,
        labelId,
      })),
    }),
  ])
}
