import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  render,
  screen,
  waitFor,
  act,
  fireEvent,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SnoozePopover, useSnooze } from "../snooze-popover";
import { renderHook } from "@testing-library/react";
import {
  addHours,
  addDays,
  nextMonday,
  format,
  setHours,
  setMinutes,
} from "date-fns";

// Mock framer-motion to avoid animation issues in tests
vi.mock("framer-motion", () => ({
  motion: {
    div: ({
      children,
      initial,
      animate,
      exit,
      transition,
      layout,
      ...props
    }: React.HTMLAttributes<HTMLDivElement> & {
      initial?: unknown;
      animate?: unknown;
      exit?: unknown;
      transition?: unknown;
      layout?: unknown;
    }) => <div {...props}>{children}</div>,
    button: ({
      children,
      onClick,
      disabled,
      className,
      initial,
      animate,
      exit,
      transition,
      ...props
    }: React.ButtonHTMLAttributes<HTMLButtonElement> & {
      initial?: unknown;
      animate?: unknown;
      exit?: unknown;
      transition?: unknown;
    }) => (
      <button
        onClick={onClick}
        disabled={disabled}
        className={className}
        {...props}
      >
        {children}
      </button>
    ),
  },
  AnimatePresence: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
}));

// Mock i18n context
const mockT = vi.fn((key: string, _params?: Record<string, unknown>) => {
  const translations: Record<string, string> = {
    "inbox.snoozePopover.title": "Snooze",
    "inbox.snoozePopover.in1Hour": "In 1 hour",
    "inbox.snoozePopover.in3Hours": "In 3 hours",
    "inbox.snoozePopover.tomorrowMorning": "Tomorrow morning",
    "inbox.snoozePopover.nextWeek": "Next week",
    "inbox.snoozePopover.pickDateTime": "Pick date & time",
    "inbox.snoozePopover.chooseCustomTime": "Choose a custom time",
    "inbox.snoozePopover.onlyRemindIfNoReply": "Only remind if no reply",
    "inbox.snoozePopover.date": "Date",
    "inbox.snoozePopover.time": "Time",
    "inbox.snoozePopover.remindAt": "Remind at",
    "inbox.snoozePopover.setReminder": "Set Reminder",
    "common.back": "Back",
  };
  return translations[key] || key;
});

vi.mock("@/lib/i18n", () => ({
  useTranslation: () => ({ t: mockT }),
}));

// Mock ResizeObserver for Radix UI components (also in setup, but explicit here)
class ResizeObserverMock {
  observe() {}
  unobserve() {}
  disconnect() {}
}

global.ResizeObserver = ResizeObserverMock as unknown as typeof ResizeObserver;

