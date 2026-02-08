import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";
import {
  createTracker,
  getPerformanceHeaders,
  saveTrackerMetrics,
} from "@/lib/performance/tracker";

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

    // Pagination parameters with validation
    const parsedLimit = parseInt(searchParams.get("limit") || "50", 10);
    const limit = Math.min(
      Math.max(Number.isFinite(parsedLimit) ? parsedLimit : 50, 1),
      100,
    ); // Min 1, Max 100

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
    const formattedConversations = paginatedConversations.map(
      (conv: (typeof paginatedConversations)[number]) => {
        const metadata = conv.metadata as {
          bridgeType?: string;
          matrixRoomId?: string;
          to?: string | string[];
          cc?: string | string[];
        } | null;
        const bridgeType = metadata?.bridgeType?.toLowerCase();
        const channel = bridgeType || conv.channel.type.toLowerCase();

        // Ensure matrixRoomId is in metadata for message sending
        // Use externalId as fallback for older conversations
        const enrichedMetadata = {
          ...metadata,
          matrixRoomId:
            metadata?.matrixRoomId ||
            (conv.channel.type === "MATRIX" ? conv.externalId : undefined),
        };

        // Parse sender name and email from "Name <email@example.com>" format
        const fromRaw = conv.messages[0]?.from || conv.title || "Unknown";
        const parseEmailHeader = (
          header: string,
        ): { name: string; email: string } => {
          // Match "Name <email@domain>" format
          const match = header.match(/^(.+?)\s*<([^>]+)>$/);
          if (match) {
            return {
              name: match[1].trim().replace(/^["']|["']$/g, ""),
              email: match[2].trim(),
            };
          }
          // Check if it's just an email address
          if (header.includes("@")) {
            return { name: header.split("@")[0], email: header };
          }
          return { name: header, email: "" };
        };
        const { name: fromName, email: fromEmail } = parseEmailHeader(fromRaw);

        // Calculate mute status
        const isMuted = conv.mutedUntil && conv.mutedUntil > now;
        const isMutedPermanent =
          conv.mutedUntil &&
          (conv.mutedUntil.getFullYear() >= 9999 ||
            conv.mutedUntil > new Date("2099-12-31"));

        return {
          id: conv.id,
          channel,
          channelName: conv.channel.name,
          from: fromName, // For backwards compatibility
          email: fromEmail, // Sender email address
          subject: conv.title,
          preview: conv.messages[0]?.content || "No messages yet",
          // htmlContent excluded to reduce bandwidth - fetch on demand via /api/messages
          timestamp: conv.messages[0]?.sentAt || conv.createdAt,
          unread: conv._count.messages > 0,
          unreadCount: conv._count.messages,
          isStarred: conv.isStarred,
          isArchived: conv.isArchived,
          // Mute status
          isMuted: !!isMuted,
          mutedUntil: isMutedPermanent ? null : conv.mutedUntil,
          mutedType: conv.mutedType,
          isMutedPermanent: !!isMutedPermanent,
          aiCategory: conv.messages[0]?.aiCategory || null,
          metadata: enrichedMetadata,
          externalId: conv.externalId, // Include for direct access
        };
      },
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
