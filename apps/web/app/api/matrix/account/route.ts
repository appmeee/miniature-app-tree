import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/db/prisma';
import { MATRIX_CONFIG, getCfAccessHeaders } from '@/lib/matrix/client';
import crypto from 'crypto';

// Generate a secure random password
function generatePassword(): string {
  return crypto.randomBytes(32).toString('base64');
}

// Generate Matrix username from user ID (deterministic)
function generateMatrixUsername(userId: string): string {
  // Use user ID hash for uniqueness and privacy
  const hash = crypto.createHash('sha256').update(userId).digest('hex').slice(0, 12);
  return `appmeee_${hash}`;
}

// GET - Retrieve existing Matrix credentials or auto-provision
export async function GET() {
  console.log('[Matrix API] GET request received');

  const session = await auth();
  console.log('[Matrix API] Session:', session?.user?.id ? `User ${session.user.id}` : 'No session');

  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    // Find existing Matrix channel for user
    let matrixChannel = await prisma.channel.findFirst({
      where: {
        userId: session.user.id,
        type: 'MATRIX',
      },
      select: {
        id: true,
        matrixUserId: true,
        matrixHomeserver: true,
        matrixAccessToken: true,
        matrixDeviceId: true,
        credentials: true, // Include password for UIA
      },
    });

    // Track password for response (may come from provision or existing credentials)
    let password: string | undefined;

    // Validate existing token before using it
    if (matrixChannel?.matrixAccessToken) {
      console.log('[Matrix API] Validating existing token...');
      try {
        const whoamiResponse = await fetch(
          `${MATRIX_CONFIG.homeserverUrl}/_matrix/client/v3/account/whoami`,
          {
            headers: {
              'Authorization': `Bearer ${matrixChannel.matrixAccessToken}`,
              ...getCfAccessHeaders(),
            },
          }
        );
        if (!whoamiResponse.ok) {
          console.log('[Matrix API] Token invalid (401), will re-login...');
          // Token is invalid, clear it so we re-login
          matrixChannel = { ...matrixChannel, matrixAccessToken: null };
        } else {
          console.log('[Matrix API] Token is valid');
        }
      } catch (err) {
        console.warn('[Matrix API] Token validation failed:', err);
        matrixChannel = { ...matrixChannel, matrixAccessToken: null };
      }
    }

    // If channel exists with matrixUserId but no token, try to re-login first
    if (matrixChannel?.matrixUserId && !matrixChannel.matrixAccessToken) {
      console.log('[Matrix API] Channel exists but no token, attempting re-login...');
      password = (matrixChannel.credentials as { password?: string })?.password;

      if (password) {
        // Extract username from @username:homeserver format
        const username = matrixChannel.matrixUserId.split(':')[0].replace('@', '');

        try {
          const loginResponse = await fetch(
            `${MATRIX_CONFIG.homeserverUrl}/_matrix/client/v3/login`,
            {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                ...getCfAccessHeaders(),
              },
              body: JSON.stringify({
                type: 'm.login.password',
                identifier: { type: 'm.id.user', user: username },
                password,
                initial_device_display_name: `AppMeee Web (${new Date().toISOString().split('T')[0]})`,
              }),
            }
          );

          if (loginResponse.ok) {
            const loginData = await loginResponse.json();
            console.log('[Matrix API] Re-login successful, new device:', loginData.device_id);

            // Update channel with new credentials
            matrixChannel = await prisma.channel.update({
              where: { id: matrixChannel.id },
              data: {
                matrixAccessToken: loginData.access_token,
                matrixDeviceId: loginData.device_id,
              },
              select: {
                id: true,
                matrixUserId: true,
                matrixHomeserver: true,
                matrixAccessToken: true,
                matrixDeviceId: true,
                credentials: true,
              },
            });
          } else {
            const error = await loginResponse.json();
            console.error('[Matrix API] Re-login failed:', error);
            // Fall through to provision new account
            matrixChannel = null;
          }
        } catch (err) {
          console.error('[Matrix API] Re-login error:', err);
          matrixChannel = null;
        }
      } else {
        // No password stored, need to provision fresh
        matrixChannel = null;
      }
    }

    // If no Matrix account exists, auto-provision one
    if (!matrixChannel || !matrixChannel.matrixAccessToken) {
      console.log('[Matrix API] No existing channel, provisioning new account...');
      const result = await provisionMatrixAccount(session.user.id, session.user.email || '');
      console.log('[Matrix API] Provision result:', result.error ? `Error: ${result.error}` : 'Success');
      if (result.error || !result.channel) {
        return NextResponse.json({ error: result.error || 'Failed to provision' }, { status: result.status || 500 });
      }
      matrixChannel = result.channel;
      password = result.password; // Use password from provision
    } else if (!password) {
      console.log('[Matrix API] Found existing channel:', matrixChannel.id);
      // Extract password from credentials for UIA (User Interactive Auth)
      password = (matrixChannel.credentials as { password?: string })?.password;
    }

    return NextResponse.json({
      provisioned: true,
      userId: matrixChannel!.matrixUserId,
      homeserver: matrixChannel!.matrixHomeserver,
      accessToken: matrixChannel!.matrixAccessToken,
      deviceId: matrixChannel!.matrixDeviceId,
      password, // For client-side UIA when setting up cross-signing
    });
  } catch (error) {
    console.error('[Matrix API] Error fetching Matrix account:', error);
    const message = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json({ error: `Failed to fetch Matrix account: ${message}` }, { status: 500 });
  }
}

