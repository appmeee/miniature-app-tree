"use client";

import { useState, useEffect, useCallback } from "react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  CuteLoaderIcon,
  CuteArrowRightIcon,
} from "@/components/icons/cute-icons";
import {
  CalendarIcon,
  SparkleCalendarIcon,
} from "@/components/icons/feature-icons";
import { format, differenceInMinutes } from "date-fns";
import { useTranslation } from "@/lib/i18n/context";

// ═══════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════

interface CalendarEvent {
  id: string;
  title: string;
  start: Date;
  end: Date;
  allDay?: boolean;
  location?: string;
  hangoutLink?: string;
  conferenceData?: { uri?: string };
  htmlLink?: string;
  colorId?: string;
}

interface CalendarPeekProps {
  onOpenFullCalendar?: () => void;
  className?: string;
}

// ═══════════════════════════════════════════════════════════════════════════
// HELPERS
// ═══════════════════════════════════════════════════════════════════════════

// Color palette for events (Google Calendar colors)
const eventColors: Record<string, string> = {
  "1": "#7986CB", // Lavender
  "2": "#33B679", // Sage
  "3": "#8E24AA", // Grape
  "4": "#E67C73", // Flamingo
  "5": "#F6BF26", // Banana
  "6": "#F4511E", // Tangerine
  "7": "#039BE5", // Peacock
  "8": "#616161", // Graphite
  "9": "#3F51B5", // Blueberry
  "10": "#0B8043", // Basil
  "11": "#D50000", // Tomato
  default: "#14B8A6", // Teal (our brand)
};

function getEventColor(colorId?: string): string {
  return eventColors[colorId || "default"] || eventColors.default;
}

function getEventStatus(
  event: CalendarEvent,
): "now" | "soon" | "later" | "past" {
  const now = new Date();
  const minutesUntil = differenceInMinutes(event.start, now);
  const minutesSinceEnd = differenceInMinutes(now, event.end);

  if (minutesSinceEnd > 0) return "past";
  if (minutesUntil <= 0 && minutesSinceEnd <= 0) return "now";
  if (minutesUntil <= 30) return "soon";
  return "later";
}

// ═══════════════════════════════════════════════════════════════════════════
// EVENT ITEM
// ═══════════════════════════════════════════════════════════════════════════

