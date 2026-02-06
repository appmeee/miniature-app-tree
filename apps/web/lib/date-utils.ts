/**
 * Date Formatting Utilities
 *
 * Centralized date formatting functions used across the application.
 * Provides consistent, locale-aware date formatting with timezone support.
 */

import {
  format,
  formatDistanceToNow,
  isToday,
  isYesterday,
  isThisWeek,
  isThisYear,
  isTomorrow,
  differenceInMinutes,
  differenceInHours,
  differenceInDays,
  differenceInSeconds,
  addHours,
  addDays,
  addWeeks,
  addMonths,
  setHours,
  setMinutes,
  startOfDay,
  endOfDay,
  startOfWeek,
  parseISO,
  isValid,
  isSameDay,
  nextMonday,
} from "date-fns";
import { formatInTimeZone, toZonedTime } from "date-fns-tz";

// ============================================================================
// TYPES
// ============================================================================

/** Translation function for i18n support */
export type TranslationFn = (
  key: string,
  params?: Record<string, string | number>,
) => string;

/** Time slot with start and end dates */
export interface TimeSlot {
  start: Date;
  end: Date;
}

// ============================================================================
// DATE PARSING & VALIDATION
// ============================================================================

/**
 * Safely parses a date from various input formats.
 * Returns null for invalid dates instead of throwing.
 */
export function parseDate(
  input: Date | string | number | null | undefined,
): Date | null {
  if (!input) return null;

  if (input instanceof Date) {
    return isValid(input) ? input : null;
  }

  if (typeof input === "number") {
    const date = new Date(input);
    return isValid(date) ? date : null;
  }

  if (typeof input === "string") {
    // Try ISO 8601 parsing first
    const isoDate = parseISO(input);
    if (isValid(isoDate)) return isoDate;

    // Fallback to native parsing
    const nativeDate = new Date(input);
    return isValid(nativeDate) ? nativeDate : null;
  }

  return null;
}

/**
 * Checks if a date is valid.
 */
export function isValidDate(date: unknown): date is Date {
  return date instanceof Date && isValid(date);
}

// ============================================================================
// CONTEXTUAL TIME FORMATTING
// ============================================================================

/**
 * Formats a date relative to now with contextual labels.
 * Used in inbox message rows for human-readable timestamps.
 *
 * Output examples:
 * - "Just now" (< 1 minute ago)
 * - "Moments ago" (< 5 minutes ago)
 * - "23 minutes ago" (< 60 minutes ago)
 * - "1 hour ago" (< 2 hours today)
 * - "3:45 PM" (earlier today, >= 2 hours ago)
 * - "Yesterday"
 * - "Monday" (day name if this week)
 * - "Jan 15" (this year)
 * - "Jan 15, 2023" (different year)
 */
export function getContextualTime(
  date: Date | string,
  t?: TranslationFn,
): string {
  const d = parseDate(date);
  if (!d) return "";

  const now = new Date();
  const minutes = differenceInMinutes(now, d);

  // Default translation function for when i18n is not provided
  const translate = t ?? defaultTimeTranslator;

  // Very recent
  if (minutes < 1) return translate("inbox.time.justNow");
  if (minutes < 5) return translate("inbox.time.momentsAgo");
  if (minutes < 60)
    return translate("inbox.time.minutesAgo", { count: minutes });

  // Today
  if (isToday(d)) {
    const hours = Math.floor(minutes / 60);
    if (hours < 2) return translate("inbox.time.hoursAgo", { count: hours });
    return format(d, "h:mm a");
  }

  // Yesterday
  if (isYesterday(d)) return translate("inbox.time.yesterday");

  // This week - show day name
  if (isThisWeek(d, { weekStartsOn: 0 })) return format(d, "EEEE");

  // This year - show month and day
  if (isThisYear(d)) return format(d, "MMM d");

  // Older - show full date
  return format(d, "MMM d, yyyy");
}

/**
 * Default translator for time labels (English fallback).
 */
const defaultTimeTranslator: TranslationFn = (
  key: string,
  params?: Record<string, string | number>,
) => {
  const defaults: Record<string, string> = {
    "inbox.time.justNow": "Just now",
    "inbox.time.momentsAgo": "Moments ago",
    "inbox.time.minutesAgo": `${params?.count ?? 0}m ago`,
    "inbox.time.hoursAgo": `${params?.count ?? 0}h ago`,
    "inbox.time.yesterday": "Yesterday",
  };
  return defaults[key] ?? key;
};

// ============================================================================
// RELATIVE TIME FORMATTING
// ============================================================================

