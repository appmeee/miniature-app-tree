/**
 * Shared Drafts - Team collaboration on email drafts
 *
 * Uses the existing Prisma SharedDraft and DraftComment models
 * for team collaboration on email drafts before sending.
 */

import { prisma } from '@/lib/db/prisma';
import { DraftStatus } from '@prisma/client';

export type DraftPermission = 'view' | 'comment' | 'edit';

export interface SharedDraftWithComments {
  id: string;
  userId: string;
  channelId: string;
  to: string[];
  cc: string[];
  subject: string | null;
  body: string;
  reviewers: string[];
  status: DraftStatus;
  createdAt: Date;
  updatedAt: Date;
  author: {
    id: string;
    name: string | null;
    email: string | null;
  };
  comments: {
    id: string;
    userId: string;
    content: string;
    lineNumber: number | null;
    createdAt: Date;
    author: {
      id: string;
      name: string | null;
      email: string | null;
    };
  }[];
}

/**
 * Get all shared drafts for a user (authored by them or shared with them)
 */
export async function getSharedDrafts(userId: string): Promise<SharedDraftWithComments[]> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true },
  });

  if (!user) return [];

  // Get drafts authored by user or where user is a reviewer
  const drafts = await prisma.sharedDraft.findMany({
    where: {
      OR: [
        { userId },
        { reviewers: { has: userId } },
      ],
    },
    include: {
      author: {
        select: { id: true, name: true, email: true },
      },
      comments: {
        include: {
          author: {
            select: { id: true, name: true, email: true },
          },
        },
        orderBy: { createdAt: 'asc' },
      },
    },
    orderBy: { updatedAt: 'desc' },
  });

  return drafts;
}

/**
 * Get a specific shared draft
 */
export async function getSharedDraft(
  userId: string,
  draftId: string
): Promise<SharedDraftWithComments | null> {
  const draft = await prisma.sharedDraft.findFirst({
    where: {
      id: draftId,
      OR: [
        { userId },
        { reviewers: { has: userId } },
      ],
    },
    include: {
      author: {
        select: { id: true, name: true, email: true },
      },
      comments: {
        include: {
          author: {
            select: { id: true, name: true, email: true },
          },
        },
        orderBy: { createdAt: 'asc' },
      },
    },
  });

  return draft;
}

/**
 * Create a new shared draft
 */
export async function createSharedDraft(
  userId: string,
  channelId: string,
  data: {
    subject?: string;
    body: string;
    to: string[];
    cc?: string[];
    reviewers?: string[];
  }
) {
  const draft = await prisma.sharedDraft.create({
    data: {
      userId,
      channelId,
      subject: data.subject,
      body: data.body,
      to: data.to,
      cc: data.cc || [],
      reviewers: data.reviewers || [],
      status: 'DRAFT',
    },
    include: {
      author: {
        select: { id: true, name: true, email: true },
      },
      comments: true,
    },
  });

  return draft;
}

/**
 * Update a shared draft
 */
export async function updateSharedDraft(
  userId: string,
  draftId: string,
  data: {
    subject?: string;
    body?: string;
    to?: string[];
    cc?: string[];
    reviewers?: string[];
  }
) {
  // Verify user has access (is author)
  const existing = await prisma.sharedDraft.findFirst({
    where: { id: draftId, userId },
  });

  if (!existing) return null;

  const draft = await prisma.sharedDraft.update({
    where: { id: draftId },
    data: {
      ...(data.subject !== undefined && { subject: data.subject }),
      ...(data.body !== undefined && { body: data.body }),
      ...(data.to !== undefined && { to: data.to }),
      ...(data.cc !== undefined && { cc: data.cc }),
      ...(data.reviewers !== undefined && { reviewers: data.reviewers }),
    },
    include: {
      author: {
        select: { id: true, name: true, email: true },
      },
      comments: {
        include: {
          author: {
            select: { id: true, name: true, email: true },
          },
        },
      },
    },
  });

  return draft;
}

/**
 * Submit draft for review
 */
