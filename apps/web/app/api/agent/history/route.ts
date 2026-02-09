/**
 * Agent History API
 *
 * Provides paginated access to agent action history for the activity feed.
 */

import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";
import { z } from "zod";

const querySchema = z.object({
  limit: z.coerce.number().min(1).max(100).default(20),
  offset: z.coerce.number().min(0).default(0),
  status: z
    .enum(["PENDING", "APPROVED", "REJECTED", "EXPIRED", "AUTO"])
    .optional(),
  action: z
    .enum([
      "AUTO_REPLY",
      "AUTO_PRIORITIZE",
      "AUTO_SUMMARIZE",
      "AUTO_CALENDAR",
      "AUTO_REMINDER",
      "AUTO_LABEL",
      "AUTO_ARCHIVE",
      "AUTO_DRAFT",
    ])
    .optional(),
});

export async function GET(request: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const params = querySchema.safeParse(Object.fromEntries(searchParams));

    if (!params.success) {
      return NextResponse.json(
        { error: "Invalid query parameters" },
        { status: 400 },
      );
    }

    const { limit, offset, status, action } = params.data;

    // Get user's agent settings
    const settings = await prisma.agentSettings.findUnique({
      where: { userId: session.user.id },
      select: { id: true },
    });

    if (!settings) {
      return NextResponse.json({ items: [], total: 0 });
    }

    // Build where clause
    const where: Record<string, unknown> = {
      agentSettingsId: settings.id,
    };

    if (status) where.status = status;
    if (action) where.action = action;

    // Fetch history with pagination
    const [items, total] = await Promise.all([
      prisma.agentActionHistory.findMany({
        where,
        orderBy: { proposedAt: "desc" },
        skip: offset,
        take: limit,
        select: {
          id: true,
          action: true,
          status: true,
          proposedContent: true,
          executedContent: true,
          confidence: true,
          reasoning: true,
          wasModified: true,
          platform: true,
          conversationId: true,
          proposedAt: true,
          executedAt: true,
        },
      }),
      prisma.agentActionHistory.count({ where }),
    ]);

    return NextResponse.json({
      items: items.map((item) => ({
        ...item,
        createdAt: item.proposedAt.toISOString(),
        processedAt: item.executedAt?.toISOString() ?? null,
      })),
      total,
      limit,
      offset,
    });
  } catch (error) {
    console.error("[Agent History API] Error:", error);
    return NextResponse.json(
      { error: "Failed to fetch agent history" },
      { status: 500 },
    );
  }
}
