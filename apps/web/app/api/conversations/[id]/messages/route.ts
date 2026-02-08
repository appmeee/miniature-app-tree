import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";
import {
  decryptField,
  decryptJsonField,
} from "@/lib/integrations/gmail/gmail-encryption";

// Get all messages in a conversation (for threaded email view)
// Note: This endpoint is designed for full email viewing where htmlContent is needed
// For bandwidth-sensitive use cases, use /api/messages with includeHtml=false
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id: conversationId } = await params;
    const { searchParams } = new URL(request.url);
    // Default to true for this endpoint (email reader needs HTML)
    // Pass includeHtml=false to exclude for bandwidth optimization
    const includeHtml = searchParams.get("includeHtml") !== "false";

    // First verify the conversation belongs to this user
    const conversation = await prisma.conversation.findFirst({
      where: {
        id: conversationId,
        userId: session.user.id,
      },
      select: {
        id: true,
        title: true,
        externalId: true,
        channel: {
          select: {
            type: true,
          },
        },
      },
    });

    if (!conversation) {
      return NextResponse.json(
        { error: "Conversation not found" },
        { status: 404 },
      );
    }

    // Fetch all messages in this conversation, ordered by date (oldest first for threading)
    const messages = await prisma.message.findMany({
      where: {
        conversationId,
      },
      orderBy: {
        sentAt: "asc", // Oldest first for thread view
      },
      select: {
        id: true,
        externalId: true,
        from: true,
        content: true,
        // htmlContent can be 100-500KB per email - only include when needed for rendering
        htmlContent: includeHtml,
        sentAt: true,
        isRead: true,
        direction: true,
        metadata: true,
      },
    });

    const isGmail = conversation.channel.type === "GMAIL";

    const parseEmailHeader = (
      header: string,
    ): { name: string; email: string } => {
      const match = header.match(/^(.+?)\s*<([^>]+)>$/);
      if (match) {
        return {
          name: match[1].trim().replace(/^["']|["']$/g, ""),
          email: match[2].trim(),
        };
      }
      if (header.includes("@")) {
        return { name: header.split("@")[0], email: header };
      }
      return { name: header, email: "" };
    };

    // Decrypt Gmail fields; non-Gmail passes through unchanged
    const formattedMessages = await Promise.all(
      messages.map(async (msg) => {
        const fromRaw = isGmail
          ? await decryptField(msg.from || "Unknown")
          : msg.from || "Unknown";

        const { name: fromName, email: fromEmail } =
          parseEmailHeader(fromRaw);

        type MsgMetadata = {
          to?: string[] | string;
          cc?: string[] | string;
          [key: string]: unknown;
        };
        const metadata: MsgMetadata | null = isGmail
          ? await decryptJsonField<MsgMetadata>(msg.metadata)
          : (msg.metadata as MsgMetadata | null);

        return {
          id: msg.id,
          externalId: msg.externalId,
          from: {
            name: fromName,
            email: fromEmail,
          },
          to: metadata?.to as string[] | undefined,
          cc: metadata?.cc as string[] | undefined,
          content: msg.content,
          ...(includeHtml && { htmlContent: msg.htmlContent }),
          timestamp: msg.sentAt,
          isRead: msg.isRead,
          direction: msg.direction,
        };
      }),
    );

    // Decrypt conversation title for Gmail
    const subject = isGmail
      ? await decryptField(conversation.title)
      : conversation.title;

    return NextResponse.json({
      conversationId,
      threadId: conversation.externalId,
      subject,
      messageCount: formattedMessages.length,
      messages: formattedMessages,
    });
  } catch (error) {
    console.error("Get conversation messages error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
