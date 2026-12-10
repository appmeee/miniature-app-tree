"use client";

/**
 * Multi-Window Mode Hook
 *
 * Provides functionality for opening conversations in separate pop-out windows.
 * This is a Business+ tier feature that requires the Electron desktop app.
 *
 * Features:
 * - Open conversations in separate windows
 * - Track open conversation windows
 * - Close and focus windows
 * - Subscription tier checking
 */

import { useState, useEffect, useCallback, useMemo } from "react";
import { useElectron } from "./use-electron";
import { useSubscription } from "./use-subscription";

export interface OpenConversationWindow {
  conversationId: string;
  title: string;
  createdAt: number;
}

interface UseMultiWindowResult {
  /** Whether multi-window mode is available (Electron + Business+ tier) */
  isAvailable: boolean;
  /** Whether we're in Electron environment */
  isElectron: boolean;
  /** Whether user has Business+ subscription */
  hasBusinessTier: boolean;
  /** Loading state for subscription check */
  isLoading: boolean;
  /** List of currently open conversation windows */
  openWindows: OpenConversationWindow[];
  /** Number of open conversation windows */
  windowCount: number;
  /** Open a conversation in a new window */
  openConversationWindow: (
    conversationId: string,
    title: string,
  ) => Promise<{
    success: boolean;
    error?: string;
  }>;
  /** Close a conversation window */
  closeConversationWindow: (conversationId: string) => Promise<{
    success: boolean;
    error?: string;
  }>;
  /** Focus an existing conversation window */
  focusConversationWindow: (conversationId: string) => Promise<{
    success: boolean;
    error?: string;
  }>;
  /** Check if a conversation window is already open */
  isConversationWindowOpen: (conversationId: string) => Promise<boolean>;
  /** Close all conversation windows */
  closeAllWindows: () => Promise<{
    success: boolean;
    error?: string;
  }>;
  /** Refresh the list of open windows */
  refreshOpenWindows: () => Promise<void>;
}

/**
 * Hook for multi-window functionality.
 * Allows opening conversations in separate pop-out windows.
 *
 * @example
 * const { isAvailable, openConversationWindow } = useMultiWindow();
 *
 * // Check if feature is available
 * if (isAvailable) {
 *   // Open conversation in new window
 *   await openConversationWindow('conv-123', 'Chat with John');
 * }
 */
