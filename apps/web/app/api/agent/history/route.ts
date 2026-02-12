/**
 * Agent History API
 *
 * GET: Paginated access to agent action history for the activity feed.
 * POST: Log a new agent action (used by AI commands like /summarize, /prioritize).
 */

import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";
import { z } from "zod";

const postSchema = z.object({
  action: z.enum([
    "AUTO_REPLY",
    "AUTO_PRIORITIZE",
    "AUTO_SUMMARIZE",
    "AUTO_CALENDAR",
    "AUTO_REMINDER",
    "AUTO_LABEL",
    "AUTO_ARCHIVE",
    "AUTO_DRAFT",
  ]),
  reasoning: z.string(),
  proposedContent: z.string().optional(),
  confidence: z.number().min(0).max(1).default(1),
  conversationId: z.string().optional(),
  platform: z
    .enum(["GMAIL", "DISCORD", "SLACK", "IMESSAGE", "MATRIX", "WHATSAPP"])
    .optional(),
});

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

export async function POST(request: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const result = postSchema.safeParse(body);
    if (!result.success) {
      return NextResponse.json(
        { error: result.error.message },
        { status: 400 },
      );
    }

    // Get or create agent settings for this user
    const settings = await prisma.agentSettings.upsert({
      where: { userId: session.user.id },
      create: { userId: session.user.id },
      update: {},
      select: { id: true },
    });

    const entry = await prisma.agentActionHistory.create({
      data: {
        agentSettingsId: settings.id,
        action: result.data.action,
        status: "AUTO",
        reasoning: result.data.reasoning,
        proposedContent: result.data.proposedContent ?? null,
        executedContent: result.data.proposedContent ?? null,
        confidence: result.data.confidence,
        conversationId: result.data.conversationId ?? null,
        platform: result.data.platform ?? null,
        executedAt: new Date(),
      },
    });

    return NextResponse.json({ id: entry.id }, { status: 201 });
  } catch (error) {
    console.error("[Agent History API] POST Error:", error);
    return NextResponse.json(
      { error: "Failed to log agent action" },
      { status: 500 },
    );
  }
}
