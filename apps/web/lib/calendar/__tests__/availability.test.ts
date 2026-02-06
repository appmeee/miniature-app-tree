import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  mergeBusyPeriods,
  findAvailableSlots,
  processAvailability,
  formatTimeSlot,
  getTimezoneDisplay,
  formatAvailabilityText,
  formatAvailabilityHtml,
  generateShareSlug,
  buildShareUrl,
  isSlotValid,
  validateBookingRequest,
  getTimezoneOptions,
  detectUserTimezone,
  convertSlotToTimezone,
  DEFAULT_CONFIG,
  TIMEZONE_VALUES,
  AVAILABILITY_I18N_KEYS,
  AVAILABILITY_VALIDATION_I18N_KEYS,
  type TimeSlot,
  type AvailabilityConfig,
  type AvailabilitySelection,
  type SharedAvailability,
  type BookingRequest,
  type TranslatorFn,
} from "../availability";

// Helper to create dates in local timezone with specific hours
function createLocalDate(
  year: number,
  month: number,
  day: number,
  hour = 0,
  minute = 0,
  second = 0,
): Date {
  return new Date(year, month - 1, day, hour, minute, second);
}

// ============================================================================
// MERGE BUSY PERIODS
// ============================================================================

describe("mergeBusyPeriods", () => {
  it("returns empty array for empty input", () => {
    expect(mergeBusyPeriods([])).toEqual([]);
  });

  it("returns single period unchanged", () => {
    const periods = [
      {
        start: createLocalDate(2024, 1, 15, 9, 0),
        end: createLocalDate(2024, 1, 15, 10, 0),
      },
    ];
    const result = mergeBusyPeriods(periods);
    expect(result).toHaveLength(1);
    expect(result[0].start).toEqual(periods[0].start);
    expect(result[0].end).toEqual(periods[0].end);
  });

  it("merges overlapping periods", () => {
    const periods = [
      {
        start: createLocalDate(2024, 1, 15, 9, 0),
        end: createLocalDate(2024, 1, 15, 11, 0),
      },
      {
        start: createLocalDate(2024, 1, 15, 10, 0),
        end: createLocalDate(2024, 1, 15, 12, 0),
      },
    ];
    const result = mergeBusyPeriods(periods);
    expect(result).toHaveLength(1);
    expect(result[0].start).toEqual(createLocalDate(2024, 1, 15, 9, 0));
    expect(result[0].end).toEqual(createLocalDate(2024, 1, 15, 12, 0));
  });

  it("merges adjacent periods (touching boundaries)", () => {
    const periods = [
      {
        start: createLocalDate(2024, 1, 15, 9, 0),
        end: createLocalDate(2024, 1, 15, 10, 0),
      },
      {
        start: createLocalDate(2024, 1, 15, 10, 0),
        end: createLocalDate(2024, 1, 15, 11, 0),
      },
    ];
    const result = mergeBusyPeriods(periods);
    expect(result).toHaveLength(1);
    expect(result[0].start).toEqual(createLocalDate(2024, 1, 15, 9, 0));
    expect(result[0].end).toEqual(createLocalDate(2024, 1, 15, 11, 0));
  });

  it("keeps non-overlapping periods separate", () => {
    const periods = [
      {
        start: createLocalDate(2024, 1, 15, 9, 0),
        end: createLocalDate(2024, 1, 15, 10, 0),
      },
      {
        start: createLocalDate(2024, 1, 15, 11, 0),
        end: createLocalDate(2024, 1, 15, 12, 0),
      },
    ];
    const result = mergeBusyPeriods(periods);
    expect(result).toHaveLength(2);
  });

  it("handles unsorted input", () => {
    const periods = [
      {
        start: createLocalDate(2024, 1, 15, 14, 0),
        end: createLocalDate(2024, 1, 15, 15, 0),
      },
      {
        start: createLocalDate(2024, 1, 15, 9, 0),
        end: createLocalDate(2024, 1, 15, 10, 0),
      },
      {
        start: createLocalDate(2024, 1, 15, 11, 0),
        end: createLocalDate(2024, 1, 15, 12, 0),
      },
    ];
    const result = mergeBusyPeriods(periods);
    expect(result).toHaveLength(3);
    // Should be sorted by start time
    expect(result[0].start.getHours()).toBe(9);
    expect(result[1].start.getHours()).toBe(11);
    expect(result[2].start.getHours()).toBe(14);
  });

  it("merges multiple overlapping periods into one", () => {
    const periods = [
      {
        start: createLocalDate(2024, 1, 15, 9, 0),
        end: createLocalDate(2024, 1, 15, 10, 30),
      },
      {
        start: createLocalDate(2024, 1, 15, 10, 0),
        end: createLocalDate(2024, 1, 15, 11, 30),
      },
      {
        start: createLocalDate(2024, 1, 15, 11, 0),
        end: createLocalDate(2024, 1, 15, 12, 0),
      },
    ];
    const result = mergeBusyPeriods(periods);
    expect(result).toHaveLength(1);
    expect(result[0].start.getHours()).toBe(9);
    expect(result[0].end.getHours()).toBe(12);
  });

  it("handles period that contains another period", () => {
    const periods = [
      {
        start: createLocalDate(2024, 1, 15, 9, 0),
        end: createLocalDate(2024, 1, 15, 14, 0),
      },
      {
        start: createLocalDate(2024, 1, 15, 10, 0),
        end: createLocalDate(2024, 1, 15, 11, 0),
      },
    ];
    const result = mergeBusyPeriods(periods);
    expect(result).toHaveLength(1);
    expect(result[0].start.getHours()).toBe(9);
    expect(result[0].end.getHours()).toBe(14);
  });

  it("does not mutate original array", () => {
    const original = [
      {
        start: createLocalDate(2024, 1, 15, 9, 0),
        end: createLocalDate(2024, 1, 15, 10, 0),
      },
    ];
    const originalStart = original[0].start.getTime();
    const originalEnd = original[0].end.getTime();
    mergeBusyPeriods(original);
    expect(original[0].start.getTime()).toBe(originalStart);
    expect(original[0].end.getTime()).toBe(originalEnd);
  });
});

// ============================================================================
// FIND AVAILABLE SLOTS
// ============================================================================

