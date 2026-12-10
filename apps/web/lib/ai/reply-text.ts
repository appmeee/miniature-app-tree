export const NO_REPLY_TEXT_MESSAGE = "AI provider returned no text";

export function requireReplyText(text: string): string {
  if (!text.trim()) throw new Error(NO_REPLY_TEXT_MESSAGE);
  return text;
}
