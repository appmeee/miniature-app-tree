/**
 * Crypto helper functions for Matrix E2EE
 * Pure utility functions that don't depend on React hooks
 */

import type { MatrixClient } from '../types';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type CryptoApi = any;

/**
 * Verify device is cross-signed and sign it if not
 * Critical for bridge trust (mautrix bridges require cross-signed-tofu)
 */
export async function verifyAndSignDevice(
  matrixClient: MatrixClient,
  crypto: CryptoApi
): Promise<boolean> {
  try {
    const deviceUserId = matrixClient.getSafeUserId();
    const deviceId = matrixClient.getDeviceId();

    if (!deviceId) {
      console.warn('[Matrix Crypto] Cannot verify device - no device ID');
      return false;
    }

    // Check if device is already cross-signed
    const verificationStatus = await crypto.getDeviceVerificationStatus(deviceUserId, deviceId);

    if (verificationStatus?.crossSigningVerified) {
      console.log('[Matrix Crypto] Device is already cross-signed ✓');
      return true;
    }

    console.log('[Matrix Crypto] Device is NOT cross-signed, attempting to sign...');
    console.log('[Matrix Crypto] Verification status:', {
      crossSigningVerified: verificationStatus?.crossSigningVerified,
      signedByOwner: verificationStatus?.signedByOwner,
      locallyVerified: verificationStatus?.locallyVerified,
    });

    // Try to sign the device with cross-signing keys
    // This requires the self-signing key to be available (loaded from secret storage)
    try {
      await crypto.crossSignDevice(deviceId);
      console.log('[Matrix Crypto] Device signed successfully with cross-signing keys ✓');

      // Verify the signing worked
      const newStatus = await crypto.getDeviceVerificationStatus(deviceUserId, deviceId);
      if (newStatus?.crossSigningVerified) {
        console.log('[Matrix Crypto] Device cross-signing verified after explicit sign ✓');
        return true;
      } else {
        console.warn('[Matrix Crypto] Device sign completed but verification still shows not cross-signed');
        return false;
      }
    } catch (signErr) {
      console.warn('[Matrix Crypto] Failed to cross-sign device:', signErr);
      // This can happen if:
      // 1. Self-signing key not available
      // 2. Cross-signing not set up
      // 3. Network error
      return false;
    }
  } catch (err) {
    console.error('[Matrix Crypto] Error in verifyAndSignDevice:', err);
    return false;
  }
}

/**
 * Check if an error is an authentication error (token expired, etc.)
 */
export function isAuthError(error: unknown): boolean {
  const err = error as {
    httpStatus?: number;
    errcode?: string;
    data?: { errcode?: string };
    message?: string;
    name?: string;
  };

  // Check HTTP status
  if (err?.httpStatus === 401) return true;

  // Check Matrix error codes
  if (err?.errcode === 'M_UNKNOWN_TOKEN') return true;
  if (err?.data?.errcode === 'M_UNKNOWN_TOKEN') return true;

  // Check error message
  const message = err?.message?.toLowerCase() || String(error).toLowerCase();
  if (
    message.includes('invalid access token') ||
    message.includes('[401]') ||
    message.includes('m_unknown_token') ||
    message.includes('unauthorized')
  ) {
    return true;
  }

  return false;
}

/**
 * Get UIA (User Interactive Authentication) callback for cross-signing operations
 */
export function createUiaCallback(
  matrixUserId: string,
  password: string | null
): (makeRequest: (auth: unknown) => Promise<void>) => Promise<void> {
  return async (makeRequest) => {
    try {
      await makeRequest(null);
    } catch (err: unknown) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const uiaErr = err as any;
      if (uiaErr?.data?.flows && password) {
        console.log('[Matrix Crypto] UIA required, authenticating with password...');
        const session = uiaErr?.data?.session;
        await makeRequest({
          type: 'm.login.password',
          identifier: {
            type: 'm.id.user',
            user: matrixUserId,
          },
          password,
          session,
        });
        console.log('[Matrix Crypto] UIA completed successfully');
        return;
      }
      throw err;
    }
  };
}

/**
 * Trust bridge bot devices so encryption keys are shared with them
 * This is necessary because bridge bots are separate Matrix users
 * and need to receive Megolm session keys to decrypt messages
 */
export async function trustBridgeBotDevices(
  matrixClient: MatrixClient,
  crypto: CryptoApi,
  bridgeBotUserIds: string[]
): Promise<void> {
  console.log('[Matrix Crypto] Trusting bridge bot devices for:', bridgeBotUserIds);

  for (const botUserId of bridgeBotUserIds) {
    try {
      // Get the bot's devices
      const deviceInfo = await crypto.getUserDeviceInfo([botUserId], true);
      const botDevices = deviceInfo.get(botUserId);

      if (!botDevices || botDevices.size === 0) {
        console.log(`[Matrix Crypto] No devices found for ${botUserId}`);
        continue;
      }

      console.log(`[Matrix Crypto] Found ${botDevices.size} device(s) for ${botUserId}`);

      for (const [deviceId, device] of botDevices) {
        try {
          // Check current verification status
          const status = await crypto.getDeviceVerificationStatus(botUserId, deviceId);

          if (status?.crossSigningVerified || status?.locallyVerified) {
            console.log(`[Matrix Crypto] Device ${deviceId} for ${botUserId} already verified`);
            continue;
          }

          // Mark the device as locally verified (trusted)
          // This tells the SDK to share encryption keys with this device
          console.log(`[Matrix Crypto] Marking device ${deviceId} as trusted for ${botUserId}`);

          // Use setDeviceVerified to locally trust the device
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          if (typeof (crypto as any).setDeviceVerified === 'function') {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            await (crypto as any).setDeviceVerified(botUserId, deviceId, true);
            console.log(`[Matrix Crypto] Device ${deviceId} marked as verified ✓`);
          } else {
            // Alternative: try using the device verification API
            console.log(`[Matrix Crypto] setDeviceVerified not available, device info:`, {
              deviceId,
              keys: device.keys ? Object.keys(device.keys) : 'none',
            });
          }
        } catch (deviceErr) {
          console.warn(`[Matrix Crypto] Failed to verify device ${deviceId}:`, deviceErr);
        }
      }
    } catch (err) {
      console.warn(`[Matrix Crypto] Failed to get devices for ${botUserId}:`, err);
    }
  }
}
