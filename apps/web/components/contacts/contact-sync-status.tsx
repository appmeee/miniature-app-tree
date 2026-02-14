"use client";

import { useState, useCallback, useEffect } from "react";
import { ChannelType } from "@prisma/client";
import { cn } from "@/lib/utils";
import {
  CuteUserIcon,
  CuteRefreshIcon,
  CuteCheckIcon,
  CuteClockIcon,
  CuteAlertCircleIcon,
} from "@/components/icons";

// ═══════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════

interface ContactSyncStatus {
  platform: ChannelType;
  lastSyncAt: string | null;
  contactCount: number;
  isConnected: boolean;
  isSyncing: boolean;
}

interface SyncResult {
  created: number;
  updated: number;
  skipped: number;
  errors: number;
  total: number;
}

interface ContactSyncStatusProps {
  className?: string;
  onSyncComplete?: (results: Record<string, SyncResult>) => void;
}

// ═══════════════════════════════════════════════════════════════════════════
// PLATFORM DISPLAY CONFIG
// ═══════════════════════════════════════════════════════════════════════════

const platformConfig: Record<ChannelType, { name: string; color: string }> = {
  GMAIL: { name: "Gmail", color: "bg-red-500" },
  SLACK: { name: "Slack", color: "bg-purple-500" },
  DISCORD: { name: "Discord", color: "bg-indigo-500" },
  IMESSAGE: { name: "iMessage", color: "bg-green-500" },
  MATRIX: { name: "Matrix", color: "bg-emerald-500" },
  TWITTER: { name: "Twitter", color: "bg-sky-500" },
  OUTLOOK: { name: "Outlook", color: "bg-blue-500" },
  TEAMS: { name: "Teams", color: "bg-violet-500" },
  WHATSAPP: { name: "WhatsApp", color: "bg-green-600" },
  TELEGRAM: { name: "Telegram", color: "bg-blue-400" },
  SIGNAL: { name: "Signal", color: "bg-blue-600" },
  GOOGLEMESSAGES: { name: "Messages", color: "bg-blue-500" },
  GOOGLEVOICE: { name: "Voice", color: "bg-green-500" },
  LINKEDIN: { name: "LinkedIn", color: "bg-blue-700" },
  MESSENGER: { name: "Messenger", color: "bg-blue-500" },
  INSTAGRAM: { name: "Instagram", color: "bg-pink-500" },
};

// ═══════════════════════════════════════════════════════════════════════════
// HELPER FUNCTIONS
// ═══════════════════════════════════════════════════════════════════════════

function formatRelativeTime(dateString: string | null): string {
  if (!dateString) return "Never";

  const date = new Date(dateString);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 1) return "Just now";
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 7) return `${diffDays}d ago`;

  return date.toLocaleDateString();
}

// ═══════════════════════════════════════════════════════════════════════════
// COMPONENTS
// ═══════════════════════════════════════════════════════════════════════════

function PlatformSyncRow({
  status,
  onSync,
  isSyncing,
}: {
  status: ContactSyncStatus;
  onSync: (platform: ChannelType) => void;
  isSyncing: boolean;
}) {
  const config = platformConfig[status.platform] || {
    name: status.platform,
    color: "bg-gray-500",
  };

  return (
    <div className="flex items-center justify-between py-3 border-b border-border/50 last:border-0">
      <div className="flex items-center gap-3">
        {/* Platform indicator */}
        <div className={cn("w-2 h-2 rounded-full", config.color)} />

        {/* Platform info */}
        <div>
          <div className="font-medium text-sm">{config.name}</div>
          <div className="text-xs text-muted-foreground flex items-center gap-2">
            <span className="flex items-center gap-1">
              <CuteUserIcon className="w-3 h-3" />
              {status.contactCount} contacts
            </span>
            <span className="text-border">|</span>
            <span className="flex items-center gap-1">
              <CuteClockIcon className="w-3 h-3" />
              {formatRelativeTime(status.lastSyncAt)}
            </span>
          </div>
        </div>
      </div>

      {/* Sync button */}
      <button
        onClick={() => onSync(status.platform)}
        disabled={isSyncing || !status.isConnected}
        className={cn(
          "flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors",
          isSyncing
            ? "bg-muted text-muted-foreground cursor-not-allowed"
            : status.isConnected
              ? "bg-primary/10 text-primary hover:bg-primary/20"
              : "bg-muted text-muted-foreground cursor-not-allowed",
        )}
      >
        <CuteRefreshIcon
          className={cn("w-3.5 h-3.5", isSyncing && "animate-spin")}
        />
        {isSyncing ? "Syncing..." : "Sync"}
      </button>
    </div>
  );
}

/** Progress bar component for contact sync - exported for use in other components */
export function SyncProgress({
  progress,
  total,
}: {
  progress: number;
  total: number;
}) {
  const percentage = total > 0 ? Math.round((progress / total) * 100) : 0;

  return (
    <div className="space-y-2">
      <div className="flex justify-between text-xs text-muted-foreground">
        <span>Syncing contacts...</span>
        <span>{percentage}%</span>
      </div>
      <div className="h-1.5 bg-muted rounded-full overflow-hidden">
        <div
          className="h-full bg-primary transition-all duration-300 ease-out"
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  );
}