function EventItem({ event, index }: { event: CalendarEvent; index: number }) {
  const { t } = useTranslation();
  const status = getEventStatus(event);
  const hasConference = !!event.hangoutLink || !!event.conferenceData?.uri;
  const conferenceLink = event.hangoutLink || event.conferenceData?.uri;
  const color = getEventColor(event.colorId);
  const timeStr = event.allDay
    ? t("header.calendar.allDay")
    : format(event.start, "h:mm a");

  return (
    <motion.div
      initial={{ opacity: 0, x: -8 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: index * 0.05, duration: 0.2 }}
      className={cn(
        "group flex items-start gap-3 py-3 px-4",
        "border-b border-gray-100 dark:border-gray-800 last:border-b-0",
        status === "now" && "bg-brand-50/50 dark:bg-brand-950/30",
        status === "past" && "opacity-50",
      )}
    >
      {/* Time column */}
      <div className="flex items-center gap-2 w-20 flex-shrink-0">
        <span
          className={cn(
            "text-sm font-medium tabular-nums",
            status === "now"
              ? "text-brand-600 dark:text-brand-400"
              : "text-gray-600 dark:text-gray-400",
          )}
        >
          {timeStr}
        </span>
      </div>

      {/* Color dot + divider */}
      <div className="flex flex-col items-center pt-1.5">
        <div
          className="w-2.5 h-2.5 rounded-full flex-shrink-0"
          style={{ backgroundColor: color }}
        />
        <div className="w-px flex-1 bg-gray-200 dark:bg-gray-700 mt-1" />
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0 pt-0.5">
        <h4
          className={cn(
            "font-medium text-sm truncate",
            status === "now"
              ? "text-gray-900 dark:text-white"
              : "text-gray-700 dark:text-gray-200",
          )}
        >
          {event.title}
        </h4>

        {hasConference && (
          <a
            href={conferenceLink}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className={cn(
              "inline-flex items-center gap-1 text-sm mt-0.5",
              "text-brand-600 dark:text-brand-400 hover:text-brand-700 dark:hover:text-brand-300",
              "transition-colors",
            )}
          >
            {t("header.calendar.joinMeeting")}
            <CuteArrowRightIcon className="h-3 w-3" />
          </a>
        )}

        {!hasConference && event.location && (
          <span className="text-xs text-gray-600 dark:text-gray-400 truncate block mt-0.5">
            {event.location}
          </span>
        )}
      </div>
    </motion.div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// MAIN COMPONENT
// ═══════════════════════════════════════════════════════════════════════════

export function CalendarPeek({
  onOpenFullCalendar,
  className,
}: CalendarPeekProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchTodayEvents = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const now = new Date();
      const params = new URLSearchParams({
        view: "day",
        date: now.toISOString(),
        calendarId: "primary",
      });

      const response = await fetch(
        `/api/integrations/calendar/events?${params}`,
      );
      const data = await response.json();

      if (!response.ok) {
        setError(data.error || t("header.calendar.failedToLoad"));
        setEvents([]);
        return;
      }

      // Parse and filter to upcoming events
      const parsedEvents = data.events
        .map((event: CalendarEvent) => ({
          ...event,
          start: new Date(event.start),
          end: new Date(event.end),
        }))
        .filter((event: CalendarEvent) => {
          // Show events that haven't ended yet, or all-day events for today
          const now = new Date();
          return event.end > now || event.allDay;
        })
        .slice(0, 5); // Max 5 events

      setEvents(parsedEvents);
    } catch {
      setError(t("header.calendar.unableToConnect"));
      setEvents([]);
    } finally {
      setIsLoading(false);
    }
  }, [t]);

  useEffect(() => {
    if (open) {
      fetchTodayEvents();
    }
  }, [open, fetchTodayEvents]);

  // Date display
  const now = new Date();
  const dateDisplay = format(now, "MMM d");

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className={cn("hidden sm:flex h-9 w-9", className)}
          aria-label={t("header.calendar.viewCalendar")}
        >
          <CalendarIcon size={20} />
        </Button>
      </PopoverTrigger>

      <PopoverContent
        align="end"
        sideOffset={8}
        className={cn(
          "w-[340px] p-0 overflow-hidden",
          "bg-white dark:bg-gray-900",
          "border border-gray-200 dark:border-gray-800",
          "shadow-xl shadow-gray-200/50 dark:shadow-black/30",
          "rounded-xl",
        )}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: -10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
        >
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100 dark:border-gray-800">
            <h3 className="font-semibold text-gray-900 dark:text-white">
              {t("header.calendar.todaysSchedule")}
            </h3>
            <span className="text-sm text-gray-600 dark:text-gray-400">
              {dateDisplay}
            </span>
          </div>

          {/* Events list */}
          <div className="max-h-[300px] overflow-y-auto">
            {isLoading ? (
              <div className="flex items-center justify-center py-12">
                <CuteLoaderIcon className="h-6 w-6 animate-spin text-brand-500" />
              </div>
            ) : error ? (
              <div className="text-center py-10 px-4">
                <CalendarIcon
                  size={40}
                  className="text-gray-300 dark:text-gray-600 mx-auto mb-3"
                />
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  {error.includes("refresh token")
                    ? t("header.calendar.calendarNotConnected")
                    : error}
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-3 h-8 text-xs"
                  onClick={() => window.open("/settings/integrations", "_self")}
                >
                  {t("header.calendar.connectCalendar")}
                </Button>
              </div>
            ) : events.length === 0 ? (
              <div className="text-center py-10 px-4">
                <div className="w-14 h-14 rounded-full bg-brand-50 dark:bg-brand-950/50 flex items-center justify-center mx-auto mb-3">
                  <SparkleCalendarIcon
                    size={28}
                    className="text-brand-500 dark:text-brand-400"
                  />
                </div>
                <p className="text-sm font-medium text-gray-900 dark:text-white">
                  {t("header.calendar.allClear")}
                </p>
                <p className="text-xs text-gray-600 dark:text-gray-400 mt-1">
                  {t("header.calendar.noMoreEventsToday")}
                </p>
              </div>
            ) : (
              <div>
                {events.map((event, index) => (
                  <EventItem key={event.id} event={event} index={index} />
                ))}
              </div>
            )}
          </div>

          {/* Footer */}
          {onOpenFullCalendar && (
            <div className="px-4 py-3 border-t border-gray-100 dark:border-gray-800 bg-gray-50/50 dark:bg-gray-900/50">
              <button
                className={cn(
                  "w-full text-center text-sm font-medium",
                  "text-brand-600 dark:text-brand-400",
                  "hover:text-brand-700 dark:hover:text-brand-300",
                  "transition-colors",
                )}
                onClick={() => {
                  setOpen(false);
                  onOpenFullCalendar();
                }}
              >
                {t("header.calendar.viewFullCalendar")}
              </button>
            </div>
          )}
        </motion.div>
      </PopoverContent>
    </Popover>
  );
}