/**
 * Formats a date as relative time (e.g., "2 hours ago", "in 3 days").
 * Wrapper around formatDistanceToNow with sensible defaults.
 */
export function formatRelativeTime(
  date: Date | string,
  options?: { addSuffix?: boolean; includeSeconds?: boolean },
): string {
  const d = parseDate(date);
  if (!d) return "";

  return formatDistanceToNow(d, {
    addSuffix: options?.addSuffix ?? true,
    includeSeconds: options?.includeSeconds ?? false,
  });
}

/**
 * Formats a countdown to a future date.
 * Returns formatted string like "2d 5h 30m" or "5m 23s".
 */
export function formatCountdown(targetDate: Date | string, now?: Date): string {
  const target = parseDate(targetDate);
  if (!target) return "";

  const currentTime = now ?? new Date();
  const diffInSeconds = differenceInSeconds(target, currentTime);

  if (diffInSeconds <= 0) {
    return "Now";
  }

  const days = differenceInDays(target, currentTime);
  const hours = differenceInHours(target, currentTime) % 24;
  const minutes = differenceInMinutes(target, currentTime) % 60;
  const seconds = diffInSeconds % 60;

  if (days > 0) {
    return `${days}d ${hours}h ${minutes}m`;
  }
  if (hours > 0) {
    return `${hours}h ${minutes}m ${seconds}s`;
  }
  if (minutes > 0) {
    return `${minutes}m ${seconds}s`;
  }
  return `${seconds}s`;
}

// ============================================================================
// STANDARD DATE FORMATTING
// ============================================================================

/**
 * Formats a date for display in a standard format.
 * Options for various common formats.
 */
export function formatDate(
  date: Date | string,
  formatType:
    | "short"
    | "medium"
    | "long"
    | "full"
    | "time"
    | "datetime" = "medium",
): string {
  const d = parseDate(date);
  if (!d) return "";

  const formats: Record<string, string> = {
    short: "M/d/yy",
    medium: "MMM d, yyyy",
    long: "MMMM d, yyyy",
    full: "EEEE, MMMM d, yyyy",
    time: "h:mm a",
    datetime: "MMM d, yyyy h:mm a",
  };

  return format(d, formats[formatType]);
}

/**
 * Formats a date with a custom pattern.
 */
export function formatDateCustom(date: Date | string, pattern: string): string {
  const d = parseDate(date);
  if (!d) return "";

  return format(d, pattern);
}

/**
 * Formats a date for calendar display (e.g., "Monday, January 15").
 */
export function formatCalendarDate(date: Date | string): string {
  const d = parseDate(date);
  if (!d) return "";

  return format(d, "EEEE, MMMM d");
}

/**
 * Formats a time slot for display (e.g., "9:00am-10:30am").
 */
export function formatTimeSlot(slot: TimeSlot, timezone?: string): string {
  if (!isValidDate(slot.start) || !isValidDate(slot.end)) return "";

  if (timezone) {
    const startTime = formatInTimeZone(slot.start, timezone, "h:mma");
    const endTime = formatInTimeZone(slot.end, timezone, "h:mma");
    return `${startTime.toLowerCase()}-${endTime.toLowerCase()}`;
  }

  const startTime = format(slot.start, "h:mma");
  const endTime = format(slot.end, "h:mma");
  return `${startTime.toLowerCase()}-${endTime.toLowerCase()}`;
}

/**
 * Formats a date range (e.g., "Jan 15-20" or "Jan 15 - Feb 3").
 */
export function formatDateRange(
  start: Date | string,
  end: Date | string,
): string {
  const startDate = parseDate(start);
  const endDate = parseDate(end);

  if (!startDate || !endDate) return "";

  // Same day
  if (isSameDay(startDate, endDate)) {
    return format(startDate, "MMM d, yyyy");
  }

  // Same month
  if (
    startDate.getMonth() === endDate.getMonth() &&
    startDate.getFullYear() === endDate.getFullYear()
  ) {
    return `${format(startDate, "MMM d")}-${format(endDate, "d, yyyy")}`;
  }

  // Same year
  if (startDate.getFullYear() === endDate.getFullYear()) {
    return `${format(startDate, "MMM d")} - ${format(endDate, "MMM d, yyyy")}`;
  }

  // Different years
  return `${format(startDate, "MMM d, yyyy")} - ${format(endDate, "MMM d, yyyy")}`;
}

// ============================================================================
// TIMEZONE UTILITIES
// ============================================================================

/**
 * Formats a date in a specific timezone.
 */
