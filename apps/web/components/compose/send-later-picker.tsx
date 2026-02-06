"use client";

import * as React from "react";
import {
  format,
  addHours,
  addDays,
  setHours,
  setMinutes,
  nextMonday,
} from "date-fns";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/lib/i18n/context";

// Icons
function ClockIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="12" cy="12" r="10" />
      <polyline points="12 6 12 12 16 14" />
    </svg>
  );
}

function SunIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="12" cy="12" r="5" />
      <line x1="12" y1="1" x2="12" y2="3" />
      <line x1="12" y1="21" x2="12" y2="23" />
      <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
      <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
      <line x1="1" y1="12" x2="3" y2="12" />
      <line x1="21" y1="12" x2="23" y2="12" />
      <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
      <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
    </svg>
  );
}

function CoffeeIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M18 8h1a4 4 0 0 1 0 8h-1" />
      <path d="M2 8h16v9a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V8z" />
      <line x1="6" y1="1" x2="6" y2="4" />
      <line x1="10" y1="1" x2="10" y2="4" />
      <line x1="14" y1="1" x2="14" y2="4" />
    </svg>
  );
}

function CalendarIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
      <line x1="16" y1="2" x2="16" y2="6" />
      <line x1="8" y1="2" x2="8" y2="6" />
      <line x1="3" y1="10" x2="21" y2="10" />
    </svg>
  );
}

function CheckIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}

// Schedule preset types
export type SchedulePresetId =
  | "1h"
  | "2h"
  | "tomorrow_8am"
  | "tomorrow_9am"
  | "monday_9am";

export interface SchedulePreset {
  id: SchedulePresetId;
  label: string;
  sublabel: string;
  getTime: () => Date;
  icon: React.ReactNode;
}

// Generate schedule presets based on current time with translations
function getSchedulePresets(t: (key: string) => string): SchedulePreset[] {
  const now = new Date();
  const tomorrow8am = setMinutes(setHours(addDays(now, 1), 8), 0);
  const tomorrow9am = setMinutes(setHours(addDays(now, 1), 9), 0);
  const nextMon9am = setMinutes(setHours(nextMonday(now), 9), 0);

  return [
    {
      id: "1h",
      label: t("compose.sendLater.presets.in1Hour"),
      sublabel: format(addHours(now, 1), "h:mm a"),
      getTime: () => addHours(new Date(), 1),
      icon: <ClockIcon className="w-4 h-4" />,
    },
    {
      id: "2h",
      label: t("compose.sendLater.presets.in2Hours"),
      sublabel: format(addHours(now, 2), "h:mm a"),
      getTime: () => addHours(new Date(), 2),
      icon: <ClockIcon className="w-4 h-4" />,
    },
    {
      id: "tomorrow_8am",
      label: t("compose.sendLater.presets.tomorrow8AM"),
      sublabel: format(tomorrow8am, "EEE, MMM d"),
      getTime: () => {
        const t = new Date();
        t.setDate(t.getDate() + 1);
        t.setHours(8, 0, 0, 0);
        return t;
      },
      icon: <SunIcon className="w-4 h-4" />,
    },
    {
      id: "tomorrow_9am",
      label: t("compose.sendLater.presets.tomorrow9AM"),
      sublabel: format(tomorrow9am, "EEE, MMM d"),
      getTime: () => {
        const t = new Date();
        t.setDate(t.getDate() + 1);
        t.setHours(9, 0, 0, 0);
        return t;
      },
      icon: <CoffeeIcon className="w-4 h-4" />,
    },
    {
      id: "monday_9am",
      label: t("compose.sendLater.presets.monday9AM"),
      sublabel: format(nextMon9am, "EEE, MMM d"),
      getTime: () => {
        const tm = nextMonday(new Date());
        tm.setHours(9, 0, 0, 0);
        return tm;
      },
      icon: <CalendarIcon className="w-4 h-4" />,
    },
  ];
}

export interface SendLaterPickerProps {
  /** Called when a time is selected (preset or custom) */
  onSelect: (scheduledAt: Date) => void;
  /** Show loading state */
  loading?: boolean;
  /** Currently selected time (for edit mode) */
  selectedTime?: Date | null;
  /** Show custom date/time picker inline */
  showCustomPicker?: boolean;
  /** Additional class name */
  className?: string;
}

/**
 * SendLaterPicker - A standalone date/time picker for scheduling messages.
 *
 * Features:
 * - Quick presets: In 1h, In 2h, Tomorrow 8 AM, Tomorrow 9 AM, Monday 9 AM
 * - Custom date/time picker
 * - Can be used standalone or within a popover
 *
 * @example
 * ```tsx
 * <SendLaterPicker
 *   onSelect={(date) => scheduleMessage(date)}
 *   loading={isScheduling}
 * />
 * ```
 */
