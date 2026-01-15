import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { z } from 'zod';

const leaveSchema = z.object({
  sessionId: z.string().min(1),
});

/**
 * POST /api/integrations/discord/voice/leave
 *
 * Leaves a Discord voice channel via the voice relay server.
 *
 * Request body:
 * - sessionId: Voice session ID from join response
 *
 * Returns:
 * - success: boolean
 */
export async function POST(request: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    // Parse and validate request body
    const body = await request.json();
    const result = leaveSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        { success: false, error: 'Invalid request: sessionId required' },
        { status: 400 }
      );
    }

    const { sessionId } = result.data;

    // Get voice server URL from environment
    const voiceServerUrl = process.env.VOICE_SERVER_URL;
    if (!voiceServerUrl) {
      console.error('[Voice Leave] VOICE_SERVER_URL not configured');
      return NextResponse.json(
        { success: false, error: 'Voice server not configured' },
        { status: 503 }
      );
    }

    // Forward request to voice server
    const voiceResponse = await fetch(`${voiceServerUrl}/api/voice/leave`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ sessionId }),
    });

    const voiceData = await voiceResponse.json();

    if (!voiceResponse.ok) {
      return NextResponse.json(
        { success: false, error: voiceData.error || 'Failed to leave voice channel' },
        { status: voiceResponse.status || 500 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('[Voice Leave] Error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to leave voice channel' },
      { status: 500 }
    );
  }
}
