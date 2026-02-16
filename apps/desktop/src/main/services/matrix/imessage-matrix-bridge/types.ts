import type { ImsgMessage, ImsgAttachment } from "../../imsg-types";

// Portal room mapping
export interface PortalRoom {
  imessageChatId: number;
  matrixRoomId: string;
  chatIdentifier: string;
  chatGuid: string | null;
  chatName: string | null;
  isGroup: boolean;
  createdAt: number;
  lastMessageAt: number | null;
}

// Event ID mapping (iMessage GUID <-> Matrix event ID)
export interface EventMapping {
  imessageGuid: string;
  partIndex: number;
  matrixEventId: string;
  roomId: string;
  chatId: number;
  isReaction: boolean;
  sender: string | null;
  createdAt: number;
}

// Puppet user mapping
export interface Puppet {
  imessageHandle: string;
  matrixUserId: string;
  displayName: string | null;
  avatarMxc: string | null;
  updatedAt: number | null;
}

// Queued message for retry
export interface QueuedMessage {
  id: string;
  chatId: number;
  direction: "inbound" | "outbound";
  payload: string; // JSON-serialized
  status: "pending" | "sending" | "sent" | "failed";
  attempts: number;
  createdAt: number;
  lastAttemptAt: number | null;
}

// Bridge health status
export type BridgeHealth = "healthy" | "degraded" | "disconnected" | "error";

export interface ImessageMatrixBridgeStatus {
  status: BridgeHealth;
  matrixConnected: boolean;
  binaryConnected: boolean;
  queueDepth: number;
  portalRoomCount: number;
  lastError?: string;
}

// Tapback type mapping (iMessage numeric codes <-> emoji)
export const TAPBACK_MAP: Record<number, string> = {
  2000: "\u2764\uFE0F", // love -> red heart
  2001: "\uD83D\uDC4D\uFE0F", // like -> thumbs up
  2002: "\uD83D\uDC4E\uFE0F", // dislike -> thumbs down
  2003: "\uD83D\uDE02", // laugh -> face with tears of joy
  2004: "\u203C\uFE0F", // emphasis -> double exclamation
  2005: "\u2753\uFE0F", // question -> question mark
};

export const TAPBACK_REMOVE_OFFSET = 1000;

// Reverse map: emoji -> tapback code
export const EMOJI_TO_TAPBACK: Record<string, number> = {};
// Hearts
for (const heart of [
  "\u2764", "\u2764\uFE0F", "\u2665", "\uD83D\uDC99", "\uD83D\uDC9A",
  "\uD83E\uDD0E", "\uD83D\uDDA4", "\uD83E\uDD0D", "\uD83E\uDDE1",
  "\uD83D\uDC9B", "\uD83D\uDC9C", "\uD83D\uDC96", "\u2763", "\uD83D\uDC95", "\uD83D\uDC9F",
]) {
  EMOJI_TO_TAPBACK[heart] = 2000;
}
EMOJI_TO_TAPBACK["\uD83D\uDC4D"] = 2001;
EMOJI_TO_TAPBACK["\uD83D\uDC4D\uFE0F"] = 2001;
EMOJI_TO_TAPBACK["\uD83D\uDC4E"] = 2002;
EMOJI_TO_TAPBACK["\uD83D\uDC4E\uFE0F"] = 2002;
for (const laugh of ["\uD83D\uDE02", "\uD83D\uDE39", "\uD83D\uDE06", "\uD83E\uDD23"]) {
  EMOJI_TO_TAPBACK[laugh] = 2003;
}
for (const emphasis of ["\u2755", "\u2757", "\u203C", "\u203C\uFE0F"]) {
  EMOJI_TO_TAPBACK[emphasis] = 2004;
}
for (const question of ["\u2753", "\u2753\uFE0F", "\u2754"]) {
  EMOJI_TO_TAPBACK[question] = 2005;
}

// Matrix event content for bridged iMessages
export interface BridgedMessageContent {
  msgtype: string;
  body: string;
  format?: string;
  formatted_body?: string;
  "m.relates_to"?: {
    "m.in_reply_to"?: { event_id: string };
    rel_type?: string;
    event_id?: string;
    key?: string;
  };
  "com.appmeee.imessage.sender"?: string;
  "com.appmeee.imessage.service"?: string;
  "com.appmeee.imessage.chat_guid"?: string;
  info?: Record<string, unknown>;
  url?: string;
  file?: Record<string, unknown>;
}

// Config for initializing the bridge
export interface ImessageMatrixBridgeConfig {
  dbPath: string;
  asToken: string;
  homeserverUrl: string;
  botUserId: string;
}

// Re-export for convenience
export type { ImsgMessage, ImsgAttachment };
