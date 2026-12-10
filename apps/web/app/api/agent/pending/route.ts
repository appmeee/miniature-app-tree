import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";
import { NextResponse } from "next/server";
import { z } from "zod";
import { ApprovalStatus } from "@prisma/client";
import { orchestrator } from "@/lib/agent/core/orchestrator";

// ═══════════════════════════════════════════════════════════════════════════
// VALIDATION SCHEMAS
// ═══════════════════════════════════════════════════════════════════════════

const querySchema = z.object({
  status: z.enum(ApprovalStatus).optional(),
  limit: z.coerce.number().min(1).max(100).default(20),
  cursor: z.string().optional(),
});

const processActionSchema = z.object({
  id: z.string(),
  status: z.enum(["APPROVED", "REJECTED"]),
  editedContent: z.string().optional(),
});

const batchProcessSchema = z.object({
  ids: z.array(z.string()).min(1).max(50),
  status: z.enum(["APPROVED", "REJECTED"]),
});

// ═══════════════════════════════════════════════════════════════════════════
// GET - List pending actions
// ═══════════════════════════════════════════════════════════════════════════

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const query = querySchema.parse({
      status: searchParams.get("status") || undefined,
      limit: searchParams.get("limit") || 20,
      cursor: searchParams.get("cursor") || undefined,
    });

    const settings = await prisma.agentSettings.findUnique({
      where: { userId: session.user.id },
    });

    if (!settings) {
      return NextResponse.json({ actions: [], nextCursor: null });
    }

    // Build where clause
    const where: Record<string, unknown> = {
      agentSettingsId: settings.id,
    };

    if (query.status) {
      where.status = query.status;
    } else {
      // Default to showing only pending
      where.status = "PENDING";
    }

    // Expire old pending actions
    await prisma.agentPendingAction.updateMany({
      where: {
        agentSettingsId: settings.id,
        status: "PENDING",
        expiresAt: { lt: new Date() },
      },
      data: {
        status: "EXPIRED",
        processedAt: new Date(),
      },
    });

    const actions = await prisma.agentPendingAction.findMany({
      where,
      take: query.limit + 1,
      cursor: query.cursor ? { id: query.cursor } : undefined,
      orderBy: { createdAt: "desc" },
    });

    let nextCursor: string | null = null;
    if (actions.length > query.limit) {
      const next = actions.pop();
      nextCursor = next?.id ?? null;
    }

    // Enrich actions with message and conversation context
    // Use batched queries to avoid N+1 (was: 2 queries per action = 40 queries for 20 actions)
    // Now: 2 batched queries total regardless of action count
    const messageIds = actions
      .map((a) => a.messageId)
      .filter((id): id is string => !!id);
    const conversationIds = actions
      .map((a) => a.conversationId)
      .filter((id): id is string => !!id);

    // Batch fetch all messages (by id OR externalId)
    const messagesMap = new Map<
      string,
      { id: string; content: string; from: string; sentAt: Date }
    >();
    if (messageIds.length > 0) {
      const messages = await prisma.message.findMany({
        where: {
          conversation: { userId: session.user.id },
          OR: [{ id: { in: messageIds } }, { externalId: { in: messageIds } }],
        },
        select: {
          id: true,
          externalId: true,
          content: true,
          from: true,
          sentAt: true,
        },
      });
      for (const msg of messages) {
        messagesMap.set(msg.id, msg);
        if (msg.externalId) {
          messagesMap.set(msg.externalId, msg);
        }
      }
    }

    // Batch fetch all conversations
    const conversationsMap = new Map<
      string,
      { id: string; title: string | null }
    >();
    if (conversationIds.length > 0) {
      const conversations = await prisma.conversation.findMany({
        where: { id: { in: conversationIds }, userId: session.user.id },
        select: {
          id: true,
          title: true,
        },
      });
      for (const conv of conversations) {
        conversationsMap.set(conv.id, conv);
      }
    }

    // Map in memory (O(1) lookups)
    const enrichedActions = actions.map((action) => {
      const triggerMessage = action.messageId
        ? (messagesMap.get(action.messageId) ?? null)
        : null;
      const conv = action.conversationId
        ? conversationsMap.get(action.conversationId)
        : null;
      const conversation = conv ? { id: conv.id, title: conv.title } : null;

      return {
        ...action,
        triggerMessage,
        conversation,
      };
    });

    return NextResponse.json({ actions: enrichedActions, nextCursor });
  } catch (error) {
    console.error("Failed to get pending actions:", error);
    return NextResponse.json(
      { error: "Failed to get pending actions" },
      { status: 500 },
    );
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// PUT - Process a single pending action (approve/reject)
// ═══════════════════════════════════════════════════════════════════════════

export async function PUT(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const result = processActionSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        { error: "Invalid input", details: z.flattenError(result.error) },
        { status: 400 },
      );
    }

    const { id, status, editedContent } = result.data;

    // Get the pending action and verify ownership
    const pendingAction = await prisma.agentPendingAction.findFirst({
      where: {
        id,
        agentSettings: { userId: session.user.id },
        status: "PENDING",
      },
    });

    if (!pendingAction) {
      return NextResponse.json(
        { error: "Pending action not found or already processed" },
        { status: 404 },
      );
    }

    // Update the pending action
    const updated = await prisma.agentPendingAction.update({
      where: { id },
      data: {
        status,
        processedAt: new Date(),
      },
    });

    // Create history entry
    await prisma.agentActionHistory.create({
      data: {
        agentSettingsId: pendingAction.agentSettingsId,
        action: pendingAction.action,
        status,
        proposedContent: pendingAction.proposedContent,
        executedContent:
          status === "APPROVED"
            ? editedContent || pendingAction.proposedContent
            : null,
        reasoning: pendingAction.reasoning,
        confidence: pendingAction.confidence,
        wasModified:
          editedContent !== undefined &&
          editedContent !== pendingAction.proposedContent,
        messageId: pendingAction.messageId,
        conversationId: pendingAction.conversationId,
        channelId: pendingAction.channelId,
        platform: pendingAction.platform,
        executedAt: status === "APPROVED" ? new Date() : null,
      },
    });

    return NextResponse.json({ action: updated });
  } catch (error) {
    console.error("Failed to process pending action:", error);
    return NextResponse.json(
      { error: "Failed to process pending action" },
      { status: 500 },
    );
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// PATCH - Batch process multiple pending actions
// ═══════════════════════════════════════════════════════════════════════════

export async function PATCH(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const result = batchProcessSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        { error: "Invalid input", details: z.flattenError(result.error) },
        { status: 400 },
      );
    }

    const { ids, status } = result.data;

    // Get all pending actions and verify ownership
    const pendingActions = await prisma.agentPendingAction.findMany({
      where: {
        id: { in: ids },
        agentSettings: { userId: session.user.id },
        status: "PENDING",
      },
    });

    if (pendingActions.length === 0) {
      return NextResponse.json(
        { error: "No valid pending actions found" },
        { status: 404 },
      );
    }

    const validIds = pendingActions.map((a) => a.id);
    const executionResults: Array<{
      id: string;
      success: boolean;
      messageId?: string;
      error?: string;
    }> = [];

    if (status === "APPROVED") {
      // Execute each approved action through the orchestrator
      console.log("[Agent API] Batch executing approved actions:", validIds);

      for (const action of pendingActions) {
        try {
          const executeResult = await orchestrator.executeApproved(
            action.id,
            session.user.id,
          );

          if (executeResult) {
            executionResults.push({
              id: action.id,
              success: executeResult.success,
              messageId: executeResult.platformMessageId,
              error: executeResult.error,
            });
          } else {
            executionResults.push({
              id: action.id,
              success: false,
              error: "Action expired or not found",
            });
          }
        } catch (error) {
          executionResults.push({
            id: action.id,
            success: false,
            error: "Execution failed",
          });
        }
      }
    } else {
      // For rejections, just update the status (no execution needed)
      await prisma.$transaction([
        prisma.agentPendingAction.updateMany({
          where: { id: { in: validIds } },
          data: {
            status: "REJECTED",
            processedAt: new Date(),
          },
        }),
        ...pendingActions.map((action) =>
          prisma.agentActionHistory.create({
            data: {
              agentSettingsId: action.agentSettingsId,
              action: action.action,
              status: "REJECTED",
              proposedContent: action.proposedContent,
              executedContent: null,
              reasoning: action.reasoning,
              confidence: action.confidence,
              wasModified: false,
              messageId: action.messageId,
              conversationId: action.conversationId,
              channelId: action.channelId,
              platform: action.platform,
              executedAt: null,
            },
          }),
        ),
      ]);
    }

    const successCount = executionResults.filter((r) => r.success).length;
    const failedCount = executionResults.filter((r) => !r.success).length;

    return NextResponse.json({
      processed: validIds.length,
      approved: status === "APPROVED" ? validIds : [],
      rejected: status === "REJECTED" ? validIds : [],
      status,
      execution:
        status === "APPROVED"
          ? {
              succeeded: successCount,
              failed: failedCount,
              results: executionResults,
            }
          : undefined,
    });
  } catch (error) {
    console.error("Failed to batch process pending actions:", error);
    return NextResponse.json(
      { error: "Failed to batch process pending actions" },
      { status: 500 },
    );
  }
}
