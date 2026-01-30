/**
 * Crypto helper functions for Matrix E2EE
 * Pure utility functions that don't depend on React hooks
 */

import type { MatrixClient } from '../types';
import { createDebugLogger } from '@/lib/debug';
import { getCachedCrossSigningState, cacheCrossSigningState } from '../utils/storage';

const log = createDebugLogger('MatrixCrypto');

// Track if we're currently in the process of cross-signing to prevent duplicate attempts
let crossSigningInProgress = false;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type CryptoApi = any;

/**
 * Poll for self-signing key to be cached after bootstrapCrossSigning
 * The SDK's OlmMachine cache updates asynchronously after bootstrap returns
 *
 * CRITICAL: Call this after bootstrapCrossSigning({ setupNewCrossSigning: true })
 * The SDK returns before the OlmMachine cache is populated
 *
 * Uses exponential backoff: check immediately, then 50, 100, 200, 400, 500ms intervals
 * Total max wait: 5000ms (safe timeout that works reliably with SDK)
 */
export async function waitForSelfSigningKeyCache(
  crypto: CryptoApi,
  maxWaitMs: number = 5000
): Promise<boolean> {
  // Check immediately - often already cached
  const immediate = await crypto.getCrossSigningStatus();
  if (immediate.privateKeysCachedLocally?.selfSigningKey) {
    log.log(' Self-signing key cached immediately ✓');
    return true;
  }

  let elapsed = 0;
  let interval = 50;

  while (elapsed < maxWaitMs) {
    await new Promise(r => setTimeout(r, interval));
    elapsed += interval;

    const csStatus = await crypto.getCrossSigningStatus();
    if (csStatus.privateKeysCachedLocally?.selfSigningKey) {
      log.log(` Self-signing key cached after ${elapsed}ms ✓`);
      return true;
    }

    // Exponential backoff: 50 -> 100 -> 200 -> 400 -> 500ms (capped)
    interval = Math.min(interval * 2, 500);
  }

  log.warn(` Self-signing key not cached after ${elapsed}ms`);
  return false;
}

/**
 * Poll for device cross-signing verification with server round-trip
 * This is more reliable than event-based waiting because:
 * 1. Events may never fire or may have already fired
 * 2. We force a server refresh to ensure the signature is persisted
 */
async function pollForCrossSigningVerification(
  crypto: CryptoApi,
  userId: string,
  deviceId: string,
  maxAttempts: number = 20,
  intervalMs: number = 250
): Promise<boolean> {
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    // Force refresh from server on each attempt
    await crypto.getUserDeviceInfo([userId], true);

    const status = await crypto.getDeviceVerificationStatus(userId, deviceId);
    if (status?.crossSigningVerified) {
      log.log(` Cross-signing verified after ${attempt + 1} poll(s) ✓`);
      return true;
    }

    if (attempt < maxAttempts - 1) {
      await new Promise(r => setTimeout(r, intervalMs));
    }
  }

  log.warn(` Cross-signing not verified after ${maxAttempts} polls`);
  return false;
}

/**
 * Verify device is cross-signed and sign it if not
 * Critical for bridge trust (mautrix bridges require cross-signed-tofu)
 *
 * Algorithm fixes based on expert analysis:
 * 1. Use polling instead of unreliable events for cache verification
 * 2. Wait for self-signing key to be cached before attempting to sign
 * 3. Verify server-side persistence with forced refresh
 *
 * OPTIMIZED: Uses cross-signing cache for faster return visits
 */
