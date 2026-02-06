import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  parseDate,
  isValidDate,
  getContextualTime,
  formatRelativeTime,
  formatCountdown,
  formatDate,
  formatDateCustom,
  formatCalendarDate,
  formatTimeSlot,
  formatDateRange,
  formatInTimezone,
  toTimezone,
  getUserTimezone,
  getScheduleSuggestions,
  formatSmartSendTime,
  getSnoozeSuggestions,
  formatEventTime,
  getEventPosition,
  isToday,
  isYesterday,
  isThisWeek,
  isTomorrow,
  isSameDay,
  addHours,
  addDays,
  differenceInMinutes,
  type TranslationFn,
} from "../date-utils";

describe("date-utils", () => {
  // ========================================================================
  // DATE PARSING & VALIDATION
  // ========================================================================

  describe("parseDate", () => {
    it("returns null for null/undefined input", () => {
      expect(parseDate(null)).toBeNull();
      expect(parseDate(undefined)).toBeNull();
    });

    it("returns null for empty string", () => {
      expect(parseDate("")).toBeNull();
    });

    it("parses Date objects", () => {
      const date = new Date("2024-01-15T10:30:00Z");
      const result = parseDate(date);
      expect(result).toEqual(date);
    });

    it("returns null for invalid Date objects", () => {
      const invalidDate = new Date("invalid");
      expect(parseDate(invalidDate)).toBeNull();
    });

    it("parses numeric timestamps", () => {
      const timestamp = 1705315800000; // 2024-01-15T10:30:00Z
      const result = parseDate(timestamp);
      expect(result).toBeInstanceOf(Date);
      expect(result?.getTime()).toBe(timestamp);
    });

    it("returns null for invalid numeric values", () => {
      expect(parseDate(NaN)).toBeNull();
      expect(parseDate(Infinity)).toBeNull();
    });

    it("parses ISO 8601 strings", () => {
      const result = parseDate("2024-01-15T10:30:00Z");
      expect(result).toBeInstanceOf(Date);
      expect(result?.toISOString()).toBe("2024-01-15T10:30:00.000Z");
    });

    it("parses ISO date strings without time", () => {
      const result = parseDate("2024-01-15");
      expect(result).toBeInstanceOf(Date);
      expect(result?.getFullYear()).toBe(2024);
      expect(result?.getMonth()).toBe(0); // January
      expect(result?.getDate()).toBe(15);
    });

    it("parses common date string formats", () => {
      // Standard US format via native Date parsing
      const result = parseDate("January 15, 2024");
      expect(result).toBeInstanceOf(Date);
      expect(result?.getFullYear()).toBe(2024);
    });

    it("returns null for invalid date strings", () => {
      expect(parseDate("not-a-date")).toBeNull();
      expect(parseDate("invalid")).toBeNull();
    });

    it("handles timezone offset strings", () => {
      const result = parseDate("2024-01-15T10:30:00-05:00");
      expect(result).toBeInstanceOf(Date);
    });
  });

  describe("isValidDate", () => {
    it("returns true for valid dates", () => {
      expect(isValidDate(new Date())).toBe(true);
      expect(isValidDate(new Date("2024-01-15"))).toBe(true);
    });

    it("returns false for invalid dates", () => {
      expect(isValidDate(new Date("invalid"))).toBe(false);
    });

    it("returns false for non-Date values", () => {
      expect(isValidDate(null)).toBe(false);
      expect(isValidDate(undefined)).toBe(false);
      expect(isValidDate("2024-01-15")).toBe(false);
      expect(isValidDate(1705315800000)).toBe(false);
      expect(isValidDate({})).toBe(false);
    });
  });

  // ========================================================================
  // CONTEXTUAL TIME FORMATTING
  // ========================================================================

  describe("getContextualTime", () => {
    beforeEach(() => {
      vi.useFakeTimers();
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it("returns empty string for invalid input", () => {
      expect(getContextualTime("")).toBe("");
      expect(getContextualTime("invalid")).toBe("");
    });

    it('returns "Just now" for dates less than 1 minute ago', () => {
      const now = new Date("2024-01-15T10:30:00");
      vi.setSystemTime(now);

      const date = new Date("2024-01-15T10:29:45"); // 15 seconds ago
      expect(getContextualTime(date)).toBe("Just now");
    });

    it('returns "Moments ago" for dates 1-5 minutes ago', () => {
      const now = new Date("2024-01-15T10:30:00");
      vi.setSystemTime(now);

      const date = new Date("2024-01-15T10:27:00"); // 3 minutes ago
      expect(getContextualTime(date)).toBe("Moments ago");
    });

    it("returns minutes ago for dates 5-60 minutes ago", () => {
      const now = new Date("2024-01-15T10:30:00");
      vi.setSystemTime(now);

      const date = new Date("2024-01-15T10:07:00"); // 23 minutes ago
      expect(getContextualTime(date)).toBe("23m ago");
    });

    it("returns hours ago for today within 2 hours", () => {
      const now = new Date("2024-01-15T12:30:00");
      vi.setSystemTime(now);

      const date = new Date("2024-01-15T11:30:00"); // 1 hour ago
      expect(getContextualTime(date)).toBe("1h ago");
    });

    it("returns time for today more than 2 hours ago", () => {
      const now = new Date("2024-01-15T14:30:00");
      vi.setSystemTime(now);

      const date = new Date("2024-01-15T10:30:00"); // 4 hours ago
      expect(getContextualTime(date)).toBe("10:30 AM");
    });

    it('returns "Yesterday" for yesterday', () => {
      const now = new Date("2024-01-15T10:30:00");
      vi.setSystemTime(now);

      const date = new Date("2024-01-14T15:00:00");
      expect(getContextualTime(date)).toBe("Yesterday");
    });

    it("returns day name for this week", () => {
      // Use UTC dates to avoid timezone issues
      // Jan 17, 2024 is a Wednesday
      const now = new Date(2024, 0, 17, 10, 30, 0); // Wednesday Jan 17
      vi.setSystemTime(now);

      const date = new Date(2024, 0, 15, 15, 0, 0); // Monday Jan 15 (same week)
      expect(getContextualTime(date)).toBe("Monday");
    });

    it("returns month and day for this year", () => {
      const now = new Date("2024-06-15T10:30:00");
      vi.setSystemTime(now);

      const date = new Date("2024-01-15T15:00:00");
      expect(getContextualTime(date)).toBe("Jan 15");
    });

    it("returns full date for previous years", () => {
      const now = new Date("2024-01-15T10:30:00");
      vi.setSystemTime(now);

      const date = new Date("2023-06-15T15:00:00");
      expect(getContextualTime(date)).toBe("Jun 15, 2023");
    });

    it("uses custom translation function when provided", () => {
      const now = new Date("2024-01-15T10:30:00");
      vi.setSystemTime(now);

      const mockTranslator: TranslationFn = (key, params) => {
        if (key === "inbox.time.justNow") return "Right now";
        if (key === "inbox.time.minutesAgo") return `${params?.count} min ago`;
        return key;
      };

      const date = new Date("2024-01-15T10:29:45");
      expect(getContextualTime(date, mockTranslator)).toBe("Right now");

      const date2 = new Date("2024-01-15T10:15:00");
      expect(getContextualTime(date2, mockTranslator)).toBe("15 min ago");
    });

    it("parses string dates correctly", () => {
      const now = new Date("2024-01-15T10:30:00");
      vi.setSystemTime(now);

      expect(getContextualTime("2024-01-15T10:29:45")).toBe("Just now");
    });
  });

  // ========================================================================
  // RELATIVE TIME FORMATTING
  // ========================================================================

  describe("formatRelativeTime", () => {
    beforeEach(() => {
      vi.useFakeTimers();
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it("returns empty string for invalid input", () => {
      expect(formatRelativeTime("")).toBe("");
    });

    it("formats past dates with suffix by default", () => {
      const now = new Date("2024-01-15T10:30:00");
      vi.setSystemTime(now);

      const date = new Date("2024-01-15T08:30:00"); // 2 hours ago
      const result = formatRelativeTime(date);
      expect(result).toContain("ago");
    });

    it("formats future dates with suffix", () => {
      const now = new Date("2024-01-15T10:30:00");
      vi.setSystemTime(now);

      const date = new Date("2024-01-15T12:30:00"); // 2 hours from now
      const result = formatRelativeTime(date);
      expect(result).toContain("in");
    });

    it("can exclude suffix", () => {
      const now = new Date("2024-01-15T10:30:00");
      vi.setSystemTime(now);

      const date = new Date("2024-01-15T08:30:00");
      const result = formatRelativeTime(date, { addSuffix: false });
      expect(result).not.toContain("ago");
    });
  });

  describe("formatCountdown", () => {
    it("returns empty string for invalid input", () => {
      expect(formatCountdown("")).toBe("");
    });

    it('returns "Now" for past dates', () => {
      const now = new Date("2024-01-15T10:30:00");
      const past = new Date("2024-01-15T10:00:00");
      expect(formatCountdown(past, now)).toBe("Now");
    });

    it("formats seconds countdown", () => {
      const now = new Date("2024-01-15T10:30:00");
      const target = new Date("2024-01-15T10:30:45");
      expect(formatCountdown(target, now)).toBe("45s");
    });

    it("formats minutes and seconds countdown", () => {
      const now = new Date("2024-01-15T10:30:00");
      const target = new Date("2024-01-15T10:35:30");
      expect(formatCountdown(target, now)).toBe("5m 30s");
    });

    it("formats hours, minutes and seconds countdown", () => {
      const now = new Date("2024-01-15T10:30:00");
      const target = new Date("2024-01-15T13:45:30");
      expect(formatCountdown(target, now)).toBe("3h 15m 30s");
    });

    it("formats days, hours and minutes countdown", () => {
      const now = new Date("2024-01-15T10:30:00");
      const target = new Date("2024-01-18T15:45:00");
      expect(formatCountdown(target, now)).toBe("3d 5h 15m");
    });

    it("uses current time when now is not provided", () => {
      const future = addHours(new Date(), 2);
      const result = formatCountdown(future);
      expect(result).toContain("h");
    });
  });

  // ========================================================================
  // STANDARD DATE FORMATTING
  // ========================================================================

  describe("formatDate", () => {
    const testDate = new Date("2024-01-15T10:30:00");

    it("returns empty string for invalid input", () => {
      expect(formatDate("")).toBe("");
    });

    it("formats short date", () => {
      expect(formatDate(testDate, "short")).toBe("1/15/24");
    });

    it("formats medium date (default)", () => {
      expect(formatDate(testDate, "medium")).toBe("Jan 15, 2024");
      expect(formatDate(testDate)).toBe("Jan 15, 2024");
    });

    it("formats long date", () => {
      expect(formatDate(testDate, "long")).toBe("January 15, 2024");
    });

    it("formats full date", () => {
      expect(formatDate(testDate, "full")).toBe("Monday, January 15, 2024");
    });

    it("formats time only", () => {
      expect(formatDate(testDate, "time")).toBe("10:30 AM");
    });

    it("formats datetime", () => {
      expect(formatDate(testDate, "datetime")).toBe("Jan 15, 2024 10:30 AM");
    });

    it("parses string dates", () => {
      expect(formatDate("2024-01-15T10:30:00", "medium")).toBe("Jan 15, 2024");
    });
  });

  describe("formatDateCustom", () => {
    const testDate = new Date("2024-01-15T10:30:00");

    it("returns empty string for invalid input", () => {
      expect(formatDateCustom("", "yyyy-MM-dd")).toBe("");
    });

    it("formats with custom patterns", () => {
      expect(formatDateCustom(testDate, "yyyy-MM-dd")).toBe("2024-01-15");
      expect(formatDateCustom(testDate, "MM/dd/yyyy")).toBe("01/15/2024");
      expect(formatDateCustom(testDate, "EEEE")).toBe("Monday");
      expect(formatDateCustom(testDate, "h:mm a")).toBe("10:30 AM");
    });
  });

  describe("formatCalendarDate", () => {
    it("returns empty string for invalid input", () => {
      expect(formatCalendarDate("")).toBe("");
    });

    it("formats calendar date correctly", () => {
      // Use explicit local date constructor to avoid timezone issues
      const date = new Date(2024, 0, 15, 12, 0, 0); // Jan 15, 2024 is Monday
      expect(formatCalendarDate(date)).toBe("Monday, January 15");
    });
  });

  describe("formatTimeSlot", () => {
    it("returns empty string for invalid slots", () => {
      expect(
        formatTimeSlot({ start: new Date("invalid"), end: new Date() }),
      ).toBe("");
      expect(
        formatTimeSlot({ start: new Date(), end: new Date("invalid") }),
      ).toBe("");
    });

    it("formats time slot without timezone", () => {
      const slot = {
        start: new Date("2024-01-15T09:00:00"),
        end: new Date("2024-01-15T10:30:00"),
      };
      expect(formatTimeSlot(slot)).toBe("9:00am-10:30am");
    });

    it("formats time slot with timezone", () => {
      const slot = {
        start: new Date("2024-01-15T14:00:00Z"),
        end: new Date("2024-01-15T15:30:00Z"),
      };
      // Result depends on timezone, but should contain am/pm
      const result = formatTimeSlot(slot, "America/New_York");
      expect(result).toMatch(/\d{1,2}:\d{2}(am|pm)-\d{1,2}:\d{2}(am|pm)/);
    });

    it("formats PM times correctly", () => {
      const slot = {
        start: new Date("2024-01-15T14:00:00"),
        end: new Date("2024-01-15T17:30:00"),
      };
      expect(formatTimeSlot(slot)).toBe("2:00pm-5:30pm");
    });
  });

  describe("formatDateRange", () => {
    it("returns empty string for invalid inputs", () => {
      expect(formatDateRange("", "2024-01-20")).toBe("");
      expect(formatDateRange("2024-01-15", "")).toBe("");
    });

    it("formats same day range", () => {
      expect(formatDateRange("2024-01-15", "2024-01-15")).toBe("Jan 15, 2024");
    });

    it("formats same month range", () => {
      expect(formatDateRange("2024-01-15", "2024-01-20")).toBe(
        "Jan 15-20, 2024",
      );
    });

    it("formats same year range with different months", () => {
      expect(formatDateRange("2024-01-15", "2024-02-03")).toBe(
        "Jan 15 - Feb 3, 2024",
      );
    });

    it("formats different year range", () => {
      expect(formatDateRange("2023-12-15", "2024-01-03")).toBe(
        "Dec 15, 2023 - Jan 3, 2024",
      );
    });
  });

  // ========================================================================
  // TIMEZONE UTILITIES
  // ========================================================================

  describe("formatInTimezone", () => {
    it("returns empty string for invalid input", () => {
      expect(formatInTimezone("", "America/New_York", "h:mm a")).toBe("");
    });

    it("formats date in specified timezone", () => {
      const date = new Date("2024-01-15T15:00:00Z");
      const result = formatInTimezone(date, "America/New_York", "h:mm a");
      // UTC 15:00 = EST 10:00 (during standard time)
      expect(result).toBe("10:00 AM");
    });

    it("handles different timezones", () => {
      const date = new Date("2024-01-15T12:00:00Z");

      const nyTime = formatInTimezone(date, "America/New_York", "HH:mm");
      const laTime = formatInTimezone(date, "America/Los_Angeles", "HH:mm");
      const londonTime = formatInTimezone(date, "Europe/London", "HH:mm");

      // These should be different based on timezone offsets
      expect(nyTime).toBe("07:00");
      expect(laTime).toBe("04:00");
      expect(londonTime).toBe("12:00");
    });
  });

  describe("toTimezone", () => {
    it("returns null for invalid input", () => {
      expect(toTimezone("", "America/New_York")).toBeNull();
    });

    it("converts date to specified timezone", () => {
      const date = new Date("2024-01-15T15:00:00Z");
      const result = toTimezone(date, "America/New_York");
      expect(result).toBeInstanceOf(Date);
    });
  });

  describe("getUserTimezone", () => {
    it("returns a valid timezone string", () => {
      const tz = getUserTimezone();
      expect(typeof tz).toBe("string");
      expect(tz.length).toBeGreaterThan(0);
    });

    it("returns fallback on error", () => {
      // Mock Intl.DateTimeFormat to throw
      const originalDateTimeFormat = Intl.DateTimeFormat;
      const mockDateTimeFormat = function () {
        throw new Error("Not supported");
      } as unknown as typeof Intl.DateTimeFormat;
      mockDateTimeFormat.supportedLocalesOf =
        originalDateTimeFormat.supportedLocalesOf;

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (Intl as any).DateTimeFormat = mockDateTimeFormat;

      expect(getUserTimezone()).toBe("America/Los_Angeles");

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (Intl as any).DateTimeFormat = originalDateTimeFormat;
    });
  });

  // ========================================================================
  // DATE COMPARISON HELPERS
  // ========================================================================

  describe("date comparison helpers", () => {
    beforeEach(() => {
      vi.useFakeTimers();
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it("isToday returns true for today", () => {
      const now = new Date("2024-01-15T10:30:00");
      vi.setSystemTime(now);
      expect(isToday(new Date("2024-01-15T23:59:59"))).toBe(true);
      expect(isToday(new Date("2024-01-15T00:00:00"))).toBe(true);
      expect(isToday(new Date("2024-01-14T23:59:59"))).toBe(false);
    });

    it("isYesterday returns true for yesterday", () => {
      const now = new Date("2024-01-15T10:30:00");
      vi.setSystemTime(now);
      expect(isYesterday(new Date("2024-01-14T12:00:00"))).toBe(true);
      expect(isYesterday(new Date("2024-01-15T00:00:00"))).toBe(false);
    });

    it("isTomorrow returns true for tomorrow", () => {
      const now = new Date("2024-01-15T10:30:00");
      vi.setSystemTime(now);
      expect(isTomorrow(new Date("2024-01-16T12:00:00"))).toBe(true);
      expect(isTomorrow(new Date("2024-01-15T23:59:59"))).toBe(false);
    });

    it("isThisWeek returns true for dates in current week", () => {
      const now = new Date("2024-01-15T10:30:00"); // Monday
      vi.setSystemTime(now);
      expect(isThisWeek(new Date("2024-01-14T12:00:00"))).toBe(true); // Sunday (start of week)
      expect(isThisWeek(new Date("2024-01-20T12:00:00"))).toBe(true); // Saturday
      expect(isThisWeek(new Date("2024-01-21T00:00:00"))).toBe(false); // Next Sunday
    });

    it("isSameDay returns true for same calendar day", () => {
      const date1 = new Date("2024-01-15T08:00:00");
      const date2 = new Date("2024-01-15T23:00:00");
      const date3 = new Date("2024-01-16T08:00:00");

      expect(isSameDay(date1, date2)).toBe(true);
      expect(isSameDay(date1, date3)).toBe(false);
    });
  });

  // ========================================================================
  // DATE ARITHMETIC
  // ========================================================================

  describe("date arithmetic", () => {
    const baseDate = new Date("2024-01-15T10:30:00");

    it("addHours adds hours correctly", () => {
      expect(addHours(baseDate, 2).getHours()).toBe(12);
      expect(addHours(baseDate, -2).getHours()).toBe(8);
    });

    it("addDays adds days correctly", () => {
      expect(addDays(baseDate, 5).getDate()).toBe(20);
      expect(addDays(baseDate, -5).getDate()).toBe(10);
    });

    it("differenceInMinutes calculates correctly", () => {
      const later = new Date("2024-01-15T11:15:00");
      expect(differenceInMinutes(later, baseDate)).toBe(45);
    });
  });

  // ========================================================================
  // SMART SEND TIME HELPERS
  // ========================================================================

  describe("getScheduleSuggestions", () => {
    beforeEach(() => {
      vi.useFakeTimers();
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it("returns array of suggestions", () => {
      const now = new Date("2024-01-15T10:30:00");
      vi.setSystemTime(now);

      const suggestions = getScheduleSuggestions();
      expect(Array.isArray(suggestions)).toBe(true);
      expect(suggestions.length).toBeGreaterThan(0);
    });

    it("each suggestion has label and date", () => {
      const now = new Date("2024-01-15T10:30:00");
      vi.setSystemTime(now);

      const suggestions = getScheduleSuggestions();
      suggestions.forEach((s) => {
        expect(typeof s.label).toBe("string");
        expect(s.date).toBeInstanceOf(Date);
      });
    });

    it("suggestions are in the future", () => {
      const now = new Date("2024-01-15T10:30:00");
      vi.setSystemTime(now);

      const suggestions = getScheduleSuggestions();
      suggestions.forEach((s) => {
        expect(s.date.getTime()).toBeGreaterThan(now.getTime());
      });
    });

    it("uses provided base date", () => {
      const baseDate = new Date("2024-06-01T14:00:00");
      const suggestions = getScheduleSuggestions(baseDate);

      suggestions.forEach((s) => {
        expect(s.date.getTime()).toBeGreaterThan(baseDate.getTime());
      });
    });
  });

  describe("formatSmartSendTime", () => {
    beforeEach(() => {
      vi.useFakeTimers();
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it("returns empty string for invalid input", () => {
      expect(formatSmartSendTime("")).toBe("");
    });

    it('formats today with "Today at"', () => {
      const now = new Date("2024-01-15T10:30:00");
      vi.setSystemTime(now);

      const date = new Date("2024-01-15T14:00:00");
      expect(formatSmartSendTime(date)).toBe("Today at 2:00 PM");
    });

    it('formats tomorrow with "Tomorrow at"', () => {
      const now = new Date("2024-01-15T10:30:00");
      vi.setSystemTime(now);

      const date = new Date("2024-01-16T09:00:00");
      expect(formatSmartSendTime(date)).toBe("Tomorrow at 9:00 AM");
    });

    it("formats this week with day name", () => {
      const now = new Date("2024-01-15T10:30:00"); // Monday
      vi.setSystemTime(now);

      const date = new Date("2024-01-19T14:00:00"); // Friday
      expect(formatSmartSendTime(date)).toBe("Friday at 2:00 PM");
    });

    it("formats other dates with date and time", () => {
      const now = new Date("2024-01-15T10:30:00");
      vi.setSystemTime(now);

      const date = new Date("2024-02-01T09:00:00");
      expect(formatSmartSendTime(date)).toBe("Feb 1 at 9:00 AM");
    });
  });

  // ========================================================================
  // SNOOZE/REMINDER HELPERS
  // ========================================================================

  describe("getSnoozeSuggestions", () => {
    beforeEach(() => {
      vi.useFakeTimers();
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it("returns array of suggestions", () => {
      const now = new Date("2024-01-15T10:30:00");
      vi.setSystemTime(now);

      const suggestions = getSnoozeSuggestions();
      expect(Array.isArray(suggestions)).toBe(true);
      expect(suggestions.length).toBeGreaterThan(0);
    });

    it("includes tomorrow morning option", () => {
      const now = new Date("2024-01-15T10:30:00");
      vi.setSystemTime(now);

      const suggestions = getSnoozeSuggestions();
      const tomorrowMorning = suggestions.find((s) =>
        s.label.toLowerCase().includes("tomorrow morning"),
      );
      expect(tomorrowMorning).toBeDefined();
      expect(tomorrowMorning?.date.getHours()).toBe(9);
    });

    it("includes next week option", () => {
      const now = new Date("2024-01-15T10:30:00"); // Monday
      vi.setSystemTime(now);

      const suggestions = getSnoozeSuggestions();
      const nextWeek = suggestions.find((s) =>
        s.label.toLowerCase().includes("next week"),
      );
      expect(nextWeek).toBeDefined();
      // Next Monday from Jan 15 (Monday) is Jan 22
      expect(nextWeek?.date.getDate()).toBe(22);
    });
  });

  // ========================================================================
  // CALENDAR EVENT HELPERS
  // ========================================================================

  describe("formatEventTime", () => {
    it('returns "All day" for all-day events', () => {
      const start = new Date("2024-01-15T00:00:00");
      const end = new Date("2024-01-15T23:59:59");
      expect(formatEventTime(start, end, true)).toBe("All day");
    });

    it("formats event time range", () => {
      const start = new Date("2024-01-15T09:00:00");
      const end = new Date("2024-01-15T10:30:00");
      expect(formatEventTime(start, end)).toBe("9:00 AM - 10:30 AM");
    });

    it("returns empty string for invalid dates", () => {
      expect(formatEventTime("", "2024-01-15T10:00:00")).toBe("");
      expect(formatEventTime("2024-01-15T09:00:00", "")).toBe("");
    });

    it("handles PM times", () => {
      const start = new Date("2024-01-15T14:00:00");
      const end = new Date("2024-01-15T17:30:00");
      expect(formatEventTime(start, end)).toBe("2:00 PM - 5:30 PM");
    });
  });

  describe("getEventPosition", () => {
    it("calculates correct position for morning event", () => {
      const start = new Date("2024-01-15T09:30:00");
      const end = new Date("2024-01-15T10:30:00");

      const { top, height } = getEventPosition(start, end, 60, 0);

      // 9:30 = 9.5 hours from midnight, at 60px/hour = 570px
      expect(top).toBe(570);
      // 1 hour duration at 60px/hour = 60px
      expect(height).toBe(60);
    });

    it("calculates correct position with custom start hour", () => {
      const start = new Date("2024-01-15T09:00:00");
      const end = new Date("2024-01-15T10:00:00");

      const { top, height } = getEventPosition(start, end, 60, 8);

      // 9:00 is 1 hour from startHour (8), at 60px/hour = 60px
      expect(top).toBe(60);
      expect(height).toBe(60);
    });

    it("calculates correct position for 30-minute event", () => {
      const start = new Date("2024-01-15T14:00:00");
      const end = new Date("2024-01-15T14:30:00");

      const { top, height } = getEventPosition(start, end, 60, 0);

      expect(top).toBe(840); // 14 hours * 60px
      expect(height).toBe(30); // 30 minutes = 30px, but min height is 30
    });

    it("enforces minimum height of 30px", () => {
      const start = new Date("2024-01-15T10:00:00");
      const end = new Date("2024-01-15T10:10:00"); // 10 minutes

      const { height } = getEventPosition(start, end, 60, 0);

      // 10 minutes = 10px, but min is 30
      expect(height).toBe(30);
    });

    it("uses custom hour height", () => {
      const start = new Date("2024-01-15T12:00:00");
      const end = new Date("2024-01-15T13:00:00");

      const { top, height } = getEventPosition(start, end, 80, 0);

      expect(top).toBe(960); // 12 hours * 80px
      expect(height).toBe(80); // 1 hour * 80px
    });

    it("handles events starting before start hour", () => {
      const start = new Date("2024-01-15T06:00:00");
      const end = new Date("2024-01-15T07:00:00");

      const { top } = getEventPosition(start, end, 60, 8);

      // Event starts at 6, but startHour is 8, so position would be negative
      // But we clamp to 0
      expect(top).toBe(0);
    });
  });

  // ========================================================================
  // EDGE CASES
  // ========================================================================

  describe("edge cases", () => {
    it("handles leap year dates", () => {
      const leapDate = new Date("2024-02-29T12:00:00");
      expect(formatDate(leapDate, "medium")).toBe("Feb 29, 2024");
    });

    it("handles year boundaries", () => {
      const dec31 = new Date("2023-12-31T23:59:59");
      const jan1 = new Date("2024-01-01T00:00:01");

      expect(isSameDay(dec31, jan1)).toBe(false);
    });

    it("handles DST transitions", () => {
      // US DST starts second Sunday of March
      const beforeDST = new Date("2024-03-10T01:30:00"); // Before DST
      const afterDST = new Date("2024-03-10T03:30:00"); // After DST

      // Both should parse and format without errors
      expect(formatDate(beforeDST, "time")).toBeTruthy();
      expect(formatDate(afterDST, "time")).toBeTruthy();
    });

    it("handles midnight correctly", () => {
      const midnight = new Date("2024-01-15T00:00:00");
      expect(formatDate(midnight, "time")).toBe("12:00 AM");
    });

    it("handles noon correctly", () => {
      const noon = new Date("2024-01-15T12:00:00");
      expect(formatDate(noon, "time")).toBe("12:00 PM");
    });

    it("handles very old dates", () => {
      const oldDate = new Date("1900-01-01T12:00:00");
      expect(formatDate(oldDate, "medium")).toBe("Jan 1, 1900");
    });

    it("handles very future dates", () => {
      const futureDate = new Date("2100-12-31T12:00:00");
      expect(formatDate(futureDate, "medium")).toBe("Dec 31, 2100");
    });
  });

  // ========================================================================
  // PERFORMANCE TESTS
  // ========================================================================

  describe("performance", () => {
    it("handles large batches of date formatting efficiently", () => {
      const dates: Date[] = [];
      for (let i = 0; i < 1000; i++) {
        dates.push(new Date(Date.now() - i * 3600000)); // 1000 dates, 1 hour apart
      }

      const start = performance.now();
      dates.forEach((d) => formatDate(d, "medium"));
      const duration = performance.now() - start;

      // Should complete 1000 formats in under 100ms
      expect(duration).toBeLessThan(100);
    });
  });
});
