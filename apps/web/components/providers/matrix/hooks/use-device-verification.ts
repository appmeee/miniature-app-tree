/**
 * Matrix device verification hook
 *
 * Handles:
 * - Incoming verification requests
 * - Outgoing verification requests (self-verification)
 * - SAS (Short Authentication String) verification flow
 * - Emoji and decimal comparison
 */

import { useCallback, useState, useRef, useEffect } from "react";
import type { MatrixClient } from "../types";
import type {
  VerificationRequest,
  VerificationPhase,
} from "@/components/security/device-verification-dialog";

export interface UseDeviceVerificationReturn {
  verificationRequest: VerificationRequest | null;
  isVerifying: boolean;
  startSelfVerification: () => Promise<void>;
  clearVerification: () => void;
}

export function useDeviceVerification(
  client: MatrixClient | null,
): UseDeviceVerificationReturn {
  const [verificationRequest, setVerificationRequest] =
    useState<VerificationRequest | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const activeVerificationRef = useRef<any>(null);

  /**
   * Clear the current verification
   */
  const clearVerification = useCallback(() => {
    if (activeVerificationRef.current) {
      try {
        activeVerificationRef.current.cancel?.();
      } catch {
        // Ignore cancel errors
      }
      activeVerificationRef.current = null;
    }
    setVerificationRequest(null);
    setIsVerifying(false);
  }, []);

  /**
   * Update verification phase
   */
  const updatePhase = useCallback(
    (
      phase: VerificationPhase,

      extras?: Partial<VerificationRequest>,
    ) => {
      setVerificationRequest((prev) =>
        prev ? { ...prev, phase, ...extras } : null,
      );
    },
    [],
  );

  /**
   * Start self-verification (verify this device with another trusted device)
   */
  const startSelfVerification = useCallback(async () => {
    if (!client) {
      console.warn("[Matrix Verification] No client available");
      return;
    }

    const crypto = client.getCrypto();
    if (!crypto) {
      console.warn("[Matrix Verification] Crypto not available");
      return;
    }

    setIsVerifying(true);

    try {
      const userId = client.getSafeUserId();
      const deviceId = client.getDeviceId();

      console.log(
        "[Matrix Verification] Starting self-verification for user:",
        userId,
      );

      // Check if we have other devices to verify with
      const userDevices = await crypto.getUserDeviceInfo([userId], true);
      const devices = userDevices.get(userId);

      if (!devices || devices.size <= 1) {
        console.log("[Matrix Verification] No other devices to verify with");
        // If no other devices, we can use bootstrapCrossSigning to self-verify
        // But first check if we have the secret storage key loaded
        try {
          // Check cross-signing status first
          const csStatus = await crypto.getCrossSigningStatus();
          console.log("[Matrix Verification] Cross-signing status:", csStatus);

          // If keys exist but we don't have private keys, user needs to restore first
          if (
            csStatus.publicKeysOnDevice &&
            !csStatus.privateKeysCachedLocally
          ) {
            console.warn(
              "[Matrix Verification] Cross-signing keys exist but private keys not loaded",
            );
            throw new Error(
              "Please restore your security key first to verify this device",
            );
          }

          await crypto.bootstrapCrossSigning({
            setupNewCrossSigning: false, // NEVER create new keys - only load existing
          });
          await crypto.crossSignDevice(deviceId || "");
          console.log("[Matrix Verification] Device self-signed via bootstrap");

          setVerificationRequest({
            phase: "verified",
            userId,
            deviceId: deviceId || undefined,
            displayName: "This Device",
            isSelfVerification: true,
          });
          return;
        } catch (bootstrapErr) {
          const errMsg = (bootstrapErr as Error)?.message || "";
          console.warn("[Matrix Verification] Bootstrap failed:", bootstrapErr);

          // Give a helpful error message based on the failure
          if (
            errMsg.includes("supported algorithm") ||
            errMsg.includes("Could not decrypt") ||
            errMsg.includes("doesn't match the public key")
          ) {
            throw new Error(
              "Please enter your recovery key first to unlock encryption",
            );
          } else if (
            errMsg.includes("security key") ||
            errMsg.includes("restore")
          ) {
            throw bootstrapErr; // Pass through the helpful message
          } else {
            throw new Error(
              "No other verified devices available. Try restoring with your recovery key.",
            );
          }
        }
      }

      // Request verification from other devices
      // The SDK will find a suitable device to verify with
      const verificationRequest = await crypto.requestOwnUserVerification();

      if (!verificationRequest) {
        throw new Error("Failed to start verification request");
      }

      activeVerificationRef.current = verificationRequest;

      // Set initial state
      setVerificationRequest({
        phase: "waiting_accept",
        userId,
        deviceId: deviceId || undefined,
        displayName: "Your Other Device",
        isSelfVerification: true,
        onCancel: async () => {
          verificationRequest.cancel?.();
          clearVerification();
        },
      });

      // Listen for verification phase changes
      const handleChange = () => {
        const phase = verificationRequest.phase;
        console.log("[Matrix Verification] Phase changed:", phase);

        switch (phase) {
          case 1: // Requested
            updatePhase("waiting_accept");
            break;

          case 2: // Ready (accepted)
            // Start SAS verification
            const sasVerifier =
              verificationRequest.startVerification?.("m.sas.v1");
            if (sasVerifier) {
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              sasVerifier
                .then((verifier: any) => {
                  if (verifier?.sasEmojis) {
                    updatePhase("show_sas", {
                      sasEmojis: verifier.sasEmojis.map(
                        (e: { number: number }) => e.number,
                      ),
                      onConfirmSas: async () => {
                        await verifier.confirm();
                      },
                      onRejectSas: async () => {
                        await verifier.cancel();
                        clearVerification();
                      },
                    });
                  } else if (verifier?.sasDecimals) {
                    updatePhase("show_sas", {
                      sasDecimals: verifier.sasDecimals,
                      onConfirmSas: async () => {
                        await verifier.confirm();
                      },
                      onRejectSas: async () => {
                        await verifier.cancel();
                        clearVerification();
                      },
                    });
                  }
                })
                .catch((err: Error) => {
                  console.error("[Matrix Verification] SAS start failed:", err);
                  updatePhase("cancelled");
                });
            }
            break;

          case 3: // Started (SAS in progress)
            updatePhase("waiting_sas");
            break;

          case 4: // Done (success)
            updatePhase("verified");
            activeVerificationRef.current = null;
            setIsVerifying(false);
            break;

          case 5: // Cancelled
            updatePhase("cancelled");
            activeVerificationRef.current = null;
            setIsVerifying(false);
            break;
        }
      };

      verificationRequest.on?.("change", handleChange);
    } catch (err) {
      console.error("[Matrix Verification] Self-verification failed:", err);
      setVerificationRequest({
        phase: "cancelled",
        userId: client.getSafeUserId(),
        displayName: "Verification Failed",
        isSelfVerification: true,
      });
      setIsVerifying(false);
    }
  }, [client, clearVerification, updatePhase]);

  /**
   * Listen for incoming verification requests
   */
  useEffect(() => {
    if (!client) return;

    const crypto = client.getCrypto();
    if (!crypto) return;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const handleVerificationRequest = (request: any) => {
      console.log(
        "[Matrix Verification] Incoming verification request:",
        request,
      );

      if (activeVerificationRef.current) {
        console.log(
          "[Matrix Verification] Already have active verification, ignoring",
        );
        return;
      }

      activeVerificationRef.current = request;
      setIsVerifying(true);

      const userId = request.userId || request.otherUserId;
      const deviceId = request.deviceId || request.otherDeviceId;

      setVerificationRequest({
        phase: "waiting_accept",
        userId,
        deviceId,
        displayName: userId,
        isSelfVerification: userId === client.getSafeUserId(),
        onAccept: async () => {
          await request.accept?.();
        },
        onReject: async () => {
          await request.cancel?.();
          clearVerification();
        },
        onCancel: async () => {
          await request.cancel?.();
          clearVerification();
        },
      });

      // Listen for phase changes
      const handleChange = () => {
        const phase = request.phase;
        console.log("[Matrix Verification] Incoming request phase:", phase);

        if (phase === 4) {
          // Done
          updatePhase("verified");
          activeVerificationRef.current = null;
          setIsVerifying(false);
        } else if (phase === 5) {
          // Cancelled
          updatePhase("cancelled");
          activeVerificationRef.current = null;
          setIsVerifying(false);
        }
      };

      request.on?.("change", handleChange);
    };

    // Listen for verification requests
    crypto.on?.("verificationRequestReceived", handleVerificationRequest);

    return () => {
      crypto.off?.("verificationRequestReceived", handleVerificationRequest);
    };
  }, [client, clearVerification, updatePhase]);

  return {
    verificationRequest,
    isVerifying,
    startSelfVerification,
    clearVerification,
  };
}
