"use client";

import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  type ReactNode,
} from "react";

export type AmbientMode = "focus" | "flow" | "zen";

interface AmbientModeContextValue {
  mode: AmbientMode;
  setMode: (mode: AmbientMode) => void;
  cycleMode: () => void;
}

const AmbientModeContext = createContext<AmbientModeContextValue | undefined>(
  undefined,
);

const STORAGE_KEY = "appmeee-ambient-mode";

const MODE_ORDER: AmbientMode[] = ["focus", "flow", "zen"];

export function AmbientModeProvider({ children }: { children: ReactNode }) {
  const [mode, setModeState] = useState<AmbientMode>("flow"); // Default to flow (normal mode)
  const [mounted, setMounted] = useState(false);

  // Load from localStorage on mount
  useEffect(() => {
    setMounted(true);
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved && MODE_ORDER.includes(saved as AmbientMode)) {
      setModeState(saved as AmbientMode);
    }
  }, []);

  // Apply mode classes to document
  useEffect(() => {
    if (!mounted) return;

    const root = document.documentElement;

    // Remove all mode classes first
    root.classList.remove("ambient-focus", "ambient-flow", "ambient-zen");

    // Add current mode class
    root.classList.add(`ambient-${mode}`);

    return () => {
      root.classList.remove("ambient-focus", "ambient-flow", "ambient-zen");
    };
  }, [mode, mounted]);

  // Keyboard shortcut: Cmd/Ctrl + Shift + F to toggle focus mode
  useEffect(() => {
    if (!mounted) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key === "f") {
        e.preventDefault();
        setModeState((prev) => {
          // Toggle between focus and flow
          const newMode = prev === "focus" ? "flow" : "focus";
          localStorage.setItem(STORAGE_KEY, newMode);
          return newMode;
        });
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [mounted]);

  // Persist to localStorage
  const setMode = useCallback((newMode: AmbientMode) => {
    setModeState(newMode);
    localStorage.setItem(STORAGE_KEY, newMode);
  }, []);

  // Cycle through modes
  const cycleMode = useCallback(() => {
    setModeState((prev) => {
      const currentIndex = MODE_ORDER.indexOf(prev);
      const nextIndex = (currentIndex + 1) % MODE_ORDER.length;
      const newMode = MODE_ORDER[nextIndex];
      localStorage.setItem(STORAGE_KEY, newMode);
      return newMode;
    });
  }, []);

  return (
    <AmbientModeContext.Provider value={{ mode, setMode, cycleMode }}>
      {children}
    </AmbientModeContext.Provider>
  );
}

export function useAmbientMode() {
  const context = useContext(AmbientModeContext);
  if (!context) {
    throw new Error("useAmbientMode must be used within AmbientModeProvider");
  }
  return context;
}

/**
 * Ambient Mode Descriptions
 *
 * Focus: Distraction-free mode
 * - Hides sidebar and secondary panels
 * - Clean, minimal UI with no animations
 * - Ideal for reading and composing
 * - Keyboard shortcut: Cmd/Ctrl + Shift + F
 *
 * Flow: Balanced mode (default)
 * - Normal UI with all panels visible
 * - Subtle ambient animations and glows
 * - Smooth transitions
 *
 * Zen: Calm mode
 * - Normal UI with muted colors
 * - Reduced saturation and contrast
 * - Gentle breathing animations
 * - Ideal for late-night use
 */
export const ambientModeConfig = {
  focus: {
    name: "Focus",
    description: "Distraction-free mode",
    shortcut: "⌘⇧F",
    icon: "focus",
  },
  flow: {
    name: "Flow",
    description: "Balanced with ambient effects",
    shortcut: null,
    icon: "flow",
  },
  zen: {
    name: "Zen",
    description: "Calm and muted",
    shortcut: null,
    icon: "zen",
  },
} as const;

/**
 * CSS class names and styles for each ambient mode
 * Used by components that need mode-specific styling
 */
export const ambientModeStyles = {
  focus: {
    container: "ambient-focus",
    sidebar: "",
    card: "",
    transition: "transition-all duration-200",
    blur: "",
    glow: "",
  },
  flow: {
    container: "ambient-flow",
    sidebar: "shadow-lg shadow-primary/5",
    card: "shadow-md hover:shadow-lg",
    transition: "transition-all duration-500 ease-out",
    blur: "backdrop-blur-sm",
    glow: "ring-1 ring-primary/10",
  },
  zen: {
    container: "ambient-zen",
    sidebar: "opacity-95",
    card: "bg-opacity-95",
    transition: "transition-all duration-700 ease-in-out",
    blur: "backdrop-blur-md",
    glow: "",
  },
};
