import { AIConnectionError } from "./connection-errors";

export function requireReplyText(text: string): string {
  if (!text.trim()) throw new AIConnectionError("empty_reply");
  return text;
}
