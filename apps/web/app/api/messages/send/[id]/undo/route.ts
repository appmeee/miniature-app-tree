import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";

/**
 * POST /api/messages/send/[id]/undo
 *
 * Cancel a pending message within the undo window.
 * Only works if the message hasn't been sent yet.
 */
export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;

    // Find the pending message
    const message = await prisma.scheduledMessage.findFirst({
      where: {
        id,
        userId: session.user.id,
      },
    });

    if (!message) {
      return NextResponse.json({ error: "Message not found" }, { status: 404 });
    }

    // Check if still cancelable
    if (message.status !== "PENDING") {
      return NextResponse.json(
        {
          error: "Cannot undo",
          reason:
            message.status === "SENT"
              ? "Message has already been sent"
              : `Message status is ${message.status}`,
        },
        { status: 400 },
      );
    }

    // Check if undo window has expired
    if (message.scheduledAt <= new Date()) {
      return NextResponse.json(
        {
          error: "Cannot undo",
          reason: "Undo window has expired",
        },
        { status: 400 },
      );
    }

    // Cancel the message
    await prisma.scheduledMessage.update({
      where: { id },
      data: { status: "CANCELLED" },
    });

    console.log("[UndoSend] Message cancelled:", { id });

    return NextResponse.json({
      success: true,
      messageId: id,
      status: "cancelled",
    });
  } catch (error) {
    console.error("[UndoSend] Error:", error);
    return NextResponse.json(
      { error: "Failed to undo message" },
      { status: 500 },
    );
  }
}

/**
 * GET /api/messages/send/[id]/undo
 *
 * Check undo status for a message.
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

    const message = await prisma.scheduledMessage.findFirst({
      where: {
        id,
        userId: session.user.id,
      },
      select: {
        id: true,
        status: true,
        scheduledAt: true,
        sentAt: true,
      },
    });

    if (!message) {
      return NextResponse.json({ error: "Message not found" }, { status: 404 });
    }

    const now = new Date();
    const canUndo = message.status === "PENDING" && message.scheduledAt > now;
    const secondsRemaining = canUndo
      ? Math.max(
          0,
          Math.floor((message.scheduledAt.getTime() - now.getTime()) / 1000),
        )
      : 0;

    return NextResponse.json({
      messageId: message.id,
      status: message.status.toLowerCase(),
      canUndo,
      secondsRemaining,
      scheduledAt: message.scheduledAt.toISOString(),
      sentAt: message.sentAt?.toISOString() || null,
    });
  } catch (error) {
    console.error("[UndoSend] Status check error:", error);
    return NextResponse.json(
      { error: "Failed to check undo status" },
      { status: 500 },
    );
  }
}
