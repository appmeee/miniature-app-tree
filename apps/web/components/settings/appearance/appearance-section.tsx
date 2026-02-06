"use client";

import { motion } from "framer-motion";
import { useTheme } from "next-themes";
import { cn } from "@/lib/utils";
import { ThemeSelector } from "./theme-selector";
import { AccentColorPicker } from "./accent-color-picker";
import { AmbientModeSelector } from "./ambient-mode-selector";
import {
  CuteSunIcon,
  CuteMoonIcon,
  CuteMonitorIcon,
} from "@/components/icons/cute-icons";

/**
 * Complete appearance settings section with Apple-inspired design
 * Combines base theme, premium themes, accent colors, and ambient modes
 */
export function AppearanceSection() {
  const { theme, setTheme } = useTheme();

  const baseThemes = [
    { id: "light", name: "Light", icon: CuteSunIcon },
    { id: "dark", name: "Dark", icon: CuteMoonIcon },
    { id: "system", name: "Auto", icon: CuteMonitorIcon },
  ];

  return (
    <div className="space-y-6">
      {/* Section header */}
      <div>
        <h3 className="text-base font-semibold">Appearance</h3>
        <p className="text-sm text-muted-foreground mt-0.5">
          Customize how AppMeee looks and feels
        </p>
      </div>

      {/* Glass card container */}
      <div className="space-y-4">
        {/* Base theme selector - Light/Dark/System */}
        <GlassCard>
          <div className="space-y-3">
            <div>
              <p className="font-medium text-sm">Base Theme</p>
              <p className="text-xs text-muted-foreground">
                Light, dark, or match your system
              </p>
            </div>

            {/* Bubble pill selector */}
            <div className="inline-flex p-1 rounded-xl bg-muted/50">
              {baseThemes.map((t) => {
                const isSelected = theme === t.id;
                const Icon = t.icon;

                return (
                  <motion.button
                    key={t.id}
                    onClick={() => setTheme(t.id)}
                    className={cn(
                      "relative px-4 py-2 rounded-lg text-sm font-medium transition-colors",
                      "flex items-center gap-2",
                      isSelected
                        ? "text-foreground"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                  >
                    {/* Animated background pill */}
                    {isSelected && (
                      <motion.div
                        layoutId="baseThemeIndicator"
                        className="absolute inset-0 bg-background rounded-lg shadow-sm"
                        transition={{
                          type: "spring",
                          stiffness: 400,
                          damping: 30,
                        }}
                      />
                    )}
                    <Icon className="relative z-10 w-4 h-4" />
                    <span className="relative z-10">{t.name}</span>
                  </motion.button>
                );
              })}
            </div>
          </div>
        </GlassCard>

        {/* Ambient mode selector */}
        <GlassCard>
          <AmbientModeSelector />
        </GlassCard>

        {/* Premium theme selector */}
        <GlassCard>
          <ThemeSelector />
        </GlassCard>

        {/* Accent color picker */}
        <GlassCard>
          <AccentColorPicker />
        </GlassCard>
      </div>
    </div>
  );
}

/**
 * Apple-style glass morphism card
 */
function GlassCard({ children }: { children: React.ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className={cn(
        "p-4 rounded-2xl",
        "bg-card/50 backdrop-blur-xl",
        "border border-border/50",
        "shadow-sm",
        "relative overflow-hidden",
      )}
    >
      {/* Subtle gradient overlay for depth */}
      <div className="absolute inset-0 rounded-2xl bg-gradient-to-b from-white/5 to-transparent pointer-events-none" />
      <div className="relative z-10">{children}</div>
    </motion.div>
  );
}
