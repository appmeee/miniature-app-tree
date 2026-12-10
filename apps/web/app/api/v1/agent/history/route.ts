/**
 * Agent Action History API
 *
 * GET /api/v1/agent/history - List executed agent actions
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
  status: z
    .enum(["PENDING", "APPROVED", "REJECTED", "EXPIRED", "AUTO"])
    .optional(),
  since: z.string().datetime().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  cursor: z.string().optional(),
});

/**
 * GET /api/v1/agent/history
 * List agent action history
 */
export const GET = withApiKey(
  async (request: NextRequest, context) => {
    const { searchParams } = new URL(request.url);

    const parseResult = querySchema.safeParse({
      action: searchParams.get("action") || undefined,
      status: searchParams.get("status") || undefined,
      since: searchParams.get("since") || undefined,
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
      // Get user's agent settings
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

      const history = await prisma.agentActionHistory.findMany({
        where: {
          agentSettingsId: agentSettings.id,
          ...(params.action && { action: params.action }),
          ...(params.status && { status: params.status }),
          ...(params.since && {
            proposedAt: { gte: new Date(params.since) },
          }),
        },
        take: params.limit,
        ...(params.cursor && {
          cursor: { id: params.cursor },
          skip: 1,
        }),
        orderBy: { proposedAt: "desc" },
        select: {
          id: true,
          action: true,
          status: true,
          confidence: true,
          proposedContent: true,
          executedContent: true,
          reasoning: true,
          wasModified: true,
          proposedAt: true,
          executedAt: true,
          conversationId: true,
          messageId: true,
          channelId: true,
          platform: true,
        },
      });

      const nextCursor =
        history.length === params.limit
          ? history[history.length - 1]?.id
          : null;

      return NextResponse.json({
        data: history,
        pagination: {
          nextCursor,
          hasMore: !!nextCursor,
        },
      });
    } catch (error) {
      console.error("[API v1] Agent history error:", error);
      return NextResponse.json(
        { error: "Failed to fetch action history" },
        { status: 500 },
      );
    }
  },
  ["agent:read"],
);