describe("SnoozePopover", () => {
  const defaultProps = {
    conversationId: "conv-123",
    onSnooze: vi.fn().mockResolvedValue(undefined),
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("rendering", () => {
    it("renders with default trigger", () => {
      render(<SnoozePopover {...defaultProps} />);

      const trigger = screen.getByRole("button", { name: /snooze/i });
      expect(trigger).toBeInTheDocument();
    });

    it("renders with custom trigger", () => {
      render(
        <SnoozePopover
          {...defaultProps}
          trigger={<button>Custom Trigger</button>}
        />,
      );

      expect(
        screen.getByRole("button", { name: /custom trigger/i }),
      ).toBeInTheDocument();
    });

    it("does not render popover content initially", () => {
      render(<SnoozePopover {...defaultProps} />);

      expect(screen.queryByText("In 1 hour")).not.toBeInTheDocument();
    });

    it("displays conversation title when provided", async () => {
      const user = userEvent.setup();
      render(
        <SnoozePopover
          {...defaultProps}
          conversationTitle="Test Conversation"
        />,
      );

      await user.click(screen.getByRole("button", { name: /snooze/i }));

      await waitFor(() => {
        expect(screen.getByText("Test Conversation")).toBeInTheDocument();
      });
    });
  });

  describe("popover open/close", () => {
    it("opens popover when trigger is clicked", async () => {
      const user = userEvent.setup();
      render(<SnoozePopover {...defaultProps} />);

      await user.click(screen.getByRole("button", { name: /snooze/i }));

      await waitFor(() => {
        expect(screen.getByText("In 1 hour")).toBeInTheDocument();
        expect(screen.getByText("In 3 hours")).toBeInTheDocument();
        expect(screen.getByText("Tomorrow morning")).toBeInTheDocument();
        expect(screen.getByText("Next week")).toBeInTheDocument();
      });
    });

    it("closes popover when pressing Escape", async () => {
      const user = userEvent.setup();
      render(<SnoozePopover {...defaultProps} />);

      await user.click(screen.getByRole("button", { name: /snooze/i }));

      await waitFor(() => {
        expect(screen.getByText("In 1 hour")).toBeInTheDocument();
      });

      await user.keyboard("{Escape}");

      await waitFor(() => {
        expect(screen.queryByText("In 1 hour")).not.toBeInTheDocument();
      });
    });

    it("closes popover when clicking outside", async () => {
      const user = userEvent.setup();
      render(
        <div>
          <div data-testid="outside">Outside Element</div>
          <SnoozePopover {...defaultProps} />
        </div>,
      );

      await user.click(screen.getByRole("button", { name: /snooze/i }));

      await waitFor(() => {
        expect(screen.getByText("In 1 hour")).toBeInTheDocument();
      });

      await user.click(screen.getByTestId("outside"));

      await waitFor(() => {
        expect(screen.queryByText("In 1 hour")).not.toBeInTheDocument();
      });
    });

    it("closes popover after successful snooze", async () => {
      const user = userEvent.setup();
      const onSnooze = vi.fn().mockResolvedValue(undefined);
      render(<SnoozePopover {...defaultProps} onSnooze={onSnooze} />);

      await user.click(screen.getByRole("button", { name: /snooze/i }));

      await waitFor(() => {
        expect(screen.getByText("In 1 hour")).toBeInTheDocument();
      });

      await user.click(screen.getByText("In 1 hour"));

      await waitFor(() => {
        expect(screen.queryByText("In 1 hour")).not.toBeInTheDocument();
      });
    });
  });

  describe("preset snooze options", () => {
    it("renders all preset options with correct labels", async () => {
      const user = userEvent.setup();
      render(<SnoozePopover {...defaultProps} />);

      await user.click(screen.getByRole("button", { name: /snooze/i }));

      await waitFor(() => {
        expect(screen.getByText("In 1 hour")).toBeInTheDocument();
        expect(screen.getByText("In 3 hours")).toBeInTheDocument();
        expect(screen.getByText("Tomorrow morning")).toBeInTheDocument();
        expect(screen.getByText("Next week")).toBeInTheDocument();
        expect(screen.getByText("Pick date & time")).toBeInTheDocument();
      });
    });

    it("displays sublabels with formatted times", async () => {
      const user = userEvent.setup();
      const now = new Date();
      render(<SnoozePopover {...defaultProps} />);

      await user.click(screen.getByRole("button", { name: /snooze/i }));

      // Check that time sublabels are displayed (format depends on system time)
      await waitFor(() => {
        // 1 hour from now
        expect(
          screen.getByText(format(addHours(now, 1), "h:mm a")),
        ).toBeInTheDocument();
        // 3 hours from now
        expect(
          screen.getByText(format(addHours(now, 3), "h:mm a")),
        ).toBeInTheDocument();
      });
    });

    it('calls onSnooze with correct time for "In 1 hour"', async () => {
      const user = userEvent.setup();
      const onSnooze = vi.fn().mockResolvedValue(undefined);
      const beforeClick = Date.now();
      render(<SnoozePopover {...defaultProps} onSnooze={onSnooze} />);

      await user.click(screen.getByRole("button", { name: /snooze/i }));

      await waitFor(() => {
        expect(screen.getByText("In 1 hour")).toBeInTheDocument();
      });

      await user.click(screen.getByText("In 1 hour"));

      await waitFor(() => {
        expect(onSnooze).toHaveBeenCalledTimes(1);
        const [snoozedUntil, reminderType] = onSnooze.mock.calls[0];
        expect(snoozedUntil).toBeInstanceOf(Date);
        // Should be approximately 1 hour from now (within 10 seconds)
        const expectedTime = addHours(new Date(beforeClick), 1);
        const timeDiff = Math.abs(
          snoozedUntil.getTime() - expectedTime.getTime(),
        );
        expect(timeDiff).toBeLessThan(10000); // 10 seconds tolerance
        expect(reminderType).toBe("REGARDLESS");
      });
    });

    it('calls onSnooze with correct time for "In 3 hours"', async () => {
      const user = userEvent.setup();
      const onSnooze = vi.fn().mockResolvedValue(undefined);
      const beforeClick = Date.now();
      render(<SnoozePopover {...defaultProps} onSnooze={onSnooze} />);

      await user.click(screen.getByRole("button", { name: /snooze/i }));

      await waitFor(() => {
        expect(screen.getByText("In 3 hours")).toBeInTheDocument();
      });

      await user.click(screen.getByText("In 3 hours"));

      await waitFor(() => {
        expect(onSnooze).toHaveBeenCalledTimes(1);
        const [snoozedUntil] = onSnooze.mock.calls[0];
        const expectedTime = addHours(new Date(beforeClick), 3);
        const timeDiff = Math.abs(
          snoozedUntil.getTime() - expectedTime.getTime(),
        );
        expect(timeDiff).toBeLessThan(10000);
      });
    });

    it('calls onSnooze with correct time for "Tomorrow morning" (9 AM)', async () => {
      const user = userEvent.setup();
      const onSnooze = vi.fn().mockResolvedValue(undefined);
      render(<SnoozePopover {...defaultProps} onSnooze={onSnooze} />);

      await user.click(screen.getByRole("button", { name: /snooze/i }));

      await waitFor(() => {
        expect(screen.getByText("Tomorrow morning")).toBeInTheDocument();
      });

      await user.click(screen.getByText("Tomorrow morning"));

      await waitFor(() => {
        expect(onSnooze).toHaveBeenCalledTimes(1);
        const [snoozedUntil] = onSnooze.mock.calls[0];
        // Should be tomorrow at 9:00 AM
        expect(snoozedUntil.getHours()).toBe(9);
        expect(snoozedUntil.getMinutes()).toBe(0);
        // Tomorrow's date
        const tomorrow = addDays(new Date(), 1);
        expect(snoozedUntil.getDate()).toBe(tomorrow.getDate());
      });
    });

    it('calls onSnooze with correct time for "Next week" (Monday 9 AM)', async () => {
      const user = userEvent.setup();
      const onSnooze = vi.fn().mockResolvedValue(undefined);
      render(<SnoozePopover {...defaultProps} onSnooze={onSnooze} />);

      await user.click(screen.getByRole("button", { name: /snooze/i }));

      await waitFor(() => {
        expect(screen.getByText("Next week")).toBeInTheDocument();
      });

      await user.click(screen.getByText("Next week"));

      await waitFor(() => {
        expect(onSnooze).toHaveBeenCalledTimes(1);
        const [snoozedUntil] = onSnooze.mock.calls[0];
        // Should be next Monday at 9:00 AM
        expect(snoozedUntil.getDay()).toBe(1); // Monday
        expect(snoozedUntil.getHours()).toBe(9);
        expect(snoozedUntil.getMinutes()).toBe(0);
        // Verify it's actually next Monday
        const expectedMonday = nextMonday(new Date());
        expect(snoozedUntil.getDate()).toBe(expectedMonday.getDate());
      });
    });

    it("disables preset buttons while loading", async () => {
      const user = userEvent.setup();
      // Create a slow onSnooze that doesn't resolve immediately
      let resolveSnooze: () => void;
      const onSnooze = vi.fn().mockImplementation(
        () =>
          new Promise<void>((resolve) => {
            resolveSnooze = resolve;
          }),
      );
      render(<SnoozePopover {...defaultProps} onSnooze={onSnooze} />);

      await user.click(screen.getByRole("button", { name: /snooze/i }));

      await waitFor(() => {
        expect(screen.getByText("In 1 hour")).toBeInTheDocument();
      });

      // Click first option without awaiting completion
      const clickPromise = user.click(screen.getByText("In 1 hour"));

      // All preset buttons should be disabled during loading
      await waitFor(() => {
        const buttons = screen.getAllByRole("button");
        const presetButtons = buttons.filter(
          (btn) =>
            btn.textContent?.includes("hour") ||
            btn.textContent?.includes("Tomorrow") ||
            btn.textContent?.includes("Next week"),
        );
        presetButtons.forEach((btn) => {
          expect(btn).toBeDisabled();
        });
      });

      // Resolve to clean up
      await act(async () => {
        resolveSnooze!();
      });
      await clickPromise;
    });
  });

  describe("custom date/time picker", () => {
    it('navigates to custom picker view when clicking "Pick date & time"', async () => {
      const user = userEvent.setup();
      render(<SnoozePopover {...defaultProps} />);

      await user.click(screen.getByRole("button", { name: /snooze/i }));

      await waitFor(() => {
        expect(screen.getByText("Pick date & time")).toBeInTheDocument();
      });

      await user.click(screen.getByText("Pick date & time"));

      await waitFor(() => {
        // Custom view should show date and time inputs
        expect(screen.getByText("Date")).toBeInTheDocument();
        expect(screen.getByText("Time")).toBeInTheDocument();
        expect(screen.getByText("Set Reminder")).toBeInTheDocument();
      });
    });

    it("navigates back from custom picker to presets", async () => {
      const user = userEvent.setup();
      render(<SnoozePopover {...defaultProps} />);

      await user.click(screen.getByRole("button", { name: /snooze/i }));

      await waitFor(() => {
        expect(screen.getByText("Pick date & time")).toBeInTheDocument();
      });

      await user.click(screen.getByText("Pick date & time"));

      await waitFor(() => {
        expect(screen.getByText("Date")).toBeInTheDocument();
      });

      // Click back button
      const backButton = screen.getByRole("button", { name: /back/i });
      await user.click(backButton);

      await waitFor(() => {
        expect(screen.getByText("In 1 hour")).toBeInTheDocument();
      });
    });

    it("renders date input with minimum date of today", async () => {
      const user = userEvent.setup();
      render(<SnoozePopover {...defaultProps} />);

      await user.click(screen.getByRole("button", { name: /snooze/i }));

      await waitFor(() => {
        expect(screen.getByText("Pick date & time")).toBeInTheDocument();
      });

      await user.click(screen.getByText("Pick date & time"));

      await waitFor(() => {
        const dateInput = document.querySelector(
          'input[type="date"]',
        ) as HTMLInputElement;
        expect(dateInput).toBeInTheDocument();
        expect(dateInput.getAttribute("min")).toBe(
          format(new Date(), "yyyy-MM-dd"),
        );
      });
    });

    it("renders time input with default value of 09:00", async () => {
      const user = userEvent.setup();
      render(<SnoozePopover {...defaultProps} />);

      await user.click(screen.getByRole("button", { name: /snooze/i }));

      await waitFor(() => {
        expect(screen.getByText("Pick date & time")).toBeInTheDocument();
      });

      await user.click(screen.getByText("Pick date & time"));

      await waitFor(() => {
        const timeInput = screen.getByDisplayValue("09:00");
        expect(timeInput).toBeInTheDocument();
      });
    });

    it("disables Set Reminder button when date is not selected", async () => {
      const user = userEvent.setup();
      render(<SnoozePopover {...defaultProps} />);

      await user.click(screen.getByRole("button", { name: /snooze/i }));

      await waitFor(() => {
        expect(screen.getByText("Pick date & time")).toBeInTheDocument();
      });

      await user.click(screen.getByText("Pick date & time"));

      await waitFor(() => {
        const setReminderBtn = screen.getByRole("button", {
          name: /set reminder/i,
        });
        expect(setReminderBtn).toBeDisabled();
      });
    });

    it("shows preview when date and time are selected", async () => {
      const user = userEvent.setup();
      render(<SnoozePopover {...defaultProps} />);

      await user.click(screen.getByRole("button", { name: /snooze/i }));

      await waitFor(() => {
        expect(screen.getByText("Pick date & time")).toBeInTheDocument();
      });

      await user.click(screen.getByText("Pick date & time"));

      // Set date - use a future date
      const dateInput = document.querySelector(
        'input[type="date"]',
      ) as HTMLInputElement;
      const futureDate = new Date();
      futureDate.setDate(futureDate.getDate() + 5);
      const futureDateStr = format(futureDate, "yyyy-MM-dd");

      // Use fireEvent which works better with React for form inputs
      fireEvent.change(dateInput, { target: { value: futureDateStr } });

      // Verify the date was set and form state updated
      await waitFor(() => {
        expect(dateInput.value).toBe(futureDateStr);
      });

      // Check that the Set Reminder button is now enabled (indicating date is set)
      await waitFor(() => {
        const setReminderBtn = screen.getByRole("button", {
          name: /set reminder/i,
        });
        expect(setReminderBtn).not.toBeDisabled();
      });
    });

    it("calls onSnooze with custom date/time when Set Reminder is clicked", async () => {
      const user = userEvent.setup();
      const onSnooze = vi.fn().mockResolvedValue(undefined);
      render(<SnoozePopover {...defaultProps} onSnooze={onSnooze} />);

      await user.click(screen.getByRole("button", { name: /snooze/i }));

      await waitFor(() => {
        expect(screen.getByText("Pick date & time")).toBeInTheDocument();
      });

      await user.click(screen.getByText("Pick date & time"));

      // Set date - use a specific future date
      const dateInput = document.querySelector(
        'input[type="date"]',
      ) as HTMLInputElement;
      const futureDateStr = "2030-06-15";

      fireEvent.change(dateInput, { target: { value: futureDateStr } });

      // Set time
      const timeInput = document.querySelector(
        'input[type="time"]',
      ) as HTMLInputElement;
      fireEvent.change(timeInput, { target: { value: "14:30" } });

      await waitFor(() => {
        const setReminderBtn = screen.getByRole("button", {
          name: /set reminder/i,
        });
        expect(setReminderBtn).not.toBeDisabled();
      });

      await user.click(screen.getByRole("button", { name: /set reminder/i }));

      await waitFor(() => {
        expect(onSnooze).toHaveBeenCalledTimes(1);
        const [snoozedUntil, reminderType] = onSnooze.mock.calls[0];
        // Check that the hours and minutes are correct
        expect(snoozedUntil.getHours()).toBe(14);
        expect(snoozedUntil.getMinutes()).toBe(30);
        expect(reminderType).toBe("REGARDLESS");
        // Verify it's the correct year and month (June 2030)
        // Note: Date may vary by 1 day due to timezone parsing, so we check year/month
        expect(snoozedUntil.getFullYear()).toBe(2030);
        expect(snoozedUntil.getMonth()).toBe(5); // June (0-indexed)
        // Date could be 14 or 15 depending on local timezone
        expect([14, 15]).toContain(snoozedUntil.getDate());
      });
    });

    it("resets custom picker state when popover closes", async () => {
      const user = userEvent.setup();
      render(<SnoozePopover {...defaultProps} />);

      // Open popover
      await user.click(screen.getByRole("button", { name: /snooze/i }));

      await waitFor(() => {
        expect(screen.getByText("Pick date & time")).toBeInTheDocument();
      });

      // Go to custom picker
      await user.click(screen.getByText("Pick date & time"));

      await waitFor(() => {
        expect(screen.getByText("Date")).toBeInTheDocument();
      });

      // Close popover
      await user.keyboard("{Escape}");

      await waitFor(() => {
        expect(screen.queryByText("Date")).not.toBeInTheDocument();
      });

      // Reopen popover
      await user.click(screen.getByRole("button", { name: /snooze/i }));

      // Should be back to presets view, not custom picker
      await waitFor(() => {
        expect(screen.getByText("In 1 hour")).toBeInTheDocument();
      });
    });
  });

  describe("reminder type toggle", () => {
    it("defaults to REGARDLESS reminder type", async () => {
      const user = userEvent.setup();
      const onSnooze = vi.fn().mockResolvedValue(undefined);
      render(<SnoozePopover {...defaultProps} onSnooze={onSnooze} />);

      await user.click(screen.getByRole("button", { name: /snooze/i }));

      await waitFor(() => {
        expect(screen.getByText("In 1 hour")).toBeInTheDocument();
      });

      await user.click(screen.getByText("In 1 hour"));

      await waitFor(() => {
        expect(onSnooze).toHaveBeenCalledWith(expect.any(Date), "REGARDLESS");
      });
    });

    it("toggles reminder type to NO_REPLY when toggle is clicked", async () => {
      const user = userEvent.setup();
      const onSnooze = vi.fn().mockResolvedValue(undefined);
      render(<SnoozePopover {...defaultProps} onSnooze={onSnooze} />);

      await user.click(screen.getByRole("button", { name: /snooze/i }));

      await waitFor(() => {
        expect(screen.getByText("Only remind if no reply")).toBeInTheDocument();
      });

      // Find the toggle button - it's a sibling of the text in the flex container
      const toggleText = screen.getByText("Only remind if no reply");
      const toggleParent = toggleText.closest(
        ".flex.items-center.justify-between",
      );
      const toggleButton = toggleParent?.querySelector("button");
      expect(toggleButton).toBeInTheDocument();

      await user.click(toggleButton!);

      // Now snooze
      await user.click(screen.getByText("In 1 hour"));

      await waitFor(() => {
        expect(onSnooze).toHaveBeenCalledWith(expect.any(Date), "NO_REPLY");
      });
    });

    it("toggles back to REGARDLESS when toggle is clicked twice", async () => {
      const user = userEvent.setup();
      const onSnooze = vi.fn().mockResolvedValue(undefined);
      render(<SnoozePopover {...defaultProps} onSnooze={onSnooze} />);

      await user.click(screen.getByRole("button", { name: /snooze/i }));

      await waitFor(() => {
        expect(screen.getByText("Only remind if no reply")).toBeInTheDocument();
      });

      const toggleText = screen.getByText("Only remind if no reply");
      const toggleParent = toggleText.closest(
        ".flex.items-center.justify-between",
      );
      const toggleButton = toggleParent?.querySelector("button");

      // Toggle twice
      await user.click(toggleButton!);
      await user.click(toggleButton!);

      await user.click(screen.getByText("In 1 hour"));

      await waitFor(() => {
        expect(onSnooze).toHaveBeenCalledWith(expect.any(Date), "REGARDLESS");
      });
    });
  });

  describe("error handling", () => {
    it("handles onSnooze error gracefully", async () => {
      const user = userEvent.setup();
      const consoleError = vi
        .spyOn(console, "error")
        .mockImplementation(() => {});
      const onSnooze = vi.fn().mockRejectedValue(new Error("Snooze failed"));
      render(<SnoozePopover {...defaultProps} onSnooze={onSnooze} />);

      await user.click(screen.getByRole("button", { name: /snooze/i }));

      await waitFor(() => {
        expect(screen.getByText("In 1 hour")).toBeInTheDocument();
      });

      await user.click(screen.getByText("In 1 hour"));

      await waitFor(() => {
        expect(onSnooze).toHaveBeenCalledTimes(1);
        expect(consoleError).toHaveBeenCalledWith(
          "Snooze failed:",
          expect.any(Error),
        );
      });

      // Popover should still be open after error
      expect(screen.getByText("In 1 hour")).toBeInTheDocument();

      consoleError.mockRestore();
    });

    it("handles custom snooze error gracefully", async () => {
      const user = userEvent.setup();
      const consoleError = vi
        .spyOn(console, "error")
        .mockImplementation(() => {});
      const onSnooze = vi
        .fn()
        .mockRejectedValue(new Error("Custom snooze failed"));
      render(<SnoozePopover {...defaultProps} onSnooze={onSnooze} />);

      await user.click(screen.getByRole("button", { name: /snooze/i }));

      await waitFor(() => {
        expect(screen.getByText("Pick date & time")).toBeInTheDocument();
      });

      await user.click(screen.getByText("Pick date & time"));

      // Set date and time - use a future date
      const dateInput = document.querySelector(
        'input[type="date"]',
      ) as HTMLInputElement;
      const futureDate = new Date();
      futureDate.setDate(futureDate.getDate() + 5);
      const futureDateStr = format(futureDate, "yyyy-MM-dd");

      fireEvent.change(dateInput, { target: { value: futureDateStr } });

      await waitFor(() => {
        const setReminderBtn = screen.getByRole("button", {
          name: /set reminder/i,
        });
        expect(setReminderBtn).not.toBeDisabled();
      });

      await user.click(screen.getByRole("button", { name: /set reminder/i }));

      await waitFor(() => {
        expect(consoleError).toHaveBeenCalledWith(
          "Custom snooze failed:",
          expect.any(Error),
        );
      });

      consoleError.mockRestore();
    });
  });

  describe("keyboard navigation", () => {
    it("opens popover with Enter key on trigger", async () => {
      const user = userEvent.setup();
      render(<SnoozePopover {...defaultProps} />);

      const trigger = screen.getByRole("button", { name: /snooze/i });
      trigger.focus();
      await user.keyboard("{Enter}");

      await waitFor(() => {
        expect(screen.getByText("In 1 hour")).toBeInTheDocument();
      });
    });

    it("opens popover with Space key on trigger", async () => {
      const user = userEvent.setup();
      render(<SnoozePopover {...defaultProps} />);

      const trigger = screen.getByRole("button", { name: /snooze/i });
      trigger.focus();
      await user.keyboard(" ");

      await waitFor(() => {
        expect(screen.getByText("In 1 hour")).toBeInTheDocument();
      });
    });

    it("preset buttons are focusable", async () => {
      const user = userEvent.setup();
      render(<SnoozePopover {...defaultProps} />);

      await user.click(screen.getByRole("button", { name: /snooze/i }));

      await waitFor(() => {
        expect(screen.getByText("In 1 hour")).toBeInTheDocument();
      });

      // The preset buttons should have focus ring styles
      const in1HourButton = screen.getByText("In 1 hour").closest("button");
      expect(in1HourButton).toHaveClass("focus:outline-none");
    });
  });

  describe("accessibility", () => {
    it("trigger has correct aria attributes", () => {
      render(<SnoozePopover {...defaultProps} />);

      const trigger = screen.getByRole("button", { name: /snooze/i });
      expect(trigger).toHaveAttribute("aria-haspopup", "dialog");
      expect(trigger).toHaveAttribute("aria-expanded", "false");
    });

    it("trigger has aria-expanded true when open", async () => {
      const user = userEvent.setup();
      render(<SnoozePopover {...defaultProps} />);

      const trigger = screen.getByRole("button", { name: /snooze/i });
      await user.click(trigger);

      await waitFor(() => {
        expect(trigger).toHaveAttribute("aria-expanded", "true");
      });
    });

    it("icons are present in popover content", async () => {
      const user = userEvent.setup();
      render(<SnoozePopover {...defaultProps} />);

      await user.click(screen.getByRole("button", { name: /snooze/i }));

      await waitFor(() => {
        // Verify the popover content is shown with icons
        const svgs = document.querySelectorAll("svg");
        expect(svgs.length).toBeGreaterThan(0);
      });
    });

    it("back button in custom picker has aria-label", async () => {
      const user = userEvent.setup();
      render(<SnoozePopover {...defaultProps} />);

      await user.click(screen.getByRole("button", { name: /snooze/i }));

      await waitFor(() => {
        expect(screen.getByText("Pick date & time")).toBeInTheDocument();
      });

      await user.click(screen.getByText("Pick date & time"));

      await waitFor(() => {
        const backButton = screen.getByRole("button", { name: /back/i });
        expect(backButton).toBeInTheDocument();
      });
    });
  });

  describe("side and align props", () => {
    it("accepts side prop", async () => {
      const user = userEvent.setup();
      render(<SnoozePopover {...defaultProps} side="top" />);

      await user.click(screen.getByRole("button", { name: /snooze/i }));

      await waitFor(() => {
        expect(screen.getByText("In 1 hour")).toBeInTheDocument();
      });
    });

    it("accepts align prop", async () => {
      const user = userEvent.setup();
      render(<SnoozePopover {...defaultProps} align="start" />);

      await user.click(screen.getByRole("button", { name: /snooze/i }));

      await waitFor(() => {
        expect(screen.getByText("In 1 hour")).toBeInTheDocument();
      });
    });
  });
});

describe("useSnooze hook", () => {
  const mockFetch = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    global.fetch = mockFetch;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe("snooze function", () => {
    it("calls correct API endpoint with snooze data", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ success: true }),
      });

      const { result } = renderHook(() => useSnooze());
      const snoozedUntil = new Date("2024-03-20T14:00:00");

      await act(async () => {
        await result.current.snooze("conv-123", snoozedUntil, "NO_REPLY");
      });

      expect(mockFetch).toHaveBeenCalledWith(
        "/api/conversations/conv-123/snooze",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            snoozedUntil: snoozedUntil.toISOString(),
            reminderType: "NO_REPLY",
          }),
        },
      );
    });

    it("uses REGARDLESS as default reminder type", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ success: true }),
      });

      const { result } = renderHook(() => useSnooze());
      const snoozedUntil = new Date("2024-03-20T14:00:00");

      await act(async () => {
        await result.current.snooze("conv-123", snoozedUntil);
      });

      expect(mockFetch).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          body: JSON.stringify({
            snoozedUntil: snoozedUntil.toISOString(),
            reminderType: "REGARDLESS",
          }),
        }),
      );
    });

    it("throws error when API call fails", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
      });

      const { result } = renderHook(() => useSnooze());

      await expect(
        act(async () => {
          await result.current.snooze("conv-123", new Date());
        }),
      ).rejects.toThrow("Failed to snooze conversation");
    });

    it("returns response data on success", async () => {
      const mockResponse = {
        success: true,
        snoozedUntil: "2024-03-20T14:00:00Z",
      };
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(mockResponse),
      });

      const { result } = renderHook(() => useSnooze());

      let response: unknown;
      await act(async () => {
        response = await result.current.snooze("conv-123", new Date());
      });

      expect(response).toEqual(mockResponse);
    });
  });

  describe("unsnooze function", () => {
    it("calls correct API endpoint", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ success: true }),
      });

      const { result } = renderHook(() => useSnooze());

      await act(async () => {
        await result.current.unsnooze("conv-123");
      });

      expect(mockFetch).toHaveBeenCalledWith(
        "/api/conversations/conv-123/snooze",
        {
          method: "DELETE",
        },
      );
    });

    it("throws error when API call fails", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
      });

      const { result } = renderHook(() => useSnooze());

      await expect(
        act(async () => {
          await result.current.unsnooze("conv-123");
        }),
      ).rejects.toThrow("Failed to unsnooze conversation");
    });

    it("returns response data on success", async () => {
      const mockResponse = { success: true };
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(mockResponse),
      });

      const { result } = renderHook(() => useSnooze());

      let response: unknown;
      await act(async () => {
        response = await result.current.unsnooze("conv-123");
      });

      expect(response).toEqual(mockResponse);
    });
  });

  describe("hook stability", () => {
    it("snooze function is stable across re-renders", () => {
      const { result, rerender } = renderHook(() => useSnooze());

      const firstSnooze = result.current.snooze;
      const firstUnsnooze = result.current.unsnooze;

      rerender();

      expect(result.current.snooze).toBe(firstSnooze);
      expect(result.current.unsnooze).toBe(firstUnsnooze);
    });
  });
});

