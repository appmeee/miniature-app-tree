import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";
import { z } from "zod";
import type { ReminderType } from "@prisma/client";

const snoozeSchema = z.object({
  // When to resurface the conversation
  snoozedUntil: z.string().transform((val) => new Date(val)),
  // NO_REPLY = resurface only if no response received
  // REGARDLESS = always resurface at the specified time
  reminderType: z.enum(["NO_REPLY", "REGARDLESS"]).default("REGARDLESS"),
});

// Preset duration helpers for common snooze times
const SNOOZE_PRESETS = {
  "1h": () => new Date(Date.now() + 60 * 60 * 1000),
  "3h": () => new Date(Date.now() + 3 * 60 * 60 * 1000),
  tomorrow_9am: () => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(9, 0, 0, 0);
    return tomorrow;
  },
  next_week: () => {
    const nextWeek = new Date();
    nextWeek.setDate(nextWeek.getDate() + 7);
    nextWeek.setHours(9, 0, 0, 0);
    return nextWeek;
  },
} as const;

const presetSchema = z.object({
  preset: z.enum(["1h", "3h", "tomorrow_9am", "next_week"]),
  reminderType: z.enum(["NO_REPLY", "REGARDLESS"]).default("REGARDLESS"),
});

/**
 * POST /api/conversations/[id]/snooze
 *
 * Snooze a conversation until a specified time.
 * The conversation will reappear in the inbox when:
 * - The snooze time arrives AND (reminderType === 'REGARDLESS')
 * - The snooze time arrives AND no reply received (reminderType === 'NO_REPLY')
 *
 * Body options:
 * 1. Custom time: { snoozedUntil: "2024-01-20T15:00:00Z", reminderType: "REGARDLESS" }
 * 2. Preset: { preset: "tomorrow_9am", reminderType: "NO_REPLY" }
 */
export async function POST(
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

    // Try parsing as preset first, then as custom time
    let snoozedUntil: Date;
    let reminderType: ReminderType = "REGARDLESS";

    const presetResult = presetSchema.safeParse(body);
    if (presetResult.success) {
      snoozedUntil = SNOOZE_PRESETS[presetResult.data.preset]();
      reminderType = presetResult.data.reminderType;
    } else {
      const customResult = snoozeSchema.safeParse(body);
      if (!customResult.success) {
        return NextResponse.json(
          { error: "Invalid request", details: customResult.error.errors },
          { status: 400 },
        );
      }
      snoozedUntil = customResult.data.snoozedUntil;
      reminderType = customResult.data.reminderType;
    }

    // Validate snooze time is in the future
    if (snoozedUntil <= new Date()) {
      return NextResponse.json(
        { error: "Snooze time must be in the future" },
        { status: 400 },
      );
    }

    // Handle Matrix room IDs
    let conversationId = id;
    if (id.startsWith("matrix:")) {
      const matrixRoomId = id.replace("matrix:", "");
      const roomMapping = await prisma.matrixRoomMapping.findUnique({
        where: { matrixRoomId },
        select: { conversationId: true },
      });

      if (!roomMapping) {
        return NextResponse.json(
          { error: "Matrix room not synced" },
          { status: 404 },
        );
      }
      conversationId = roomMapping.conversationId;
    }

    // Update the conversation with snooze settings
    const conversation = await prisma.conversation.update({
      where: {
        id: conversationId,
        userId: session.user.id,
      },
      data: {
        snoozedUntil,
        reminderType,
        // Also archive it so it's hidden from main inbox
        isArchived: true,
      },
      select: {
        id: true,
        title: true,
        snoozedUntil: true,
        reminderType: true,
        isArchived: true,
      },
    });

    console.log("[Snooze] Conversation snoozed:", {
      conversationId: conversation.id,
      snoozedUntil: conversation.snoozedUntil,
      reminderType: conversation.reminderType,
    });

    return NextResponse.json({
      success: true,
      conversation: {
        id: conversation.id,
        title: conversation.title,
        snoozedUntil: conversation.snoozedUntil,
        reminderType: conversation.reminderType,
      },
    });
  } catch (error) {
    console.error("[Snooze] Error:", error);

    // Handle not found
    if ((error as { code?: string }).code === "P2025") {
      return NextResponse.json(
        { error: "Conversation not found" },
        { status: 404 },
      );
    }

    return NextResponse.json(
      { error: "Failed to snooze conversation" },
      { status: 500 },
    );
  }
}

/**
 * DELETE /api/conversations/[id]/snooze
 *
 * Remove snooze from a conversation, bringing it back to the inbox immediately.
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

    // Handle Matrix room IDs
    let conversationId = id;
    if (id.startsWith("matrix:")) {
      const matrixRoomId = id.replace("matrix:", "");
      const roomMapping = await prisma.matrixRoomMapping.findUnique({
        where: { matrixRoomId },
        select: { conversationId: true },
      });

      if (!roomMapping) {
        return NextResponse.json(
          { error: "Matrix room not synced" },
          { status: 404 },
        );
      }
      conversationId = roomMapping.conversationId;
    }

    // Clear snooze settings
    const conversation = await prisma.conversation.update({
      where: {
        id: conversationId,
        userId: session.user.id,
      },
      data: {
        snoozedUntil: null,
        reminderType: null,
        // Unarchive so it reappears in inbox
        isArchived: false,
      },
      select: {
        id: true,
        title: true,
      },
    });

    console.log("[Snooze] Conversation unsnoozed:", {
      conversationId: conversation.id,
    });

    return NextResponse.json({
      success: true,
      conversation: {
        id: conversation.id,
        title: conversation.title,
        snoozedUntil: null,
        reminderType: null,
      },
    });
  } catch (error) {
    console.error("[Snooze] Unsnooze error:", error);

    if ((error as { code?: string }).code === "P2025") {
      return NextResponse.json(
        { error: "Conversation not found" },
        { status: 404 },
      );
    }

    return NextResponse.json(
      { error: "Failed to unsnooze conversation" },
      { status: 500 },
    );
  }
}

/**
 * GET /api/conversations/[id]/snooze
 *
 * Get snooze status for a conversation.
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

    // Handle Matrix room IDs
    let conversationId = id;
    if (id.startsWith("matrix:")) {
      const matrixRoomId = id.replace("matrix:", "");
      const roomMapping = await prisma.matrixRoomMapping.findUnique({
        where: { matrixRoomId },
        select: { conversationId: true },
      });

      if (!roomMapping) {
        return NextResponse.json({ snoozed: false });
      }
      conversationId = roomMapping.conversationId;
    }

    const conversation = await prisma.conversation.findFirst({
      where: {
        id: conversationId,
        userId: session.user.id,
      },
      select: {
        id: true,
        snoozedUntil: true,
        reminderType: true,
      },
    });

    if (!conversation) {
      return NextResponse.json(
        { error: "Conversation not found" },
        { status: 404 },
      );
    }

    return NextResponse.json({
      snoozed: !!conversation.snoozedUntil,
      snoozedUntil: conversation.snoozedUntil,
      reminderType: conversation.reminderType,
    });
  } catch (error) {
    console.error("[Snooze] Get status error:", error);
    return NextResponse.json(
      { error: "Failed to get snooze status" },
      { status: 500 },
    );
  }
}
