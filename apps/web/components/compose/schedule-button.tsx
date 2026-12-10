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
  formatDistanceToNow,
} from "date-fns";
import Link from "next/link";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/lib/i18n/context";
import { useSubscription } from "@/hooks/use-subscription";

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

function ChevronRightIcon({ className }: { className?: string }) {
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
      <polyline points="9 18 15 12 9 6" />
    </svg>
  );
}

function SendIcon({ className }: { className?: string }) {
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
      <line x1="22" y1="2" x2="11" y2="13" />
      <polygon points="22 2 15 22 11 13 2 9 22 2" />
    </svg>
  );
}

function LockIcon({ className }: { className?: string }) {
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
      <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </svg>
  );
}

// Schedule preset interface
interface SchedulePreset {
  id: string;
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
        const tm = new Date();
        tm.setDate(tm.getDate() + 1);
        tm.setHours(8, 0, 0, 0);
        return tm;
      },
      icon: <SunIcon className="w-4 h-4" />,
    },
    {
      id: "tomorrow_9am",
      label: t("compose.sendLater.presets.tomorrow9AM"),
      sublabel: format(tomorrow9am, "EEE, MMM d"),
      getTime: () => {
        const tm = new Date();
        tm.setDate(tm.getDate() + 1);
        tm.setHours(9, 0, 0, 0);
        return tm;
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

export interface ScheduleButtonProps {
  /** Called when user schedules a time */
  onSchedule: (scheduledAt: Date) => Promise<void>;
  /** Currently scheduled time (if editing) */
  scheduledTime?: Date | null;
  /** Trigger button variant */
  variant?: "default" | "outline" | "ghost";
  /** Button size */
  size?: "default" | "sm" | "lg" | "icon";
  /** Disable the button */
  disabled?: boolean;
  /** Additional className for the trigger button */
  className?: string;
  /** Popover alignment */
  align?: "start" | "center" | "end";
  /** Popover side */
  side?: "top" | "bottom" | "left" | "right";
}

/**
 * ScheduleButton - Button with popover for scheduling messages to send later.
 *
 * Features:
 * - Quick presets: In 1h, In 2h, Tomorrow 8 AM, Tomorrow 9 AM, Monday 9 AM
 * - Custom date/time picker
 * - Pro+ subscription check with upgrade prompt
 * - Countdown display when message is scheduled
 *
 * @example
 * ```tsx
 * <ScheduleButton
 *   onSchedule={async (date) => {
 *     await scheduleMessage({ ...messagePayload, scheduledAt: date });
 *   }}
 * />
 * ```
 */
export function ScheduleButton({
  onSchedule,
  scheduledTime,
  variant = "outline",
  size = "sm",
  disabled = false,
  className,
  align = "end",
  side = "top",
}: ScheduleButtonProps) {
  const { t } = useTranslation();
  const { isPro, isLoading: subscriptionLoading } = useSubscription();
  const [open, setOpen] = React.useState(false);
  const [showCustom, setShowCustom] = React.useState(false);
  const [loading, setLoading] = React.useState<string | null>(null);
  const [customDate, setCustomDate] = React.useState("");
  const [customTime, setCustomTime] = React.useState("09:00");

  const presets = React.useMemo(() => getSchedulePresets(t), [t]);

  const handleSchedule = async (preset: SchedulePreset) => {
    if (!isPro) return;
    setLoading(preset.id);
    try {
      await onSchedule(preset.getTime());
      setOpen(false);
    } catch (error) {
      console.error("Schedule failed:", error);
    } finally {
      setLoading(null);
    }
  };

  const handleCustomSchedule = async () => {
    if (!isPro || !customDate || !customTime) return;
    setLoading("custom");
    try {
      const [hours, minutes] = customTime.split(":").map(Number);
      const date = new Date(customDate);
      date.setHours(hours, minutes, 0, 0);

      // Validate future time
      if (date <= new Date()) {
        return;
      }

      await onSchedule(date);
      setOpen(false);
      setShowCustom(false);
    } catch (error) {
      console.error("Custom schedule failed:", error);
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

  const isCustomTimeValid = React.useMemo(() => {
    if (!customDate || !customTime) return false;
    const [hours, minutes] = customTime.split(":").map(Number);
    const date = new Date(customDate);
    date.setHours(hours, minutes, 0, 0);
    return date > new Date();
  }, [customDate, customTime]);

  // Button label based on state
  const buttonLabel = scheduledTime
    ? `${t("compose.sendLater.scheduled")}: ${formatDistanceToNow(scheduledTime, { addSuffix: true })}`
    : t("compose.sendLater.schedule");

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild disabled={disabled || subscriptionLoading}>
        <Button
          variant={scheduledTime ? "default" : variant}
          size={size}
          className={cn(
            "gap-2",
            scheduledTime && "bg-brand-500 hover:bg-brand-600 text-white",
            className,
          )}
          disabled={disabled || subscriptionLoading}
        >
          <ClockIcon className="w-4 h-4" />
          <span className="hidden sm:inline">{buttonLabel}</span>
        </Button>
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
          {!isPro ? (
            // Upgrade prompt for non-Pro users
            <motion.div
              key="upgrade"
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -5 }}
              transition={{ duration: 0.15 }}
              className="p-6 text-center"
            >
              <div className="w-12 h-12 mx-auto mb-4 rounded-full bg-brand-500/10 flex items-center justify-center">
                <LockIcon className="w-6 h-6 text-brand-500" />
              </div>
              <h4 className="text-lg font-semibold mb-2">
                {t("compose.sendLater.proRequired")}
              </h4>
              <p className="text-sm text-muted-foreground mb-4">
                {t("compose.sendLater.proRequiredDescription")}
              </p>
              <Badge variant="secondary" className="mb-4">
                Pro+
              </Badge>
              <Button asChild className="w-full">
                <Link href="/settings/billing">
                  {t("compose.sendLater.upgradeToPro")}
                </Link>
              </Button>
            </motion.div>
          ) : !showCustom ? (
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
                    <SendIcon className="w-4 h-4 text-brand-500" />
                  </div>
                  <div>
                    <h4 className="text-sm font-medium">
                      {t("compose.sendLater.scheduleSend")}
                    </h4>
                    <p className="text-xs text-muted-foreground">
                      {t("compose.sendLater.chooseWhenToSend")}
                    </p>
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
                    onClick={() => handleSchedule(preset)}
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
                  transition={{ delay: 0.15, duration: 0.15 }}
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
                  <ChevronRightIcon className="w-4 h-4 text-muted-foreground group-hover:text-foreground transition-colors" />
                </motion.button>
              </div>

              {/* Smart Send Hint */}
              <div className="px-4 py-3 border-t border-border/50 bg-muted/30">
                <div className="flex items-start gap-2">
                  <div className="p-1 rounded bg-semantic-info/10 mt-0.5">
                    <svg
                      className="w-3 h-3 text-semantic-info"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                    >
                      <circle cx="12" cy="12" r="10" />
                      <line x1="12" y1="16" x2="12" y2="12" />
                      <line x1="12" y1="8" x2="12.01" y2="8" />
                    </svg>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {t("compose.sendLater.infoText")}
                  </p>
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
                    className="p-1 rounded hover:bg-accent transition-colors"
                  >
                    <ChevronRightIcon className="w-4 h-4 rotate-180" />
                  </button>
                  <h4 className="text-sm font-medium">
                    {t("compose.reminder.pickDateTime")}
                  </h4>
                </div>
              </div>

              {/* Custom Form */}
              <div className="p-4 space-y-4">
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
                      "bg-muted/50 border border-border/50",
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
                  </motion.div>
                )}

                <Button
                  onClick={handleCustomSchedule}
                  disabled={!isCustomTimeValid || loading === "custom"}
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
                      <SendIcon className="w-4 h-4 mr-2" />
                      {t("compose.sendLater.scheduleSend")}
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

export default ScheduleButton;
