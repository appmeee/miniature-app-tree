import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { DiscordClient } from '@/lib/integrations/discord/client';
import { DiscordVoiceService } from '@/lib/integrations/discord/voice-service';
import type { GuildVoiceState } from '@/lib/integrations/discord/voice';

/**
 * GET /api/integrations/discord/voice
 *
 * Fetches current voice channel state for all Discord guilds the user has access to.
 * This is an on-demand poll - the Discord client connects, fetches voice state, and disconnects.
 *
 * Query params:
 * - guildId (optional): Filter to a specific guild
 *
 * Returns: { voiceStates: GuildVoiceState[] }
 */
export async function GET(request: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const guildIdFilter = searchParams.get('guildId');

    // Initialize Discord client for this user
    const discordClient = new DiscordClient(session.user.id);

    let voiceStates: GuildVoiceState[] = [];

    try {
      await discordClient.initialize();

      // Create voice service to fetch voice state
      const voiceService = new DiscordVoiceService(discordClient);

      if (guildIdFilter) {
        // Fetch voice state for a specific guild
        const guildState = await voiceService.getGuildVoiceState(guildIdFilter);
        if (guildState) {
          voiceStates = [guildState];
        }
      } else {
        // Fetch voice state for all guilds
        voiceStates = await voiceService.getGuildVoiceStates();
      }
    } finally {
      // Always disconnect to clean up the connection
      try {
        await discordClient.disconnect();
      } catch {
        // Ignore disconnect errors
      }
    }

    // Return voice states
    return NextResponse.json({
      voiceStates,
      fetchedAt: new Date().toISOString(),
    });
  } catch (error) {
    console.error('[Discord Voice API] Error fetching voice state:', error);

    // Check for specific error types
    if (error instanceof Error) {
      if (error.message.includes('not found') || error.message.includes('not active')) {
        return NextResponse.json(
          {
            error: 'Discord not connected',
            voiceStates: [],
          },
          { status: 400 }
        );
      }
    }

    return NextResponse.json(
      { error: 'Failed to fetch voice state', voiceStates: [] },
      { status: 500 }
    );
  }
}
