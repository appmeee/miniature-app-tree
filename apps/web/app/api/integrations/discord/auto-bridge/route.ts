import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";
import {
  MATRIX_CONFIG,
  BRIDGE_BOTS,
  getCfAccessHeaders,
  getMatrixAccessTokenFromCredentials,
} from "@/lib/matrix/client";

interface BridgeGuild {
  id: string;
  name: string;
  bridged: boolean;
}

// Parse mautrix-discord "guilds status" command response
// Format: "* Guild Name (`123456789`) - never bridge messages" or "* Guild Name (`123456789`) - bridge all messages"
function parseGuildsResponse(response: string): BridgeGuild[] {
  const guilds: BridgeGuild[] = [];
  const lines = response.split("\n");

  for (const line of lines) {
    const match = line.match(/^\*\s+(.+?)\s+\(`(\d+)`\)\s+-\s+(.+)$/);
    if (match) {
      const bridgingStatus = match[3].toLowerCase();
      const bridged = !bridgingStatus.includes("never");
      guilds.push({
        name: match[1].trim(),
        id: match[2],
        bridged,
      });
    }
  }

  return guilds;
}

// Helper to send command to bridge and get response via Matrix
async function sendBridgeCommand(
  homeserver: string,
  accessToken: string,
  roomId: string,
  command: string,
): Promise<string> {
  const commandSentAt = Date.now();
  const txnId = `${Date.now()}-${Math.random().toString(36).slice(2)}`;

  console.log(`[Discord Auto-Bridge] Sending command: ${command}`);

  const sendResponse = await fetch(
    `${homeserver}/_matrix/client/v3/rooms/${encodeURIComponent(roomId)}/send/m.room.message/${txnId}`,
    {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
        ...getCfAccessHeaders(),
      },
      body: JSON.stringify({
        msgtype: "m.text",
        body: command,
      }),
    },
  );

  if (!sendResponse.ok) {
    throw new Error(`Failed to send command: ${sendResponse.status}`);
  }

  // Wait for response (poll room messages)
  const startTime = Date.now();
  const timeout = 15000;

  while (Date.now() - startTime < timeout) {
    await new Promise((resolve) => setTimeout(resolve, 1000));

    const messagesResponse = await fetch(
      `${homeserver}/_matrix/client/v3/rooms/${encodeURIComponent(roomId)}/messages?dir=b&limit=20`,
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          ...getCfAccessHeaders(),
        },
      },
    );

    if (messagesResponse.ok) {
      const { chunk } = await messagesResponse.json();

      for (const event of chunk) {
        if (event.type === "m.room.message" && event.content?.body) {
          const body = event.content.body as string;
          const sender = event.sender as string;
          const eventTs = event.origin_server_ts || 0;

          if (eventTs < commandSentAt - 5000) continue;

          if (sender.includes("discord") && body !== command) {
            return body;
          }
        }
      }
    }
  }

  throw new Error("Bridge response timeout");
}

// Find or create DM room with Discord bridge bot
async function findOrCreateBridgeRoom(
  homeserver: string,
  accessToken: string,
  bridgeBotId: string,
): Promise<string | null> {
  try {
    const roomsResponse = await fetch(
      `${homeserver}/_matrix/client/v3/joined_rooms`,
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          ...getCfAccessHeaders(),
        },
      },
    );

    if (!roomsResponse.ok) return null;

    const { joined_rooms } = await roomsResponse.json();

    for (const roomId of joined_rooms) {
      const membersResponse = await fetch(
        `${homeserver}/_matrix/client/v3/rooms/${encodeURIComponent(roomId)}/members`,
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
            ...getCfAccessHeaders(),
          },
        },
      );

      if (membersResponse.ok) {
        const { chunk } = await membersResponse.json();
        const memberIds = chunk.map((e: { state_key: string }) => e.state_key);

        if (
          memberIds.includes(bridgeBotId) ||
          memberIds.some((m: string) => m.includes("discordbot"))
        ) {
          return roomId;
        }
      }
    }

    // Create DM with bridge bot
    const createResponse = await fetch(
      `${homeserver}/_matrix/client/v3/createRoom`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
          ...getCfAccessHeaders(),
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
      return room_id;
    }

    return null;
  } catch {
    return null;
  }
}

