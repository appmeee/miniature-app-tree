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

// ═══════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════

interface UserPreferencesContextValue {
  // Loading state
  isLoading: boolean;
  isSaving: boolean;

  // High Contrast mode
  highContrast: boolean;
  setHighContrast: (enabled: boolean) => void;
  toggleHighContrast: () => void;

  // Sound effects
  soundEnabled: boolean;
  setSoundEnabled: (enabled: boolean) => void;

  // Sync settings
  autoSync: boolean;
  setAutoSync: (enabled: boolean) => void;
  syncInterval: number; // minutes
  setSyncInterval: (interval: number) => void;
}

const UserPreferencesContext =
  createContext<UserPreferencesContextValue | null>(null);

// localStorage keys for fast initial load (cache)
const STORAGE_KEYS = {
  highContrast: "appmeee-high-contrast",
  soundEnabled: "appmeee-sound-enabled",
  autoSync: "appmeee-auto-sync",
  syncInterval: "appmeee-sync-interval",
} as const;

// ═══════════════════════════════════════════════════════════════════════════
// PROVIDER
// ═══════════════════════════════════════════════════════════════════════════

export function UserPreferencesProvider({ children }: { children: ReactNode }) {
  const { status } = useSession();
  const isAuthenticated = status === "authenticated";
  const [highContrast, setHighContrastState] = useState(false);
  const [soundEnabled, setSoundEnabledState] = useState(true);
  const [autoSync, setAutoSyncState] = useState(true);
  const [syncInterval, setSyncIntervalState] = useState(5);
  const [mounted, setMounted] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  // Track pending saves to debounce API calls
  const pendingUpdates = useRef<Record<string, unknown>>({});
  const saveTimeout = useRef<NodeJS.Timeout | null>(null);

  // ─────────────────────────────────────────────────────────────────────────
  // LOAD PREFERENCES
  // ─────────────────────────────────────────────────────────────────────────

  useEffect(() => {
    setMounted(true);

    // 1. Load from localStorage first (instant, for SSR hydration)
    const savedHighContrast = localStorage.getItem(STORAGE_KEYS.highContrast);
    const savedSoundEnabled = localStorage.getItem(STORAGE_KEYS.soundEnabled);
    const savedAutoSync = localStorage.getItem(STORAGE_KEYS.autoSync);
    const savedSyncInterval = localStorage.getItem(STORAGE_KEYS.syncInterval);

    if (savedHighContrast === "true") setHighContrastState(true);
    if (savedSoundEnabled === "false") setSoundEnabledState(false);
    if (savedAutoSync === "false") setAutoSyncState(false);
    if (savedSyncInterval) {
      const interval = parseInt(savedSyncInterval, 10);
      if (!isNaN(interval) && interval > 0) setSyncIntervalState(interval);
    }
  }, []);

  useEffect(() => {
    if (status === "loading") return;
    if (status === "unauthenticated") {
      setIsLoading(false);
      return;
    }

    const controller = new AbortController();
    fetchFromDatabase(controller.signal);

    return () => controller.abort();
  }, [status]);

  const fetchFromDatabase = async (signal?: AbortSignal) => {
    try {
      const response = await fetch("/api/preferences", { signal });
      if (!response.ok) {
        // User might not be logged in - use localStorage values
        setIsLoading(false);
        return;
      }

      const { preferences } = await response.json();
      if (!preferences) {
        setIsLoading(false);
        return;
      }

      // Update state from database values
      setHighContrastState(preferences.highContrast ?? false);
      setSoundEnabledState(preferences.soundEnabled ?? true);
      setAutoSyncState(preferences.autoSync ?? true);
      setSyncIntervalState(preferences.syncInterval ?? 5);

      // Sync localStorage cache
      localStorage.setItem(
        STORAGE_KEYS.highContrast,
        String(preferences.highContrast ?? false),
      );
      localStorage.setItem(
        STORAGE_KEYS.soundEnabled,
        String(preferences.soundEnabled ?? true),
      );
      localStorage.setItem(
        STORAGE_KEYS.autoSync,
        String(preferences.autoSync ?? true),
      );
      localStorage.setItem(
        STORAGE_KEYS.syncInterval,
        String(preferences.syncInterval ?? 5),
      );
    } catch (err) {
      // Ignore abort errors, use localStorage values for other errors
      if (err instanceof Error && err.name === "AbortError") return;
      console.warn(
        "Failed to fetch preferences from database, using localStorage",
      );
    } finally {
      setIsLoading(false);
    }
  };

  // ─────────────────────────────────────────────────────────────────────────
  // SAVE TO DATABASE (DEBOUNCED)
  // ─────────────────────────────────────────────────────────────────────────

  const saveToDatabase = useCallback(() => {
    // Clear existing timeout
    if (saveTimeout.current) {
      clearTimeout(saveTimeout.current);
    }

    // Debounce saves to avoid too many API calls
    saveTimeout.current = setTimeout(async () => {
      const updates = { ...pendingUpdates.current };
      pendingUpdates.current = {};

      if (Object.keys(updates).length === 0) return;
      if (!isAuthenticated) return;

      setIsSaving(true);
      try {
        await fetch("/api/preferences", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(updates),
        });
      } catch (err) {
        console.warn("Failed to save preferences to database:", err);
        // localStorage already updated, so user won't lose their settings
      } finally {
        setIsSaving(false);
      }
    }, 500); // 500ms debounce
  }, [isAuthenticated]);

  // ─────────────────────────────────────────────────────────────────────────
  // APPLY HIGH CONTRAST
  // ─────────────────────────────────────────────────────────────────────────

  useEffect(() => {
    if (!mounted) return;

    const root = document.documentElement;
    if (highContrast) {
      root.classList.add("high-contrast");
    } else {
      root.classList.remove("high-contrast");
    }
  }, [highContrast, mounted]);

  // ─────────────────────────────────────────────────────────────────────────
  // SETTERS (update state, localStorage, and queue database save)
  // ─────────────────────────────────────────────────────────────────────────

  const setHighContrast = useCallback(
    (enabled: boolean) => {
      setHighContrastState(enabled);
      localStorage.setItem(STORAGE_KEYS.highContrast, String(enabled));
      pendingUpdates.current.highContrast = enabled;
      saveToDatabase();
    },
    [saveToDatabase],
  );

  const toggleHighContrast = useCallback(() => {
    setHighContrastState((prev) => {
      const newValue = !prev;
      localStorage.setItem(STORAGE_KEYS.highContrast, String(newValue));
      pendingUpdates.current.highContrast = newValue;
      saveToDatabase();
      return newValue;
    });
  }, [saveToDatabase]);

  const setSoundEnabled = useCallback(
    (enabled: boolean) => {
      setSoundEnabledState(enabled);
      localStorage.setItem(STORAGE_KEYS.soundEnabled, String(enabled));
      pendingUpdates.current.soundEnabled = enabled;
      saveToDatabase();
    },
    [saveToDatabase],
  );

  const setAutoSync = useCallback(
    (enabled: boolean) => {
      setAutoSyncState(enabled);
      localStorage.setItem(STORAGE_KEYS.autoSync, String(enabled));
      pendingUpdates.current.autoSync = enabled;
      saveToDatabase();
    },
    [saveToDatabase],
  );

  const setSyncInterval = useCallback(
    (interval: number) => {
      setSyncIntervalState(interval);
      localStorage.setItem(STORAGE_KEYS.syncInterval, String(interval));
      pendingUpdates.current.syncInterval = interval;
      saveToDatabase();
    },
    [saveToDatabase],
  );

  // ─────────────────────────────────────────────────────────────────────────
  // CLEANUP
  // ─────────────────────────────────────────────────────────────────────────

  useEffect(() => {
    return () => {
      if (saveTimeout.current) {
        clearTimeout(saveTimeout.current);
      }
    };
  }, []);

  return (
    <UserPreferencesContext.Provider
      value={{
        isLoading,
        isSaving,
        highContrast,
        setHighContrast,
        toggleHighContrast,
        soundEnabled,
        setSoundEnabled,
        autoSync,
        setAutoSync,
        syncInterval,
        setSyncInterval,
      }}
    >
      {children}
    </UserPreferencesContext.Provider>
  );
}

export function useUserPreferences() {
  const context = useContext(UserPreferencesContext);
  if (!context) {
    throw new Error(
      "useUserPreferences must be used within a UserPreferencesProvider",
    );
  }
  return context;
}
