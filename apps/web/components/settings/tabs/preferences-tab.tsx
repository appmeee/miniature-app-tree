"use client";

import { motion } from "framer-motion";
import { TabsContent } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  CuteSunIcon,
  CuteMoonIcon,
  CuteMonitorIcon,
  CuteLockIcon,
} from "@/components/icons/cute-icons";
import { useTheme } from "next-themes";
import {
  useAmbientMode,
  ambientModeConfig,
  type AmbientMode,
} from "@/contexts/ambient-mode-context";
import { useUserPreferences } from "@/contexts/user-preferences-context";
import { useSubscription } from "@/hooks/use-subscription";
import { ThemeSelector, AccentColorPicker } from "../appearance";
import { cn } from "@/lib/utils";
import { SettingsRow } from "../settings-row";
import { SettingsSection } from "../settings-section";

export function PreferencesTab() {
  const { theme, setTheme } = useTheme();
  const { mode, setMode } = useAmbientMode();
  const {
    highContrast,
    setHighContrast,
    soundEnabled,
    setSoundEnabled,
    autoSync,
    setAutoSync,
    syncInterval,
    setSyncInterval,
  } = useUserPreferences();
  const { isPro } = useSubscription();

  const baseThemes = [
    { id: "light", name: "Light", icon: CuteSunIcon },
    { id: "dark", name: "Dark", icon: CuteMoonIcon },
    { id: "system", name: "Auto", icon: CuteMonitorIcon },
  ];

  const ambientModes: { id: AmbientMode; premium: boolean }[] = [
    { id: "flow", premium: false },
    { id: "focus", premium: true },
    { id: "zen", premium: true },
  ];

  return (
    <TabsContent value="preferences" className="space-y-8">
      <SettingsSection title="Appearance">
        <SettingsRow
          stacked
          label="Theme"
          description="Light, dark, or match your system"
        >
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
                  {isSelected && (
                    <motion.div
                      layoutId="themeIndicator"
                      className="absolute inset-0 bg-background rounded-lg shadow-sm border border-border/50"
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
        </SettingsRow>

        <SettingsRow
          stacked
          label={
            <span className="flex items-center justify-between gap-2">
              Workspace Mode
              {mode === "focus" && (
                <kbd className="hidden sm:inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[9px] font-mono text-muted-foreground bg-muted rounded border border-border">
                  <span>⌘⇧F</span>
                </kbd>
              )}
            </span>
          }
          description="Choose your visual environment"
        >
          <div className="flex w-full flex-col items-start gap-2">
            <div className="inline-flex p-1 rounded-xl bg-muted/50">
              {ambientModes.map(({ id, premium }) => {
                const isSelected = mode === id;
                const isLocked = premium && !isPro;
                const config = ambientModeConfig[id];

                return (
                  <motion.button
                    key={id}
                    onClick={() => !isLocked && setMode(id)}
                    disabled={isLocked}
                    className={cn(
                      "relative px-4 py-2.5 rounded-lg text-sm font-medium transition-colors",
                      "flex flex-col items-center gap-1 min-w-[68px]",
                      isSelected
                        ? "text-foreground"
                        : "text-muted-foreground hover:text-foreground",
                      isLocked && "opacity-50 cursor-not-allowed",
                    )}
                    whileHover={{ scale: isLocked ? 1 : 1.02 }}
                    whileTap={{ scale: isLocked ? 1 : 0.98 }}
                  >
                    {isSelected && (
                      <motion.div
                        layoutId="ambientIndicator"
                        className="absolute inset-0 bg-background rounded-lg shadow-sm border border-border/50"
                        transition={{
                          type: "spring",
                          stiffness: 400,
                          damping: 30,
                        }}
                      />
                    )}
                    <span className="relative z-10 flex items-center gap-1">
                      {config.name}
                      {isLocked && (
                        <CuteLockIcon className="w-3 h-3 text-amber-500" />
                      )}
                    </span>
                    {premium && !isPro && (
                      <span className="relative z-10 text-[9px] text-amber-600 dark:text-amber-400">
                        Pro
                      </span>
                    )}
                  </motion.button>
                );
              })}
            </div>
            <p className="text-sm text-muted-foreground">
              {ambientModeConfig[mode].description}
              {mode === "focus" && (
                <span className="text-primary"> • Sidebars hidden</span>
              )}
            </p>
          </div>
        </SettingsRow>

        <ThemeSelector />

        <AccentColorPicker />

        {!isPro && (
          <div className="py-3">
            <div className="p-3 rounded-lg bg-gradient-to-r from-amber-50 to-orange-50 dark:from-amber-950/20 dark:to-orange-950/20 border border-amber-200/50 dark:border-amber-500/20">
              <div className="flex items-center gap-2">
                <span className="text-base">✨</span>
                <p className="text-sm text-amber-700 dark:text-amber-300">
                  <Button
                    variant="link"
                    className="h-auto p-0 text-sm font-medium text-inherit"
                  >
                    Upgrade to Pro
                  </Button>{" "}
                  to unlock all themes and accent colors
                </p>
              </div>
            </div>
          </div>
        )}

        <SettingsRow
          label="High Contrast"
          description="Improve visibility for accessibility"
        >
          <Switch checked={highContrast} onCheckedChange={setHighContrast} />
        </SettingsRow>

        <SettingsRow
          label="Sound Effects"
          description="Play sounds for actions"
        >
          <Switch checked={soundEnabled} onCheckedChange={setSoundEnabled} />
        </SettingsRow>
      </SettingsSection>

      <SettingsSection title="Sync Settings">
        <SettingsRow
          label="Auto Sync"
          description="Automatically sync messages"
        >
          <Switch checked={autoSync} onCheckedChange={setAutoSync} />
        </SettingsRow>

        <SettingsRow
          label="Sync Interval"
          description="How often to check for new messages"
        >
          <Select
            value={String(syncInterval)}
            onValueChange={(value) => setSyncInterval(parseInt(value, 10))}
            disabled={!autoSync}
          >
            <SelectTrigger className="w-full sm:w-48">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="1">Every minute</SelectItem>
              <SelectItem value="5">Every 5 minutes</SelectItem>
              <SelectItem value="15">Every 15 minutes</SelectItem>
              <SelectItem value="30">Every 30 minutes</SelectItem>
            </SelectContent>
          </Select>
        </SettingsRow>
      </SettingsSection>
    </TabsContent>
  );
}
