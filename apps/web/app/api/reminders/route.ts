import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";
import { z } from "zod";
import {
  createAutoReminder,
  getPendingReminders,
  getReminderDateFromPreset,
  REMINDER_PRESETS,
} from "@/lib/email/auto-reminders";

const createReminderSchema = z.object({
  conversationId: z.string(),
  messageId: z.string(),
  remindAt: z.string().transform((val) => new Date(val)),
});

const presetSchema = z.object({
  conversationId: z.string(),
  messageId: z.string(),
  preset: z.enum(["2d", "1w", "2w", "1m"] as const),
});

/**
 * POST /api/reminders
 *
 * Create an auto-reminder for a sent message.
 *
 * Body options:
 * 1. Custom time: { conversationId, messageId, remindAt: "2024-01-20T09:00:00Z" }
 * 2. Preset: { conversationId, messageId, preset: "2d" | "1w" | "2w" | "1m" }
 */
export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();

    let conversationId: string;
    let messageId: string;
    let remindAt: Date;

    // Try parsing as preset first, then as custom time
    const presetResult = presetSchema.safeParse(body);
    if (presetResult.success) {
      conversationId = presetResult.data.conversationId;
      messageId = presetResult.data.messageId;
      remindAt = getReminderDateFromPreset(presetResult.data.preset);
    } else {
      const customResult = createReminderSchema.safeParse(body);
      if (!customResult.success) {
        return NextResponse.json(
          { error: "Invalid request", details: customResult.error.errors },
          { status: 400 },
        );
      }
      conversationId = customResult.data.conversationId;
      messageId = customResult.data.messageId;
      remindAt = customResult.data.remindAt;
    }

    // Validate reminder time is in the future
    if (remindAt <= new Date()) {
      return NextResponse.json(
        { error: "Reminder time must be in the future" },
        { status: 400 },
      );
    }

    // Verify conversation ownership
    const conversation = await prisma.conversation.findFirst({
      where: {
        id: conversationId,
        userId: session.user.id,
      },
      select: { id: true },
    });

    if (!conversation) {
      return NextResponse.json(
        { error: "Conversation not found" },
        { status: 404 },
      );
    }

    // Verify message exists in conversation
    const message = await prisma.message.findFirst({
      where: {
        id: messageId,
        conversationId,
        userId: session.user.id,
        direction: "OUTBOUND", // Only allow reminders on sent messages
      },
      select: { id: true },
    });

    if (!message) {
      return NextResponse.json(
        { error: "Message not found or is not an outbound message" },
        { status: 404 },
      );
    }

    const reminder = await createAutoReminder({
      userId: session.user.id,
      conversationId,
      messageId,
      remindAt,
    });

    return NextResponse.json({
      success: true,
      reminder: {
        id: reminder.id,
        conversationId,
        messageId,
        remindAt: reminder.remindAt,
      },
    });
  } catch (error) {
    console.error("[Reminders] Create error:", error);
    return NextResponse.json(
      { error: "Failed to create reminder" },
      { status: 500 },
    );
  }
}

/**
 * GET /api/reminders
 *
 * List all pending reminders for the current user.
 * Query params:
 * - status: Filter by status (PENDING, TRIGGERED, CANCELLED, REPLY_RECEIVED)
 */
export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const statusParam = searchParams.get("status");

    const validStatuses = [
      "PENDING",
      "TRIGGERED",
      "CANCELLED",
      "REPLY_RECEIVED",
    ];
    const status =
      statusParam && validStatuses.includes(statusParam)
        ? (statusParam as
            | "PENDING"
            | "TRIGGERED"
            | "CANCELLED"
            | "REPLY_RECEIVED")
        : undefined;

    if (status === "PENDING" || !status) {
      const reminders = await getPendingReminders(session.user.id);
      return NextResponse.json({
        reminders,
        presets: REMINDER_PRESETS,
      });
    }

    // For other statuses, do a direct query
    const reminders = await prisma.autoReminder.findMany({
      where: {
        userId: session.user.id,
        status,
      },
      include: {
        conversation: {
          select: {
            id: true,
            title: true,
            lastMessageAt: true,
            channel: {
              select: {
                type: true,
                name: true,
              },
            },
          },
        },
      },
      orderBy: {
        remindAt: "desc",
      },
    });

    return NextResponse.json({
      reminders,
      presets: REMINDER_PRESETS,
    });
  } catch (error) {
    console.error("[Reminders] List error:", error);
    return NextResponse.json(
      { error: "Failed to list reminders" },
      { status: 500 },
    );
  }
}
