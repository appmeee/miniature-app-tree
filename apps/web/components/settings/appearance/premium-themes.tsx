"use client";

import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { CuteCheckIcon } from "@/components/icons";

interface ThemePreset {
  id: string;
  name: string;
  description: string;
  bg: string;
  surface: string;
  accent: string;
  muted: string;
}

const STORAGE_KEY = "appmeee-premium-theme";

const themePresets: ThemePreset[] = [
  {
    id: "midnight",
    name: "Midnight",
    description: "Deep navy tones for night owls",
    bg: "hsl(230, 25%, 12%)",
    surface: "hsl(230, 22%, 17%)",
    accent: "hsl(230, 60%, 65%)",
    muted: "hsl(230, 15%, 28%)",
  },
  {
    id: "sunset",
    name: "Sunset",
    description: "Warm amber and orange warmth",
    bg: "hsl(25, 40%, 14%)",
    surface: "hsl(25, 32%, 19%)",
    accent: "hsl(30, 80%, 55%)",
    muted: "hsl(25, 20%, 28%)",
  },
  {
    id: "forest",
    name: "Forest",
    description: "Earthy greens, grounded calm",
    bg: "hsl(150, 20%, 12%)",
    surface: "hsl(150, 16%, 17%)",
    accent: "hsl(155, 50%, 50%)",
    muted: "hsl(150, 12%, 26%)",
  },
  {
    id: "ocean",
    name: "Ocean",
    description: "Cool teal, calm and focused",
    bg: "hsl(190, 30%, 12%)",
    surface: "hsl(190, 24%, 17%)",
    accent: "hsl(185, 60%, 50%)",
    muted: "hsl(190, 16%, 26%)",
  },
  {
    id: "rose",
    name: "Rose",
    description: "Soft pink and mauve tones",
    bg: "hsl(340, 20%, 14%)",
    surface: "hsl(340, 16%, 19%)",
    accent: "hsl(335, 55%, 60%)",
    muted: "hsl(340, 12%, 28%)",
  },
  {
    id: "monochrome",
    name: "Monochrome",
    description: "Pure grayscale, zero distraction",
    bg: "hsl(0, 0%, 10%)",
    surface: "hsl(0, 0%, 15%)",
    accent: "hsl(0, 0%, 65%)",
    muted: "hsl(0, 0%, 24%)",
  },
];

function applyThemeVariables(theme: ThemePreset) {
  const root = document.documentElement;
  root.style.setProperty("--theme-bg", theme.bg);
  root.style.setProperty("--theme-surface", theme.surface);
  root.style.setProperty("--theme-accent", theme.accent);
}

function removeThemeVariables() {
  const root = document.documentElement;
  root.style.removeProperty("--theme-bg");
  root.style.removeProperty("--theme-surface");
  root.style.removeProperty("--theme-accent");
}

export function PremiumThemes() {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      const theme = themePresets.find((t) => t.id === stored);
      if (theme) {
        setSelectedId(stored);
        applyThemeVariables(theme);
      }
    }
  }, []);

  const handleSelect = useCallback(
    (theme: ThemePreset) => {
      if (selectedId === theme.id) {
        setSelectedId(null);
        localStorage.removeItem(STORAGE_KEY);
        removeThemeVariables();
        return;
      }

      setSelectedId(theme.id);
      localStorage.setItem(STORAGE_KEY, theme.id);
      applyThemeVariables(theme);
    },
    [selectedId],
  );

  if (!mounted) {
    return null;
  }

  return (
    <div className="space-y-3">
      <div>
        <p className="font-medium text-sm">Premium Themes</p>
        <p className="text-xs text-muted-foreground">
          Cosmetic overlays that set the mood
        </p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        {themePresets.map((theme) => {
          const isSelected = selectedId === theme.id;

          return (
            <motion.button
              key={theme.id}
              onClick={() => handleSelect(theme)}
              className={cn(
                "relative text-left rounded-xl p-3 transition-shadow duration-200",
                "border",
                isSelected
                  ? "border-brand-500/60 shadow-md shadow-brand-500/10"
                  : "border-border/50 hover:border-border",
              )}
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.98 }}
              transition={{ type: "spring", stiffness: 400, damping: 25 }}
            >
              {/* Color swatch row */}
              <div className="flex items-center gap-1.5 mb-2.5">
                <div
                  className="w-5 h-5 rounded-md"
                  style={{ backgroundColor: theme.bg }}
                />
                <div
                  className="w-5 h-5 rounded-md"
                  style={{ backgroundColor: theme.surface }}
                />
                <div
                  className="w-5 h-5 rounded-md"
                  style={{ backgroundColor: theme.accent }}
                />
                <div
                  className="w-5 h-5 rounded-md"
                  style={{ backgroundColor: theme.muted }}
                />
              </div>

              {/* Name and description */}
              <p className="text-sm font-medium leading-tight">{theme.name}</p>
              <p className="text-[11px] text-muted-foreground leading-snug mt-0.5">
                {theme.description}
              </p>

              {/* Selected check mark */}
              <AnimatePresence>
                {isSelected && (
                  <motion.div
                    initial={{ scale: 0, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: 0, opacity: 0 }}
                    transition={{
                      type: "spring",
                      stiffness: 500,
                      damping: 28,
                    }}
                    className="absolute top-2 right-2 w-5 h-5 rounded-full bg-brand-500 flex items-center justify-center"
                  >
                    <CuteCheckIcon className="w-3 h-3 text-white" />
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}