export function SendLaterPicker({
  onSelect,
  loading = false,
  selectedTime,
  showCustomPicker = true,
  className,
}: SendLaterPickerProps) {
  const { t } = useTranslation();
  const [showCustom, setShowCustom] = React.useState(false);
  const [customDate, setCustomDate] = React.useState("");
  const [customTime, setCustomTime] = React.useState("09:00");
  const [activePreset, setActivePreset] = React.useState<string | null>(null);

  const presets = React.useMemo(() => getSchedulePresets(t), [t]);

  // Initialize custom date/time from selectedTime if provided
  React.useEffect(() => {
    if (selectedTime) {
      setCustomDate(format(selectedTime, "yyyy-MM-dd"));
      setCustomTime(format(selectedTime, "HH:mm"));
    }
  }, [selectedTime]);

  const handlePresetSelect = (preset: SchedulePreset) => {
    setActivePreset(preset.id);
    onSelect(preset.getTime());
  };

  const handleCustomSelect = () => {
    if (!customDate || !customTime) return;

    const [hours, minutes] = customTime.split(":").map(Number);
    const date = new Date(customDate);
    date.setHours(hours, minutes, 0, 0);

    // Validate future time
    if (date <= new Date()) {
      return; // Could add error state here
    }

    setActivePreset("custom");
    onSelect(date);
  };

  const isCustomTimeValid = React.useMemo(() => {
    if (!customDate || !customTime) return false;
    const [hours, minutes] = customTime.split(":").map(Number);
    const date = new Date(customDate);
    date.setHours(hours, minutes, 0, 0);
    return date > new Date();
  }, [customDate, customTime]);

  return (
    <div className={cn("space-y-2", className)}>
      {/* Preset Options */}
      <div className="space-y-1">
        {presets.map((preset) => (
          <button
            key={preset.id}
            onClick={() => handlePresetSelect(preset)}
            disabled={loading}
            className={cn(
              "w-full flex items-center gap-3 px-3 py-2.5 rounded-lg",
              "text-left transition-all duration-150",
              "hover:bg-accent/50 active:scale-[0.99]",
              "focus:outline-none focus:ring-2 focus:ring-brand-500/30",
              "disabled:opacity-50 disabled:pointer-events-none",
              "group",
              activePreset === preset.id &&
                "bg-brand-500/10 ring-1 ring-brand-500/30",
            )}
          >
            <div
              className={cn(
                "p-2 rounded-lg transition-colors",
                "bg-muted/50 group-hover:bg-brand-500/10",
                "text-muted-foreground group-hover:text-brand-500",
                activePreset === preset.id && "bg-brand-500/20 text-brand-500",
              )}
            >
              {preset.icon}
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-sm font-medium">{preset.label}</div>
              <div className="text-xs text-muted-foreground">
                {preset.sublabel}
              </div>
            </div>
            {activePreset === preset.id && loading && (
              <div className="w-4 h-4 border-2 border-brand-500/30 border-t-brand-500 rounded-full animate-spin" />
            )}
            {activePreset === preset.id && !loading && (
              <CheckIcon className="w-4 h-4 text-brand-500" />
            )}
          </button>
        ))}
      </div>

      {/* Custom Date/Time Picker */}
      {showCustomPicker && (
        <>
          <div className="border-t border-border/50 my-3" />

          {!showCustom ? (
            <button
              onClick={() => setShowCustom(true)}
              className={cn(
                "w-full flex items-center gap-3 px-3 py-2.5 rounded-lg",
                "text-left transition-all duration-150",
                "hover:bg-accent/50 active:scale-[0.99]",
                "focus:outline-none focus:ring-2 focus:ring-brand-500/30",
                "group",
              )}
            >
              <div className="p-2 rounded-lg bg-muted/50 group-hover:bg-accent text-muted-foreground">
                <CalendarIcon className="w-4 h-4" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-sm font-medium">
                  {t("compose.reminder.pickDateTime")}
                </div>
                <div className="text-xs text-muted-foreground">
                  {t("compose.reminder.chooseCustomTime")}
                </div>
              </div>
              <svg
                className="w-4 h-4 text-muted-foreground group-hover:text-foreground transition-colors"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <polyline points="9 18 15 12 9 6" />
              </svg>
            </button>
          ) : (
            <div className="space-y-4 p-3 rounded-lg bg-muted/30 border border-border/50">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">
                  {t("compose.sendLater.customTime")}
                </span>
                <button
                  onClick={() => setShowCustom(false)}
                  className="text-xs text-muted-foreground hover:text-foreground"
                >
                  {t("compose.sendLater.cancel")}
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                    {t("compose.reminder.dateLabel")}
                  </label>
                  <input
                    type="date"
                    value={customDate}
                    onChange={(e) => setCustomDate(e.target.value)}
                    min={format(new Date(), "yyyy-MM-dd")}
                    className={cn(
                      "mt-1.5 w-full px-3 py-2 rounded-lg",
                      "bg-background border border-border/50",
                      "text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/30",
                      "transition-colors",
                    )}
                  />
                </div>

                <div>
                  <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                    {t("compose.reminder.timeLabel")}
                  </label>
                  <input
                    type="time"
                    value={customTime}
                    onChange={(e) => setCustomTime(e.target.value)}
                    className={cn(
                      "mt-1.5 w-full px-3 py-2 rounded-lg",
                      "bg-background border border-border/50",
                      "text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/30",
                      "transition-colors",
                    )}
                  />
                </div>
              </div>

              {/* Preview */}
              {customDate && customTime && (
                <div
                  className={cn(
                    "p-3 rounded-lg border",
                    isCustomTimeValid
                      ? "bg-brand-500/5 border-brand-500/20"
                      : "bg-destructive/5 border-destructive/20",
                  )}
                >
                  {isCustomTimeValid ? (
                    <>
                      <div className="text-xs text-brand-500 font-medium">
                        {t("compose.sendLater.sendAt")}
                      </div>
                      <div className="text-sm font-medium mt-0.5">
                        {format(
                          new Date(`${customDate}T${customTime}`),
                          "EEEE, MMMM d, yyyy at h:mm a",
                        )}
                      </div>
                    </>
                  ) : (
                    <div className="text-xs text-destructive font-medium">
                      {t("compose.sendLater.validation.selectFutureTime")}
                    </div>
                  )}
                </div>
              )}

              <Button
                onClick={handleCustomSelect}
                disabled={!isCustomTimeValid || loading}
                className="w-full"
              >
                {loading && activePreset === "custom" ? (
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : (
                  <>
                    <ClockIcon className="w-4 h-4 mr-2" />
                    {t("compose.sendLater.scheduleForThisTime")}
                  </>
                )}
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

/**
 * Hook for managing scheduled messages.
 * Provides methods to schedule, cancel, update, and list scheduled messages.
 */
export function useScheduledMessages() {
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const scheduleMessage = React.useCallback(
    async (payload: {
      channelId: string;
      to: string[];
      cc?: string[];
      bcc?: string[];
      subject?: string;
      body: string;
      htmlBody?: string;
      scheduledAt: Date;
    }) => {
      setLoading(true);
      setError(null);

      try {
        const response = await fetch("/api/messages/scheduled", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...payload,
            scheduledAt: payload.scheduledAt.toISOString(),
          }),
        });

        if (!response.ok) {
          const data = await response.json();
          throw new Error(data.error || "Failed to schedule message");
        }

        return response.json();
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "Failed to schedule message";
        setError(message);
        throw err;
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  const updateScheduledMessage = React.useCallback(
    async (
      messageId: string,
      updates: {
        to?: string[];
        cc?: string[];
        bcc?: string[];
        subject?: string;
        body?: string;
        htmlBody?: string | null;
        scheduledAt?: Date;
      },
    ) => {
      setLoading(true);
      setError(null);

      try {
        const response = await fetch(`/api/messages/scheduled/${messageId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...updates,
            scheduledAt: updates.scheduledAt?.toISOString(),
          }),
        });

        if (!response.ok) {
          const data = await response.json();
          throw new Error(data.error || "Failed to update scheduled message");
        }

        return response.json();
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : "Failed to update scheduled message";
        setError(message);
        throw err;
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  const cancelScheduledMessage = React.useCallback(
    async (messageId: string) => {
      setLoading(true);
      setError(null);

      try {
        const response = await fetch(`/api/messages/scheduled/${messageId}`, {
          method: "DELETE",
        });

        if (!response.ok) {
          const data = await response.json();
          throw new Error(data.error || "Failed to cancel scheduled message");
        }

        return response.json();
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : "Failed to cancel scheduled message";
        setError(message);
        throw err;
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  const getScheduledMessages = React.useCallback(
    async (status?: "PENDING" | "SENT" | "CANCELLED" | "FAILED") => {
      setLoading(true);
      setError(null);

      try {
        const params = new URLSearchParams();
        if (status) params.set("status", status);

        const response = await fetch(`/api/messages/scheduled?${params}`);

        if (!response.ok) {
          const data = await response.json();
          throw new Error(data.error || "Failed to fetch scheduled messages");
        }

        return response.json();
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : "Failed to fetch scheduled messages";
        setError(message);
        throw err;
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  const getScheduledMessage = React.useCallback(async (messageId: string) => {
    setLoading(true);
    setError(null);

    try {
      const response = await fetch(`/api/messages/scheduled/${messageId}`);

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || "Failed to fetch scheduled message");
      }

      return response.json();
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Failed to fetch scheduled message";
      setError(message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  return {
    loading,
    error,
    scheduleMessage,
    updateScheduledMessage,
    cancelScheduledMessage,
    getScheduledMessages,
    getScheduledMessage,
  };
}

export default SendLaterPicker;