export function formatInTimezone(
  date: Date | string,
  timezone: string,
  formatPattern: string,
): string {
  const d = parseDate(date);
  if (!d) return "";

  return formatInTimeZone(d, timezone, formatPattern);
}

/**
 * Converts a date to a specific timezone.
 */
export function toTimezone(date: Date | string, timezone: string): Date | null {
  const d = parseDate(date);
  if (!d) return null;

  return toZonedTime(d, timezone);
}

/**
 * Gets the user's timezone from the browser.
 */
export function getUserTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    return "America/Los_Angeles"; // Fallback
  }
}

// ============================================================================
// DATE COMPARISON HELPERS
// ============================================================================

export { isToday, isYesterday, isThisWeek, isThisYear, isTomorrow, isSameDay };

// ============================================================================
// DATE ARITHMETIC
// ============================================================================

export {
  addHours,
  addDays,
  addWeeks,
  addMonths,
  setHours,
  setMinutes,
  startOfDay,
  endOfDay,
  startOfWeek,
  nextMonday,
};

// ============================================================================
// DIFFERENCE CALCULATIONS
// ============================================================================

export {
  differenceInMinutes,
  differenceInHours,
  differenceInDays,
  differenceInSeconds,
};

// ============================================================================
// SMART SEND TIME HELPERS
// ============================================================================

/**
 * Gets suggested times for scheduling messages.
 * Returns options like "In 1 hour", "Tomorrow morning", etc.
 */
export function getScheduleSuggestions(
  baseDate?: Date,
): Array<{ label: string; date: Date }> {
  const now = baseDate ?? new Date();

  return [
    {
      label: "In 1 hour",
      date: addHours(now, 1),
    },
    {
      label: "In 2 hours",
      date: addHours(now, 2),
    },
    {
      label: "In 4 hours",
      date: addHours(now, 4),
    },
    {
      label: "Tomorrow 9:00 AM",
      date: setMinutes(setHours(addDays(now, 1), 9), 0),
    },
    {
      label: "Tomorrow 2:00 PM",
      date: setMinutes(setHours(addDays(now, 1), 14), 0),
    },
    {
      label: "Monday 9:00 AM",
      date: setMinutes(setHours(nextMonday(now), 9), 0),
    },
  ];
}

/**
 * Formats a smart send suggestion for display.
 */
export function formatSmartSendTime(date: Date | string): string {
  const d = parseDate(date);
  if (!d) return "";

  if (isToday(d)) {
    return `Today at ${format(d, "h:mm a")}`;
  }

  if (isTomorrow(d)) {
    return `Tomorrow at ${format(d, "h:mm a")}`;
  }

  if (isThisWeek(d, { weekStartsOn: 0 })) {
    return format(d, "EEEE 'at' h:mm a");
  }

  return format(d, "MMM d 'at' h:mm a");
}

// ============================================================================
// SNOOZE/REMINDER HELPERS
// ============================================================================

/**
 * Gets suggested snooze times.
 */
export function getSnoozeSuggestions(
  baseDate?: Date,
): Array<{ label: string; date: Date }> {
  const now = baseDate ?? new Date();

  return [
    {
      label: "In 1 hour",
      date: addHours(now, 1),
    },
    {
      label: "In 3 hours",
      date: addHours(now, 3),
    },
    {
      label: "Tomorrow morning",
      date: setMinutes(setHours(addDays(now, 1), 9), 0),
    },
    {
      label: "Next week",
      date: setMinutes(setHours(nextMonday(now), 9), 0),
    },
  ];
}

// ============================================================================
// CALENDAR EVENT HELPERS
// ============================================================================

/**
 * Formats an event time for display.
 */
export function formatEventTime(
  start: Date | string,
  end: Date | string,
  allDay?: boolean,
): string {
  if (allDay) return "All day";

  const startDate = parseDate(start);
  const endDate = parseDate(end);

  if (!startDate || !endDate) return "";

  return `${format(startDate, "h:mm a")} - ${format(endDate, "h:mm a")}`;
}

/**
 * Calculates the position of an event in a day view.
 */
export function getEventPosition(
  start: Date,
  end: Date,
  hourHeight: number = 60,
  startHour: number = 0,
): { top: number; height: number } {
  const startMinutes = start.getHours() * 60 + start.getMinutes();
  const endMinutes = end.getHours() * 60 + end.getMinutes();
  const duration = endMinutes - startMinutes;

  const top = Math.max(0, (startMinutes / 60 - startHour) * hourHeight);
  const height = Math.max(30, (duration / 60) * hourHeight);

  return { top, height };
}
