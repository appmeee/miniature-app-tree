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
 * Uses exponential backoff: check immediately, then [50, 100, 200, 400, 800]ms
 * Total max wait: 2000ms (configurable via maxWaitMs)
 */
export async function waitForSelfSigningKeyCache(
  crypto: CryptoApi,
  maxWaitMs: number = 2000
): Promise<boolean> {
  // Check immediately - often already cached
  const immediate = await crypto.getCrossSigningStatus();
  if (immediate.privateKeysCachedLocally?.selfSigningKey) {
    log.log(' Self-signing key cached immediately ✓');
    return true;
  }

  const intervals = [50, 100, 200, 400, 800];
  let elapsed = 0;

  for (const interval of intervals) {
    if (elapsed >= maxWaitMs) break;
    await new Promise(r => setTimeout(r, interval));
    elapsed += interval;

    const csStatus = await crypto.getCrossSigningStatus();
    if (csStatus.privateKeysCachedLocally?.selfSigningKey) {
      log.log(` Self-signing key cached after ${elapsed}ms ✓`);
      return true;
    }
  }
  log.warn(` Self-signing key not cached after ${elapsed}ms`);
  return false;
}

/**
 * Poll for device cross-signing verification with server round-trip
 * This is more reliable than event-based waiting because:
 * 1. Events may never fire or may have already fired
 * 2. We force a server refresh to ensure the signature is persisted
 *
 * Optimized polling strategy:
 * - Server refresh only on first attempt + every 3rd attempt (reduces load)
 * - Exponential backoff: 100 -> 200 -> 400 -> 800ms (capped)
 * - Max 10 attempts (~3 seconds total)
 */
