"use client";

import * as React from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  format,
  addDays,
  startOfWeek,
  isWithinInterval,
  isBefore,
  startOfDay,
} from "date-fns";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/lib/i18n/context";
import {
  type TimeSlot,
  type DayAvailability,
  type AvailabilitySelection,
  formatAvailabilityText,
  getTimezoneOptions,
  detectUserTimezone,
  formatTimeSlot,
} from "@/lib/calendar/availability";
import {
  CuteCalendarIcon,
  CuteChevronLeftIcon,
  CuteChevronRightIcon,
  CuteCheckIcon,
  CuteCopyIcon,
  CuteLinkIcon,
  CuteLoaderIcon,
} from "@/components/icons";

// ═══════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════

interface ShareAvailabilityProps {
  /** Callback when availability text is generated */
  onInsert?: (text: string, html?: string) => void;
  /** Callback when a share link is created */
  onShareLinkCreated?: (url: string) => void;
  /** Trigger element for the popover */
  trigger?: React.ReactNode;
  /** Popover positioning */
  side?: "top" | "bottom" | "left" | "right";
  align?: "start" | "center" | "end";
  /** Disabled state */
  disabled?: boolean;
  /** Custom class name */
  className?: string;
}

type ViewMode = "calendar" | "slots" | "preview";

// ═══════════════════════════════════════════════════════════════════════════
// COMPONENT
// ═══════════════════════════════════════════════════════════════════════════

