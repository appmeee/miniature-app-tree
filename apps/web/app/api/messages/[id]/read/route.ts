import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";
import { z } from "zod";
import { GmailClient } from "@/lib/integrations/gmail/client";
import { ChannelType } from "@prisma/client";

const updateSchema = z.object({
  isRead: z.boolean(),
});

/**
 * PATCH /api/messages/[id]/read
 *
 * Toggle read/unread status for a message.
 * For Gmail messages, also syncs the UNREAD label with Gmail.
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
    const result = updateSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        { error: result.error.message },
        { status: 400 },
      );
    }

    const { isRead } = result.data;

    // Get the message with its channel info
    const message = await prisma.message.findFirst({
      where: {
        id,
        userId: session.user.id,
      },
      select: {
        id: true,
        externalId: true,
        conversationId: true,
        channel: {
          select: {
            id: true,
            type: true,
          },
        },
      },
    });

    if (!message) {
      return NextResponse.json({ error: "Message not found" }, { status: 404 });
    }

    // Update local message read status
    await prisma.message.update({
      where: { id },
      data: { isRead },
    });

    // Also update the conversation's isRead status
    // For marking unread, we set the conversation to unread
    // For marking read, we check if all messages in the conversation are read
    if (!isRead) {
      // Marking as unread - set conversation to unread
      await prisma.conversation.update({
        where: { id: message.conversationId },
        data: { isRead: false },
      });
    } else {
      // Marking as read - check if all messages are read
      const unreadCount = await prisma.message.count({
        where: {
          conversationId: message.conversationId,
          isRead: false,
          id: { not: id }, // Exclude current message (already updated)
        },
      });

      if (unreadCount === 0) {
        await prisma.conversation.update({
          where: { id: message.conversationId },
          data: { isRead: true },
        });
      }
    }

    // Sync with Gmail if this is a Gmail message
    let gmailSynced = false;
    if (message.channel.type === ChannelType.GMAIL && message.externalId) {
      try {
        const gmailClient = new GmailClient(session.user.id);
        await gmailClient.setReadStatus(message.externalId, isRead);
        gmailSynced = true;
      } catch (error) {
        console.error("[Gmail] Failed to sync read status:", error);
        // Don't fail the request - local update succeeded
      }
    }

    return NextResponse.json({
      success: true,
      message: {
        id: message.id,
        isRead,
      },
      gmailSynced,
    });
  } catch (error) {
    console.error("Update message read status error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
