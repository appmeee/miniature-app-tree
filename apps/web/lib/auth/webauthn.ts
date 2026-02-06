/**
 * WebAuthn configuration and utilities for passkey authentication
 *
 * Uses @simplewebauthn/server for server-side operations
 * RP (Relying Party) configuration is environment-specific
 */

import type {
  GenerateRegistrationOptionsOpts,
  GenerateAuthenticationOptionsOpts,
  VerifyRegistrationResponseOpts,
  VerifyAuthenticationResponseOpts,
} from '@simplewebauthn/server';
import {
  generateRegistrationOptions,
  verifyRegistrationResponse,
  generateAuthenticationOptions,
  verifyAuthenticationResponse,
} from '@simplewebauthn/server';
import type {
  AuthenticatorTransportFuture,
  RegistrationResponseJSON,
  AuthenticationResponseJSON,
} from '@simplewebauthn/types';

// ═══════════════════════════════════════════════════════════════════════════
// CONFIGURATION
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Get Relying Party configuration from environment
 * Uses NEXTAUTH_URL as fallback for automatic configuration
 */
export function getWebAuthnConfig() {
  // Try explicit WebAuthn config first, then fall back to NEXTAUTH_URL
  const baseUrl = process.env.WEBAUTHN_ORIGIN ||
                  process.env.NEXTAUTH_URL ||
                  'https://localhost:3000';

  // Parse the URL to extract hostname for rpID
  let parsedHost = 'localhost';
  let parsedProtocol = 'https:';
  try {
    const url = new URL(baseUrl);
    parsedHost = url.hostname;
    parsedProtocol = url.protocol;
  } catch {
    // Fall back to localhost if URL parsing fails
  }

  // rpID should be the base domain without www for maximum compatibility
  // This allows passkeys to work on both www.example.com and example.com
  const baseHostname = parsedHost.replace(/^www\./, '');
  const rpID = process.env.WEBAUTHN_RP_ID || baseHostname;
  const rpName = process.env.WEBAUTHN_RP_NAME || 'AppMeee';

  // Allow both www and non-www origins for flexibility
  // Users may access from either URL variant
  const origins: string[] = [`${parsedProtocol}//${baseHostname}`];
  if (!baseHostname.startsWith('localhost') && !baseHostname.includes(':')) {
    origins.push(`${parsedProtocol}//www.${baseHostname}`);
  }

  return { rpID, rpName, origins };
}

// ═══════════════════════════════════════════════════════════════════════════
// ENCODING UTILITIES
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Convert a Buffer to base64url string (used by SimpleWebAuthn v13+)
 */
export function bufferToBase64url(buffer: Buffer): string {
  return buffer.toString('base64url');
}

/**
 * Convert a base64url string back to Buffer
 */
export function base64urlToBuffer(base64url: string): Buffer {
  return Buffer.from(base64url, 'base64url');
}

/**
 * Convert a Buffer to Uint8Array (used by SimpleWebAuthn for public keys)
 */
export function bufferToUint8Array(buffer: Buffer): Uint8Array<ArrayBuffer> {
  // Create a new ArrayBuffer and copy the buffer contents
  // This ensures we get a proper ArrayBuffer, not ArrayBufferLike
  const arrayBuffer = new ArrayBuffer(buffer.length);
  const uint8Array = new Uint8Array(arrayBuffer);
  for (let i = 0; i < buffer.length; i++) {
    uint8Array[i] = buffer[i];
  }
  return uint8Array;
}

// ═══════════════════════════════════════════════════════════════════════════
// REGISTRATION (Adding a new passkey)
// ═══════════════════════════════════════════════════════════════════════════

export interface UserForRegistration {
  id: string;
  email: string;
  name: string | null;
}

export interface ExistingAuthenticator {
  credentialID: Buffer;
  transports: AuthenticatorTransportFuture[] | null;
}

/**
 * Generate registration options for adding a new passkey
 *
 * @param user - The user adding the passkey
 * @param existingAuthenticators - User's existing passkeys (to prevent duplicates)
 */
export async function generatePasskeyRegistrationOptions(
  user: UserForRegistration,
  existingAuthenticators: ExistingAuthenticator[]
) {
  const { rpID, rpName } = getWebAuthnConfig();

  // Convert user ID to Uint8Array for SimpleWebAuthn
  const userIDBuffer = Buffer.from(user.id, 'utf-8');
  const userIDUint8 = new Uint8Array(userIDBuffer);

  const options: GenerateRegistrationOptionsOpts = {
    rpName,
    rpID,
    userID: userIDUint8,
    userName: user.email,
    userDisplayName: user.name || user.email,
    // Prevent re-registering existing authenticators
    excludeCredentials: existingAuthenticators.map((auth) => ({
      id: bufferToBase64url(auth.credentialID),
      transports: auth.transports || undefined,
    })),
    authenticatorSelection: {
      // Platform authenticators (Touch ID, Face ID, Windows Hello) or roaming (security keys)
      authenticatorAttachment: undefined, // Allow both
      // Require user verification (biometric/PIN) - "preferred" allows fallback
      userVerification: 'preferred',
      // Prefer resident keys for passwordless auth
      residentKey: 'preferred',
    },
    // Don't require attestation - simpler and more privacy-friendly
    attestationType: 'none',
    // Support common algorithms
    supportedAlgorithmIDs: [-7, -257], // ES256, RS256
  };

  return generateRegistrationOptions(options);
}

