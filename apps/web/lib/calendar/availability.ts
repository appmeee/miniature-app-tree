/**
 * Calendar Availability Module
 *
 * Provides utilities for generating, formatting, and sharing calendar availability.
 * Integrates with Google Calendar to fetch free/busy information and generate
 * shareable availability text or links.
 */

import { format, addDays, startOfDay, endOfDay, parseISO } from "date-fns";
import { formatInTimeZone, toZonedTime } from "date-fns-tz";

// ═══════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════

export interface TimeSlot {
  start: Date;
  end: Date;
}

export interface DayAvailability {
  date: Date;
  slots: TimeSlot[];
}

export interface AvailabilityConfig {
  /** Start date for availability window */
  startDate: Date;
  /** End date for availability window */
  endDate: Date;
  /** Working hours start (0-23) */
  workingHoursStart: number;
  /** Working hours end (0-23) */
  workingHoursEnd: number;
  /** Minimum slot duration in minutes */
  minSlotDuration: number;
  /** Timezone for display (e.g., "America/Los_Angeles") */
  timezone: string;
  /** Calendar IDs to check (defaults to 'primary') */
  calendarIds?: string[];
  /** Days of week to include (0=Sunday, 6=Saturday) */
  workingDays?: number[];
}

export interface AvailabilitySelection {
  /** Selected time slots */
  slots: TimeSlot[];
  /** User's timezone */
  timezone: string;
  /** Optional meeting duration preference */
  preferredDuration?: number;
  /** Optional meeting title/purpose */
  meetingTitle?: string;
}

export interface SharedAvailability {
  id: string;
  userId: string;
  selection: AvailabilitySelection;
  /** Generated shareable URL slug */
  shareUrl: string;
  /** When the availability expires */
  expiresAt: Date;
  /** When a time is booked (null if not yet booked) */
  bookedAt?: Date;
  /** Booked slot details */
  bookedSlot?: TimeSlot;
  /** Booker's email */
  bookerEmail?: string;
  /** Booker's name */
  bookerName?: string;
  createdAt: Date;
}

export interface BookingRequest {
  shareId: string;
  slot: TimeSlot;
  name: string;
  email: string;
  notes?: string;
}

// ═══════════════════════════════════════════════════════════════════════════
// CONSTANTS
// ═══════════════════════════════════════════════════════════════════════════

export const DEFAULT_CONFIG: Omit<AvailabilityConfig, "startDate" | "endDate"> =
  {
    workingHoursStart: 9,
    workingHoursEnd: 17,
    minSlotDuration: 30,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    calendarIds: ["primary"],
    workingDays: [1, 2, 3, 4, 5], // Monday - Friday
  };

// ═══════════════════════════════════════════════════════════════════════════
// I18N TRANSLATION KEY CONSTANTS
// These keys map to translations in /lib/i18n/dictionaries/*.json
// Use these with the translation function on the client side.
// ═══════════════════════════════════════════════════════════════════════════

/** Translation keys for availability messages */
export const AVAILABILITY_I18N_KEYS = {
  noAvailability: "availability.noAvailability",
  forMeeting: "availability.forMeeting",
  availableAtTimes: "availability.availableAtTimes",
  pickTime: "availability.pickTime",
  letMeKnow: "availability.letMeKnow",
} as const;

/** Translation keys for validation errors */
export const AVAILABILITY_VALIDATION_I18N_KEYS = {
  alreadyBooked: "availability.validation.alreadyBooked",
  expired: "availability.validation.expired",
  slotUnavailable: "availability.validation.slotUnavailable",
  invalidEmail: "availability.validation.invalidEmail",
  nameRequired: "availability.validation.nameRequired",
} as const;