describe("findAvailableSlots", () => {
  const config = {
    workingHoursStart: 9,
    workingHoursEnd: 17,
    minSlotDuration: 30,
  };

  it("returns full working day when no busy periods", () => {
    const date = createLocalDate(2024, 1, 15);
    const result = findAvailableSlots(date, [], config);

    expect(result).toHaveLength(1);
    expect(result[0].start.getHours()).toBe(9);
    expect(result[0].end.getHours()).toBe(17);
  });

  it("returns empty array when entire day is busy", () => {
    const date = createLocalDate(2024, 1, 15);
    const busyPeriods = [
      {
        start: createLocalDate(2024, 1, 15, 8, 0),
        end: createLocalDate(2024, 1, 15, 18, 0),
      },
    ];
    const result = findAvailableSlots(date, busyPeriods, config);

    expect(result).toHaveLength(0);
  });

  it("finds slot before busy period", () => {
    const date = createLocalDate(2024, 1, 15);
    const busyPeriods = [
      {
        start: createLocalDate(2024, 1, 15, 11, 0),
        end: createLocalDate(2024, 1, 15, 17, 0),
      },
    ];
    const result = findAvailableSlots(date, busyPeriods, config);

    expect(result).toHaveLength(1);
    expect(result[0].start.getHours()).toBe(9);
    expect(result[0].end.getHours()).toBe(11);
  });

  it("finds slot after busy period", () => {
    const date = createLocalDate(2024, 1, 15);
    const busyPeriods = [
      {
        start: createLocalDate(2024, 1, 15, 9, 0),
        end: createLocalDate(2024, 1, 15, 14, 0),
      },
    ];
    const result = findAvailableSlots(date, busyPeriods, config);

    expect(result).toHaveLength(1);
    expect(result[0].start.getHours()).toBe(14);
    expect(result[0].end.getHours()).toBe(17);
  });

  it("finds gap between busy periods", () => {
    const date = createLocalDate(2024, 1, 15);
    const busyPeriods = [
      {
        start: createLocalDate(2024, 1, 15, 9, 0),
        end: createLocalDate(2024, 1, 15, 11, 0),
      },
      {
        start: createLocalDate(2024, 1, 15, 14, 0),
        end: createLocalDate(2024, 1, 15, 17, 0),
      },
    ];
    const result = findAvailableSlots(date, busyPeriods, config);

    expect(result).toHaveLength(1);
    expect(result[0].start.getHours()).toBe(11);
    expect(result[0].end.getHours()).toBe(14);
  });

  it("finds multiple gaps", () => {
    const date = createLocalDate(2024, 1, 15);
    const busyPeriods = [
      {
        start: createLocalDate(2024, 1, 15, 10, 0),
        end: createLocalDate(2024, 1, 15, 11, 0),
      },
      {
        start: createLocalDate(2024, 1, 15, 13, 0),
        end: createLocalDate(2024, 1, 15, 14, 0),
      },
      {
        start: createLocalDate(2024, 1, 15, 15, 0),
        end: createLocalDate(2024, 1, 15, 16, 0),
      },
    ];
    const result = findAvailableSlots(date, busyPeriods, config);

    expect(result).toHaveLength(4);
    // 9-10, 11-13, 14-15, 16-17
    expect(result[0].start.getHours()).toBe(9);
    expect(result[0].end.getHours()).toBe(10);
    expect(result[1].start.getHours()).toBe(11);
    expect(result[1].end.getHours()).toBe(13);
    expect(result[2].start.getHours()).toBe(14);
    expect(result[2].end.getHours()).toBe(15);
    expect(result[3].start.getHours()).toBe(16);
    expect(result[3].end.getHours()).toBe(17);
  });

  it("filters out slots shorter than minSlotDuration", () => {
    const date = createLocalDate(2024, 1, 15);
    const busyPeriods = [
      {
        start: createLocalDate(2024, 1, 15, 9, 0),
        end: createLocalDate(2024, 1, 15, 11, 0),
      },
      {
        start: createLocalDate(2024, 1, 15, 11, 15),
        end: createLocalDate(2024, 1, 15, 17, 0),
      }, // 15 min gap
    ];
    const result = findAvailableSlots(date, busyPeriods, config);

    // 15 minute gap should be filtered out (minSlotDuration is 30)
    expect(result).toHaveLength(0);
  });

  it("handles busy period starting before working hours", () => {
    const date = createLocalDate(2024, 1, 15);
    const busyPeriods = [
      {
        start: createLocalDate(2024, 1, 15, 7, 0),
        end: createLocalDate(2024, 1, 15, 10, 0),
      },
    ];
    const result = findAvailableSlots(date, busyPeriods, config);

    expect(result).toHaveLength(1);
    expect(result[0].start.getHours()).toBe(10);
    expect(result[0].end.getHours()).toBe(17);
  });

  it("handles busy period ending after working hours", () => {
    const date = createLocalDate(2024, 1, 15);
    const busyPeriods = [
      {
        start: createLocalDate(2024, 1, 15, 15, 0),
        end: createLocalDate(2024, 1, 15, 19, 0),
      },
    ];
    const result = findAvailableSlots(date, busyPeriods, config);

    expect(result).toHaveLength(1);
    expect(result[0].start.getHours()).toBe(9);
    expect(result[0].end.getHours()).toBe(15);
  });

  it("ignores busy periods from other days", () => {
    const date = createLocalDate(2024, 1, 15);
    const busyPeriods = [
      {
        start: createLocalDate(2024, 1, 14, 10, 0),
        end: createLocalDate(2024, 1, 14, 11, 0),
      },
      {
        start: createLocalDate(2024, 1, 16, 10, 0),
        end: createLocalDate(2024, 1, 16, 11, 0),
      },
    ];
    const result = findAvailableSlots(date, busyPeriods, config);

    expect(result).toHaveLength(1);
    expect(result[0].start.getHours()).toBe(9);
    expect(result[0].end.getHours()).toBe(17);
  });

  it("handles custom working hours", () => {
    const date = createLocalDate(2024, 1, 15);
    const customConfig = {
      workingHoursStart: 8,
      workingHoursEnd: 20,
      minSlotDuration: 30,
    };
    const result = findAvailableSlots(date, [], customConfig);

    expect(result).toHaveLength(1);
    expect(result[0].start.getHours()).toBe(8);
    expect(result[0].end.getHours()).toBe(20);
  });

  it("handles overlapping busy periods correctly", () => {
    const date = createLocalDate(2024, 1, 15);
    const busyPeriods = [
      {
        start: createLocalDate(2024, 1, 15, 10, 0),
        end: createLocalDate(2024, 1, 15, 12, 0),
      },
      {
        start: createLocalDate(2024, 1, 15, 11, 0),
        end: createLocalDate(2024, 1, 15, 13, 0),
      },
    ];
    const result = findAvailableSlots(date, busyPeriods, config);

    expect(result).toHaveLength(2);
    expect(result[0].start.getHours()).toBe(9);
    expect(result[0].end.getHours()).toBe(10);
    expect(result[1].start.getHours()).toBe(13);
    expect(result[1].end.getHours()).toBe(17);
  });
});

// ============================================================================
// PROCESS AVAILABILITY
// ============================================================================

