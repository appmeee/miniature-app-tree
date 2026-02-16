"use client";

import { useState, useCallback, useEffect } from "react";
import {
  startRegistration,
  startAuthentication,
} from "@simplewebauthn/browser";
import type {
  PublicKeyCredentialCreationOptionsJSON,
  PublicKeyCredentialRequestOptionsJSON,
  RegistrationResponseJSON,
  AuthenticationResponseJSON,
} from "@simplewebauthn/types";

// ═══════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════

export interface AuthenticatorInfo {
  id: string;
  name: string;
  credentialDeviceType: string;
  transports: string[] | null;
  createdAt: string;
}

export interface RegisterResult {
  authenticator: AuthenticatorInfo;
}

export interface AuthenticateResult {
  ok: boolean;
}

export interface UseWebAuthnReturn {
  /** Register a new passkey for the current user */
  registerPasskey: (name?: string) => Promise<RegisterResult | null>;
  /** Authenticate with a passkey (sign in) */
  authenticateWithPasskey: (
    email?: string,
  ) => Promise<AuthenticateResult | null>;
  /** Whether WebAuthn is supported in the current browser */
  isSupported: boolean;
  /** Whether a WebAuthn operation is in progress */
  isLoading: boolean;
  /** Error message from the last operation, if any */
  error: string | null;
  /** Clear the current error */
  clearError: () => void;
}

// ═══════════════════════════════════════════════════════════════════════════
// ERROR HANDLING
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Parse WebAuthn errors into user-friendly messages
 */
function parseWebAuthnError(error: unknown): string {
  if (error instanceof Error) {
    const message = error.message.toLowerCase();
    const name = error.name.toLowerCase();

    // User cancelled the operation
    if (
      name === "notallowederror" ||
      message.includes("cancelled") ||
      message.includes("canceled") ||
      message.includes("user refused") ||
      message.includes("not allowed")
    ) {
      return "Passkey operation was cancelled";
    }

    // No credentials available
    if (
      message.includes("no credentials") ||
      message.includes("no authenticator")
    ) {
      return "No passkey found for this account";
    }

    // Security key not supported
    if (message.includes("not supported") || name === "notsupportederror") {
      return "Passkeys are not supported on this device";
    }

    // Timeout
    if (name === "timeouterror" || message.includes("timeout")) {
      return "The operation timed out. Please try again.";
    }

    // Invalid state (e.g., trying to register same authenticator twice)
    if (name === "invalidstateerror") {
      return "This passkey is already registered";
    }

    // Security error - usually means origin mismatch or non-HTTPS
    if (name === "securityerror") {
      // Check if we're on HTTPS
      if (
        typeof window !== "undefined" &&
        window.location.protocol !== "https:"
      ) {
        return "Passkeys require HTTPS. Please use a secure connection.";
      }
      // Otherwise it's likely an RP ID mismatch
      return "Security error. The domain may not match the configured passkey settings.";
    }

    // Return the original message if we don't have a specific handler
    return error.message;
  }

  return "An unexpected error occurred";
}

// ═══════════════════════════════════════════════════════════════════════════
// HOOK
// ═══════════════════════════════════════════════════════════════════════════

