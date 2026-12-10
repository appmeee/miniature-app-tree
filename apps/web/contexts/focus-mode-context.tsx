"use client";

import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useRef,
  type ReactNode,
} from "react";
import { useSession } from "next-auth/react";

interface FocusModeContextValue {
  /** Whether focus mode is currently active */
  isFocusMode: boolean;
  /** Toggle focus mode on/off */
  toggleFocusMode: () => void;
  /** Set focus mode to a specific value */
  setFocusMode: (enabled: boolean) => void;
  /** Whether preferences are syncing with the server */
  isSyncing: boolean;
}

const FocusModeContext = createContext<FocusModeContextValue | undefined>(
  undefined,
);

const STORAGE_KEY = "appmeee-focus-mode";

/**
 * Fetches user preferences from the API
 */
async function fetchPreferences(): Promise<{
  focusModeEnabled: boolean | null;
} | null> {
  try {
    const response = await fetch("/api/user/preferences");
    if (!response.ok) {
      console.error(
        "[FocusMode] Failed to fetch preferences:",
        response.status,
      );
      return null;
    }
    return await response.json();
  } catch (error) {
    console.error("[FocusMode] Error fetching preferences:", error);
    return null;
  }
}

/**
 * Updates user preferences via the API
 */
async function updatePreferences(data: {
  focusModeEnabled?: boolean;
}): Promise<boolean> {
  try {
    const response = await fetch("/api/user/preferences", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (!response.ok) {
      console.error(
        "[FocusMode] Failed to update preferences:",
        response.status,
      );
      return false;
    }
    return true;
  } catch (error) {
    console.error("[FocusMode] Error updating preferences:", error);
    return false;
  }
}

export function FocusModeProvider({ children }: { children: ReactNode }) {
  const { data: session, status: sessionStatus } = useSession();
  const [isFocusMode, setIsFocusModeState] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);

  // Track if we've loaded from API to avoid overwriting with localStorage
  const hasLoadedFromApi = useRef(false);

  const isAuthenticated = sessionStatus === "authenticated" && !!session?.user;

  // Load from localStorage on mount
  useEffect(() => {
    setMounted(true);
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved !== null) {
      setIsFocusModeState(saved === "true");
    }
  }, []);

  // Fetch from API when authenticated (after initial localStorage load)
  useEffect(() => {
    if (!mounted || !isAuthenticated || hasLoadedFromApi.current) {
      return;
    }

    const loadFromApi = async () => {
      setIsSyncing(true);
      const preferences = await fetchPreferences();
      setIsSyncing(false);

      if (preferences) {
        hasLoadedFromApi.current = true;

        // Update state if API has a value (API takes precedence over localStorage)
        if (
          preferences.focusModeEnabled !== null &&
          preferences.focusModeEnabled !== undefined
        ) {
          setIsFocusModeState(preferences.focusModeEnabled);
          localStorage.setItem(
            STORAGE_KEY,
            String(preferences.focusModeEnabled),
          );
        }
      }
    };

    loadFromApi();
  }, [mounted, isAuthenticated]);

  // Apply data attribute to body for CSS targeting
  useEffect(() => {
    if (!mounted) return;

    if (isFocusMode) {
      document.body.setAttribute("data-focus-mode", "true");
    } else {
      document.body.removeAttribute("data-focus-mode");
    }

    return () => {
      document.body.removeAttribute("data-focus-mode");
    };
  }, [isFocusMode, mounted]);

  // Keyboard shortcut: Cmd/Ctrl + Shift + F to toggle focus mode
  useEffect(() => {
    if (!mounted) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      // Check for Cmd+Shift+F (Mac) or Ctrl+Shift+F (Windows/Linux)
      if (
        (e.metaKey || e.ctrlKey) &&
        e.shiftKey &&
        e.key.toLowerCase() === "f"
      ) {
        e.preventDefault();
        e.stopPropagation();
        setIsFocusModeState((prev) => {
          const newValue = !prev;
          localStorage.setItem(STORAGE_KEY, String(newValue));

          // Sync to API if authenticated (fire and forget)
          if (isAuthenticated) {
            updatePreferences({ focusModeEnabled: newValue });
          }

          return newValue;
        });
      }
    };

    window.addEventListener("keydown", handleKeyDown, { capture: true });
    return () =>
      window.removeEventListener("keydown", handleKeyDown, { capture: true });
  }, [mounted, isAuthenticated]);

  const toggleFocusMode = useCallback(() => {
    setIsFocusModeState((prev) => {
      const newValue = !prev;
      localStorage.setItem(STORAGE_KEY, String(newValue));

      // Sync to API if authenticated (fire and forget)
      if (isAuthenticated) {
        updatePreferences({ focusModeEnabled: newValue });
      }

      return newValue;
    });
  }, [isAuthenticated]);

  const setFocusMode = useCallback(
    (enabled: boolean) => {
      setIsFocusModeState(enabled);
      localStorage.setItem(STORAGE_KEY, String(enabled));

      // Sync to API if authenticated (fire and forget)
      if (isAuthenticated) {
        updatePreferences({ focusModeEnabled: enabled });
      }
    },
    [isAuthenticated],
  );

  return (
    <FocusModeContext.Provider
      value={{ isFocusMode, toggleFocusMode, setFocusMode, isSyncing }}
    >
      {children}
    </FocusModeContext.Provider>
  );
}

/**
 * Hook to access focus mode state and controls.
 *
 * @example
 * const { isFocusMode, toggleFocusMode } = useFocusMode();
 *
 * // In component
 * <button onClick={toggleFocusMode}>
 *   {isFocusMode ? 'Exit Focus Mode' : 'Enter Focus Mode'}
 * </button>
 */
export function useFocusMode(): FocusModeContextValue {
  const context = useContext(FocusModeContext);
  if (!context) {
    throw new Error("useFocusMode must be used within FocusModeProvider");
  }
  return context;
}

/**
 * Focus Mode
 *
 * A distraction-free reading/composing mode for Pro+ users.
 *
 * Features:
 * - Hides sidebar and secondary panels
 * - Expands main content area
 * - Keyboard shortcut: Cmd/Ctrl + Shift + F
 * - Persists preference to localStorage and syncs to database for authenticated users
 * - Syncs across devices for authenticated users
 *
 * Usage:
 * 1. Wrap app with FocusModeProvider
 * 2. Use useFocusMode() hook in components
 * 3. CSS targets [data-focus-mode="true"] on body
 */
