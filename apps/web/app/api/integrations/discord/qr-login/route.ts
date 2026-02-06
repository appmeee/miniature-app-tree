import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";
import {
  MATRIX_CONFIG,
  getMatrixAccessTokenFromCredentials,
} from "@/lib/matrix/client";
import { activeLogins } from "@/lib/integrations/discord/qr-state";

// POST - Initiate QR code login flow
export async function POST() {
  const session = await auth();

  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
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
          error: "Matrix not connected. Please connect Matrix first.",
        },
        { status: 400 },
      );
    }

    const homeserver =
      matrixChannel?.matrixHomeserver || MATRIX_CONFIG.homeserverUrl;

    // Find or create DM with Discord bridge bot
    // Use the server name from config, not from the homeserver URL
    const bridgeBotId = `@discordbot:${MATRIX_CONFIG.serverName}`;
    const roomId = await findOrCreateBridgeRoom(
      homeserver,
      accessToken,
      bridgeBotId,
    );

    if (!roomId) {
      return NextResponse.json(
        {
          error: "Could not connect to Discord bridge. Is it running?",
        },
        { status: 500 },
      );
    }

    // Send login command to bridge bot
    // The bridge will respond with a QR code URL
    const txnId = `${Date.now()}-${Math.random().toString(36).slice(2)}`;

    const sendResponse = await fetch(
      `${homeserver}/_matrix/client/v3/rooms/${encodeURIComponent(roomId)}/send/m.room.message/${txnId}`,
      {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          msgtype: "m.text",
          body: "login-qr",
        }),
      },
    );

    if (!sendResponse.ok) {
      console.error(
        "[Discord QR] Failed to send login command:",
        await sendResponse.text(),
      );
      return NextResponse.json(
        {
          error: "Failed to send login command to bridge",
        },
        { status: 500 },
      );
    }

    // Wait for bridge response with QR code
    // Poll the room for the QR URL
    const qrUrl = await waitForQRResponse(homeserver, accessToken, roomId);

    if (!qrUrl) {
      return NextResponse.json(
        {
          error: "Bridge did not respond with QR code. Try again.",
        },
        { status: 500 },
      );
    }

    // Store login session
    activeLogins.set(session.user.id, {
      roomId,
      status: "pending",
      timestamp: Date.now(),
    });

    // Start polling for login completion in background
    pollLoginCompletion(session.user.id, homeserver, accessToken, roomId);

    return NextResponse.json({
      qrUrl,
    });
  } catch (error) {
    console.error("[Discord QR] Error:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to initiate login",
      },
      { status: 500 },
    );
  }
}

async function findOrCreateBridgeRoom(
  homeserver: string,
  accessToken: string,
  bridgeBotId: string,
): Promise<string | null> {
  try {
    // Get joined rooms
    const roomsResponse = await fetch(
      `${homeserver}/_matrix/client/v3/joined_rooms`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      },
    );

    if (!roomsResponse.ok) {
      console.error(
        "[Discord QR] Failed to get joined rooms:",
        roomsResponse.status,
      );
      return null;
    }
    const { joined_rooms } = await roomsResponse.json();
    console.log("[Discord QR] Found", joined_rooms.length, "joined rooms");

    // Find room with Discord bot
    for (const roomId of joined_rooms) {
      const membersResponse = await fetch(
        `${homeserver}/_matrix/client/v3/rooms/${encodeURIComponent(roomId)}/members`,
        {
          headers: { Authorization: `Bearer ${accessToken}` },
        },
      );

      if (membersResponse.ok) {
        const { chunk } = await membersResponse.json();
        const memberIds = chunk.map((e: { state_key: string }) => e.state_key);

        // Check for Discord bot in members
        const hasDiscordBot =
          memberIds.includes(bridgeBotId) ||
          memberIds.some((m: string) => m.toLowerCase().includes("discordbot"));

        if (hasDiscordBot) {
          console.log(
            "[Discord QR] Found existing room with Discord bot:",
            roomId,
          );
          return roomId;
        }
      }
    }

    console.log("[Discord QR] No existing room found with Discord bot");

    // Create DM with bridge bot
    console.log("[Discord QR] Creating DM with bridge bot:", bridgeBotId);
    const createResponse = await fetch(
      `${homeserver}/_matrix/client/v3/createRoom`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          is_direct: true,
          invite: [bridgeBotId],
          preset: "trusted_private_chat",
        }),
      },
    );

    if (createResponse.ok) {
      const { room_id } = await createResponse.json();
      console.log("[Discord QR] Created room:", room_id);
      return room_id;
    }

    // Log the error for debugging
    const errorText = await createResponse.text();
    console.error(
      "[Discord QR] Failed to create room:",
      createResponse.status,
      errorText,
    );
    return null;
  } catch (error) {
    console.error("[Discord QR] Error finding/creating room:", error);
    return null;
  }
}

