// JSON-RPC 2.0 wire format types for appmeee-imsg-protocol

// ── Requests ──

export interface JsonRpcRequest {
  jsonrpc: "2.0";
  id: string | number;
  method: string;
  params?: Record<string, unknown>;
}

// ── Responses ──

export interface JsonRpcResponse<T = unknown> {
  jsonrpc: "2.0";
  id: string | number | null;
  result?: T;
  error?: JsonRpcError;
}

export interface JsonRpcError {
  code: number;
  message: string;
  data?: unknown;
}

// ── Notifications (server → client, no id) ──

export interface JsonRpcNotification {
  jsonrpc: "2.0";
  method: string;
  params: Record<string, unknown>;
}

// ── Method Result Types ──

export interface HealthResult {
  ok: boolean;
  version: string;
}

export interface ImsgChat {
  id: number;
  identifier: string;
  guid: string;
  name: string | null;
  service: string;
  last_message_date: string | null;
  participants: string[];
  is_group: boolean;
}

export interface ChatsListResult {
  chats: ImsgChat[];
}

export interface ImsgAttachment {
  filename: string;
  mime_type: string | null;
  size: number;
  path: string | null;
  transfer_name?: string;
  uti?: string;
  is_sticker?: boolean;
  missing?: boolean;
}

export interface ImsgReaction {
  sender: string;
  is_from_me: boolean;
  type: string;
  is_removal: boolean;
  date: string;
  row_id?: number;
  emoji?: string;
  associated_message_id?: number;
}

export interface ImsgMessage {
  row_id: number;
  chat_id: number;
  guid: string;
  sender: string;
  is_from_me: boolean;
  text: string | null;
  date: string;
  service: string;
  has_attachments: boolean;
  is_reaction: boolean;
  reaction_type: string | null;
  reaction_emoji?: string | null;
  is_reaction_removal: boolean;
  associated_message_guid: string | null;
  reply_to_guid: string | null;
  thread_originator_guid?: string | null;
  destination_caller_id?: string | null;
  handle_id?: number | null;
  chat_identifier: string;
  chat_guid: string;
  chat_name: string | null;
  participants: string[];
  is_group: boolean;
  attachments?: ImsgAttachment[];
  reactions?: ImsgReaction[];
}

export interface MessagesHistoryResult {
  messages: ImsgMessage[];
}

export interface WatchSubscribeResult {
  subscription: number;
}

export interface OkResult {
  ok: boolean;
}

// ── Notification Payloads ──

export interface MessageNotification {
  subscription: number;
  message: ImsgMessage;
}

export interface ErrorNotification {
  subscription: number;
  error: { message: string };
}

// ── Bridge Status ──

export interface ImessageBridgeStatus {
  running: boolean;
  connected: boolean;
  error?: string;
  processId?: number;
  version?: string;
}