// POST /api/integrations/discord/auto-bridge
// Automatically bridge all Discord guilds for the user via Matrix bridge commands
export async function POST() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Get Matrix channel for this user
    const matrixChannel = await prisma.channel.findFirst({
      where: {
        userId: session.user.id,
        type: "MATRIX",
      },
      select: {
        credentials: true,
        matrixHomeserver: true,
      },
    });

    // Extract token from encrypted credentials
    const accessToken = await getMatrixAccessTokenFromCredentials(
      matrixChannel?.credentials as string | null,
    );

    if (!accessToken) {
      return NextResponse.json(
        {
          success: false,
          error: "Matrix not connected. Please connect Matrix first.",
        },
        { status: 400 },
      );
    }

    const homeserver =
      matrixChannel?.matrixHomeserver || MATRIX_CONFIG.homeserverUrl;
    const bridgeBotId = BRIDGE_BOTS.discord;

    // Find or create DM with Discord bridge
    const roomId = await findOrCreateBridgeRoom(
      homeserver,
      accessToken,
      bridgeBotId,
    );

    if (!roomId) {
      return NextResponse.json(
        {
          success: false,
          error: "Could not connect to Discord bridge",
        },
        { status: 500 },
      );
    }

    console.log(`[Discord Auto-Bridge] Fetching guilds via bridge command...`);

    // Get current guild status via bridge command
    let guildsResponse: string;
    try {
      guildsResponse = await sendBridgeCommand(
        homeserver,
        accessToken,
        roomId,
        "guilds status",
      );
    } catch (error) {
      console.error("[Discord Auto-Bridge] Failed to get guilds:", error);
      return NextResponse.json(
        {
          success: false,
          error:
            "Failed to get guilds from bridge. Make sure Discord is connected.",
        },
        { status: 500 },
      );
    }

    const guilds = parseGuildsResponse(guildsResponse);
    console.log(`[Discord Auto-Bridge] Found ${guilds.length} guilds`);

    // Filter guilds that aren't bridged yet
    const unbridgedGuilds = guilds.filter((g) => !g.bridged);
    console.log(
      `[Discord Auto-Bridge] ${unbridgedGuilds.length} guilds need bridging`,
    );

    // Bridge each unbridged guild via bridge command
    const results: {
      guildId: string;
      name: string;
      success: boolean;
      error?: string;
    }[] = [];

    for (const guild of unbridgedGuilds) {
      console.log(
        `[Discord Auto-Bridge] Bridging guild: ${guild.name} (${guild.id})`,
      );

      try {
        // Use "guilds bridge <id> --entire" to bridge all channels
        const bridgeResponse = await sendBridgeCommand(
          homeserver,
          accessToken,
          roomId,
          `guilds bridge ${guild.id} --entire`,
        );

        const success =
          !bridgeResponse.toLowerCase().includes("error") &&
          !bridgeResponse.toLowerCase().includes("failed");

        results.push({
          guildId: guild.id,
          name: guild.name,
          success,
          error: success ? undefined : bridgeResponse,
        });

        // Store guild preference in database
        if (success) {
          await prisma.discordGuild.upsert({
            where: {
              userId_guildId: {
                userId: session.user.id,
                guildId: guild.id,
              },
            },
            update: {
              name: guild.name,
              syncEnabled: true,
            },
            create: {
              userId: session.user.id,
              guildId: guild.id,
              name: guild.name,
              syncEnabled: true,
            },
          });
        }

        // Small delay between commands to avoid rate limiting
        await new Promise((resolve) => setTimeout(resolve, 500));
      } catch (error) {
        results.push({
          guildId: guild.id,
          name: guild.name,
          success: false,
          error:
            error instanceof Error ? error.message : "Bridge command failed",
        });
      }
    }

    const successCount = results.filter((r) => r.success).length;
    const failCount = results.filter((r) => !r.success).length;

    console.log(
      `[Discord Auto-Bridge] Complete: ${successCount} bridged, ${failCount} failed`,
    );

    return NextResponse.json({
      success: true,
      totalGuilds: guilds.length,
      bridged: successCount,
      failed: failCount,
      alreadyBridged: guilds.length - unbridgedGuilds.length,
      results,
    });
  } catch (error) {
    console.error("[Discord Auto-Bridge] Error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to auto-bridge guilds" },
      { status: 500 },
    );
  }
}

// GET /api/integrations/discord/auto-bridge
// Check auto-bridge status / get guild list via Matrix bridge commands
export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Get Matrix channel
    const matrixChannel = await prisma.channel.findFirst({
      where: {
        userId: session.user.id,
        type: "MATRIX",
      },
      select: {
        credentials: true,
        matrixHomeserver: true,
      },
    });

    // Extract token from encrypted credentials
    const accessToken = await getMatrixAccessTokenFromCredentials(
      matrixChannel?.credentials as string | null,
    );

    if (!accessToken) {
      return NextResponse.json({
        success: false,
        guilds: [],
        error: "Matrix not connected",
      });
    }

    const homeserver =
      matrixChannel?.matrixHomeserver || MATRIX_CONFIG.homeserverUrl;
    const bridgeBotId = BRIDGE_BOTS.discord;

    // Find bridge room
    const roomId = await findOrCreateBridgeRoom(
      homeserver,
      accessToken,
      bridgeBotId,
    );

    if (!roomId) {
      return NextResponse.json({
        success: false,
        guilds: [],
        error: "Could not connect to Discord bridge",
      });
    }

    // Fetch guilds via bridge command
    let guildsResponse: string;
    try {
      guildsResponse = await sendBridgeCommand(
        homeserver,
        accessToken,
        roomId,
        "guilds status",
      );
    } catch {
      return NextResponse.json({
        success: false,
        guilds: [],
        error: "Failed to get guilds. Make sure Discord is connected.",
      });
    }

    const guilds = parseGuildsResponse(guildsResponse);

    return NextResponse.json({
      success: true,
      guilds: guilds.map((g) => ({
        id: g.id,
        name: g.name,
        bridged: g.bridged,
      })),
    });
  } catch (error) {
    console.error("[Discord Auto-Bridge] GET Error:", error);
    return NextResponse.json(
      { success: false, guilds: [], error: "Failed to fetch guild status" },
      { status: 500 },
    );
  }
}
