/**
 * Crypto helper functions for Matrix E2EE
 * Pure utility functions that don't depend on React hooks
 */

import type { MatrixClient } from '../types';
import { createDebugLogger } from '@/lib/debug';

const log = createDebugLogger('MatrixCrypto');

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
      log.warn(' Cannot verify device - no device ID');
      return false;
    }

    // Check if device is already cross-signed
    const verificationStatus = await crypto.getDeviceVerificationStatus(deviceUserId, deviceId);

    if (verificationStatus?.crossSigningVerified) {
      log.log(' Device is already cross-signed ✓');
      return true;
    }

    log.log(' Device is NOT cross-signed, attempting to sign...');
    log.log(' Verification status:', {
      crossSigningVerified: verificationStatus?.crossSigningVerified,
      signedByOwner: verificationStatus?.signedByOwner,
      locallyVerified: verificationStatus?.locallyVerified,
    });

    // Check if self-signing key is available (required to sign devices)
    const csStatus = await crypto.getCrossSigningStatus();
    if (!csStatus.privateKeysCachedLocally?.selfSigningKey) {
      log.warn(' Self-signing key not cached - cannot sign device');
      log.log(' Attempting to load cross-signing keys from secret storage...');

      // Try to bootstrap cross-signing to load the keys
      try {
        await crypto.bootstrapCrossSigning({ setupNewCrossSigning: false });
        const newCsStatus = await crypto.getCrossSigningStatus();
        if (!newCsStatus.privateKeysCachedLocally?.selfSigningKey) {
          log.warn(' Cross-signing keys still not loaded after bootstrap');
          return false;
        }
        log.log(' Cross-signing keys loaded from secret storage ✓');
      } catch (bootstrapErr) {
        log.warn(' Failed to load cross-signing keys:', bootstrapErr);
        return false;
      }
    }

    // Try to sign the device with cross-signing keys
    try {
      await crypto.crossSignDevice(deviceId);
      log.log(' Device signed successfully with cross-signing keys ✓');

      // Force refresh device info from server to update local cache
      // Without this, getDeviceVerificationStatus may return stale data
      await crypto.getUserDeviceInfo([deviceUserId], true);

      // Verify the signing worked
      const newStatus = await crypto.getDeviceVerificationStatus(deviceUserId, deviceId);
      if (newStatus?.crossSigningVerified) {
        log.log(' Device cross-signing verified ✓');
        return true;
      } else {
        log.warn(' Device sign completed but verification still shows not cross-signed');
        return false;
      }
    } catch (signErr) {
      log.warn(' Failed to cross-sign device:', signErr);
      // This can happen if:
      // 1. Self-signing key not available
      // 2. Cross-signing not set up
      // 3. Network error
      return false;
    }
  } catch (err) {
    log.error(' Error in verifyAndSignDevice:', err);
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
        log.log(' UIA required, authenticating with password...');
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
        log.log(' UIA completed successfully');
        return;
      }
      throw err;
    }
  };
}

/**
 * Discover bridge bots from rooms the user is in
 * Bridge bots typically follow naming patterns like @discordbot:server or @whatsappbot:server
 */
export function discoverBridgeBotsFromRooms(matrixClient: MatrixClient): string[] {
  const bridgeBotPatterns = [
    /^@(whatsapp|discord|slack|signal|telegram|imessage|gmessages|gvoice|linkedin)bot:/i,
    /^@mautrix-/i,  // Mautrix bridge bots
    /^@heisenbridge:/i,  // IRC bridge
  ];

  const discoveredBots = new Set<string>();
  const rooms = matrixClient.getRooms?.() || [];

  for (const room of rooms) {
    const members = room.getJoinedMembers?.() || [];
    for (const member of members) {
      const userId = member.userId;
      if (bridgeBotPatterns.some(pattern => pattern.test(userId))) {
        discoveredBots.add(userId);
      }
    }
  }

  if (discoveredBots.size > 0) {
    log.log(' Discovered bridge bots from rooms:', Array.from(discoveredBots));
  }

  return Array.from(discoveredBots);
}

/**
 * Trust bridge bot devices so encryption keys are shared with them
 * This is necessary because bridge bots are separate Matrix users
 * and need to receive Megolm session keys to decrypt messages
 *
 * For mautrix bridges with trust: cross-signed-tofu:
 * - Our device needs to be cross-signed for bridges to share keys WITH US
 * - We need to trust bridge devices for us to share keys WITH THEM
 */
export async function trustBridgeBotDevices(
  matrixClient: MatrixClient,
  crypto: CryptoApi,
  bridgeBotUserIds: string[]
): Promise<void> {
  // Also discover bridge bots from rooms (in case some are missing from config)
  const discoveredBots = discoverBridgeBotsFromRooms(matrixClient);
  const allBotIds = [...new Set([...bridgeBotUserIds, ...discoveredBots])];

  log.log(` Trusting bridge bot devices for ${allBotIds.length} bots`);

  for (const botUserId of allBotIds) {
    try {
      // Get the bot's devices
      const deviceInfo = await crypto.getUserDeviceInfo([botUserId], true);
      const botDevices = deviceInfo.get(botUserId);

      if (!botDevices || botDevices.size === 0) {
        console.log(`[Matrix Crypto] No devices found for ${botUserId}`);
        continue;
      }

      console.log(`[Matrix Crypto] Found ${botDevices.size} device(s) for ${botUserId}`);

      for (const [deviceId] of botDevices) {
        try {
          // Check current verification status
          // Note: Property is 'localVerified' not 'locallyVerified' in newer SDK
          const status = await crypto.getDeviceVerificationStatus(botUserId, deviceId);
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const isLocallyVerified = status?.locallyVerified || (status as any)?.localVerified;

          if (status?.crossSigningVerified || isLocallyVerified) {
            console.log(`[Matrix Crypto] Device ${deviceId} for ${botUserId} already verified`);
            continue;
          }

          // Mark the device as locally verified (trusted)
          // This tells the SDK to share encryption keys with this device
          console.log(`[Matrix Crypto] Marking device ${deviceId} as trusted for ${botUserId}...`);

          // Use setDeviceVerified to locally trust the device
          // Note: Newer SDK versions only take 2 arguments
          await crypto.setDeviceVerified(botUserId, deviceId);

          // Verify it worked
          const newStatus = await crypto.getDeviceVerificationStatus(botUserId, deviceId);
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const nowVerified = newStatus?.locallyVerified || (newStatus as any)?.localVerified;
          if (nowVerified) {
            console.log(`[Matrix Crypto] Device ${deviceId} marked as verified ✓`);
          } else {
            console.warn(`[Matrix Crypto] Device ${deviceId} verification may not have worked:`, newStatus);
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
