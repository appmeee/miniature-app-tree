import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { DiscordClient } from "@/lib/integrations/discord/client";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { ChannelType } from "@prisma/client";
import {
  canAddIntegrationAccount,
  canAddAnyIntegration,
} from "@/lib/billing/subscription";
import { getMatrixAccessTokenFromCredentials } from "@/lib/matrix/client";

const DISCORD_REDIRECT_URI =
  process.env.DISCORD_REDIRECT_URI ||
  "https://localhost:3000/api/integrations/discord/auth";

const stateSchema = z.object({
  userId: z.string(),
  returnUrl: z.string().optional(),
});

export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const searchParams = request.nextUrl.searchParams;
    const code = searchParams.get("code");
    const state = searchParams.get("state");
    const error = searchParams.get("error");
    const guildId = searchParams.get("guild_id");

    // Log all query parameters for debugging
    console.log("Discord OAuth Callback - Query params:", {
      code: code ? "present" : "missing",
      state: state ? "present" : "missing",
      error,
      guildId,
      allParams: Object.fromEntries(searchParams.entries()),
    });

    // Handle OAuth error
    if (error) {
      console.error("Discord OAuth error:", error);
      return NextResponse.redirect(
        new URL(`/app?error=discord_${error}`, request.url),
      );
    }

    // If no code, initiate OAuth flow
    if (!code) {
      // ═══════════════════════════════════════════════════════════════════════
      // PLAN-BASED LIMIT CHECK (PRE-OAUTH)
      // Prevents users from starting OAuth if they've hit their account limit
      // ═══════════════════════════════════════════════════════════════════════
      const [discordChannelCount, totalChannelCount] = await Promise.all([
        prisma.channel.count({
          where: {
            userId: session.user.id,
            type: ChannelType.DISCORD,
            isActive: true,
          },
        }),
        // Exclude Matrix from total count - it's core infrastructure, not a user integration
        prisma.channel.count({
          where: {
            userId: session.user.id,
            isActive: true,
            type: { not: ChannelType.MATRIX },
          },
        }),
      ]);

      // Check per-integration limit
      const integrationCheck = await canAddIntegrationAccount(
        session.user.id,
        "discord",
        discordChannelCount,
      );
      if (!integrationCheck.allowed) {
        console.warn(
          `[Discord OAuth] User ${session.user.id} blocked: ${integrationCheck.reason}`,
        );
        return NextResponse.redirect(
          new URL(
            `/app?error=limit_reached&details=${encodeURIComponent(integrationCheck.reason || "Limit reached")}`,
            request.url,
          ),
        );
      }

      // Check total integrations limit
      const totalCheck = await canAddAnyIntegration(
        session.user.id,
        totalChannelCount,
      );
      if (!totalCheck.allowed) {
        console.warn(
          `[Discord OAuth] User ${session.user.id} blocked (total): ${totalCheck.reason}`,
        );
        return NextResponse.redirect(
          new URL(
            `/app?error=limit_reached&details=${encodeURIComponent(totalCheck.reason || "Limit reached")}`,
            request.url,
          ),
        );
      }

      const discordClient = new DiscordClient(session.user.id);

      // Create state parameter
      const stateData = {
        userId: session.user.id,
        returnUrl: searchParams.get("returnUrl") || "/app",
      };

      const state = Buffer.from(JSON.stringify(stateData)).toString("base64");
      const authUrl = discordClient.getAuthUrl(state);

      console.log("Discord OAuth URL:", authUrl);
      console.log("State being sent:", state);
      console.log("Environment variables check:");
      console.log("DISCORD_CLIENT_ID:", process.env.DISCORD_CLIENT_ID);
      console.log("DISCORD_REDIRECT_URI:", DISCORD_REDIRECT_URI);

      return NextResponse.redirect(authUrl);
    }

    // Handle OAuth callback
    if (code) {
      // For bot authorization (when guild_id is present), Discord doesn't return state
      // This is a known Discord behavior
      if (!state && !guildId) {
        console.error("Discord OAuth: State parameter missing and no guild_id");
        return NextResponse.json(
          {
            error: "Bad request",
            details: "State parameter is required for security",
          },
          { status: 400 },
        );
      }

      try {
        // Decode state if present, otherwise use session data
        let stateData;
        if (state) {
          stateData = stateSchema.parse(
            JSON.parse(Buffer.from(state, "base64").toString()),
          );
        } else {
          // For bot authorization, use session data directly
          console.log(
            "Bot authorization detected (guild_id present, no state)",
          );
          stateData = {
            userId: session.user.id,
            returnUrl: "/app",
          };
        }

        // Verify user matches
        if (stateData.userId !== session.user.id) {
          throw new Error("State mismatch");
        }

        // ═══════════════════════════════════════════════════════════════════════
        // PLAN-BASED LIMIT CHECK (POST-OAUTH) - SECURITY
        // Double-check limits in callback to prevent race conditions/timing attacks
        // User might have added accounts elsewhere while OAuth was in progress
        // ═══════════════════════════════════════════════════════════════════════
        const [discordChannelCount, totalChannelCount] = await Promise.all([
          prisma.channel.count({
            where: {
              userId: session.user.id,
              type: ChannelType.DISCORD,
              isActive: true,
            },
          }),
          // Exclude Matrix from total count - it's core infrastructure, not a user integration
          prisma.channel.count({
            where: {
              userId: session.user.id,
              isActive: true,
              type: { not: ChannelType.MATRIX },
            },
          }),
        ]);

        const integrationCheck = await canAddIntegrationAccount(
          session.user.id,
          "discord",
          discordChannelCount,
        );
        if (!integrationCheck.allowed) {
          console.warn(
            `[Discord OAuth] Callback blocked - user ${session.user.id} hit limit during OAuth: ${integrationCheck.reason}`,
          );
          return NextResponse.redirect(
            new URL(
              `/app?error=limit_reached&details=${encodeURIComponent(integrationCheck.reason || "Limit reached")}`,
              request.url,
            ),
          );
        }

        const totalCheck = await canAddAnyIntegration(
          session.user.id,
          totalChannelCount,
        );
        if (!totalCheck.allowed) {
          console.warn(
            `[Discord OAuth] Callback blocked - user ${session.user.id} hit total limit during OAuth: ${totalCheck.reason}`,
          );
          return NextResponse.redirect(
            new URL(
              `/app?error=limit_reached&details=${encodeURIComponent(totalCheck.reason || "Limit reached")}`,
              request.url,
            ),
          );
        }

        // Exchange code for tokens
        const discordClient = new DiscordClient(session.user.id);
        const { accessToken, guildName, username } =
          await discordClient.handleCallback(code, guildId || undefined);

        console.log("[Discord OAuth] Callback successful:", {
          username,
          guildName,
          hasToken: !!accessToken,
        });

        // Send token to Matrix bridge if Matrix is configured
        try {
          await sendTokenToMatrixBridge(accessToken, session.user.id);
          console.log("[Discord OAuth] Token sent to Matrix bridge");
        } catch (bridgeErr) {
          console.error(
            "[Discord OAuth] Failed to send token to bridge:",
            bridgeErr,
          );
          // Continue anyway - token is stored and user can manually trigger bridge login
        }

        // Redirect to success page
        return NextResponse.redirect(
          new URL(
            `${stateData.returnUrl || "/"}?success=discord${username ? `&username=${encodeURIComponent(username)}` : ""}${guildName ? `&guild=${encodeURIComponent(guildName)}` : ""}`,
            request.url,
          ),
        );
      } catch (error) {
        console.error("Discord OAuth callback error:", error);
        return NextResponse.redirect(
          new URL("/app?error=discord_oauth_failed", request.url),
        );
      }
    }

    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  } catch (error) {
    console.error("Discord auth route error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}

// Send the Discord access token to the Matrix bridge
async function sendTokenToMatrixBridge(token: string, userId: string) {
  // Get the user's Matrix credentials from the database
  const matrixChannel = await prisma.channel.findFirst({
    where: {
      userId,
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

  if (!accessToken || !matrixChannel?.matrixHomeserver) {
    console.log(
      "[Discord OAuth] Matrix not provisioned for user, skipping bridge token send",
    );
    console.log(
      "[Discord OAuth] User can send token via client-side bridge command after Matrix connects",
    );
    return;
  }

  const homeserver = matrixChannel.matrixHomeserver;
  const matrixUserId = matrixChannel.matrixUserId;

  console.log(
    "[Discord OAuth] Using Matrix credentials for user:",
    matrixUserId,
  );

  // Get the bridge bot ID from environment or use default
  const serverName = new URL(homeserver).hostname.includes("localhost")
    ? "appmeee.local"
    : "appmeee.com";
  const bridgeBotId = `@discordbot:${serverName}`;

  try {
    // Get joined rooms
    const roomsResponse = await fetch(
      `${homeserver}/_matrix/client/v3/joined_rooms`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      },
    );

    if (!roomsResponse.ok) {
      throw new Error(`Failed to get joined rooms: ${roomsResponse.status}`);
    }

    const { joined_rooms } = await roomsResponse.json();
    let roomId: string | null = null;

    // Find room with Discord bot
    for (const rid of joined_rooms) {
      const membersResponse = await fetch(
        `${homeserver}/_matrix/client/v3/rooms/${encodeURIComponent(rid)}/members`,
        {
          headers: { Authorization: `Bearer ${accessToken}` },
        },
      );

      if (membersResponse.ok) {
        const { chunk } = await membersResponse.json();
        const memberIds = chunk.map((e: { state_key: string }) => e.state_key);

        if (
          memberIds.includes(bridgeBotId) ||
          memberIds.some((m: string) => m.toLowerCase().includes("discordbot"))
        ) {
          roomId = rid;
          console.log(
            "[Discord OAuth] Found existing DM with bridge bot:",
            roomId,
          );
          break;
        }
      }
    }

    // Create DM if not found
    if (!roomId) {
      console.log(
        "[Discord OAuth] Creating new DM with bridge bot:",
        bridgeBotId,
      );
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

      if (!createResponse.ok) {
        throw new Error(`Failed to create room: ${createResponse.status}`);
      }

      const { room_id } = await createResponse.json();
      roomId = room_id;
    }

    // Send the login-token command to the bridge
    const txnId = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const sendResponse = await fetch(
      `${homeserver}/_matrix/client/v3/rooms/${encodeURIComponent(roomId!)}/send/m.room.message/${txnId}`,
      {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          msgtype: "m.text",
          body: `login-token user ${token}`,
        }),
      },
    );

    if (!sendResponse.ok) {
      throw new Error(`Failed to send message: ${sendResponse.status}`);
    }

    console.log("[Discord OAuth] Sent login-token command to bridge");
  } catch (err) {
    console.error("[Discord OAuth] Error sending token to bridge:", err);
    throw err;
  }
}
