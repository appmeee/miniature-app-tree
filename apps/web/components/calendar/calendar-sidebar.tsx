"use client";

import { useEffect, useMemo, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  CuteChevronLeftIcon,
  CuteChevronRightIcon,
  CuteCalendarIcon,
  CuteClockIcon,
  CuteMapPinIcon,
  CuteUsersIcon,
  CuteVideoIcon,
  CuteXIcon,
  CuteLoaderIcon,
  CuteExternalLinkIcon,
} from "@/components/icons/cute-icons";
import {
  format,
  isToday,
  isSameDay,
  startOfWeek,
  addDays,
  differenceInMinutes,
  setHours,
  setMinutes,
} from "date-fns";
import { useCalendar } from "@/hooks/use-calendar";
import type { CalendarEvent } from "@/lib/integrations/calendar/client";

// ═══════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════

interface CalendarSidebarProps {
  isOpen: boolean;
  onClose: () => void;
  initialView?: "day" | "week";
  highlightDate?: Date;
  className?: string;
}

// ═══════════════════════════════════════════════════════════════════════════
// TIME GRID HELPERS
// ═══════════════════════════════════════════════════════════════════════════

const HOUR_HEIGHT = 60; // pixels per hour
const START_HOUR = 0; // 12 AM (midnight)
const END_HOUR = 24; // 12 AM next day (full 24 hours)
const HOURS = Array.from(
  { length: END_HOUR - START_HOUR },
  (_, i) => START_HOUR + i,
);

function getEventPosition(event: CalendarEvent) {
  const startHour = event.start.getHours() + event.start.getMinutes() / 60;
  const duration = differenceInMinutes(event.end, event.start);

  const top = Math.max(0, (startHour - START_HOUR) * HOUR_HEIGHT);
  const height = Math.max(30, (duration / 60) * HOUR_HEIGHT);

  return { top, height };
}

function formatEventTime(event: CalendarEvent): string {
  if (event.allDay) return "All day";
  return `${format(event.start, "h:mm a")} - ${format(event.end, "h:mm a")}`;
}

// ═══════════════════════════════════════════════════════════════════════════
// EVENT CARD COMPONENT
// ═══════════════════════════════════════════════════════════════════════════

