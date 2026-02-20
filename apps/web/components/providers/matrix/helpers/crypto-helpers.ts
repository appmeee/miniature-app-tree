/**
 * Crypto helper functions for Matrix E2EE
 * Pure utility functions that don't depend on React hooks
 */

import type { MatrixClient } from "../types";
import { createDebugLogger } from "@/lib/debug";

const log = createDebugLogger("MatrixCrypto");

// Track if we're currently in the process of cross-signing to prevent duplicate attempts
let crossSigningInProgress = false;

// Track if crossSignDevice was already called this session - avoids redundant server calls
// The signature might be in transit even if the poll timed out
let crossSignDeviceAttemptedThisSession = false;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type CryptoApi = any;

/**
 * Poll for self-signing key to be cached after bootstrapCrossSigning
 * The SDK's OlmMachine cache updates asynchronously after bootstrap returns
 *
 * CRITICAL: Call this after bootstrapCrossSigning({ setupNewCrossSigning: true })
 * The SDK returns before the OlmMachine cache is populated
 */
export async function waitForSelfSigningKeyCache(
  crypto: CryptoApi,
  maxAttempts: number = 20,
  intervalMs: number = 250,
): Promise<boolean> {
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const csStatus = await crypto.getCrossSigningStatus();
    if (csStatus.privateKeysCachedLocally?.selfSigningKey) {
      log.log(` Self-signing key cached after ${attempt + 1} attempt(s) ✓`);
      return true;
    }
    if (attempt < maxAttempts - 1) {
      await new Promise((r) => setTimeout(r, intervalMs));
    }
  }
  log.warn(` Self-signing key not cached after ${maxAttempts} attempts`);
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
  intervalMs: number = 250,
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
      await new Promise((r) => setTimeout(r, intervalMs));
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
 */
