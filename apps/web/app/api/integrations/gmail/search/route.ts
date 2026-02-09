import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";
import { ChannelType } from "@prisma/client";
import { GmailClient } from "@/lib/integrations/gmail/client";
import {
  decryptField,
  decryptJsonField,
} from "@/lib/integrations/gmail/gmail-encryption";

export async function GET(request: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const query = searchParams.get("q")?.trim();
    const limit = Math.min(
      Math.max(parseInt(searchParams.get("limit") || "10"), 1),
      25,
    );

    if (!query || query.length > 500) {
      return NextResponse.json({ results: [] });
    }

    // Verify Gmail is connected
    const channel = await prisma.channel.findFirst({
      where: {
        userId: session.user.id,
        type: ChannelType.GMAIL,
        isActive: true,
      },
      select: { id: true },
    });

    if (!channel) {
      return NextResponse.json({ results: [] });
    }

    // Search Gmail API for matching message IDs
    const gmailClient = new GmailClient(session.user.id);
    const gmailResults = await gmailClient.listMessageIds(query, limit);

    if (gmailResults.length === 0) {
      return NextResponse.json({ results: [] });
    }

    // Look up matched messages in DB by externalId
    const messageIds = gmailResults.map((r) => r.id);
    const messages = await prisma.message.findMany({
      where: {
        conversation: {
          channel: {
            userId: session.user.id,
            type: ChannelType.GMAIL,
          },
        },
        externalId: { in: messageIds },
      },
      include: {
        conversation: {
          select: { id: true, title: true, externalId: true },
        },
      },
      orderBy: { createdAt: "desc" },
      take: limit,
    });

    // Decrypt and format results
    const results = await Promise.all(
      messages.map(async (msg) => {
        const from = await decryptField(msg.from || "");
        const subject = await decryptField(msg.conversation.title || "");
        const snippet = await decryptField(msg.content || "");
        const metadata = await decryptJsonField(msg.metadata);
        const metaSubject =
          metadata && typeof metadata === "object" && "subject" in metadata
            ? (metadata as Record<string, unknown>).subject
            : null;

        return {
          id: msg.id,
          conversationId: msg.conversationId,
          from,
          subject: (metaSubject as string) || subject || "No Subject",
          snippet,
          timestamp: msg.createdAt,
        };
      }),
    );

    return NextResponse.json({ results });
  } catch (error) {
    console.error("[Gmail Search] Error:", error);
    return NextResponse.json(
      { error: "Failed to search" },
      { status: 500 },
    );
  }
}
