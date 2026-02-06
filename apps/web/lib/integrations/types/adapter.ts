/**
 * Unified adapter interface for all messaging integrations.
 * Each platform implements this interface, providing consistent
 * behavior across Discord, Slack, Gmail, iMessage, Matrix, etc.
 */

import type { ChannelType } from "@prisma/client";
import type { ChannelCapabilities } from "./capabilities";
import type { NormalizedMessage } from "./message";
import type { Result } from "./result";
import type {
  IntegrationStatus,
  RateLimitState,
  SyncCheckpoint,
} from "./status";

/**
 * Core adapter interface that all integrations must implement.
 */
export interface IntegrationAdapter {
  /** The channel type this adapter handles */
  readonly type: ChannelType;
  /** Declared capabilities for this platform */
  readonly capabilities: ChannelCapabilities;

  // Lifecycle methods
  /**
   * Initialize the adapter with credentials and establish connection.
   * @param channelId - The database channel ID
   */
  initialize(channelId: string): Promise<Result<void>>;

  /**
   * Gracefully disconnect and clean up resources.
   */
  disconnect(): Promise<void>;

  /**
   * Test connection without full initialization.
   * Useful for health checks and status probes.
   */
  testConnection(): Promise<Result<{ latencyMs: number }>>;

  // Status methods
  /**
   * Get current connection and health status.
   */
  getStatus(): Promise<IntegrationStatus>;

  /**
   * Get current rate limit state (if tracked).
   */
  getRateLimits(): RateLimitState | null;

  /**
   * Refresh OAuth token if needed.
   * @returns true if token was refreshed, false if still valid
   */
  refreshTokenIfNeeded(): Promise<Result<boolean>>;

  // Sync methods
  /**
   * Synchronize messages from the platform.
   */
  sync(options?: SyncOptions): Promise<Result<SyncResult>>;

  /**
   * Get the last sync checkpoint for a conversation.
   */
  getLastCheckpoint(conversationId: string): Promise<SyncCheckpoint | null>;

  // Send methods
  /**
   * Send a message to a conversation.
   */
  send(options: SendOptions): Promise<Result<SendResult>>;

  // Real-time methods (optional)
  /**
   * Subscribe to real-time message updates.
   * @returns Unsubscribe function
   */
  subscribe?(onMessage: (msg: NormalizedMessage) => void): () => void;
}

/**
 * Options for sync operations.
 */
export interface SyncOptions {
  /** Specific conversations to sync (all if not specified) */
  conversationIds?: string[];
  /** Only sync messages after this date */
  since?: Date;
  /** Maximum number of messages to sync per conversation */
  limit?: number;
  /** Force full re-sync (ignore checkpoints) */
  fullSync?: boolean;
  /** Resume from a specific checkpoint */
  fromCheckpoint?: SyncCheckpoint;
  /** Include archived/deleted conversations */
  includeArchived?: boolean;
}

/**
 * Result of a sync operation.
 */
export interface SyncResult {
  /** Number of conversations processed */
  conversationsSynced: number;
  /** Number of messages synced */
  messagesSynced: number;
  /** Errors encountered (non-fatal) */
  errors: ConversationSyncError[];
  /** Checkpoint for resuming */
  checkpoint?: SyncCheckpoint;
  /** Whether there are more messages to sync */
  hasMore: boolean;
  /** Sync duration in milliseconds */
  durationMs?: number;
}

/**
 * Error during sync of a specific conversation.
 */
export interface ConversationSyncError {
  /** Conversation that failed */
  conversationId: string;
  /** Error details */
  error: {
    code: string;
    message: string;
  };
}

/**
 * Options for sending a message.
 */
export interface SendOptions {
  /** Target conversation ID */
  conversationId: string;
  /** Message content */
  content: string;
  /** Content format */
  contentType?: "text" | "rich_text" | "html";
  /** Reply to a specific message */
  replyToId?: string;
  /** Send in a specific thread */
  threadId?: string;
  /** File attachments to include */
  attachments?: SendAttachment[];
  /** Platform-specific options */
  platformOptions?: Record<string, unknown>;

  // Email-specific fields
  /** Email recipient (for new emails) */
  recipient?: string;
  /** Email subject (for new emails) */
  subject?: string;
  /** HTML content (for rich emails) */
  htmlContent?: string;
}

/**
 * Attachment to send with a message.
 */
export interface SendAttachment {
  /** Attachment type */
  type: "image" | "video" | "audio" | "file";
  /** Filename */
  filename: string;
  /** MIME type */
  mimeType: string;
  /** File content (Buffer for small files, ReadableStream for large) */
  data: Buffer | ReadableStream<Uint8Array>;
  /** File size in bytes */
  sizeBytes: number;
}

/**
 * Result of sending a message.
 */
export interface SendResult {
  /** Internal message ID */
  messageId: string;
  /** Platform-specific message ID */
  externalId: string;
  /** When the message was sent */
  sentAt: Date;
  /** Thread ID (if started a new thread) */
  threadId?: string;
}

/**
 * Encrypted credentials stored in the database.
 * Adapters must decrypt these before use.
 */
export interface EncryptedCredentials {
  /** Encrypted credential blob */
  data: string;
  /** Encryption algorithm used */
  algorithm: string;
  /** Key identifier for rotation */
  keyId?: string;
}

/**
 * Decrypted OAuth credentials.
 */
export interface OAuthCredentials {
  accessToken: string;
  refreshToken?: string;
  expiresAt?: Date;
  tokenType?: string;
  scope?: string;
}

/**
 * Factory for creating adapter instances.
 */
export interface AdapterFactory {
  /**
   * Create a new adapter instance.
   * @param channelId - Database channel ID
   * @param credentials - Encrypted credentials
   */
  create(
    channelId: string,
    credentials: EncryptedCredentials,
  ): IntegrationAdapter;
}

/**
 * Base class for adapters with common functionality.
 */
export abstract class BaseAdapter implements IntegrationAdapter {
  abstract readonly type: ChannelType;
  abstract readonly capabilities: ChannelCapabilities;

  protected channelId: string | null = null;
  protected initialized = false;
  protected rateLimits: RateLimitState | null = null;

  abstract initialize(channelId: string): Promise<Result<void>>;
  abstract disconnect(): Promise<void>;
  abstract testConnection(): Promise<Result<{ latencyMs: number }>>;
  abstract getStatus(): Promise<IntegrationStatus>;
  abstract refreshTokenIfNeeded(): Promise<Result<boolean>>;
  abstract sync(options?: SyncOptions): Promise<Result<SyncResult>>;
  abstract getLastCheckpoint(
    conversationId: string,
  ): Promise<SyncCheckpoint | null>;
  abstract send(options: SendOptions): Promise<Result<SendResult>>;

  getRateLimits(): RateLimitState | null {
    return this.rateLimits;
  }

  protected updateRateLimits(state: RateLimitState): void {
    this.rateLimits = state;
  }

  protected clearRateLimits(): void {
    this.rateLimits = null;
  }

  protected ensureInitialized(): void {
    if (!this.initialized) {
      throw new Error("Adapter not initialized. Call initialize() first.");
    }
  }
}

/**
 * Event types for adapter lifecycle events.
 */
export type AdapterEvent =
  | { type: "connected" }
  | { type: "disconnected"; reason?: string }
  | { type: "reconnecting"; attempt: number }
  | { type: "error"; error: Error }
  | { type: "rate_limited"; resetAt: Date }
  | { type: "token_refreshed" }
  | { type: "token_expired" };

/**
 * Callback for adapter lifecycle events.
 */
export type AdapterEventHandler = (event: AdapterEvent) => void;
