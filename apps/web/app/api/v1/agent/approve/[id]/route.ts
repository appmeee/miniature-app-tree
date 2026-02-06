/**
 * Agent Action Approval API
 *
 * POST /api/v1/agent/approve/[id] - Approve a pending action
 *
 * Authentication: API Key (X-API-Key header)
 */

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { validateApiKey, hasScopes } from "@/lib/api/api-keys";
import { dispatchWebhook } from "@/lib/api/webhook-dispatcher";

interface RouteContext {
  params: Promise<{ id: string }>;
}

/**
 * POST /api/v1/agent/approve/[id]
 * Approve a pending agent action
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

  if (!hasScopes(keyData.scopes, ["agent:approve"])) {
    return NextResponse.json(
      { error: "Insufficient permissions. Missing scope: agent:approve" },
      { status: 403 },
    );
  }

  const { id: actionId } = await routeContext.params;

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

    // Check if expired
    if (pendingAction.expiresAt && pendingAction.expiresAt < new Date()) {
      return NextResponse.json(
        { error: "Pending action has expired" },
        { status: 410 },
      );
    }

    // Update to approved
    const [updatedAction] = await prisma.$transaction([
      prisma.agentPendingAction.update({
        where: { id: actionId },
        data: {
          status: "APPROVED",
          processedAt: new Date(),
        },
      }),
      // Create history record
      prisma.agentActionHistory.create({
        data: {
          agentSettingsId: agentSettings.id,
          action: pendingAction.action,
          status: "APPROVED",
          confidence: pendingAction.confidence,
          proposedContent: pendingAction.proposedContent,
          executedContent: pendingAction.proposedContent,
          reasoning: `${pendingAction.reasoning} | Approved via API (key: ${keyData.name})`,
          conversationId: pendingAction.conversationId,
          messageId: pendingAction.messageId,
          channelId: pendingAction.channelId,
          platform: pendingAction.platform,
          executedAt: new Date(),
        },
      }),
    ]);

    // Dispatch webhooks for approval and execution (fire-and-forget)
    dispatchWebhook(keyData.userId, "agent.action_approved", {
      pendingId: actionId,
      action: pendingAction.action,
      confidence: pendingAction.confidence,
      approvedAt: new Date().toISOString(),
      approvedVia: "api",
    }).catch((err) =>
      console.error("[Agent Approve API] Webhook dispatch error:", err),
    );

    dispatchWebhook(keyData.userId, "agent.action_executed", {
      action: pendingAction.action,
      confidence: pendingAction.confidence,
      content: pendingAction.proposedContent,
      conversationId: pendingAction.conversationId,
      platform: pendingAction.platform,
      executedAt: new Date().toISOString(),
      wasAutoApproved: false,
    }).catch((err) =>
      console.error("[Agent Approve API] Webhook dispatch error:", err),
    );

    // TODO: Execute the actual action (send reply, etc.)
    // This would dispatch to the appropriate capability executor

    return NextResponse.json({
      data: {
        id: updatedAction.id,
        action: updatedAction.action,
        status: updatedAction.status,
        processedAt: updatedAction.processedAt,
      },
      message: "Action approved successfully",
    });
  } catch (error) {
    console.error("[API v1] Agent approve error:", error);
    return NextResponse.json(
      { error: "Failed to approve action" },
      { status: 500 },
    );
  }
}
