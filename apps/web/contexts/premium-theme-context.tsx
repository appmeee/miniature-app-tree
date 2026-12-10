"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  useRef,
  type ReactNode,
} from "react";
import { useTheme } from "next-themes";
import { useSession } from "next-auth/react";
import {
  premiumThemes,
  defaultTheme,
  getThemeById,
  type PremiumTheme,
} from "@/lib/themes/premium-themes";
import { useSubscription } from "@/hooks/use-subscription";

interface PremiumThemeContextValue {
  // Premium color themes
  currentTheme: PremiumTheme;
  setTheme: (themeId: string) => void;
  themes: PremiumTheme[];

  // Custom accent color
  accentColor: string | null;
  setAccentColor: (color: string | null) => void;
  resetAccentColor: () => void;

  // Premium status (for gating)
  isPremium: boolean;

  // Sync status
  isSyncing: boolean;
}

const PremiumThemeContext = createContext<PremiumThemeContextValue | null>(
  null,
);

const STORAGE_KEYS = {
  theme: "appmeee-premium-theme",
  accent: "appmeee-accent-color",
} as const;

interface PremiumThemeProviderProps {
  children: ReactNode;
}

/**
 * Fetches user preferences from the API
 */
async function fetchPreferences(): Promise<{
  premiumTheme: string | null;
  accentColor: string | null;
} | null> {
  try {
    const response = await fetch("/api/user/preferences");
    if (!response.ok) {
      console.error(
        "[PremiumTheme] Failed to fetch preferences:",
        response.status,
      );
      return null;
    }
    return await response.json();
  } catch (error) {
    console.error("[PremiumTheme] Error fetching preferences:", error);
    return null;
  }
}

/**
 * Updates user preferences via the API
 */
async function updatePreferences(data: {
  premiumTheme?: string | null;
  accentColor?: string | null;
}): Promise<boolean> {
  try {
    const response = await fetch("/api/user/preferences", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (!response.ok) {
      console.error(
        "[PremiumTheme] Failed to update preferences:",
        response.status,
      );
      return false;
    }
    return true;
  } catch (error) {
    console.error("[PremiumTheme] Error updating preferences:", error);
    return false;
  }
}

export function PremiumThemeProvider({ children }: PremiumThemeProviderProps) {
  const { resolvedTheme } = useTheme();
  const { data: session, status: sessionStatus } = useSession();
  const { isPro } = useSubscription();
  const [currentTheme, setCurrentTheme] = useState<PremiumTheme>(defaultTheme);
  const [accentColor, setAccentColorState] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);

  // Track if we've loaded from API to avoid overwriting with localStorage
  const hasLoadedFromApi = useRef(false);
  // Track if initial load is complete
  const initialLoadComplete = useRef(false);

  // Premium access: Pro, Business, or Enterprise users can access premium themes
  const isPremium = isPro;
  const isAuthenticated = sessionStatus === "authenticated" && !!session?.user;

  // Load persisted values on mount (localStorage first, then API if authenticated)
  useEffect(() => {
    setMounted(true);

    // Always load from localStorage first for immediate display
    const savedTheme = localStorage.getItem(STORAGE_KEYS.theme);
    const savedAccent = localStorage.getItem(STORAGE_KEYS.accent);

    if (savedTheme) {
      const theme = getThemeById(savedTheme);
      if (theme) setCurrentTheme(theme);
    }

    if (savedAccent) {
      setAccentColorState(savedAccent);
    }

    initialLoadComplete.current = true;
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

        // Update state if API has values (API takes precedence over localStorage)
        if (preferences.premiumTheme !== null) {
          const theme = getThemeById(preferences.premiumTheme);
          if (theme) {
            setCurrentTheme(theme);
            localStorage.setItem(STORAGE_KEYS.theme, preferences.premiumTheme);
          }
        }

        if (preferences.accentColor !== null) {
          setAccentColorState(preferences.accentColor);
          localStorage.setItem(STORAGE_KEYS.accent, preferences.accentColor);
        }
      }
    };

    loadFromApi();
  }, [mounted, isAuthenticated]);

  // Apply theme CSS variables
  useEffect(() => {
    if (!mounted) return;

    const root = document.documentElement;
    const isDark = resolvedTheme === "dark";
    const themeVars = isDark ? currentTheme.dark : currentTheme.light;

    // Only apply if not default theme (default uses base CSS)
    if (currentTheme.id !== "default") {
      Object.entries(themeVars).forEach(([key, value]) => {
        root.style.setProperty(key, value);
      });
    }

    // Apply custom accent color if set
    if (accentColor) {
      root.style.setProperty("--primary", accentColor);
      root.style.setProperty("--ring", accentColor);
    }

    // Cleanup when theme changes
    return () => {
      if (currentTheme.id !== "default") {
        Object.keys(themeVars).forEach((key) => {
          root.style.removeProperty(key);
        });
      }
      if (accentColor) {
        root.style.removeProperty("--primary");
        root.style.removeProperty("--ring");
      }
    };
  }, [currentTheme, accentColor, resolvedTheme, mounted]);

  const setTheme = useCallback(
    (themeId: string) => {
      const theme = getThemeById(themeId);
      if (theme) {
        setCurrentTheme(theme);
        localStorage.setItem(STORAGE_KEYS.theme, themeId);

        // Sync to API if authenticated (fire and forget)
        if (isAuthenticated) {
          updatePreferences({ premiumTheme: themeId });
        }
      }
    },
    [isAuthenticated],
  );

  const setAccentColor = useCallback(
    (color: string | null) => {
      setAccentColorState(color);
      if (color) {
        localStorage.setItem(STORAGE_KEYS.accent, color);
      } else {
        localStorage.removeItem(STORAGE_KEYS.accent);
      }

      // Sync to API if authenticated (fire and forget)
      if (isAuthenticated) {
        updatePreferences({ accentColor: color });
      }
    },
    [isAuthenticated],
  );

  const resetAccentColor = useCallback(() => {
    setAccentColorState(null);
    localStorage.removeItem(STORAGE_KEYS.accent);

    // Sync to API if authenticated (fire and forget)
    if (isAuthenticated) {
      updatePreferences({ accentColor: null });
    }
  }, [isAuthenticated]);

  return (
    <PremiumThemeContext.Provider
      value={{
        currentTheme,
        setTheme,
        themes: premiumThemes,
        accentColor,
        setAccentColor,
        resetAccentColor,
        isPremium,
        isSyncing,
      }}
    >
      {children}
    </PremiumThemeContext.Provider>
  );
}

export function usePremiumTheme() {
  const context = useContext(PremiumThemeContext);
  if (!context) {
    throw new Error(
      "usePremiumTheme must be used within a PremiumThemeProvider",
    );
  }
  return context;
}