export async function submitForReview(userId: string, draftId: string) {
  const draft = await prisma.sharedDraft.findFirst({
    where: { id: draftId, userId },
  });

  if (!draft) return null;

  return prisma.sharedDraft.update({
    where: { id: draftId },
    data: { status: 'REVIEWING' },
    include: {
      author: {
        select: { id: true, name: true, email: true },
      },
      comments: true,
    },
  });
}

/**
 * Approve a draft (reviewers only)
 */
export async function approveDraft(userId: string, draftId: string) {
  const draft = await prisma.sharedDraft.findFirst({
    where: {
      id: draftId,
      reviewers: { has: userId },
    },
  });

  if (!draft) return null;

  return prisma.sharedDraft.update({
    where: { id: draftId },
    data: { status: 'APPROVED' },
    include: {
      author: {
        select: { id: true, name: true, email: true },
      },
      comments: true,
    },
  });
}

/**
 * Mark draft as sent
 */
export async function markDraftSent(userId: string, draftId: string) {
  const draft = await prisma.sharedDraft.findFirst({
    where: { id: draftId, userId },
  });

  if (!draft) return null;

  return prisma.sharedDraft.update({
    where: { id: draftId },
    data: { status: 'SENT' },
  });
}

/**
 * Delete a shared draft (author only)
 */
export async function deleteSharedDraft(userId: string, draftId: string) {
  const draft = await prisma.sharedDraft.findFirst({
    where: { id: draftId, userId },
  });

  if (!draft) return false;

  await prisma.sharedDraft.delete({
    where: { id: draftId },
  });

  return true;
}

/**
 * Add a comment to a draft
 */
export async function addDraftComment(
  userId: string,
  draftId: string,
  content: string,
  lineNumber?: number
) {
  // Verify user has access to the draft
  const draft = await prisma.sharedDraft.findFirst({
    where: {
      id: draftId,
      OR: [
        { userId },
        { reviewers: { has: userId } },
      ],
    },
  });

  if (!draft) return null;

  const comment = await prisma.draftComment.create({
    data: {
      sharedDraftId: draftId,
      userId,
      content,
      lineNumber,
    },
    include: {
      author: {
        select: { id: true, name: true, email: true },
      },
    },
  });

  return comment;
}

/**
 * Delete a comment (author or draft owner can delete)
 */
export async function deleteDraftComment(userId: string, commentId: string) {
  // Find the comment with its parent draft
  const comment = await prisma.draftComment.findFirst({
    where: { id: commentId },
    include: {
      sharedDraft: {
        select: { userId: true },
      },
    },
  });

  if (!comment) return false;

  // Allow deletion if user is comment author OR draft owner
  const isCommentAuthor = comment.userId === userId;
  const isDraftOwner = comment.sharedDraft.userId === userId;

  if (!isCommentAuthor && !isDraftOwner) {
    return false;
  }

  await prisma.draftComment.delete({
    where: { id: commentId },
  });

  return true;
}

/**
 * Share draft with additional reviewers
 */
export async function shareDraftWithReviewers(
  userId: string,
  draftId: string,
  reviewerIds: string[]
) {
  const draft = await prisma.sharedDraft.findFirst({
    where: { id: draftId, userId },
  });

  if (!draft) return null;

  // Merge new reviewers with existing
  const allReviewers = [...new Set([...draft.reviewers, ...reviewerIds])];

  return prisma.sharedDraft.update({
    where: { id: draftId },
    data: { reviewers: allReviewers },
    include: {
      author: {
        select: { id: true, name: true, email: true },
      },
      comments: {
        include: {
          author: {
            select: { id: true, name: true, email: true },
          },
        },
      },
    },
  });
}

/**
 * Remove a reviewer from a draft
 */
export async function removeReviewer(
  userId: string,
  draftId: string,
  reviewerId: string
) {
  const draft = await prisma.sharedDraft.findFirst({
    where: { id: draftId, userId },
  });

  if (!draft) return null;

  const updatedReviewers = draft.reviewers.filter((r) => r !== reviewerId);

  return prisma.sharedDraft.update({
    where: { id: draftId },
    data: { reviewers: updatedReviewers },
    include: {
      author: {
        select: { id: true, name: true, email: true },
      },
      comments: true,
    },
  });
}