// POST - Force new device (for recovery from key conflicts)
export async function POST(request: Request) {
  const session = await auth();

  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const url = new URL(request.url);
  const forceNewDevice = url.searchParams.get('forceNewDevice') === 'true';

  if (!forceNewDevice) {
    return NextResponse.json({ error: 'Missing forceNewDevice parameter' }, { status: 400 });
  }

  try {
    // Find existing Matrix channel for user
    const existingChannel = await prisma.channel.findFirst({
      where: {
        userId: session.user.id,
        type: 'MATRIX',
      },
      select: {
        id: true,
        matrixUserId: true,
        matrixAccessToken: true,
        matrixDeviceId: true,
        credentials: true,
      },
    });

    if (!existingChannel?.credentials || !existingChannel?.matrixUserId) {
      return NextResponse.json({ error: 'No Matrix account found' }, { status: 404 });
    }

    // Use the stored Matrix user ID (which may have a variant suffix)
    // Extract just the username part from @username:homeserver
    const fullUserId = existingChannel.matrixUserId;
    const username = fullUserId.split(':')[0].replace('@', '');
    const password = (existingChannel.credentials as { password: string }).password;

    console.log(`[Matrix] forceNewDevice for user: ${username}`);

    // Try to delete the old device from the server (if we have an access token)
    if (existingChannel.matrixAccessToken && existingChannel.matrixDeviceId) {
      try {
        await fetch(
          `${MATRIX_CONFIG.homeserverUrl}/_matrix/client/v3/devices/${existingChannel.matrixDeviceId}`,
          {
            method: 'DELETE',
            headers: {
              'Authorization': `Bearer ${existingChannel.matrixAccessToken}`,
              'Content-Type': 'application/json',
              ...getCfAccessHeaders(),
            },
            body: JSON.stringify({
              auth: { type: 'm.login.password', identifier: { type: 'm.id.user', user: username }, password },
            }),
          }
        );
        console.log(`[Matrix] Deleted old device ${existingChannel.matrixDeviceId}`);
      } catch (deleteErr) {
        // Ignore deletion errors - device might already be gone or token expired
        console.warn('[Matrix] Failed to delete old device (continuing):', deleteErr);
      }
    }

    // Login again to get a new device
    const loginResponse = await fetch(
      `${MATRIX_CONFIG.homeserverUrl}/_matrix/client/v3/login`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...getCfAccessHeaders(),
        },
        body: JSON.stringify({
          type: 'm.login.password',
          identifier: { type: 'm.id.user', user: username },
          password,
          initial_device_display_name: `AppMeee Web (${new Date().toISOString().split('T')[0]})`,
        }),
      }
    );

    if (!loginResponse.ok) {
      const error = await loginResponse.json();
      console.error('[Matrix] Login failed:', error);
      return NextResponse.json({ error: error.error || 'Login failed' }, { status: 400 });
    }

    const data = await loginResponse.json();

    // Update stored credentials with new device
    await prisma.channel.update({
      where: { id: existingChannel.id },
      data: {
        matrixAccessToken: data.access_token,
        matrixDeviceId: data.device_id,
      },
    });

    console.log(`[Matrix] Created new device ${data.device_id} for user ${session.user.id}`);

    return NextResponse.json({
      provisioned: true,
      userId: data.user_id,
      homeserver: MATRIX_CONFIG.homeserverUrl,
      accessToken: data.access_token,
      deviceId: data.device_id,
    });
  } catch (error) {
    console.error('Error creating new device:', error);
    return NextResponse.json({ error: 'Failed to create new device' }, { status: 500 });
  }
}