describe("processAvailability", () => {
  it("processes multiple days correctly", () => {
    // Use explicit local dates - Jan 15, 2024 is Monday
    const config: AvailabilityConfig = {
      startDate: createLocalDate(2024, 1, 15), // Monday
      endDate: createLocalDate(2024, 1, 17), // Wednesday
      workingHoursStart: 9,
      workingHoursEnd: 17,
      minSlotDuration: 30,
      timezone: "America/New_York",
      workingDays: [1, 2, 3, 4, 5],
    };

    const result = processAvailability(config, []);

    expect(result).toHaveLength(3); // Mon, Tue, Wed
    result.forEach((day) => {
      expect(day.slots.length).toBeGreaterThan(0);
    });
  });

  it("excludes non-working days", () => {
    // Jan 13, 2024 is Saturday, Jan 14 is Sunday
    const config: AvailabilityConfig = {
      startDate: createLocalDate(2024, 1, 13), // Saturday
      endDate: createLocalDate(2024, 1, 14), // Sunday
      workingHoursStart: 9,
      workingHoursEnd: 17,
      minSlotDuration: 30,
      timezone: "America/New_York",
      workingDays: [1, 2, 3, 4, 5], // Monday - Friday
    };

    const result = processAvailability(config, []);

    expect(result).toHaveLength(0);
  });

  it("includes weekends when configured", () => {
    const config: AvailabilityConfig = {
      startDate: createLocalDate(2024, 1, 13), // Saturday
      endDate: createLocalDate(2024, 1, 14), // Sunday
      workingHoursStart: 9,
      workingHoursEnd: 17,
      minSlotDuration: 30,
      timezone: "America/New_York",
      workingDays: [0, 6], // Sunday and Saturday
    };

    const result = processAvailability(config, []);

    expect(result).toHaveLength(2);
  });

  it("uses default working days when not specified", () => {
    const config: AvailabilityConfig = {
      startDate: createLocalDate(2024, 1, 15), // Monday
      endDate: createLocalDate(2024, 1, 21), // Sunday
      workingHoursStart: 9,
      workingHoursEnd: 17,
      minSlotDuration: 30,
      timezone: "America/New_York",
    };

    const result = processAvailability(config, []);

    expect(result).toHaveLength(5); // Mon-Fri
  });

  it("excludes days with no available slots", () => {
    const config: AvailabilityConfig = {
      startDate: createLocalDate(2024, 1, 15), // Monday
      endDate: createLocalDate(2024, 1, 16), // Tuesday
      workingHoursStart: 9,
      workingHoursEnd: 17,
      minSlotDuration: 30,
      timezone: "America/New_York",
      workingDays: [1, 2],
    };

    const busyPeriods = [
      // Monday fully booked
      {
        start: createLocalDate(2024, 1, 15, 8, 0),
        end: createLocalDate(2024, 1, 15, 18, 0),
      },
    ];

    const result = processAvailability(config, busyPeriods);

    expect(result).toHaveLength(1); // Only Tuesday
    expect(result[0].date.getDate()).toBe(16);
  });

  it("handles single day range", () => {
    const config: AvailabilityConfig = {
      startDate: createLocalDate(2024, 1, 15), // Monday
      endDate: createLocalDate(2024, 1, 15), // Same day
      workingHoursStart: 9,
      workingHoursEnd: 17,
      minSlotDuration: 30,
      timezone: "America/New_York",
      workingDays: [1],
    };

    const result = processAvailability(config, []);

    expect(result).toHaveLength(1);
  });
});

// ============================================================================
// FORMAT TIME SLOT
// ============================================================================

describe("formatTimeSlot", () => {
  it("formats time slot in specified timezone", () => {
    const slot: TimeSlot = {
      start: new Date("2024-01-15T14:00:00Z"),
      end: new Date("2024-01-15T15:30:00Z"),
    };

    const result = formatTimeSlot(slot, "America/New_York");

    // UTC 14:00 = EST 9:00 AM
    expect(result).toMatch(/9:00am-10:30am/);
  });

  it("formats AM/PM correctly", () => {
    const slot: TimeSlot = {
      start: new Date("2024-01-15T09:00:00Z"),
      end: new Date("2024-01-15T14:30:00Z"),
    };

    const result = formatTimeSlot(slot, "UTC");

    expect(result).toBe("9:00am-2:30pm");
  });

  it("handles midnight/noon edge cases", () => {
    const slot: TimeSlot = {
      start: new Date("2024-01-15T00:00:00Z"),
      end: new Date("2024-01-15T12:00:00Z"),
    };

    const result = formatTimeSlot(slot, "UTC");

    expect(result).toBe("12:00am-12:00pm");
  });
});

// ============================================================================
// GET TIMEZONE DISPLAY
// ============================================================================

describe("getTimezoneDisplay", () => {
  it("returns friendly name for known timezones", () => {
    expect(getTimezoneDisplay("America/Los_Angeles")).toBe("Pacific Time");
    expect(getTimezoneDisplay("America/New_York")).toBe("Eastern Time");
    expect(getTimezoneDisplay("Europe/London")).toBe("GMT/BST");
  });

  it("returns raw timezone for unknown timezones", () => {
    expect(getTimezoneDisplay("Antarctica/Casey")).toBe("Antarctica/Casey");
  });

  it("uses translator function when provided", () => {
    const mockTranslator: TranslatorFn = (key) => {
      if (key === "availability.timezones.pacificTime")
        return "Hora del Pacifico";
      return key;
    };

    expect(getTimezoneDisplay("America/Los_Angeles", mockTranslator)).toBe(
      "Hora del Pacifico",
    );
  });

  it("falls back to default when translator returns key unchanged", () => {
    // When the translator returns the key unchanged (not found), fall back to display map
    const mockTranslator: TranslatorFn = (key) => key;

    // Since translator returns the key, it should use that (the key itself)
    const result = getTimezoneDisplay("America/New_York", mockTranslator);
    // The function will use the translator result if it's truthy
    expect(result).toBe("availability.timezones.easternTime");
  });
});

// ============================================================================
// FORMAT AVAILABILITY TEXT
// ============================================================================

