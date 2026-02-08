import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";
import { getMutedSenders, unmuteSender } from "@/lib/email/mute";
import { z } from "zod";
import { decryptField } from "@/lib/integrations/gmail/gmail-encryption";

/**
 * GET /api/conversations/muted
 *
 * List all muted conversations for the current user.
 * Returns both muted threads and muted senders.
 */
export async function GET(_request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const now = new Date();

    // Get muted conversations (active mutes only)
    const mutedConversations = await prisma.conversation.findMany({
      where: {
        userId: session.user.id,
        mutedUntil: { gt: now },
        mutedType: { not: null },
      },
      select: {
        id: true,
        title: true,
        mutedUntil: true,
        mutedType: true,
        mutedAt: true,
        lastMessageAt: true,
        channel: {
          select: {
            type: true,
            name: true,
          },
        },
        messages: {
          select: {
            id: true,
            content: true,
            from: true,
            sentAt: true,
          },
          orderBy: { sentAt: "desc" },
          take: 1,
        },
      },
      orderBy: { mutedAt: "desc" },
    });

    // Get muted senders
    const mutedSenders = await getMutedSenders(session.user.id);

    // Transform conversations for response (decrypt Gmail fields)
    const conversations = await Promise.all(
      mutedConversations.map(async (conv) => {
        const isGmail = conv.channel.type === "GMAIL";
        const isPermanent =
          conv.mutedUntil &&
          (conv.mutedUntil.getFullYear() >= 9999 ||
            conv.mutedUntil > new Date("2099-12-31"));

        return {
          id: conv.id,
          title: isGmail ? await decryptField(conv.title) : conv.title,
          mutedUntil: isPermanent ? null : conv.mutedUntil,
          mutedType: conv.mutedType,
          mutedAt: conv.mutedAt,
          isPermanent,
          lastMessageAt: conv.lastMessageAt,
          channel: {
            type: conv.channel.type.toLowerCase(),
            name: conv.channel.name,
          },
          lastMessage: conv.messages[0]
            ? {
                id: conv.messages[0].id,
                content: conv.messages[0].content,
                from: isGmail
                  ? await decryptField(conv.messages[0].from)
                  : conv.messages[0].from,
                sentAt: conv.messages[0].sentAt,
              }
            : null,
        };
      }),
    );

    // Single-pass categorization by mute type and expiration
    const weekFromNow = new Date();
    weekFromNow.setDate(weekFromNow.getDate() + 7);

    const threadMutes: typeof conversations = [];
    const senderMutes: typeof conversations = [];
    const grouped = {
      temporary: [] as typeof conversations,
      permanent: [] as typeof conversations,
      expiringThisWeek: [] as typeof conversations,
    };

    for (const c of conversations) {
      if (c.mutedType === "SENDER") {
        senderMutes.push(c);
      } else if (c.mutedType === "THREAD") {
        threadMutes.push(c);
        if (c.isPermanent) {
          grouped.permanent.push(c);
        } else if (c.mutedUntil) {
          grouped.temporary.push(c);
          if (new Date(c.mutedUntil) <= weekFromNow) {
            grouped.expiringThisWeek.push(c);
          }
        }
      }
    }

    return NextResponse.json({
      conversations,
      mutedSenders,
      grouped,
      stats: {
        totalMuted: conversations.length,
        threadMutes: threadMutes.length,
        senderMutes: senderMutes.length,
        mutedSendersCount: mutedSenders.length,
      },
    });
  } catch (error) {
    console.error("[Muted] List error:", error);
    return NextResponse.json(
      { error: "Failed to list muted conversations" },
      { status: 500 },
    );
  }
}

const unmuteSenderSchema = z.object({
  senderEmail: z.string().email().optional(),
  senderHandle: z.string().optional(),
  senderPlatform: z.string().optional(),
});

/**
 * DELETE /api/conversations/muted
 *
 * Unmute a sender (removes sender from muted list and unmutes all their conversations).
 * Body: { senderEmail: string } or { senderHandle: string, senderPlatform: string }
 */
export async function DELETE(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const result = unmuteSenderSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        { error: "Invalid request", details: result.error.errors },
        { status: 400 },
      );
    }

    const { senderEmail, senderHandle, senderPlatform } = result.data;

    if (!senderEmail && !(senderHandle && senderPlatform)) {
      return NextResponse.json(
        { error: "Either senderEmail or senderHandle+senderPlatform required" },
        { status: 400 },
      );
    }

    const unmuteResult = await unmuteSender(
      session.user.id,
      senderEmail,
      senderHandle,
      senderPlatform,
    );

    console.log("[Muted] Sender unmuted:", {
      senderEmail,
      senderHandle,
      senderPlatform,
      unmuteCount: unmuteResult.unmuteCount,
    });

    return NextResponse.json({
      success: true,
      unmuteCount: unmuteResult.unmuteCount,
    });
  } catch (error) {
    console.error("[Muted] Unmute sender error:", error);
    return NextResponse.json(
      { error: "Failed to unmute sender" },
      { status: 500 },
    );
  }
}