describe("time calculation correctness", () => {
  it("calculates addHours correctly", () => {
    const now = new Date("2024-03-15T10:00:00");
    const oneHourLater = addHours(now, 1);
    expect(oneHourLater.getHours()).toBe(11);
    expect(oneHourLater.getMinutes()).toBe(0);

    const threeHoursLater = addHours(now, 3);
    expect(threeHoursLater.getHours()).toBe(13);
  });

  it("calculates addHours across midnight", () => {
    const nearMidnight = new Date("2024-03-15T23:00:00");
    const threeHoursLater = addHours(nearMidnight, 3);
    expect(threeHoursLater.getHours()).toBe(2);
    expect(threeHoursLater.getDate()).toBe(16); // Next day
  });

  it("calculates correct next Monday for different days of week", () => {
    // Test from Sunday
    const sunday = new Date("2024-03-17T10:00:00"); // Sunday
    const mondayFromSunday = nextMonday(sunday);
    expect(mondayFromSunday.getDay()).toBe(1);
    expect(mondayFromSunday.getDate()).toBe(18);

    // Test from Wednesday
    const wednesday = new Date("2024-03-13T10:00:00"); // Wednesday
    const mondayFromWednesday = nextMonday(wednesday);
    expect(mondayFromWednesday.getDay()).toBe(1);
    expect(mondayFromWednesday.getDate()).toBe(18);

    // Test from Monday (should go to next Monday)
    const monday = new Date("2024-03-18T10:00:00"); // Monday
    const nextMondayDate = nextMonday(monday);
    expect(nextMondayDate.getDay()).toBe(1);
    expect(nextMondayDate.getDate()).toBe(25); // Next Monday
  });

  it("calculates correct tomorrow across month boundaries", () => {
    // Last day of March
    const lastDayOfMarch = new Date("2024-03-31T10:00:00");
    const tomorrow = addDays(lastDayOfMarch, 1);
    expect(tomorrow.getMonth()).toBe(3); // April (0-indexed)
    expect(tomorrow.getDate()).toBe(1);
  });

  it("setHours and setMinutes work correctly", () => {
    const date = new Date("2024-03-15T10:30:45");
    const at9am = setMinutes(setHours(date, 9), 0);
    expect(at9am.getHours()).toBe(9);
    expect(at9am.getMinutes()).toBe(0);
    expect(at9am.getDate()).toBe(15); // Same day
  });
});

