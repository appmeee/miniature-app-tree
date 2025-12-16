import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { DiscordClient } from '@/lib/integrations/discord/client';
import { z } from 'zod';
import { prisma } from '@/lib/db/prisma';

const DISCORD_REDIRECT_URI = process.env.DISCORD_REDIRECT_URI || 'https://localhost:3000/api/integrations/discord/auth';

const stateSchema = z.object({
  userId: z.string(),
  returnUrl: z.string().optional(),
});

export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const searchParams = request.nextUrl.searchParams;
    const code = searchParams.get('code');
    const state = searchParams.get('state');
    const error = searchParams.get('error');
    const guildId = searchParams.get('guild_id');

    // Log all query parameters for debugging
    console.log('Discord OAuth Callback - Query params:', {
      code: code ? 'present' : 'missing',
      state: state ? 'present' : 'missing',
      error,
      guildId,
      allParams: Object.fromEntries(searchParams.entries())
    });

    // Handle OAuth error
    if (error) {
      console.error('Discord OAuth error:', error);
      return NextResponse.redirect(
        new URL(`/app?error=discord_${error}`, request.url)
      );
    }

    // If no code, initiate OAuth flow
    if (!code) {
      const discordClient = new DiscordClient(session.user.id);

      // Create state parameter
      const stateData = {
        userId: session.user.id,
        returnUrl: searchParams.get('returnUrl') || '/app',
      };

      const state = Buffer.from(JSON.stringify(stateData)).toString('base64');
      const authUrl = discordClient.getAuthUrl(state);

      console.log('Discord OAuth URL:', authUrl);
      console.log('State being sent:', state);
      console.log('Environment variables check:');
      console.log('DISCORD_CLIENT_ID:', process.env.DISCORD_CLIENT_ID);
      console.log('DISCORD_REDIRECT_URI:', DISCORD_REDIRECT_URI);

      return NextResponse.redirect(authUrl);
    }

    // Handle OAuth callback
    if (code) {
      // For bot authorization (when guild_id is present), Discord doesn't return state
      // This is a known Discord behavior
      if (!state && !guildId) {
        console.error('Discord OAuth: State parameter missing and no guild_id');
        return NextResponse.json({
          error: 'Bad request',
          details: 'State parameter is required for security'
        }, { status: 400 });
      }

      try {
        // Decode state if present, otherwise use session data
        let stateData;
        if (state) {
          stateData = stateSchema.parse(
            JSON.parse(Buffer.from(state, 'base64').toString())
          );
        } else {
          // For bot authorization, use session data directly
          console.log('Bot authorization detected (guild_id present, no state)');
          stateData = {
            userId: session.user.id,
            returnUrl: '/app'
          };
        }

        // Verify user matches
        if (stateData.userId !== session.user.id) {
          throw new Error('State mismatch');
        }

        // Exchange code for tokens
        const discordClient = new DiscordClient(session.user.id);
        const { accessToken, guildName, username } = await discordClient.handleCallback(code, guildId || undefined);

        console.log('[Discord OAuth] Callback successful:', { username, guildName, hasToken: !!accessToken });

        // Send token to Matrix bridge if Matrix is configured
        try {
          await sendTokenToMatrixBridge(accessToken, session.user.id);
          console.log('[Discord OAuth] Token sent to Matrix bridge');
        } catch (bridgeErr) {
          console.error('[Discord OAuth] Failed to send token to bridge:', bridgeErr);
          // Continue anyway - token is stored and user can manually trigger bridge login
        }

        // Redirect to success page
        return NextResponse.redirect(
          new URL(
            `${stateData.returnUrl || '/'}?success=discord${username ? `&username=${encodeURIComponent(username)}` : ''}${guildName ? `&guild=${encodeURIComponent(guildName)}` : ''}`,
            request.url
          )
        );
      } catch (error) {
        console.error('Discord OAuth callback error:', error);
        return NextResponse.redirect(
          new URL('/app?error=discord_oauth_failed', request.url)
        );
      }
    }

    return NextResponse.json({ error: 'Bad request' }, { status: 400 });
  } catch (error) {
    console.error('Discord auth route error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// Send the Discord access token to the Matrix bridge
async function sendTokenToMatrixBridge(token: string, userId: string) {
  // Check if Matrix is configured
  const matrixHomeserver = process.env.MATRIX_HOMESERVER_URL;
  if (!matrixHomeserver) {
    console.log('[Discord OAuth] Matrix not configured, skipping bridge token send');
    return;
  }

  // Get the user's Matrix credentials
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { email: true },
  });

  if (!user) {
    throw new Error('User not found');
  }

  // Import matrix-js-sdk dynamically to avoid server-side issues
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const matrixSdk = await import('matrix-js-sdk') as any;
  const createClient = matrixSdk.createClient;

  // Create Matrix user ID from app user ID
  const matrixUserId = `@appmeee_${userId.replace(/-/g, '').substring(0, 15)}:appmeee.local`;
  const matrixPassword = process.env.MATRIX_USER_PASSWORD || 'defaultpassword';

  console.log('[Discord OAuth] Creating Matrix client for user:', matrixUserId);

  const client = createClient({
    baseUrl: matrixHomeserver,
    userId: matrixUserId,
    deviceId: 'DISCORD_OAUTH_SERVICE',
  });

  try {
    // Login to Matrix
    await client.login('m.login.password', {
      user: matrixUserId,
      password: matrixPassword,
    });

    // Wait for initial sync
    await new Promise<void>((resolve, reject) => {
      const timeout = setTimeout(() => {
        reject(new Error('Matrix sync timeout'));
      }, 30000);

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (client as any).once('sync', (state: string) => {
        clearTimeout(timeout);
        if (state === 'PREPARED' || state === 'SYNCING') {
          resolve();
        } else {
          reject(new Error(`Matrix sync failed with state: ${state}`));
        }
      });
      client.startClient({ initialSyncLimit: 10 });
    });

    // Find or create DM with Discord bridge bot
    const bridgeBotId = process.env.DISCORD_BRIDGE_BOT_ID || '@discordbot:appmeee.local';
    let roomId: string | null = null;

    // Check existing rooms for DM with bridge bot
    const rooms = client.getRooms();
    for (const room of rooms) {
      const members = room.getMembers();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      if (members.length === 2 && members.some((m: any) => m.userId === bridgeBotId)) {
        roomId = room.roomId;
        console.log('[Discord OAuth] Found existing DM with bridge bot:', roomId);
        break;
      }
    }

    // Create DM if not found
    if (!roomId) {
      console.log('[Discord OAuth] Creating new DM with bridge bot:', bridgeBotId);
      const result = await client.createRoom({
        preset: 'trusted_private_chat',
        invite: [bridgeBotId],
        is_direct: true,
      });
      roomId = result.room_id;
    }

    // Send the login-token command to the bridge
    // mautrix-discord expects: login-token user <token>
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await (client as any).sendMessage(roomId, {
      msgtype: 'm.text',
      body: `login-token user ${token}`,
    });

    console.log('[Discord OAuth] Sent login-token command to bridge');

  } finally {
    // Clean up Matrix client
    client.stopClient();
  }
}