export async function verifyAndSignDevice(
  matrixClient: MatrixClient,
  crypto: CryptoApi
): Promise<boolean> {
  // Prevent concurrent cross-signing attempts which can cause race conditions
  if (crossSigningInProgress) {
    log.log(' Cross-signing already in progress, skipping duplicate attempt');
    return false;
  }

  crossSigningInProgress = true;

  try {
    const deviceUserId = matrixClient.getSafeUserId();
    const deviceId = matrixClient.getDeviceId();

    if (!deviceId) {
      log.warn(' Cannot verify device - no device ID');
      return false;
    }

    // OPTIMIZATION: Check cache first for fast return visits
    const cachedVerification = getCachedCrossSigningState(deviceUserId, deviceId);
    if (cachedVerification) {
      log.log(` Using cached cross-signing state (verified ${Math.round((Date.now() - cachedVerification) / 1000 / 60)} min ago)`);
      // Still verify with server, but don't block on full process
      const quickStatus = await crypto.getDeviceVerificationStatus(deviceUserId, deviceId);
      if (quickStatus?.crossSigningVerified) {
        log.log(' Device still cross-signed (cache valid) ✓');
        return true;
      }
      // Cache invalid, continue with full verification
      log.log(' Cache invalid, proceeding with full verification');
    }

    // Force refresh device info before checking status (SDK caches this)
    await crypto.getUserDeviceInfo([deviceUserId], true);

    // Check if device is already cross-signed
    const verificationStatus = await crypto.getDeviceVerificationStatus(deviceUserId, deviceId);

    if (verificationStatus?.crossSigningVerified) {
      log.log(' Device is already cross-signed ✓');
      // Cache for faster return visits
      cacheCrossSigningState(deviceUserId, deviceId);
      return true;
    }

    log.log(' Device is NOT cross-signed, attempting to sign...');
    log.log(' Verification status:', {
      crossSigningVerified: verificationStatus?.crossSigningVerified,
      signedByOwner: verificationStatus?.signedByOwner,
      locallyVerified: verificationStatus?.locallyVerified,
    });

    // Check if self-signing key is available (required to sign devices)
    let csStatus = await crypto.getCrossSigningStatus();
    if (!csStatus.privateKeysCachedLocally?.selfSigningKey) {
      log.warn(' Self-signing key not cached - attempting to load...');

      // Try to bootstrap cross-signing to load the keys
      try {
        await crypto.bootstrapCrossSigning({ setupNewCrossSigning: false });

        // CRITICAL FIX: Poll for cache population instead of assuming immediate availability
        const keysCached = await waitForSelfSigningKeyCache(crypto);
        if (!keysCached) {
          log.warn(' Cross-signing keys not loaded after bootstrap - secret storage may need unlock');
          return false;
        }
        log.log(' Cross-signing keys loaded from secret storage ✓');
      } catch (bootstrapErr) {
        log.warn(' Failed to load cross-signing keys:', bootstrapErr);
        return false;
      }
    }

    // Double-check key availability before signing
    csStatus = await crypto.getCrossSigningStatus();
    if (!csStatus.privateKeysCachedLocally?.selfSigningKey) {
      log.warn(' Self-signing key still not available after load attempt');
      return false;
    }

    // Try to sign the device with cross-signing keys
    try {
      log.log(' Calling crossSignDevice...');
      await crypto.crossSignDevice(deviceId);
      log.log(' crossSignDevice completed');

      // CRITICAL FIX: Use polling with server round-trip instead of unreliable events
      // The SDK's crossSignDevice may return before the HTTP upload completes
      // We need to poll with forced server refresh to confirm persistence
      const verified = await pollForCrossSigningVerification(
        crypto,
        deviceUserId,
        deviceId,
        20,  // 20 attempts
        250  // 250ms between attempts = 5 seconds max
      );

      if (verified) {
        log.log(' Device cross-signing verified on server ✓');
        // Cache for faster return visits
        cacheCrossSigningState(deviceUserId, deviceId);
        return true;
      } else {
        // If polling failed, the signature may still be in transit
        // Give it one more second and do a final check
        log.warn(' Polling did not confirm cross-signing, waiting 1s for final check...');
        await new Promise(r => setTimeout(r, 1000));
        await crypto.getUserDeviceInfo([deviceUserId], true);
        const finalStatus = await crypto.getDeviceVerificationStatus(deviceUserId, deviceId);

        if (finalStatus?.crossSigningVerified) {
          log.log(' Device cross-signing confirmed on final check ✓');
          // Cache for faster return visits
          cacheCrossSigningState(deviceUserId, deviceId);
          return true;
        }

        log.error(' Device signing failed - signature not visible on server');
        log.log(' This may indicate a UIA auth failure or network issue');
        return false;
      }
    } catch (signErr) {
      log.warn(' Failed to cross-sign device:', signErr);
      // This can happen if:
      // 1. Self-signing key not available
      // 2. Cross-signing not set up
      // 3. Network error
      // 4. UIA required but not provided
      return false;
    }
  } catch (err) {
    log.error(' Error in verifyAndSignDevice:', err);
    return false;
  } finally {
    crossSigningInProgress = false;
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
 * Trust a single bridge bot device
 * Helper for parallel device verification
 */
async function trustSingleDevice(
  crypto: CryptoApi,
  userId: string,
  deviceId: string
): Promise<void> {
  try {
    // Check current verification status
    const status = await crypto.getDeviceVerificationStatus(userId, deviceId);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const isLocallyVerified = status?.locallyVerified || (status as any)?.localVerified;

    if (status?.crossSigningVerified || isLocallyVerified) {
      log.log(` Device ${deviceId} for ${userId} already verified`);
      return;
    }

    // Mark the device as locally verified (trusted)
    log.log(` Marking device ${deviceId} as trusted for ${userId}...`);
    await crypto.setDeviceVerified(userId, deviceId);
    log.log(` Device ${deviceId} marked as verified ✓`);
  } catch (err) {
    log.warn(` Failed to verify device ${deviceId}:`, err);
  }
}

/**
 * Trust bridge bot devices so encryption keys are shared with them
 * This is necessary because bridge bots are separate Matrix users
 * and need to receive Megolm session keys to decrypt messages
 *
 * For mautrix bridges with trust: cross-signed-tofu:
 * - Our device needs to be cross-signed for bridges to share keys WITH US
 * - We need to trust bridge devices for us to share keys WITH THEM
 *
 * OPTIMIZED: Batches getUserDeviceInfo and parallelizes device verification
 */
export async function trustBridgeBotDevices(
  matrixClient: MatrixClient,
  crypto: CryptoApi,
  bridgeBotUserIds: string[]
): Promise<void> {
  // Also discover bridge bots from rooms (in case some are missing from config)
  const discoveredBots = discoverBridgeBotsFromRooms(matrixClient);
  const allBotIds = [...new Set([...bridgeBotUserIds, ...discoveredBots])];

  if (allBotIds.length === 0) {
    log.log(' No bridge bots to trust');
    return;
  }

  log.log(` Trusting bridge bot devices for ${allBotIds.length} bots`);

  try {
    // OPTIMIZATION: Batch all getUserDeviceInfo into single HTTP call
    const allDeviceInfo = await crypto.getUserDeviceInfo(allBotIds, true);

    // Collect all verification tasks for parallel execution
    const verificationTasks: Promise<void>[] = [];

    for (const botUserId of allBotIds) {
      const botDevices = allDeviceInfo.get(botUserId);

      if (!botDevices || botDevices.size === 0) {
        log.log(` No devices found for ${botUserId}`);
        continue;
      }

      log.log(` Found ${botDevices.size} device(s) for ${botUserId}`);

      // OPTIMIZATION: Queue all device verifications for parallel execution
      for (const [deviceId] of botDevices) {
        verificationTasks.push(trustSingleDevice(crypto, botUserId, deviceId));
      }
    }

    // Execute all verifications in parallel
    if (verificationTasks.length > 0) {
      log.log(` Verifying ${verificationTasks.length} devices in parallel...`);
      await Promise.all(verificationTasks);
      log.log(` All device verifications complete ✓`);
    }
  } catch (err) {
    log.warn(' Failed to batch get device info:', err);
  }
}
