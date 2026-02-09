import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";
import { decryptField } from "@/lib/integrations/gmail/gmail-encryption";

export async function GET(request: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const query = searchParams.get("q")?.trim() || "";
    const channel = searchParams.get("channel") || "all";
    const dateRange = searchParams.get("dateRange") || "all";
    const hasAttachment = searchParams.get("hasAttachment") === "true";
    const limit = Math.min(parseInt(searchParams.get("limit") || "50"), 100);

    if (!query) {
      return NextResponse.json({
        messages: [],
        conversations: [],
        contacts: [],
      });
    }

    // Build date filter
    let dateFilter: Date | undefined;
    const now = new Date();
    switch (dateRange) {
      case "today":
        dateFilter = new Date(now.setHours(0, 0, 0, 0));
        break;
      case "week":
        dateFilter = new Date(now.setDate(now.getDate() - 7));
        break;
      case "month":
        dateFilter = new Date(now.setMonth(now.getMonth() - 1));
        break;
    }

    // The query can be a phone number like +1234567890 or 1234567890
    const isPhoneNumber = /^[\d+\-\s()]+$/.test(query.replace(/\s/g, ""));

    // Run all three search queries in parallel for better performance
    const [messages, conversations, contacts] = await Promise.all([
      // Search messages - supports phone numbers, names, and content
      prisma.message.findMany({
        where: {
          conversation: {
            channel: {
              userId: session.user.id,
              ...(channel !== "all" && { type: channel.toUpperCase() as any }),
            },
          },
          OR: [
            // Search in message content
            { content: { contains: query, mode: "insensitive" } },
            // Search in sender name/email
            { from: { contains: query, mode: "insensitive" } },
            // Search in conversation title (includes phone numbers)
            {
              conversation: {
                OR: [
                  { title: { contains: query, mode: "insensitive" } },
                  // For phone number search, also check externalId which often contains the number
                  ...(isPhoneNumber
                    ? [
                        {
                          externalId: {
                            contains: query.replace(/[\s\-()]/g, ""),
                            mode: "insensitive" as const,
                          },
                        },
                      ]
                    : []),
                ],
              },
            },
          ],
          ...(dateFilter && { createdAt: { gte: dateFilter } }),
          ...(hasAttachment && { attachments: { gt: 0 } }),
        },
        include: {
          conversation: {
            include: {
              channel: { select: { id: true, type: true, name: true } },
            },
          },
        },
        orderBy: { createdAt: "desc" },
        take: limit,
      }),

      // Search conversations - supports phone numbers in title
      prisma.conversation.findMany({
        where: {
          channel: {
            userId: session.user.id,
            ...(channel !== "all" && { type: channel.toUpperCase() as any }),
          },
          OR: [
            { title: { contains: query, mode: "insensitive" } },
            // Search by external ID (phone numbers for iMessage)
            ...(isPhoneNumber
              ? [
                  {
                    externalId: {
                      contains: query.replace(/[\s\-()]/g, ""),
                      mode: "insensitive" as const,
                    },
                  },
                ]
              : []),
          ],
        },
        include: {
          channel: { select: { id: true, type: true, name: true } },
          _count: {
            select: { messages: true },
          },
        },
        orderBy: { updatedAt: "desc" },
        take: limit,
      }),

      // Search contacts
      prisma.contact.findMany({
        where: {
          userId: session.user.id,
          OR: [
            { name: { contains: query, mode: "insensitive" } },
            { email: { contains: query, mode: "insensitive" } },
            // Note: Phone numbers are stored in metadata JSON, searched via conversations
          ],
        },
        orderBy: { name: "asc" },
        take: limit,
      }),
    ]);

    // Transform results for the frontend (decrypt Gmail fields)
    const formattedMessages = await Promise.all(
      messages.map(async (msg) => {
        const isGmail = msg.conversation.channel.type === "GMAIL";
        const author = isGmail
          ? await decryptField(msg.from || "Unknown")
          : msg.from || "Unknown";
        const channelName = isGmail
          ? await decryptField(
              msg.conversation.title ||
                msg.conversation.channel.name ||
                "Unknown",
            )
          : msg.conversation.title ||
            msg.conversation.channel.name ||
            "Unknown";
        return {
          id: msg.id,
          content: msg.content,
          author,
          channel: msg.conversation.channel.type.toLowerCase(),
          channelName,
          conversationId: msg.conversationId,
          timestamp: msg.createdAt,
          hasAttachment:
            typeof msg.attachments === "number" && msg.attachments > 0,
        };
      }),
    );

    const formattedConversations = await Promise.all(
      conversations.map(async (conv) => {
        const isGmail = conv.channel.type === "GMAIL";
        const title = isGmail
          ? await decryptField(conv.title || "Untitled")
          : conv.title || "Untitled";
        return {
          id: conv.id,
          title,
          platform: conv.channel.type.toLowerCase(),
          description: `${conv._count.messages} messages`,
          lastActivity: conv.updatedAt,
          externalId: conv.externalId,
        };
      }),
    );

    const formattedContacts = contacts.map((contact) => {
      // Extract phone from metadata if available
      const metadata = contact.metadata as { phone?: string } | null;
      const phone = metadata?.phone;
      return {
        id: contact.id,
        name: contact.name || contact.email || phone || "Unknown",
        email: contact.email,
        phone,
        avatar: contact.avatarUrl,
        lastActive: contact.updatedAt,
      };
    });

    return NextResponse.json({
      messages: formattedMessages,
      conversations: formattedConversations,
      contacts: formattedContacts,
      query,
      totalResults:
        formattedMessages.length +
        formattedConversations.length +
        formattedContacts.length,
    });
  } catch (error) {
    console.error("[Search API] Error:", error);
    return NextResponse.json({ error: "Failed to search" }, { status: 500 });
  }
}
