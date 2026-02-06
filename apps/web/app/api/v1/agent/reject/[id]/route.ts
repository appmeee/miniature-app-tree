/**
 * Agent Action Rejection API
 *
 * POST /api/v1/agent/reject/[id] - Reject a pending action
 *
 * Authentication: API Key (X-API-Key header)
 */

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { validateApiKey, hasScopes } from "@/lib/api/api-keys";
import { dispatchWebhook } from "@/lib/api/webhook-dispatcher";

interface RouteContext {
  params: Promise<{ id: string }>;
}

const rejectSchema = z.object({
  reason: z.string().max(500).optional(),
});

/**
 * POST /api/v1/agent/reject/[id]
 * Reject a pending agent action
 */
export async function POST(
  request: NextRequest,
  routeContext: RouteContext,
): Promise<NextResponse> {
  // Validate API key
  const apiKey = request.headers.get("x-api-key");

  if (!apiKey) {
    return NextResponse.json(
      { error: "Missing API key. Include X-API-Key header." },
      { status: 401 },
    );
  }

  const keyData = await validateApiKey(apiKey);

  if (!keyData) {
    return NextResponse.json(
      { error: "Invalid or expired API key" },
      { status: 401 },
    );
  }

  if (!hasScopes(keyData.scopes, ["agent:reject"])) {
    return NextResponse.json(
      { error: "Insufficient permissions. Missing scope: agent:reject" },
      { status: 403 },
    );
  }

  const { id: actionId } = await routeContext.params;

  // Parse optional reason
  let reason: string | undefined;
  try {
    const body = await request.json().catch(() => ({}));
    const parsed = rejectSchema.safeParse(body);
    if (parsed.success) {
      reason = parsed.data.reason;
    }
  } catch {
    // No body or invalid JSON, that's okay
  }

  try {
    // Get user's agent settings
    const agentSettings = await prisma.agentSettings.findUnique({
      where: { userId: keyData.userId },
    });

    if (!agentSettings) {
      return NextResponse.json(
        { error: "No agent settings found for user" },
        { status: 404 },
      );
    }

    // Find the pending action
    const pendingAction = await prisma.agentPendingAction.findFirst({
      where: {
        id: actionId,
        agentSettingsId: agentSettings.id,
        status: "PENDING",
      },
    });

    if (!pendingAction) {
      return NextResponse.json(
        { error: "Pending action not found or already processed" },
        { status: 404 },
      );
    }

    // Update to rejected
    const [updatedAction] = await prisma.$transaction([
      prisma.agentPendingAction.update({
        where: { id: actionId },
        data: {
          status: "REJECTED",
          processedAt: new Date(),
        },
      }),
      // Create history record
      prisma.agentActionHistory.create({
        data: {
          agentSettingsId: agentSettings.id,
          action: pendingAction.action,
          status: "REJECTED",
          confidence: pendingAction.confidence,
          proposedContent: pendingAction.proposedContent,
          executedContent: null,
          reasoning: reason
            ? `${pendingAction.reasoning} | Rejected via API: ${reason}`
            : `${pendingAction.reasoning} | Rejected via API (key: ${keyData.name})`,
          conversationId: pendingAction.conversationId,
          messageId: pendingAction.messageId,
          channelId: pendingAction.channelId,
          platform: pendingAction.platform,
          executedAt: null,
        },
      }),
      // Record learning data for improving future suggestions
      prisma.agentLearningData.create({
        data: {
          agentSettingsId: agentSettings.id,
          action: pendingAction.action,
          feedbackType: "REJECTED",
          proposedContent: pendingAction.proposedContent,
          finalContent: null,
          confidence: pendingAction.confidence,
          metadata: {
            rejectedVia: "api",
            reason: reason || null,
          },
        },
      }),
    ]);

    // Dispatch webhook for rejected action (fire-and-forget)
    dispatchWebhook(keyData.userId, "agent.action_rejected", {
      pendingId: actionId,
      action: pendingAction.action,
      reason: reason || null,
      rejectedAt: new Date().toISOString(),
      rejectedVia: "api",
    }).catch((err) =>
      console.error("[Agent Reject API] Webhook dispatch error:", err),
    );

    return NextResponse.json({
      data: {
        id: updatedAction.id,
        action: updatedAction.action,
        status: updatedAction.status,
        processedAt: updatedAction.processedAt,
      },
      message: "Action rejected successfully",
    });
  } catch (error) {
    console.error("[API v1] Agent reject error:", error);
    return NextResponse.json(
      { error: "Failed to reject action" },
      { status: 500 },
    );
  }
}
