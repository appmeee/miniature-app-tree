'use client';

import { motion } from 'framer-motion';
import { TabsContent } from '@/components/ui/tabs';
import { Switch } from '@/components/ui/switch';
import { Separator } from '@/components/ui/separator';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  CuteSunIcon,
  CuteMoonIcon,
  CuteMonitorIcon,
  CuteLockIcon,
} from '@/components/icons/cute-icons';
import { useTheme } from 'next-themes';
import { useAmbientMode, ambientModeConfig, type AmbientMode } from '@/contexts/ambient-mode-context';
import { useUserPreferences } from '@/contexts/user-preferences-context';
import { cn } from '@/lib/utils';

// TODO: Replace with actual subscription check from user context
const useSubscription = () => {
  // Mock - in production this would check the user's subscription tier
  return { isPro: false, isBusiness: false, tier: 'free' as const };
};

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
    { id: 'light', name: 'Light', icon: CuteSunIcon },
    { id: 'dark', name: 'Dark', icon: CuteMoonIcon },
    { id: 'system', name: 'Auto', icon: CuteMonitorIcon },
  ];

  const ambientModes: { id: AmbientMode; premium: boolean }[] = [
    { id: 'flow', premium: false },    // Free - default balanced mode
    { id: 'focus', premium: true },    // Pro - distraction-free
    { id: 'zen', premium: true },      // Pro - calm/muted
  ];

  return (
    <TabsContent value="preferences" className="space-y-6">
      <div>
        <h3 className="text-lg font-medium mb-4">Appearance</h3>
        <div className="space-y-5">

          {/* Base Theme - Free */}
          <div className="space-y-3">
            <div>
              <p className="font-medium text-sm">Theme</p>
              <p className="text-xs text-muted-foreground">
                Light, dark, or match your system
              </p>
            </div>

            <div className="inline-flex p-1 rounded-xl bg-muted/50">
              {baseThemes.map((t) => {
                const isSelected = theme === t.id;
                const Icon = t.icon;

                return (
                  <motion.button
                    key={t.id}
                    onClick={() => setTheme(t.id)}
                    className={cn(
                      'relative px-4 py-2 rounded-lg text-sm font-medium transition-colors',
                      'flex items-center gap-2',
                      isSelected
                        ? 'text-foreground'
                        : 'text-muted-foreground hover:text-foreground'
                    )}
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                  >
                    {isSelected && (
                      <motion.div
                        layoutId="themeIndicator"
                        className="absolute inset-0 bg-background rounded-lg shadow-sm border border-border/50"
                        transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                      />
                    )}
                    <Icon className="relative z-10 w-4 h-4" />
                    <span className="relative z-10">{t.name}</span>
                  </motion.button>
                );
              })}
            </div>
          </div>

          {/* Workspace Mode - Partially Premium */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium text-sm">Workspace Mode</p>
                <p className="text-xs text-muted-foreground">
                  Choose your visual environment
                </p>
              </div>
              {mode === 'focus' && (
                <kbd className="hidden sm:inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[9px] font-mono text-muted-foreground bg-muted rounded border border-border">
                  <span>⌘⇧F</span>
                </kbd>
              )}
            </div>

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
                      'relative px-4 py-2.5 rounded-lg text-sm font-medium transition-colors',
                      'flex flex-col items-center gap-1 min-w-[68px]',
                      isSelected
                        ? 'text-foreground'
                        : 'text-muted-foreground hover:text-foreground',
                      isLocked && 'opacity-50 cursor-not-allowed'
                    )}
                    whileHover={{ scale: isLocked ? 1 : 1.02 }}
                    whileTap={{ scale: isLocked ? 1 : 0.98 }}
                  >
                    {isSelected && (
                      <motion.div
                        layoutId="ambientIndicator"
                        className="absolute inset-0 bg-background rounded-lg shadow-sm border border-border/50"
                        transition={{ type: 'spring', stiffness: 400, damping: 30 }}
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

            <p className="text-xs text-muted-foreground">
              {ambientModeConfig[mode].description}
              {mode === 'focus' && <span className="text-primary"> • Sidebars hidden</span>}
            </p>
          </div>

          {/* Premium Themes Teaser */}
          {!isPro && (
            <div className="p-4 rounded-xl bg-gradient-to-br from-amber-50 to-orange-50 dark:from-amber-950/20 dark:to-orange-950/20 border border-amber-200/50 dark:border-amber-500/20">
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-lg bg-amber-100 dark:bg-amber-900/50 flex items-center justify-center flex-shrink-0">
                  <span className="text-lg">✨</span>
                </div>
                <div>
                  <p className="text-sm font-medium text-amber-900 dark:text-amber-100">
                    Unlock Premium Themes
                  </p>
                  <p className="text-xs text-amber-700 dark:text-amber-300 mt-0.5">
                    Nord, Dracula, Monokai, Solarized + custom accent colors
                  </p>
                  <button className="mt-2 text-xs font-medium text-amber-700 dark:text-amber-300 hover:text-amber-900 dark:hover:text-amber-100 underline underline-offset-2">
                    Upgrade to Pro →
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* High Contrast - Free (accessibility) */}
          <div className="flex items-center justify-between">
            <div>
              <p className="font-medium text-sm">High Contrast</p>
              <p className="text-xs text-muted-foreground">
                Improve visibility for accessibility
              </p>
            </div>
            <Switch
              checked={highContrast}
              onCheckedChange={setHighContrast}
            />
          </div>

          {/* Sound Effects - Free */}
          <div className="flex items-center justify-between">
            <div>
              <p className="font-medium text-sm">Sound Effects</p>
              <p className="text-xs text-muted-foreground">
                Play sounds for actions
              </p>
            </div>
            <Switch
              checked={soundEnabled}
              onCheckedChange={setSoundEnabled}
            />
          </div>
        </div>
      </div>

      <Separator />

      <div>
        <h3 className="text-lg font-medium mb-4">Sync Settings</h3>
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-medium text-sm">Auto Sync</p>
              <p className="text-xs text-muted-foreground">
                Automatically sync messages
              </p>
            </div>
            <Switch
              checked={autoSync}
              onCheckedChange={setAutoSync}
            />
          </div>

          <div className="flex items-center justify-between">
            <div>
              <p className="font-medium text-sm">Sync Interval</p>
              <p className="text-xs text-muted-foreground">
                How often to check for new messages
              </p>
            </div>
            <Select
              value={String(syncInterval)}
              onValueChange={(value) => setSyncInterval(parseInt(value, 10))}
              disabled={!autoSync}
            >
              <SelectTrigger className="w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="1">Every minute</SelectItem>
                <SelectItem value="5">Every 5 minutes</SelectItem>
                <SelectItem value="15">Every 15 minutes</SelectItem>
                <SelectItem value="30">Every 30 minutes</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>
    </TabsContent>
  );
}
