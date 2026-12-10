"use client";

import { useState, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { SettingsRow } from "../settings-row";
import { usePremiumTheme } from "@/contexts/premium-theme-context";
import { accentColorPresets } from "@/lib/themes/premium-themes";
import { CuteCheckIcon, CuteLockIcon } from "@/components/icons/cute-icons";

/**
 * Apple-style accent color picker with preset palette
 * Features circular color swatches with spring animations
 */
export function AccentColorPicker() {
  const { accentColor, setAccentColor, isPremium } = usePremiumTheme();
  const [customColor, setCustomColor] = useState("#4A8968");
  const colorInputRef = useRef<HTMLInputElement>(null);

  const handlePresetClick = (colorValue: string) => {
    if (!isPremium) return;
    setAccentColor(colorValue);
  };

  const handleCustomColorChange = (hex: string) => {
    setCustomColor(hex);
    const hsl = hexToHSL(hex);
    if (hsl) {
      setAccentColor(hsl);
    }
  };

  const handleReset = () => {
    setAccentColor(null);
  };

  const isSelected = (colorValue: string) => accentColor === colorValue;

  return (
    <SettingsRow
      stacked
      label={
        <span className="flex items-center gap-2">
          Accent Color
          {!isPremium && (
            <span className="text-[10px] uppercase tracking-wider text-amber-600 dark:text-amber-400 font-medium px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-900/30">
              Pro
            </span>
          )}
        </span>
      }
      description="Personalize buttons and highlights"
    >
      <div className="flex w-full flex-col gap-3">
        <div className="flex items-center gap-1.5 flex-wrap">
          {accentColorPresets.map((preset, index) => {
            const selected = isSelected(preset.value);

            return (
              <motion.button
                key={preset.name}
                onClick={() => handlePresetClick(preset.value)}
                disabled={!isPremium}
                className={cn(
                  "relative group",
                  !isPremium && "opacity-60 cursor-not-allowed",
                )}
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{
                  delay: index * 0.03,
                  type: "spring",
                  stiffness: 400,
                }}
                whileHover={{ scale: isPremium ? 1.1 : 1 }}
                whileTap={{ scale: isPremium ? 0.95 : 1 }}
                title={preset.name}
              >
                {/* Color swatch */}
                <div
                  className={cn(
                    "w-7 h-7 rounded-full transition-all duration-200",
                    "ring-2 ring-offset-2 ring-offset-background",
                    selected
                      ? "ring-foreground/50 scale-110"
                      : "ring-transparent hover:ring-muted-foreground/30",
                  )}
                  style={{ backgroundColor: preset.hex }}
                >
                  {/* Selected checkmark */}
                  <AnimatePresence>
                    {selected && (
                      <motion.div
                        initial={{ scale: 0, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        exit={{ scale: 0, opacity: 0 }}
                        transition={{
                          type: "spring",
                          stiffness: 500,
                          damping: 30,
                        }}
                        className="absolute inset-0 flex items-center justify-center"
                      >
                        <CuteCheckIcon
                          className={cn(
                            "w-3.5 h-3.5",
                            isLightColor(preset.hex)
                              ? "text-gray-800"
                              : "text-white",
                          )}
                        />
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* Lock for non-premium */}
                  {!isPremium && (
                    <div className="absolute inset-0 flex items-center justify-center bg-background/40 rounded-full">
                      <CuteLockIcon className="w-2.5 h-2.5 text-muted-foreground" />
                    </div>
                  )}
                </div>
              </motion.button>
            );
          })}

          {/* Custom color picker button */}
          {isPremium && (
            <motion.button
              onClick={() => colorInputRef.current?.click()}
              className="relative w-7 h-7 rounded-full border-2 border-dashed border-muted-foreground/30 hover:border-muted-foreground/50 transition-colors flex items-center justify-center group"
              whileHover={{ scale: 1.1 }}
              whileTap={{ scale: 0.95 }}
              title="Custom color"
            >
              <div
                className="w-4 h-4 rounded-full"
                style={{
                  background:
                    "conic-gradient(red, yellow, lime, aqua, blue, magenta, red)",
                }}
              />
              <input
                ref={colorInputRef}
                type="color"
                value={customColor}
                onChange={(e) => handleCustomColorChange(e.target.value)}
                className="absolute inset-0 opacity-0 cursor-pointer"
              />
            </motion.button>
          )}
        </div>

        {/* Active color indicator */}
        <AnimatePresence>
          {accentColor && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden"
            >
              <div className="flex items-center gap-2 pt-1">
                <div
                  className="w-3 h-3 rounded-full ring-1 ring-border"
                  style={{ backgroundColor: `hsl(${accentColor})` }}
                />
                <span className="text-[10px] text-muted-foreground font-mono">
                  {accentColor}
                </span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        {accentColor && (
          <Button
            variant="ghost"
            size="sm"
            className="self-start"
            onClick={handleReset}
          >
            Reset
          </Button>
        )}
      </div>
    </SettingsRow>
  );
}
function isLightColor(hex: string): boolean {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.5;
}
function hexToHSL(hex: string): string | null {
  try {
    const r = parseInt(hex.slice(1, 3), 16) / 255;
    const g = parseInt(hex.slice(3, 5), 16) / 255;
    const b = parseInt(hex.slice(5, 7), 16) / 255;

    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    let h = 0;
    let s = 0;
    const l = (max + min) / 2;

    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);

      switch (max) {
        case r:
          h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
          break;
        case g:
          h = ((b - r) / d + 2) / 6;
          break;
        case b:
          h = ((r - g) / d + 4) / 6;
          break;
      }
    }

    return `${Math.round(h * 360)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%`;
  } catch {
    return null;
  }
}
