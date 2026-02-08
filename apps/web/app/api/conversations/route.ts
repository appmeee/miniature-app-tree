import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";
import { ChannelType } from "@prisma/client";
import {
  createTracker,
  getPerformanceHeaders,
  saveTrackerMetrics,
} from "@/lib/performance/tracker";
import {
  decryptField,
  decryptJsonField,
} from "@/lib/integrations/gmail/gmail-encryption";

// Get all conversations for inbox view
export async function GET(request: NextRequest) {
  const perf = createTracker();

  try {
    // Time auth check
    const session = await perf.timeAsync("auth", "api", () => auth());
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Check if we should include muted conversations
    const { searchParams } = new URL(request.url);
    const includeMuted = searchParams.get("includeMuted") === "true";

    // Optional channel type filter (e.g., ?channelType=GMAIL)
    const channelTypeParam = searchParams.get("channelType");
    const channelType =
      channelTypeParam && channelTypeParam in ChannelType
        ? (channelTypeParam as ChannelType)
        : null;

    // Pagination parameters with validation
    const parsedLimit = parseInt(searchParams.get("limit") || "50", 10);
    const limit = Math.max(Number.isFinite(parsedLimit) ? parsedLimit : 50, 1);

    const cursor = searchParams.get("cursor"); // lastMessageAt cursor for pagination

    // Validate cursor is a valid ISO date string
    let cursorDate: Date | null = null;
    if (cursor) {
      cursorDate = new Date(cursor);
      if (isNaN(cursorDate.getTime())) {
        return NextResponse.json(
          { error: "Invalid cursor format. Must be a valid ISO date string." },
          { status: 400 },
        );
      }
    }

    const now = new Date();

    // Time database query
    const conversations = await perf.timeAsync(
      "db.conversations.findMany",
      "db",
      () =>
        prisma.conversation.findMany({
          where: {
            userId: session.user.id,
            channel: {
              isActive: true,
              ...(channelType ? { type: channelType } : {}),
            },
            // Cursor-based pagination: get conversations older than cursor
            ...(cursorDate ? { lastMessageAt: { lt: cursorDate } } : {}),
            // Exclude muted conversations unless explicitly requested
            ...(includeMuted
              ? {}
              : {
                  OR: [{ mutedUntil: null }, { mutedUntil: { lte: now } }],
                }),
          },
          take: limit + 1, // Fetch one extra to check if there are more
          select: {
            id: true,
            title: true,
            externalId: true, // Include for Matrix room ID fallback
            metadata: true,
            createdAt: true,
            isStarred: true,
            isArchived: true,
            lastMessageAt: true, // Used for cursor-based pagination
            // Mute fields
            mutedUntil: true,
            mutedType: true,
            mutedAt: true,
            channel: {
              select: {
                id: true,
                type: true,
                name: true,
              },
            },
            messages: {
              take: 1,
              orderBy: { sentAt: "desc" },
              select: {
                id: true,
                from: true,
                content: true,
                // NOTE: htmlContent intentionally excluded to reduce response size
                // Email HTML can be 100KB-500KB per message, causing massive egress
                // Use content (plain text) for previews, fetch htmlContent on demand
                sentAt: true,
                isRead: true,
                direction: true,
                aiCategory: true,
              },
            },
            _count: {
              select: {
                messages: {
                  where: { isRead: false },
                },
              },
            },
          },
          orderBy: {
            lastMessageAt: "desc",
          },
        }),
      { userId: session.user.id },
    );

    // Check if there are more results (we fetched limit + 1)
    const hasMore = conversations.length > limit;
    const paginatedConversations = hasMore
      ? conversations.slice(0, limit)
      : conversations;

    // Time formatting
    const endFormat = perf.start("format.conversations", "api");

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

    const formattedConversations = await Promise.all(
      paginatedConversations.map(
        async (conv: (typeof paginatedConversations)[number]) => {
          const isGmail = conv.channel.type === "GMAIL";

          // Decrypt Gmail fields; non-Gmail passes through unchanged
          const title = isGmail
            ? await decryptField(conv.title)
            : conv.title;
          const msgFrom = conv.messages[0]?.from
            ? isGmail
              ? await decryptField(conv.messages[0].from)
              : conv.messages[0].from
            : null;

          type ConvMetadata = {
            bridgeType?: string;
            matrixRoomId?: string;
            to?: string | string[];
            cc?: string | string[];
          };
          const metadata: ConvMetadata | null = isGmail
            ? await decryptJsonField<ConvMetadata>(conv.metadata)
            : (conv.metadata as ConvMetadata | null);

          const bridgeType = metadata?.bridgeType?.toLowerCase();
          const channel = bridgeType || conv.channel.type.toLowerCase();

          const enrichedMetadata = {
            ...metadata,
            matrixRoomId:
              metadata?.matrixRoomId ||
              (conv.channel.type === "MATRIX" ? conv.externalId : undefined),
          };

          const fromRaw = msgFrom || title || "Unknown";
          const { name: fromName, email: fromEmail } =
            parseEmailHeader(fromRaw);

          const isMuted = conv.mutedUntil && conv.mutedUntil > now;
          const isMutedPermanent =
            conv.mutedUntil &&
            (conv.mutedUntil.getFullYear() >= 9999 ||
              conv.mutedUntil > new Date("2099-12-31"));

          return {
            id: conv.id,
            channel,
            channelName: conv.channel.name,
            from: fromName,
            email: fromEmail,
            subject: title,
            preview: conv.messages[0]?.content
              ? isGmail
                ? await decryptField(conv.messages[0].content)
                : conv.messages[0].content
              : "No messages yet",
            timestamp: conv.messages[0]?.sentAt || conv.createdAt,
            unread: conv._count.messages > 0,
            unreadCount: conv._count.messages,
            isStarred: conv.isStarred,
            isArchived: conv.isArchived,
            isMuted: !!isMuted,
            mutedUntil: isMutedPermanent ? null : conv.mutedUntil,
            mutedType: conv.mutedType,
            isMutedPermanent: !!isMutedPermanent,
            aiCategory: conv.messages[0]?.aiCategory || null,
            metadata: enrichedMetadata,
            externalId: conv.externalId,
          };
        },
      ),
    );
    endFormat();

    // Print performance report
    perf.printReport("GET /api/conversations");

    // Save metrics to database (async, don't await)
    saveTrackerMetrics(perf, {
      endpoint: "/api/conversations",
      method: "GET",
      statusCode: 200,
      userId: session.user.id,
      responseSize: JSON.stringify(formattedConversations).length,
    });

    // Get next cursor for pagination (use lastMessageAt to match filter field)
    const nextCursor =
      hasMore && paginatedConversations.length > 0
        ? paginatedConversations[
            paginatedConversations.length - 1
          ].lastMessageAt?.toISOString()
        : null;

    return NextResponse.json(
      {
        conversations: formattedConversations,
        pagination: {
          hasMore,
          nextCursor,
          limit,
        },
      },
      { headers: getPerformanceHeaders(perf) },
    );
  } catch (error) {
    console.error("Conversations API error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
