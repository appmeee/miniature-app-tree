"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { usePremiumTheme } from "@/contexts/premium-theme-context";
import { CuteLockIcon, CuteCheckIcon } from "@/components/icons/cute-icons";

/**
 * Apple-style theme selector with bubble/pill selection UI
 * Features live preview thumbnails and smooth spring animations
 */
export function ThemeSelector() {
  const { currentTheme, setTheme, themes, isPremium } = usePremiumTheme();
  const [hoveredTheme, setHoveredTheme] = useState<string | null>(null);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <p className="font-medium text-sm">Color Theme</p>
          <p className="text-xs text-muted-foreground">
            Choose your visual style
          </p>
        </div>
        {!isPremium && (
          <span className="text-[10px] uppercase tracking-wider text-amber-600 dark:text-amber-400 font-medium px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-900/30">
            Pro
          </span>
        )}
      </div>

      <div className="grid grid-cols-5 gap-2">
        {themes.map((theme) => {
          const isSelected = currentTheme.id === theme.id;
          const isHovered = hoveredTheme === theme.id;
          const isLocked = !isPremium && theme.id !== "default";

          return (
            <motion.button
              key={theme.id}
              onClick={() => !isLocked && setTheme(theme.id)}
              onMouseEnter={() => setHoveredTheme(theme.id)}
              onMouseLeave={() => setHoveredTheme(null)}
              disabled={isLocked}
              className={cn(
                "relative group flex flex-col items-center gap-1.5 p-2 rounded-xl transition-all duration-200",
                "hover:bg-black/5 dark:hover:bg-white/5",
                isSelected && "bg-black/5 dark:bg-white/5",
                isLocked && "opacity-60 cursor-not-allowed",
              )}
              whileHover={{ scale: isLocked ? 1 : 1.02 }}
              whileTap={{ scale: isLocked ? 1 : 0.98 }}
            >
              {/* Theme Preview Bubble */}
              <div
                className={cn(
                  "relative w-12 h-12 rounded-2xl overflow-hidden",
                  "ring-2 ring-offset-2 ring-offset-background transition-all duration-300",
                  isSelected
                    ? "ring-primary shadow-lg shadow-primary/20"
                    : "ring-transparent hover:ring-muted-foreground/20",
                )}
                style={{
                  background: theme.preview.background,
                }}
              >
                {/* Mini preview layout */}
                <div className="absolute inset-1 flex flex-col gap-0.5">
                  {/* Header bar */}
                  <div
                    className="h-1.5 rounded-full opacity-60"
                    style={{ backgroundColor: theme.preview.foreground }}
                  />
                  {/* Content area */}
                  <div
                    className="flex-1 rounded-md opacity-40"
                    style={{ backgroundColor: theme.preview.card }}
                  />
                  {/* Accent dot */}
                  <div
                    className="absolute bottom-1.5 right-1.5 w-2 h-2 rounded-full"
                    style={{ backgroundColor: theme.preview.accent }}
                  />
                </div>

                {/* Selected checkmark */}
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
                      className="absolute inset-0 flex items-center justify-center bg-primary/90 backdrop-blur-sm"
                    >
                      <CuteCheckIcon className="w-5 h-5 text-primary-foreground" />
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Lock overlay for non-premium */}
                {isLocked && (
                  <div className="absolute inset-0 flex items-center justify-center bg-background/60 backdrop-blur-[1px]">
                    <CuteLockIcon className="w-3.5 h-3.5 text-muted-foreground" />
                  </div>
                )}
              </div>

              {/* Theme name */}
              <span
                className={cn(
                  "text-[10px] font-medium transition-colors duration-200",
                  isSelected
                    ? "text-foreground"
                    : "text-muted-foreground group-hover:text-foreground",
                )}
              >
                {theme.name}
              </span>

              {/* Hover tooltip */}
              <AnimatePresence>
                {isHovered && !isLocked && (
                  <motion.div
                    initial={{ opacity: 0, y: 4, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 4, scale: 0.95 }}
                    transition={{ duration: 0.15 }}
                    className="absolute -bottom-8 left-1/2 -translate-x-1/2 px-2 py-1 rounded-md bg-popover border border-border shadow-lg z-10 whitespace-nowrap"
                  >
                    <span className="text-[10px] text-muted-foreground">
                      {theme.description}
                    </span>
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