export async function verifyAndSignDevice(
  matrixClient: MatrixClient,
  crypto: CryptoApi,
): Promise<boolean> {
  // Prevent concurrent cross-signing attempts which can cause race conditions
  if (crossSigningInProgress) {
    log.log(" Cross-signing already in progress, skipping duplicate attempt");
    return false;
  }

  crossSigningInProgress = true;
  console.time("[Matrix PERF] verifyAndSignDevice total");

  try {
    const deviceUserId = matrixClient.getSafeUserId();
    const deviceId = matrixClient.getDeviceId();

    if (!deviceId) {
      log.warn(" Cannot verify device - no device ID");
      return false;
    }

    // Force refresh device info before checking status (SDK caches this)
    console.time("[Matrix PERF] verifyAndSignDevice: getUserDeviceInfo");
    await crypto.getUserDeviceInfo([deviceUserId], true);
    console.timeEnd("[Matrix PERF] verifyAndSignDevice: getUserDeviceInfo");

    // Check if device is already cross-signed
    const verificationStatus = await crypto.getDeviceVerificationStatus(
      deviceUserId,
      deviceId,
    );

    if (verificationStatus?.crossSigningVerified) {
      log.log(" Device is already cross-signed ✓");
      console.timeEnd("[Matrix PERF] verifyAndSignDevice total");
      return true;
    }

    log.log(" Device is NOT cross-signed, attempting to sign...");
    log.log(" Verification status:", {
      crossSigningVerified: verificationStatus?.crossSigningVerified,
      signedByOwner: verificationStatus?.signedByOwner,
      locallyVerified: verificationStatus?.locallyVerified,
    });

    // Check if self-signing key is available (required to sign devices)
    let csStatus = await crypto.getCrossSigningStatus();
    if (!csStatus.privateKeysCachedLocally?.selfSigningKey) {
      log.warn(" Self-signing key not cached - attempting to load...");

      // Try to bootstrap cross-signing to load the keys
      try {
        console.time(
          "[Matrix PERF] verifyAndSignDevice: bootstrapCrossSigning",
        );
        await crypto.bootstrapCrossSigning({ setupNewCrossSigning: false });
        console.timeEnd(
          "[Matrix PERF] verifyAndSignDevice: bootstrapCrossSigning",
        );

        // Poll for cache population
        console.time(
          "[Matrix PERF] verifyAndSignDevice: waitForSelfSigningKeyCache",
        );
        const keysCached = await waitForSelfSigningKeyCache(crypto);
        console.timeEnd(
          "[Matrix PERF] verifyAndSignDevice: waitForSelfSigningKeyCache",
        );
        if (!keysCached) {
          log.warn(
            " Cross-signing keys not loaded after bootstrap - secret storage may need unlock",
          );
          return false;
        }
        log.log(" Cross-signing keys loaded from secret storage ✓");
      } catch (bootstrapErr) {
        log.warn(" Failed to load cross-signing keys:", bootstrapErr);
        return false;
      }
    }

    // Double-check key availability before signing
    csStatus = await crypto.getCrossSigningStatus();
    if (!csStatus.privateKeysCachedLocally?.selfSigningKey) {
      log.warn(" Self-signing key still not available after load attempt");
      return false;
    }

    // Try to sign the device with cross-signing keys
    try {
      // If already attempted this session, just poll for propagation
      if (crossSignDeviceAttemptedThisSession) {
        log.log(
          " crossSignDevice already attempted this session, polling for propagation...",
        );
        console.time("[Matrix PERF] verifyAndSignDevice: pollForPropagation");
        const verified = await pollForCrossSigningVerification(
          crypto,
          deviceUserId,
          deviceId,
          20, // 20 attempts
          250, // 250ms between attempts = 5 seconds max
        );
        console.timeEnd(
          "[Matrix PERF] verifyAndSignDevice: pollForPropagation",
        );

        if (verified) {
          log.log(" Device cross-signing verified (signature propagated) ✓");
          console.timeEnd("[Matrix PERF] verifyAndSignDevice total");
          return true;
        }
        // If still not verified, fall through to try signing again
        log.warn(" Signature not propagated, will retry crossSignDevice...");
      }

      log.log(" Calling crossSignDevice...");
      console.time("[Matrix PERF] verifyAndSignDevice: crossSignDevice");
      await crypto.crossSignDevice(deviceId);
      crossSignDeviceAttemptedThisSession = true; // Mark that we've attempted signing
      console.timeEnd("[Matrix PERF] verifyAndSignDevice: crossSignDevice");
      log.log(" crossSignDevice completed");

      // Poll with server refresh to confirm persistence
      console.time(
        "[Matrix PERF] verifyAndSignDevice: pollForCrossSigningVerification",
      );
      const verified = await pollForCrossSigningVerification(
        crypto,
        deviceUserId,
        deviceId,
        20, // 20 attempts
        250, // 250ms between attempts = 5 seconds max
      );
      console.timeEnd(
        "[Matrix PERF] verifyAndSignDevice: pollForCrossSigningVerification",
      );

      if (verified) {
        log.log(" Device cross-signing verified on server ✓");
        console.timeEnd("[Matrix PERF] verifyAndSignDevice total");
        return true;
      } else {
        // If polling failed, the signature may still be in transit
        // Give it one more second and do a final check
        log.warn(
          " Polling did not confirm cross-signing, waiting 1s for final check...",
        );
        await new Promise((r) => setTimeout(r, 1000));
        await crypto.getUserDeviceInfo([deviceUserId], true);
        const finalStatus = await crypto.getDeviceVerificationStatus(
          deviceUserId,
          deviceId,
        );

        if (finalStatus?.crossSigningVerified) {
          log.log(" Device cross-signing confirmed on final check ✓");
          console.timeEnd("[Matrix PERF] verifyAndSignDevice total");
          return true;
        }

        log.error(" Device signing failed - signature not visible on server");
        log.log(" This may indicate a UIA auth failure or network issue");
        console.timeEnd("[Matrix PERF] verifyAndSignDevice total");
        return false;
      }
    } catch (signErr) {
      log.warn(" Failed to cross-sign device:", signErr);
      // This can happen if:
      // 1. Self-signing key not available
      // 2. Cross-signing not set up
      // 3. Network error
      // 4. UIA required but not provided
      console.timeEnd("[Matrix PERF] verifyAndSignDevice total");
      return false;
    }
  } catch (err) {
    log.error(" Error in verifyAndSignDevice:", err);
    console.timeEnd("[Matrix PERF] verifyAndSignDevice total");
    return false;
  } finally {
    crossSigningInProgress = false;
  }
}