function SyncResultsSummary({
  results,
}: {
  results: Record<string, SyncResult>;
}) {
  const totals = {
    created: 0,
    updated: 0,
    errors: 0,
  };

  for (const result of Object.values(results)) {
    totals.created += result.created;
    totals.updated += result.updated;
    totals.errors += result.errors;
  }

  if (totals.created === 0 && totals.updated === 0 && totals.errors === 0) {
    return (
      <div className="flex items-center gap-2 text-sm text-muted-foreground py-2">
        <CuteCheckIcon className="w-4 h-4 text-green-500" />
        <span>All contacts up to date</span>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-4 text-sm py-2">
      {totals.created > 0 && (
        <span className="flex items-center gap-1.5 text-green-600">
          <CuteCheckIcon className="w-4 h-4" />
          {totals.created} new
        </span>
      )}
      {totals.updated > 0 && (
        <span className="flex items-center gap-1.5 text-blue-600">
          <CuteRefreshIcon className="w-4 h-4" />
          {totals.updated} updated
        </span>
      )}
      {totals.errors > 0 && (
        <span className="flex items-center gap-1.5 text-red-600">
          <CuteAlertCircleIcon className="w-4 h-4" />
          {totals.errors} errors
        </span>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// MAIN COMPONENT
// ═══════════════════════════════════════════════════════════════════════════

export function ContactSyncStatus({
  className,
  onSyncComplete,
}: ContactSyncStatusProps) {
  const [statuses, setStatuses] = useState<ContactSyncStatus[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncingPlatform, setSyncingPlatform] = useState<ChannelType | null>(
    null,
  );
  const [lastResults, setLastResults] = useState<Record<
    string,
    SyncResult
  > | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Fetch sync status
  const fetchStatus = useCallback(async () => {
    try {
      const response = await fetch("/api/contacts/sync");
      if (!response.ok) throw new Error("Failed to fetch sync status");

      const data = await response.json();
      setStatuses(data.status || []);
      setError(null);
    } catch (err) {
      console.error("Failed to fetch sync status:", err);
      setError("Failed to load sync status");
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Initial fetch
  useEffect(() => {
    fetchStatus();
  }, [fetchStatus]);

  // Sync a specific platform
  const syncPlatform = useCallback(
    async (platform: ChannelType) => {
      setIsSyncing(true);
      setSyncingPlatform(platform);
      setLastResults(null);
      setError(null);

      try {
        const response = await fetch("/api/contacts/sync", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ platform }),
        });

        if (!response.ok) {
          const data = await response.json();
          throw new Error(data.error || "Sync failed");
        }

        const data = await response.json();
        setLastResults(data.results);
        onSyncComplete?.(data.results);

        // Refresh status
        await fetchStatus();
      } catch (err) {
        console.error("Sync failed:", err);
        setError(err instanceof Error ? err.message : "Sync failed");
      } finally {
        setIsSyncing(false);
        setSyncingPlatform(null);
      }
    },
    [fetchStatus, onSyncComplete],
  );

  // Sync all platforms
  const syncAll = useCallback(async () => {
    setIsSyncing(true);
    setSyncingPlatform(null);
    setLastResults(null);
    setError(null);

    try {
      const response = await fetch("/api/contacts/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || "Sync failed");
      }

      const data = await response.json();
      setLastResults(data.results);
      onSyncComplete?.(data.results);

      // Refresh status
      await fetchStatus();
    } catch (err) {
      console.error("Sync all failed:", err);
      setError(err instanceof Error ? err.message : "Sync failed");
    } finally {
      setIsSyncing(false);
    }
  }, [fetchStatus, onSyncComplete]);

  // Loading state
  if (isLoading) {
    return (
      <div className={cn("p-4 rounded-lg border bg-card", className)}>
        <div className="animate-pulse space-y-3">
          <div className="h-5 bg-muted rounded w-1/3" />
          <div className="h-4 bg-muted rounded w-full" />
          <div className="h-4 bg-muted rounded w-full" />
          <div className="h-4 bg-muted rounded w-2/3" />
        </div>
      </div>
    );
  }

  // Filter to only connected platforms
  const connectedStatuses = statuses.filter((s) => s.isConnected);

  return (
    <div className={cn("p-4 rounded-lg border bg-card", className)}>
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="font-semibold text-sm">Contact Sync</h3>
          <p className="text-xs text-muted-foreground">
            {connectedStatuses.length} platform
            {connectedStatuses.length !== 1 ? "s" : ""} connected
          </p>
        </div>

        {/* Sync All button */}
        <button
          onClick={syncAll}
          disabled={isSyncing || connectedStatuses.length === 0}
          className={cn(
            "flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors",
            isSyncing
              ? "bg-muted text-muted-foreground cursor-not-allowed"
              : "bg-primary text-primary-foreground hover:bg-primary/90",
          )}
        >
          <CuteRefreshIcon
            className={cn(
              "w-3.5 h-3.5",
              isSyncing && !syncingPlatform && "animate-spin",
            )}
          />
          Sync All
        </button>
      </div>

      {/* Error message */}
      {error && (
        <div className="flex items-center gap-2 p-2 mb-3 rounded bg-destructive/10 text-destructive text-sm">
          <CuteAlertCircleIcon className="w-4 h-4" />
          {error}
        </div>
      )}

      {/* Sync results */}
      {lastResults && <SyncResultsSummary results={lastResults} />}

      {/* Platform list */}
      {connectedStatuses.length > 0 ? (
        <div className="divide-y divide-border/50">
          {connectedStatuses.map((status) => (
            <PlatformSyncRow
              key={status.platform}
              status={status}
              onSync={syncPlatform}
              isSyncing={
                isSyncing &&
                (syncingPlatform === status.platform || !syncingPlatform)
              }
            />
          ))}
        </div>
      ) : (
        <div className="text-center py-6 text-muted-foreground text-sm">
          <CuteUserIcon className="w-8 h-8 mx-auto mb-2 opacity-50" />
          <p>No platforms connected</p>
          <p className="text-xs mt-1">Connect a platform to sync contacts</p>
        </div>
      )}
    </div>
  );
}

export default ContactSyncStatus;