export function ShareAvailability({
  onInsert,
  onShareLinkCreated,
  trigger,
  side = "top",
  align = "end",
  disabled = false,
  className,
}: ShareAvailabilityProps) {
  const { t } = useTranslation();
  const [open, setOpen] = React.useState(false);
  const [viewMode, setViewMode] = React.useState<ViewMode>("calendar");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  // Calendar state
  const [currentWeekStart, setCurrentWeekStart] = React.useState(() =>
    startOfWeek(new Date(), { weekStartsOn: 1 }),
  );
  const [availability, setAvailability] = React.useState<DayAvailability[]>([]);
  const [selectedSlots, setSelectedSlots] = React.useState<TimeSlot[]>([]);

  // Settings
  const [timezone, setTimezone] = React.useState(() => detectUserTimezone());
  const [meetingTitle, setMeetingTitle] = React.useState("");
  const [generateLink, setGenerateLink] = React.useState(false);

  // Working hours from user preferences (fetched on open)
  const [workingHoursStart, setWorkingHoursStart] = React.useState(9);
  const [workingHoursEnd, setWorkingHoursEnd] = React.useState(17);
  const [workingDays, setWorkingDays] = React.useState<number[]>([1, 2, 3, 4, 5]);
  const [prefsLoaded, setPrefsLoaded] = React.useState(false);

  // Helper for O(1) slot lookup - creates unique key from slot timestamps
  const slotKey = (slot: TimeSlot): string =>
    `${slot.start.getTime()}-${slot.end.getTime()}`;
  const selectedSlotKeys = React.useMemo(
    () => new Set(selectedSlots.map(slotKey)),
    [selectedSlots],
  );

  // Fetch user preferences (working hours) when popover opens
  React.useEffect(() => {
    if (!open || prefsLoaded) return;

    (async () => {
      try {
        const res = await fetch("/api/preferences", { credentials: "include" });
        if (!res.ok) return;
        const { preferences } = await res.json();
        if (preferences?.workingHoursStart != null) setWorkingHoursStart(preferences.workingHoursStart);
        if (preferences?.workingHoursEnd != null) setWorkingHoursEnd(preferences.workingHoursEnd);
        if (preferences?.workingDays?.length) setWorkingDays(preferences.workingDays);
        if (preferences?.timezone) setTimezone(preferences.timezone);
      } catch {
        // use defaults
      } finally {
        setPrefsLoaded(true);
      }
    })();
  }, [open, prefsLoaded]);

  // Fetch availability when popover opens or week/preferences change
  React.useEffect(() => {
    if (!open || !prefsLoaded) return;

    const fetchAvailability = async () => {
      setLoading(true);
      setError(null);

      try {
        const timeMin = currentWeekStart;
        const timeMax = addDays(currentWeekStart, 14); // 2 weeks

        const response = await fetch(
          `/api/integrations/calendar/availability?timeMin=${timeMin.toISOString()}&timeMax=${timeMax.toISOString()}`,
        );

        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.error || "Failed to fetch availability");
        }

        const data = await response.json();

        // Process the free/busy data to get available slots
        const freeBusy = data.freeBusy as Record<
          string,
          Array<{ start: string; end: string }>
        >;
        const busyPeriods: Array<{ start: Date; end: Date }> = [];

        for (const periods of Object.values(freeBusy)) {
          for (const period of periods) {
            busyPeriods.push({
              start: new Date(period.start),
              end: new Date(period.end),
            });
          }
        }

        // Generate availability for each day using a wider window (8am-8pm)
        // and include all days of the week so users with non-standard
        // schedules can still share their availability
        const days: DayAvailability[] = [];
        let currentDate = new Date(currentWeekStart);
        const endDate = timeMax;

        while (currentDate < endDate) {
          const slots = findAvailableSlots(currentDate, busyPeriods);

          if (slots.length > 0) {
            days.push({ date: new Date(currentDate), slots });
          }
          currentDate = addDays(currentDate, 1);
        }

        setAvailability(days);
      } catch (err) {
        console.error("Error fetching availability:", err);
        setError(
          err instanceof Error
            ? err.message
            : t("compose.shareAvailability.errors.failedToLoad"),
        );
      } finally {
        setLoading(false);
      }
    };

    fetchAvailability();
  }, [open, currentWeekStart, prefsLoaded, workingHoursStart, workingHoursEnd, workingDays]);

  // Find available slots for a given day, broken into 1-hour blocks
  const findAvailableSlots = (
    date: Date,
    busyPeriods: Array<{ start: Date; end: Date }>,
  ): TimeSlot[] => {
    // Skip non-working days
    if (!workingDays.includes(date.getDay())) return [];

    const dayStart = new Date(date);
    dayStart.setHours(workingHoursStart, 0, 0, 0);
    const dayEnd = new Date(date);
    dayEnd.setHours(workingHoursEnd, 0, 0, 0);

    // Skip past days
    const now = new Date();
    if (dayEnd <= now) return [];

    // Sort and merge busy periods
    const sorted = [...busyPeriods]
      .filter((p) => p.start < dayEnd && p.end > dayStart)
      .sort((a, b) => a.start.getTime() - b.start.getTime());
    const merged: Array<{ start: Date; end: Date }> = [];

    for (const period of sorted) {
      const last = merged[merged.length - 1];
      if (last && period.start <= last.end) {
        last.end = new Date(Math.max(last.end.getTime(), period.end.getTime()));
      } else {
        merged.push({ ...period });
      }
    }

    // Build 1-hour blocks, skipping busy periods
    const slots: TimeSlot[] = [];
    const BLOCK_MS = 60 * 60 * 1000; // 1 hour

    for (
      let blockStart = dayStart.getTime();
      blockStart < dayEnd.getTime();
      blockStart += BLOCK_MS
    ) {
      const blockEnd = blockStart + BLOCK_MS;
      const start = new Date(blockStart);
      const end = new Date(blockEnd);

      // Skip blocks in the past
      if (end <= now) continue;

      // Skip blocks that overlap with busy periods
      const isBusy = merged.some(
        (busy) => busy.start.getTime() < blockEnd && busy.end.getTime() > blockStart,
      );
      if (isBusy) continue;

      slots.push({ start, end });
    }

    return slots;
  };

  // Toggle slot selection - O(1) lookup using Set
  const toggleSlot = (slot: TimeSlot) => {
    const key = slotKey(slot);
    const isSelected = selectedSlotKeys.has(key);
    setSelectedSlots(
      isSelected
        ? selectedSlots.filter((s) => slotKey(s) !== key)
        : [...selectedSlots, slot],
    );
  };

  // Check if a slot is selected - O(1) lookup using Set
  const isSlotSelected = (slot: TimeSlot): boolean => {
    return selectedSlotKeys.has(slotKey(slot));
  };

  // Navigate weeks
  const goToPreviousWeek = () => {
    const newStart = addDays(currentWeekStart, -7);
    if (!isBefore(newStart, startOfDay(new Date()))) {
      setCurrentWeekStart(newStart);
    }
  };

  const goToNextWeek = () => {
    setCurrentWeekStart(addDays(currentWeekStart, 7));
  };

  // Generate and insert availability text
  const handleInsert = async () => {
    if (selectedSlots.length === 0) return;

    setLoading(true);
    setError(null);

    try {
      const selection: AvailabilitySelection = {
        slots: selectedSlots,
        timezone,
        meetingTitle: meetingTitle || undefined,
      };

      let url: string | undefined;

      if (generateLink) {
        // Create share link via API
        const response = await fetch("/api/calendar/availability", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            selection,
            expiresInDays: 7,
          }),
        });

        if (!response.ok) {
          const errorData = await response.json();
          const errorMsg =
            typeof errorData.error === "string"
              ? errorData.error
              : Array.isArray(errorData.error)
                ? errorData.error
                    .map((e: { message?: string }) => e.message)
                    .join(", ")
                : "Failed to create share link";
          throw new Error(errorMsg);
        }

        const data = await response.json();
        url = data.shareUrl as string;
        onShareLinkCreated?.(url);
      }

      const text = formatAvailabilityText(selection, {
        includeLink: generateLink,
        shareUrl: url,
        meetingTitle: meetingTitle || undefined,
      });

      onInsert?.(text);
      setOpen(false);

      // Reset state
      setSelectedSlots([]);
      setMeetingTitle("");
      setViewMode("calendar");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t("compose.shareAvailability.errors.failedToGenerate"),
      );
    } finally {
      setLoading(false);
    }
  };

  // Copy text to clipboard
  const handleCopy = async () => {
    const selection: AvailabilitySelection = {
      slots: selectedSlots,
      timezone,
      meetingTitle: meetingTitle || undefined,
    };

    const text = formatAvailabilityText(selection, {
      includeLink: false,
    });

    await navigator.clipboard.writeText(text);
  };

  // Track whether user changed working hours so we persist on close
  const initialPrefsRef = React.useRef<{ start: number; end: number; days: number[] } | null>(null);
  React.useEffect(() => {
    if (prefsLoaded && !initialPrefsRef.current) {
      initialPrefsRef.current = { start: workingHoursStart, end: workingHoursEnd, days: workingDays };
    }
  }, [prefsLoaded, workingHoursStart, workingHoursEnd, workingDays]);

  // Reset state when closing; persist working hours if changed
  React.useEffect(() => {
    if (!open) {
      const initial = initialPrefsRef.current;
      if (
        initial &&
        (initial.start !== workingHoursStart ||
          initial.end !== workingHoursEnd ||
          JSON.stringify(initial.days.sort()) !== JSON.stringify([...workingDays].sort()))
      ) {
        fetch("/api/preferences", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ workingHoursStart, workingHoursEnd, workingDays }),
        }).catch(() => {});
        initialPrefsRef.current = { start: workingHoursStart, end: workingHoursEnd, days: workingDays };
      }
      setTimeout(() => {
        setViewMode("calendar");
        setError(null);
      }, 150);
    }
  }, [open, workingHoursStart, workingHoursEnd, workingDays]);

  // Group availability by week for display (filter out past days)
  const today = startOfDay(new Date());
  const daysInView = availability.filter(
    (day) =>
      isWithinInterval(day.date, {
        start: currentWeekStart,
        end: addDays(currentWeekStart, 13),
      }) && !isBefore(day.date, today),
  );

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild disabled={disabled}>
        {trigger || (
          <Button
            variant="outline"
            size="sm"
            className={cn("gap-2", className)}
            disabled={disabled}
          >
            <CuteCalendarIcon className="w-4 h-4" />
            <span>{t("compose.shareAvailability.title")}</span>
          </Button>
        )}
      </PopoverTrigger>

      <PopoverContent
        side={side}
        align={align}
        className={cn(
          "w-[400px] p-0 overflow-hidden z-[10001]",
          "bg-gradient-to-b from-popover to-popover/95",
          "border-border/50 shadow-xl shadow-black/20",
          "backdrop-blur-xl",
        )}
      >
        <AnimatePresence mode="wait">
          {/* Calendar View */}
          {viewMode === "calendar" && (
            <motion.div
              key="calendar"
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -10 }}
              transition={{ duration: 0.15, ease: "easeOut" }}
            >
              {/* Header */}
              <div className="px-4 py-3 border-b border-border/50">
                <div className="flex items-center gap-2">
                  <div className="p-1.5 rounded-lg bg-brand-500/10">
                    <CuteCalendarIcon className="w-4 h-4 text-brand-500" />
                  </div>
                  <div>
                    <h4 className="text-sm font-medium">
                      {t("compose.shareAvailability.title")}
                    </h4>
                    <p className="text-xs text-muted-foreground">
                      {t("compose.shareAvailability.subtitle")}
                    </p>
                  </div>
                </div>
              </div>

              {/* Working Hours Bar */}
              <div className="px-4 py-2 border-b border-border/50 flex items-center gap-2 text-xs text-muted-foreground">
                <span className="shrink-0">Hours:</span>
                <select
                  value={workingHoursStart}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setWorkingHoursStart(val);
                    setPrefsLoaded(true);
                  }}
                  className="bg-muted/50 border border-border/50 rounded px-1.5 py-0.5 text-xs"
                >
                  {Array.from({ length: 24 }, (_, i) => (
                    <option key={i} value={i}>
                      {i === 0 ? "12am" : i < 12 ? `${i}am` : i === 12 ? "12pm" : `${i - 12}pm`}
                    </option>
                  ))}
                </select>
                <span>to</span>
                <select
                  value={workingHoursEnd}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setWorkingHoursEnd(val);
                    setPrefsLoaded(true);
                  }}
                  className="bg-muted/50 border border-border/50 rounded px-1.5 py-0.5 text-xs"
                >
                  {Array.from({ length: 24 }, (_, i) => i + 1).map((h) => (
                    <option key={h} value={h}>
                      {h === 24 ? "12am" : h < 12 ? `${h}am` : h === 12 ? "12pm" : `${h - 12}pm`}
                    </option>
                  ))}
                </select>
                <div className="ml-auto flex gap-0.5">
                  {["S", "M", "T", "W", "T", "F", "S"].map((label, idx) => (
                    <button
                      key={idx}
                      onClick={() => {
                        setWorkingDays((prev) =>
                          prev.includes(idx) ? prev.filter((d) => d !== idx) : [...prev, idx],
                        );
                        setPrefsLoaded(true);
                      }}
                      className={cn(
                        "w-5 h-5 rounded text-[10px] font-medium transition-colors",
                        workingDays.includes(idx)
                          ? "bg-brand-500 text-white"
                          : "bg-muted/50 text-muted-foreground hover:bg-accent",
                      )}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Week Navigation */}
              <div className="px-4 py-2 border-b border-border/50 flex items-center justify-between">
                <button
                  onClick={goToPreviousWeek}
                  disabled={isBefore(
                    addDays(currentWeekStart, -7),
                    startOfDay(new Date()),
                  )}
                  className={cn(
                    "p-1.5 rounded-lg transition-colors",
                    "hover:bg-accent disabled:opacity-50 disabled:cursor-not-allowed",
                  )}
                >
                  <CuteChevronLeftIcon className="w-4 h-4" />
                </button>
                <span className="text-sm font-medium">
                  {format(currentWeekStart, "MMM d")} -{" "}
                  {format(addDays(currentWeekStart, 13), "MMM d, yyyy")}
                </span>
                <button
                  onClick={goToNextWeek}
                  className="p-1.5 rounded-lg hover:bg-accent transition-colors"
                >
                  <CuteChevronRightIcon className="w-4 h-4" />
                </button>
              </div>

              {/* Error State */}
              {error && (
                <div className="px-4 py-3 bg-destructive/10 border-b border-destructive/20">
                  <p className="text-sm text-destructive">{error}</p>
                </div>
              )}

              {/* Loading State */}
              {loading && (
                <div className="flex items-center justify-center py-12">
                  <CuteLoaderIcon className="w-6 h-6" />
                </div>
              )}

              {/* Availability Grid */}
              {!loading && !error && (
                <div className="max-h-[300px] overflow-y-auto">
                  {daysInView.length === 0 ? (
                    <div className="px-4 py-8 text-center">
                      <CuteCalendarIcon className="w-10 h-10 mx-auto text-muted-foreground/30 mb-3" />
                      <p className="text-sm text-muted-foreground">
                        {t("compose.shareAvailability.noAvailability")}
                      </p>
                      <p className="text-xs text-muted-foreground mt-1">
                        {t("compose.shareAvailability.connectCalendar")}
                      </p>
                    </div>
                  ) : (
                    <div className="p-2 space-y-2">
                      {daysInView.map((day) => (
                        <div
                          key={day.date.toISOString()}
                          className="p-3 rounded-lg bg-muted/30 border border-border/30"
                        >
                          <div className="text-sm font-medium mb-2">
                            {format(day.date, "EEEE, MMM d")}
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {day.slots.map((slot, idx) => {
                              const selected = isSlotSelected(slot);
                              return (
                                <button
                                  key={idx}
                                  onClick={() => toggleSlot(slot)}
                                  className={cn(
                                    "px-2.5 py-1.5 rounded-md text-xs font-medium transition-all",
                                    "border",
                                    selected
                                      ? "bg-brand-500 text-white border-brand-500"
                                      : "bg-background border-border hover:border-brand-500/50 hover:bg-brand-500/5",
                                  )}
                                >
                                  {formatTimeSlot(slot, timezone)}
                                  {selected && (
                                    <CuteCheckIcon className="w-3 h-3 ml-1 inline" />
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Footer */}
              <div className="px-4 py-3 border-t border-border/50 bg-muted/30 space-y-3">
                {/* Selected Count */}
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>
                    {selectedSlots.length === 1
                      ? t("compose.shareAvailability.slotsSelected", {
                          count: selectedSlots.length,
                        })
                      : t("compose.shareAvailability.slotsSelectedPlural", {
                          count: selectedSlots.length,
                        })}
                  </span>
                  {selectedSlots.length > 0 && (
                    <button
                      onClick={() => setSelectedSlots([])}
                      className="text-brand-500 hover:underline"
                    >
                      {t("compose.shareAvailability.clearAll")}
                    </button>
                  )}
                </div>

                {/* Action Button */}
                <Button
                  onClick={() => setViewMode("slots")}
                  disabled={selectedSlots.length === 0}
                  className="w-full"
                >
                  {t("compose.shareAvailability.continue")}
                  <CuteChevronRightIcon className="w-4 h-4 ml-2" />
                </Button>
              </div>
            </motion.div>
          )}

          {/* Slots Configuration View */}
          {viewMode === "slots" && (
            <motion.div
              key="slots"
              initial={{ opacity: 0, x: 10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 10 }}
              transition={{ duration: 0.15, ease: "easeOut" }}
            >
              {/* Header */}
              <div className="px-4 py-3 border-b border-border/50">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setViewMode("calendar")}
                    className="p-1 rounded hover:bg-accent transition-colors"
                  >
                    <CuteChevronLeftIcon className="w-4 h-4" />
                  </button>
                  <h4 className="text-sm font-medium">
                    {t("compose.shareAvailability.configureAvailability")}
                  </h4>
                </div>
              </div>

              <div className="p-4 space-y-4">
                {/* Meeting Title (Optional) */}
                <div>
                  <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                    {t("compose.shareAvailability.meetingPurpose")}
                  </label>
                  <input
                    type="text"
                    value={meetingTitle}
                    onChange={(e) => setMeetingTitle(e.target.value)}
                    placeholder={t(
                      "compose.shareAvailability.meetingPurposePlaceholder",
                    )}
                    className={cn(
                      "mt-1.5 w-full px-3 py-2 rounded-lg",
                      "bg-muted/50 border border-border/50",
                      "text-sm placeholder:text-muted-foreground/50",
                      "focus:outline-none focus:ring-2 focus:ring-brand-500/30",
                    )}
                  />
                </div>

                {/* Timezone Selector */}
                <div>
                  <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                    {t("compose.shareAvailability.timezone")}
                  </label>
                  <select
                    value={timezone}
                    onChange={(e) => setTimezone(e.target.value)}
                    className={cn(
                      "mt-1.5 w-full px-3 py-2 rounded-lg",
                      "bg-muted/50 border border-border/50",
                      "text-sm",
                      "focus:outline-none focus:ring-2 focus:ring-brand-500/30",
                    )}
                  >
                    {getTimezoneOptions().map((tz) => (
                      <option key={tz.value} value={tz.value}>
                        {tz.label}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Generate Link Toggle */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <CuteLinkIcon className="w-4 h-4 text-muted-foreground" />
                    <span className="text-sm">
                      {t("compose.shareAvailability.generateLink")}
                    </span>
                  </div>
                  <button
                    onClick={() => setGenerateLink(!generateLink)}
                    className={cn(
                      "relative w-11 h-6 rounded-full transition-colors",
                      generateLink ? "bg-brand-500" : "bg-muted",
                    )}
                  >
                    <motion.div
                      className="absolute top-1 left-1 w-4 h-4 rounded-full bg-white shadow-sm"
                      animate={{ x: generateLink ? 20 : 0 }}
                      transition={{
                        type: "spring",
                        stiffness: 500,
                        damping: 30,
                      }}
                    />
                  </button>
                </div>

                {generateLink && (
                  <p className="text-xs text-muted-foreground pl-6">
                    {t("compose.shareAvailability.linkDescription")}
                  </p>
                )}

                {/* Selected Slots Summary */}
                <div className="p-3 rounded-lg bg-muted/30 border border-border/30">
                  <div className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-2">
                    {t("compose.shareAvailability.selectedTimes")}
                  </div>
                  <div className="space-y-1 max-h-[100px] overflow-y-auto">
                    {selectedSlots
                      .sort((a, b) => a.start.getTime() - b.start.getTime())
                      .map((slot, idx) => (
                        <div
                          key={idx}
                          className="flex items-center justify-between text-sm"
                        >
                          <span>{format(slot.start, "EEE, MMM d")}</span>
                          <span className="text-muted-foreground">
                            {formatTimeSlot(slot, timezone)}
                          </span>
                        </div>
                      ))}
                  </div>
                </div>
              </div>

              {/* Footer */}
              <div className="px-4 py-3 border-t border-border/50 bg-muted/30 flex gap-2">
                <Button
                  variant="outline"
                  onClick={handleCopy}
                  className="flex-1"
                >
                  <CuteCopyIcon className="w-4 h-4 mr-2" />
                  {t("compose.shareAvailability.copyText")}
                </Button>
                <Button
                  onClick={handleInsert}
                  disabled={loading}
                  className="flex-1"
                >
                  {loading ? (
                    <CuteLoaderIcon className="w-4 h-4" />
                  ) : (
                    <>
                      {t("compose.shareAvailability.insert")}
                      <CuteCheckIcon className="w-4 h-4 ml-2" />
                    </>
                  )}
                </Button>
              </div>

              {/* Error */}
              {error && (
                <div className="px-4 py-2 bg-destructive/10 border-t border-destructive/20">
                  <p className="text-xs text-destructive">{error}</p>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </PopoverContent>
    </Popover>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// HOOK FOR PROGRAMMATIC USE
// ═══════════════════════════════════════════════════════════════════════════

export function useShareAvailability() {
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const createShareLink = React.useCallback(
    async (selection: AvailabilitySelection, expiresInDays = 7) => {
      setLoading(true);
      setError(null);

      try {
        const response = await fetch("/api/calendar/availability", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            selection,
            expiresInDays,
          }),
        });

        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.error || "Failed to create share link");
        }

        const data = await response.json();
        return {
          shareUrl: data.shareUrl as string,
          shareId: data.id as string,
          expiresAt: new Date(data.expiresAt),
        };
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "Failed to create share link";
        setError(message);
        throw err;
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  const getAvailabilityText = React.useCallback(
    (selection: AvailabilitySelection, options?: { shareUrl?: string }) => {
      return formatAvailabilityText(selection, {
        includeLink: !!options?.shareUrl,
        shareUrl: options?.shareUrl,
      });
    },
    [],
  );

  return {
    createShareLink,
    getAvailabilityText,
    loading,
    error,
  };
}