/** Translation keys for timezone display names */
export const TIMEZONE_I18N_KEYS: Record<string, string> = {
  "America/Los_Angeles": "availability.timezones.pacificTime",
  "America/Denver": "availability.timezones.mountainTime",
  "America/Chicago": "availability.timezones.centralTime",
  "America/New_York": "availability.timezones.easternTime",
  "Europe/London": "availability.timezones.gmtBst",
  "Europe/Paris": "availability.timezones.centralEuropeanTime",
  "Asia/Tokyo": "availability.timezones.japanStandardTime",
  "Asia/Shanghai": "availability.timezones.chinaStandardTime",
  "Australia/Sydney": "availability.timezones.australianEasternTime",
};

/** Translation keys for timezone option labels */
export const TIMEZONE_OPTION_I18N_KEYS: Record<string, string> = {
  "America/Los_Angeles": "availability.timezoneOptions.pacificPT",
  "America/Denver": "availability.timezoneOptions.mountainMT",
  "America/Chicago": "availability.timezoneOptions.centralCT",
  "America/New_York": "availability.timezoneOptions.easternET",
  "Europe/London": "availability.timezoneOptions.londonGmtBst",
  "Europe/Paris": "availability.timezoneOptions.centralEuropeanCET",
  "Europe/Berlin": "availability.timezoneOptions.berlinCET",
  "Asia/Tokyo": "availability.timezoneOptions.tokyoJST",
  "Asia/Shanghai": "availability.timezoneOptions.shanghaiCST",
  "Asia/Singapore": "availability.timezoneOptions.singaporeSGT",
  "Australia/Sydney": "availability.timezoneOptions.sydneyAEST",
  "Pacific/Auckland": "availability.timezoneOptions.aucklandNZST",
};

/**
 * Default fallback values for server-side use.
 * Clients should use the i18n keys above with their translation function.
 */
export const TIMEZONE_DISPLAY_MAP: Record<string, string> = {
  "America/Los_Angeles": "Pacific Time",
  "America/Denver": "Mountain Time",
  "America/Chicago": "Central Time",
  "America/New_York": "Eastern Time",
  "Europe/London": "GMT/BST",
  "Europe/Paris": "Central European Time",
  "Asia/Tokyo": "Japan Standard Time",
  "Asia/Shanghai": "China Standard Time",
  "Australia/Sydney": "Australian Eastern Time",
};

// ═══════════════════════════════════════════════════════════════════════════
// AVAILABILITY PROCESSING
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Merges overlapping busy periods into consolidated blocks
 */
export function mergeBusyPeriods(
  periods: Array<{ start: Date; end: Date }>,
): Array<{ start: Date; end: Date }> {
  if (periods.length === 0) return [];

  // Sort by start time
  const sorted = [...periods].sort(
    (a, b) => a.start.getTime() - b.start.getTime(),
  );

  const merged: Array<{ start: Date; end: Date }> = [sorted[0]];

  for (let i = 1; i < sorted.length; i++) {
    const current = sorted[i];
    const last = merged[merged.length - 1];

    // If current overlaps or is adjacent to last, merge them
    if (current.start.getTime() <= last.end.getTime()) {
      last.end = new Date(Math.max(last.end.getTime(), current.end.getTime()));
    } else {
      merged.push(current);
    }
  }

  return merged;
}

/**
 * Finds available slots by subtracting busy periods from working hours
 */