// Provision a new Matrix account for a user
async function provisionMatrixAccount(userId: string, email: string) {
  const username = generateMatrixUsername(userId);
  const password = generatePassword();

  // Track which password was actually used for successful registration
  let actualPassword = password;

  try {
    console.log(`[Matrix Provision] Attempting registration for username: ${username} on ${MATRIX_CONFIG.homeserverUrl}`);

    // Try to register on Matrix homeserver
    let registerResponse;
    try {
      registerResponse = await fetch(
        `${MATRIX_CONFIG.homeserverUrl}/_matrix/client/v3/register`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...getCfAccessHeaders(),
          },
          body: JSON.stringify({
            username,
            password,
            initial_device_display_name: 'AppMeee Web',
            auth: { type: 'm.login.dummy' },
          }),
        }
      );
    } catch (fetchError) {
      console.error('[Matrix Provision] Network error connecting to homeserver:', fetchError);
      return { error: 'Cannot connect to Matrix homeserver. Is it running?', status: 503 };
    }

    console.log(`[Matrix Provision] Registration response status: ${registerResponse.status}`);

    let data;

    if (!registerResponse.ok) {
      let error;
      try {
        error = await registerResponse.json();
      } catch {
        console.error('[Matrix Provision] Failed to parse error response:', registerResponse.status, registerResponse.statusText);
        return { error: `Matrix server error: ${registerResponse.status} ${registerResponse.statusText}`, status: 500 };
      }

      console.log('[Matrix Provision] Registration error:', error);

      // If user already exists, try to login instead
      if (error.errcode === 'M_USER_IN_USE') {
        console.log(`Matrix user ${username} exists, attempting login...`);

        // Try to find stored credentials
        const existingChannel = await prisma.channel.findFirst({
          where: { userId, type: 'MATRIX' },
          select: { id: true, credentials: true },
        });

        if (existingChannel?.credentials) {
          // We have stored credentials, try to login
          const loginResponse = await fetch(
            `${MATRIX_CONFIG.homeserverUrl}/_matrix/client/v3/login`,
            {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                ...getCfAccessHeaders(),
              },
              body: JSON.stringify({
                type: 'm.login.password',
                identifier: { type: 'm.id.user', user: username },
                password: (existingChannel.credentials as any).password,
                initial_device_display_name: 'AppMeee Web',
              }),
            }
          );

          if (loginResponse.ok) {
            data = await loginResponse.json();
          } else {
            // Stored credentials failed - homeserver likely reset
            // Auto-recover: delete stale channel and create fresh account
            console.log('[Matrix] Stored credentials invalid, auto-recovering...');
            await prisma.channel.delete({ where: { id: existingChannel.id } });
            console.log('[Matrix] Deleted stale channel, will provision fresh account');
            // Fall through to variant username creation below
          }
        }

        // If login didn't succeed (no data yet), create a new account with variant username
        if (!data) {
          // Username exists on homeserver but we can't login - create variant username
          console.log('[Matrix] Creating new account with variant username...');
          const newPassword = generatePassword();
          const newUsername = `${username}_${Date.now().toString(36)}`;

          const retryRegister = await fetch(
            `${MATRIX_CONFIG.homeserverUrl}/_matrix/client/v3/register`,
            {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                ...getCfAccessHeaders(),
              },
              body: JSON.stringify({
                username: newUsername,
                password: newPassword,
                initial_device_display_name: 'AppMeee Web',
                auth: { type: 'm.login.dummy' },
              }),
            }
          );

          if (retryRegister.ok) {
            data = await retryRegister.json();
            actualPassword = newPassword;
            console.log(`[Matrix] Registered variant user ${newUsername} successfully`);
            // Channel will be created by upsert below
          } else {
            const retryError = await retryRegister.json();
            console.error('[Matrix] Variant registration failed:', retryError);
            return { error: 'Matrix account recovery failed. Please contact support.', status: 400 };
          }
        }
      } else {
        return { error: error.error || 'Registration failed', status: 500 };
      }
    } else {
      data = await registerResponse.json();
    }

    // Store credentials in database
    console.log(`[Matrix Provision] Storing credentials for user ${userId}, Matrix user: ${data.user_id}`);
    const matrixChannel = await prisma.channel.upsert({
      where: {
        userId_type_accountId: {
          userId,
          type: 'MATRIX',
          accountId: data.user_id,
        },
      },
      update: {
        matrixAccessToken: data.access_token,
        matrixDeviceId: data.device_id,
        matrixUserId: data.user_id,
        matrixHomeserver: MATRIX_CONFIG.homeserverUrl,
      },
      create: {
        userId,
        type: 'MATRIX',
        name: 'Matrix',
        accountId: data.user_id,
        matrixAccessToken: data.access_token,
        matrixDeviceId: data.device_id,
        matrixUserId: data.user_id,
        matrixHomeserver: MATRIX_CONFIG.homeserverUrl,
        credentials: { password: actualPassword }, // Store for re-login if needed
      },
      select: {
        id: true,
        matrixUserId: true,
        matrixHomeserver: true,
        matrixAccessToken: true,
        matrixDeviceId: true,
        credentials: true, // Include for UIA
      },
    });

    console.log(`Provisioned Matrix account for user ${userId}: ${data.user_id}`);

    return { channel: matrixChannel, password: actualPassword };
  } catch (error) {
    console.error('Error provisioning Matrix account:', error);
    // Log full stack trace for debugging
    if (error instanceof Error) {
      console.error('[Matrix Provision] Stack:', error.stack);
    }
    return { error: error instanceof Error ? error.message : 'Failed to provision', status: 500 };
  }
}
