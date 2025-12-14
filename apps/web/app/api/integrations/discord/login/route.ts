import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/db/prisma';
import { createClient, ClientEvent, Preset, MsgType } from 'matrix-js-sdk';

// Discord API endpoints
const DISCORD_API_BASE = 'https://discord.com/api/v9';
const LOGIN_ENDPOINT = `${DISCORD_API_BASE}/auth/login`;
const MFA_ENDPOINT = `${DISCORD_API_BASE}/auth/mfa/totp`;

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { email, password, twoFactorCode, twoFactorTicket } = body;

    // Handle 2FA verification if provided
    if (twoFactorCode && twoFactorTicket) {
      return await handle2FA(twoFactorCode, twoFactorTicket, session.user.id);
    }

    // Otherwise, perform initial login
    return await performLogin(email, password, session.user.id);

  } catch (error) {
    console.error('Discord login error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

async function performLogin(email: string, password: string, userId: string) {
  try {
    // Make login request to Discord
    const response = await fetch(LOGIN_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      },
      body: JSON.stringify({
        login: email,
        password: password,
        undelete: false,
        captcha_key: null,
        gift_code_sku_id: null,
        login_source: null,
      }),
    });

    const data = await response.json();

    // Check for CAPTCHA requirement
    if (data.captcha_key) {
      return NextResponse.json({
        requiresCaptcha: true,
        error: 'Discord requires CAPTCHA verification. Please use a bot token instead.',
      }, { status: 400 });
    }

    // Check for 2FA requirement
    if (data.mfa === true && data.ticket) {
      return NextResponse.json({
        requiresTwoFactor: true,
        ticket: data.ticket,
      });
    }

    // Check for other errors
    if (!response.ok) {
      const errorMessage = data.errors?.login?._errors?.[0]?.message ||
        data.message ||
        'Invalid credentials';

      return NextResponse.json({
        error: errorMessage,
      }, { status: 401 });
    }

    // Success! We have a token
    if (data.token) {
      await sendTokenToMatrixBridge(data.token, userId);

      return NextResponse.json({
        success: true,
        userId: data.user_id,
      });
    }

    return NextResponse.json({
      error: 'Unexpected response from Discord',
    }, { status: 500 });

  } catch (error) {
    console.error('Discord login request failed:', error);
    return NextResponse.json({
      error: 'Failed to connect to Discord',
    }, { status: 500 });
  }
}

async function handle2FA(code: string, ticket: string, userId: string) {
  try {
    const response = await fetch(MFA_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      },
      body: JSON.stringify({
        code: code,
        ticket: ticket,
        gift_code_sku_id: null,
        login_source: null,
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      const errorMessage = data.message || 'Invalid 2FA code';
      return NextResponse.json({
        error: errorMessage,
      }, { status: 401 });
    }

    // Success! We have a token
    if (data.token) {
      await sendTokenToMatrixBridge(data.token, userId);

      return NextResponse.json({
        success: true,
        userId: data.user_id,
      });
    }

    return NextResponse.json({
      error: 'Unexpected response from Discord',
    }, { status: 500 });

  } catch (error) {
    console.error('Discord 2FA request failed:', error);
    return NextResponse.json({
      error: 'Failed to verify 2FA code',
    }, { status: 500 });
  }
}

async function sendTokenToMatrixBridge(token: string, userId: string) {
  try {
    // Get user's Matrix credentials
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { email: true },
    });

    if (!user) {
      throw new Error('User not found');
    }

    // Create Matrix client
    const matrixUserId = `@appmeee_${userId.replace(/-/g, '').substring(0, 15)}:appmeee.local`;
    const matrixPassword = process.env.MATRIX_USER_PASSWORD || 'defaultpassword';

    const client = createClient({
      baseUrl: process.env.MATRIX_HOMESERVER_URL || 'http://localhost:8008',
      userId: matrixUserId,
      deviceId: 'DISCORD_LOGIN_SERVICE',
    });

    // Login to Matrix
    await client.login('m.login.password', {
      user: matrixUserId,
      password: matrixPassword,
    });

    // Wait for sync
    await new Promise<void>((resolve) => {
      client.once(ClientEvent.Sync, (state) => {
        if (state === 'PREPARED') {
          resolve();
        }
      });
      client.startClient();
    });

    // Find or create DM with Discord bridge bot
    const bridgeBotId = '@discordbot:appmeee.local';
    let roomId: string | null = null;

    // Check existing rooms
    const rooms = client.getRooms();
    for (const room of rooms) {
      const members = room.getMembers();
      if (members.length === 2 && members.some(m => m.userId === bridgeBotId)) {
        roomId = room.roomId;
        break;
      }
    }

    // Create DM if not found
    if (!roomId) {
      const result = await client.createRoom({
        preset: Preset.TrustedPrivateChat,
        invite: [bridgeBotId],
        is_direct: true,
      });
      roomId = result.room_id;
    }

    // Send login token command
    await client.sendMessage(roomId, {
      msgtype: MsgType.Text,
      body: `login-token user ${token}`,
    });

    // Stop client
    client.stopClient();

    console.log('[Discord Login] Token sent to bridge successfully');

  } catch (error) {
    console.error('Failed to send token to Matrix bridge:', error);
    // We don't throw here - the login was successful even if bridge communication failed
    // The user can manually send the token if needed
  }
}