export function findAvailableSlots(
  date: Date,
  busyPeriods: Array<{ start: Date; end: Date }>,
  config: Pick<
    AvailabilityConfig,
    "workingHoursStart" | "workingHoursEnd" | "minSlotDuration"
  >,
): TimeSlot[] {
  const dayStart = new Date(date);
  dayStart.setHours(config.workingHoursStart, 0, 0, 0);

  const dayEnd = new Date(date);
  dayEnd.setHours(config.workingHoursEnd, 0, 0, 0);

  // Filter busy periods to only those overlapping with this day
  const dayBusy = busyPeriods.filter(
    (p) => p.start < dayEnd && p.end > dayStart,
  );

  // Merge overlapping busy periods
  const mergedBusy = mergeBusyPeriods(dayBusy);

  // Find gaps (available slots)
  const slots: TimeSlot[] = [];
  let currentStart = dayStart;

  for (const busy of mergedBusy) {
    const busyStart = busy.start < dayStart ? dayStart : busy.start;
    const busyEnd = busy.end > dayEnd ? dayEnd : busy.end;

    // If there's a gap before this busy period
    if (currentStart < busyStart) {
      const gapDuration =
        (busyStart.getTime() - currentStart.getTime()) / (1000 * 60);
      if (gapDuration >= config.minSlotDuration) {
        slots.push({
          start: new Date(currentStart),
          end: new Date(busyStart),
        });
      }
    }

    currentStart = busyEnd;
  }

  // Check for remaining time after last busy period
  if (currentStart < dayEnd) {
    const gapDuration =
      (dayEnd.getTime() - currentStart.getTime()) / (1000 * 60);
    if (gapDuration >= config.minSlotDuration) {
      slots.push({
        start: new Date(currentStart),
        end: new Date(dayEnd),
      });
    }
  }

  return slots;
}

/**
 * Processes availability for a date range
 */
export function processAvailability(
  config: AvailabilityConfig,
  busyPeriods: Array<{ start: Date; end: Date }>,
): DayAvailability[] {
  const result: DayAvailability[] = [];
  const workingDays = config.workingDays ?? DEFAULT_CONFIG.workingDays!;

  let currentDate = startOfDay(config.startDate);
  const lastDate = endOfDay(config.endDate);

  while (currentDate <= lastDate) {
    const dayOfWeek = currentDate.getDay();

    // Only process working days
    if (workingDays.includes(dayOfWeek)) {
      const slots = findAvailableSlots(currentDate, busyPeriods, config);

      if (slots.length > 0) {
        result.push({
          date: new Date(currentDate),
          slots,
        });
      }
    }

    currentDate = addDays(currentDate, 1);
  }

  return result;
}

// ═══════════════════════════════════════════════════════════════════════════
// TEXT FORMATTING
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Formats a time slot for display
 */
export function formatTimeSlot(slot: TimeSlot, timezone: string): string {
  const startTime = formatInTimeZone(slot.start, timezone, "h:mma");
  const endTime = formatInTimeZone(slot.end, timezone, "h:mma");
  return `${startTime.toLowerCase()}-${endTime.toLowerCase()}`;
}

/**
 * Gets a friendly timezone display name
 * @param timezone - The IANA timezone identifier
 * @param t - Optional translator function for i18n support
 */
export function getTimezoneDisplay(timezone: string, t?: TranslatorFn): string {
  if (t && TIMEZONE_I18N_KEYS[timezone]) {
    return t(TIMEZONE_I18N_KEYS[timezone]);
  }
  return TIMEZONE_DISPLAY_MAP[timezone] ?? timezone;
}

/** Translator function type for i18n support */
export type TranslatorFn = (
  key: string,
  params?: Record<string, string>,
) => string;

/** Default translator that returns English strings (for server-side fallback) */
const defaultTranslator: TranslatorFn = (
  key: string,
  params?: Record<string, string>,
) => {
  const defaults: Record<string, string> = {
    [AVAILABILITY_I18N_KEYS.noAvailability]:
      "I don't have any availability to share at the moment.",
    [AVAILABILITY_I18N_KEYS.forMeeting]: `For: ${params?.title ?? ""}`,
    [AVAILABILITY_I18N_KEYS.availableAtTimes]: `I'm available at the following times (${params?.timezone ?? ""}):`,
    [AVAILABILITY_I18N_KEYS.pickTime]: "Pick a time that works",
    [AVAILABILITY_I18N_KEYS.letMeKnow]: "Let me know what works best for you!",
  };
  return defaults[key] ?? key;
};

