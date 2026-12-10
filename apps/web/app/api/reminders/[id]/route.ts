import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";
import { z } from "zod";
import {
  cancelAutoReminder,
  updateReminderTime,
  getReminderDateFromPreset,
} from "@/lib/email/auto-reminders";

const updateSchema = z.object({
  remindAt: z.string().transform((val) => new Date(val)),
});

const presetUpdateSchema = z.object({
  preset: z.enum(["2d", "1w", "2w", "1m"] as const),
});

/**
 * GET /api/reminders/[id]
 *
 * Get a specific reminder by ID.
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

    const reminder = await prisma.autoReminder.findFirst({
      where: {
        id,
        userId: session.user.id,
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
    });

    if (!reminder) {
      return NextResponse.json(
        { error: "Reminder not found" },
        { status: 404 },
      );
    }

    return NextResponse.json({ reminder });
  } catch (error) {
    console.error("[Reminders] Get error:", error);
    return NextResponse.json(
      { error: "Failed to get reminder" },
      { status: 500 },
    );
  }
}

/**
 * PATCH /api/reminders/[id]
 *
 * Update a reminder's time.
 *
 * Body options:
 * 1. Custom time: { remindAt: "2024-01-20T09:00:00Z" }
 * 2. Preset: { preset: "2d" | "1w" | "2w" | "1m" }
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

    let remindAt: Date;

    // Try parsing as preset first, then as custom time
    const presetResult = presetUpdateSchema.safeParse(body);
    if (presetResult.success) {
      remindAt = getReminderDateFromPreset(presetResult.data.preset);
    } else {
      const customResult = updateSchema.safeParse(body);
      if (!customResult.success) {
        return NextResponse.json(
          { error: "Invalid request", details: customResult.error.issues },
          { status: 400 },
        );
      }
      remindAt = customResult.data.remindAt;
    }

    // Validate reminder time is in the future
    if (remindAt <= new Date()) {
      return NextResponse.json(
        { error: "Reminder time must be in the future" },
        { status: 400 },
      );
    }

    const updated = await updateReminderTime(id, session.user.id, remindAt);

    if (!updated) {
      return NextResponse.json(
        { error: "Reminder not found or already processed" },
        { status: 404 },
      );
    }

    return NextResponse.json({
      success: true,
      remindAt,
    });
  } catch (error) {
    console.error("[Reminders] Update error:", error);
    return NextResponse.json(
      { error: "Failed to update reminder" },
      { status: 500 },
    );
  }
}

/**
 * DELETE /api/reminders/[id]
 *
 * Cancel a pending reminder.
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

    const cancelled = await cancelAutoReminder(id, session.user.id);

    if (!cancelled) {
      return NextResponse.json(
        { error: "Reminder not found or already processed" },
        { status: 404 },
      );
    }

    return NextResponse.json({
      success: true,
      message: "Reminder cancelled",
    });
  } catch (error) {
    console.error("[Reminders] Cancel error:", error);
    return NextResponse.json(
      { error: "Failed to cancel reminder" },
      { status: 500 },
    );
  }
}
