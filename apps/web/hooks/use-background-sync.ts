"use client";

import { useEffect, useRef, useCallback } from "react";
import { useSession } from "next-auth/react";
import { HOOK_ERROR_CODES } from "./error-codes";

interface BackgroundSyncOptions {
  /** Sync interval in milliseconds (default: 300000 = 5 minutes) */
  interval?: number;
  /** Whether to sync immediately on mount (default: true) */
  syncOnMount?: boolean;
  /** Whether sync is enabled (default: true) */
  enabled?: boolean;
}

interface SyncResult {
  gmail?: { success: boolean; synced?: number; error?: string };
  contacts?: {
    success: boolean;
    created?: number;
    updated?: number;
    error?: string;
  };
}

/**
 * Background sync hook for Gmail and contacts.
 * Runs sync every 5 minutes (configurable) in the background.
 *
 * Usage:
 * ```tsx
 * // In your main app layout or provider
 * useBackgroundSync({ interval: 300000 });
 * ```
 */
export function useBackgroundSync(options: BackgroundSyncOptions = {}) {
  const {
    interval = 300000, // 5 minutes default (reduced API usage)
    syncOnMount = true,
    enabled = true,
  } = options;

  const { data: session, status } = useSession();
  const lastSyncRef = useRef<Date | null>(null);
  const isSyncingRef = useRef(false);

  const syncGmail = useCallback(async (): Promise<SyncResult["gmail"]> => {
    try {
      // First check if Gmail is connected
      const statusRes = await fetch("/api/integrations/gmail/status");
      const statusData = await statusRes.json();

      if (!statusData.connected) {
        return { success: true }; // Not connected, skip silently
      }

      // Trigger sync
      const syncRes = await fetch("/api/integrations/gmail/sync", {
        method: "POST",
      });

      if (!syncRes.ok) {
        const error = await syncRes.json();
        console.warn("[BackgroundSync] Gmail sync failed:", error);
        return {
          success: false,
          error: error.error || HOOK_ERROR_CODES.SYNC.FAILED,
        };
      }

      const data = await syncRes.json();
      return { success: true, synced: data.synced };
    } catch (error) {
      console.error("[BackgroundSync] Gmail sync error:", error);
      return { success: false, error: String(error) };
    }
  }, []);

  const syncContacts = useCallback(async (): Promise<
    SyncResult["contacts"]
  > => {
    try {
      const res = await fetch("/api/contacts/sync", {
        method: "POST",
      });

      if (!res.ok) {
        const error = await res.json();
        console.warn("[BackgroundSync] Contacts sync failed:", error);
        return {
          success: false,
          error: error.error || HOOK_ERROR_CODES.SYNC.FAILED,
        };
      }

      const data = await res.json();
      return {
        success: true,
        created: data.stats?.created,
        updated: data.stats?.updated,
      };
    } catch (error) {
      console.error("[BackgroundSync] Contacts sync error:", error);
      return { success: false, error: String(error) };
    }
  }, []);

  const runSync = useCallback(async (): Promise<SyncResult> => {
    // Prevent concurrent syncs
    if (isSyncingRef.current) {
      return {};
    }

    isSyncingRef.current = true;
    const result: SyncResult = {};

    try {
      // Run syncs in parallel
      const [gmailResult, contactsResult] = await Promise.all([
        syncGmail(),
        syncContacts(),
      ]);

      result.gmail = gmailResult;
      result.contacts = contactsResult;

      lastSyncRef.current = new Date();

      // Log sync results (only if something happened)
      if (gmailResult?.synced && gmailResult.synced > 0) {
        console.log(
          `[BackgroundSync] Gmail: synced ${gmailResult.synced} messages`,
        );
      }
      if (contactsResult?.created || contactsResult?.updated) {
        console.log(
          `[BackgroundSync] Contacts: ${contactsResult.created || 0} created, ${contactsResult.updated || 0} updated`,
        );
      }
    } finally {
      isSyncingRef.current = false;
    }

    return result;
  }, [syncGmail, syncContacts]);

  // Set up interval
  useEffect(() => {
    if (!enabled || status !== "authenticated" || !session?.user) {
      return;
    }

    // Sync on mount if enabled
    if (syncOnMount) {
      // Small delay to avoid blocking initial render
      const mountTimer = setTimeout(() => {
        runSync();
      }, 2000);

      return () => clearTimeout(mountTimer);
    }
  }, [enabled, status, session, syncOnMount, runSync]);

  useEffect(() => {
    if (!enabled || status !== "authenticated" || !session?.user) {
      return;
    }

    // Set up periodic sync
    const intervalId = setInterval(() => {
      runSync();
    }, interval);

    return () => clearInterval(intervalId);
  }, [enabled, status, session, interval, runSync]);

  return {
    /** Manually trigger a sync */
    sync: runSync,
    /** Last successful sync time */
    lastSync: lastSyncRef.current,
    /** Whether currently syncing */
    isSyncing: isSyncingRef.current,
  };
}
