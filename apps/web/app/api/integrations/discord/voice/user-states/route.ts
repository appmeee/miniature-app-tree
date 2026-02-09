import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";
import { ChannelType } from "@prisma/client";

interface VoiceParticipant {
  memberId: string;
  username: string;
  displayName: string;
  avatar: string | null;
  guildId: string;
  channelId: string;
  selfMute: boolean;
  selfDeaf: boolean;
  serverMute: boolean;
  serverDeaf: boolean;
  streaming: boolean;
  video: boolean;
}

interface ChannelVoiceState {
  channelId: string;
  channelName: string;
  participants: VoiceParticipant[];
}

interface GuildVoiceState {
  guildId: string;
  guildName: string;
  guildIcon: string | null;
  channels: ChannelVoiceState[];
}

interface UserVoiceStatesResponse {
  success: boolean;
  voiceStates?: GuildVoiceState[];
  fetchedAt?: string;
  error?: string;
  message?: string;
}

/**
 * GET /api/integrations/discord/voice/user-states
 *
 * Fetches real-time voice states using the user's own Discord connection.
 * No bot required - uses the user's Discord token via Gateway connection.
 *
 * Returns:
 * - success: boolean
 * - voiceStates: Array of guilds with channels and participants
 */
export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    // Get voice server URL from environment
    const voiceServerUrl = process.env.VOICE_SERVER_URL;
    if (!voiceServerUrl) {
      console.error("[Voice User States] VOICE_SERVER_URL not configured");
      return NextResponse.json(
        {
          success: false,
          error: "Voice server not configured",
          voiceStates: [],
        },
        { status: 503 },
      );
    }

    // Get user's Matrix MXID from our Channel table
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

    if (!matrixChannel?.matrixUserId) {
      return NextResponse.json(
        {
          success: false,
          error: "Matrix not connected",
          message: "Please connect your Matrix account first",
          voiceStates: [],
        },
        { status: 400 },
      );
    }

    // Call voice server to fetch user's voice states using their client
    const voiceServerSecret = process.env.VOICE_SERVER_SECRET;
    const voiceResponse = await fetch(
      `${voiceServerUrl}/api/voice/user/states?userId=${encodeURIComponent(session.user.id)}&matrixUserId=${encodeURIComponent(matrixChannel.matrixUserId)}`,
      {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
          ...(voiceServerSecret && { Authorization: `Bearer ${voiceServerSecret}` }),
        },
      },
    );

    const data: UserVoiceStatesResponse = await voiceResponse.json();

    if (!voiceResponse.ok || !data.success) {
      return NextResponse.json(
        {
          success: false,
          error: data.error || "Failed to fetch voice states",
          message: data.message,
          voiceStates: [],
        },
        { status: voiceResponse.status || 500 },
      );
    }

    return NextResponse.json({
      success: true,
      voiceStates: data.voiceStates || [],
      fetchedAt: data.fetchedAt,
    });
  } catch (error) {
    console.error("[Voice User States] Error:", error);
    return NextResponse.json(
      {
        success: false,
        error: "Failed to fetch voice states",
        voiceStates: [],
      },
      { status: 500 },
    );
  }
}
