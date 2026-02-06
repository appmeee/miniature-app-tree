/**
 * Integration status and health monitoring types.
 * Enables proactive detection of connection issues,
 * token expiration, and rate limiting.
 */

import type { IntegrationError } from "./result";

/**
 * Comprehensive status for an integration connection.
 */
export interface IntegrationStatus {
  /** Current connection state */
  state: ConnectionState;
  /** When the status was last checked */
  lastCheckedAt: Date;
  /** When the last successful sync completed */
  lastSuccessfulSyncAt?: Date;

  // Token health
  /** Current token validity status */
  tokenStatus: TokenStatus;
  /** When the token expires (if known) */
  tokenExpiresAt?: Date;

  // Rate limits
  /** Current rate limit state (if tracked) */
  rateLimits: RateLimitState | null;

  // Error tracking
  /** Number of consecutive failures */
  consecutiveFailures: number;
  /** Most recent error (if any) */
  lastError?: IntegrationError;

  // Sync progress
  /** Current sync progress (for long-running syncs) */
  syncProgress?: SyncProgress;
}

/**
 * Connection state machine states.
 */
export type ConnectionState =
  | "connected"
  | "disconnected"
  | "connecting"
  | "reconnecting"
  | "error"
  | "rate_limited"
  | "token_expired";

/**
 * OAuth token validity status.
 */
export type TokenStatus =
  | "valid"
  | "expiring_soon" // < 24 hours remaining
  | "expired"
  | "revoked"
  | "unknown";

/**
 * Rate limit tracking per bucket/endpoint.
 */
export interface RateLimitState {
  /** Remaining requests in current window */
  remaining: number;
  /** When the rate limit resets */
  resetAt: Date;
  /** Rate limit bucket identifier (platform-specific) */
  bucket?: string;
}

/**
 * Sync progress for long-running operations.
 */
export interface SyncProgress {
  /** Total conversations to sync */
  conversationsTotal: number;
  /** Conversations synced so far */
  conversationsSynced: number;
  /** Total messages to sync (if known) */
  messagesTotal?: number;
  /** Messages synced so far */
  messagesSynced?: number;
  /** Current operation phase */
  phase?: "fetching" | "processing" | "storing";
  /** Estimated completion time */
  estimatedCompletionAt?: Date;
}

/**
 * Checkpoint for resumable sync operations.
 */
export interface SyncCheckpoint {
  /** Conversation being synced */
  conversationId: string;
  /** Last synced message ID */
  lastMessageId: string;
  /** When this checkpoint was created */
  lastSyncedAt: Date;
  /** Platform-specific pagination cursor */
  cursor?: string;
}

/**
 * Token refresh configuration.
 */
export interface TokenRefreshStrategy {
  /** Refresh when token expires in less than this duration (ms) */
  refreshThresholdMs: number;
  /** Maximum retry attempts */
  maxRetries: number;
  /** Backoff delays between retries (ms) */
  retryBackoffMs: number[];
}

export const DEFAULT_TOKEN_REFRESH_STRATEGY: TokenRefreshStrategy = {
  refreshThresholdMs: 60 * 60 * 1000, // 1 hour
  maxRetries: 3,
  retryBackoffMs: [1000, 5000, 30000],
};

/**
 * UI status indicator derived from IntegrationStatus.
 */
export interface StatusIndicator {
  /** Visual color for the status */
  color: "green" | "yellow" | "red" | "gray";
  /** Human-readable label */
  label: string;
  /** Whether user action is required */
  actionRequired: boolean;
  /** Optional action text (e.g., "Reconnect", "Refresh token") */
  actionText?: string;
}

/**
 * Derive UI status indicator from integration status.
 */
export function getStatusIndicator(status: IntegrationStatus): StatusIndicator {
  // Happy path
  if (status.state === "connected" && status.tokenStatus === "valid") {
    return {
      color: "green",
      label: "Connected",
      actionRequired: false,
    };
  }

  // Connecting states
  if (status.state === "connecting") {
    return {
      color: "gray",
      label: "Connecting...",
      actionRequired: false,
    };
  }

  if (status.state === "reconnecting") {
    return {
      color: "yellow",
      label: "Reconnecting...",
      actionRequired: false,
    };
  }

  // Token issues
  if (status.tokenStatus === "expiring_soon") {
    return {
      color: "yellow",
      label: "Token expiring soon",
      actionRequired: true,
      actionText: "Refresh token",
    };
  }

  if (status.tokenStatus === "expired") {
    return {
      color: "red",
      label: "Token expired",
      actionRequired: true,
      actionText: "Reconnect",
    };
  }

  if (status.tokenStatus === "revoked") {
    return {
      color: "red",
      label: "Access revoked",
      actionRequired: true,
      actionText: "Reconnect",
    };
  }

  // Rate limited
  if (status.state === "rate_limited") {
    const resetIn = status.rateLimits?.resetAt
      ? Math.max(
          0,
          Math.ceil(
            (status.rateLimits.resetAt.getTime() - Date.now()) / 1000 / 60,
          ),
        )
      : null;
    return {
      color: "yellow",
      label: resetIn ? `Rate limited (${resetIn}m)` : "Rate limited",
      actionRequired: false,
    };
  }

  // Error state
  if (status.state === "error") {
    return {
      color: "red",
      label: "Error",
      actionRequired: true,
      actionText: "View details",
    };
  }

  // Disconnected
  return {
    color: "gray",
    label: "Disconnected",
    actionRequired: false,
  };
}

/**
 * Check if token needs refresh based on strategy.
 */
export function shouldRefreshToken(
  status: IntegrationStatus,
  strategy: TokenRefreshStrategy = DEFAULT_TOKEN_REFRESH_STRATEGY,
): boolean {
  if (status.tokenStatus === "expired" || status.tokenStatus === "revoked") {
    return true;
  }

  if (status.tokenExpiresAt) {
    const timeUntilExpiry = status.tokenExpiresAt.getTime() - Date.now();
    return timeUntilExpiry <= strategy.refreshThresholdMs;
  }

  return false;
}

/**
 * Calculate next retry delay using exponential backoff.
 */
export function getRetryDelay(
  attempt: number,
  strategy: TokenRefreshStrategy = DEFAULT_TOKEN_REFRESH_STRATEGY,
): number | null {
  if (attempt >= strategy.maxRetries) {
    return null; // No more retries
  }
  return strategy.retryBackoffMs[
    Math.min(attempt, strategy.retryBackoffMs.length - 1)
  ];
}