/**
 * Formats availability as shareable text
 * @param selection - The availability selection to format
 * @param options - Formatting options
 * @param options.includeLink - Whether to include the share link
 * @param options.shareUrl - The share URL to include
 * @param options.meetingTitle - Optional meeting title
 * @param options.t - Optional translator function for i18n support
 */
export function formatAvailabilityText(
  selection: AvailabilitySelection,
  options: {
    includeLink?: boolean;
    shareUrl?: string;
    meetingTitle?: string;
    t?: TranslatorFn;
  } = {},
): string {
  const { slots, timezone, meetingTitle } = selection;
  const { includeLink = false, shareUrl, t = defaultTranslator } = options;

  if (slots.length === 0) {
    return t(AVAILABILITY_I18N_KEYS.noAvailability);
  }

  // Group slots by date
  const byDate = new Map<string, TimeSlot[]>();
  for (const slot of slots) {
    const dateKey = format(slot.start, "yyyy-MM-dd");
    if (!byDate.has(dateKey)) {
      byDate.set(dateKey, []);
    }
    byDate.get(dateKey)!.push(slot);
  }

  // Build text
  const lines: string[] = [];

  if (meetingTitle) {
    lines.push(t(AVAILABILITY_I18N_KEYS.forMeeting, { title: meetingTitle }));
    lines.push("");
  }

  const timezoneDisplay = getTimezoneDisplay(timezone, t);
  lines.push(
    t(AVAILABILITY_I18N_KEYS.availableAtTimes, { timezone: timezoneDisplay }),
  );
  lines.push("");

  // Sort dates
  const sortedDates = Array.from(byDate.keys()).sort();

  for (const dateKey of sortedDates) {
    const dateSlots = byDate.get(dateKey)!;
    const date = parseISO(dateKey);
    const dayLabel = format(date, "EEEE, MMM d");

    // Sort slots by start time and format
    const formattedSlots = dateSlots
      .sort((a, b) => a.start.getTime() - b.start.getTime())
      .map((s) => formatTimeSlot(s, timezone))
      .join(", ");

    lines.push(`- ${dayLabel}: ${formattedSlots}`);
  }

  if (includeLink && shareUrl) {
    lines.push("");
    lines.push(`${t(AVAILABILITY_I18N_KEYS.pickTime)}: ${shareUrl}`);
  } else {
    lines.push("");
    lines.push(t(AVAILABILITY_I18N_KEYS.letMeKnow));
  }

  return lines.join("\n");
}

/**
 * Formats availability as HTML for rich email clients
 * @param selection - The availability selection to format
 * @param options - Formatting options
 * @param options.includeLink - Whether to include the share link
 * @param options.shareUrl - The share URL to include
 * @param options.meetingTitle - Optional meeting title
 * @param options.t - Optional translator function for i18n support
 */
