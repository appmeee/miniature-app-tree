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
import { useTranslation } from "@/lib/i18n/context";
import { CuteChevronRightIcon } from "@/components/icons/cute-icons";

// Send icon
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

// Clock icon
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

// Sun icon for morning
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

// Coffee icon for afternoon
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

// Calendar icon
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

// Schedule preset
interface SchedulePreset {
  id: string;
  label: string;
  sublabel: string;
  getTime: () => Date;
  icon: React.ReactNode;
}

// Generate schedule presets with translations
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

interface ScheduledMessagePayload {
  channelId: string;
  to: string[];
  cc?: string[];
  bcc?: string[];
  subject?: string;
  body: string;
  htmlBody?: string;
}

interface SendLaterPopoverProps {
  messagePayload: ScheduledMessagePayload;
  onSchedule: (scheduledAt: Date) => Promise<void>;
  trigger?: React.ReactNode;
  side?: "top" | "bottom" | "left" | "right";
  align?: "start" | "center" | "end";
  disabled?: boolean;
}

export function SendLaterPopover({
  messagePayload,
  onSchedule,
  trigger,
  side = "top",
  align = "end",
  disabled = false,
}: SendLaterPopoverProps) {
  const { t } = useTranslation();
  const [open, setOpen] = React.useState(false);
  const [showCustom, setShowCustom] = React.useState(false);
  const [loading, setLoading] = React.useState<string | null>(null);
  const [customDate, setCustomDate] = React.useState("");
  const [customTime, setCustomTime] = React.useState("09:00");

  const presets = React.useMemo(() => getSchedulePresets(t), [open, t]);

  const handleSchedule = async (preset: SchedulePreset) => {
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
    if (!customDate || !customTime) return;
    setLoading("custom");
    try {
      const [hours, minutes] = customTime.split(":").map(Number);
      const date = new Date(customDate);
      date.setHours(hours, minutes, 0, 0);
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

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild disabled={disabled}>
        {trigger || (
          <Button
            variant="outline"
            size="sm"
            className="gap-2"
            disabled={disabled}
          >
            <ClockIcon className="w-4 h-4" />
            <span>{t("compose.sendLater.schedule")}</span>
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
                    <SendIcon className="w-4 h-4 text-brand-500" />
                  </div>
                  <div>
                    <h4 className="text-sm font-medium">
                      {t("compose.sendLater.scheduleSend")}
                    </h4>
                    <p className="text-xs text-muted-foreground">
                      To: {messagePayload.to.slice(0, 2).join(", ")}
                      {messagePayload.to.length > 2 &&
                        ` +${messagePayload.to.length - 2}`}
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
                  <CuteChevronRightIcon className="w-4 h-4 text-muted-foreground group-hover:text-foreground transition-colors" />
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
                    <CuteChevronRightIcon className="w-4 h-4 rotate-180" />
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
                    className="p-3 rounded-lg bg-brand-500/5 border border-brand-500/20"
                  >
                    <div className="text-xs text-brand-500 font-medium">
                      {t("compose.sendLater.sendAt")}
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
                  onClick={handleCustomSchedule}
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

// Hook for scheduling messages
export function useSendLater() {
  const scheduleMessage = React.useCallback(
    async (payload: ScheduledMessagePayload, scheduledAt: Date) => {
      const response = await fetch("/api/messages/scheduled", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...payload,
          scheduledAt: scheduledAt.toISOString(),
        }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to schedule message");
      }

      return response.json();
    },
    [],
  );

  const cancelScheduledMessage = React.useCallback(
    async (messageId: string) => {
      const response = await fetch(`/api/messages/scheduled/${messageId}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        throw new Error("Failed to cancel scheduled message");
      }

      return response.json();
    },
    [],
  );

  const getScheduledMessages = React.useCallback(async (status?: string) => {
    const params = new URLSearchParams();
    if (status) params.set("status", status);

    const response = await fetch(`/api/messages/scheduled?${params}`);
    if (!response.ok) {
      throw new Error("Failed to fetch scheduled messages");
    }

    return response.json();
  }, []);

  return { scheduleMessage, cancelScheduledMessage, getScheduledMessages };
}

// Scheduled Messages List Component
interface ScheduledMessagesListProps {
  className?: string;
}

export function ScheduledMessagesList({
  className,
}: ScheduledMessagesListProps) {
  const { t } = useTranslation();
  const [messages, setMessages] = React.useState<any[]>([]);
  const [loading, setLoading] = React.useState(true);
  const { getScheduledMessages, cancelScheduledMessage } = useSendLater();

  React.useEffect(() => {
    const fetchMessages = async () => {
      try {
        const data = await getScheduledMessages("PENDING");
        setMessages(data.messages || []);
      } catch (error) {
        console.error("Error fetching scheduled messages:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchMessages();
  }, [getScheduledMessages]);

  const handleCancel = async (id: string) => {
    try {
      await cancelScheduledMessage(id);
      setMessages(messages.filter((m) => m.id !== id));
    } catch (error) {
      console.error("Error cancelling message:", error);
    }
  };

  if (loading) {
    return (
      <div className={cn("flex items-center justify-center py-8", className)}>
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
          className="w-5 h-5 border-2 border-brand-500/30 border-t-brand-500 rounded-full"
        />
      </div>
    );
  }

  if (messages.length === 0) {
    return (
      <div className={cn("text-center py-8", className)}>
        <ClockIcon className="w-10 h-10 mx-auto text-muted-foreground/30 mb-3" />
        <p className="text-sm text-muted-foreground">
          {t("compose.sendLater.noScheduledMessages")}
        </p>
      </div>
    );
  }

  return (
    <div className={cn("space-y-2", className)}>
      {messages.map((message) => (
        <div
          key={message.id}
          className="p-3 rounded-lg border border-border/50 bg-card"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <ClockIcon className="w-4 h-4 text-brand-500 shrink-0" />
                <span className="text-sm font-medium">
                  {format(new Date(message.scheduledAt), "EEE, MMM d · h:mm a")}
                </span>
              </div>
              <p className="text-xs text-muted-foreground mt-1 truncate">
                To: {message.to.join(", ")}
              </p>
              {message.subject && (
                <p className="text-xs text-muted-foreground truncate">
                  {message.subject}
                </p>
              )}
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => handleCancel(message.id)}
              className="text-destructive hover:text-destructive hover:bg-destructive/10"
            >
              {t("compose.sendLater.cancelScheduledMessage")}
            </Button>
          </div>
        </div>
      ))}
    </div>
  );
}
