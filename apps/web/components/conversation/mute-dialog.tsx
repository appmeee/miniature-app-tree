"use client";

import * as React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { format, addHours, addDays, addWeeks, addMonths } from "date-fns";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/lib/i18n";
import {
  CuteChevronRightIcon,
  CuteBellOffIcon,
  CuteClockIcon,
  CuteMoonIcon,
  CuteCalendarIcon,
  CuteInfinityIcon,
  CuteUserXIcon,
} from "@/components/icons";

// Mute preset option
interface MutePreset {
  id: string;
  label: string;
  sublabel: string;
  getTime: () => Date | null;
  icon: React.ReactNode;
}

export type MuteType = "THREAD" | "SENDER";

interface MuteDialogProps {
  conversationId: string;
  conversationTitle?: string;
  senderEmail?: string;
  senderName?: string;
  onMute: (mutedUntil: Date | null, muteType: MuteType) => Promise<void>;
  trigger?: React.ReactNode;
  side?: "top" | "bottom" | "left" | "right";
  align?: "start" | "center" | "end";
}

export function MuteDialog({
  conversationId,
  conversationTitle,
  senderEmail,
  senderName,
  onMute,
  trigger,
  side = "bottom",
  align = "end",
}: MuteDialogProps) {
  const { t } = useTranslation();
  const [open, setOpen] = React.useState(false);
  const [showCustom, setShowCustom] = React.useState(false);
  const [loading, setLoading] = React.useState<string | null>(null);
  const [customDate, setCustomDate] = React.useState("");
  const [customTime, setCustomTime] = React.useState("09:00");
  const [muteType, setMuteType] = React.useState<MuteType>("THREAD");

  // Generate mute presets with translations
  const presets = React.useMemo(() => {
    const now = new Date();
    return [
      {
        id: "1h",
        label: t("conversation.muteDialog.for1Hour"),
        sublabel: t("conversation.muteDialog.until1Hour", {
          time: format(addHours(now, 1), "h:mm a"),
        }),
        getTime: () => addHours(new Date(), 1),
        icon: <CuteClockIcon className="w-4 h-4" />,
      },
      {
        id: "8h",
        label: t("conversation.muteDialog.for8Hours"),
        sublabel: t("conversation.muteDialog.until8Hours", {
          time: format(addHours(now, 8), "h:mm a"),
        }),
        getTime: () => addHours(new Date(), 8),
        icon: <CuteMoonIcon className="w-4 h-4" />,
      },
      {
        id: "24h",
        label: t("conversation.muteDialog.for24Hours"),
        sublabel: t("conversation.muteDialog.until24Hours", {
          time: format(addDays(now, 1), "EEE h:mm a"),
        }),
        getTime: () => addDays(new Date(), 1),
        icon: <CuteClockIcon className="w-4 h-4" />,
      },
      {
        id: "1w",
        label: t("conversation.muteDialog.for1Week"),
        sublabel: t("conversation.muteDialog.until1Week", {
          date: format(addWeeks(now, 1), "EEE, MMM d"),
        }),
        getTime: () => addWeeks(new Date(), 1),
        icon: <CuteCalendarIcon className="w-4 h-4" />,
      },
      {
        id: "1m",
        label: t("conversation.muteDialog.for1Month"),
        sublabel: t("conversation.muteDialog.until1Month", {
          date: format(addMonths(now, 1), "MMM d"),
        }),
        getTime: () => addMonths(new Date(), 1),
        icon: <CuteCalendarIcon className="w-4 h-4" />,
      },
      {
        id: "forever",
        label: t("conversation.muteDialog.forever"),
        sublabel: t("conversation.muteDialog.untilUnmute"),
        getTime: () => null,
        icon: <CuteInfinityIcon className="w-4 h-4" />,
      },
    ];
  }, [open, t]);

  const handleMute = async (preset: MutePreset) => {
    setLoading(preset.id);
    try {
      await onMute(preset.getTime(), muteType);
      setOpen(false);
    } catch (error) {
      console.error("Mute failed:", error);
    } finally {
      setLoading(null);
    }
  };

  const handleCustomMute = async () => {
    if (!customDate || !customTime) return;
    setLoading("custom");
    try {
      const [hours, minutes] = customTime.split(":").map(Number);
      const date = new Date(customDate);
      date.setHours(hours, minutes, 0, 0);
      await onMute(date, muteType);
      setOpen(false);
      setShowCustom(false);
    } catch (error) {
      console.error("Custom mute failed:", error);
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
      setMuteType("THREAD");
    }
  }, [open]);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        {trigger || (
          <Button variant="ghost" size="sm" className="gap-2">
            <CuteBellOffIcon className="w-4 h-4" />
            <span>{t("conversation.muteDialog.mute")}</span>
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
                  <div className="p-1.5 rounded-lg bg-orange-500/10">
                    <CuteBellOffIcon className="w-4 h-4 text-orange-500" />
                  </div>
                  <div>
                    <h4 className="text-sm font-medium">
                      {t("conversation.muteDialog.mute")}
                    </h4>
                    {conversationTitle && (
                      <p className="text-xs text-muted-foreground truncate max-w-[200px]">
                        {conversationTitle}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* Mute Type Toggle */}
              {senderEmail && (
                <div className="px-4 py-3 border-b border-border/50">
                  <div className="flex gap-2">
                    <button
                      onClick={() => setMuteType("THREAD")}
                      className={cn(
                        "flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-lg",
                        "text-sm font-medium transition-all",
                        muteType === "THREAD"
                          ? "bg-orange-500/10 text-orange-600 border border-orange-500/30"
                          : "bg-muted/50 text-muted-foreground hover:bg-muted",
                      )}
                    >
                      <CuteBellOffIcon className="w-4 h-4" />
                      {t("conversation.muteDialog.thread")}
                    </button>
                    <button
                      onClick={() => setMuteType("SENDER")}
                      className={cn(
                        "flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-lg",
                        "text-sm font-medium transition-all",
                        muteType === "SENDER"
                          ? "bg-orange-500/10 text-orange-600 border border-orange-500/30"
                          : "bg-muted/50 text-muted-foreground hover:bg-muted",
                      )}
                    >
                      <CuteUserXIcon className="w-4 h-4" />
                      {t("conversation.muteDialog.sender")}
                    </button>
                  </div>
                  {muteType === "SENDER" && (
                    <p className="mt-2 text-xs text-muted-foreground">
                      {t("conversation.muteDialog.muteAllFrom", {
                        name: senderName || senderEmail || "",
                      })}
                    </p>
                  )}
                </div>
              )}

              {/* Preset Options */}
              <div className="p-2">
                {presets.map((preset, index) => (
                  <motion.button
                    key={preset.id}
                    initial={{ opacity: 0, y: 5 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.03, duration: 0.15 }}
                    onClick={() => handleMute(preset)}
                    disabled={loading !== null}
                    className={cn(
                      "w-full flex items-center gap-3 px-3 py-2.5 rounded-lg",
                      "text-left transition-all duration-150",
                      "hover:bg-accent/50 active:scale-[0.98]",
                      "focus:outline-none focus:ring-2 focus:ring-orange-500/30",
                      "disabled:opacity-50 disabled:pointer-events-none",
                      "group",
                    )}
                  >
                    <div
                      className={cn(
                        "p-2 rounded-lg transition-colors",
                        "bg-muted/50 group-hover:bg-orange-500/10",
                        "text-muted-foreground group-hover:text-orange-500",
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
                        className="w-4 h-4 border-2 border-orange-500/30 border-t-orange-500 rounded-full"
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
                  transition={{ delay: 0.18, duration: 0.15 }}
                  onClick={() => setShowCustom(true)}
                  className={cn(
                    "w-full flex items-center gap-3 px-3 py-2.5 rounded-lg",
                    "text-left transition-all duration-150",
                    "hover:bg-accent/50 active:scale-[0.98]",
                    "focus:outline-none focus:ring-2 focus:ring-orange-500/30",
                    "group",
                  )}
                >
                  <div className="p-2 rounded-lg bg-muted/50 group-hover:bg-accent text-muted-foreground">
                    <CuteCalendarIcon className="w-4 h-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium">
                      {t("conversation.muteDialog.pickDateTime")}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {t("conversation.muteDialog.chooseCustomTime")}
                    </div>
                  </div>
                  <CuteChevronRightIcon className="w-4 h-4 text-muted-foreground group-hover:text-foreground transition-colors" />
                </motion.button>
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
                    {t("conversation.muteDialog.pickDateTime")}
                  </h4>
                </div>
              </div>

              {/* Custom Form */}
              <div className="p-4 space-y-4">
                <div>
                  <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                    {t("conversation.muteDialog.date")}
                  </label>
                  <input
                    type="date"
                    value={customDate}
                    onChange={(e) => setCustomDate(e.target.value)}
                    min={format(new Date(), "yyyy-MM-dd")}
                    className={cn(
                      "mt-1.5 w-full px-3 py-2 rounded-lg",
                      "bg-muted/50 border border-border/50",
                      "text-sm focus:outline-none focus:ring-2 focus:ring-orange-500/30",
                      "transition-colors",
                    )}
                  />
                </div>

                <div>
                  <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                    {t("conversation.muteDialog.time")}
                  </label>
                  <input
                    type="time"
                    value={customTime}
                    onChange={(e) => setCustomTime(e.target.value)}
                    className={cn(
                      "mt-1.5 w-full px-3 py-2 rounded-lg",
                      "bg-muted/50 border border-border/50",
                      "text-sm focus:outline-none focus:ring-2 focus:ring-orange-500/30",
                      "transition-colors",
                    )}
                  />
                </div>

                {/* Preview */}
                {customDate && customTime && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    className="p-3 rounded-lg bg-orange-500/5 border border-orange-500/20"
                  >
                    <div className="text-xs text-orange-500 font-medium">
                      {t("conversation.muteDialog.muteUntil")}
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
                  onClick={handleCustomMute}
                  disabled={!customDate || !customTime || loading === "custom"}
                  className="w-full bg-orange-500 hover:bg-orange-600"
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
                      <CuteBellOffIcon className="w-4 h-4 mr-2" />
                      {muteType === "SENDER"
                        ? t("conversation.muteDialog.muteSender")
                        : t("conversation.muteDialog.muteThread")}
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

// Hook for muting/unmuting conversations
export function useMute() {
  const mute = React.useCallback(
    async (
      conversationId: string,
      mutedUntil: Date | null,
      muteType: MuteType = "THREAD",
    ) => {
      const body: Record<string, unknown> = { muteType };

      if (mutedUntil === null) {
        body.preset = "forever";
      } else {
        body.mutedUntil = mutedUntil.toISOString();
      }

      const response = await fetch(
        `/api/conversations/${conversationId}/mute`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        },
      );

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to mute conversation");
      }

      return response.json();
    },
    [],
  );

  const unmute = React.useCallback(async (conversationId: string) => {
    const response = await fetch(`/api/conversations/${conversationId}/mute`, {
      method: "DELETE",
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || "Failed to unmute conversation");
    }

    return response.json();
  }, []);

  const getMuteStatus = React.useCallback(async (conversationId: string) => {
    const response = await fetch(`/api/conversations/${conversationId}/mute`);

    if (!response.ok) {
      throw new Error("Failed to get mute status");
    }

    return response.json();
  }, []);

  const getMutedConversations = React.useCallback(async () => {
    const response = await fetch("/api/conversations/muted");

    if (!response.ok) {
      throw new Error("Failed to get muted conversations");
    }

    return response.json();
  }, []);

  const unmuteSender = React.useCallback(async (senderEmail: string) => {
    const response = await fetch("/api/conversations/muted", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ senderEmail }),
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || "Failed to unmute sender");
    }

    return response.json();
  }, []);

  return { mute, unmute, getMuteStatus, getMutedConversations, unmuteSender };
}
