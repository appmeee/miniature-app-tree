import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";
import {
  createTracker,
  getPerformanceHeaders,
  saveTrackerMetrics,
} from "@/lib/performance/tracker";
import { z } from "zod";

const updateSchema = z.object({
  isStarred: z.boolean().optional(),
  isArchived: z.boolean().optional(),
  isRead: z.boolean().optional(),
});

// Get a single conversation by ID - much faster than fetching all
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const perf = createTracker();

  try {
    const session = await perf.timeAsync("auth", "api", () => auth());
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;

    // Handle Matrix room IDs
    let conversationId = id;
    if (id.startsWith("matrix:")) {
      const matrixRoomId = id.replace("matrix:", "");
      const roomMapping = await perf.timeAsync(
        "db.matrixRoomMapping.findUnique",
        "db",
        () =>
          prisma.matrixRoomMapping.findUnique({
            where: { matrixRoomId },
            select: { conversationId: true },
          }),
      );
      if (!roomMapping) {
        // Matrix room not synced - return minimal data
        return NextResponse.json({
          conversation: {
            id,
            title: "Matrix Room",
            channel: { type: "matrix", name: "Matrix" },
            metadata: { matrixRoomId },
          },
        });
      }
      conversationId = roomMapping.conversationId;
    }

    // Fetch single conversation with minimal data needed
    const conversation = await perf.timeAsync(
      "db.conversation.findFirst",
      "db",
      () =>
        prisma.conversation.findFirst({
          where: {
            id: conversationId,
            userId: session.user.id,
          },
          select: {
            id: true,
            title: true,
            externalId: true,
            metadata: true,
            channel: {
              select: {
                type: true,
                name: true,
              },
            },
          },
        }),
    );

    if (!conversation) {
      return NextResponse.json(
        { error: "Conversation not found" },
        { status: 404 },
      );
    }

    perf.printReport(`GET /api/conversations/${id}`);

    // Save metrics to database (async, don't await)
    saveTrackerMetrics(perf, {
      endpoint: "/api/conversations/[id]",
      method: "GET",
      statusCode: 200,
      userId: session.user.id,
    });

    // Ensure matrixRoomId is in metadata for Matrix channels (for message sending)
    const metadata = conversation.metadata as { matrixRoomId?: string } | null;
    const enrichedMetadata = {
      ...metadata,
      matrixRoomId:
        metadata?.matrixRoomId ||
        (conversation.channel.type === "MATRIX"
          ? conversation.externalId
          : undefined),
    };

    return NextResponse.json(
      {
        conversation: {
          id: conversation.id,
          title: conversation.title,
          channel: {
            type: conversation.channel.type.toLowerCase(),
            name: conversation.channel.name,
          },
          metadata: enrichedMetadata,
          externalId: conversation.externalId,
        },
      },
      { headers: getPerformanceHeaders(perf) },
    );
  } catch (error) {
    console.error("Single conversation API error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}

// Update conversation (star, archive, mark read)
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

    const updates = result.data;

    // Handle Matrix room IDs (format: "matrix:!roomId:server")
    let conversationId = id;
    if (id.startsWith("matrix:")) {
      const matrixRoomId = id.replace("matrix:", "");
      const roomMapping = await prisma.matrixRoomMapping.findUnique({
        where: { matrixRoomId },
        select: { conversationId: true },
      });

      if (!roomMapping) {
        // Matrix room not synced to database - can't persist preferences yet
        // Just return success (UI will show the change until refresh)
        return NextResponse.json({ success: true, persisted: false });
      }
      conversationId = roomMapping.conversationId;
    }

    // Update the conversation
    const conversation = await prisma.conversation.update({
      where: {
        id: conversationId,
        userId: session.user.id, // Ensure user owns the conversation
      },
      data: updates,
      select: {
        id: true,
        isStarred: true,
        isArchived: true,
        isRead: true,
        channel: {
          select: {
            type: true,
          },
        },
        messages:
          updates.isRead !== undefined
            ? {
                where: { isRead: !updates.isRead },
                select: { id: true, externalId: true },
                take: 100, // Limit to prevent huge queries
              }
            : undefined,
      },
    });

    // If marking as read/unread and this is a Gmail conversation, sync with Gmail
    let gmailSynced = false;
    if (updates.isRead !== undefined && conversation.channel.type === "GMAIL") {
      const { GmailClient } = await import("@/lib/integrations/gmail/client");
      const gmailClient = new GmailClient(session.user.id);

      try {
        // Also update all messages in the conversation
        if (conversation.messages && conversation.messages.length > 0) {
          await prisma.message.updateMany({
            where: {
              conversationId,
              isRead: !updates.isRead,
            },
            data: { isRead: updates.isRead },
          });

          // Sync each message with Gmail (parallel)
          const isReadValue = updates.isRead as boolean; // Narrowed by the if check above
          await Promise.all(
            conversation.messages
              .filter((msg) => msg.externalId)
              .map((msg) =>
                gmailClient
                  .setReadStatus(msg.externalId!, isReadValue)
                  .catch((err) => {
                    console.error(
                      `Failed to update Gmail read status for ${msg.externalId}:`,
                      err,
                    );
                  }),
              ),
          );
          gmailSynced = true;
        }
      } catch (error) {
        console.error("[Gmail] Failed to sync read status:", error);
        // Don't fail the request - local update succeeded
      }
    }

    return NextResponse.json({
      success: true,
      persisted: true,
      conversation: {
        id: conversation.id,
        isStarred: conversation.isStarred,
        isArchived: conversation.isArchived,
        isRead: conversation.isRead,
      },
      gmailSynced,
    });
  } catch (error) {
    console.error("Update conversation error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
