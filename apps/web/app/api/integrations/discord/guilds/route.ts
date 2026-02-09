import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";
import {
  MATRIX_CONFIG,
  BRIDGE_BOTS,
  getCfAccessHeaders,
  getMatrixAccessTokenFromCredentials,
} from "@/lib/matrix/client";
import { getUserLimits, getUserPlanId } from "@/lib/billing/subscription";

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
    // Match mautrix-discord format: "* Guild Name (`123456789`) - bridging status"
    // The guild ID is wrapped in backticks
    const match = line.match(/^\*\s+(.+?)\s+\(`(\d+)`\)\s+-\s+(.+)$/);
    if (match) {
      const bridgingStatus = match[3].toLowerCase();
      // "never bridge messages" = not bridged
      // anything else (e.g., "bridge all messages", "bridge new messages") = bridged
      const bridged = !bridgingStatus.includes("never");
      guilds.push({
        name: match[1].trim(),
        id: match[2],
        bridged,
      });
      continue;
    }

    // Also try older format: "- Guild Name (ID: 123456789) [bridged]"
    const altMatch = line.match(
      /^[-•]\s*(.+?)\s*\(ID:\s*(\d+)\)\s*\[(bridged|not bridged)\]/i,
    );
    if (altMatch) {
      guilds.push({
        name: altMatch[1].trim(),
        id: altMatch[2],
        bridged: altMatch[3].toLowerCase() === "bridged",
      });
    }
  }

  return guilds;
}

// Helper to send command to bridge and get response
async function sendBridgeCommand(
  homeserver: string,
  accessToken: string,
  roomId: string,
  command: string,
): Promise<string> {
  // Record the time we're sending the command
  const commandSentAt = Date.now();

  // Send command
  const txnId = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  console.log(`[Discord Guilds] Sending command: ${command}`);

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

  console.log(`[Discord Guilds] Command sent, waiting for response...`);

  // Wait for response (poll room messages)
  const startTime = Date.now();
  const timeout = 15000; // 15 seconds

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

          // Only consider messages after we sent the command
          if (eventTs < commandSentAt - 5000) continue;

          // Log all messages from the bot for debugging
          if (sender.includes("discord")) {
            console.log(
              `[Discord Guilds] Bot response: ${body.substring(0, 200)}`,
            );
          }

          // Check if this is from the bridge bot (not our own message)
          // Accept any response from the discord bot that's not our own command
          if (sender.includes("discord") && body !== command) {
            return body;
          }
        }
      }
    }
  }

  throw new Error(
    "Bridge response timeout - Discord bridge may not be running or not logged in",
  );
}

// Find or create DM room with Discord bridge bot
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
        headers: {
          Authorization: `Bearer ${accessToken}`,
          ...getCfAccessHeaders(),
        },
      },
    );

    if (!roomsResponse.ok) {
      console.error(
        "[Discord Guilds] Failed to get joined rooms:",
        roomsResponse.status,
      );
      return null;
    }

    const { joined_rooms } = await roomsResponse.json();

    // Find room with Discord bot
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
    console.log("[Discord Guilds] Creating DM with bridge bot:", bridgeBotId);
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

    const errorText = await createResponse.text();
    console.error(
      "[Discord Guilds] Failed to create room:",
      createResponse.status,
      errorText,
    );
    return null;
  } catch (error) {
    console.error("[Discord Guilds] Error finding/creating room:", error);
    return null;
  }
}

// GET /api/integrations/discord/guilds - List user's Discord guilds via Matrix bridge
export async function GET() {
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
      return NextResponse.json({
        connected: false,
        guilds: [],
        message: "Matrix not connected. Please connect Matrix first.",
      });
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
      return NextResponse.json({
        connected: false,
        guilds: [],
        error: "Could not connect to Discord bridge",
      });
    }

    // Send guilds status command and get response
    let guildsResponse: string;
    try {
      guildsResponse = await sendBridgeCommand(
        homeserver,
        accessToken,
        roomId,
        "guilds status",
      );
    } catch (error) {
      console.error("[Discord Guilds] Bridge command error:", error);
      return NextResponse.json({
        connected: true,
        guilds: [],
        error:
          "Failed to get guilds from bridge. Make sure Discord is connected.",
      });
    }

    // Parse the response
    const bridgeGuilds = parseGuildsResponse(guildsResponse);

    // Get stored guild preferences
    const storedGuilds = await prisma.discordGuild.findMany({
      where: { userId: session.user.id },
    });
    const storedGuildMap = new Map(storedGuilds.map((g) => [g.guildId, g]));

    // Merge bridge info with stored preferences
    // IMPORTANT: syncEnabled defaults to false for new guilds (user must explicitly enable)
    // The bridge's 'bridged' state is separate - it shows what Matrix is bridging
    // Our 'syncEnabled' controls what WE sync to the user's inbox
    const guilds = bridgeGuilds.map((guild) => {
      const stored = storedGuildMap.get(guild.id);
      return {
        id: guild.id,
        name: guild.name,
        icon: null, // Bridge doesn't provide icons
        syncEnabled: stored?.syncEnabled ?? false, // Default to false - user must opt-in
        bridged: guild.bridged, // What Matrix bridge is currently bridging
        lastSyncAt: stored?.lastSyncAt ?? null,
      };
    });

    return NextResponse.json({ connected: true, guilds });
  } catch (error) {
    console.error("[Discord Guilds] Error:", error);
    return NextResponse.json(
      { error: "Failed to fetch guilds" },
      { status: 500 },
    );
  }
}