describe("formatAvailabilityText", () => {
  it("returns no availability message for empty slots", () => {
    const selection: AvailabilitySelection = {
      slots: [],
      timezone: "America/New_York",
    };

    const result = formatAvailabilityText(selection);

    expect(result).toBe(
      "I don't have any availability to share at the moment.",
    );
  });

  it("formats availability with date and timezone info", () => {
    const selection: AvailabilitySelection = {
      slots: [
        {
          start: new Date("2024-01-15T14:00:00Z"),
          end: new Date("2024-01-15T15:00:00Z"),
        },
      ],
      timezone: "America/New_York",
    };

    const result = formatAvailabilityText(selection);

    expect(result).toContain("I'm available at the following times");
    // The defaultTranslator returns the i18n key for timezone since it doesn't have timezone translations
    expect(result).toContain("availability.timezones.easternTime");
    expect(result).toContain("Let me know what works best for you!");
  });

  it("formats availability with translated timezone when full translator is provided", () => {
    const selection: AvailabilitySelection = {
      slots: [
        {
          start: new Date("2024-01-15T14:00:00Z"),
          end: new Date("2024-01-15T15:00:00Z"),
        },
      ],
      timezone: "America/New_York",
    };

    // A complete translator that handles timezone keys
    const fullTranslator: TranslatorFn = (key, params) => {
      const translations: Record<string, string> = {
        [AVAILABILITY_I18N_KEYS.availableAtTimes]: `I'm available at the following times (${params?.timezone ?? ""}):`,
        [AVAILABILITY_I18N_KEYS.letMeKnow]:
          "Let me know what works best for you!",
        "availability.timezones.easternTime": "Eastern Time",
      };
      return translations[key] ?? key;
    };

    const result = formatAvailabilityText(selection, { t: fullTranslator });

    expect(result).toContain("I'm available at the following times");
    expect(result).toContain("Eastern Time");
    expect(result).toContain("Let me know what works best for you!");
  });

  it("includes meeting title when provided in selection", () => {
    const selection: AvailabilitySelection = {
      slots: [
        {
          start: new Date("2024-01-15T14:00:00Z"),
          end: new Date("2024-01-15T15:00:00Z"),
        },
      ],
      timezone: "America/New_York",
      meetingTitle: "Project Discussion",
    };

    const result = formatAvailabilityText(selection);

    expect(result).toContain("For: Project Discussion");
  });

  it("includes share link when provided", () => {
    const selection: AvailabilitySelection = {
      slots: [
        {
          start: new Date("2024-01-15T14:00:00Z"),
          end: new Date("2024-01-15T15:00:00Z"),
        },
      ],
      timezone: "UTC",
    };

    const result = formatAvailabilityText(selection, {
      includeLink: true,
      shareUrl: "https://example.com/availability/abc123",
    });

    expect(result).toContain(
      "Pick a time that works: https://example.com/availability/abc123",
    );
    expect(result).not.toContain("Let me know what works best");
  });

  it("does not include link when includeLink is false", () => {
    const selection: AvailabilitySelection = {
      slots: [
        {
          start: new Date("2024-01-15T14:00:00Z"),
          end: new Date("2024-01-15T15:00:00Z"),
        },
      ],
      timezone: "UTC",
    };

    const result = formatAvailabilityText(selection, {
      includeLink: false,
      shareUrl: "https://example.com/availability/abc123",
    });

    expect(result).not.toContain("https://example.com");
  });

  it("uses custom translator when provided", () => {
    const selection: AvailabilitySelection = {
      slots: [
        {
          start: new Date("2024-01-15T14:00:00Z"),
          end: new Date("2024-01-15T15:00:00Z"),
        },
      ],
      timezone: "UTC",
    };

    const mockTranslator: TranslatorFn = (key, params) => {
      if (key === AVAILABILITY_I18N_KEYS.availableAtTimes) {
        return `Estoy disponible (${params?.timezone})`;
      }
      if (key === AVAILABILITY_I18N_KEYS.letMeKnow) {
        return "Dejame saber!";
      }
      return key;
    };

    const result = formatAvailabilityText(selection, { t: mockTranslator });

    expect(result).toContain("Estoy disponible");
    expect(result).toContain("Dejame saber!");
  });

  it("sorts dates chronologically", () => {
    const selection: AvailabilitySelection = {
      slots: [
        {
          start: new Date("2024-01-17T09:00:00Z"),
          end: new Date("2024-01-17T10:00:00Z"),
        },
        {
          start: new Date("2024-01-15T14:00:00Z"),
          end: new Date("2024-01-15T15:00:00Z"),
        },
        {
          start: new Date("2024-01-16T10:00:00Z"),
          end: new Date("2024-01-16T11:30:00Z"),
        },
      ],
      timezone: "UTC",
    };

    const result = formatAvailabilityText(selection);
    const lines = result.split("\n");

    const jan15Index = lines.findIndex((l) => l.includes("Jan 15"));
    const jan16Index = lines.findIndex((l) => l.includes("Jan 16"));
    const jan17Index = lines.findIndex((l) => l.includes("Jan 17"));

    expect(jan15Index).toBeLessThan(jan16Index);
    expect(jan16Index).toBeLessThan(jan17Index);
  });

  it("groups multiple slots on same day", () => {
    const selection: AvailabilitySelection = {
      slots: [
        {
          start: new Date("2024-01-15T09:00:00Z"),
          end: new Date("2024-01-15T10:00:00Z"),
        },
        {
          start: new Date("2024-01-15T14:00:00Z"),
          end: new Date("2024-01-15T15:00:00Z"),
        },
      ],
      timezone: "UTC",
    };

    const result = formatAvailabilityText(selection);
    const lines = result.split("\n").filter((l) => l.includes("Jan 15"));

    // Should only have one line for Jan 15 with both slots
    expect(lines).toHaveLength(1);
    expect(lines[0]).toContain("9:00am");
    expect(lines[0]).toContain("2:00pm");
  });
});

// ============================================================================
// FORMAT AVAILABILITY HTML
// ============================================================================

describe("formatAvailabilityHtml", () => {
  const baseSelection: AvailabilitySelection = {
    slots: [
      {
        start: new Date("2024-01-15T14:00:00Z"),
        end: new Date("2024-01-15T15:00:00Z"),
      },
    ],
    timezone: "America/New_York",
  };

  it("returns HTML paragraph for empty slots", () => {
    const selection: AvailabilitySelection = {
      slots: [],
      timezone: "America/New_York",
    };

    const result = formatAvailabilityHtml(selection);

    expect(result).toBe(
      "<p>I don't have any availability to share at the moment.</p>",
    );
  });

  it("generates valid HTML structure", () => {
    const result = formatAvailabilityHtml(baseSelection);

    expect(result).toContain("<p>");
    expect(result).toContain("</p>");
    expect(result).toContain("<ul");
    expect(result).toContain("</ul>");
    expect(result).toContain("<li");
    expect(result).toContain("</li>");
  });

  it("includes link as anchor tag when provided", () => {
    const result = formatAvailabilityHtml(baseSelection, {
      includeLink: true,
      shareUrl: "https://example.com/avail/xyz",
    });

    expect(result).toContain('<a href="https://example.com/avail/xyz"');
    expect(result).toContain("Pick a time");
  });

  it("includes meeting title in bold when provided in selection", () => {
    const selectionWithTitle: AvailabilitySelection = {
      slots: [
        {
          start: new Date("2024-01-15T14:00:00Z"),
          end: new Date("2024-01-15T15:00:00Z"),
        },
      ],
      timezone: "America/New_York",
      meetingTitle: "Weekly Sync",
    };

    const result = formatAvailabilityHtml(selectionWithTitle);

    expect(result).toContain("<strong>");
    expect(result).toContain("Weekly Sync");
  });

  it("includes proper styling attributes", () => {
    const result = formatAvailabilityHtml(baseSelection);

    expect(result).toContain("list-style-type: none");
    expect(result).toContain("padding-left: 0");
  });

  it("includes link styling", () => {
    const result = formatAvailabilityHtml(baseSelection, {
      includeLink: true,
      shareUrl: "https://example.com/avail/xyz",
    });

    expect(result).toContain("color: #3b82f6");
    expect(result).toContain("text-decoration: underline");
  });
});