async function pollForCrossSigningVerification(
  crypto: CryptoApi,
  userId: string,
  deviceId: string,
  maxAttempts: number = 10
): Promise<boolean> {
  const startTime = Date.now();

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    // Force refresh from server on first attempt and every 3rd attempt
    // This reduces server load while still catching delayed updates
    const shouldRefresh = attempt === 0 || attempt % 3 === 0;
    if (shouldRefresh) {
      await crypto.getUserDeviceInfo([userId], true);
    }

    const status = await crypto.getDeviceVerificationStatus(userId, deviceId);
    if (status?.crossSigningVerified) {
      const elapsed = Date.now() - startTime;
      log.log(` Cross-signing verified after ${attempt + 1} poll(s) (${elapsed}ms) ✓`);
      return true;
    }

    if (attempt < maxAttempts - 1) {
      // Exponential backoff: 100 -> 200 -> 400 -> 800ms (capped)
      const interval = Math.min(100 * Math.pow(2, attempt), 800);
      await new Promise(r => setTimeout(r, interval));
    }
  }

  const elapsed = Date.now() - startTime;
  log.warn(` Cross-signing not verified after ${maxAttempts} polls (${elapsed}ms)`);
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
 * 4. Cache verification state for faster return visits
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

    // OPTIMIZATION: Check local cache first (instant, no network)
    const cachedVerifiedAt = getCachedCrossSigningState(deviceUserId, deviceId);
    if (cachedVerifiedAt) {
      log.log(` Cross-signing cache hit (verified ${Math.round((Date.now() - cachedVerifiedAt) / 1000 / 60)}min ago)`);

      // Quick server check to confirm (single lightweight call)
      // This ensures we don't trust stale cache if keys were reset
      const verificationStatus = await crypto.getDeviceVerificationStatus(deviceUserId, deviceId);
      if (verificationStatus?.crossSigningVerified) {
        log.log(' Device confirmed cross-signed via cache + server ✓');
        return true;
      }
      log.log(' Cache was stale - device no longer verified, proceeding with full flow');
    }

    // Force refresh device info before checking status (SDK caches this)
    await crypto.getUserDeviceInfo([deviceUserId], true);

    // Check if device is already cross-signed
    const verificationStatus = await crypto.getDeviceVerificationStatus(deviceUserId, deviceId);

    if (verificationStatus?.crossSigningVerified) {
      log.log(' Device is already cross-signed ✓');
      // Update cache for next time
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
        10  // 10 attempts with exponential backoff (~3 seconds max)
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
 * Helper function to trust a single device
 * Returns true if device was already verified or successfully verified
 */
async function trustSingleDevice(
  crypto: CryptoApi,
  botUserId: string,
  deviceId: string
): Promise<boolean> {
  try {
    // Check current verification status
    // Note: Property is 'localVerified' not 'locallyVerified' in newer SDK
    const status = await crypto.getDeviceVerificationStatus(botUserId, deviceId);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const isLocallyVerified = status?.locallyVerified || (status as any)?.localVerified;

    if (status?.crossSigningVerified || isLocallyVerified) {
      console.log(`[Matrix Crypto] Device ${deviceId} for ${botUserId} already verified`);
      return true;
    }

    // Mark the device as locally verified (trusted)
    // This tells the SDK to share encryption keys with this device
    console.log(`[Matrix Crypto] Marking device ${deviceId} as trusted for ${botUserId}...`);

    // Use setDeviceVerified to locally trust the device
    // Note: Newer SDK versions only take 2 arguments
    await crypto.setDeviceVerified(botUserId, deviceId);

    // Verify the verification actually worked
    // If setDeviceVerified fails silently or doesn't update status, we need to detect that
    const verifiedStatus = await crypto.getDeviceVerificationStatus(botUserId, deviceId);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const isNowVerified = verifiedStatus?.locallyVerified || (verifiedStatus as any)?.localVerified;
    if (isNowVerified) {
      console.log(`[Matrix Crypto] Device ${deviceId} marked as verified ✓`);
      return true;
    } else {
      console.warn(`[Matrix Crypto] Device ${deviceId} verification may not have worked:`, verifiedStatus);
      return false;
    }
  } catch (deviceErr) {
    console.warn(`[Matrix Crypto] Failed to verify device ${deviceId}:`, deviceErr);
    return false;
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
 * Optimized: Batches getUserDeviceInfo and parallelizes device verification
 */
export async function trustBridgeBotDevices(
  matrixClient: MatrixClient,
  crypto: CryptoApi,
  bridgeBotUserIds: string[]
): Promise<void> {
  console.time('matrix-trust-bots');

  // Also discover bridge bots from rooms (in case some are missing from config)
  const discoveredBots = discoverBridgeBotsFromRooms(matrixClient);
  const allBotIds = [...new Set([...bridgeBotUserIds, ...discoveredBots])];

  log.log(` Trusting bridge bot devices for ${allBotIds.length} bots`);

  if (allBotIds.length === 0) {
    console.timeEnd('matrix-trust-bots');
    return;
  }

  try {
    // Batch fetch all device info in a single call instead of sequential per-bot calls
    const allDeviceInfo = await crypto.getUserDeviceInfo(allBotIds, true);

    // Collect all verification tasks
    const verificationTasks: Promise<boolean>[] = [];

    for (const botUserId of allBotIds) {
      const botDevices = allDeviceInfo.get(botUserId);

      if (!botDevices || botDevices.size === 0) {
        console.log(`[Matrix Crypto] No devices found for ${botUserId}`);
        continue;
      }

      console.log(`[Matrix Crypto] Found ${botDevices.size} device(s) for ${botUserId}`);

      // Queue verification for each device
      for (const [deviceId] of botDevices) {
        verificationTasks.push(trustSingleDevice(crypto, botUserId, deviceId));
      }
    }

    // Run all verifications in parallel
    if (verificationTasks.length > 0) {
      const results = await Promise.all(verificationTasks);
      const successCount = results.filter(Boolean).length;
      console.log(`[Matrix Crypto] Verified ${successCount}/${verificationTasks.length} devices`);
    }
  } catch (err) {
    console.warn(`[Matrix Crypto] Failed to get devices for bots:`, err);
  }

  console.timeEnd('matrix-trust-bots');
}