/**
 * Verify registration response from the browser
 *
 * @param response - Registration response from browser
 * @param expectedChallenge - Challenge that was sent to browser
 */
export async function verifyPasskeyRegistration(
  response: RegistrationResponseJSON,
  expectedChallenge: string
) {
  const { rpID, origins } = getWebAuthnConfig();

  const options: VerifyRegistrationResponseOpts = {
    response,
    expectedChallenge,
    expectedOrigin: origins,
    expectedRPID: rpID,
    requireUserVerification: false, // We set "preferred", so don't require
  };

  return verifyRegistrationResponse(options);
}

// ═══════════════════════════════════════════════════════════════════════════
// AUTHENTICATION (Signing in with a passkey)
// ═══════════════════════════════════════════════════════════════════════════

export interface AuthenticatorForAuth {
  credentialID: Buffer;
  transports: AuthenticatorTransportFuture[] | null;
}

/**
 * Generate authentication options for signing in
 *
 * @param allowCredentials - Optional list of allowed credentials (for specific user)
 *                           If empty, allows any resident credential (passwordless)
 */
export async function generatePasskeyAuthenticationOptions(
  allowCredentials?: AuthenticatorForAuth[]
) {
  const { rpID } = getWebAuthnConfig();

  const options: GenerateAuthenticationOptionsOpts = {
    rpID,
    userVerification: 'preferred',
    // If credentials provided, only allow those. Otherwise, allow discoverable credentials.
    allowCredentials: allowCredentials?.map((cred) => ({
      id: bufferToBase64url(cred.credentialID),
      transports: cred.transports || undefined,
    })),
  };

  return generateAuthenticationOptions(options);
}

/**
 * Verify authentication response from the browser
 *
 * @param response - Authentication response from browser
 * @param expectedChallenge - Challenge that was sent to browser
 * @param authenticator - The authenticator being used (from database)
 */
export async function verifyPasskeyAuthentication(
  response: AuthenticationResponseJSON,
  expectedChallenge: string,
  authenticator: {
    credentialID: Buffer;
    credentialPublicKey: Buffer;
    counter: bigint;
  }
) {
  const { rpID, origins } = getWebAuthnConfig();

  const options: VerifyAuthenticationResponseOpts = {
    response,
    expectedChallenge,
    expectedOrigin: origins,
    expectedRPID: rpID,
    credential: {
      id: bufferToBase64url(authenticator.credentialID),
      publicKey: bufferToUint8Array(authenticator.credentialPublicKey),
      counter: Number(authenticator.counter),
    },
    requireUserVerification: false, // We set "preferred", so don't require
  };

  return verifyAuthenticationResponse(options);
}

// ═══════════════════════════════════════════════════════════════════════════
// UTILITIES
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Parse transports from database JSON string to array
 */
export function parseTransports(
  transportsJson: string | null
): AuthenticatorTransportFuture[] | null {
  if (!transportsJson) return null;
  try {
    const parsed = JSON.parse(transportsJson);
    if (Array.isArray(parsed)) {
      return parsed as AuthenticatorTransportFuture[];
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Serialize transports array to JSON string for database storage
 */
export function serializeTransports(
  transports: AuthenticatorTransportFuture[] | undefined
): string | null {
  if (!transports || transports.length === 0) return null;
  return JSON.stringify(transports);
}

/**
 * Get a human-readable device type from credential device type
 */
export function getDeviceTypeLabel(
  credentialDeviceType: string,
  transports: AuthenticatorTransportFuture[] | null
): string {
  // Check transports first for more specific info
  if (transports?.includes('internal')) {
    // Platform authenticator (built-in)
    return 'This device';
  }
  if (transports?.includes('hybrid')) {
    return 'Phone or tablet';
  }
  if (transports?.includes('usb')) {
    return 'Security key (USB)';
  }
  if (transports?.includes('ble')) {
    return 'Security key (Bluetooth)';
  }
  if (transports?.includes('nfc')) {
    return 'Security key (NFC)';
  }

  // Fall back to credential device type
  if (credentialDeviceType === 'singleDevice') {
    return 'Security key';
  }
  if (credentialDeviceType === 'multiDevice') {
    return 'Synced passkey';
  }

  return 'Passkey';
}
