/**
 * Time Pattern Extraction Rules
 *
 * Regex patterns and utilities for extracting time-related expressions from text.
 * Handles absolute dates, relative dates, times, durations, and time ranges.
 */

// =============================================================================
// TIME EXPRESSION TYPES
// =============================================================================

/**
 * Types of time expressions that can be extracted
 */
export type TimeExpressionType =
  | "absolute_date"
  | "relative_date"
  | "time"
  | "duration"
  | "range";

/**
 * A time pattern definition with its extraction logic
 */
export interface TimePattern {
  /** The regex pattern to match (case-insensitive by default) */
  pattern: RegExp;
  /** The type of time expression this pattern detects */
  type: TimeExpressionType;
  /** Extract the semantic value from a regex match */
  extractValue: (
    match: RegExpMatchArray,
    referenceTime: Date,
  ) => TimeExpressionValue;
}

/**
 * The extracted value from a time expression
 */
export interface TimeExpressionValue {
  /** Start date/time, if applicable */
  start?: Date;
  /** End date/time, if applicable */
  end?: Date;
  /** Duration in milliseconds, if applicable */
  durationMs?: number;
  /** Human-readable interpretation */
  interpretation: string;
  /** Raw matched text */
  raw: string;
}

/**
 * A time expression extracted from text
 */
export interface TimeExpression {
  /** The original text that was matched */
  text: string;
  /** Start position in the source text */
  startIndex: number;
  /** End position in the source text */
  endIndex: number;
  /** The type of time expression */
  type: TimeExpressionType;
  /** The extracted value */
  value: TimeExpressionValue;
  /** Confidence score (0-1) */
  confidence: number;
}

// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

const MONTH_NAMES = [
  "january",
  "february",
  "march",
  "april",
  "may",
  "june",
  "july",
  "august",
  "september",
  "october",
  "november",
  "december",
];

const MONTH_ABBREVS = [
  "jan",
  "feb",
  "mar",
  "apr",
  "may",
  "jun",
  "jul",
  "aug",
  "sep",
  "oct",
  "nov",
  "dec",
];

const DAY_NAMES = [
  "sunday",
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
];

const DAY_ABBREVS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];

/**
 * Parse month name or abbreviation to month index (0-11)
 */
function parseMonth(monthStr: string): number {
  const lower = monthStr.toLowerCase();
  const fullIndex = MONTH_NAMES.indexOf(lower);
  if (fullIndex >= 0) return fullIndex;
  const abbrevIndex = MONTH_ABBREVS.indexOf(lower.slice(0, 3));
  return abbrevIndex >= 0 ? abbrevIndex : -1;
}

/**
 * Parse day name to day index (0-6, Sunday = 0)
 */
function parseDayName(dayStr: string): number {
  const lower = dayStr.toLowerCase();
  const fullIndex = DAY_NAMES.indexOf(lower);
  if (fullIndex >= 0) return fullIndex;
  const abbrevIndex = DAY_ABBREVS.indexOf(lower.slice(0, 3));
  return abbrevIndex >= 0 ? abbrevIndex : -1;
}

/**
 * Get next occurrence of a specific day of week from reference
 */
function getNextDayOfWeek(dayIndex: number, reference: Date): Date {
  const result = new Date(reference);
  result.setHours(0, 0, 0, 0);
  const currentDay = result.getDay();
  let daysUntil = dayIndex - currentDay;
  if (daysUntil <= 0) {
    daysUntil += 7;
  }
  result.setDate(result.getDate() + daysUntil);
  return result;
}

/**
 * Parse 12-hour time with AM/PM
 */
function parse12HourTime(
  hours: number,
  minutes: number,
  ampm: string | undefined,
  reference: Date,
): Date {
  const result = new Date(reference);
  let adjustedHours = hours;

  if (ampm) {
    const isAm = ampm.toLowerCase().startsWith("a");
    if (isAm && hours === 12) {
      adjustedHours = 0;
    } else if (!isAm && hours !== 12) {
      adjustedHours = hours + 12;
    }
  } else if (hours < 12 && hours >= 1 && hours <= 7) {
    // Assume PM for ambiguous times like "3" or "5" (business hours)
    adjustedHours = hours + 12;
  }

  result.setHours(adjustedHours, minutes, 0, 0);
  return result;
}

