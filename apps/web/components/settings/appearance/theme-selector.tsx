"use client";

import { useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { usePremiumTheme } from "@/contexts/premium-theme-context";
import { CuteLockIcon, CuteCheckIcon } from "@/components/icons/cute-icons";
import type { PremiumTheme } from "@/lib/themes/premium-themes";

interface ThemeCategory {
  label: string;
  ids: string[];
}

const THEME_CATEGORIES: ThemeCategory[] = [
  {
    label: "Classic",
    ids: ["default", "nord", "dracula", "monokai", "solarized"],
  },
  {
    label: "Cool & Blue",
    ids: [
      "ice-breeze",
      "deep-ocean",
      "steel-blue",
      "slate-storm",
      "coastal-calm",
      "clear-sky",
      "frost",
      "cyber-teal",
    ],
  },
  {
    label: "Teal & Green",
    ids: [
      "teal",
      "midnight-teal",
      "sage-garden",
      "forest-floor",
      "olive-grove",
    ],
  },
  {
    label: "Warm & Earthy",
    ids: [
      "warm-sand",
      "sunset-glow",
      "driftwood",
      "terracotta",
      "mocha",
      "caramel",
      "vintage-brown",
      "soft-clay",
      "seaside-linen",
    ],
  },
  {
    label: "Pink & Rose",
    ids: [
      "peach-blossom",
      "rose-quartz",
      "dusty-rose",
      "candy",
      "sea-coral",
      "cotton-candy",
      "dusty-mauve",
      "peach-cream",
      "blush-steel",
      "berry-dusk",
    ],
  },
  {
    label: "Dark & Bold",
    ids: [
      "twilight",
      "neon-nights",
      "periwinkle",
      "crimson-night",
      "vivid-pop",
      "tropical",
    ],
  },
  {
    label: "Soft & Neutral",
    ids: ["morning-mist", "cloudy-day", "pastel-dream"],
  },
];

function ThemeRow({
  themes,
  currentThemeId,
  isPremium,
  onSelect,
}: {
  themes: PremiumTheme[];
  currentThemeId: string;
  isPremium: boolean;
  onSelect: (id: string) => void;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);

  return (
    <div
      ref={scrollRef}
      className="flex gap-2 overflow-x-auto pb-1 scrollbar-none -mx-1 px-1"
    >
      {themes.map((theme) => {
        const isSelected = currentThemeId === theme.id;
        const isLocked = !isPremium && theme.id !== "default";

        return (
          <motion.button
            key={theme.id}
            onClick={() => !isLocked && onSelect(theme.id)}
            disabled={isLocked}
            className={cn(
              "relative group flex flex-col items-center gap-1.5 p-1.5 rounded-xl transition-all duration-200 shrink-0",
              "hover:bg-black/5 dark:hover:bg-white/5",
              isSelected && "bg-black/5 dark:bg-white/5",
              isLocked && "opacity-50 cursor-not-allowed",
            )}
            whileHover={{ scale: isLocked ? 1 : 1.04 }}
            whileTap={{ scale: isLocked ? 1 : 0.96 }}
          >
            <div
              className={cn(
                "relative w-14 h-10 rounded-lg overflow-hidden",
                "ring-2 ring-offset-1 ring-offset-background transition-all duration-300",
                isSelected
                  ? "ring-primary shadow-md shadow-primary/20"
                  : "ring-transparent group-hover:ring-muted-foreground/20",
              )}
              style={{ background: theme.preview.background }}
            >
              <div className="absolute inset-1 flex flex-col gap-0.5">
                <div
                  className="h-1 rounded-full opacity-50"
                  style={{ backgroundColor: theme.preview.foreground }}
                />
                <div
                  className="flex-1 rounded-sm opacity-30"
                  style={{ backgroundColor: theme.preview.card }}
                />
                <div
                  className="absolute bottom-1 right-1 w-1.5 h-1.5 rounded-full"
                  style={{ backgroundColor: theme.preview.accent }}
                />
              </div>

              <AnimatePresence>
                {isSelected && (
                  <motion.div
                    initial={{ scale: 0, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: 0, opacity: 0 }}
                    transition={{
                      type: "spring",
                      stiffness: 500,
                      damping: 30,
                    }}
                    className="absolute inset-0 flex items-center justify-center bg-primary/80 backdrop-blur-sm"
                  >
                    <CuteCheckIcon className="w-4 h-4 text-primary-foreground" />
                  </motion.div>
                )}
              </AnimatePresence>

              {isLocked && (
                <div className="absolute inset-0 flex items-center justify-center bg-background/50 backdrop-blur-[1px]">
                  <CuteLockIcon className="w-3 h-3 text-muted-foreground" />
                </div>
              )}
            </div>

            <span
              className={cn(
                "text-[10px] font-medium transition-colors duration-200 max-w-16 truncate",
                isSelected
                  ? "text-foreground"
                  : "text-muted-foreground group-hover:text-foreground",
              )}
            >
              {theme.name}
            </span>
          </motion.button>
        );
      })}
    </div>
  );
}

export function ThemeSelector() {
  const { currentTheme, setTheme, themes, isPremium } = usePremiumTheme();

  const themeMap = new Map(themes.map((t) => [t.id, t]));

  const categories = THEME_CATEGORIES.map((cat) => ({
    ...cat,
    themes: cat.ids
      .map((id) => themeMap.get(id))
      .filter((t): t is PremiumTheme => !!t),
  })).filter((cat) => cat.themes.length > 0);

  const activeCategory = categories.find((cat) =>
    cat.ids.includes(currentTheme.id),
  );

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <p className="font-medium text-sm">Color Theme</p>
          <p className="text-xs text-muted-foreground">
            {currentTheme.name}
            {activeCategory ? ` \u00B7 ${activeCategory.label}` : ""}
          </p>
        </div>
        {!isPremium && (
          <span className="text-[10px] uppercase tracking-wider text-amber-600 dark:text-amber-400 font-medium px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-900/30">
            Pro
          </span>
        )}
      </div>

      <div className="space-y-3">
        {categories.map((category) => (
          <div key={category.label} className="space-y-1">
            <p className="text-[11px] font-medium text-muted-foreground/70 uppercase tracking-wider px-1">
              {category.label}
            </p>
            <ThemeRow
              themes={category.themes}
              currentThemeId={currentTheme.id}
              isPremium={isPremium}
              onSelect={setTheme}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
