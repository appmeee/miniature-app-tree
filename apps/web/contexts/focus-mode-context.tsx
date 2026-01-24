'use client';

import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  type ReactNode,
} from 'react';

interface FocusModeContextValue {
  /** Whether focus mode is currently active */
  isFocusMode: boolean;
  /** Toggle focus mode on/off */
  toggleFocusMode: () => void;
  /** Set focus mode to a specific value */
  setFocusMode: (enabled: boolean) => void;
}

const FocusModeContext = createContext<FocusModeContextValue | undefined>(
  undefined
);

const STORAGE_KEY = 'appmeee-focus-mode';

export function FocusModeProvider({ children }: { children: ReactNode }) {
  const [isFocusMode, setIsFocusModeState] = useState(false);
  const [mounted, setMounted] = useState(false);

  // Load from localStorage on mount
  useEffect(() => {
    setMounted(true);
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved !== null) {
      setIsFocusModeState(saved === 'true');
    }
  }, []);

  // Apply data attribute to body for CSS targeting
  useEffect(() => {
    if (!mounted) return;

    if (isFocusMode) {
      document.body.setAttribute('data-focus-mode', 'true');
    } else {
      document.body.removeAttribute('data-focus-mode');
    }

    return () => {
      document.body.removeAttribute('data-focus-mode');
    };
  }, [isFocusMode, mounted]);

  // Keyboard shortcut: Cmd/Ctrl + Shift + F to toggle focus mode
  useEffect(() => {
    if (!mounted) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      // Check for Cmd+Shift+F (Mac) or Ctrl+Shift+F (Windows/Linux)
      if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        e.stopPropagation();
        setIsFocusModeState((prev) => {
          const newValue = !prev;
          localStorage.setItem(STORAGE_KEY, String(newValue));
          return newValue;
        });
      }
    };

    window.addEventListener('keydown', handleKeyDown, { capture: true });
    return () => window.removeEventListener('keydown', handleKeyDown, { capture: true });
  }, [mounted]);

  const toggleFocusMode = useCallback(() => {
    setIsFocusModeState((prev) => {
      const newValue = !prev;
      localStorage.setItem(STORAGE_KEY, String(newValue));
      return newValue;
    });
  }, []);

  const setFocusMode = useCallback((enabled: boolean) => {
    setIsFocusModeState(enabled);
    localStorage.setItem(STORAGE_KEY, String(enabled));
  }, []);

  return (
    <FocusModeContext.Provider
      value={{ isFocusMode, toggleFocusMode, setFocusMode }}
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
    throw new Error('useFocusMode must be used within FocusModeProvider');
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
 * - Persists preference to localStorage
 *
 * Usage:
 * 1. Wrap app with FocusModeProvider
 * 2. Use useFocusMode() hook in components
 * 3. CSS targets [data-focus-mode="true"] on body
 */