function EventCard({
  event,
  style,
  onClick,
  compact = false,
}: {
  event: CalendarEvent;
  style?: React.CSSProperties;
  onClick?: () => void;
  compact?: boolean;
}) {
  const hasConference = !!event.hangoutLink || !!event.conferenceData?.uri;
  const attendeeCount = event.attendees?.length || 0;

  return (
    <motion.div
      layout
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.95 }}
      whileHover={{ scale: 1.02 }}
      style={style}
      onClick={onClick}
      className={cn(
        "absolute left-1 right-1 rounded-lg cursor-pointer overflow-hidden",
        "bg-gradient-to-br from-brand-500/90 to-cyan-600/90",
        "border border-brand-400/30",
        "shadow-lg shadow-brand-500/20",
        "backdrop-blur-sm",
        "transition-shadow hover:shadow-xl hover:shadow-brand-500/30",
        compact ? "px-2 py-1" : "px-3 py-2",
      )}
    >
      <div className="relative z-10">
        <h4
          className={cn(
            "font-semibold text-white truncate",
            compact ? "text-xs" : "text-sm",
          )}
        >
          {event.title}
        </h4>

        {!compact && (
          <div className="flex flex-col gap-1 mt-1.5 text-white/80">
            <span className="text-xs flex items-center gap-1">
              <CuteClockIcon className="h-3 w-3" />
              {formatEventTime(event)}
            </span>

            <div className="flex items-center gap-2">
              {event.location && (
                <span className="text-xs flex items-center gap-1 truncate">
                  <CuteMapPinIcon className="h-3 w-3" />
                  <span className="truncate max-w-[100px]">
                    {event.location}
                  </span>
                </span>
              )}

              {hasConference && (
                <span className="text-xs flex items-center gap-1">
                  <CuteVideoIcon className="h-3 w-3" />
                </span>
              )}

              {attendeeCount > 0 && (
                <span className="text-xs flex items-center gap-1">
                  <CuteUsersIcon className="h-3 w-3" />
                  {attendeeCount}
                </span>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Decorative gradient overlay */}
      <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/5 to-transparent pointer-events-none" />
    </motion.div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// DAY VIEW COMPONENT
// ═══════════════════════════════════════════════════════════════════════════

function DayView({
  events,
  date,
  onEventClick,
  onTimeSlotClick,
}: {
  events: CalendarEvent[];
  date: Date;
  onEventClick?: (event: CalendarEvent) => void;
  onTimeSlotClick?: (time: Date) => void;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);

  const dayEvents = useMemo(() => {
    return events.filter((e) => isSameDay(e.start, date));
  }, [events, date]);

  // Auto-scroll to current time on mount
  useEffect(() => {
    if (isToday(date) && scrollRef.current) {
      const now = new Date();
      const currentHour = now.getHours();
      // Scroll to 2 hours before current time for context
      const scrollToHour = Math.max(0, currentHour - 2);
      const scrollPosition = scrollToHour * HOUR_HEIGHT;
      scrollRef.current.scrollTop = scrollPosition;
    }
  }, [date]);

  const allDayEvents = dayEvents.filter((e) => e.allDay);
  const timedEvents = dayEvents.filter((e) => !e.allDay);

  // Current time indicator
  const now = new Date();
  const showCurrentTime = isToday(date);
  const currentTimeTop = showCurrentTime
    ? (now.getHours() + now.getMinutes() / 60 - START_HOUR) * HOUR_HEIGHT
    : 0;

  return (
    <div className="flex flex-col h-full">
      {/* All-day events */}
      {allDayEvents.length > 0 && (
        <div className="px-3 py-2 border-b border-border/30">
          <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">
            All Day
          </span>
          <div className="mt-1.5 space-y-1">
            {allDayEvents.map((event) => (
              <motion.div
                key={event.id}
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                onClick={() => onEventClick?.(event)}
                className={cn(
                  "px-2 py-1.5 rounded-md cursor-pointer text-xs font-medium",
                  "bg-brand-500/20 text-brand-300 border border-brand-500/30",
                  "hover:bg-brand-500/30 transition-colors",
                )}
              >
                {event.title}
              </motion.div>
            ))}
          </div>
        </div>
      )}

      {/* Time grid */}
      <div ref={scrollRef} className="flex-1 overflow-auto">
        <div
          className="relative"
          style={{ height: `${HOURS.length * HOUR_HEIGHT}px` }}
        >
          {/* Hour lines */}
          {HOURS.map((hour, i) => (
            <div
              key={hour}
              className="absolute left-0 right-0 border-t border-border/20"
              style={{ top: `${i * HOUR_HEIGHT}px` }}
            >
              <span className="absolute -top-2.5 left-2 text-[10px] text-muted-foreground/60 font-mono">
                {format(setMinutes(setHours(new Date(), hour), 0), "h a")}
              </span>

              {/* Clickable time slot */}
              <div
                className="absolute inset-0 hover:bg-primary/5 cursor-pointer transition-colors"
                style={{ height: `${HOUR_HEIGHT}px` }}
                onClick={() => {
                  const time = setMinutes(setHours(new Date(date), hour), 0);
                  onTimeSlotClick?.(time);
                }}
              />
            </div>
          ))}

          {/* Current time indicator */}
          {showCurrentTime &&
            currentTimeTop > 0 &&
            currentTimeTop < HOURS.length * HOUR_HEIGHT && (
              <motion.div
                initial={{ opacity: 0, scaleX: 0 }}
                animate={{ opacity: 1, scaleX: 1 }}
                className="absolute left-0 right-0 z-20 pointer-events-none"
                style={{ top: `${currentTimeTop}px` }}
              >
                <div className="flex items-center">
                  <div className="w-2 h-2 rounded-full bg-red-500 shadow-lg shadow-red-500/50" />
                  <div className="flex-1 h-px bg-red-500" />
                </div>
              </motion.div>
            )}

          {/* Events */}
          <div className="absolute inset-0 left-12 right-1 z-10">
            <AnimatePresence mode="popLayout">
              {timedEvents.map((event) => {
                const { top, height } = getEventPosition(event);
                return (
                  <EventCard
                    key={event.id}
                    event={event}
                    style={{ top: `${top}px`, height: `${height}px` }}
                    onClick={() => onEventClick?.(event)}
                    compact={height < 50}
                  />
                );
              })}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// WEEK VIEW COMPONENT
// ═══════════════════════════════════════════════════════════════════════════

function WeekView({
  events,
  startDate,
  onEventClick,
  onDayClick,
}: {
  events: CalendarEvent[];
  startDate: Date;
  onEventClick?: (event: CalendarEvent) => void;
  onDayClick?: (date: Date) => void;
}) {
  const weekStart = startOfWeek(startDate, { weekStartsOn: 0 });
  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));

  return (
    <div className="flex flex-col h-full">
      {/* Day headers */}
      <div className="grid grid-cols-7 gap-px bg-border/20 border-b border-border/30">
        {weekDays.map((day) => {
          const dayEvents = events.filter((e) => isSameDay(e.start, day));
          const today = isToday(day);

          return (
            <motion.div
              key={day.toISOString()}
              onClick={() => onDayClick?.(day)}
              className={cn(
                "p-2 text-center cursor-pointer transition-colors",
                "hover:bg-muted/30",
                today && "bg-brand-500/10",
              )}
            >
              <div
                className={cn(
                  "text-[10px] uppercase tracking-wider",
                  today ? "text-brand-400" : "text-muted-foreground",
                )}
              >
                {format(day, "EEE")}
              </div>
              <div
                className={cn(
                  "text-lg font-semibold mt-0.5",
                  today ? "text-brand-400" : "text-foreground",
                )}
              >
                {format(day, "d")}
              </div>
              {dayEvents.length > 0 && (
                <div className="flex justify-center gap-0.5 mt-1">
                  {dayEvents.slice(0, 3).map((_, i) => (
                    <div key={i} className="w-1 h-1 rounded-full bg-brand-500" />
                  ))}
                </div>
              )}
            </motion.div>
          );
        })}
      </div>

      {/* Events list for each day */}
      <ScrollArea className="flex-1">
        <div className="grid grid-cols-7 gap-px bg-border/10 min-h-[400px]">
          {weekDays.map((day) => {
            const dayEvents = events
              .filter((e) => isSameDay(e.start, day))
              .sort((a, b) => a.start.getTime() - b.start.getTime());

            return (
              <div
                key={day.toISOString()}
                className={cn(
                  "p-1 min-h-[100px]",
                  isToday(day) && "bg-brand-500/5",
                )}
              >
                <AnimatePresence mode="popLayout">
                  {dayEvents.slice(0, 5).map((event, i) => (
                    <motion.div
                      key={event.id}
                      initial={{ opacity: 0, y: 5 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -5 }}
                      transition={{ delay: i * 0.05 }}
                      onClick={() => onEventClick?.(event)}
                      className={cn(
                        "mb-1 px-1.5 py-1 rounded text-[10px] cursor-pointer",
                        "bg-brand-500/20 text-brand-300 border border-brand-500/20",
                        "hover:bg-brand-500/30 transition-colors",
                        "truncate",
                      )}
                    >
                      <span className="font-medium">
                        {format(event.start, "h:mm")}
                      </span>
                      <span className="mx-1 opacity-50">·</span>
                      <span>{event.title}</span>
                    </motion.div>
                  ))}
                  {dayEvents.length > 5 && (
                    <div className="text-[10px] text-muted-foreground text-center">
                      +{dayEvents.length - 5} more
                    </div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </ScrollArea>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// MAIN COMPONENT
// ═══════════════════════════════════════════════════════════════════════════

export function CalendarSidebar({
  isOpen,
  onClose,
  initialView = "day",
  highlightDate,
  className,
}: CalendarSidebarProps) {
  const {
    view,
    setView,
    currentDate,
    events,
    isLoading,
    error,
    goToToday,
    goToPrevious,
    goToNext,
    goToDate,
  } = useCalendar({
    initialView,
    initialDate: highlightDate || new Date(),
    autoFetch: isOpen,
  });

  // Update date when highlight date changes (e.g., from email)
  useEffect(() => {
    if (highlightDate) {
      goToDate(highlightDate);
    }
  }, [highlightDate, goToDate]);

  // Keyboard shortcuts
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      )
        return;

      switch (e.key) {
        case "0":
          setView("day");
          goToToday();
          break;
        case "2":
          setView("week");
          break;
        case "t":
        case "T":
          goToToday();
          break;
        case "=":
        case "j":
        case "J":
          goToNext();
          break;
        case "-":
        case "k":
        case "K":
          goToPrevious();
          break;
        case "Escape":
          onClose();
          break;
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, setView, goToToday, goToNext, goToPrevious, onClose]);

  const handleEventClick = (event: CalendarEvent) => {
    // Open event details or Google Calendar
    if (event.htmlLink) {
      window.open(event.htmlLink, "_blank");
    }
  };

  const handleTimeSlotClick = (time: Date) => {
    // Could open event creation modal
    console.log("Time slot clicked:", time);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.aside
          initial={{ width: 0, opacity: 0 }}
          animate={{ width: 380, opacity: 1 }}
          exit={{ width: 0, opacity: 0 }}
          transition={{ type: "spring", damping: 25, stiffness: 300 }}
          className={cn(
            "h-full border-l border-border/50 bg-background/95 backdrop-blur-xl",
            "flex flex-col overflow-hidden",
            className,
          )}
        >
          {/* Header */}
          <div className="flex items-center justify-between px-4 h-14 border-b border-border/30">
            <div className="flex items-center gap-2">
              <CuteCalendarIcon className="h-5 w-5 text-brand-500" />
              <h2 className="font-semibold text-sm">Calendar</h2>
            </div>

            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                onClick={() =>
                  window.open("https://calendar.google.com", "_blank")
                }
                title="Open Google Calendar"
              >
                <CuteExternalLinkIcon className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                onClick={onClose}
              >
                <CuteXIcon className="h-4 w-4" />
              </Button>
            </div>
          </div>

          {/* Navigation */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-border/30">
            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                onClick={goToPrevious}
              >
                <CuteChevronLeftIcon className="h-4 w-4" />
              </Button>

              <Button
                variant="ghost"
                size="sm"
                className="text-xs font-medium"
                onClick={goToToday}
              >
                Today
              </Button>

              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                onClick={goToNext}
              >
                <CuteChevronRightIcon className="h-4 w-4" />
              </Button>
            </div>

            <div className="text-sm font-medium">
              {view === "day"
                ? format(currentDate, "EEEE, MMMM d")
                : format(startOfWeek(currentDate), "MMM d") +
                  " - " +
                  format(addDays(startOfWeek(currentDate), 6), "MMM d")}
            </div>

            {/* View toggle */}
            <div className="flex items-center bg-muted/30 rounded-lg p-0.5">
              <Button
                variant={view === "day" ? "secondary" : "ghost"}
                size="sm"
                className="h-7 text-xs px-3"
                onClick={() => setView("day")}
              >
                Day
              </Button>
              <Button
                variant={view === "week" ? "secondary" : "ghost"}
                size="sm"
                className="h-7 text-xs px-3"
                onClick={() => setView("week")}
              >
                Week
              </Button>
            </div>
          </div>

          {/* Content */}
          <div className="flex-1 overflow-hidden">
            {isLoading ? (
              <div className="flex items-center justify-center h-full">
                <CuteLoaderIcon className="h-6 w-6 animate-spin text-brand-500" />
              </div>
            ) : error ? (
              <div className="flex flex-col items-center justify-center h-full text-center px-4">
                <CuteCalendarIcon className="h-12 w-12 text-muted-foreground/30 mb-3" />
                <p className="text-sm text-muted-foreground">
                  {error.includes("refresh token") ||
                  error.includes("not connected")
                    ? "Google Calendar not connected"
                    : "Failed to load calendar"}
                </p>
                <p className="text-xs text-muted-foreground/60 mt-1 max-w-[200px]">
                  {error.includes("refresh token")
                    ? "Connect your Gmail account to view calendar events"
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
                    Connect Gmail
                  </Button>
                )}
              </div>
            ) : view === "day" ? (
              <DayView
                events={events}
                date={currentDate}
                onEventClick={handleEventClick}
                onTimeSlotClick={handleTimeSlotClick}
              />
            ) : (
              <WeekView
                events={events}
                startDate={currentDate}
                onEventClick={handleEventClick}
                onDayClick={(date) => {
                  goToDate(date);
                  setView("day");
                }}
              />
            )}
          </div>

          {/* Footer - Keyboard hints */}
          <div className="px-4 py-2 border-t border-border/30 flex items-center justify-center gap-4 text-[10px] text-muted-foreground">
            <span>
              <kbd className="px-1 py-0.5 rounded bg-muted font-mono">0</kbd>{" "}
              day
            </span>
            <span>
              <kbd className="px-1 py-0.5 rounded bg-muted font-mono">2</kbd>{" "}
              week
            </span>
            <span>
              <kbd className="px-1 py-0.5 rounded bg-muted font-mono">t</kbd>{" "}
              today
            </span>
            <span>
              <kbd className="px-1 py-0.5 rounded bg-muted font-mono">j/k</kbd>{" "}
              nav
            </span>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
