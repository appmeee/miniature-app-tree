/**
 * Pure utility functions for sanitizing Matrix/messaging content.
 * Extracted for testability and reuse across inbox and conversation views.
 */

const DECRYPTION_ERROR_PATTERNS = [
  /\*{0,2}\s*Unable to decrypt/i,
  /DecryptionError/i,
  /\[Unable to decrypt.*?\]/i,
  /\[Encrypted message\]/i,
  /encryption keys unavailable/i,
  /This message was sent when we were not a member/i,
];

export function isDecryptionError(content: string): boolean {
  if (!content || typeof content !== "string") return false;
  return DECRYPTION_ERROR_PATTERNS.some((pattern) => pattern.test(content));
}

/**
 * Strip Matrix reply quote prefix from message body.
 * Matrix replies prepend "> <@user:server> quoted text\n\n" to the body,
 * but we already show the reply context separately via m.in_reply_to.
 */
export function stripMatrixQuotePrefix(text: string): string {
  if (!text.startsWith("> ")) return text;
  const blankLineIdx = text.indexOf("\n\n");
  if (blankLineIdx === -1) return text;
  const prefix = text.slice(0, blankLineIdx);
  if (
    prefix.split("\n").every((line) => line.startsWith("> ") || line === ">")
  ) {
    return text.slice(blankLineIdx + 2);
  }
  return text;
}

/**
 * Replace raw matrix.to room/user URLs with a friendly label.
 */
export function cleanMatrixUrls(text: string): string {
  return text.replace(/https?:\/\/matrix\.to\/#\/[^\s)]+/g, "[room link]");
}

/**
 * Sanitize message content for inbox preview display.
 * Replaces decryption errors with user-friendly text and strips
 * markdown/Matrix formatting for clean preview.
 */
export function sanitizeMessagePreview(content: string): string {
  if (!content || typeof content !== "string") return content;
  if (isDecryptionError(content)) {
    return "Message unavailable";
  }
  let cleaned = content;
  // Strip markdown links: [text](url) → text
  cleaned = cleaned.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1");
  // Strip Matrix quote prefix
  if (cleaned.startsWith("> ")) {
    const idx = cleaned.indexOf("\n\n");
    if (idx !== -1) cleaned = cleaned.slice(idx + 2);
  }
  return cleaned;
}
