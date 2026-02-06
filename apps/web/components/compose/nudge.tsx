"use client";

import * as React from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/lib/i18n/context";
import type { NudgeMode, NudgeAction, NudgeVariant } from "@/lib/autocomplete";

// =============================================================================
// TYPES
// =============================================================================

/**
 * Events emitted by the nudge component for telemetry tracking.
 */
export type NudgeTelemetryEvent =
  | { type: "shown"; variant: NudgeVariant; nudgeId: string }
  | {
      type: "action_taken";
      variant: NudgeVariant;
      nudgeId: string;
      action: NudgeAction["action"];
    }
  | {
      type: "dismissed";
      variant: NudgeVariant;
      nudgeId: string;
      reason: "timeout" | "escape" | "click_outside" | "action";
    }
  | { type: "auto_dismissed"; variant: NudgeVariant; nudgeId: string };

/**
 * Configuration options for nudge behavior.
 */
export interface NudgeConfig {
  /** Auto-dismiss timeout in milliseconds (default: 10000) */
  autoDismissMs: number;
  /** Whether to show countdown indicator (default: true) */
  showCountdown: boolean;
  /** Whether the component is enabled (default: true) */
  enabled: boolean;
  /** Animation duration in milliseconds (default: 200) */
  animationDurationMs: number;
}

/**
 * Position of the nudge relative to the input.
 */
export type NudgePosition = "above" | "below";

/**
 * Props for the Nudge component.
 */
export interface NudgeProps {
  /**
   * The nudge mode configuration from the mode selector.
   * Pass null/undefined to hide the nudge.
   */
  nudge: NudgeMode | null | undefined;

  /**
   * Position of the nudge relative to the input.
   * @default 'above'
   */
  position?: NudgePosition;

  /**
   * Callback when an action button is clicked.
   * The parent should handle the action appropriately.
   */
  onAction: (action: NudgeAction) => void;

  /**
   * Callback when the nudge is dismissed.
   * The parent may want to track dismissals or update state.
   */
  onDismiss: (
    reason: "timeout" | "escape" | "click_outside" | "action",
  ) => void;

  /**
   * Callback for telemetry events.
   * Use this to track nudge usage patterns.
   */
  onTelemetry?: (event: NudgeTelemetryEvent) => void;

  /**
   * Configuration options for nudge behavior.
   */
  config?: Partial<NudgeConfig>;

  /**
   * Additional CSS class name for the container.
   */
  className?: string;
}

// =============================================================================
// CONSTANTS
// =============================================================================

const DEFAULT_CONFIG: NudgeConfig = {
  autoDismissMs: 10000,
  showCountdown: true,
  enabled: true,
  animationDurationMs: 200,
};

/**
 * Variant-specific styling configurations.
 */
const VARIANT_STYLES: Record<
  NudgeVariant,
  {
    containerClass: string;
    iconClass: string;
    icon: React.ReactNode;
  }
> = {
  missing_element: {
    containerClass: "border-amber-500/30 bg-amber-500/5",
    iconClass: "text-amber-500",
    icon: (
      <svg
        className="w-4 h-4"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
        <line x1="12" y1="9" x2="12" y2="13" />
        <line x1="12" y1="17" x2="12.01" y2="17" />
      </svg>
    ),
  },
  confirm_assumption: {
    containerClass: "border-blue-500/30 bg-blue-500/5",
    iconClass: "text-blue-500",
    icon: (
      <svg
        className="w-4 h-4"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <circle cx="12" cy="12" r="10" />
        <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
        <line x1="12" y1="17" x2="12.01" y2="17" />
      </svg>
    ),
  },
  tone_drift: {
    containerClass: "border-purple-500/30 bg-purple-500/5",
    iconClass: "text-purple-500",
    icon: (
      <svg
        className="w-4 h-4"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3zM7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3" />
      </svg>
    ),
  },
  slot_needed: {
    containerClass: "border-brand-500/30 bg-brand-500/5",
    iconClass: "text-brand-500",
    icon: (
      <svg
        className="w-4 h-4"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
        <path d="M7 11V7a5 5 0 0 1 10 0v4" />
      </svg>
    ),
  },
};

/**
 * Default action labels by action type.
 */
const DEFAULT_ACTION_LABELS: Record<NudgeAction["action"], string> = {
  dismiss: "Dismiss",
  apply_suggestion: "Apply",
  show_options: "Show Options",
  provide_input: "Provide",
};

// =============================================================================
// HELPERS
// =============================================================================

/**
 * Generates a unique ID for a nudge instance.
 *
 * @returns A unique nudge ID
 */