// PATCH /api/integrations/discord/guilds - Toggle guild bridging
export async function PATCH(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { guildId, syncEnabled, name } = body;

    if (!guildId || !/^\d{1,20}$/.test(guildId)) {
      return NextResponse.json(
        { error: "Valid guildId is required" },
        { status: 400 },
      );
    }

    // Check plan limits before enabling sync
    if (syncEnabled) {
      const limits = await getUserLimits(session.user.id);
      const guildLimit = limits.discordGuildsAllowed;

      if (guildLimit !== -1) {
        // Count currently enabled guilds (excluding this one if it exists)
        const enabledCount = await prisma.discordGuild.count({
          where: {
            userId: session.user.id,
            syncEnabled: true,
            guildId: { not: guildId }, // Don't count self if re-enabling
          },
        });

        if (enabledCount >= guildLimit) {
          const planId = await getUserPlanId(session.user.id);
          return NextResponse.json(
            {
              error: "Guild limit reached",
              limit: guildLimit,
              current: enabledCount,
              planName: planId,
            },
            { status: 403 },
          );
        }
      }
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
      return NextResponse.json(
        { error: "Matrix not connected" },
        { status: 400 },
      );
    }

    // Check if guild already has desired state in DB (avoid redundant bridge commands)
    const existingGuild = await prisma.discordGuild.findUnique({
      where: {
        userId_guildId: {
          userId: session.user.id,
          guildId,
        },
      },
      select: { syncEnabled: true },
    });

    const alreadyInDesiredState = existingGuild?.syncEnabled === syncEnabled;

    // Only send bridge command if state is actually changing
    if (!alreadyInDesiredState) {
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
        return NextResponse.json(
          { error: "Could not connect to Discord bridge" },
          { status: 500 },
        );
      }

      // Send bridge or unbridge command (mautrix-discord format)
      // Note: "guilds bridge <id> --entire" bridges all messages from the guild
      const command = syncEnabled
        ? `guilds bridge ${guildId} --entire`
        : `guilds unbridge ${guildId}`;

      try {
        await sendBridgeCommand(homeserver, accessToken, roomId, command);
      } catch (error) {
        console.error("[Discord Guilds] Bridge/unbridge error:", error);
        // Continue anyway - command may have succeeded even if we didn't get a response
      }
    } else {
      console.log(
        `[Discord Guilds] Guild ${guildId} already in desired state (syncEnabled=${syncEnabled}), skipping bridge command`,
      );
    }

    // Update stored preference
    const guild = await prisma.discordGuild.upsert({
      where: {
        userId_guildId: {
          userId: session.user.id,
          guildId,
        },
      },
      update: {
        syncEnabled: syncEnabled ?? true,
      },
      create: {
        userId: session.user.id,
        guildId,
        name: name || "Unknown Server",
        syncEnabled: syncEnabled ?? true,
      },
    });

    return NextResponse.json({ guild, skippedBridge: alreadyInDesiredState });
  } catch (error) {
    console.error("[Discord Guilds] PATCH error:", error);
    return NextResponse.json(
      { error: "Failed to update guild" },
      { status: 500 },
    );
  }
}

// POST /api/integrations/discord/guilds - Bulk update (kept for compatibility)
export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { guilds } = body;

    if (!Array.isArray(guilds)) {
      return NextResponse.json(
        { error: "guilds array is required" },
        { status: 400 },
      );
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
      return NextResponse.json(
        { error: "Matrix not connected" },
        { status: 400 },
      );
    }

    const homeserver =
      matrixChannel?.matrixHomeserver || MATRIX_CONFIG.homeserverUrl;
    const bridgeBotId = BRIDGE_BOTS.discord;

    const roomId = await findOrCreateBridgeRoom(
      homeserver,
      accessToken,
      bridgeBotId,
    );

    if (!roomId) {
      return NextResponse.json(
        { error: "Could not connect to Discord bridge" },
        { status: 500 },
      );
    }

    // Validate all guild IDs are numeric before sending commands
    for (const guild of guilds) {
      if (!guild.id || !/^\d{1,20}$/.test(guild.id)) {
        return NextResponse.json(
          { error: `Invalid guild ID: ${guild.id}` },
          { status: 400 },
        );
      }
    }

    // Send bridge/unbridge commands for each guild
    for (const guild of guilds) {
      const command = guild.syncEnabled
        ? `guilds bridge ${guild.id} --entire`
        : `guilds unbridge ${guild.id}`;
      try {
        await sendBridgeCommand(homeserver, accessToken, roomId, command);
        // Small delay between commands
        await new Promise((resolve) => setTimeout(resolve, 500));
      } catch {
        console.warn(
          `[Discord Guilds] Failed to ${guild.syncEnabled ? "bridge" : "unbridge"} guild ${guild.id}`,
        );
      }
    }

    // Update stored preferences
    const results = await prisma.$transaction(
      guilds.map((guild) =>
        prisma.discordGuild.upsert({
          where: {
            userId_guildId: {
              userId: session.user.id,
              guildId: guild.id,
            },
          },
          update: {
            name: guild.name,
            syncEnabled: guild.syncEnabled ?? true,
          },
          create: {
            userId: session.user.id,
            guildId: guild.id,
            name: guild.name,
            syncEnabled: guild.syncEnabled ?? true,
          },
        }),
      ),
    );

    return NextResponse.json({ updated: results.length });
  } catch (error) {
    console.error("[Discord Guilds] POST error:", error);
    return NextResponse.json(
      { error: "Failed to update guilds" },
      { status: 500 },
    );
  }
}