/**
 * Parse special time words like noon, midnight
 */
function parseSpecialTime(word: string, reference: Date): Date {
  const result = new Date(reference);
  result.setSeconds(0, 0);

  switch (word.toLowerCase()) {
    case "noon":
    case "midday":
      result.setHours(12, 0);
      break;
    case "midnight":
      result.setHours(0, 0);
      break;
    case "morning":
      result.setHours(9, 0);
      break;
    case "afternoon":
      result.setHours(14, 0);
      break;
    case "evening":
      result.setHours(18, 0);
      break;
    case "night":
      result.setHours(20, 0);
      break;
    default:
      result.setHours(12, 0);
  }

  return result;
}

// =============================================================================
// TIME PATTERNS
// =============================================================================

/**
 * Collection of all time patterns for extraction
 */
export const TIME_PATTERNS: TimePattern[] = [
  // -------------------------------------------------------------------------
  // ABSOLUTE DATES
  // -------------------------------------------------------------------------

  // Full month name with day: "January 15" or "January 15th"
  {
    pattern: new RegExp(
      `\\b(${MONTH_NAMES.join("|")})\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s+(\\d{4}))?\\b`,
      "i",
    ),
    type: "absolute_date",
    extractValue: (match, reference) => {
      const month = parseMonth(match[1]);
      const day = parseInt(match[2], 10);
      const year = match[3] ? parseInt(match[3], 10) : reference.getFullYear();
      const date = new Date(year, month, day, 0, 0, 0, 0);

      // If the date is in the past and no year was specified, assume next year
      if (!match[3] && date < reference) {
        date.setFullYear(date.getFullYear() + 1);
      }

      return {
        start: date,
        interpretation: date.toDateString(),
        raw: match[0],
      };
    },
  },

  // Abbreviated month with day: "Jan 15" or "Jan 15th"
  {
    pattern: new RegExp(
      `\\b(${MONTH_ABBREVS.join("|")})\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s+(\\d{4}))?\\b`,
      "i",
    ),
    type: "absolute_date",
    extractValue: (match, reference) => {
      const month = parseMonth(match[1]);
      const day = parseInt(match[2], 10);
      const year = match[3] ? parseInt(match[3], 10) : reference.getFullYear();
      const date = new Date(year, month, day, 0, 0, 0, 0);

      if (!match[3] && date < reference) {
        date.setFullYear(date.getFullYear() + 1);
      }

      return {
        start: date,
        interpretation: date.toDateString(),
        raw: match[0],
      };
    },
  },

  // US date format: "01/15/2024" or "1/15/24"
  {
    pattern: /\b(\d{1,2})\/(\d{1,2})\/(\d{2,4})\b/,
    type: "absolute_date",
    extractValue: (match) => {
      const month = parseInt(match[1], 10) - 1;
      const day = parseInt(match[2], 10);
      let year = parseInt(match[3], 10);
      if (year < 100) {
        year += year > 50 ? 1900 : 2000;
      }
      const date = new Date(year, month, day, 0, 0, 0, 0);

      return {
        start: date,
        interpretation: date.toDateString(),
        raw: match[0],
      };
    },
  },

  // ISO date format: "2024-01-15"
  {
    pattern: /\b(\d{4})-(\d{2})-(\d{2})\b/,
    type: "absolute_date",
    extractValue: (match) => {
      const year = parseInt(match[1], 10);
      const month = parseInt(match[2], 10) - 1;
      const day = parseInt(match[3], 10);
      const date = new Date(year, month, day, 0, 0, 0, 0);

      return {
        start: date,
        interpretation: date.toDateString(),
        raw: match[0],
      };
    },
  },

  // Day with ordinal: "the 15th" or "15th of January"
  {
    pattern: new RegExp(
      `\\bthe\\s+(\\d{1,2})(?:st|nd|rd|th)(?:\\s+of\\s+(${MONTH_NAMES.join("|")}))?\\b`,
      "i",
    ),
    type: "absolute_date",
    extractValue: (match, reference) => {
      const day = parseInt(match[1], 10);
      const month = match[2] ? parseMonth(match[2]) : reference.getMonth();
      const date = new Date(reference.getFullYear(), month, day, 0, 0, 0, 0);

      if (date < reference && !match[2]) {
        date.setMonth(date.getMonth() + 1);
      }

      return {
        start: date,
        interpretation: date.toDateString(),
        raw: match[0],
      };
    },
  },

  // -------------------------------------------------------------------------
  // RELATIVE DATES
  // -------------------------------------------------------------------------

  // Today, tomorrow, yesterday
  {
    pattern: /\b(today|tonight|tomorrow|yesterday)\b/i,
    type: "relative_date",
    extractValue: (match, reference) => {
      const word = match[1].toLowerCase();
      const date = new Date(reference);
      date.setHours(0, 0, 0, 0);

      switch (word) {
        case "tomorrow":
          date.setDate(date.getDate() + 1);
          break;
        case "yesterday":
          date.setDate(date.getDate() - 1);
          break;
        case "tonight":
          date.setHours(20, 0, 0, 0);
          break;
        // 'today' - no change needed
      }

      return {
        start: date,
        interpretation: word,
        raw: match[0],
      };
    },
  },

  // Next [day/week/month]: "next week", "next Monday"
  {
    pattern: new RegExp(
      `\\bnext\\s+(${DAY_NAMES.join("|")}|week|month|year)\\b`,
      "i",
    ),
    type: "relative_date",
    extractValue: (match, reference) => {
      const unit = match[1].toLowerCase();
      const date = new Date(reference);
      date.setHours(0, 0, 0, 0);

      const dayIndex = parseDayName(unit);
      if (dayIndex >= 0) {
        // Next specific day
        const result = getNextDayOfWeek(dayIndex, date);
        return {
          start: result,
          interpretation: `next ${DAY_NAMES[dayIndex]}`,
          raw: match[0],
        };
      }

      switch (unit) {
        case "week":
          date.setDate(date.getDate() + 7);
          break;
        case "month":
          date.setMonth(date.getMonth() + 1);
          break;
        case "year":
          date.setFullYear(date.getFullYear() + 1);
          break;
      }

      return {
        start: date,
        interpretation: `next ${unit}`,
        raw: match[0],
      };
    },
  },

  // This [day/week]: "this week", "this Friday"
  {
    pattern: new RegExp(
      `\\bthis\\s+(${DAY_NAMES.join("|")}|week|weekend|month)\\b`,
      "i",
    ),
    type: "relative_date",
    extractValue: (match, reference) => {
      const unit = match[1].toLowerCase();
      const date = new Date(reference);
      date.setHours(0, 0, 0, 0);

      const dayIndex = parseDayName(unit);
      if (dayIndex >= 0) {
        // This specific day (could be today or future within the week)
        const currentDay = date.getDay();
        const daysUntil = dayIndex - currentDay;
        if (daysUntil >= 0) {
          date.setDate(date.getDate() + daysUntil);
        } else {
          // Already passed this week, but "this Friday" means this week
          date.setDate(date.getDate() + daysUntil);
        }
        return {
          start: date,
          interpretation: `this ${DAY_NAMES[dayIndex]}`,
          raw: match[0],
        };
      }

      if (unit === "weekend") {
        // Get this Saturday
        const saturday = getNextDayOfWeek(6, date);
        if (date.getDay() === 6 || date.getDay() === 0) {
          // Already weekend
          return {
            start: date,
            interpretation: "this weekend",
            raw: match[0],
          };
        }
        return {
          start: saturday,
          interpretation: "this weekend",
          raw: match[0],
        };
      }

      return {
        start: date,
        interpretation: `this ${unit}`,
        raw: match[0],
      };
    },
  },

  // In X days/weeks/months: "in 3 days", "in 2 weeks"
  {
    pattern: /\bin\s+(\d+)\s+(day|days|week|weeks|month|months|year|years)\b/i,
    type: "relative_date",
    extractValue: (match, reference) => {
      const amount = parseInt(match[1], 10);
      const unit = match[2].toLowerCase().replace(/s$/, "");
      const date = new Date(reference);
      date.setHours(0, 0, 0, 0);

      switch (unit) {
        case "day":
          date.setDate(date.getDate() + amount);
          break;
        case "week":
          date.setDate(date.getDate() + amount * 7);
          break;
        case "month":
          date.setMonth(date.getMonth() + amount);
          break;
        case "year":
          date.setFullYear(date.getFullYear() + amount);
          break;
      }

      return {
        start: date,
        interpretation: `in ${amount} ${unit}${amount > 1 ? "s" : ""}`,
        raw: match[0],
      };
    },
  },

  // X days/weeks from now: "3 days from now"
  {
    pattern: /\b(\d+)\s+(day|days|week|weeks|month|months)\s+from\s+now\b/i,
    type: "relative_date",
    extractValue: (match, reference) => {
      const amount = parseInt(match[1], 10);
      const unit = match[2].toLowerCase().replace(/s$/, "");
      const date = new Date(reference);
      date.setHours(0, 0, 0, 0);

      switch (unit) {
        case "day":
          date.setDate(date.getDate() + amount);
          break;
        case "week":
          date.setDate(date.getDate() + amount * 7);
          break;
        case "month":
          date.setMonth(date.getMonth() + amount);
          break;
      }

      return {
        start: date,
        interpretation: `${amount} ${unit}${amount > 1 ? "s" : ""} from now`,
        raw: match[0],
      };
    },
  },

  // End of week/month/day: "end of week", "EOD", "EOW"
  {
    pattern: /\b(?:end\s+of\s+(?:the\s+)?(day|week|month)|eod|eow|eom)\b/i,
    type: "relative_date",
    extractValue: (match, reference) => {
      const full = match[0].toLowerCase();
      const unit =
        match[1]?.toLowerCase() ||
        (full === "eod" ? "day" : full === "eow" ? "week" : "month");
      const date = new Date(reference);

      switch (unit) {
        case "day":
          date.setHours(17, 0, 0, 0); // 5 PM
          break;
        case "week": {
          // Friday end of business
          const daysUntilFriday = (5 - date.getDay() + 7) % 7 || 7;
          date.setDate(date.getDate() + daysUntilFriday);
          date.setHours(17, 0, 0, 0);
          break;
        }
        case "month":
          date.setMonth(date.getMonth() + 1, 0);
          date.setHours(17, 0, 0, 0);
          break;
      }

      return {
        start: date,
        interpretation: `end of ${unit}`,
        raw: match[0],
      };
    },
  },

  // -------------------------------------------------------------------------
  // TIMES
  // -------------------------------------------------------------------------

  // Standard time: "3pm", "3:30pm", "3:30 PM"
  {
    pattern: /\b(\d{1,2})(?::(\d{2}))?\s*(am|pm|a\.m\.|p\.m\.)\b/i,
    type: "time",
    extractValue: (match, reference) => {
      const hours = parseInt(match[1], 10);
      const minutes = match[2] ? parseInt(match[2], 10) : 0;
      const ampm = match[3];
      const time = parse12HourTime(hours, minutes, ampm, reference);

      return {
        start: time,
        interpretation: time.toLocaleTimeString("en-US", {
          hour: "numeric",
          minute: minutes > 0 ? "2-digit" : undefined,
          hour12: true,
        }),
        raw: match[0],
      };
    },
  },

  // 24-hour time: "15:00", "15:30"
  {
    pattern: /\b([01]?\d|2[0-3]):([0-5]\d)\b/,
    type: "time",
    extractValue: (match, reference) => {
      const hours = parseInt(match[1], 10);
      const minutes = parseInt(match[2], 10);
      const time = new Date(reference);
      time.setHours(hours, minutes, 0, 0);

      return {
        start: time,
        interpretation: time.toLocaleTimeString("en-US", {
          hour: "numeric",
          minute: "2-digit",
          hour12: true,
        }),
        raw: match[0],
      };
    },
  },

  // O'clock: "3 o'clock", "three o'clock"
  {
    pattern:
      /\b(\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\s*o['']?clock\b/i,
    type: "time",
    extractValue: (match, reference) => {
      const wordToNum: Record<string, number> = {
        one: 1,
        two: 2,
        three: 3,
        four: 4,
        five: 5,
        six: 6,
        seven: 7,
        eight: 8,
        nine: 9,
        ten: 10,
        eleven: 11,
        twelve: 12,
      };
      const hours = wordToNum[match[1].toLowerCase()] || parseInt(match[1], 10);
      const time = parse12HourTime(hours, 0, undefined, reference);

      return {
        start: time,
        interpretation: `${hours} o'clock`,
        raw: match[0],
      };
    },
  },

  // Special times: "noon", "midnight", "morning", "afternoon", "evening"
  {
    pattern: /\b(noon|midday|midnight|morning|afternoon|evening|night)\b/i,
    type: "time",
    extractValue: (match, reference) => {
      const time = parseSpecialTime(match[1], reference);

      return {
        start: time,
        interpretation: match[1].toLowerCase(),
        raw: match[0],
      };
    },
  },

  // At time: "at 3", "at 3pm"
  {
    pattern:
      /\bat\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm|a\.m\.|p\.m\.)?(?!\s*(?:\d|am|pm))/i,
    type: "time",
    extractValue: (match, reference) => {
      const hours = parseInt(match[1], 10);
      const minutes = match[2] ? parseInt(match[2], 10) : 0;
      const ampm = match[3];
      const time = parse12HourTime(hours, minutes, ampm, reference);

      return {
        start: time,
        interpretation: time.toLocaleTimeString("en-US", {
          hour: "numeric",
          minute: minutes > 0 ? "2-digit" : undefined,
          hour12: true,
        }),
        raw: match[0],
      };
    },
  },

  // -------------------------------------------------------------------------
  // DURATIONS
  // -------------------------------------------------------------------------

  // Simple duration: "30 minutes", "2 hours", "1 hour"
  {
    pattern:
      /\b(\d+(?:\.\d+)?)\s*(minute|minutes|min|mins|hour|hours|hr|hrs|day|days|week|weeks)\b/i,
    type: "duration",
    extractValue: (match) => {
      const amount = parseFloat(match[1]);
      const unitRaw = match[2].toLowerCase();

      const unitMap: Record<string, { ms: number; label: string }> = {
        minute: { ms: 60 * 1000, label: "minute" },
        minutes: { ms: 60 * 1000, label: "minute" },
        min: { ms: 60 * 1000, label: "minute" },
        mins: { ms: 60 * 1000, label: "minute" },
        hour: { ms: 60 * 60 * 1000, label: "hour" },
        hours: { ms: 60 * 60 * 1000, label: "hour" },
        hr: { ms: 60 * 60 * 1000, label: "hour" },
        hrs: { ms: 60 * 60 * 1000, label: "hour" },
        day: { ms: 24 * 60 * 60 * 1000, label: "day" },
        days: { ms: 24 * 60 * 60 * 1000, label: "day" },
        week: { ms: 7 * 24 * 60 * 60 * 1000, label: "week" },
        weeks: { ms: 7 * 24 * 60 * 60 * 1000, label: "week" },
      };

      const unit = unitMap[unitRaw];
      const durationMs = amount * unit.ms;

      return {
        durationMs,
        interpretation: `${amount} ${unit.label}${amount !== 1 ? "s" : ""}`,
        raw: match[0],
      };
    },
  },

  // Compound duration: "1 hour and 30 minutes", "2 hours 15 minutes"
  {
    pattern:
      /\b(\d+)\s*(?:hour|hours|hr|hrs)(?:\s+and\s+|\s+)(\d+)\s*(?:minute|minutes|min|mins)\b/i,
    type: "duration",
    extractValue: (match) => {
      const hours = parseInt(match[1], 10);
      const minutes = parseInt(match[2], 10);
      const durationMs = (hours * 60 + minutes) * 60 * 1000;

      return {
        durationMs,
        interpretation: `${hours} hour${hours !== 1 ? "s" : ""} ${minutes} minute${minutes !== 1 ? "s" : ""}`,
        raw: match[0],
      };
    },
  },

  // Half hour: "half an hour", "half hour"
  {
    pattern: /\bhalf\s+(?:an?\s+)?hour\b/i,
    type: "duration",
    extractValue: (match) => ({
      durationMs: 30 * 60 * 1000,
      interpretation: "half an hour",
      raw: match[0],
    }),
  },

  // Quarter hour: "quarter of an hour", "15 minutes"
  {
    pattern: /\b(?:a\s+)?quarter\s+(?:of\s+)?(?:an?\s+)?hour\b/i,
    type: "duration",
    extractValue: (match) => ({
      durationMs: 15 * 60 * 1000,
      interpretation: "quarter of an hour",
      raw: match[0],
    }),
  },

  // -------------------------------------------------------------------------
  // TIME RANGES
  // -------------------------------------------------------------------------

  // Time range with "to"/"until": "from 3 to 5pm", "3pm to 5pm"
  {
    pattern:
      /\b(?:from\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\s*(?:to|until|-)\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/i,
    type: "range",
    extractValue: (match, reference) => {
      const startHour = parseInt(match[1], 10);
      const startMin = match[2] ? parseInt(match[2], 10) : 0;
      const startAmPm = match[3];
      const endHour = parseInt(match[4], 10);
      const endMin = match[5] ? parseInt(match[5], 10) : 0;
      const endAmPm = match[6];

      // If start doesn't have AM/PM, infer from end
      const startTime = parse12HourTime(
        startHour,
        startMin,
        startAmPm || endAmPm,
        reference,
      );
      const endTime = parse12HourTime(endHour, endMin, endAmPm, reference);

      // Handle case where end is before start (crosses midnight or AM/PM)
      if (endTime <= startTime && !startAmPm) {
        // Start might be AM if end is PM
        if (endAmPm.toLowerCase().startsWith("p") && startHour <= 12) {
          startTime.setHours(startHour);
        }
      }

      return {
        start: startTime,
        end: endTime,
        interpretation: `${startTime.toLocaleTimeString("en-US", { hour: "numeric", minute: startMin ? "2-digit" : undefined, hour12: true })} to ${endTime.toLocaleTimeString("en-US", { hour: "numeric", minute: endMin ? "2-digit" : undefined, hour12: true })}`,
        raw: match[0],
      };
    },
  },

  // Date range with "to"/"through": "Monday to Friday", "between Monday and Friday"
  {
    pattern: new RegExp(
      `\\b(?:from\\s+|between\\s+)?(${DAY_NAMES.join("|")})\\s+(?:to|through|and|-|until)\\s+(${DAY_NAMES.join("|")})\\b`,
      "i",
    ),
    type: "range",
    extractValue: (match, reference) => {
      const startDayIndex = parseDayName(match[1]);
      const endDayIndex = parseDayName(match[2]);

      const startDate = getNextDayOfWeek(startDayIndex, reference);
      const endDate = getNextDayOfWeek(endDayIndex, reference);

      // If end is before start, it's next week
      if (endDate <= startDate) {
        endDate.setDate(endDate.getDate() + 7);
      }

      return {
        start: startDate,
        end: endDate,
        interpretation: `${DAY_NAMES[startDayIndex]} to ${DAY_NAMES[endDayIndex]}`,
        raw: match[0],
      };
    },
  },
];

// =============================================================================
// EXTRACTION FUNCTIONS
// =============================================================================

/**
 * Extract all time expressions from a text string.
 *
 * @param text The text to extract time expressions from
 * @param referenceTime Optional reference time (defaults to now)
 * @returns Array of extracted time expressions
 *
 * @example
 * ```typescript
 * const expressions = extractTimeExpressions("Let's meet tomorrow at 3pm");
 * // Returns:
 * // [
 * //   { text: "tomorrow", type: "relative_date", ... },
 * //   { text: "3pm", type: "time", ... }
 * // ]
 * ```
 */
export function extractTimeExpressions(
  text: string,
  referenceTime: Date = new Date(),
): TimeExpression[] {
  const expressions: TimeExpression[] = [];
  const usedRanges: Array<{ start: number; end: number }> = [];

  // Helper to check if a range overlaps with already extracted expressions
  const overlapsWithExisting = (start: number, end: number): boolean => {
    return usedRanges.some(
      (range) => !(end <= range.start || start >= range.end),
    );
  };

  // Sort patterns by specificity (longer matches first)
  const sortedPatterns = [...TIME_PATTERNS].sort((a, b) => {
    // Ranges should be checked first (they're more specific)
    if (a.type === "range" && b.type !== "range") return -1;
    if (b.type === "range" && a.type !== "range") return 1;
    // Duration patterns with compound times should be checked before simple
    if (a.type === "duration" && b.type === "duration") {
      return b.pattern.source.length - a.pattern.source.length;
    }
    return 0;
  });

  for (const pattern of sortedPatterns) {
    // Create a new regex with global flag for iterating
    const globalPattern = new RegExp(pattern.pattern.source, "gi");
    let match;

    while ((match = globalPattern.exec(text)) !== null) {
      const startIndex = match.index;
      const endIndex = startIndex + match[0].length;

      // Skip if this range overlaps with an existing extraction
      if (overlapsWithExisting(startIndex, endIndex)) {
        continue;
      }

      try {
        const value = pattern.extractValue(match, referenceTime);

        expressions.push({
          text: match[0],
          startIndex,
          endIndex,
          type: pattern.type,
          value,
          confidence: computeConfidence(pattern.type, value),
        });

        usedRanges.push({ start: startIndex, end: endIndex });
      } catch {
        // Skip invalid extractions
        continue;
      }
    }
  }

  // Sort by position in text
  expressions.sort((a, b) => a.startIndex - b.startIndex);

  return expressions;
}

/**
 * Compute confidence score for a time expression
 */
function computeConfidence(
  type: TimeExpressionType,
  value: TimeExpressionValue,
): number {
  // Base confidence by type
  const baseConfidence: Record<TimeExpressionType, number> = {
    absolute_date: 0.95,
    relative_date: 0.85,
    time: 0.9,
    duration: 0.95,
    range: 0.9,
  };

  let confidence = baseConfidence[type];

  // Reduce confidence for ambiguous times (no AM/PM specified)
  if (type === "time" && value.interpretation.match(/^\d+$/)) {
    confidence *= 0.8;
  }

  // Reduce confidence for relative dates without specific day
  if (
    type === "relative_date" &&
    value.interpretation.includes("week") &&
    !value.interpretation.match(
      /monday|tuesday|wednesday|thursday|friday|saturday|sunday/i,
    )
  ) {
    confidence *= 0.9;
  }

  return confidence;
}

/**
 * Parse a relative time expression to an absolute Date.
 *
 * @param expression The relative time expression (e.g., "tomorrow", "next week", "in 3 days")
 * @param referenceTime The reference point for relative calculations
 * @returns The calculated Date, or null if parsing failed
 *
 * @example
 * ```typescript
 * const date = parseRelativeTime("in 3 days", new Date("2024-01-15"));
 * // Returns Date for 2024-01-18
 * ```
 */
export function parseRelativeTime(
  expression: string,
  referenceTime: Date = new Date(),
): Date | null {
  const expressions = extractTimeExpressions(expression, referenceTime);

  // Find the first relative date or time expression
  const relevant = expressions.find(
    (e) => e.type === "relative_date" || e.type === "time",
  );

  return relevant?.value.start ?? null;
}

/**
 * Combine a date expression and a time expression into a single Date.
 *
 * @param dateExpression A time expression with a date
 * @param timeExpression A time expression with a time
 * @returns The combined Date
 */
export function combineDateAndTime(
  dateExpression: TimeExpression,
  timeExpression: TimeExpression,
): Date | null {
  if (!dateExpression.value.start || !timeExpression.value.start) {
    return null;
  }

  const combined = new Date(dateExpression.value.start);
  combined.setHours(
    timeExpression.value.start.getHours(),
    timeExpression.value.start.getMinutes(),
    timeExpression.value.start.getSeconds(),
    timeExpression.value.start.getMilliseconds(),
  );

  return combined;
}