export function useMultiWindow(): UseMultiWindowResult {
  const { isElectron, api } = useElectron();
  const {
    isBusiness,
    isEnterprise,
    isLoading: subscriptionLoading,
  } = useSubscription();

  const [openWindows, setOpenWindows] = useState<OpenConversationWindow[]>([]);
  const [windowCount, setWindowCount] = useState(0);

  // Business+ tier includes Business and Enterprise
  const hasBusinessTier = isBusiness || isEnterprise;

  // Feature is available if in Electron AND has Business+ tier
  const isAvailable = isElectron && hasBusinessTier && !!api?.windows;

  // Refresh list of open windows
  const refreshOpenWindows = useCallback(async () => {
    if (!api?.windows) return;

    try {
      const windows = await api.windows.listOpen();
      setOpenWindows(windows);
      setWindowCount(windows.length);
    } catch (error) {
      console.error("[useMultiWindow] Failed to refresh open windows:", error);
    }
  }, [api]);

  // Initial load and periodic refresh
  useEffect(() => {
    if (!isAvailable) return;

    // Initial load
    refreshOpenWindows();

    // Refresh periodically (windows might be closed externally)
    const interval = setInterval(refreshOpenWindows, 5000);

    return () => clearInterval(interval);
  }, [isAvailable, refreshOpenWindows]);

  // Open a conversation in a new window
  const openConversationWindow = useCallback(
    async (
      conversationId: string,
      title: string,
    ): Promise<{ success: boolean; error?: string }> => {
      if (!api?.windows) {
        return { success: false, error: "Window management API not available" };
      }

      if (!hasBusinessTier) {
        return {
          success: false,
          error: "Multi-window mode requires Business+ subscription",
        };
      }

      try {
        const result = await api.windows.openConversation(
          conversationId,
          title,
        );

        if (result.success) {
          // Refresh the window list
          await refreshOpenWindows();
        }

        return result;
      } catch (error) {
        console.error(
          "[useMultiWindow] Failed to open conversation window:",
          error,
        );
        return {
          success: false,
          error:
            error instanceof Error
              ? error.message
              : "Failed to open conversation window",
        };
      }
    },
    [api, hasBusinessTier, refreshOpenWindows],
  );

  // Close a conversation window
  const closeConversationWindow = useCallback(
    async (
      conversationId: string,
    ): Promise<{ success: boolean; error?: string }> => {
      if (!api?.windows) {
        return { success: false, error: "Window management API not available" };
      }

      try {
        const result = await api.windows.closeConversation(conversationId);

        if (result.success) {
          // Refresh the window list
          await refreshOpenWindows();
        }

        return result;
      } catch (error) {
        console.error(
          "[useMultiWindow] Failed to close conversation window:",
          error,
        );
        return {
          success: false,
          error:
            error instanceof Error
              ? error.message
              : "Failed to close conversation window",
        };
      }
    },
    [api, refreshOpenWindows],
  );

  // Focus an existing conversation window
  const focusConversationWindow = useCallback(
    async (
      conversationId: string,
    ): Promise<{ success: boolean; error?: string }> => {
      if (!api?.windows) {
        return { success: false, error: "Window management API not available" };
      }

      try {
        return await api.windows.focusConversation(conversationId);
      } catch (error) {
        console.error(
          "[useMultiWindow] Failed to focus conversation window:",
          error,
        );
        return {
          success: false,
          error:
            error instanceof Error
              ? error.message
              : "Failed to focus conversation window",
        };
      }
    },
    [api],
  );

  // Check if a conversation window is already open
  const isConversationWindowOpen = useCallback(
    async (conversationId: string): Promise<boolean> => {
      if (!api?.windows) return false;

      try {
        return await api.windows.isOpen(conversationId);
      } catch (error) {
        console.error(
          "[useMultiWindow] Failed to check if window is open:",
          error,
        );
        return false;
      }
    },
    [api],
  );

  // Close all conversation windows
  const closeAllWindows = useCallback(async (): Promise<{
    success: boolean;
    error?: string;
  }> => {
    if (!api?.windows) {
      return { success: false, error: "Window management API not available" };
    }

    try {
      const result = await api.windows.closeAllConversations();

      if (result.success) {
        setOpenWindows([]);
        setWindowCount(0);
      }

      return result;
    } catch (error) {
      console.error("[useMultiWindow] Failed to close all windows:", error);
      return {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Failed to close all windows",
      };
    }
  }, [api]);

  return {
    isAvailable,
    isElectron,
    hasBusinessTier,
    isLoading: subscriptionLoading,
    openWindows,
    windowCount,
    openConversationWindow,
    closeConversationWindow,
    focusConversationWindow,
    isConversationWindowOpen,
    closeAllWindows,
    refreshOpenWindows,
  };
}

/**
 * Simple hook to check if multi-window mode is available.
 * Use this for conditional rendering of pop-out buttons.
 */
export function useCanPopOut(): {
  canPopOut: boolean;
  isLoading: boolean;
  reason?: string;
} {
  const { isElectron, api } = useElectron();
  const { isBusiness, isEnterprise, isLoading } = useSubscription();

  const hasBusinessTier = isBusiness || isEnterprise;

  const canPopOut = isElectron && hasBusinessTier && !!api?.windows;

  const reason = useMemo(() => {
    if (!isElectron) return "Only available in desktop app";
    if (!hasBusinessTier) return "Requires Business+ subscription";
    if (!api?.windows) return "Window API not available";
    return undefined;
  }, [isElectron, hasBusinessTier, api]);

  return {
    canPopOut,
    isLoading,
    reason,
  };
}
