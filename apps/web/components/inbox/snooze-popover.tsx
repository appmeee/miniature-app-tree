"use client";

import * as React from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  format,
  addHours,
  addDays,
  setHours,
  setMinutes,
  nextMonday,
} from "date-fns";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { CuteChevronRightIcon } from "@/components/icons/cute-icons";
import { useTranslation } from "@/lib/i18n";

// Translation function type
type TranslationFn = (
  key: string,
  params?: Record<string, string | number>,
) => string;

// Snooze preset option
interface SnoozePreset {
  id: string;
  label: string;
  sublabel: string;
  getTime: () => Date;
  icon: React.ReactNode;
}

// Clock icon for time-related items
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

// Moon icon for tomorrow
function MoonIcon({ className }: { className?: string }) {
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
      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
    </svg>
  );
}

// Calendar icon for next week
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

// Bell icon for reminder
function BellIcon({ className }: { className?: string }) {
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
      <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
      <path d="M13.73 21a2 2 0 0 1-3.46 0" />
    </svg>
  );
}

// Generate snooze presets
function getSnoozePresets(t: TranslationFn): SnoozePreset[] {
  const now = new Date();
  const tomorrow9am = setMinutes(setHours(addDays(now, 1), 9), 0);
  const nextMon9am = setMinutes(setHours(nextMonday(now), 9), 0);

  return [
    {
      id: "1h",
      label: t("inbox.snoozePopover.in1Hour"),
      sublabel: format(addHours(now, 1), "h:mm a"),
      getTime: () => addHours(new Date(), 1),
      icon: <ClockIcon className="w-4 h-4" />,
    },
    {
      id: "3h",
      label: t("inbox.snoozePopover.in3Hours"),
      sublabel: format(addHours(now, 3), "h:mm a"),
      getTime: () => addHours(new Date(), 3),
      icon: <ClockIcon className="w-4 h-4" />,
    },
    {
      id: "tomorrow",
      label: t("inbox.snoozePopover.tomorrowMorning"),
      sublabel: format(tomorrow9am, "EEE, MMM d · h:mm a"),
      getTime: () => {
        const d = new Date();
        d.setDate(d.getDate() + 1);
        d.setHours(9, 0, 0, 0);
        return d;
      },
      icon: <MoonIcon className="w-4 h-4" />,
    },
    {
      id: "next_week",
      label: t("inbox.snoozePopover.nextWeek"),
      sublabel: format(nextMon9am, "EEE, MMM d · h:mm a"),
      getTime: () => {
        const d = nextMonday(new Date());
        d.setHours(9, 0, 0, 0);
        return d;
      },
      icon: <CalendarIcon className="w-4 h-4" />,
    },
  ];
}

interface SnoozePopoverProps {
  conversationId: string;
  conversationTitle?: string;
  onSnooze: (
    snoozedUntil: Date,
    reminderType: "NO_REPLY" | "REGARDLESS",
  ) => Promise<void>;
  trigger?: React.ReactNode;
  side?: "top" | "bottom" | "left" | "right";
  align?: "start" | "center" | "end";
}