function generateNudgeId(): string {
  return `nudge-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

/**
 * Formats the countdown time for display.
 *
 * @param remainingMs - Remaining time in milliseconds
 * @returns Formatted time string (e.g., "8s")
 */
function formatCountdown(remainingMs: number): string {
  const seconds = Math.ceil(remainingMs / 1000);
  return `${seconds}s`;
}

// =============================================================================
// COMPONENT
// =============================================================================

/**
 * Nudge Component
 *
 * Displays non-blocking notification nudges that appear above or below the compose
 * input. Nudges provide contextual feedback and actionable buttons for various
 * scenarios like missing required elements, assumption confirmations, tone drift
 * warnings, and slot input requests.
 *
 * Key Features:
 * - Non-blocking: Does not prevent user interaction with the input
 * - Single instance: Only one nudge visible at a time (enforced by parent)
 * - Auto-dismiss: Automatically dismisses after configurable timeout (default 10s)
 * - Actionable: Includes context-specific action buttons
 * - Accessible: Proper ARIA attributes and keyboard navigation
 * - Animated: Smooth entry/exit transitions
 *
 * @example
 * ```tsx
 * <div className="relative">
 *   <Nudge
 *     nudge={currentNudge}
 *     position="above"
 *     onAction={(action) => handleNudgeAction(action)}
 *     onDismiss={(reason) => setCurrentNudge(null)}
 *     onTelemetry={(event) => trackEvent(event)}
 *   />
 *   <textarea />
 * </div>
 * ```
 */
export function Nudge({
  nudge,
  position = "above",
  onAction,
  onDismiss,
  onTelemetry,
  config: configOverrides,
  className,
}: NudgeProps) {
  const { t } = useTranslation();
  const config = { ...DEFAULT_CONFIG, ...configOverrides };

  // State
  const [isVisible, setIsVisible] = useState(false);
  const [remainingMs, setRemainingMs] = useState(config.autoDismissMs);
  const [nudgeId] = useState(() => generateNudgeId());

  // Refs
  const containerRef = useRef<HTMLDivElement>(null);
  const countdownIntervalRef = useRef<ReturnType<typeof setInterval> | null>(
    null,
  );
  const autoDismissTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const hasShownTelemetryRef = useRef(false);
  const previousNudgeRef = useRef<NudgeMode | null>(null);

  /**
   * Emit telemetry event
   */
  const emitTelemetry = useCallback(
    (event: NudgeTelemetryEvent) => {
      onTelemetry?.(event);
    },
    [onTelemetry],
  );

  /**
   * Clear all timers
   */
  const clearTimers = useCallback(() => {
    if (countdownIntervalRef.current) {
      clearInterval(countdownIntervalRef.current);
      countdownIntervalRef.current = null;
    }
    if (autoDismissTimeoutRef.current) {
      clearTimeout(autoDismissTimeoutRef.current);
      autoDismissTimeoutRef.current = null;
    }
  }, []);

  /**
   * Handle dismissing the nudge
   */
  const handleDismiss = useCallback(
    (reason: "timeout" | "escape" | "click_outside" | "action") => {
      if (!nudge) return;

      clearTimers();

      if (reason === "timeout") {
        emitTelemetry({
          type: "auto_dismissed",
          variant: nudge.variant,
          nudgeId,
        });
      } else {
        emitTelemetry({
          type: "dismissed",
          variant: nudge.variant,
          nudgeId,
          reason,
        });
      }

      setIsVisible(false);
      onDismiss(reason);
    },
    [nudge, nudgeId, clearTimers, emitTelemetry, onDismiss],
  );

  /**
   * Handle action button click
   */
  const handleAction = useCallback(
    (action: NudgeAction) => {
      if (!nudge) return;

      emitTelemetry({
        type: "action_taken",
        variant: nudge.variant,
        nudgeId,
        action: action.action,
      });

      onAction(action);

      // Dismiss after action (unless it's a "show_options" action which might open a dropdown)
      if (action.action !== "show_options") {
        handleDismiss("action");
      }
    },
    [nudge, nudgeId, emitTelemetry, onAction, handleDismiss],
  );

  /**
   * Handle click outside
   */
  const handleClickOutside = useCallback(
    (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        handleDismiss("click_outside");
      }
    },
    [handleDismiss],
  );

  /**
   * Handle escape key
   */
  const handleKeyDown = useCallback(
    (event: KeyboardEvent) => {
      if (event.key === "Escape" && isVisible) {
        event.preventDefault();
        event.stopPropagation();
        handleDismiss("escape");
      }
    },
    [isVisible, handleDismiss],
  );

  // Set up event listeners for dismiss on click outside and escape
  useEffect(() => {
    if (!isVisible) return;

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown, true);

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown, true);
    };
  }, [isVisible, handleClickOutside, handleKeyDown]);

  // Handle nudge visibility and auto-dismiss
  useEffect(() => {
    // Clear existing timers on any change
    clearTimers();

    // Check if nudge changed
    const nudgeChanged =
      nudge?.variant !== previousNudgeRef.current?.variant ||
      nudge?.message !== previousNudgeRef.current?.message;
    previousNudgeRef.current = nudge ?? null;

    // Reset telemetry flag if nudge changed
    if (nudgeChanged) {
      hasShownTelemetryRef.current = false;
    }

    // Check if we should show the nudge
    const shouldShow = config.enabled && nudge !== null && nudge !== undefined;

    if (!shouldShow) {
      setIsVisible(false);
      setRemainingMs(config.autoDismissMs);
      return;
    }

    // Show the nudge
    setIsVisible(true);
    setRemainingMs(config.autoDismissMs);

    // Emit shown telemetry
    if (!hasShownTelemetryRef.current) {
      emitTelemetry({
        type: "shown",
        variant: nudge.variant,
        nudgeId,
      });
      hasShownTelemetryRef.current = true;
    }

    // Set up countdown interval
    if (config.showCountdown) {
      const startTime = Date.now();
      countdownIntervalRef.current = setInterval(() => {
        const elapsed = Date.now() - startTime;
        const remaining = Math.max(0, config.autoDismissMs - elapsed);
        setRemainingMs(remaining);
      }, 100);
    }

    // Set up auto-dismiss timeout
    autoDismissTimeoutRef.current = setTimeout(() => {
      handleDismiss("timeout");
    }, config.autoDismissMs);

    return () => {
      clearTimers();
    };
  }, [
    nudge,
    config.enabled,
    config.autoDismissMs,
    config.showCountdown,
    nudgeId,
    clearTimers,
    emitTelemetry,
    handleDismiss,
  ]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      clearTimers();
    };
  }, [clearTimers]);

  // Don't render if not visible or no nudge
  if (!isVisible || !nudge) {
    return null;
  }

  const variantStyle = VARIANT_STYLES[nudge.variant];
  const progress = remainingMs / config.autoDismissMs;

  return (
    <AnimatePresence mode="wait">
      <motion.div
        ref={containerRef}
        initial={{
          opacity: 0,
          y: position === "above" ? 8 : -8,
          scale: 0.98,
        }}
        animate={{
          opacity: 1,
          y: 0,
          scale: 1,
        }}
        exit={{
          opacity: 0,
          y: position === "above" ? 8 : -8,
          scale: 0.98,
        }}
        transition={{
          duration: config.animationDurationMs / 1000,
          ease: "easeOut",
        }}
        className={cn(
          // Layout
          "relative w-full rounded-lg border px-4 py-3",
          // Position-specific margin
          position === "above" ? "mb-2" : "mt-2",
          // Variant-specific styling
          variantStyle.containerClass,
          // Custom class
          className,
        )}
        role="alert"
        aria-live="polite"
        aria-atomic="true"
        data-nudge
        data-nudge-variant={nudge.variant}
        data-nudge-id={nudgeId}
      >
        {/* Progress bar for countdown */}
        {config.showCountdown && (
          <motion.div
            className="absolute top-0 left-0 h-0.5 bg-current opacity-20 rounded-t-lg"
            initial={{ width: "100%" }}
            animate={{ width: `${progress * 100}%` }}
            transition={{ duration: 0.1, ease: "linear" }}
            style={{ originX: 0 }}
          />
        )}

        <div className="flex items-start gap-3">
          {/* Icon */}
          <div className={cn("shrink-0 mt-0.5", variantStyle.iconClass)}>
            {variantStyle.icon}
          </div>

          {/* Content */}
          <div className="flex-1 min-w-0">
            {/* Message */}
            <p className="text-sm text-foreground">{nudge.message}</p>

            {/* Related field indicator */}
            {nudge.relatedField && (
              <p className="text-xs text-muted-foreground mt-1">
                {t("compose.nudge.relatedTo", { field: nudge.relatedField })}
              </p>
            )}

            {/* Action buttons */}
            {nudge.actions && nudge.actions.length > 0 && (
              <div className="flex items-center gap-2 mt-3">
                {nudge.actions.map((action, index) => (
                  <Button
                    key={`${action.action}-${index}`}
                    variant={
                      action.action === "dismiss" ? "ghost" : "secondary"
                    }
                    size="sm"
                    onClick={() => handleAction(action)}
                    className={cn(
                      "h-7 px-3 text-xs",
                      action.action === "dismiss" && "text-muted-foreground",
                    )}
                  >
                    {action.label || DEFAULT_ACTION_LABELS[action.action]}
                  </Button>
                ))}
              </div>
            )}
          </div>

          {/* Dismiss button and countdown */}
          <div className="flex items-center gap-2 shrink-0">
            {config.showCountdown && (
              <span className="text-xs text-muted-foreground tabular-nums">
                {formatCountdown(remainingMs)}
              </span>
            )}
            <button
              type="button"
              onClick={() => handleDismiss("click_outside")}
              className={cn(
                "p-1 rounded hover:bg-muted/50 transition-colors",
                "text-muted-foreground hover:text-foreground",
              )}
              aria-label={t("common.dismiss")}
            >
              <svg
                className="w-4 h-4"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}

// =============================================================================
// HOOK
// =============================================================================

/**
 * Options for the useNudge hook.
 */
export interface UseNudgeOptions {
  /** Callback when an action is taken */
  onAction?: (action: NudgeAction) => void;
  /** Callback when the nudge is dismissed */
  onDismiss?: (
    reason: "timeout" | "escape" | "click_outside" | "action",
  ) => void;
  /** Callback for telemetry events */
  onTelemetry?: (event: NudgeTelemetryEvent) => void;
  /** Configuration options */
  config?: Partial<NudgeConfig>;
}

/**
 * Result of the useNudge hook.
 */
export interface UseNudgeResult {
  /** The current nudge to display (null if none) */
  currentNudge: NudgeMode | null;
  /** Whether a nudge is currently visible */
  isVisible: boolean;
  /** Show a nudge */
  showNudge: (nudge: NudgeMode) => void;
  /** Hide the current nudge */
  hideNudge: () => void;
  /** Props to spread on the Nudge component */
  nudgeProps: Pick<
    NudgeProps,
    "nudge" | "onAction" | "onDismiss" | "onTelemetry" | "config"
  >;
}

/**
 * Hook for managing nudge state.
 *
 * This hook provides a convenient way to manage nudge visibility and handle
 * the constraint that only one nudge can be visible at a time.
 *
 * @example
 * ```tsx
 * const { currentNudge, showNudge, hideNudge, nudgeProps } = useNudge({
 *   onAction: (action) => {
 *     if (action.action === 'provide_input') {
 *       openInputDialog(action.payload);
 *     }
 *   },
 *   onTelemetry: (event) => trackEvent('nudge', event),
 * });
 *
 * // Show a nudge when the mode selector returns one
 * useEffect(() => {
 *   if (modeResult.mode.mode === 'nudge') {
 *     showNudge(modeResult.mode);
 *   }
 * }, [modeResult]);
 *
 * return (
 *   <div>
 *     <Nudge {...nudgeProps} position="above" />
 *     <textarea />
 *   </div>
 * );
 * ```
 */
export function useNudge({
  onAction,
  onDismiss,
  onTelemetry,
  config,
}: UseNudgeOptions = {}): UseNudgeResult {
  const [currentNudge, setCurrentNudge] = useState<NudgeMode | null>(null);

  /**
   * Show a nudge (replaces any existing nudge)
   */
  const showNudge = useCallback((nudge: NudgeMode) => {
    setCurrentNudge(nudge);
  }, []);

  /**
   * Hide the current nudge
   */
  const hideNudge = useCallback(() => {
    setCurrentNudge(null);
  }, []);

  /**
   * Handle action
   */
  const handleAction = useCallback(
    (action: NudgeAction) => {
      onAction?.(action);

      // Auto-hide on dismiss action
      if (action.action === "dismiss") {
        hideNudge();
      }
    },
    [onAction, hideNudge],
  );

  /**
   * Handle dismiss
   */
  const handleDismiss = useCallback(
    (reason: "timeout" | "escape" | "click_outside" | "action") => {
      onDismiss?.(reason);
      hideNudge();
    },
    [onDismiss, hideNudge],
  );

  return {
    currentNudge,
    isVisible: currentNudge !== null,
    showNudge,
    hideNudge,
    nudgeProps: {
      nudge: currentNudge,
      onAction: handleAction,
      onDismiss: handleDismiss,
      onTelemetry,
      config,
    },
  };
}

// =============================================================================
// EXPORTS
// =============================================================================

export default Nudge;
