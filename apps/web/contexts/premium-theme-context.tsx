'use client';

import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  type ReactNode,
} from 'react';
import { useTheme } from 'next-themes';
import {
  premiumThemes,
  defaultTheme,
  getThemeById,
  type PremiumTheme,
} from '@/lib/themes/premium-themes';
import { useSubscription } from '@/hooks/use-subscription';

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
}

const PremiumThemeContext = createContext<PremiumThemeContextValue | null>(null);

const STORAGE_KEYS = {
  theme: 'appmeee-premium-theme',
  accent: 'appmeee-accent-color',
} as const;

interface PremiumThemeProviderProps {
  children: ReactNode;
}

export function PremiumThemeProvider({
  children,
}: PremiumThemeProviderProps) {
  const { resolvedTheme } = useTheme();
  const { isPro } = useSubscription();
  const [currentTheme, setCurrentTheme] = useState<PremiumTheme>(defaultTheme);
  const [accentColor, setAccentColorState] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);

  // Premium access: Pro, Business, or Enterprise users can access premium themes
  const isPremium = isPro;

  // Load persisted values on mount
  useEffect(() => {
    setMounted(true);

    const savedTheme = localStorage.getItem(STORAGE_KEYS.theme);
    const savedAccent = localStorage.getItem(STORAGE_KEYS.accent);

    if (savedTheme) {
      const theme = getThemeById(savedTheme);
      if (theme) setCurrentTheme(theme);
    }

    if (savedAccent) {
      setAccentColorState(savedAccent);
    }
  }, []);

  // Apply theme CSS variables
  useEffect(() => {
    if (!mounted) return;

    const root = document.documentElement;
    const isDark = resolvedTheme === 'dark';
    const themeVars = isDark ? currentTheme.dark : currentTheme.light;

    // Only apply if not default theme (default uses base CSS)
    if (currentTheme.id !== 'default') {
      Object.entries(themeVars).forEach(([key, value]) => {
        root.style.setProperty(key, value);
      });
    }

    // Apply custom accent color if set
    if (accentColor) {
      root.style.setProperty('--primary', accentColor);
      root.style.setProperty('--ring', accentColor);
    }

    // Cleanup when theme changes
    return () => {
      if (currentTheme.id !== 'default') {
        Object.keys(themeVars).forEach((key) => {
          root.style.removeProperty(key);
        });
      }
      if (accentColor) {
        root.style.removeProperty('--primary');
        root.style.removeProperty('--ring');
      }
    };
  }, [currentTheme, accentColor, resolvedTheme, mounted]);

  const setTheme = useCallback((themeId: string) => {
    const theme = getThemeById(themeId);
    if (theme) {
      setCurrentTheme(theme);
      localStorage.setItem(STORAGE_KEYS.theme, themeId);
    }
  }, []);

  const setAccentColor = useCallback((color: string | null) => {
    setAccentColorState(color);
    if (color) {
      localStorage.setItem(STORAGE_KEYS.accent, color);
    } else {
      localStorage.removeItem(STORAGE_KEYS.accent);
    }
  }, []);

  const resetAccentColor = useCallback(() => {
    setAccentColorState(null);
    localStorage.removeItem(STORAGE_KEYS.accent);
  }, []);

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
      }}
    >
      {children}
    </PremiumThemeContext.Provider>
  );
}

export function usePremiumTheme() {
  const context = useContext(PremiumThemeContext);
  if (!context) {
    throw new Error('usePremiumTheme must be used within a PremiumThemeProvider');
  }
  return context;
}