export function SnoozePopover({
  conversationId,
  conversationTitle,
  onSnooze,
  trigger,
  side = "bottom",
  align = "end",
}: SnoozePopoverProps) {
  const { t } = useTranslation();
  const [open, setOpen] = React.useState(false);
  const [showCustom, setShowCustom] = React.useState(false);
  const [loading, setLoading] = React.useState<string | null>(null);
  const [customDate, setCustomDate] = React.useState("");
  const [customTime, setCustomTime] = React.useState("09:00");
  const [reminderType, setReminderType] = React.useState<
    "NO_REPLY" | "REGARDLESS"
  >("REGARDLESS");

  const presets = React.useMemo(() => getSnoozePresets(t), [open, t]);

  const handleSnooze = async (preset: SnoozePreset) => {
    setLoading(preset.id);
    try {
      await onSnooze(preset.getTime(), reminderType);
      setOpen(false);
    } catch (error) {
      console.error("Snooze failed:", error);
    } finally {
      setLoading(null);
    }
  };

  const handleCustomSnooze = async () => {
    if (!customDate || !customTime) return;
    setLoading("custom");
    try {
      const [hours, minutes] = customTime.split(":").map(Number);
      const date = new Date(customDate);
      date.setHours(hours, minutes, 0, 0);
      await onSnooze(date, reminderType);
      setOpen(false);
      setShowCustom(false);
    } catch (error) {
      console.error("Custom snooze failed:", error);
    } finally {
      setLoading(null);
    }
  };

  // Reset state when closing
  React.useEffect(() => {
    if (!open) {
      setShowCustom(false);
      setCustomDate("");
      setCustomTime("09:00");
    }
  }, [open]);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        {trigger || (
          <Button variant="ghost" size="sm" className="gap-2">
            <BellIcon className="w-4 h-4" aria-hidden="true" />
            <span>{t("inbox.snoozePopover.title")}</span>
          </Button>
        )}
      </PopoverTrigger>

      <PopoverContent
        side={side}
        align={align}
        className={cn(
          "w-80 p-0 overflow-hidden",
          "bg-gradient-to-b from-popover to-popover/95",
          "border-border/50 shadow-xl shadow-black/20",
          "backdrop-blur-xl",
        )}
      >
        <AnimatePresence mode="wait">
          {!showCustom ? (
            <motion.div
              key="presets"
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -10 }}
              transition={{ duration: 0.15, ease: "easeOut" }}
            >
              {/* Header */}
              <div className="px-4 py-3 border-b border-border/50">
                <div className="flex items-center gap-2">
                  <div className="p-1.5 rounded-lg bg-brand-500/10">
                    <BellIcon
                      className="w-4 h-4 text-brand-500"
                      aria-hidden="true"
                    />
                  </div>
                  <div>
                    <h4 className="text-sm font-medium">
                      {t("inbox.snoozePopover.title")}
                    </h4>
                    {conversationTitle && (
                      <p className="text-xs text-muted-foreground truncate max-w-[200px]">
                        {conversationTitle}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* Preset Options */}
              <div className="p-2">
                {presets.map((preset, index) => (
                  <motion.button
                    key={preset.id}
                    initial={{ opacity: 0, y: 5 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.03, duration: 0.15 }}
                    onClick={() => handleSnooze(preset)}
                    disabled={loading !== null}
                    className={cn(
                      "w-full flex items-center gap-3 px-3 py-2.5 rounded-lg",
                      "text-left transition-all duration-150",
                      "hover:bg-accent/50 active:scale-[0.98]",
                      "focus:outline-none focus:ring-2 focus:ring-brand-500/30",
                      "disabled:opacity-50 disabled:pointer-events-none",
                      "group",
                    )}
                  >
                    <div
                      className={cn(
                        "p-2 rounded-lg transition-colors",
                        "bg-muted/50 group-hover:bg-brand-500/10",
                        "text-muted-foreground group-hover:text-brand-500",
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
                    {loading === preset.id && (
                      <motion.div
                        animate={{ rotate: 360 }}
                        transition={{
                          duration: 1,
                          repeat: Infinity,
                          ease: "linear",
                        }}
                        className="w-4 h-4 border-2 border-brand-500/30 border-t-brand-500 rounded-full"
                      />
                    )}
                  </motion.button>
                ))}

                {/* Divider */}
                <div className="my-2 border-t border-border/50" />

                {/* Custom Time Button */}
                <motion.button
                  initial={{ opacity: 0, y: 5 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.12, duration: 0.15 }}
                  onClick={() => setShowCustom(true)}
                  className={cn(
                    "w-full flex items-center gap-3 px-3 py-2.5 rounded-lg",
                    "text-left transition-all duration-150",
                    "hover:bg-accent/50 active:scale-[0.98]",
                    "focus:outline-none focus:ring-2 focus:ring-brand-500/30",
                    "group",
                  )}
                >
                  <div className="p-2 rounded-lg bg-muted/50 group-hover:bg-accent text-muted-foreground">
                    <CalendarIcon className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium">
                      {t("inbox.snoozePopover.pickDateTime")}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {t("inbox.snoozePopover.chooseCustomTime")}
                    </div>
                  </div>
                  <CuteChevronRightIcon
                    className="w-4 h-4 text-muted-foreground group-hover:text-foreground transition-colors"
                    aria-hidden="true"
                  />
                </motion.button>
              </div>

              {/* Reminder Type Toggle */}
              <div className="px-4 py-3 border-t border-border/50 bg-muted/30">
                <div className="flex items-center justify-between">
                  <div className="text-xs text-muted-foreground">
                    {t("inbox.snoozePopover.onlyRemindIfNoReply")}
                  </div>
                  <button
                    onClick={() =>
                      setReminderType((t) =>
                        t === "NO_REPLY" ? "REGARDLESS" : "NO_REPLY",
                      )
                    }
                    className={cn(
                      "relative w-10 h-5 rounded-full transition-colors",
                      reminderType === "NO_REPLY" ? "bg-brand-500" : "bg-muted",
                    )}
                  >
                    <motion.div
                      layout
                      className={cn(
                        "absolute top-0.5 w-4 h-4 rounded-full bg-white shadow-sm",
                        reminderType === "NO_REPLY" ? "left-5" : "left-0.5",
                      )}
                    />
                  </button>
                </div>
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="custom"
              initial={{ opacity: 0, x: 10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 10 }}
              transition={{ duration: 0.15, ease: "easeOut" }}
            >
              {/* Custom Header */}
              <div className="px-4 py-3 border-b border-border/50">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setShowCustom(false)}
                    aria-label={t("common.back")}
                    className="p-1 rounded hover:bg-accent transition-colors"
                  >
                    <CuteChevronRightIcon
                      className="w-4 h-4 rotate-180"
                      aria-hidden="true"
                    />
                  </button>
                  <h4 className="text-sm font-medium">
                    {t("inbox.snoozePopover.pickDateTime")}
                  </h4>
                </div>
              </div>

              {/* Custom Form */}
              <div className="p-4 space-y-4">
                <div>
                  <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                    {t("inbox.snoozePopover.date")}
                  </label>
                  <input
                    type="date"
                    value={customDate}
                    onChange={(e) => setCustomDate(e.target.value)}
                    min={format(new Date(), "yyyy-MM-dd")}
                    className={cn(
                      "mt-1.5 w-full px-3 py-2 rounded-lg",
                      "bg-muted/50 border border-border/50",
                      "text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/30",
                      "transition-colors",
                    )}
                  />
                </div>

                <div>
                  <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                    {t("inbox.snoozePopover.time")}
                  </label>
                  <input
                    type="time"
                    value={customTime}
                    onChange={(e) => setCustomTime(e.target.value)}
                    className={cn(
                      "mt-1.5 w-full px-3 py-2 rounded-lg",
                      "bg-muted/50 border border-border/50",
                      "text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/30",
                      "transition-colors",
                    )}
                  />
                </div>

                {/* Preview */}
                {customDate && customTime && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    className="p-3 rounded-lg bg-brand-500/5 border border-brand-500/20"
                  >
                    <div className="text-xs text-brand-500 font-medium">
                      {t("inbox.snoozePopover.remindAt")}
                    </div>
                    <div className="text-sm font-medium mt-0.5">
                      {format(
                        new Date(`${customDate}T${customTime}`),
                        "EEEE, MMMM d · h:mm a",
                      )}
                    </div>
                  </motion.div>
                )}

                <Button
                  onClick={handleCustomSnooze}
                  disabled={!customDate || !customTime || loading === "custom"}
                  className="w-full"
                >
                  {loading === "custom" ? (
                    <motion.div
                      animate={{ rotate: 360 }}
                      transition={{
                        duration: 1,
                        repeat: Infinity,
                        ease: "linear",
                      }}
                      className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full"
                    />
                  ) : (
                    <>
                      <BellIcon className="w-4 h-4 mr-2" aria-hidden="true" />
                      {t("inbox.snoozePopover.setReminder")}
                    </>
                  )}
                </Button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </PopoverContent>
    </Popover>
  );
}

// Also export a simple hook for snoozing
export function useSnooze() {
  const snooze = React.useCallback(
    async (
      conversationId: string,
      snoozedUntil: Date,
      reminderType: "NO_REPLY" | "REGARDLESS" = "REGARDLESS",
    ) => {
      const response = await fetch(
        `/api/conversations/${conversationId}/snooze`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            snoozedUntil: snoozedUntil.toISOString(),
            reminderType,
          }),
        },
      );

      if (!response.ok) {
        throw new Error("Failed to snooze conversation");
      }

      return response.json();
    },
    [],
  );

  const unsnooze = React.useCallback(async (conversationId: string) => {
    const response = await fetch(
      `/api/conversations/${conversationId}/snooze`,
      {
        method: "DELETE",
      },
    );

    if (!response.ok) {
      throw new Error("Failed to unsnooze conversation");
    }

    return response.json();
  }, []);

  return { snooze, unsnooze };
}
