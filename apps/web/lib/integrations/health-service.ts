/**
 * Integration Health Service
 * Monitors connection health, token expiration, and provides status indicators.
 */

import type { ChannelType, Channel } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { decryptCredentials } from "@/lib/security/encryption";
import type {
  IntegrationStatus,
  ConnectionState,
  TokenStatus,
  RateLimitState,
} from "./types";
import { getStatusIndicator, DEFAULT_TOKEN_REFRESH_STRATEGY } from "./types";
import { getAdapterRegistry } from "./registry";

export interface HealthCheckResult {
  channelId: string;
  channelType: ChannelType;
  status: IntegrationStatus;
  indicator: ReturnType<typeof getStatusIndicator>;
}

export interface HealthServiceOptions {
  /** Default check interval in milliseconds */
  defaultCheckIntervalMs?: number;
  /** Whether to auto-refresh expiring tokens */
  autoRefreshTokens?: boolean;
}

const DEFAULT_OPTIONS: Required<HealthServiceOptions> = {
  defaultCheckIntervalMs: 5 * 60 * 1000, // 5 minutes
  autoRefreshTokens: true,
};

/**
 * Service for monitoring integration health across all channels.
 */
export class IntegrationHealthService {
  private options: Required<HealthServiceOptions>;
  private monitors = new Map<string, NodeJS.Timeout>();
  private statusCache = new Map<string, IntegrationStatus>();
  private statusChangeListeners: Array<
    (channelId: string, status: IntegrationStatus) => void
  > = [];
  private tokenExpiringListeners: Array<
    (channelId: string, expiresAt: Date) => void
  > = [];

  constructor(options: HealthServiceOptions = {}) {
    this.options = { ...DEFAULT_OPTIONS, ...options };
  }

  /**
   * Check health for a specific channel.
   */
  async checkHealth(channelId: string): Promise<HealthCheckResult> {
    const channel = await prisma.channel.findUnique({
      where: { id: channelId },
    });

    if (!channel) {
      throw new Error(`Channel not found: ${channelId}`);
    }

    const status = await this.getChannelStatus(channel);
    this.statusCache.set(channelId, status);

    // Check for token expiring soon
    if (status.tokenStatus === "expiring_soon" && status.tokenExpiresAt) {
      this.notifyTokenExpiring(channelId, status.tokenExpiresAt);

      // Auto-refresh if enabled
      if (this.options.autoRefreshTokens) {
        await this.tryRefreshToken(channel);
      }
    }

    return {
      channelId,
      channelType: channel.type,
      status,
      indicator: getStatusIndicator(status),
    };
  }

  /**
   * Check health for all channels belonging to a user.
   */
  async checkAllChannels(
    userId: string,
  ): Promise<Map<string, HealthCheckResult>> {
    const channels = await prisma.channel.findMany({
      where: { userId, isActive: true },
    });

    const results = new Map<string, HealthCheckResult>();

    await Promise.all(
      channels.map(async (channel) => {
        try {
          const result = await this.checkHealth(channel.id);
          results.set(channel.id, result);
        } catch (error) {
          console.error(
            `Health check failed for channel ${channel.id}:`,
            error,
          );
          // Create error status
          const errorStatus: IntegrationStatus = {
            state: "error",
            lastCheckedAt: new Date(),
            tokenStatus: "unknown",
            rateLimits: null,
            consecutiveFailures: 1,
            lastError: {
              code: "UNKNOWN",
              message: error instanceof Error ? error.message : "Unknown error",
              retryable: true,
            },
          };
          results.set(channel.id, {
            channelId: channel.id,
            channelType: channel.type,
            status: errorStatus,
            indicator: getStatusIndicator(errorStatus),
          });
        }
      }),
    );

    return results;
  }

  /**
   * Start background monitoring for a channel.
   */
  startMonitoring(channelId: string, intervalMs?: number): void {
    // Stop existing monitor if any
    this.stopMonitoring(channelId);

    const interval = intervalMs ?? this.options.defaultCheckIntervalMs;

    const monitor = setInterval(async () => {
      try {
        const previousStatus = this.statusCache.get(channelId);
        const result = await this.checkHealth(channelId);

        // Notify if status changed
        if (previousStatus && previousStatus.state !== result.status.state) {
          this.notifyStatusChange(channelId, result.status);
        }
      } catch (error) {
        console.error(`Monitor check failed for ${channelId}:`, error);
      }
    }, interval);

    this.monitors.set(channelId, monitor);

    // Do an initial check
    this.checkHealth(channelId).catch(console.error);
  }

  /**
   * Stop background monitoring for a channel.
   */
  stopMonitoring(channelId: string): void {
    const monitor = this.monitors.get(channelId);
    if (monitor) {
      clearInterval(monitor);
      this.monitors.delete(channelId);
    }
  }

  /**
   * Stop all background monitoring.
   */
  stopAllMonitoring(): void {
    for (const [channelId] of this.monitors) {
      this.stopMonitoring(channelId);
    }
  }

