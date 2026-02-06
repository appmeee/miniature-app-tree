"use client";

import { useState, useCallback, useMemo } from "react";
import { Button } from "@/components/ui/button";
import {
  CuteClockIcon,
  CuteCheckIcon,
  CuteChevronRightIcon,
} from "@/components/icons/cute-icons";
import { cn } from "@/lib/utils";
import { useMatrixCore } from "@/components/providers/matrix/core-provider";
import { useTranslation } from "@/lib/i18n";

// Predefined timer durations (in milliseconds)
// Labels and descriptions will be translated in the component
export const DISAPPEARING_TIMER_VALUES = {
  off: null,
  "24hours": 24 * 60 * 60 * 1000,
  "7days": 7 * 24 * 60 * 60 * 1000,
  "90days": 90 * 24 * 60 * 60 * 1000,
} as const;

export type DisappearingTimerKey = keyof typeof DISAPPEARING_TIMER_VALUES;

// Helper to format duration for display
export function formatDisappearingTimer(durationMs: number | null): string {
  if (durationMs === null || durationMs === 0) return "Off";

  const hours = durationMs / (1000 * 60 * 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"}`;

  const days = hours / 24;
  if (days < 30) return `${days} day${days === 1 ? "" : "s"}`;

  const months = Math.round(days / 30);
  return `${months} month${months === 1 ? "" : "s"}`;
}

interface DisappearingMessagesSettingsProps {
  roomId: string;
  onClose?: () => void;
  compact?: boolean;
}

export function DisappearingMessagesSettings({
  roomId,
  onClose,
  compact = false,
}: DisappearingMessagesSettingsProps) {
  const { t } = useTranslation();
  const {
    getDisappearingTimer,
    setDisappearingTimer,
    isConnected,
    isDisappearingSupported,
    getUnsupportedReason,
  } = useMatrixCore();
  const [isUpdating, setIsUpdating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const currentTimer = getDisappearingTimer(roomId);
  const isSupported = isDisappearingSupported(roomId);
  const unsupportedReason = getUnsupportedReason(roomId);

  // Build timer options with translations (memoized to avoid array recreation on every render)
  const DISAPPEARING_TIMERS = useMemo(
    () => [
      {
        key: "off" as const,
        label: t("conversation.disappearingMessages.off"),
        value: null,
        description: t("conversation.disappearingMessages.descriptionOff"),
      },
      {
        key: "24hours" as const,
        label: t("conversation.disappearingMessages.24hours"),
        value: 24 * 60 * 60 * 1000,
        description: t("conversation.disappearingMessages.description24hours"),
      },
      {
        key: "7days" as const,
        label: t("conversation.disappearingMessages.7days"),
        value: 7 * 24 * 60 * 60 * 1000,
        description: t("conversation.disappearingMessages.description7days"),
      },
      {
        key: "90days" as const,
        label: t("conversation.disappearingMessages.90days"),
        value: 90 * 24 * 60 * 60 * 1000,
        description: t("conversation.disappearingMessages.description90days"),
      },
    ],
    [t],
  );

  const handleSelectTimer = useCallback(
    async (value: number | null) => {
      if (!isConnected) {
        setError(t("conversation.disappearingMessages.notConnected"));
        return;
      }

      // Don't update if already set to this value
      if (value === currentTimer) return;

      setIsUpdating(true);
      setError(null);

      try {
        await setDisappearingTimer(roomId, value);
        // Short delay before closing to show the checkmark
        setTimeout(() => {
          onClose?.();
        }, 300);
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "Failed to update setting";
        setError(message);
        console.error("[DisappearingMessages] Error:", err);
      } finally {
        setIsUpdating(false);
      }
    },
    [roomId, currentTimer, setDisappearingTimer, isConnected, onClose, t],
  );

  if (compact) {
    // Compact inline selector for conversation header
    // Show disabled state for bridged rooms
    if (!isSupported) {
      return (
        <div
          className="flex items-center gap-2 opacity-50"
          title={
            unsupportedReason ||
            t("conversation.disappearingMessages.notSupported")
          }
        >
          <CuteClockIcon className="h-4 w-4 text-muted-foreground" />
          <span className="text-sm text-muted-foreground">
            {t("conversation.disappearingMessages.na")}
          </span>
        </div>
      );
    }

    return (
      <div className="flex items-center gap-2">
        <CuteClockIcon className="h-4 w-4 text-muted-foreground" />
        <select
          value={currentTimer ?? "null"}
          onChange={(e) => {
            const val =
              e.target.value === "null" ? null : Number(e.target.value);
            handleSelectTimer(val);
          }}
          disabled={isUpdating || !isConnected}
          aria-label={t("conversation.disappearingMessages.timerLabel")}
          className={cn(
            "text-sm bg-transparent border-none outline-none cursor-pointer",
            "text-muted-foreground hover:text-foreground",
            isUpdating && "opacity-50",
          )}
        >
          {DISAPPEARING_TIMERS.map((timer) => (
            <option key={String(timer.value)} value={timer.value ?? "null"}>
              {timer.label}
            </option>
          ))}
        </select>
      </div>
    );
  }

  // Full settings panel
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 pb-2 border-b border-border">
        <div
          className={cn(
            "w-10 h-10 rounded-full flex items-center justify-center",
            isSupported ? "bg-primary/10" : "bg-muted",
          )}
        >
          <CuteClockIcon
            className={cn(
              "h-5 w-5",
              isSupported ? "text-primary" : "text-muted-foreground",
            )}
          />
        </div>
        <div>
          <h3 className="font-semibold">
            {t("conversation.disappearingMessages.title")}
          </h3>
          <p className="text-sm text-muted-foreground">
            {isSupported
              ? t("conversation.disappearingMessages.description")
              : t("conversation.disappearingMessages.notAvailable")}
          </p>
        </div>
      </div>

      {!isSupported && unsupportedReason && (
        <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-400 text-sm">
          {unsupportedReason}
        </div>
      )}

      {error && (
        <div className="p-3 rounded-lg bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-400 text-sm">
          {error}
        </div>
      )}

      <div className="space-y-1">
        {DISAPPEARING_TIMERS.map((timer) => {
          const isSelected = timer.value === currentTimer;
          const isDisabled = isUpdating || !isConnected || !isSupported;

          return (
            <button
              key={String(timer.value)}
              type="button"
              onClick={() => handleSelectTimer(timer.value)}
              disabled={isDisabled}
              className={cn(
                "w-full flex items-center justify-between p-3 rounded-lg transition-colors",
                !isDisabled && "hover:bg-accent/50",
                isSelected && "bg-accent",
                isDisabled && "opacity-50 cursor-not-allowed",
              )}
            >
              <div className="flex items-center gap-3">
                <div
                  className={cn(
                    "w-5 h-5 rounded-full border-2 flex items-center justify-center",
                    isSelected
                      ? "border-primary bg-primary"
                      : "border-muted-foreground",
                  )}
                >
                  {isSelected && (
                    <CuteCheckIcon className="h-3 w-3 text-primary-foreground" />
                  )}
                </div>
                <div className="text-left">
                  <p className="font-medium">{timer.label}</p>
                  <p className="text-xs text-muted-foreground">
                    {timer.description}
                  </p>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      <div className="pt-2 border-t border-border">
        <p className="text-xs text-muted-foreground">
          {t("conversation.disappearingMessages.footer")}
        </p>
      </div>
    </div>
  );
}

// Button trigger to show in conversation header
interface DisappearingMessagesButtonProps {
  roomId: string;
  onClick?: () => void;
  className?: string;
}

export function DisappearingMessagesButton({
  roomId,
  onClick,
  className,
}: DisappearingMessagesButtonProps) {
  const { getDisappearingTimer } = useMatrixCore();
  const currentTimer = getDisappearingTimer(roomId);
  const isEnabled = currentTimer !== null && currentTimer > 0;

  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={onClick}
      className={cn("gap-2 text-muted-foreground", className)}
    >
      <CuteClockIcon className={cn("h-4 w-4", isEnabled && "text-primary")} />
      {isEnabled ? formatDisappearingTimer(currentTimer) : "Off"}
      <CuteChevronRightIcon className="h-3 w-3" />
    </Button>
  );
}
