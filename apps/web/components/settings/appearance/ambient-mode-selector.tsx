'use client';

import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import {
  useAmbientMode,
  ambientModeConfig,
  type AmbientMode,
} from '@/contexts/ambient-mode-context';

/**
 * Apple-style ambient mode selector with bubble/pill UI
 * Three modes: Focus (distraction-free), Flow (balanced), Zen (calm)
 */
export function AmbientModeSelector() {
  const { mode, setMode } = useAmbientMode();

  const modes: AmbientMode[] = ['focus', 'flow', 'zen'];

  return (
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
            <span className="text-[10px]">⌘</span>
            <span className="text-[10px]">⇧</span>
            <span>F</span>
          </kbd>
        )}
      </div>

      {/* Bubble pill selector */}
      <div className="inline-flex p-1 rounded-2xl bg-muted/50 backdrop-blur-sm">
        {modes.map((m) => {
          const isSelected = mode === m;
          const config = ambientModeConfig[m];

          return (
            <motion.button
              key={m}
              onClick={() => setMode(m)}
              className={cn(
                'relative px-4 py-2.5 rounded-xl text-sm font-medium transition-colors',
                'flex flex-col items-center gap-0.5 min-w-[72px]',
                isSelected
                  ? 'text-foreground'
                  : 'text-muted-foreground hover:text-foreground/80'
              )}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
            >
              {/* Animated background pill */}
              {isSelected && (
                <motion.div
                  layoutId="ambientModeIndicator"
                  className="absolute inset-0 bg-background rounded-xl shadow-sm border border-border/50"
                  transition={{
                    type: 'spring',
                    stiffness: 400,
                    damping: 30,
                  }}
                />
              )}

              {/* Icon */}
              <div className="relative z-10">
                <ModeIcon mode={m} isSelected={isSelected} />
              </div>

              {/* Label */}
              <span className="relative z-10 text-[11px]">{config.name}</span>
            </motion.button>
          );
        })}
      </div>

      {/* Mode description */}
      <motion.p
        key={mode}
        initial={{ opacity: 0, y: -4 }}
        animate={{ opacity: 1, y: 0 }}
        className="text-xs text-muted-foreground"
      >
        {ambientModeConfig[mode].description}
        {mode === 'focus' && (
          <span className="text-primary"> • Sidebars hidden</span>
        )}
      </motion.p>
    </div>
  );
}

/**
 * Custom icons for each ambient mode
 */
function ModeIcon({
  mode,
  isSelected,
}: {
  mode: AmbientMode;
  isSelected: boolean;
}) {
  const className = cn(
    'w-5 h-5 transition-colors',
    isSelected ? 'text-primary' : 'text-muted-foreground'
  );

  switch (mode) {
    case 'focus':
      // Crosshair/target icon for focus
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className}>
          <circle
            cx="12"
            cy="12"
            r="3"
            stroke="currentColor"
            strokeWidth="2"
          />
          <path
            d="M12 2v4M12 18v4M2 12h4M18 12h4"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'flow':
      // Wave/flow icon
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className}>
          <path
            d="M2 12c2-3 4-3 6 0s4 3 6 0 4-3 6 0"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <path
            d="M2 17c2-3 4-3 6 0s4 3 6 0 4-3 6 0"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            opacity="0.5"
          />
          <path
            d="M2 7c2-3 4-3 6 0s4 3 6 0 4-3 6 0"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            opacity="0.5"
          />
        </svg>
      );
    case 'zen':
      // Lotus/meditation icon
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className}>
          <path
            d="M12 21c-4-2-6-6-6-9 0-2 1-4 3-5"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <path
            d="M12 21c4-2 6-6 6-9 0-2-1-4-3-5"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <path
            d="M12 21V12"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <circle cx="12" cy="7" r="3" stroke="currentColor" strokeWidth="2" />
        </svg>
      );
  }
}
