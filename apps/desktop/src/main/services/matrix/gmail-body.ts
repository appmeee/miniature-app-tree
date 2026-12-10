import { htmlToText } from "./html-to-text";

export type GmailBody = { content: string; mimeType: string };

type GmailPart = {
  mimeType: string;
  data: string | undefined;
  parts: GmailPart[];
};

const EMPTY_BODY: GmailBody = { content: "", mimeType: "" };

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

const readString = (value: unknown): string | undefined =>
  typeof value === "string" ? value : undefined;

const toPart = (value: unknown): GmailPart | undefined => {
  if (!isRecord(value)) return undefined;
  const body = isRecord(value.body) ? value.body : {};
  const parts = Array.isArray(value.parts) ? value.parts : [];
  return {
    mimeType: readString(value.mimeType) ?? "",
    data: readString(body.data),
    parts: parts.flatMap((part) => {
      const parsed = toPart(part);
      return parsed ? [parsed] : [];
    }),
  };
};

const decodeBase64 = (data: string): string => {
  const base64 = data.replace(/-/g, "+").replace(/_/g, "/");
  return Buffer.from(base64, "base64").toString("utf-8");
};

const decodePart = (part: GmailPart, data: string): GmailBody => ({
  content: decodeBase64(data),
  mimeType: part.mimeType,
});

export function extractGmailBody(message: Record<string, unknown>): GmailBody {
  const payload = toPart(message.payload);
  if (!payload) return EMPTY_BODY;
  if (payload.data) return decodePart(payload, payload.data);

  const textPart = payload.parts.find((part) => part.mimeType === "text/plain");
  if (textPart?.data) return decodePart(textPart, textPart.data);

  const htmlPart = payload.parts.find((part) => part.mimeType === "text/html");
  if (htmlPart?.data) return decodePart(htmlPart, htmlPart.data);

  for (const part of payload.parts) {
    const nestedText = part.parts.find(
      (nested) => nested.mimeType === "text/plain",
    );
    if (nestedText?.data) return decodePart(nestedText, nestedText.data);
  }

  return EMPTY_BODY;
}

export function gmailBodyToPlainText(body: GmailBody): string {
  return body.mimeType === "text/html"
    ? htmlToText(body.content)
    : body.content;
}