/**
 * Cross-sign ALL of the current user's devices (not just the current one).
 * Bridges use cross-signed-tofu: they only share Megolm keys with devices
 * that have been signed by the user's self-signing key. If only the current
 * device is signed, other devices (Safari, mobile, desktop) won't receive
 * keys from bridges.
 */
export async function crossSignAllUserDevices(
  matrixClient: MatrixClient,
  crypto: CryptoApi,
): Promise<number> {
  const userId = matrixClient.getSafeUserId();
  const currentDeviceId = matrixClient.getDeviceId();

  // Need self-signing key to sign devices — try to load if not cached
  let csStatus = await crypto.getCrossSigningStatus();
  if (!csStatus.privateKeysCachedLocally?.selfSigningKey) {
    log.log("Self-signing key not cached, attempting to load from secret storage...");
    try {
      await crypto.bootstrapCrossSigning({ setupNewCrossSigning: false });
      const loaded = await waitForSelfSigningKeyCache(crypto);
      if (loaded) {
        csStatus = await crypto.getCrossSigningStatus();
      }
    } catch {
      // Secret storage may be locked — that's fine, we'll skip
    }

    if (!csStatus.privateKeysCachedLocally?.selfSigningKey) {
      log.warn("Cannot cross-sign all devices: self-signing key not available");
      return 0;
    }
  }

  // Get all user devices with a server refresh
  const deviceInfo = await crypto.getUserDeviceInfo([userId], true);
  const userDevices = deviceInfo?.get(userId);
  if (!userDevices || userDevices.size === 0) return 0;

  let signedCount = 0;

  for (const [deviceId] of userDevices) {
    if (deviceId === currentDeviceId) continue; // Already handled by verifyAndSignDevice

    try {
      const status = await crypto.getDeviceVerificationStatus(userId, deviceId);
      if (status?.crossSigningVerified) continue; // Already signed

      log.log(`Cross-signing device ${deviceId}...`);
      await crypto.crossSignDevice(deviceId);

      // Verify it took effect
      await crypto.getUserDeviceInfo([userId], true);
      const newStatus = await crypto.getDeviceVerificationStatus(
        userId,
        deviceId,
      );
      if (newStatus?.crossSigningVerified) {
        log.log(`Device ${deviceId} cross-signed ✓`);
        signedCount++;
      } else {
        log.warn(`Device ${deviceId} cross-sign did not persist`);
      }
    } catch (err) {
      log.warn(
        `Failed to cross-sign device ${deviceId}:`,
        (err as Error).message,
      );
    }
  }

  if (signedCount > 0) {
    log.log(`Cross-signed ${signedCount} additional device(s)`);
  }

  return signedCount;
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
  if (err?.errcode === "M_UNKNOWN_TOKEN") return true;
  if (err?.data?.errcode === "M_UNKNOWN_TOKEN") return true;

  // Check error message
  const message = err?.message?.toLowerCase() || String(error).toLowerCase();
  if (
    message.includes("invalid access token") ||
    message.includes("[401]") ||
    message.includes("m_unknown_token") ||
    message.includes("unauthorized")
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
  password: string | null,
): (makeRequest: (auth: unknown) => Promise<void>) => Promise<void> {
  return async (makeRequest) => {
    try {
      await makeRequest(null);
    } catch (err: unknown) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const uiaErr = err as any;
      if (uiaErr?.data?.flows && password) {
        log.log(" UIA required, authenticating with password...");
        const session = uiaErr?.data?.session;
        await makeRequest({
          type: "m.login.password",
          identifier: {
            type: "m.id.user",
            user: matrixUserId,
          },
          password,
          session,
        });
        log.log(" UIA completed successfully");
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
export function discoverBridgeBotsFromRooms(
  matrixClient: MatrixClient,
): string[] {
  const bridgeBotPatterns = [
    /^@(whatsapp|discord|slack|signal|telegram|imessage|gmessages|gvoice|linkedin)bot:/i,
    /^@mautrix-/i, // Mautrix bridge bots
    /^@heisenbridge:/i, // IRC bridge
  ];

  const discoveredBots = new Set<string>();
  const rooms = matrixClient.getRooms?.() || [];

  for (const room of rooms) {
    const members = room.getJoinedMembers?.() || [];
    for (const member of members) {
      const userId = member.userId;
      if (bridgeBotPatterns.some((pattern) => pattern.test(userId))) {
        discoveredBots.add(userId);
      }
    }
  }

  if (discoveredBots.size > 0) {
    log.log(" Discovered bridge bots from rooms:", Array.from(discoveredBots));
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
  bridgeBotUserIds: string[],
): Promise<void> {
  // Also discover bridge bots from rooms (in case some are missing from config)
  const discoveredBots = discoverBridgeBotsFromRooms(matrixClient);
  const allBotIds = [...new Set([...bridgeBotUserIds, ...discoveredBots])];

  if (allBotIds.length === 0) {
    log.log(" No bridge bots to trust");
    return;
  }

  log.log(` Trusting bridge bot devices for ${allBotIds.length} bots`);
  console.time("[Matrix PERF] trustBridgeBots total");

  let httpCallCount = 0;

  try {
    console.time("[Matrix PERF] getUserDeviceInfo (batched)");
    httpCallCount++;
    const allDeviceInfo = await crypto.getUserDeviceInfo(allBotIds, true);
    console.timeEnd("[Matrix PERF] getUserDeviceInfo (batched)");

    for (const botUserId of allBotIds) {
      const botDevices = allDeviceInfo.get(botUserId);

      if (!botDevices || botDevices.size === 0) {
        console.log(`[Matrix Crypto] No devices found for ${botUserId}`);
        continue;
      }

      console.log(
        `[Matrix Crypto] Found ${botDevices.size} device(s) for ${botUserId}`,
      );

      for (const [deviceId] of botDevices) {
        try {
          // Check current verification status
          // Note: Property is 'localVerified' not 'locallyVerified' in newer SDK
          httpCallCount++;
          const status = await crypto.getDeviceVerificationStatus(
            botUserId,
            deviceId,
          );
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const isLocallyVerified =
            status?.locallyVerified || (status as any)?.localVerified;

          if (status?.crossSigningVerified || isLocallyVerified) {
            console.log(
              `[Matrix Crypto] Device ${deviceId} for ${botUserId} already verified`,
            );
            continue;
          }

          // Mark the device as locally verified (trusted)
          // This tells the SDK to share encryption keys with this device
          console.log(
            `[Matrix Crypto] Marking device ${deviceId} as trusted for ${botUserId}...`,
          );

          // Use setDeviceVerified to locally trust the device
          // Note: Newer SDK versions only take 2 arguments
          httpCallCount++;
          await crypto.setDeviceVerified(botUserId, deviceId);

          // Verify it worked
          httpCallCount++;
          const newStatus = await crypto.getDeviceVerificationStatus(
            botUserId,
            deviceId,
          );
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const nowVerified =
            newStatus?.locallyVerified || (newStatus as any)?.localVerified;
          if (nowVerified) {
            console.log(
              `[Matrix Crypto] Device ${deviceId} marked as verified ✓`,
            );
          } else {
            // Log all status fields to help debug trust failures
            console.warn(
              `[Matrix Crypto] Device ${deviceId} verification may not have persisted:`,
              {
                crossSigningVerified: newStatus?.crossSigningVerified,
                locallyVerified: newStatus?.locallyVerified,
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                localVerified: (newStatus as any)?.localVerified,
                signedByOwner: newStatus?.signedByOwner,
              },
            );
          }
        } catch (deviceErr) {
          console.warn(
            `[Matrix Crypto] Failed to verify device ${deviceId}:`,
            deviceErr,
          );
        }
      }
    }
  } catch (err) {
    console.warn(`[Matrix Crypto] Failed to batch get device info:`, err);
  }

  console.timeEnd("[Matrix PERF] trustBridgeBots total");
  console.log(
    `[Matrix PERF] trustBridgeBots made ${httpCallCount} sequential calls`,
  );
}
