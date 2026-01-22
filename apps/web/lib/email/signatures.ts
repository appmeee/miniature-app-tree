/**
 * Email Signatures - Manage reusable email signatures
 *
 * Features:
 * - CRUD operations for signatures
 * - HTML content with rich formatting support
 * - Per-channel signatures (different sig for work vs personal)
 * - Default signature management
 */

import { prisma } from '@/lib/db/prisma';

// ═══════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════

export interface EmailSignature {
  id: string;
  name: string;
  content: string;
  isDefault: boolean;
  channelId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateSignatureInput {
  name: string;
  content: string;
  isDefault?: boolean;
  channelId?: string | null;
}

export interface UpdateSignatureInput {
  name?: string;
  content?: string;
  isDefault?: boolean;
  channelId?: string | null;
}

// ═══════════════════════════════════════════════════════════════════════════
// CRUD OPERATIONS
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Get all email signatures for a user
 */
export async function getSignatures(userId: string): Promise<EmailSignature[]> {
  const signatures = await prisma.emailSignature.findMany({
    where: { userId },
    orderBy: [
      { isDefault: 'desc' },
      { createdAt: 'asc' },
    ],
  });

  return signatures.map((sig) => ({
    id: sig.id,
    name: sig.name,
    content: sig.content,
    isDefault: sig.isDefault,
    channelId: sig.channelId,
    createdAt: sig.createdAt,
    updatedAt: sig.updatedAt,
  }));
}

/**
 * Get a single signature by ID
 */
export async function getSignature(
  userId: string,
  signatureId: string
): Promise<EmailSignature | null> {
  const signature = await prisma.emailSignature.findFirst({
    where: { id: signatureId, userId },
  });

  if (!signature) return null;

  return {
    id: signature.id,
    name: signature.name,
    content: signature.content,
    isDefault: signature.isDefault,
    channelId: signature.channelId,
    createdAt: signature.createdAt,
    updatedAt: signature.updatedAt,
  };
}

/**
 * Get the default signature for a user (optionally for a specific channel)
 */
export async function getDefaultSignature(
  userId: string,
  channelId?: string
): Promise<EmailSignature | null> {
  // First try to find a channel-specific default
  if (channelId) {
    const channelSignature = await prisma.emailSignature.findFirst({
      where: {
        userId,
        channelId,
        isDefault: true,
      },
    });

    if (channelSignature) {
      return {
        id: channelSignature.id,
        name: channelSignature.name,
        content: channelSignature.content,
        isDefault: channelSignature.isDefault,
        channelId: channelSignature.channelId,
        createdAt: channelSignature.createdAt,
        updatedAt: channelSignature.updatedAt,
      };
    }
  }

  // Fall back to global default (no channel specified)
  const globalSignature = await prisma.emailSignature.findFirst({
    where: {
      userId,
      channelId: null,
      isDefault: true,
    },
  });

  if (!globalSignature) return null;

  return {
    id: globalSignature.id,
    name: globalSignature.name,
    content: globalSignature.content,
    isDefault: globalSignature.isDefault,
    channelId: globalSignature.channelId,
    createdAt: globalSignature.createdAt,
    updatedAt: globalSignature.updatedAt,
  };
}

/**
 * Create a new email signature
 */
export async function createSignature(
  userId: string,
  input: CreateSignatureInput
): Promise<EmailSignature> {
  // If setting as default, clear other defaults for the same scope
  if (input.isDefault) {
    await clearDefaultSignatures(userId, input.channelId ?? null);
  }

  const signature = await prisma.emailSignature.create({
    data: {
      userId,
      name: input.name,
      content: input.content,
      isDefault: input.isDefault ?? false,
      channelId: input.channelId ?? null,
    },
  });

  return {
    id: signature.id,
    name: signature.name,
    content: signature.content,
    isDefault: signature.isDefault,
    channelId: signature.channelId,
    createdAt: signature.createdAt,
    updatedAt: signature.updatedAt,
  };
}

/**
 * Update an existing email signature
 */
export async function updateSignature(
  userId: string,
  signatureId: string,
  input: UpdateSignatureInput
): Promise<EmailSignature | null> {
  // Verify ownership
  const existing = await prisma.emailSignature.findFirst({
    where: { id: signatureId, userId },
  });

  if (!existing) return null;

  // Determine the channel scope for default clearing
  const channelId = input.channelId !== undefined ? input.channelId : existing.channelId;

  // If setting as default, clear other defaults for the same scope
  if (input.isDefault === true) {
    await clearDefaultSignatures(userId, channelId, signatureId);
  }

  const signature = await prisma.emailSignature.update({
    where: { id: signatureId },
    data: {
      ...(input.name !== undefined && { name: input.name }),
      ...(input.content !== undefined && { content: input.content }),
      ...(input.isDefault !== undefined && { isDefault: input.isDefault }),
      ...(input.channelId !== undefined && { channelId: input.channelId }),
    },
  });

  return {
    id: signature.id,
    name: signature.name,
    content: signature.content,
    isDefault: signature.isDefault,
    channelId: signature.channelId,
    createdAt: signature.createdAt,
    updatedAt: signature.updatedAt,
  };
}

/**
 * Delete an email signature
 */
export async function deleteSignature(
  userId: string,
  signatureId: string
): Promise<boolean> {
  // Verify ownership
  const existing = await prisma.emailSignature.findFirst({
    where: { id: signatureId, userId },
  });

  if (!existing) return false;

  await prisma.emailSignature.delete({
    where: { id: signatureId },
  });

  return true;
}

/**
 * Set a signature as the default (and clear other defaults in the same scope)
 */
export async function setDefaultSignature(
  userId: string,
  signatureId: string
): Promise<EmailSignature | null> {
  const signature = await prisma.emailSignature.findFirst({
    where: { id: signatureId, userId },
  });

  if (!signature) return null;

  // Clear other defaults in the same scope
  await clearDefaultSignatures(userId, signature.channelId, signatureId);

  // Set this one as default
  const updated = await prisma.emailSignature.update({
    where: { id: signatureId },
    data: { isDefault: true },
  });

  return {
    id: updated.id,
    name: updated.name,
    content: updated.content,
    isDefault: updated.isDefault,
    channelId: updated.channelId,
    createdAt: updated.createdAt,
    updatedAt: updated.updatedAt,
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// HELPER FUNCTIONS
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Clear default status for signatures in the same scope (global or channel-specific)
 */
async function clearDefaultSignatures(
  userId: string,
  channelId: string | null,
  excludeId?: string
): Promise<void> {
  await prisma.emailSignature.updateMany({
    where: {
      userId,
      channelId,
      isDefault: true,
      ...(excludeId && { id: { not: excludeId } }),
    },
    data: {
      isDefault: false,
    },
  });
}

/**
 * Get signatures for a specific channel (including global ones)
 */
export async function getSignaturesForChannel(
  userId: string,
  channelId: string
): Promise<EmailSignature[]> {
  const signatures = await prisma.emailSignature.findMany({
    where: {
      userId,
      OR: [
        { channelId },
        { channelId: null },
      ],
    },
    orderBy: [
      { isDefault: 'desc' },
      { channelId: 'asc' }, // Channel-specific first
      { createdAt: 'asc' },
    ],
  });

  return signatures.map((sig) => ({
    id: sig.id,
    name: sig.name,
    content: sig.content,
    isDefault: sig.isDefault,
    channelId: sig.channelId,
    createdAt: sig.createdAt,
    updatedAt: sig.updatedAt,
  }));
}

// ═══════════════════════════════════════════════════════════════════════════
// SIGNATURE TEMPLATES
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Default signature templates for new users
 */
export const SIGNATURE_TEMPLATES = {
  professional: {
    name: 'Professional',
    content: `<div style="font-family: Arial, sans-serif; color: #333;">
      <p style="margin: 0;">Best regards,</p>
      <p style="margin: 8px 0 0 0; font-weight: 600;">{name}</p>
      <p style="margin: 4px 0 0 0; color: #666;">{title}</p>
      <p style="margin: 4px 0 0 0; color: #666;">{company}</p>
    </div>`,
  },
  minimal: {
    name: 'Minimal',
    content: `<div style="font-family: Arial, sans-serif; color: #333;">
      <p style="margin: 0;">{name}</p>
    </div>`,
  },
  friendly: {
    name: 'Friendly',
    content: `<div style="font-family: Arial, sans-serif; color: #333;">
      <p style="margin: 0;">Thanks!</p>
      <p style="margin: 8px 0 0 0; font-weight: 600;">{name}</p>
    </div>`,
  },
  corporate: {
    name: 'Corporate',
    content: `<div style="font-family: Arial, sans-serif; color: #333; border-top: 2px solid #0066cc; padding-top: 12px; margin-top: 16px;">
      <p style="margin: 0; font-weight: 600;">{name}</p>
      <p style="margin: 4px 0 0 0; color: #666;">{title}</p>
      <p style="margin: 4px 0 0 0; color: #666;">{company}</p>
      <p style="margin: 8px 0 0 0; font-size: 12px; color: #999;">{phone} | {email}</p>
    </div>`,
  },
};