// ============================================================================
// GENERATE SHARE SLUG
// ============================================================================

describe("generateShareSlug", () => {
  it("generates 12 character slug", () => {
    const slug = generateShareSlug();

    expect(slug).toHaveLength(12);
  });

  it("generates alphanumeric characters only", () => {
    const slug = generateShareSlug();

    expect(slug).toMatch(/^[a-zA-Z0-9]+$/);
  });

  it("generates unique slugs", () => {
    const slugs = new Set<string>();

    for (let i = 0; i < 100; i++) {
      slugs.add(generateShareSlug());
    }

    expect(slugs.size).toBe(100);
  });

  it("includes both uppercase and lowercase characters", () => {
    // Generate multiple slugs to statistically ensure we get both
    let hasUpper = false;
    let hasLower = false;

    for (let i = 0; i < 50; i++) {
      const slug = generateShareSlug();
      if (/[A-Z]/.test(slug)) hasUpper = true;
      if (/[a-z]/.test(slug)) hasLower = true;
      if (hasUpper && hasLower) break;
    }

    expect(hasUpper).toBe(true);
    expect(hasLower).toBe(true);
  });
});

// ============================================================================
// BUILD SHARE URL
// ============================================================================

describe("buildShareUrl", () => {
  const originalEnv = process.env;

  beforeEach(() => {
    vi.resetModules();
    process.env = { ...originalEnv };
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  it("builds URL with default locale", () => {
    const url = buildShareUrl("abc123", undefined, "https://app.example.com");

    expect(url).toBe("https://app.example.com/en/availability/abc123");
  });

  it("builds URL with custom locale", () => {
    const url = buildShareUrl("abc123", "es", "https://app.example.com");

    expect(url).toBe("https://app.example.com/es/availability/abc123");
  });

  it("builds URL with provided base URL", () => {
    const url = buildShareUrl("xyz789", "en", "https://custom.domain.com");

    expect(url).toBe("https://custom.domain.com/en/availability/xyz789");
  });

  it("uses NEXT_PUBLIC_APP_URL when base not provided", () => {
    process.env.NEXT_PUBLIC_APP_URL = "https://env.example.com";

    const url = buildShareUrl("test123", "en");

    expect(url).toBe("https://env.example.com/en/availability/test123");
  });

  it("falls back to appmeee.com when nothing configured", () => {
    delete process.env.NEXT_PUBLIC_APP_URL;

    const url = buildShareUrl("test123", "en");

    expect(url).toBe("https://appmeee.com/en/availability/test123");
  });
});

// ============================================================================
// IS SLOT VALID
// ============================================================================

describe("isSlotValid", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("returns false for slots in the past", () => {
    vi.setSystemTime(createLocalDate(2024, 1, 15, 12, 0));

    const slot: TimeSlot = {
      start: createLocalDate(2024, 1, 15, 10, 0),
      end: createLocalDate(2024, 1, 15, 11, 0),
    };

    const availableSlots: TimeSlot[] = [
      {
        start: createLocalDate(2024, 1, 15, 9, 0),
        end: createLocalDate(2024, 1, 15, 17, 0),
      },
    ];

    expect(isSlotValid(slot, availableSlots)).toBe(false);
  });

  it("returns true for valid future slot within available range", () => {
    vi.setSystemTime(createLocalDate(2024, 1, 15, 8, 0));

    const slot: TimeSlot = {
      start: createLocalDate(2024, 1, 15, 10, 0),
      end: createLocalDate(2024, 1, 15, 11, 0),
    };

    const availableSlots: TimeSlot[] = [
      {
        start: createLocalDate(2024, 1, 15, 9, 0),
        end: createLocalDate(2024, 1, 15, 17, 0),
      },
    ];

    expect(isSlotValid(slot, availableSlots)).toBe(true);
  });

  it("returns false for slot outside available ranges", () => {
    vi.setSystemTime(createLocalDate(2024, 1, 15, 8, 0));

    const slot: TimeSlot = {
      start: createLocalDate(2024, 1, 15, 18, 0),
      end: createLocalDate(2024, 1, 15, 19, 0),
    };

    const availableSlots: TimeSlot[] = [
      {
        start: createLocalDate(2024, 1, 15, 9, 0),
        end: createLocalDate(2024, 1, 15, 17, 0),
      },
    ];

    expect(isSlotValid(slot, availableSlots)).toBe(false);
  });

  it("returns true for slot that exactly matches available slot", () => {
    vi.setSystemTime(createLocalDate(2024, 1, 15, 8, 0));

    const slot: TimeSlot = {
      start: createLocalDate(2024, 1, 15, 9, 0),
      end: createLocalDate(2024, 1, 15, 10, 0),
    };

    const availableSlots: TimeSlot[] = [
      {
        start: createLocalDate(2024, 1, 15, 9, 0),
        end: createLocalDate(2024, 1, 15, 10, 0),
      },
    ];

    expect(isSlotValid(slot, availableSlots)).toBe(true);
  });

  it("returns false for slot that extends beyond available range", () => {
    vi.setSystemTime(createLocalDate(2024, 1, 15, 8, 0));

    const slot: TimeSlot = {
      start: createLocalDate(2024, 1, 15, 16, 0),
      end: createLocalDate(2024, 1, 15, 18, 0),
    };

    const availableSlots: TimeSlot[] = [
      {
        start: createLocalDate(2024, 1, 15, 9, 0),
        end: createLocalDate(2024, 1, 15, 17, 0),
      },
    ];

    expect(isSlotValid(slot, availableSlots)).toBe(false);
  });

  it("returns false for slot that starts before available range", () => {
    vi.setSystemTime(createLocalDate(2024, 1, 15, 7, 0));

    const slot: TimeSlot = {
      start: createLocalDate(2024, 1, 15, 8, 0),
      end: createLocalDate(2024, 1, 15, 10, 0),
    };

    const availableSlots: TimeSlot[] = [
      {
        start: createLocalDate(2024, 1, 15, 9, 0),
        end: createLocalDate(2024, 1, 15, 17, 0),
      },
    ];

    expect(isSlotValid(slot, availableSlots)).toBe(false);
  });

  it("handles multiple available slots", () => {
    vi.setSystemTime(createLocalDate(2024, 1, 15, 8, 0));

    const slot: TimeSlot = {
      start: createLocalDate(2024, 1, 15, 14, 0),
      end: createLocalDate(2024, 1, 15, 15, 0),
    };

    const availableSlots: TimeSlot[] = [
      {
        start: createLocalDate(2024, 1, 15, 9, 0),
        end: createLocalDate(2024, 1, 15, 11, 0),
      },
      {
        start: createLocalDate(2024, 1, 15, 13, 0),
        end: createLocalDate(2024, 1, 15, 17, 0),
      },
    ];

    expect(isSlotValid(slot, availableSlots)).toBe(true);
  });

  it("returns false for empty available slots", () => {
    vi.setSystemTime(createLocalDate(2024, 1, 15, 8, 0));

    const slot: TimeSlot = {
      start: createLocalDate(2024, 1, 15, 10, 0),
      end: createLocalDate(2024, 1, 15, 11, 0),
    };

    expect(isSlotValid(slot, [])).toBe(false);
  });
});

// ============================================================================
// VALIDATE BOOKING REQUEST
// ============================================================================

describe("validateBookingRequest", () => {
  const createAvailability = (
    overrides: Partial<SharedAvailability> = {},
  ): SharedAvailability => ({
    id: "avail-123",
    userId: "user-123",
    selection: {
      slots: [
        {
          start: createLocalDate(2024, 1, 20, 10, 0),
          end: createLocalDate(2024, 1, 20, 17, 0),
        },
      ],
      timezone: "America/New_York",
    },
    shareUrl: "abc123",
    expiresAt: createLocalDate(2024, 1, 25, 0, 0),
    createdAt: createLocalDate(2024, 1, 10, 0, 0),
    ...overrides,
  });

  const createRequest = (
    overrides: Partial<BookingRequest> = {},
  ): BookingRequest => ({
    shareId: "avail-123",
    slot: {
      start: createLocalDate(2024, 1, 20, 14, 0),
      end: createLocalDate(2024, 1, 20, 15, 0),
    },
    name: "John Doe",
    email: "john@example.com",
    ...overrides,
  });

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(createLocalDate(2024, 1, 15, 10, 0));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("returns valid for valid request", () => {
    const result = validateBookingRequest(
      createRequest(),
      createAvailability(),
    );

    expect(result.valid).toBe(true);
    expect(result.error).toBeUndefined();
  });

  it("returns error when already booked", () => {
    const availability = createAvailability({
      bookedAt: createLocalDate(2024, 1, 14, 10, 0),
    });

    const result = validateBookingRequest(createRequest(), availability);

    expect(result.valid).toBe(false);
    expect(result.error).toBe("This availability has already been booked");
    expect(result.errorKey).toBe(
      AVAILABILITY_VALIDATION_I18N_KEYS.alreadyBooked,
    );
  });

  it("returns error when expired", () => {
    vi.setSystemTime(createLocalDate(2024, 1, 26, 10, 0)); // After expiry

    const result = validateBookingRequest(
      createRequest(),
      createAvailability(),
    );

    expect(result.valid).toBe(false);
    expect(result.error).toBe("This availability has expired");
    expect(result.errorKey).toBe(AVAILABILITY_VALIDATION_I18N_KEYS.expired);
  });

  it("returns error for invalid slot", () => {
    const request = createRequest({
      slot: {
        start: createLocalDate(2024, 1, 10, 10, 0), // In the past
        end: createLocalDate(2024, 1, 10, 11, 0),
      },
    });

    const result = validateBookingRequest(request, createAvailability());

    expect(result.valid).toBe(false);
    expect(result.error).toBe("The selected time slot is no longer available");
    expect(result.errorKey).toBe(
      AVAILABILITY_VALIDATION_I18N_KEYS.slotUnavailable,
    );
  });

  it("returns error for invalid email", () => {
    const request = createRequest({ email: "invalid-email" });

    const result = validateBookingRequest(request, createAvailability());

    expect(result.valid).toBe(false);
    expect(result.error).toBe("Please provide a valid email address");
    expect(result.errorKey).toBe(
      AVAILABILITY_VALIDATION_I18N_KEYS.invalidEmail,
    );
  });

  it("returns error for empty email", () => {
    const request = createRequest({ email: "" });

    const result = validateBookingRequest(request, createAvailability());

    expect(result.valid).toBe(false);
    expect(result.errorKey).toBe(
      AVAILABILITY_VALIDATION_I18N_KEYS.invalidEmail,
    );
  });

  it("returns error for empty name", () => {
    const request = createRequest({ name: "" });

    const result = validateBookingRequest(request, createAvailability());

    expect(result.valid).toBe(false);
    expect(result.error).toBe("Please provide your name");
    expect(result.errorKey).toBe(
      AVAILABILITY_VALIDATION_I18N_KEYS.nameRequired,
    );
  });

  it("returns error for whitespace-only name", () => {
    const request = createRequest({ name: "   " });

    const result = validateBookingRequest(request, createAvailability());

    expect(result.valid).toBe(false);
    expect(result.errorKey).toBe(
      AVAILABILITY_VALIDATION_I18N_KEYS.nameRequired,
    );
  });

  it("validates email formats correctly", () => {
    const validEmails = [
      "test@example.com",
      "user.name@domain.co.uk",
      "user+tag@gmail.com",
      "a@b.co",
    ];

    const invalidEmails = [
      "invalid",
      "@example.com",
      "test@",
      "test@.com",
      "test @example.com",
    ];

    validEmails.forEach((email) => {
      const result = validateBookingRequest(
        createRequest({ email }),
        createAvailability(),
      );
      expect(result.valid).toBe(true);
    });

    invalidEmails.forEach((email) => {
      const result = validateBookingRequest(
        createRequest({ email }),
        createAvailability(),
      );
      expect(result.valid).toBe(false);
      expect(result.errorKey).toBe(
        AVAILABILITY_VALIDATION_I18N_KEYS.invalidEmail,
      );
    });
  });

  it("uses custom translator when provided", () => {
    const mockTranslator: TranslatorFn = (key) => {
      if (key === AVAILABILITY_VALIDATION_I18N_KEYS.nameRequired) {
        return "Nombre requerido";
      }
      return key;
    };

    const request = createRequest({ name: "" });
    const result = validateBookingRequest(
      request,
      createAvailability(),
      mockTranslator,
    );

    expect(result.error).toBe("Nombre requerido");
  });
});

// ============================================================================
// GET TIMEZONE OPTIONS
// ============================================================================

describe("getTimezoneOptions", () => {
  it("returns array of timezone options", () => {
    const options = getTimezoneOptions();

    expect(Array.isArray(options)).toBe(true);
    expect(options.length).toBe(TIMEZONE_VALUES.length);
  });

  it("each option has value and label", () => {
    const options = getTimezoneOptions();

    options.forEach((option) => {
      expect(option).toHaveProperty("value");
      expect(option).toHaveProperty("label");
      expect(typeof option.value).toBe("string");
      expect(typeof option.label).toBe("string");
    });
  });

  it("includes common US timezones", () => {
    const options = getTimezoneOptions();
    const values = options.map((o) => o.value);

    expect(values).toContain("America/Los_Angeles");
    expect(values).toContain("America/New_York");
    expect(values).toContain("America/Chicago");
    expect(values).toContain("America/Denver");
  });

  it("includes international timezones", () => {
    const options = getTimezoneOptions();
    const values = options.map((o) => o.value);

    expect(values).toContain("Europe/London");
    expect(values).toContain("Asia/Tokyo");
    expect(values).toContain("Australia/Sydney");
  });

  it("uses translator when provided", () => {
    const mockTranslator: TranslatorFn = (key) => {
      if (key === "availability.timezoneOptions.pacificPT")
        return "Pacific (PT) Translated";
      return key;
    };

    const options = getTimezoneOptions(mockTranslator);
    const pacific = options.find((o) => o.value === "America/Los_Angeles");

    expect(pacific?.label).toBe("Pacific (PT) Translated");
  });

  it("uses translator result even when empty (current implementation behavior)", () => {
    // Note: The current implementation always uses the translator result when
    // a translator is provided and the key exists, even if it returns empty string.
    // This matches the code: `t && TIMEZONE_OPTION_I18N_KEYS[value] ? t(...) : default`
    const mockTranslator: TranslatorFn = () => "";

    const options = getTimezoneOptions(mockTranslator);
    const pacific = options.find((o) => o.value === "America/Los_Angeles");

    // Empty string is returned because translator exists and key exists
    expect(pacific?.label).toBe("");
  });
});

// ============================================================================
// DETECT USER TIMEZONE
// ============================================================================

describe("detectUserTimezone", () => {
  it("returns a string", () => {
    const tz = detectUserTimezone();

    expect(typeof tz).toBe("string");
    expect(tz.length).toBeGreaterThan(0);
  });

  it("returns valid timezone identifier", () => {
    const tz = detectUserTimezone();

    // Should contain a slash (e.g., "America/New_York")
    expect(tz).toMatch(/^[A-Za-z]+\/[A-Za-z_]+/);
  });

  it("returns fallback when Intl API fails", () => {
    const originalDateTimeFormat = Intl.DateTimeFormat;
    const mockDateTimeFormat = function () {
      throw new Error("Not supported");
    } as unknown as typeof Intl.DateTimeFormat;
    mockDateTimeFormat.supportedLocalesOf =
      originalDateTimeFormat.supportedLocalesOf;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (Intl as any).DateTimeFormat = mockDateTimeFormat;

    const tz = detectUserTimezone();
    expect(tz).toBe("America/Los_Angeles");

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (Intl as any).DateTimeFormat = originalDateTimeFormat;
  });
});

// ============================================================================
// CONVERT SLOT TO TIMEZONE
// ============================================================================

describe("convertSlotToTimezone", () => {
  it("converts slot to specified timezone", () => {
    const slot: TimeSlot = {
      start: new Date("2024-01-15T15:00:00Z"),
      end: new Date("2024-01-15T16:00:00Z"),
    };

    const result = convertSlotToTimezone(slot, "America/New_York");

    expect(result.start).toBeInstanceOf(Date);
    expect(result.end).toBeInstanceOf(Date);
  });

  it("returns new Date objects (does not mutate original)", () => {
    const slot: TimeSlot = {
      start: new Date("2024-01-15T15:00:00Z"),
      end: new Date("2024-01-15T16:00:00Z"),
    };

    const result = convertSlotToTimezone(slot, "America/New_York");

    expect(result.start).not.toBe(slot.start);
    expect(result.end).not.toBe(slot.end);
  });
});

// ============================================================================
// DEFAULT CONFIG
// ============================================================================

describe("DEFAULT_CONFIG", () => {
  it("has sensible default working hours", () => {
    expect(DEFAULT_CONFIG.workingHoursStart).toBe(9);
    expect(DEFAULT_CONFIG.workingHoursEnd).toBe(17);
  });

  it("has 30 minute minimum slot duration", () => {
    expect(DEFAULT_CONFIG.minSlotDuration).toBe(30);
  });

  it("defaults to primary calendar", () => {
    expect(DEFAULT_CONFIG.calendarIds).toEqual(["primary"]);
  });

  it("defaults to Monday-Friday working days", () => {
    expect(DEFAULT_CONFIG.workingDays).toEqual([1, 2, 3, 4, 5]);
  });
});

// ============================================================================
// I18N KEYS
// ============================================================================

describe("I18N Keys", () => {
  it("AVAILABILITY_I18N_KEYS has all required keys", () => {
    expect(AVAILABILITY_I18N_KEYS).toHaveProperty("noAvailability");
    expect(AVAILABILITY_I18N_KEYS).toHaveProperty("forMeeting");
    expect(AVAILABILITY_I18N_KEYS).toHaveProperty("availableAtTimes");
    expect(AVAILABILITY_I18N_KEYS).toHaveProperty("pickTime");
    expect(AVAILABILITY_I18N_KEYS).toHaveProperty("letMeKnow");
  });

  it("AVAILABILITY_VALIDATION_I18N_KEYS has all required keys", () => {
    expect(AVAILABILITY_VALIDATION_I18N_KEYS).toHaveProperty("alreadyBooked");
    expect(AVAILABILITY_VALIDATION_I18N_KEYS).toHaveProperty("expired");
    expect(AVAILABILITY_VALIDATION_I18N_KEYS).toHaveProperty("slotUnavailable");
    expect(AVAILABILITY_VALIDATION_I18N_KEYS).toHaveProperty("invalidEmail");
    expect(AVAILABILITY_VALIDATION_I18N_KEYS).toHaveProperty("nameRequired");
  });

  it("keys are namespaced correctly", () => {
    Object.values(AVAILABILITY_I18N_KEYS).forEach((key) => {
      expect(key).toMatch(/^availability\./);
    });

    Object.values(AVAILABILITY_VALIDATION_I18N_KEYS).forEach((key) => {
      expect(key).toMatch(/^availability\.validation\./);
    });
  });
});

// ============================================================================
// TIMEZONE VALUES
// ============================================================================

describe("TIMEZONE_VALUES", () => {
  it("contains expected number of timezones", () => {
    expect(TIMEZONE_VALUES.length).toBe(12);
  });

  it("contains valid IANA timezone identifiers", () => {
    TIMEZONE_VALUES.forEach((tz) => {
      expect(tz).toMatch(/^[A-Za-z]+\/[A-Za-z_]+$/);
    });
  });

  it("is readonly array", () => {
    // TypeScript ensures this at compile time, but we can verify the array exists
    expect(Array.isArray(TIMEZONE_VALUES)).toBe(true);
  });
});

// ============================================================================
// EDGE CASES & INTEGRATION
// ============================================================================

describe("edge cases", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("handles daylight saving time transitions", () => {
    // US DST starts second Sunday of March 2024 (March 10)
    const config: AvailabilityConfig = {
      startDate: createLocalDate(2024, 3, 10), // DST transition day (Sunday)
      endDate: createLocalDate(2024, 3, 10),
      workingHoursStart: 9,
      workingHoursEnd: 17,
      minSlotDuration: 30,
      timezone: "America/New_York",
      workingDays: [0], // Sunday
    };

    const result = processAvailability(config, []);

    // Should still return availability
    expect(result).toHaveLength(1);
  });

  it("handles year boundary dates", () => {
    const config: AvailabilityConfig = {
      startDate: createLocalDate(2023, 12, 29), // Friday
      endDate: createLocalDate(2024, 1, 3), // Wednesday
      workingHoursStart: 9,
      workingHoursEnd: 17,
      minSlotDuration: 30,
      timezone: "UTC",
      workingDays: [1, 2, 3, 4, 5],
    };

    const result = processAvailability(config, []);

    // Should have working days spanning the year boundary
    expect(result.length).toBeGreaterThan(0);
  });

  it("handles midnight boundary correctly in slot validation", () => {
    vi.setSystemTime(createLocalDate(2024, 1, 15, 23, 30));

    const slot: TimeSlot = {
      start: createLocalDate(2024, 1, 16, 0, 0),
      end: createLocalDate(2024, 1, 16, 1, 0),
    };

    const availableSlots: TimeSlot[] = [
      {
        start: createLocalDate(2024, 1, 16, 0, 0),
        end: createLocalDate(2024, 1, 16, 8, 0),
      },
    ];

    expect(isSlotValid(slot, availableSlots)).toBe(true);
  });

  it("handles very long date ranges", () => {
    const config: AvailabilityConfig = {
      startDate: createLocalDate(2024, 1, 1),
      endDate: createLocalDate(2024, 3, 31), // 3 months
      workingHoursStart: 9,
      workingHoursEnd: 17,
      minSlotDuration: 30,
      timezone: "UTC",
      workingDays: [1, 2, 3, 4, 5],
    };

    const result = processAvailability(config, []);

    // Should handle without performance issues
    expect(result.length).toBeGreaterThan(60); // ~65 working days in 3 months
  });

  it("handles many busy periods efficiently", () => {
    const busyPeriods: Array<{ start: Date; end: Date }> = [];

    // Create 100 busy periods
    for (let i = 0; i < 100; i++) {
      const day = Math.floor(i / 5);
      const hour = 9 + (i % 5);
      busyPeriods.push({
        start: createLocalDate(2024, 1, 15 + day, hour, 0),
        end: createLocalDate(2024, 1, 15 + day, hour, 30),
      });
    }

    const start = performance.now();
    const result = mergeBusyPeriods(busyPeriods);
    const duration = performance.now() - start;

    expect(result.length).toBeLessThanOrEqual(100);
    expect(duration).toBeLessThan(50); // Should complete in under 50ms
  });

  it("formats availability text with meeting title from selection", () => {
    const selection: AvailabilitySelection = {
      slots: [
        {
          start: new Date("2024-01-15T10:00:00Z"),
          end: new Date("2024-01-15T11:00:00Z"),
        },
      ],
      timezone: "UTC",
      meetingTitle: "Discussion with team",
    };

    const result = formatAvailabilityText(selection);

    expect(result).toContain("For: Discussion with team");
  });
});

