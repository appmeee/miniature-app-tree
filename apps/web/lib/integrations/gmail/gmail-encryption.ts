import { encryptFast, decryptAny } from "@/lib/security/encryption";

/**
 * Encrypt a string field for Gmail at-rest storage.
 * Returns the original value if empty/falsy.
 */
export function encryptField(value: string): string {
  if (!value) return value;
  return encryptFast(value);
}

/**
 * Decrypt a string field, handling enc:v2:, enc:v1:, and plaintext.
 * Accepts null for convenience (Prisma nullable fields).
 */
export async function decryptField(
  value: string | null | undefined,
): Promise<string> {
  if (!value) return value ?? "";
  return decryptAny(value);
}

/**
 * Encrypt a JSON-serializable object into an encrypted string.
 * Stored in Prisma Json? fields as a string value.
 */
export function encryptJsonField(
  obj: Record<string, unknown> | unknown[] | null | undefined,
): string | null {
  if (obj == null) return null;
  return encryptFast(JSON.stringify(obj));
}

/**
 * Decrypt a Json field that may be an encrypted string or a raw object.
 * Handles backward compatibility: raw JSON objects pass through, encrypted strings are decrypted.
 */
export async function decryptJsonField<
  T = Record<string, unknown>,
>(value: unknown): Promise<T | null> {
  if (value == null) return null;
  if (typeof value === "string") {
    const decrypted = await decryptAny(value);
    return JSON.parse(decrypted) as T;
  }
  // Already a raw JSON object (pre-encryption data)
  return value as T;
}

interface EncryptedMessage {
  from: string;
  metadata: unknown;
  attachments?: unknown;
  [key: string]: unknown;
}

interface DecryptedMessage {
  from: string;
  metadata: Record<string, unknown> | null;
  attachments: unknown[] | null;
  [key: string]: unknown;
}

/**
 * Decrypt all encrypted fields on a single Gmail message.
 */
export async function decryptGmailMessage<T extends EncryptedMessage>(
  msg: T,
): Promise<T & DecryptedMessage> {
  const [from, metadata, attachments] = await Promise.all([
    decryptField(msg.from),
    decryptJsonField<Record<string, unknown>>(msg.metadata),
    decryptJsonField<unknown[]>(msg.attachments),
  ]);
  return { ...msg, from, metadata, attachments };
}

/**
 * Decrypt all encrypted fields on a batch of Gmail messages.
 */
export async function decryptGmailMessages<T extends EncryptedMessage>(
  messages: T[],
): Promise<(T & DecryptedMessage)[]> {
  return Promise.all(messages.map(decryptGmailMessage));
}
