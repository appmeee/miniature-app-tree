/**
 * Agent Pending Actions API
 *
 * GET /api/v1/agent/pending - List pending agent actions
 *
 * Authentication: API Key (X-API-Key header)
 */

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { withApiKey } from "@/lib/api/middleware/with-api-key";

const querySchema = z.object({
  action: z
    .enum([
      "AUTO_REPLY",
      "AUTO_PRIORITIZE",
      "AUTO_SUMMARIZE",
      "AUTO_CALENDAR",
      "AUTO_REMINDER",
    ])
    .optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  cursor: z.string().optional(),
});

/**
 * GET /api/v1/agent/pending
 * List pending agent actions awaiting approval
 */
export const GET = withApiKey(
  async (request: NextRequest, context) => {
    const { searchParams } = new URL(request.url);

    const parseResult = querySchema.safeParse({
      action: searchParams.get("action") || undefined,
      limit: searchParams.get("limit") || undefined,
      cursor: searchParams.get("cursor") || undefined,
    });

    if (!parseResult.success) {
      return NextResponse.json(
        {
          error: "Invalid parameters",
          details: z.flattenError(parseResult.error),
        },
        { status: 400 },
      );
    }

    const params = parseResult.data;

    try {
      // Get user's agent settings first
      const agentSettings = await prisma.agentSettings.findUnique({
        where: { userId: context.userId },
      });

      if (!agentSettings) {
        return NextResponse.json({
          data: [],
          pagination: { nextCursor: null, hasMore: false },
          message: "No agent settings found for user",
        });
      }

      const pendingActions = await prisma.agentPendingAction.findMany({
        where: {
          agentSettingsId: agentSettings.id,
          status: "PENDING",
          ...(params.action && { action: params.action }),
        },
        take: params.limit,
        ...(params.cursor && {
          cursor: { id: params.cursor },
          skip: 1,
        }),
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          action: true,
          status: true,
          confidence: true,
          proposedContent: true,
          reasoning: true,
          expiresAt: true,
          createdAt: true,
          conversationId: true,
          messageId: true,
          channelId: true,
          platform: true,
        },
      });

      const nextCursor =
        pendingActions.length === params.limit
          ? pendingActions[pendingActions.length - 1]?.id
          : null;

      return NextResponse.json({
        data: pendingActions,
        pagination: {
          nextCursor,
          hasMore: !!nextCursor,
        },
      });
    } catch (error) {
      console.error("[API v1] Agent pending error:", error);
      return NextResponse.json(
        { error: "Failed to fetch pending actions" },
        { status: 500 },
      );
    }
  },
  ["agent:read"],
);
