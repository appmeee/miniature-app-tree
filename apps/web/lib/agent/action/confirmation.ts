/**
 * Confirmation Module
 *
 * Manages the approval workflow for agent actions:
 * - Queue pending actions for approval
 * - Process approvals/rejections
 * - Handle expirations
 */

import { prisma } from "@/lib/db/prisma";
import type { AgentAction, ChannelType } from "@prisma/client";
import type {
  AgentActionPayload,
  AgentDecision,
  AgentContext,
  AgentEvent,
} from "../core/types";

const DEFAULT_EXPIRATION_MINUTES = 60;

/**
 * Queue an action for approval
 */
export async function queueForApproval(
  decision: AgentDecision,
  context: AgentContext,
  event: AgentEvent,
  expirationMinutes: number = DEFAULT_EXPIRATION_MINUTES,
): Promise<string> {
  const expiresAt = new Date(Date.now() + expirationMinutes * 60 * 1000);

  const pending = await prisma.agentPendingAction.create({
    data: {
      agentSettingsId: context.settings.id,
      action: decision.action,
      status: "PENDING",
      proposedContent: decision.proposedContent,
      confidence: decision.confidence,
      reasoning: decision.reasoning,
      platform: event.source.platform,
      conversationId: event.source.conversationId,
      messageId: event.payload.messageId,
      expiresAt,
      calendarEventData: decision.proposedMetadata as object,
    },
  });

  return pending.id;
}

/**
 * Approve a pending action
 */
export async function approveAction(
  pendingId: string,
  userId: string,
  modifiedContent?: string,
): Promise<AgentActionPayload | null> {
  // Find and validate the pending action
  const pending = await prisma.agentPendingAction.findFirst({
    where: {
      id: pendingId,
      status: "PENDING",
      agentSettings: { userId },
      expiresAt: { gt: new Date() },
    },
  });

  if (!pending) {
    return null;
  }

  // Update status
  await prisma.agentPendingAction.update({
    where: { id: pendingId },
    data: {
      status: "APPROVED",
      processedAt: new Date(),
    },
  });

  // Validate required fields
  if (!pending.platform || !pending.conversationId) {
    return null;
  }

  // Build the action payload
  const payload: AgentActionPayload = {
    id: pending.id,
    action: pending.action,
    targetPlatform: pending.platform,
    targetConversationId: pending.conversationId,
    targetMessageId: pending.messageId ?? undefined,
    content: modifiedContent ?? pending.proposedContent ?? undefined,
    metadata: pending.calendarEventData as Record<string, unknown> | undefined,
    confidence: pending.confidence,
    reasoning: pending.reasoning,
    createdAt: pending.createdAt,
    expiresAt: pending.expiresAt,
  };

  return payload;
}

/**
 * Reject a pending action
 */
export async function rejectAction(
  pendingId: string,
  userId: string,
  _reason?: string,
): Promise<boolean> {
  const result = await prisma.agentPendingAction.updateMany({
    where: {
      id: pendingId,
      status: "PENDING",
      agentSettings: { userId },
    },
    data: {
      status: "REJECTED",
      processedAt: new Date(),
    },
  });

  if (result.count > 0) {
    // Log to learning data for future improvements
    const pending = await prisma.agentPendingAction.findUnique({
      where: { id: pendingId },
      include: { agentSettings: true },
    });

    if (pending) {
      await prisma.agentLearningData.create({
        data: {
          agentSettingsId: pending.agentSettingsId,
          action: pending.action,
          feedbackType: "REJECTED",
          proposedContent: pending.proposedContent,
          confidence: pending.confidence,
        },
      });
    }
  }

  return result.count > 0;
}

/**
 * Get pending actions for a user
 */
export async function getPendingActions(
  userId: string,
  options?: {
    action?: AgentAction;
    platform?: ChannelType;
    limit?: number;
  },
): Promise<
  Array<{
    id: string;
    action: AgentAction;
    proposedContent: string | null;
    confidence: number;
    reasoning: string;
    platform: ChannelType | null;
    conversationId: string | null;
    messageId: string | null;
    createdAt: Date;
    expiresAt: Date;
  }>
> {
  const where: Record<string, unknown> = {
    agentSettings: { userId },
    status: "PENDING",
    expiresAt: { gt: new Date() },
  };

  if (options?.action) {
    where.action = options.action;
  }

  if (options?.platform) {
    where.platform = options.platform;
  }

  const pending = await prisma.agentPendingAction.findMany({
    where,
    take: options?.limit ?? 50,
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      action: true,
      proposedContent: true,
      confidence: true,
      reasoning: true,
      platform: true,
      conversationId: true,
      messageId: true,
      createdAt: true,
      expiresAt: true,
    },
  });

  return pending;
}

/**
 * Expire old pending actions
 */
export async function expirePendingActions(): Promise<number> {
  const result = await prisma.agentPendingAction.updateMany({
    where: {
      status: "PENDING",
      expiresAt: { lte: new Date() },
    },
    data: {
      status: "EXPIRED",
    },
  });

  return result.count;
}

/**
 * Batch approve actions
 */
export async function batchApprove(
  pendingIds: string[],
  userId: string,
): Promise<{
  approved: string[];
  failed: string[];
}> {
  const approved: string[] = [];
  const failed: string[] = [];

  for (const id of pendingIds) {
    const result = await approveAction(id, userId);
    if (result) {
      approved.push(id);
    } else {
      failed.push(id);
    }
  }

  return { approved, failed };
}

/**
 * Batch reject actions
 */
export async function batchReject(
  pendingIds: string[],
  userId: string,
  reason?: string,
): Promise<{
  rejected: string[];
  failed: string[];
}> {
  const rejected: string[] = [];
  const failed: string[] = [];

  for (const id of pendingIds) {
    const success = await rejectAction(id, userId, reason);
    if (success) {
      rejected.push(id);
    } else {
      failed.push(id);
    }
  }

  return { rejected, failed };
}
