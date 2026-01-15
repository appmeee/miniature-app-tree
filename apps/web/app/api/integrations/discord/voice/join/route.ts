import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { z } from 'zod';

const joinSchema = z.object({
  guildId: z.string().min(1),
  channelId: z.string().min(1),
});

/**
 * POST /api/integrations/discord/voice/join
 *
 * Joins a Discord voice channel via the voice relay server.
 * Returns LiveKit connection credentials for WebRTC audio.
 *
 * Request body:
 * - guildId: Discord guild ID
 * - channelId: Discord voice channel ID
 *
 * Returns:
 * - success: boolean
 * - sessionId: string (voice session ID)
 * - livekit: { serverUrl, token, roomName }
 */
export async function POST(request: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    // Parse and validate request body
    const body = await request.json();
    const result = joinSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        { success: false, error: 'Invalid request: guildId and channelId required' },
        { status: 400 }
      );
    }

    const { guildId, channelId } = result.data;

    // Get voice server URL from environment
    const voiceServerUrl = process.env.VOICE_SERVER_URL;
    if (!voiceServerUrl) {
      console.error('[Voice Join] VOICE_SERVER_URL not configured');
      return NextResponse.json(
        { success: false, error: 'Voice server not configured' },
        { status: 503 }
      );
    }

    // Forward request to voice server
    const voiceResponse = await fetch(`${voiceServerUrl}/api/voice/join`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        userId: session.user.id,
        guildId,
        channelId,
      }),
    });

    const voiceData = await voiceResponse.json();

    if (!voiceResponse.ok || !voiceData.success) {
      return NextResponse.json(
        { success: false, error: voiceData.error || 'Failed to join voice channel' },
        { status: voiceResponse.status || 500 }
      );
    }

    // Return LiveKit credentials to client
    return NextResponse.json({
      success: true,
      sessionId: voiceData.sessionId,
      livekit: voiceData.livekit,
    });
  } catch (error) {
    console.error('[Voice Join] Error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to join voice channel' },
      { status: 500 }
    );
  }
}
