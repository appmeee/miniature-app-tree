import {
  createCipheriv,
  createDecipheriv,
  randomBytes,
  scrypt,
  createHash,
} from "crypto";
import { promisify } from "util";

const scryptAsync = promisify(scrypt);

// Encryption configuration
const ALGORITHM = "aes-256-gcm";
const SALT_LENGTH = 32;
const TAG_LENGTH = 16;
const IV_LENGTH = 16;
const KEY_LENGTH = 32;

// Derive encryption key from password
async function deriveKey(password: string, salt: Buffer): Promise<Buffer> {
  return (await scryptAsync(password, salt, KEY_LENGTH)) as Buffer;
}

// Encrypt sensitive data
export async function encrypt(text: string, password: string): Promise<string> {
  try {
    const salt = randomBytes(SALT_LENGTH);
    const iv = randomBytes(IV_LENGTH);
    const key = await deriveKey(password, salt);

    const cipher = createCipheriv(ALGORITHM, key, iv);

    const encrypted = Buffer.concat([
      cipher.update(text, "utf8"),
      cipher.final(),
    ]);

    const tag = cipher.getAuthTag();

    // Combine salt, iv, tag, and encrypted data
    const combined = Buffer.concat([salt, iv, tag, encrypted]);

    return combined.toString("base64");
  } catch (error) {
    console.error("Encryption error:", error);
    throw new Error("Failed to encrypt data");
  }
}

// Decrypt sensitive data
export async function decrypt(
  encryptedData: string,
  password: string,
): Promise<string> {
  try {
    const combined = Buffer.from(encryptedData, "base64");

    // Extract components
    const salt = combined.slice(0, SALT_LENGTH);
    const iv = combined.slice(SALT_LENGTH, SALT_LENGTH + IV_LENGTH);
    const tag = combined.slice(
      SALT_LENGTH + IV_LENGTH,
      SALT_LENGTH + IV_LENGTH + TAG_LENGTH,
    );
    const encrypted = combined.slice(SALT_LENGTH + IV_LENGTH + TAG_LENGTH);

    const key = await deriveKey(password, salt);

    const decipher = createDecipheriv(ALGORITHM, key, iv);
    decipher.setAuthTag(tag);

    const decrypted = Buffer.concat([
      decipher.update(encrypted),
      decipher.final(),
    ]);

    return decrypted.toString("utf8");
  } catch (error) {
    console.error("Decryption error:", error);
    throw new Error("Failed to decrypt data");
  }
}

// Encrypt OAuth tokens and credentials
export async function encryptCredentials(
  credentials: Record<string, any>,
): Promise<string> {
  const encryptionKey = process.env.ENCRYPTION_KEY;
  if (!encryptionKey) {
    throw new Error("ENCRYPTION_KEY not configured");
  }

  const credentialsString = JSON.stringify(credentials);
  return encrypt(credentialsString, encryptionKey);
}

// Decrypt OAuth tokens and credentials
export async function decryptCredentials(
  encryptedCredentials: string,
): Promise<Record<string, any>> {
  const encryptionKey = process.env.ENCRYPTION_KEY;
  if (!encryptionKey) {
    throw new Error("ENCRYPTION_KEY not configured");
  }

  const decryptedString = await decrypt(encryptedCredentials, encryptionKey);
  return JSON.parse(decryptedString);
}

// Generate secure random tokens
export function generateSecureToken(length: number = 32): string {
  return randomBytes(length).toString("hex");
}

// Hash sensitive data for comparison (e.g., API keys)
export function hashData(data: string): string {
  const hash = createHash("sha256");
  hash.update(data);
  return hash.digest("hex");
}

// ============================================
// MESSAGE CONTENT ENCRYPTION (At-Rest Security)
// ============================================

const MESSAGE_ENCRYPTION_PREFIX = "enc:v1:";

/**
 * Encrypt message content for at-rest storage
 * Uses the server ENCRYPTION_KEY for symmetric encryption
 */
export async function encryptMessageContent(content: string): Promise<string> {
  if (!content) return content;

  const encryptionKey = process.env.ENCRYPTION_KEY;
  if (!encryptionKey) {
    console.warn(
      "ENCRYPTION_KEY not set - storing message content unencrypted",
    );
    return content;
  }

  const encrypted = await encrypt(content, encryptionKey);
  return MESSAGE_ENCRYPTION_PREFIX + encrypted;
}

/**
 * Decrypt message content from storage
 * Handles both encrypted and legacy unencrypted content
 */