  /**
   * Subscribe to status change events.
   */
  onStatusChange(
    callback: (channelId: string, status: IntegrationStatus) => void,
  ): () => void {
    this.statusChangeListeners.push(callback);
    return () => {
      const index = this.statusChangeListeners.indexOf(callback);
      if (index >= 0) {
        this.statusChangeListeners.splice(index, 1);
      }
    };
  }

  /**
   * Subscribe to token expiring events.
   */
  onTokenExpiring(
    callback: (channelId: string, expiresAt: Date) => void,
  ): () => void {
    this.tokenExpiringListeners.push(callback);
    return () => {
      const index = this.tokenExpiringListeners.indexOf(callback);
      if (index >= 0) {
        this.tokenExpiringListeners.splice(index, 1);
      }
    };
  }

  /**
   * Get cached status for a channel (if available).
   */
  getCachedStatus(channelId: string): IntegrationStatus | undefined {
    return this.statusCache.get(channelId);
  }

  // Private methods

  private async getChannelStatus(channel: Channel): Promise<IntegrationStatus> {
    const baseStatus: IntegrationStatus = {
      state: "disconnected",
      lastCheckedAt: new Date(),
      tokenStatus: "unknown",
      rateLimits: null,
      consecutiveFailures: 0,
    };

    if (!channel.isActive) {
      return { ...baseStatus, state: "disconnected" };
    }

    if (!channel.credentials) {
      return {
        ...baseStatus,
        state: "error",
        tokenStatus: "unknown",
        lastError: {
          code: "AUTH_EXPIRED",
          message: "No credentials stored",
          retryable: false,
        },
      };
    }

    try {
      // Decrypt and check credentials
      const credentials = await decryptCredentials(
        channel.credentials as string,
      );
      const tokenStatus = this.checkTokenStatus(credentials);

      // Try to use adapter for connection test if available
      const registry = getAdapterRegistry();
      let connectionState: ConnectionState = "connected";
      let rateLimits: RateLimitState | null = null;

      if (registry.has(channel.type)) {
        try {
          const adapter = registry.create(channel.type, channel.id, {
            data: channel.credentials as string,
            algorithm: "aes-256-gcm",
          });

          const testResult = await adapter.testConnection();
          if (!testResult.success) {
            connectionState = "error";
          }

          rateLimits = adapter.getRateLimits();
          await adapter.disconnect();
        } catch {
          // Adapter not fully implemented, use basic status
        }
      }

      // Determine final state based on token status
      if (tokenStatus === "expired" || tokenStatus === "revoked") {
        connectionState = "token_expired";
      }

      return {
        ...baseStatus,
        state: connectionState,
        tokenStatus,
        tokenExpiresAt: credentials.expiry_date
          ? new Date(credentials.expiry_date)
          : undefined,
        rateLimits,
        lastSuccessfulSyncAt: channel.lastSyncAt || undefined,
      };
    } catch (error) {
      return {
        ...baseStatus,
        state: "error",
        lastError: {
          code: "UNKNOWN",
          message: error instanceof Error ? error.message : "Unknown error",
          retryable: true,
        },
      };
    }
  }

  private checkTokenStatus(credentials: Record<string, unknown>): TokenStatus {
    const expiryDate = credentials.expiry_date as number | undefined;

    if (!expiryDate) {
      return "unknown";
    }

    const now = Date.now();
    const timeUntilExpiry = expiryDate - now;

    if (timeUntilExpiry <= 0) {
      return "expired";
    }

    // Check if expiring soon (within threshold)
    if (timeUntilExpiry <= DEFAULT_TOKEN_REFRESH_STRATEGY.refreshThresholdMs) {
      return "expiring_soon";
    }

    return "valid";
  }

  private async tryRefreshToken(channel: Channel): Promise<boolean> {
    const registry = getAdapterRegistry();

    if (!registry.has(channel.type)) {
      return false;
    }

    try {
      const adapter = registry.create(channel.type, channel.id, {
        data: channel.credentials as string,
        algorithm: "aes-256-gcm",
      });

      const result = await adapter.refreshTokenIfNeeded();
      await adapter.disconnect();

      return result.success && result.data;
    } catch (error) {
      console.error(`Token refresh failed for channel ${channel.id}:`, error);
      return false;
    }
  }

  private notifyStatusChange(
    channelId: string,
    status: IntegrationStatus,
  ): void {
    for (const listener of this.statusChangeListeners) {
      try {
        listener(channelId, status);
      } catch (error) {
        console.error("Status change listener error:", error);
      }
    }
  }

  private notifyTokenExpiring(channelId: string, expiresAt: Date): void {
    for (const listener of this.tokenExpiringListeners) {
      try {
        listener(channelId, expiresAt);
      } catch (error) {
        console.error("Token expiring listener error:", error);
      }
    }
  }
}

// Singleton instance
let healthService: IntegrationHealthService | null = null;

/**
 * Get the global health service instance.
 */
export function getHealthService(): IntegrationHealthService {
  if (!healthService) {
    healthService = new IntegrationHealthService();
  }
  return healthService;
}

/**
 * Create a new health service with custom options.
 */
export function createHealthService(
  options?: HealthServiceOptions,
): IntegrationHealthService {
  return new IntegrationHealthService(options);
}
