"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  CuteCalendarIcon,
  CuteClockIcon,
  CuteMapPinIcon,
  CuteVideoIcon,
  CuteExternalLinkIcon,
  CuteChevronLeftIcon,
  CuteChevronRightIcon,
  CuteLoaderIcon,
  CuteSparklesIcon,
  CuteXIcon,
} from "@/components/icons/cute-icons";
import { CalendarIcon } from "@/components/icons/feature-icons";
import {
  format,
  differenceInMinutes,
  startOfWeek,
  endOfWeek,
  addDays,
  addWeeks,
  subWeeks,
  isSameDay,
  isToday,
} from "date-fns";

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
}

interface CalendarModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialView?: "day" | "week";
  onCreateEvent?: () => void;
}

// ═══════════════════════════════════════════════════════════════════════════
// HELPERS
// ═══════════════════════════════════════════════════════════════════════════

function formatEventTime(event: CalendarEvent): string {
  if (event.allDay) return "All day";
  return `${format(event.start, "h:mm a")} - ${format(event.end, "h:mm a")}`;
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

function EventItem({
  event,
  index,
  onSelect,
}: {
  event: CalendarEvent;
  index: number;
  onSelect?: () => void;
}) {
  const status = getEventStatus(event);
  const hasConference = !!event.hangoutLink || !!event.conferenceData?.uri;
  const conferenceLink = event.hangoutLink || event.conferenceData?.uri;
  const itemRef = useRef<HTMLButtonElement>(null);

  return (
    <motion.button
      ref={itemRef}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.03, duration: 0.2 }}
      onClick={onSelect}
      className={cn(
        "w-full group relative p-4 rounded-xl transition-all duration-200 text-left",
        "hover:bg-gradient-to-r hover:from-brand-500/10 hover:to-transparent",
        "focus:outline-none focus:ring-2 focus:ring-brand-500/50 focus:ring-offset-2 focus:ring-offset-background",
        status === "now" && "bg-brand-500/15 border border-brand-500/30",
        status === "soon" && "bg-amber-500/10 border border-amber-500/20",
        status === "later" && "bg-muted/30 border border-transparent",
        status === "past" && "opacity-50 bg-transparent",
      )}
      aria-label={`${event.title}. ${formatEventTime(event)}${event.location ? `. Location: ${event.location}` : ""}${status === "now" ? ". Happening now" : ""}`}
      tabIndex={0}
    >
      {/* Status indicator line */}
      <div
        className={cn(
          "absolute left-0 top-4 bottom-4 w-1 rounded-full",
          status === "now" && "bg-brand-400",
          status === "soon" && "bg-amber-400",
          status === "later" && "bg-gray-500",
          status === "past" && "bg-gray-600",
        )}
        aria-hidden="true"
      />

      <div className="pl-4">
        {/* Time & Status */}
        <div className="flex items-center gap-2 mb-1.5">
          <CuteClockIcon
            className="h-3.5 w-3.5 text-muted-foreground"
            aria-hidden="true"
          />
          <span className="text-sm text-muted-foreground">
            {formatEventTime(event)}
          </span>
          {status === "now" && (
            <span className="px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider bg-brand-500/20 text-brand-400 rounded-full">
              Now
            </span>
          )}
          {status === "soon" && (
            <span className="px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider bg-amber-500/20 text-amber-400 rounded-full flex items-center gap-1">
              <CuteSparklesIcon className="h-2.5 w-2.5" aria-hidden="true" />
              Soon
            </span>
          )}
        </div>

        {/* Title */}
        <h4 className="font-medium text-base text-foreground">{event.title}</h4>

        {/* Meta info */}
        <div className="flex items-center gap-4 mt-2 flex-wrap">
          {event.location && (
            <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
              <CuteMapPinIcon className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="truncate max-w-[200px]">{event.location}</span>
            </span>
          )}
          {hasConference && (
            <a
              href={conferenceLink}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              className={cn(
                "flex items-center gap-1.5 text-sm font-medium px-3 py-1 rounded-lg",
                "bg-brand-500/10 text-brand-400 hover:bg-brand-500/20 transition-colors",
                "focus:outline-none focus:ring-2 focus:ring-brand-500/50",
              )}
              aria-label={`Join video call for ${event.title}`}
            >
              <CuteVideoIcon className="h-3.5 w-3.5" aria-hidden="true" />
              Join Call
            </a>
          )}
        </div>
      </div>
    </motion.button>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// MAIN COMPONENT
// ═══════════════════════════════════════════════════════════════════════════

export function CalendarModal({
  open,
  onOpenChange,
  initialView = "day",
  onCreateEvent,
}: CalendarModalProps) {
  const [view, setView] = useState<"day" | "week">(initialView);
  const [currentDate, setCurrentDate] = useState(new Date());
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  // Fetch events
  const fetchEvents = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const params = new URLSearchParams({
        view,
        date: currentDate.toISOString(),
        calendarId: "primary",
      });

      const response = await fetch(
        `/api/integrations/calendar/events?${params}`,
      );
      const data = await response.json();

      if (!response.ok) {
        setError(data.error || "Failed to load");
        setEvents([]);
        return;
      }

      const parsedEvents = data.events
        .map((event: CalendarEvent) => ({
          ...event,
          start: new Date(event.start),
          end: new Date(event.end),
        }))
        .sort(
          (a: CalendarEvent, b: CalendarEvent) =>
            a.start.getTime() - b.start.getTime(),
        );

      setEvents(parsedEvents);
    } catch {
      setError("Unable to connect");
      setEvents([]);
    } finally {
      setIsLoading(false);
    }
  }, [view, currentDate]);

  useEffect(() => {
    if (open) {
      fetchEvents();
    }
  }, [open, fetchEvents]);

  // Reset view when opened
  useEffect(() => {
    if (open) {
      setView(initialView);
      setCurrentDate(new Date());
    }
  }, [open, initialView]);

  // Navigation
  const navigatePrev = useCallback(() => {
    setCurrentDate((prev) =>
      view === "week" ? subWeeks(prev, 1) : addDays(prev, -1),
    );
  }, [view]);

  const navigateNext = useCallback(() => {
    setCurrentDate((prev) =>
      view === "week" ? addWeeks(prev, 1) : addDays(prev, 1),
    );
  }, [view]);

  const navigateToday = useCallback(() => {
    setCurrentDate(new Date());
  }, []);

  // Keyboard navigation
  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      switch (e.key) {
        case "ArrowLeft":
          if (e.metaKey || e.ctrlKey) {
            e.preventDefault();
            navigatePrev();
          }
          break;
        case "ArrowRight":
          if (e.metaKey || e.ctrlKey) {
            e.preventDefault();
            navigateNext();
          }
          break;
        case "t":
          if (!e.metaKey && !e.ctrlKey) {
            e.preventDefault();
            navigateToday();
          }
          break;
        case "d":
          if (!e.metaKey && !e.ctrlKey) {
            e.preventDefault();
            setView("day");
          }
          break;
        case "w":
          if (!e.metaKey && !e.ctrlKey) {
            e.preventDefault();
            setView("week");
          }
          break;
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, navigatePrev, navigateNext, navigateToday]);

  // Group events by day for week view
  const eventsByDay =
    view === "week"
      ? (() => {
          const start = startOfWeek(currentDate, { weekStartsOn: 0 });
          const days: { date: Date; events: CalendarEvent[] }[] = [];

          for (let i = 0; i < 7; i++) {
            const day = addDays(start, i);
            days.push({
              date: day,
              events: events.filter((e) => isSameDay(e.start, day)),
            });
          }
          return days;
        })()
      : null;

  // Date display
  const dateDisplay =
    view === "day"
      ? format(currentDate, "EEEE, MMMM d, yyyy")
      : `${format(startOfWeek(currentDate), "MMM d")} - ${format(endOfWeek(currentDate), "MMM d, yyyy")}`;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={cn(
          "w-[95vw] max-w-3xl max-h-[85vh] p-0 overflow-hidden",
          "bg-white dark:bg-gray-900",
          "border border-gray-200 dark:border-gray-800",
          "shadow-2xl",
        )}
        aria-describedby="calendar-modal-description"
        hideCloseButton
      >
        <DialogHeader className="sr-only">
          <DialogTitle>Calendar</DialogTitle>
          <DialogDescription id="calendar-modal-description">
            View and manage your calendar events. Use arrow keys with Cmd/Ctrl
            to navigate dates.
          </DialogDescription>
        </DialogHeader>

        {/* Header */}
        <div className="relative px-6 pt-6 pb-4 border-b border-gray-200 dark:border-gray-800">
          {/* Ambient glow */}
          <div
            className="absolute top-0 left-1/2 -translate-x-1/2 w-48 h-24 bg-brand-500/5 dark:bg-brand-500/10 blur-3xl pointer-events-none"
            aria-hidden="true"
          />

          <div className="relative flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="p-2.5 bg-brand-500/10 dark:bg-brand-500/20 rounded-xl">
                <CalendarIcon
                  size={22}
                  className="text-brand-500 dark:text-brand-400"
                  aria-hidden="true"
                />
              </div>
              <div>
                <h2 className="text-lg font-semibold">Calendar</h2>
                <p className="text-sm text-muted-foreground">{dateDisplay}</p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              {/* View toggle */}
              <div
                className="flex items-center bg-gray-100 dark:bg-gray-800 rounded-lg p-1"
                role="tablist"
                aria-label="Calendar view"
              >
                <button
                  onClick={() => setView("day")}
                  className={cn(
                    "px-3 py-1.5 text-xs font-medium rounded-md transition-all",
                    "focus:outline-none focus:ring-2 focus:ring-brand-500/50",
                    view === "day"
                      ? "bg-white dark:bg-gray-700 shadow-sm text-gray-900 dark:text-white"
                      : "text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white",
                  )}
                  role="tab"
                  aria-selected={view === "day"}
                  aria-controls="calendar-content"
                >
                  Day
                </button>
                <button
                  onClick={() => setView("week")}
                  className={cn(
                    "px-3 py-1.5 text-xs font-medium rounded-md transition-all",
                    "focus:outline-none focus:ring-2 focus:ring-brand-500/50",
                    view === "week"
                      ? "bg-white dark:bg-gray-700 shadow-sm text-gray-900 dark:text-white"
                      : "text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white",
                  )}
                  role="tab"
                  aria-selected={view === "week"}
                  aria-controls="calendar-content"
                >
                  Week
                </button>
              </div>

              {/* Navigation */}
              <div className="flex items-center gap-0.5">
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  onClick={navigatePrev}
                  aria-label={`Previous ${view}`}
                >
                  <CuteChevronLeftIcon className="h-4 w-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-8 px-3 text-xs font-medium"
                  onClick={navigateToday}
                >
                  Today
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  onClick={navigateNext}
                  aria-label={`Next ${view}`}
                >
                  <CuteChevronRightIcon className="h-4 w-4" />
                </Button>
              </div>

              {/* Close button */}
              <Button
                ref={closeButtonRef}
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                onClick={() => onOpenChange(false)}
                aria-label="Close calendar"
              >
                <CuteXIcon className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>

        {/* Content */}
        <ScrollArea
          className="max-h-[calc(85vh-180px)]"
          id="calendar-content"
          role="tabpanel"
        >
          <div className="p-4">
            {isLoading ? (
              <div
                className="flex items-center justify-center py-16"
                aria-live="polite"
                aria-busy="true"
              >
                <CuteLoaderIcon
                  className="h-8 w-8 animate-spin text-brand-400"
                  aria-hidden="true"
                />
                <span className="sr-only">Loading calendar events</span>
              </div>
            ) : error ? (
              <div className="text-center py-12 px-4" role="alert">
                <CuteCalendarIcon
                  className="h-12 w-12 text-muted-foreground/40 mx-auto mb-3"
                  aria-hidden="true"
                />
                <p className="text-base text-muted-foreground">
                  {error.includes("refresh token")
                    ? "Google Calendar not connected"
                    : error}
                </p>
                {error.includes("refresh token") && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="mt-4"
                    onClick={() =>
                      window.open("/settings/integrations", "_self")
                    }
                  >
                    Connect Calendar
                  </Button>
                )}
              </div>
            ) : view === "day" ? (
              <div
                className="space-y-2"
                role="list"
                aria-label="Today's events"
              >
                {events.length === 0 ? (
                  <div className="text-center py-12">
                    <div className="w-16 h-16 rounded-full bg-brand-500/10 flex items-center justify-center mx-auto mb-4">
                      <CuteSparklesIcon
                        className="h-7 w-7 text-brand-400"
                        aria-hidden="true"
                      />
                    </div>
                    <p className="text-base font-medium">All clear!</p>
                    <p className="text-sm text-muted-foreground mt-1">
                      No events scheduled for{" "}
                      {isToday(currentDate)
                        ? "today"
                        : format(currentDate, "MMMM d")}
                    </p>
                  </div>
                ) : (
                  events.map((event, index) => (
                    <EventItem
                      key={event.id}
                      event={event}
                      index={index}
                      onSelect={() =>
                        event.htmlLink && window.open(event.htmlLink, "_blank")
                      }
                    />
                  ))
                )}
              </div>
            ) : (
              <div
                className="space-y-6"
                role="list"
                aria-label="This week's events"
              >
                {eventsByDay?.map(({ date, events: dayEvents }) => (
                  <div key={date.toISOString()} className="space-y-2">
                    <div
                      className={cn(
                        "flex items-center gap-2 px-2 py-1",
                        isToday(date) && "text-brand-400",
                      )}
                    >
                      <span className="text-sm font-semibold">
                        {format(date, "EEEE")}
                      </span>
                      <span className="text-sm text-muted-foreground">
                        {format(date, "MMM d")}
                      </span>
                      {isToday(date) && (
                        <span className="px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider bg-brand-500/20 text-brand-400 rounded-full">
                          Today
                        </span>
                      )}
                    </div>
                    {dayEvents.length === 0 ? (
                      <p className="text-sm text-muted-foreground px-4 py-2">
                        No events
                      </p>
                    ) : (
                      dayEvents.map((event, index) => (
                        <EventItem
                          key={event.id}
                          event={event}
                          index={index}
                          onSelect={() =>
                            event.htmlLink &&
                            window.open(event.htmlLink, "_blank")
                          }
                        />
                      ))
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </ScrollArea>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-900/50 flex items-center justify-between">
          <Button
            variant="ghost"
            size="sm"
            className="text-xs text-muted-foreground hover:text-foreground"
            onClick={() => window.open("https://calendar.google.com", "_blank")}
          >
            <CuteExternalLinkIcon
              className="h-3.5 w-3.5 mr-1.5"
              aria-hidden="true"
            />
            Open in Google Calendar
          </Button>

          {onCreateEvent && (
            <Button
              size="sm"
              className="bg-brand-500 hover:bg-brand-600 text-white px-4"
              onClick={() => {
                onOpenChange(false);
                onCreateEvent();
              }}
            >
              <CuteCalendarIcon
                className="h-3.5 w-3.5 mr-1.5"
                aria-hidden="true"
              />
              Create Event
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
