import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";
import { z } from "zod";

// GET - List all Matrix room mappings for the current user
export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Find the user's Matrix channel
    const matrixChannel = await prisma.channel.findFirst({
      where: { userId: session.user.id, type: "MATRIX" },
    });

    if (!matrixChannel) {
      return NextResponse.json({ rooms: [] });
    }

    // Get all conversations for the Matrix channel with their room mappings
    const conversations = await prisma.conversation.findMany({
      where: {
        channelId: matrixChannel.id,
        userId: session.user.id,
      },
      include: {
        matrixRoomMapping: true,
      },
    });

    const rooms = conversations
      .filter((c) => c.matrixRoomMapping)
      .map((c) => ({
        conversationId: c.id,
        matrixRoomId: c.matrixRoomMapping!.matrixRoomId,
        title: c.title,
        bridgeType: c.matrixRoomMapping!.bridgeType,
        externalId: c.externalId,
        createdAt: c.createdAt,
        lastMessageAt: c.lastMessageAt,
      }));

    return NextResponse.json({ rooms });
  } catch (error) {
    console.error("[Matrix Rooms] Error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}

// DELETE - Clean up stale room mappings
// Body: { roomIds: string[] } - Matrix room IDs to delete
const deleteSchema = z.object({
  roomIds: z.array(z.string()),
});

export async function DELETE(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { roomIds } = deleteSchema.parse(body);

    if (roomIds.length === 0) {
      return NextResponse.json({ deleted: 0 });
    }

    // Find the user's Matrix channel to ensure we only delete their rooms
    const matrixChannel = await prisma.channel.findFirst({
      where: { userId: session.user.id, type: "MATRIX" },
    });

    if (!matrixChannel) {
      return NextResponse.json({ deleted: 0 });
    }

    // Get the room mappings and their conversations
    const mappings = await prisma.matrixRoomMapping.findMany({
      where: { matrixRoomId: { in: roomIds } },
      include: {
        conversation: {
          select: { id: true, userId: true, channelId: true },
        },
      },
    });

    // Filter to only mappings belonging to this user
    const userMappings = mappings.filter(
      (m) =>
        m.conversation.userId === session.user.id &&
        m.conversation.channelId === matrixChannel.id,
    );

    if (userMappings.length === 0) {
      return NextResponse.json({ deleted: 0 });
    }

    const conversationIds = userMappings.map((m) => m.conversationId);
    const mappingIds = userMappings.map((m) => m.id);

    // Delete in transaction: messages, event syncs, room mappings, then conversations
    await prisma.$transaction(async (tx) => {
      // First, delete MatrixEventSync records for messages in these conversations
      await tx.matrixEventSync.deleteMany({
        where: {
          message: { conversationId: { in: conversationIds } },
        },
      });

      // Delete messages
      await tx.message.deleteMany({
        where: { conversationId: { in: conversationIds } },
      });

      // Delete room mappings
      await tx.matrixRoomMapping.deleteMany({
        where: { id: { in: mappingIds } },
      });

      // Delete conversations
      await tx.conversation.deleteMany({
        where: { id: { in: conversationIds } },
      });
    });

    console.log(
      `[Matrix Rooms] Deleted ${userMappings.length} stale room mappings for user ${session.user.id}`,
    );

    return NextResponse.json({
      deleted: userMappings.length,
      deletedRoomIds: userMappings.map((m) => m.matrixRoomId),
    });
  } catch (error) {
    console.error("[Matrix Rooms] Delete error:", error);
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Invalid request data", details: error.errors },
        { status: 400 },
      );
    }
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