export function useWebAuthn(): UseWebAuthnReturn {
  const [isSupported, setIsSupported] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Check WebAuthn support on mount
  // Electron on macOS doesn't support navigator.credentials (Touch ID/passkey)
  // due to Chromium sandbox limitations — see electron/electron#24573
  useEffect(() => {
    const checkSupport = () => {
      if (typeof window === "undefined") return;

      // Detect Electron — WebAuthn is broken in Electron's renderer
      const isElectron =
        "electron" in window || navigator.userAgent.includes("Electron");
      if (isElectron) return;

      if (window.PublicKeyCredential) {
        setIsSupported(true);
      }
    };
    checkSupport();
  }, []);

  /**
   * Clear the current error
   */
  const clearError = useCallback(() => {
    setError(null);
  }, []);

  /**
   * Register a new passkey for the current user
   *
   * @param name - Optional name for the passkey (e.g., "MacBook Pro")
   * @returns The registered authenticator info, or null if failed
   */
  const registerPasskey = useCallback(
    async (name?: string): Promise<RegisterResult | null> => {
      if (!isSupported) {
        setError("Passkeys are not supported on this device");
        return null;
      }

      setIsLoading(true);
      setError(null);

      try {
        // Step 1: Get registration options from the server
        const optionsResponse = await fetch(
          "/api/auth/webauthn/register/options",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name }),
          },
        );

        if (!optionsResponse.ok) {
          const errorData = await optionsResponse.json().catch(() => ({}));
          throw new Error(
            errorData.error || "Failed to get registration options",
          );
        }

        const optionsJSON: PublicKeyCredentialCreationOptionsJSON =
          await optionsResponse.json();

        // Step 2: Start the WebAuthn registration ceremony
        let registrationResponse: RegistrationResponseJSON;
        try {
          registrationResponse = await startRegistration({ optionsJSON });
        } catch (webauthnError) {
          throw webauthnError;
        }

        // Step 3: Verify the registration with the server
        const verifyResponse = await fetch(
          "/api/auth/webauthn/register/verify",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              response: registrationResponse,
              name,
            }),
          },
        );

        if (!verifyResponse.ok) {
          const errorData = await verifyResponse.json().catch(() => ({}));
          throw new Error(errorData.error || "Failed to verify registration");
        }

        const result: RegisterResult = await verifyResponse.json();
        return result;
      } catch (err) {
        const errorMessage = parseWebAuthnError(err);
        setError(errorMessage);
        return null;
      } finally {
        setIsLoading(false);
      }
    },
    [isSupported],
  );

  /**
   * Authenticate with a passkey
   *
   * @param email - Optional email to find credentials for a specific user
   *                If not provided, uses discoverable credentials (passwordless)
   * @returns Authentication result, or null if failed
   */
  const authenticateWithPasskey = useCallback(
    async (email?: string): Promise<AuthenticateResult | null> => {
      if (!isSupported) {
        setError("Passkeys are not supported on this device");
        return null;
      }

      setIsLoading(true);
      setError(null);

      try {
        // Step 1: Get authentication options from the server
        const optionsResponse = await fetch(
          "/api/auth/webauthn/authenticate/options",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email }),
          },
        );

        if (!optionsResponse.ok) {
          const errorData = await optionsResponse.json().catch(() => ({}));
          throw new Error(
            errorData.error || "Failed to get authentication options",
          );
        }

        const optionsJSON: PublicKeyCredentialRequestOptionsJSON =
          await optionsResponse.json();

        // Step 2: Start the WebAuthn authentication ceremony
        let authenticationResponse: AuthenticationResponseJSON;
        try {
          authenticationResponse = await startAuthentication({ optionsJSON });
        } catch (webauthnError) {
          throw webauthnError;
        }

        // Step 3: Verify the authentication with the server
        const verifyResponse = await fetch(
          "/api/auth/webauthn/authenticate/verify",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              response: authenticationResponse,
            }),
          },
        );

        if (!verifyResponse.ok) {
          const errorData = await verifyResponse.json().catch(() => ({}));
          throw new Error(errorData.error || "Failed to verify authentication");
        }

        // Step 4: Return success - the server has set the session cookie
        // The caller component should handle navigation to the callback URL
        return { ok: true };
      } catch (err) {
        const errorMessage = parseWebAuthnError(err);
        setError(errorMessage);
        return null;
      } finally {
        setIsLoading(false);
      }
    },
    [isSupported],
  );

  return {
    registerPasskey,
    authenticateWithPasskey,
    isSupported,
    isLoading,
    error,
    clearError,
  };
}
