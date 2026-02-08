import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";
import { z } from "zod";

// Rule schema for filtering conversations
const ruleSchema = z.object({
  field: z.enum([
    "platform",
    "sender",
    "subject",
    "label",
    "starred",
    "hasAttachment",
    "isUnread",
    "aiCategory",
    "priority",
  ]),
  operator: z.enum([
    "equals",
    "notEquals",
    "contains",
    "notContains",
    "startsWith",
    "endsWith",
    "in", // For arrays
    "notIn",
  ]),
  value: z.union([z.string(), z.boolean(), z.array(z.string())]),
});

const createSectionSchema = z.object({
  name: z.string().min(1).max(50),
  icon: z.string().optional(),
  color: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/)
    .optional(),
  rules: z.array(ruleSchema).min(1),
  order: z.number().int().min(0).optional(),
  isVisible: z.boolean().default(true),
});

/**
 * GET /api/inbox/sections
 *
 * List all inbox sections for the current user.
 * Returns sections in display order.
 */
export async function GET(_request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const sections = await prisma.splitInboxSection.findMany({
      where: { userId: session.user.id },
      orderBy: { order: "asc" },
    });

    return NextResponse.json({ sections });
  } catch (error) {
    console.error("[SplitInbox] List error:", error);
    return NextResponse.json(
      { error: "Failed to list inbox sections" },
      { status: 500 },
    );
  }
}

/**
 * POST /api/inbox/sections
 *
 * Create a new inbox section with filter rules.
 *
 * Example:
 * {
 *   "name": "Team Updates",
 *   "icon": "users",
 *   "color": "#3B82F6",
 *   "rules": [
 *     { "field": "platform", "operator": "in", "value": ["SLACK", "TEAMS"] }
 *   ]
 * }
 */
export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const result = createSectionSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        { error: "Invalid request", details: result.error.errors },
        { status: 400 },
      );
    }

    const { name, icon, color, rules, order, isVisible } = result.data;

    // Enforce max sections per user to prevent abuse
    const existingCount = await prisma.splitInboxSection.count({
      where: { userId: session.user.id },
    });
    if (existingCount >= 50) {
      return NextResponse.json(
        { error: "Maximum of 50 sections allowed" },
        { status: 400 },
      );
    }

    // Get the next order if not provided
    let sectionOrder = order;
    if (sectionOrder === undefined) {
      const lastSection = await prisma.splitInboxSection.findFirst({
        where: { userId: session.user.id },
        orderBy: { order: "desc" },
        select: { order: true },
      });
      sectionOrder = (lastSection?.order ?? -1) + 1;
    }

    const section = await prisma.splitInboxSection.create({
      data: {
        userId: session.user.id,
        name,
        icon,
        color,
        rules,
        order: sectionOrder,
        isVisible,
        isDefault: false,
      },
    });

    return NextResponse.json({ section });
  } catch (error) {
    console.error("[SplitInbox] Create error:", error);
    return NextResponse.json(
      { error: "Failed to create inbox section" },
      { status: 500 },
    );
  }
}

/**
 * PUT /api/inbox/sections
 *
 * Reorder all sections at once.
 * Body: { "order": ["id1", "id2", "id3"] }
 */
export async function PUT(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const orderSchema = z.object({
      order: z.array(z.string()).min(1).max(100),
    });

    const result = orderSchema.safeParse(body);
    if (!result.success) {
      return NextResponse.json(
        { error: "Invalid request", details: result.error.errors },
        { status: 400 },
      );
    }

    const { order } = result.data;

    // Update order for each section
    await Promise.all(
      order.map((id, index) =>
        prisma.splitInboxSection.updateMany({
          where: {
            id,
            userId: session.user.id,
          },
          data: { order: index },
        }),
      ),
    );

    // Fetch updated sections
    const sections = await prisma.splitInboxSection.findMany({
      where: { userId: session.user.id },
      orderBy: { order: "asc" },
    });

    return NextResponse.json({ sections });
  } catch (error) {
    console.error("[SplitInbox] Reorder error:", error);
    return NextResponse.json(
      { error: "Failed to reorder sections" },
      { status: 500 },
    );
  }
}
