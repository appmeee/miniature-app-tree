import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/db/prisma';
import { MATRIX_CONFIG, getCfAccessHeaders } from '@/lib/matrix/client';
import { encryptCredentials, decryptCredentials } from '@/lib/security/encryption';
import crypto from 'crypto';

// Generate a secure random password
function generatePassword(): string {
  return crypto.randomBytes(32).toString('base64');
}

// Generate Matrix username from user ID (deterministic - NEVER changes for a given user)
function generateMatrixUsername(userId: string): string {
  // Use user ID hash for uniqueness and privacy
  // This is deterministic: same userId always produces same Matrix username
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
    // Find existing Matrix channel for user (there should only ever be ONE)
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
        credentials: true,
      },
    });

    // Track password for response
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
          matrixChannel = { ...matrixChannel, matrixAccessToken: null };
        } else {
          console.log('[Matrix API] Token is valid');
        }
      } catch (err) {
        console.warn('[Matrix API] Token validation failed:', err);
        matrixChannel = { ...matrixChannel, matrixAccessToken: null };
      }
    }

    // If channel exists with matrixUserId but no valid token, try to re-login
    if (matrixChannel?.matrixUserId && !matrixChannel.matrixAccessToken) {
      console.log('[Matrix API] Channel exists but no valid token, attempting re-login...');
      // Decrypt credentials to get password
      try {
        const decrypted = await decryptCredentials(matrixChannel.credentials as string);
        password = decrypted.password;
      } catch {
        // Legacy unencrypted credentials fallback
        password = (matrixChannel.credentials as { password?: string })?.password;
      }

      if (password) {
        const username = matrixChannel.matrixUserId.split(':')[0].replace('@', '');

        try {
          // IMPORTANT: Pass device_id to reuse existing device instead of creating a new one
          // This preserves cross-signing status and crypto keys
          const existingDeviceId = matrixChannel.matrixDeviceId;
          console.log(`[Matrix API] Re-login attempting to reuse device: ${existingDeviceId}`);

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
                // Reuse existing device to preserve cross-signing and crypto keys
                device_id: existingDeviceId,
                initial_device_display_name: `AppMeee Web (${new Date().toISOString().split('T')[0]})`,
              }),
            }
          );

          if (loginResponse.ok) {
            const loginData = await loginResponse.json();
            console.log('[Matrix API] Re-login successful, device:', loginData.device_id, existingDeviceId === loginData.device_id ? '(reused)' : '(NEW - should not happen!)');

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
            // Credentials are stale - delete channel and re-provision
            console.log('[Matrix API] Deleting stale channel, will re-provision...');
            await prisma.channel.delete({ where: { id: matrixChannel.id } });
            matrixChannel = null;
          }
        } catch (err) {
          console.error('[Matrix API] Re-login error:', err);
          matrixChannel = null;
        }
      } else {
        // No password stored, delete and re-provision
        console.log('[Matrix API] No password stored, deleting channel to re-provision...');
        await prisma.channel.delete({ where: { id: matrixChannel.id } });
        matrixChannel = null;
      }
    }

    // If no valid Matrix account exists, provision one
    if (!matrixChannel || !matrixChannel.matrixAccessToken) {
      console.log('[Matrix API] No valid channel, provisioning new account...');
      const result = await provisionMatrixAccount(session.user.id);
      console.log('[Matrix API] Provision result:', result.error ? `Error: ${result.error}` : 'Success');
      if (result.error || !result.channel) {
        return NextResponse.json({ error: result.error || 'Failed to provision' }, { status: result.status || 500 });
      }
      matrixChannel = result.channel;
      password = result.password;
    } else if (!password) {
      // Decrypt credentials to get password
      try {
        const decrypted = await decryptCredentials(matrixChannel.credentials as string);
        password = decrypted.password;
      } catch {
        password = (matrixChannel.credentials as { password?: string })?.password;
      }
    }

    return NextResponse.json({
      provisioned: true,
      userId: matrixChannel!.matrixUserId,
      homeserver: matrixChannel!.matrixHomeserver,
      accessToken: matrixChannel!.matrixAccessToken,
      deviceId: matrixChannel!.matrixDeviceId,
      password,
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

    const username = existingChannel.matrixUserId.split(':')[0].replace('@', '');
    let password: string;
    try {
      const decrypted = await decryptCredentials(existingChannel.credentials as string);
      password = decrypted.password;
    } catch {
      password = (existingChannel.credentials as { password: string }).password;
    }

    console.log(`[Matrix] forceNewDevice for user: ${username}`);

    // Delete ALL devices for this user via admin API (handles expired tokens)
    const adminProxyKey = process.env.MATRIX_ADMIN_PROXY_KEY;
    if (adminProxyKey && existingChannel.matrixUserId) {
      try {
        // First get all devices
        const devicesResponse = await fetch(
          `${MATRIX_CONFIG.homeserverUrl}/_appmeee/admin/devices?userId=${encodeURIComponent(existingChannel.matrixUserId)}`,
          {
            headers: {
              'X-API-Key': adminProxyKey,
              ...getCfAccessHeaders(),
            },
          }
        );

        if (devicesResponse.ok) {
          const devicesData = await devicesResponse.json();
          const devices = devicesData.devices || [];
          console.log(`[Matrix] Found ${devices.length} device(s) to delete`);

          // Delete each device via admin API
          for (const device of devices) {
            try {
              await fetch(
                `${MATRIX_CONFIG.homeserverUrl}/_appmeee/admin/device?userId=${encodeURIComponent(existingChannel.matrixUserId)}&deviceId=${encodeURIComponent(device.device_id)}`,
                {
                  method: 'DELETE',
                  headers: {
                    'X-API-Key': adminProxyKey,
                    ...getCfAccessHeaders(),
                  },
                }
              );
              console.log(`[Matrix] Deleted device ${device.device_id} via admin API`);
            } catch (delErr) {
              console.warn(`[Matrix] Failed to delete device ${device.device_id}:`, delErr);
            }
          }
        }
      } catch (adminErr) {
        console.warn('[Matrix] Admin device cleanup failed:', adminErr);
      }
    }

    // Fallback: Try to delete with user's token (may fail if token expired)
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
        console.log(`[Matrix] Deleted old device ${existingChannel.matrixDeviceId} via user token`);
      } catch (deleteErr) {
        console.warn('[Matrix] Failed to delete old device with user token (continuing):', deleteErr);
      }
    }

    // Login to get a new device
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

    await prisma.channel.update({
      where: { id: existingChannel.id },
      data: {
        matrixAccessToken: data.access_token,
        matrixDeviceId: data.device_id,
      },
    });

    console.log(`[Matrix] Created new device ${data.device_id}`);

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
// IMPORTANT: This creates a deterministic 1:1 mapping between AppMeee User ID and Matrix User ID
// There should NEVER be multiple Matrix users for the same AppMeee user
async function provisionMatrixAccount(userId: string) {
  // First, clean up any existing Matrix channels for this user
  // This ensures we never have duplicate mappings
  const existingChannels = await prisma.channel.findMany({
    where: { userId, type: 'MATRIX' },
    select: { id: true, matrixUserId: true },
  });

  if (existingChannels.length > 0) {
    console.log(`[Matrix Provision] Cleaning up ${existingChannels.length} existing channel(s) before provisioning`);
    await prisma.channel.deleteMany({
      where: { userId, type: 'MATRIX' },
    });
  }

  // Generate deterministic username - this NEVER changes for a given user
  const username = generateMatrixUsername(userId);
  const password = generatePassword();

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
    let actualPassword = password;

    if (!registerResponse.ok) {
      let error;
      try {
        error = await registerResponse.json();
      } catch {
        console.error('[Matrix Provision] Failed to parse error response:', registerResponse.status, registerResponse.statusText);
        return { error: `Matrix server error: ${registerResponse.status} ${registerResponse.statusText}`, status: 500 };
      }

      console.log('[Matrix Provision] Registration error:', error);

      // If user already exists on homeserver, this means:
      // 1. The user was created on a different environment (dev vs prod)
      // 2. Or the homeserver has stale data
      // Solution: Reset password via admin proxy and login (can't truly delete in Synapse)
      if (error.errcode === 'M_USER_IN_USE') {
        console.log(`[Matrix Provision] User ${username} already exists - taking over orphaned account...`);

        const adminProxyKey = process.env.MATRIX_ADMIN_PROXY_KEY;
        if (!adminProxyKey) {
          console.error('[Matrix Provision] MATRIX_ADMIN_PROXY_KEY not configured - cannot recover orphaned user');
          return {
            error: 'MATRIX_ACCOUNT_CONFLICT',
            errorMessage: 'Matrix account conflict. Please contact support.',
            status: 409
          };
        }

        // Reset password via admin proxy (handles token refresh automatically)
        const matrixUserId = `@${username}:${MATRIX_CONFIG.serverName}`;
        try {
          const resetResponse = await fetch(
            `${MATRIX_CONFIG.homeserverUrl}/_appmeee/admin/reset-password`,
            {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'X-API-Key': adminProxyKey,
                ...getCfAccessHeaders(),
              },
              body: JSON.stringify({ userId: matrixUserId, password }),
            }
          );

          if (!resetResponse.ok) {
            const resetError = await resetResponse.json().catch(() => ({}));
            console.error('[Matrix Provision] Failed to reset orphaned user password:', resetError);
            return {
              error: 'MATRIX_ACCOUNT_CONFLICT',
              errorMessage: 'Could not recover orphaned Matrix account.',
              status: 409
            };
          }

          console.log(`[Matrix Provision] Reset password for ${matrixUserId}, logging in...`);

          // Login with the new password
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
                initial_device_display_name: 'AppMeee Web',
              }),
            }
          );

          if (!loginResponse.ok) {
            const loginError = await loginResponse.json().catch(() => ({}));
            console.error('[Matrix Provision] Login after password reset failed:', loginError);
            return { error: loginError.error || 'Login failed after recovery', status: 500 };
          }

          data = await loginResponse.json();
          console.log(`[Matrix Provision] Successfully recovered orphaned user: ${data.user_id}`);
        } catch (cleanupErr) {
          console.error('[Matrix Provision] Error during orphan recovery:', cleanupErr);
          return { error: 'Failed to recover orphaned account', status: 500 };
        }
      } else {
        return { error: error.error || 'Registration failed', status: 500 };
      }
    } else {
      data = await registerResponse.json();
    }

    // Store credentials in database (encrypted)
    console.log(`[Matrix Provision] Storing credentials for user ${userId}, Matrix user: ${data.user_id}`);
    const encryptedCredentials = await encryptCredentials({ password: actualPassword });
    const matrixChannel = await prisma.channel.create({
      data: {
        userId,
        type: 'MATRIX',
        name: 'Matrix',
        accountId: data.user_id,
        matrixAccessToken: data.access_token,
        matrixDeviceId: data.device_id,
        matrixUserId: data.user_id,
        matrixHomeserver: MATRIX_CONFIG.homeserverUrl,
        credentials: encryptedCredentials,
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

    console.log(`[Matrix Provision] Provisioned Matrix account for user ${userId}: ${data.user_id}`);

    return { channel: matrixChannel, password: actualPassword };
  } catch (error) {
    console.error('Error provisioning Matrix account:', error);
    if (error instanceof Error) {
      console.error('[Matrix Provision] Stack:', error.stack);
    }
    return { error: error instanceof Error ? error.message : 'Failed to provision', status: 500 };
  }
}