export async function decryptMessageContent(content: string): Promise<string> {
  if (!content) return content;

  // Check if content is encrypted
  if (!content.startsWith(MESSAGE_ENCRYPTION_PREFIX)) {
    // Legacy unencrypted content - return as-is
    return content;
  }

  const encryptionKey = process.env.ENCRYPTION_KEY;
  if (!encryptionKey) {
    throw new Error("ENCRYPTION_KEY required to decrypt message content");
  }

  const encryptedData = content.slice(MESSAGE_ENCRYPTION_PREFIX.length);
  return decrypt(encryptedData, encryptionKey);
}

/**
 * Check if message content is encrypted
 */
export function isMessageEncrypted(content: string): boolean {
  return content?.startsWith(MESSAGE_ENCRYPTION_PREFIX) ?? false;
}

/**
 * Encrypt message object (content + htmlContent)
 */
export async function encryptMessage(message: {
  content: string;
  htmlContent?: string | null;
}): Promise<{ content: string; htmlContent: string | null }> {
  return {
    content: await encryptMessageContent(message.content),
    htmlContent: message.htmlContent
      ? await encryptMessageContent(message.htmlContent)
      : null,
  };
}

/**
 * Decrypt message object (content + htmlContent)
 */
export async function decryptMessage(message: {
  content: string;
  htmlContent?: string | null;
}): Promise<{ content: string; htmlContent: string | null }> {
  return {
    content: await decryptMessageContent(message.content),
    htmlContent: message.htmlContent
      ? await decryptMessageContent(message.htmlContent)
      : null,
  };
}

// ============================================
// FAST ENCRYPTION (enc:v2: — no scrypt, direct AES key)
// ============================================

const FAST_ENCRYPTION_PREFIX = "enc:v2:";

let _cachedKeyBuffer: Buffer | null = null;
let _cachedKeySource: string | null = null;

function getKeyBuffer(): Buffer {
  const key = process.env.ENCRYPTION_KEY;
  if (!key) throw new Error("ENCRYPTION_KEY not configured");
  if (_cachedKeyBuffer && _cachedKeySource === key) return _cachedKeyBuffer;

  let buf: Buffer;
  if (/^[0-9a-fA-F]{64}$/.test(key)) {
    buf = Buffer.from(key, "hex");
  } else {
    buf = Buffer.from(key, "base64");
  }

  if (buf.length !== KEY_LENGTH) {
    throw new Error(
      `ENCRYPTION_KEY must decode to ${KEY_LENGTH} bytes (got ${buf.length}). Use 64 hex chars or 44 base64 chars.`,
    );
  }
  _cachedKeyBuffer = buf;
  _cachedKeySource = key;
  return _cachedKeyBuffer;
}

/**
 * Fast synchronous encryption using ENCRYPTION_KEY directly as AES-256 key.
 * ~200x faster than encrypt() which uses scrypt key derivation.
 * Returns: enc:v2:<iv_base64>:<ciphertext+tag_base64>
 */
export function encryptFast(plaintext: string): string {
  if (!plaintext) return plaintext;
  const key = getKeyBuffer();
  const iv = randomBytes(IV_LENGTH);
  const cipher = createCipheriv(ALGORITHM, key, iv);
  const encrypted = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  const payload = Buffer.concat([encrypted, tag]);
  return `${FAST_ENCRYPTION_PREFIX}${iv.toString("base64")}:${payload.toString("base64")}`;
}

/**
 * Fast synchronous decryption for enc:v2: data.
 * Throws if the data is not enc:v2: prefixed — use decryptAny() for mixed data.
 */
export function decryptFast(encrypted: string): string {
  if (!encrypted) return encrypted;
  if (!encrypted.startsWith(FAST_ENCRYPTION_PREFIX)) {
    throw new Error("decryptFast: data is not enc:v2: encrypted");
  }
  const key = getKeyBuffer();
  const rest = encrypted.slice(FAST_ENCRYPTION_PREFIX.length);
  const colonIdx = rest.indexOf(":");
  if (colonIdx === -1) throw new Error("decryptFast: malformed enc:v2: data");
  const iv = Buffer.from(rest.slice(0, colonIdx), "base64");
  const payload = Buffer.from(rest.slice(colonIdx + 1), "base64");
  const ciphertext = payload.slice(0, payload.length - TAG_LENGTH);
  const tag = payload.slice(payload.length - TAG_LENGTH);
  const decipher = createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(tag);
  const decrypted = Buffer.concat([
    decipher.update(ciphertext),
    decipher.final(),
  ]);
  return decrypted.toString("utf8");
}

/**
 * Decrypt any value: handles enc:v2: (fast), enc:v1: (scrypt), or plaintext.
 * Use this when reading data that may be encrypted with either scheme or unencrypted.
 */
export async function decryptAny(value: string): Promise<string> {
  if (!value) return value;
  if (value.startsWith(FAST_ENCRYPTION_PREFIX)) return decryptFast(value);
  if (value.startsWith(MESSAGE_ENCRYPTION_PREFIX))
    return decryptMessageContent(value);
  return value;
}