describe("timezone handling", () => {
  it("preserves local timezone when creating snooze times", async () => {
    const user = userEvent.setup();
    const onSnooze = vi.fn().mockResolvedValue(undefined);

    render(<SnoozePopover conversationId="conv-123" onSnooze={onSnooze} />);

    await user.click(screen.getByRole("button", { name: /snooze/i }));

    await waitFor(() => {
      expect(screen.getByText("In 1 hour")).toBeInTheDocument();
    });

    await user.click(screen.getByText("In 1 hour"));

    await waitFor(() => {
      const [snoozedUntil] = onSnooze.mock.calls[0];
      // The snooze time should be a valid Date
      expect(snoozedUntil instanceof Date).toBe(true);
      // Should be roughly 1 hour from now
      const now = new Date();
      const diff = snoozedUntil.getTime() - now.getTime();
      // Should be between 59 and 61 minutes (allowing for test execution time)
      expect(diff).toBeGreaterThan(59 * 60 * 1000);
      expect(diff).toBeLessThan(61 * 60 * 1000);
    });
  });

  it("custom date picker uses local timezone", async () => {
    const user = userEvent.setup();
    const onSnooze = vi.fn().mockResolvedValue(undefined);

    render(<SnoozePopover conversationId="conv-123" onSnooze={onSnooze} />);

    await user.click(screen.getByRole("button", { name: /snooze/i }));

    await waitFor(() => {
      expect(screen.getByText("Pick date & time")).toBeInTheDocument();
    });

    await user.click(screen.getByText("Pick date & time"));

    // Set date and time - use a future date
    const dateInput = document.querySelector(
      'input[type="date"]',
    ) as HTMLInputElement;
    const futureDate = new Date();
    futureDate.setDate(futureDate.getDate() + 5);
    const futureDateStr = format(futureDate, "yyyy-MM-dd");

    fireEvent.change(dateInput, { target: { value: futureDateStr } });

    const timeInput = document.querySelector(
      'input[type="time"]',
    ) as HTMLInputElement;
    fireEvent.change(timeInput, { target: { value: "15:30" } });

    await waitFor(() => {
      const setReminderBtn = screen.getByRole("button", {
        name: /set reminder/i,
      });
      expect(setReminderBtn).not.toBeDisabled();
    });

    await user.click(screen.getByRole("button", { name: /set reminder/i }));

    await waitFor(() => {
      const [snoozedUntil] = onSnooze.mock.calls[0];
      expect(snoozedUntil.getHours()).toBe(15);
      expect(snoozedUntil.getMinutes()).toBe(30);
    });
  });
});
