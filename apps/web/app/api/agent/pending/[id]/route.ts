import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { orchestrator } from "@/lib/agent/core/orchestrator";

const processActionSchema = z.object({
  status: z.enum(["APPROVED", "REJECTED"]),
  editedContent: z.string().optional(),
  reason: z.string().optional(),
});

// PUT - Process a single pending action (approve/reject)
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await params;
    const body = await request.json();
    const result = processActionSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        { error: "Invalid input", details: z.flattenError(result.error) },
        { status: 400 },
      );
    }

    const { status, editedContent, reason } = result.data;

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

    if (status === "APPROVED") {
      // Execute the approved action via orchestrator
      // Note: orchestrator.executeApproved -> actionExecutor.execute -> logExecution
      // handles history creation, so we don't create it here to avoid duplicates
      console.log("[Agent API] Executing approved action:", id);
      const executeResult = await orchestrator.executeApproved(
        id,
        session.user.id,
        editedContent,
      );

      if (!executeResult) {
        return NextResponse.json(
          { error: "Failed to execute action - action may have expired" },
          { status: 400 },
        );
      }

      return NextResponse.json({
        action: { id, status: "APPROVED" },
        executed: executeResult.success,
        messageId: executeResult.platformMessageId,
        error: executeResult.error ? "Execution failed" : undefined,
      });
    } else {
      // Reject the action - just update status
      const updated = await prisma.agentPendingAction.update({
        where: { id },
        data: {
          status: "REJECTED",
          processedAt: new Date(),
        },
      });

      // Create history entry for rejected action
      await prisma.agentActionHistory.create({
        data: {
          agentSettingsId: pendingAction.agentSettingsId,
          action: pendingAction.action,
          status: "REJECTED",
          proposedContent: pendingAction.proposedContent,
          executedContent: null,
          reasoning: reason
            ? `${pendingAction.reasoning} | Rejected: ${reason}`
            : pendingAction.reasoning,
          confidence: pendingAction.confidence,
          wasModified: false,
          messageId: pendingAction.messageId,
          conversationId: pendingAction.conversationId,
          channelId: pendingAction.channelId,
          platform: pendingAction.platform,
          executedAt: null,
        },
      });

      return NextResponse.json({ action: updated });
    }
  } catch (error) {
    console.error("Failed to process pending action:", error);
    return NextResponse.json(
      { error: "Failed to process pending action" },
      { status: 500 },
    );
  }
}

// GET - Get a single pending action
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await params;

    const action = await prisma.agentPendingAction.findFirst({
      where: {
        id,
        agentSettings: { userId: session.user.id },
      },
    });

    if (!action) {
      return NextResponse.json(
        { error: "Pending action not found" },
        { status: 404 },
      );
    }

    return NextResponse.json({ action });
  } catch (error) {
    console.error("Failed to get pending action:", error);
    return NextResponse.json(
      { error: "Failed to get pending action" },
      { status: 500 },
    );
  }
}