export function formatAvailabilityHtml(
  selection: AvailabilitySelection,
  options: {
    includeLink?: boolean;
    shareUrl?: string;
    meetingTitle?: string;
    t?: TranslatorFn;
  } = {},
): string {
  const { slots, timezone, meetingTitle } = selection;
  const { includeLink = false, shareUrl, t = defaultTranslator } = options;

  if (slots.length === 0) {
    return `<p>${t(AVAILABILITY_I18N_KEYS.noAvailability)}</p>`;
  }

  // Group slots by date
  const byDate = new Map<string, TimeSlot[]>();
  for (const slot of slots) {
    const dateKey = format(slot.start, "yyyy-MM-dd");
    if (!byDate.has(dateKey)) {
      byDate.set(dateKey, []);
    }
    byDate.get(dateKey)!.push(slot);
  }

  // Build HTML
  const parts: string[] = [];

  if (meetingTitle) {
    // Extract the "For:" part from the translation
    const forText = t(AVAILABILITY_I18N_KEYS.forMeeting, {
      title: meetingTitle,
    });
    parts.push(`<p><strong>${forText}</strong></p>`);
  }

  const timezoneDisplay = getTimezoneDisplay(timezone, t);
  parts.push(
    `<p>${t(AVAILABILITY_I18N_KEYS.availableAtTimes, { timezone: timezoneDisplay })}</p>`,
  );
  parts.push('<ul style="list-style-type: none; padding-left: 0;">');

  // Sort dates
  const sortedDates = Array.from(byDate.keys()).sort();

  for (const dateKey of sortedDates) {
    const dateSlots = byDate.get(dateKey)!;
    const date = parseISO(dateKey);
    const dayLabel = format(date, "EEEE, MMM d");

    // Sort slots by start time and format
    const formattedSlots = dateSlots
      .sort((a, b) => a.start.getTime() - b.start.getTime())
      .map((s) => formatTimeSlot(s, timezone))
      .join(", ");

    parts.push(
      `<li style="margin-bottom: 4px;"><strong>${dayLabel}:</strong> ${formattedSlots}</li>`,
    );
  }

  parts.push("</ul>");

  if (includeLink && shareUrl) {
    parts.push(
      `<p><a href="${shareUrl}" style="color: #3b82f6; text-decoration: underline;">${t(AVAILABILITY_I18N_KEYS.pickTime)}</a></p>`,
    );
  } else {
    parts.push(`<p>${t(AVAILABILITY_I18N_KEYS.letMeKnow)}</p>`);
  }

  return parts.join("\n");
}

// ═══════════════════════════════════════════════════════════════════════════
// URL GENERATION
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Generates a random share URL slug
 */
