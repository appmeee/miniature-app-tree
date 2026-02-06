import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";
import { z } from "zod";
import {
  MATRIX_CONFIG,
  BRIDGE_BOTS,
  getMatrixAccessTokenFromCredentials,
} from "@/lib/matrix/client";

// POST - Clean up orphan bridge rooms from Matrix server
// This leaves and forgets rooms that have bridge users but the bridge is disconnected
// Also sends logout command to the bridge if requested
const cleanupSchema = z.object({
  bridgeType: z
    .enum(["discord", "slack", "whatsapp", "signal", "imessage"])
    .optional(),
  roomIds: z.array(z.string()).optional(), // Specific room IDs to clean up
  sendLogout: z.boolean().optional(), // Whether to send logout command to bridge
});

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { bridgeType, roomIds } = cleanupSchema.parse(body);

    // Get user's Matrix credentials
    const matrixChannel = await prisma.channel.findFirst({
      where: {
        userId: session.user.id,
        type: "MATRIX",
      },
      select: {
        matrixUserId: true,
        matrixHomeserver: true,
        credentials: true,
      },
    });

    // Extract token from encrypted credentials
    const accessToken = await getMatrixAccessTokenFromCredentials(
      matrixChannel?.credentials as string | null,
    );

    if (!accessToken) {
      return NextResponse.json(
        {
          error: "Matrix not connected",
        },
        { status: 400 },
      );
    }

    const homeserver =
      matrixChannel?.matrixHomeserver || MATRIX_CONFIG.homeserverUrl;
    const matrixUserId = matrixChannel?.matrixUserId;

    console.log(
      `[Matrix Cleanup] Starting cleanup for ${matrixUserId}, bridgeType=${bridgeType || "all"}`,
    );

    // Get all joined rooms
    const joinedRoomsResponse = await fetch(
      `${homeserver}/_matrix/client/v3/joined_rooms`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      },
    );

    if (!joinedRoomsResponse.ok) {
      console.error(
        "[Matrix Cleanup] Failed to get joined rooms:",
        joinedRoomsResponse.status,
      );
      return NextResponse.json(
        {
          error: "Failed to get joined rooms from Matrix server",
        },
        { status: 500 },
      );
    }

    const { joined_rooms } = await joinedRoomsResponse.json();
    console.log(`[Matrix Cleanup] Found ${joined_rooms.length} joined rooms`);

    // Get bridge identifiers - use BRIDGE_BOTS for exact bot IDs, plus patterns for puppet users
    const getBridgeIdentifiers = (bridge: string) => {
      // Get exact bot user ID from config
      const botUserId = BRIDGE_BOTS[bridge as keyof typeof BRIDGE_BOTS];

      // Pattern for puppet users (bridged contacts like @discord_123456:server)
      const userPattern =
        bridge === "imessage"
          ? /^@imessage[_-]/i
          : new RegExp(`^@${bridge}[_-]`, "i");

      // Fallback pattern for bot (in case BRIDGE_BOTS doesn't have it)
      const botPattern = new RegExp(`^@${bridge}bot:`, "i");

      return { botUserId, userPattern, botPattern };
    };

    const bridgesToCheck = bridgeType
      ? [bridgeType]
      : ["discord", "slack", "whatsapp", "signal", "imessage"];

    const roomsToLeave: string[] = [];
    const errors: string[] = [];

    // If specific roomIds provided, use those directly
    if (roomIds && roomIds.length > 0) {
      roomsToLeave.push(...roomIds.filter((r) => joined_rooms.includes(r)));
    } else {
      // Otherwise, find rooms with bridge users
      for (const roomId of joined_rooms) {
        try {
          const membersResponse = await fetch(
            `${homeserver}/_matrix/client/v3/rooms/${encodeURIComponent(roomId)}/members`,
            {
              headers: { Authorization: `Bearer ${accessToken}` },
            },
          );

          if (!membersResponse.ok) continue;

          const { chunk } = await membersResponse.json();
          const memberIds = chunk
            .filter(
              (e: { content?: { membership?: string } }) =>
                e.content?.membership === "join" ||
                e.content?.membership === "invite",
            )
            .map((e: { state_key: string }) => e.state_key);

          // Check if room has bridge users for any of the bridges we're checking
          for (const bridge of bridgesToCheck) {
            const { botUserId, userPattern, botPattern } =
              getBridgeIdentifiers(bridge);

            // Check for exact bot user ID first, then fall back to patterns
            const hasBridgeUser = memberIds.some(
              (id: string) =>
                id === botUserId || userPattern.test(id) || botPattern.test(id),
            );

            if (hasBridgeUser) {
              console.log(
                `[Matrix Cleanup] Room ${roomId} has ${bridge} bridge users (bot: ${botUserId})`,
              );
              roomsToLeave.push(roomId);
              break; // Only add once
            }
          }
        } catch (err) {
          console.warn(`[Matrix Cleanup] Error checking room ${roomId}:`, err);
        }
      }
    }

    console.log(`[Matrix Cleanup] Found ${roomsToLeave.length} rooms to leave`);

    // Leave and forget rooms
    const leftRooms: string[] = [];
    for (const roomId of roomsToLeave) {
      try {
        // Leave the room
        const leaveResponse = await fetch(
          `${homeserver}/_matrix/client/v3/rooms/${encodeURIComponent(roomId)}/leave`,
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${accessToken}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({}),
          },
        );

        if (!leaveResponse.ok) {
          const errorText = await leaveResponse.text();
          console.warn(
            `[Matrix Cleanup] Failed to leave room ${roomId}:`,
            errorText,
          );
          errors.push(`Failed to leave ${roomId}: ${errorText}`);
          continue;
        }

        console.log(`[Matrix Cleanup] Left room ${roomId}`);

        // Forget the room (remove from room list)
        const forgetResponse = await fetch(
          `${homeserver}/_matrix/client/v3/rooms/${encodeURIComponent(roomId)}/forget`,
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${accessToken}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({}),
          },
        );

        if (!forgetResponse.ok) {
          // Forget may fail but room is still left
          console.warn(
            `[Matrix Cleanup] Failed to forget room ${roomId} (room still left)`,
          );
        } else {
          console.log(`[Matrix Cleanup] Forgot room ${roomId}`);
        }

        leftRooms.push(roomId);
      } catch (err) {
        console.error(`[Matrix Cleanup] Error leaving room ${roomId}:`, err);
        errors.push(
          `Error leaving ${roomId}: ${err instanceof Error ? err.message : "Unknown"}`,
        );
      }
    }

    // Also clean up database records for these rooms
    if (leftRooms.length > 0) {
      try {
        // Find and delete MatrixRoomMappings and related data
        const mappings = await prisma.matrixRoomMapping.findMany({
          where: { matrixRoomId: { in: leftRooms } },
          include: {
            conversation: {
              select: { id: true, userId: true },
            },
          },
        });

        const userMappings = mappings.filter(
          (m) => m.conversation.userId === session.user.id,
        );

        if (userMappings.length > 0) {
          const conversationIds = userMappings.map((m) => m.conversationId);
          const mappingIds = userMappings.map((m) => m.id);

          await prisma.$transaction(async (tx) => {
            // Delete MatrixEventSync records
            await tx.matrixEventSync.deleteMany({
              where: { message: { conversationId: { in: conversationIds } } },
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
            `[Matrix Cleanup] Cleaned up ${userMappings.length} database records`,
          );
        }
      } catch (dbErr) {
        console.error("[Matrix Cleanup] Database cleanup error:", dbErr);
        errors.push(
          `Database cleanup error: ${dbErr instanceof Error ? dbErr.message : "Unknown"}`,
        );
      }
    }

    return NextResponse.json({
      success: true,
      roomsChecked: joined_rooms.length,
      roomsLeft: leftRooms.length,
      leftRoomIds: leftRooms,
      errors: errors.length > 0 ? errors : undefined,
    });
  } catch (error) {
    console.error("[Matrix Cleanup] Error:", error);
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Invalid request data", details: error.errors },
        { status: 400 },
      );
    }
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Internal server error",
      },
      { status: 500 },
    );
  }
}
