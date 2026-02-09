import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";
import { ChannelType } from "@prisma/client";
import { z } from "zod";

const joinSchema = z.object({
  guildId: z.string().regex(/^\d{1,20}$/),
  channelId: z.string().regex(/^\d{1,20}$/),
});

/**
 * POST /api/integrations/discord/voice/join
 *
 * Joins a Discord voice channel via the voice relay server.
 * Returns LiveKit connection credentials for WebRTC audio.
 *
 * The endpoint passes the user's Matrix MXID to the voice server,
 * which can then query the mautrix-discord bridge database directly
 * for the user's Discord token (both are on the same VPS).
 *
 * If the user has a Discord token stored in the bridge, voice server
 * uses it for direct Gateway connection. Otherwise falls back to bot relay.
 *
 * Request body:
 * - guildId: Discord guild ID
 * - channelId: Discord voice channel ID
 *
 * Returns:
 * - success: boolean
 * - sessionId: string (voice session ID)
 * - livekit: { serverUrl, token, roomName }
 * - connectionType: 'user' | 'bot' (indicates which token was used)
 */
export async function POST(request: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    // Parse and validate request body
    const body = await request.json();
    const result = joinSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        {
          success: false,
          error: "Invalid request: guildId and channelId required",
        },
        { status: 400 },
      );
    }

    const { guildId, channelId } = result.data;

    // Get voice server URL from environment
    const voiceServerUrl = process.env.VOICE_SERVER_URL;
    if (!voiceServerUrl) {
      console.error("[Voice Join] VOICE_SERVER_URL not configured");
      return NextResponse.json(
        { success: false, error: "Voice server not configured" },
        { status: 503 },
      );
    }

    // Get user's Matrix MXID from our Channel table
    // Voice server will use this to look up their Discord token from mautrix-discord
    const matrixChannel = await prisma.channel.findFirst({
      where: {
        userId: session.user.id,
        type: ChannelType.MATRIX,
        isActive: true,
      },
      select: {
        matrixUserId: true,
      },
    });

    // Forward request to voice server with Matrix MXID for token lookup
    const voiceServerSecret = process.env.VOICE_SERVER_SECRET;
    const voiceResponse = await fetch(`${voiceServerUrl}/api/voice/join`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(voiceServerSecret && { Authorization: `Bearer ${voiceServerSecret}` }),
      },
      body: JSON.stringify({
        userId: session.user.id,
        guildId,
        channelId,
        // Pass Matrix MXID so voice server can look up Discord token locally
        matrixUserId: matrixChannel?.matrixUserId || null,
      }),
    });

    const voiceData = await voiceResponse.json();

    if (!voiceResponse.ok || !voiceData.success) {
      return NextResponse.json(
        {
          success: false,
          error: voiceData.error || "Failed to join voice channel",
        },
        { status: voiceResponse.status || 500 },
      );
    }

    // Track voice call in database
    if (voiceData.sessionId) {
      await prisma.voiceCall
        .create({
          data: {
            sessionId: voiceData.sessionId,
            userId: session.user.id,
            platform: "DISCORD",
            platformCallId: channelId,
            platformRoomId: `${guildId}:${channelId}`,
            status: "ACTIVE",
            direction: "OUTBOUND",
            startedAt: new Date(),
            metadata: {
              connectionType: voiceData.connectionType || "bot",
              guildId,
            },
            participants: {
              create: {
                platform: "DISCORD",
                identifier: session.user.id,
                name: session.user.name || undefined,
                joinedAt: new Date(),
              },
            },
          },
        })
        .catch((err) => {
          console.error("[Voice Join] Failed to track call:", err);
        });
    }

    // Return LiveKit credentials to client
    return NextResponse.json({
      success: true,
      sessionId: voiceData.sessionId,
      livekit: voiceData.livekit,
      connectionType: voiceData.connectionType || "bot",
    });
  } catch (error) {
    console.error("[Voice Join] Error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to join voice channel" },
      { status: 500 },
    );
  }
}