export function generateShareSlug(): string {
  const chars =
    "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  let result = "";
  for (let i = 0; i < 12; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

/**
 * Builds the full share URL with locale prefix
 */
export function buildShareUrl(
  slug: string,
  locale: string = "en",
  baseUrl?: string,
): string {
  const base =
    baseUrl ?? process.env.NEXT_PUBLIC_APP_URL ?? "https://appmeee.com";
  return `${base}/${locale}/availability/${slug}`;
}

// ═══════════════════════════════════════════════════════════════════════════
// VALIDATION
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Validates that a slot is still available (not in the past, within bounds)
 */
export function isSlotValid(
  slot: TimeSlot,
  availableSlots: TimeSlot[],
): boolean {
  const now = new Date();

  // Check if slot is in the past
  if (slot.start < now) {
    return false;
  }

  // Check if slot matches one of the available slots
  return availableSlots.some(
    (available) => slot.start >= available.start && slot.end <= available.end,
  );
}

/** Validation result with optional error key for i18n */
export interface ValidationResult {
  valid: boolean;
  /** Error message (fallback English text) */
  error?: string;
  /** i18n key for the error, use with translator function */
  errorKey?: string;
}

/**
 * Validates a booking request
 * @param request - The booking request to validate
 * @param availability - The shared availability to validate against
 * @param t - Optional translator function for i18n support
 * @returns Validation result with error message and/or error key
 */
export function validateBookingRequest(
  request: BookingRequest,
  availability: SharedAvailability,
  t?: TranslatorFn,
): ValidationResult {
  const translate = t ?? defaultValidationTranslator;

  // Check if already booked
  if (availability.bookedAt) {
    return {
      valid: false,
      error: translate(AVAILABILITY_VALIDATION_I18N_KEYS.alreadyBooked),
      errorKey: AVAILABILITY_VALIDATION_I18N_KEYS.alreadyBooked,
    };
  }

  // Check if expired
  if (new Date() > availability.expiresAt) {
    return {
      valid: false,
      error: translate(AVAILABILITY_VALIDATION_I18N_KEYS.expired),
      errorKey: AVAILABILITY_VALIDATION_I18N_KEYS.expired,
    };
  }

  // Check if slot is valid
  if (!isSlotValid(request.slot, availability.selection.slots)) {
    return {
      valid: false,
      error: translate(AVAILABILITY_VALIDATION_I18N_KEYS.slotUnavailable),
      errorKey: AVAILABILITY_VALIDATION_I18N_KEYS.slotUnavailable,
    };
  }

  // Validate email format
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(request.email)) {
    return {
      valid: false,
      error: translate(AVAILABILITY_VALIDATION_I18N_KEYS.invalidEmail),
      errorKey: AVAILABILITY_VALIDATION_I18N_KEYS.invalidEmail,
    };
  }

  // Validate name
  if (!request.name.trim()) {
    return {
      valid: false,
      error: translate(AVAILABILITY_VALIDATION_I18N_KEYS.nameRequired),
      errorKey: AVAILABILITY_VALIDATION_I18N_KEYS.nameRequired,
    };
  }

  return { valid: true };
}

/** Default translator for validation messages (server-side fallback) */
const defaultValidationTranslator: TranslatorFn = (key: string) => {
  const defaults: Record<string, string> = {
    [AVAILABILITY_VALIDATION_I18N_KEYS.alreadyBooked]:
      "This availability has already been booked",
    [AVAILABILITY_VALIDATION_I18N_KEYS.expired]:
      "This availability has expired",
    [AVAILABILITY_VALIDATION_I18N_KEYS.slotUnavailable]:
      "The selected time slot is no longer available",
    [AVAILABILITY_VALIDATION_I18N_KEYS.invalidEmail]:
      "Please provide a valid email address",
    [AVAILABILITY_VALIDATION_I18N_KEYS.nameRequired]:
      "Please provide your name",
  };
  return defaults[key] ?? key;
};

// ═══════════════════════════════════════════════════════════════════════════
// TIMEZONE UTILITIES
// ═══════════════════════════════════════════════════════════════════════════

/** Default timezone option labels (fallback for server-side) */
const DEFAULT_TIMEZONE_OPTION_LABELS: Record<string, string> = {
  "America/Los_Angeles": "Pacific Time (PT)",
  "America/Denver": "Mountain Time (MT)",
  "America/Chicago": "Central Time (CT)",
  "America/New_York": "Eastern Time (ET)",
  "Europe/London": "London (GMT/BST)",
  "Europe/Paris": "Central European (CET)",
  "Europe/Berlin": "Berlin (CET)",
  "Asia/Tokyo": "Tokyo (JST)",
  "Asia/Shanghai": "Shanghai (CST)",
  "Asia/Singapore": "Singapore (SGT)",
  "Australia/Sydney": "Sydney (AEST)",
  "Pacific/Auckland": "Auckland (NZST)",
};

/** List of timezone values in display order */
export const TIMEZONE_VALUES = [
  "America/Los_Angeles",
  "America/Denver",
  "America/Chicago",
  "America/New_York",
  "Europe/London",
  "Europe/Paris",
  "Europe/Berlin",
  "Asia/Tokyo",
  "Asia/Shanghai",
  "Asia/Singapore",
  "Australia/Sydney",
  "Pacific/Auckland",
] as const;

/**
 * Gets common timezone options for selection
 * @param t - Optional translator function for i18n support
 * @returns Array of timezone options with value and label
 */
export function getTimezoneOptions(
  t?: TranslatorFn,
): Array<{ value: string; label: string }> {
  return TIMEZONE_VALUES.map((value) => ({
    value,
    label:
      t && TIMEZONE_OPTION_I18N_KEYS[value]
        ? t(TIMEZONE_OPTION_I18N_KEYS[value])
        : DEFAULT_TIMEZONE_OPTION_LABELS[value],
  }));
}

/**
 * Detects the user's timezone from the browser
 */
export function detectUserTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    return "America/Los_Angeles"; // Fallback
  }
}

/**
 * Converts a slot to a different timezone for display
 */
export function convertSlotToTimezone(
  slot: TimeSlot,
  targetTimezone: string,
): TimeSlot {
  return {
    start: toZonedTime(slot.start, targetTimezone),
    end: toZonedTime(slot.end, targetTimezone),
  };
}
