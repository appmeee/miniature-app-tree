import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";
import { z } from "zod";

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
    "in",
    "notIn",
  ]),
  value: z.union([z.string(), z.boolean(), z.array(z.string())]),
});

const updateSectionSchema = z.object({
  name: z.string().min(1).max(50).optional(),
  icon: z.string().optional().nullable(),
  color: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/)
    .optional()
    .nullable(),
  rules: z.array(ruleSchema).min(1).optional(),
  order: z.number().int().min(0).optional(),
  isVisible: z.boolean().optional(),
});

/**
 * GET /api/inbox/sections/[id]
 *
 * Get a single inbox section.
 */
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;

    const section = await prisma.splitInboxSection.findFirst({
      where: {
        id,
        userId: session.user.id,
      },
    });

    if (!section) {
      return NextResponse.json({ error: "Section not found" }, { status: 404 });
    }

    return NextResponse.json({ section });
  } catch (error) {
    console.error("[SplitInbox] Get error:", error);
    return NextResponse.json(
      { error: "Failed to get section" },
      { status: 500 },
    );
  }
}

/**
 * PATCH /api/inbox/sections/[id]
 *
 * Update an inbox section.
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const body = await request.json();
    const result = updateSectionSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        { error: "Invalid request", details: result.error.issues },
        { status: 400 },
      );
    }

    // Verify ownership
    const existing = await prisma.splitInboxSection.findFirst({
      where: {
        id,
        userId: session.user.id,
      },
    });

    if (!existing) {
      return NextResponse.json({ error: "Section not found" }, { status: 404 });
    }

    // Prevent modifying default sections (except visibility)
    if (
      existing.isDefault &&
      Object.keys(result.data).some((k) => k !== "isVisible")
    ) {
      return NextResponse.json(
        { error: "Cannot modify default section settings" },
        { status: 400 },
      );
    }

    const section = await prisma.splitInboxSection.update({
      where: { id },
      data: result.data,
    });

    return NextResponse.json({ section });
  } catch (error) {
    console.error("[SplitInbox] Update error:", error);
    return NextResponse.json(
      { error: "Failed to update section" },
      { status: 500 },
    );
  }
}

/**
 * DELETE /api/inbox/sections/[id]
 *
 * Delete an inbox section.
 */
export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;

    // Verify ownership
    const existing = await prisma.splitInboxSection.findFirst({
      where: {
        id,
        userId: session.user.id,
      },
    });

    if (!existing) {
      return NextResponse.json({ error: "Section not found" }, { status: 404 });
    }

    // Prevent deleting default sections
    if (existing.isDefault) {
      return NextResponse.json(
        { error: "Cannot delete default section" },
        { status: 400 },
      );
    }

    await prisma.splitInboxSection.delete({
      where: { id },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[SplitInbox] Delete error:", error);
    return NextResponse.json(
      { error: "Failed to delete section" },
      { status: 500 },
    );
  }
}