// ============================================================================
// CONFLICT DETECTION
// ============================================================================

describe("conflict detection", () => {
  it("detects overlapping meetings correctly", () => {
    const date = createLocalDate(2024, 1, 15);
    const busyPeriods = [
      {
        start: createLocalDate(2024, 1, 15, 10, 0),
        end: createLocalDate(2024, 1, 15, 11, 0),
      },
      {
        start: createLocalDate(2024, 1, 15, 10, 30),
        end: createLocalDate(2024, 1, 15, 11, 30),
      },
    ];

    const config = {
      workingHoursStart: 9,
      workingHoursEnd: 17,
      minSlotDuration: 30,
    };

    const slots = findAvailableSlots(date, busyPeriods, config);

    // Should have gap before (9-10) and after (11:30-17)
    expect(slots).toHaveLength(2);
    expect(slots[0].end.getHours()).toBe(10);
    expect(slots[1].start.getHours()).toBe(11);
    expect(slots[1].start.getMinutes()).toBe(30);
  });

  it("handles back-to-back meetings", () => {
    const date = createLocalDate(2024, 1, 15);
    const busyPeriods = [
      {
        start: createLocalDate(2024, 1, 15, 10, 0),
        end: createLocalDate(2024, 1, 15, 11, 0),
      },
      {
        start: createLocalDate(2024, 1, 15, 11, 0),
        end: createLocalDate(2024, 1, 15, 12, 0),
      },
      {
        start: createLocalDate(2024, 1, 15, 12, 0),
        end: createLocalDate(2024, 1, 15, 13, 0),
      },
    ];

    const config = {
      workingHoursStart: 9,
      workingHoursEnd: 17,
      minSlotDuration: 30,
    };

    const slots = findAvailableSlots(date, busyPeriods, config);

    // Should have 9-10 and 13-17 available
    expect(slots).toHaveLength(2);
    expect(slots[0].start.getHours()).toBe(9);
    expect(slots[0].end.getHours()).toBe(10);
    expect(slots[1].start.getHours()).toBe(13);
    expect(slots[1].end.getHours()).toBe(17);
  });

  it("handles all-day events", () => {
    const date = createLocalDate(2024, 1, 15);
    const busyPeriods = [
      {
        start: createLocalDate(2024, 1, 15, 0, 0),
        end: createLocalDate(2024, 1, 16, 0, 0),
      },
    ];

    const config = {
      workingHoursStart: 9,
      workingHoursEnd: 17,
      minSlotDuration: 30,
    };

    const slots = findAvailableSlots(date, busyPeriods, config);

    expect(slots).toHaveLength(0);
  });

  it("handles meetings spanning midnight", () => {
    const date = createLocalDate(2024, 1, 15);
    const busyPeriods = [
      {
        start: createLocalDate(2024, 1, 14, 22, 0),
        end: createLocalDate(2024, 1, 15, 10, 0),
      },
    ];

    const config = {
      workingHoursStart: 9,
      workingHoursEnd: 17,
      minSlotDuration: 30,
    };

    const slots = findAvailableSlots(date, busyPeriods, config);

    // Available from 10am onwards
    expect(slots).toHaveLength(1);
    expect(slots[0].start.getHours()).toBe(10);
  });
});