async function waitForQRResponse(
  homeserver: string,
  accessToken: string,
  roomId: string,
): Promise<string | null> {
  // Poll room messages for QR code URL
  // The bridge sends a message with the QR URL like:
  // "Open Discord on your phone and go to Settings -> Scan QR Code, then scan this code: https://discord.com/ra/..."

  const startTime = Date.now();
  const timeout = 10000; // 10 seconds

  while (Date.now() - startTime < timeout) {
    try {
      const messagesResponse = await fetch(
        `${homeserver}/_matrix/client/v3/rooms/${encodeURIComponent(roomId)}/messages?dir=b&limit=5`,
        {
          headers: { Authorization: `Bearer ${accessToken}` },
        },
      );

      if (messagesResponse.ok) {
        const { chunk } = await messagesResponse.json();

        for (const event of chunk) {
          if (event.type === "m.room.message" && event.content?.body) {
            const body = event.content.body as string;

            // Look for Discord remote auth URL
            const raMatch = body.match(
              /https:\/\/discord\.com\/ra\/[A-Za-z0-9_-]+/,
            );
            if (raMatch) {
              return raMatch[0];
            }

            // Also check for QR code data in other formats
            const qrMatch = body.match(
              /https:\/\/discordapp\.com\/ra\/[A-Za-z0-9_-]+/,
            );
            if (qrMatch) {
              return qrMatch[0];
            }
          }
        }
      }
    } catch (error) {
      console.error("[Discord QR] Error polling messages:", error);
    }

    // Wait before next poll
    await new Promise((resolve) => setTimeout(resolve, 500));
  }

  return null;
}

async function pollLoginCompletion(
  userId: string,
  homeserver: string,
  accessToken: string,
  roomId: string,
) {
  const startTime = Date.now();
  const timeout = 120000; // 2 minutes

  while (Date.now() - startTime < timeout) {
    const loginState = activeLogins.get(userId);
    if (!loginState || loginState.status !== "pending") {
      return;
    }

    try {
      const messagesResponse = await fetch(
        `${homeserver}/_matrix/client/v3/rooms/${encodeURIComponent(roomId)}/messages?dir=b&limit=10`,
        {
          headers: { Authorization: `Bearer ${accessToken}` },
        },
      );

      if (messagesResponse.ok) {
        const { chunk } = await messagesResponse.json();

        for (const event of chunk) {
          if (event.type === "m.room.message" && event.content?.body) {
            const body = (event.content.body as string).toLowerCase();

            // Check for success messages
            if (
              body.includes("logged in as") ||
              body.includes("successfully logged in") ||
              body.includes("connected to discord")
            ) {
              activeLogins.set(userId, {
                ...loginState,
                status: "success",
              });
              return;
            }

            // Check for error messages
            if (
              body.includes("login failed") ||
              (body.includes("error") && body.includes("login"))
            ) {
              activeLogins.set(userId, {
                ...loginState,
                status: "error",
                error: "Login failed. Please try again.",
              });
              return;
            }

            // Check for expiration
            if (body.includes("expired") || body.includes("timed out")) {
              activeLogins.set(userId, {
                ...loginState,
                status: "expired",
                error: "QR code expired. Please try again.",
              });
              return;
            }
          }
        }
      }
    } catch (error) {
      console.error("[Discord QR] Error polling completion:", error);
    }

    await new Promise((resolve) => setTimeout(resolve, 2000));
  }

  // Timeout
  const loginState = activeLogins.get(userId);
  if (loginState?.status === "pending") {
    activeLogins.set(userId, {
      ...loginState,
      status: "expired",
      error: "QR code expired. Please try again.",
    });
  }
}
