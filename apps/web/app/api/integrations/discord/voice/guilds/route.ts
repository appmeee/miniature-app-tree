import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";
import { ChannelType } from "@prisma/client";

interface VoiceChannel {
  id: string;
  name: string;
  position: number;
  userLimit: number;
}

interface Guild {
  id: string;
  name: string;
  icon: string | null;
  voiceChannels: VoiceChannel[];
}

interface GuildsResponse {
  success: boolean;
  guilds?: Guild[];
  error?: string;
  message?: string;
}

/**
 * GET /api/integrations/discord/voice/guilds
 *
 * Fetches the user's Discord guilds and voice channels using their own token.
 * No bot required - uses the user's Discord token from the mautrix bridge.
 *
 * Returns:
 * - success: boolean
 * - guilds: Array of guilds with their voice channels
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
      console.error("[Voice Guilds] VOICE_SERVER_URL not configured");
      return NextResponse.json(
        { success: false, error: "Voice server not configured" },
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
        },
        { status: 400 },
      );
    }

    // Call voice server to fetch user's guilds using their token
    const voiceServerSecret = process.env.VOICE_SERVER_SECRET;
    const voiceResponse = await fetch(
      `${voiceServerUrl}/api/voice/user/guilds?matrixUserId=${encodeURIComponent(matrixChannel.matrixUserId)}`,
      {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
          ...(voiceServerSecret && { Authorization: `Bearer ${voiceServerSecret}` }),
        },
      },
    );

    const data: GuildsResponse = await voiceResponse.json();

    if (!voiceResponse.ok || !data.success) {
      return NextResponse.json(
        {
          success: false,
          error: data.error || "Failed to fetch guilds",
          message: data.message,
        },
        { status: voiceResponse.status || 500 },
      );
    }

    return NextResponse.json({
      success: true,
      guilds: data.guilds || [],
    });
  } catch (error) {
    console.error("[Voice Guilds] Error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch Discord guilds" },
      { status: 500 },
    );
  }
}
