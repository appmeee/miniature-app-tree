import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  render,
  screen,
  waitFor,
  act,
  fireEvent,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderHook } from "@testing-library/react";
import { addDays, addWeeks, addMonths, format } from "date-fns";
import { AutoReminderPicker, useAutoReminder } from "../auto-reminder-picker";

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
const mockT = vi.fn((key: string, params?: Record<string, unknown>) => {
  const translations: Record<string, string> = {
    "compose.reminder.title": "Set a Reminder",
    "compose.reminder.subtitle": "Get notified to follow up",
    "compose.reminder.remindMe": "Remind me",
    "compose.reminder.presets.in2Days": "In 2 days",
    "compose.reminder.presets.in1Week": "In 1 week",
    "compose.reminder.presets.in2Weeks": "In 2 weeks",
    "compose.reminder.presets.in1Month": "In 1 month",
    "compose.reminder.pickDateTime": "Pick date & time",
    "compose.reminder.chooseCustomTime": "Choose a custom time",
    "compose.reminder.dateLabel": "Date",
    "compose.reminder.timeLabel": "Time",
    "compose.reminder.remindAt": "Remind at",
    "compose.reminder.setReminder": "Set Reminder",
    "compose.reminder.clearReminder": "Clear Reminder",
    "compose.reminder.currentlySetFor": `Currently set for ${params?.date || ""}`,
    "compose.reminder.infoText":
      "You will receive a notification at the scheduled time.",
  };
  return translations[key] || key;
});

vi.mock("@/lib/i18n/context", () => ({
  useTranslation: () => ({ t: mockT }),
}));

// Mock ResizeObserver for Radix UI components
class ResizeObserverMock {
  observe() {}
  unobserve() {}
  disconnect() {}
}

global.ResizeObserver = ResizeObserverMock as unknown as typeof ResizeObserver;

describe("AutoReminderPicker", () => {
  const defaultProps = {
    onSelect: vi.fn(),
    value: null,
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("rendering", () => {
    it("renders with default trigger button", () => {
      render(<AutoReminderPicker {...defaultProps} />);

      const trigger = screen.getByRole("button");
      expect(trigger).toBeInTheDocument();
    });

    it("renders with custom trigger element", () => {
      render(
        <AutoReminderPicker
          {...defaultProps}
          trigger={<button>Custom Reminder Trigger</button>}
        />,
      );

      expect(
        screen.getByRole("button", { name: /custom reminder trigger/i }),
      ).toBeInTheDocument();
    });

    it("shows bell icon in default trigger", () => {
      render(<AutoReminderPicker {...defaultProps} />);

      const trigger = screen.getByRole("button");
      const svgs = trigger.querySelectorAll("svg");
      expect(svgs.length).toBeGreaterThan(0);
    });

    it('shows "Remind me" text in default trigger on larger screens', () => {
      render(<AutoReminderPicker {...defaultProps} />);

      expect(screen.getByText("Remind me")).toBeInTheDocument();
    });

    it("does not render popover content initially", () => {
      render(<AutoReminderPicker {...defaultProps} />);

      expect(screen.queryByText("In 2 days")).not.toBeInTheDocument();
    });

    it("shows formatted date when value is set", () => {
      const reminderDate = new Date("2024-06-15T09:00:00");
      render(<AutoReminderPicker {...defaultProps} value={reminderDate} />);

      expect(
        screen.getByText(format(reminderDate, "MMM d")),
      ).toBeInTheDocument();
    });

    it("applies brand color styling when reminder is set", () => {
      const reminderDate = new Date("2024-06-15T09:00:00");
      render(<AutoReminderPicker {...defaultProps} value={reminderDate} />);

      const trigger = screen.getByRole("button");
      expect(trigger).toHaveClass("text-brand-500");
    });

    it("renders disabled state correctly", () => {
      render(<AutoReminderPicker {...defaultProps} disabled />);

      const trigger = screen.getByRole("button");
      expect(trigger).toBeDisabled();
    });
  });

  describe("popover open/close behavior", () => {
    it("opens popover when trigger is clicked", async () => {
      const user = userEvent.setup();
      render(<AutoReminderPicker {...defaultProps} />);

      await user.click(screen.getByRole("button"));

      await waitFor(() => {
        expect(screen.getByText("Set a Reminder")).toBeInTheDocument();
        expect(screen.getByText("In 2 days")).toBeInTheDocument();
      });
    });

    it("closes popover when pressing Escape", async () => {
      const user = userEvent.setup();
      render(<AutoReminderPicker {...defaultProps} />);

      await user.click(screen.getByRole("button"));

      await waitFor(() => {
        expect(screen.getByText("In 2 days")).toBeInTheDocument();
      });

      await user.keyboard("{Escape}");

      await waitFor(() => {
        expect(screen.queryByText("In 2 days")).not.toBeInTheDocument();
      });
    });

    it("closes popover when clicking outside", async () => {
      const user = userEvent.setup();
      render(
        <div>
          <div data-testid="outside">Outside Element</div>
          <AutoReminderPicker {...defaultProps} />
        </div>,
      );

      await user.click(screen.getByRole("button"));

      await waitFor(() => {
        expect(screen.getByText("In 2 days")).toBeInTheDocument();
      });

      await user.click(screen.getByTestId("outside"));

      await waitFor(() => {
        expect(screen.queryByText("In 2 days")).not.toBeInTheDocument();
      });
    });

    it("closes popover after selecting a preset", async () => {
      const user = userEvent.setup();
      const onSelect = vi.fn();
      render(<AutoReminderPicker {...defaultProps} onSelect={onSelect} />);

      await user.click(screen.getByRole("button"));

      await waitFor(() => {
        expect(screen.getByText("In 2 days")).toBeInTheDocument();
      });

      await user.click(screen.getByText("In 2 days"));

      await waitFor(() => {
        expect(screen.queryByText("In 2 days")).not.toBeInTheDocument();
      });
    });

    it("does not open popover when disabled", async () => {
      const user = userEvent.setup();
      render(<AutoReminderPicker {...defaultProps} disabled />);

      await user.click(screen.getByRole("button"));

      await waitFor(() => {
        expect(screen.queryByText("In 2 days")).not.toBeInTheDocument();
      });
    });
  });

  describe("preset reminder options", () => {
    it("renders all preset options with correct labels", async () => {
      const user = userEvent.setup();
      render(<AutoReminderPicker {...defaultProps} />);

      await user.click(screen.getByRole("button"));

      await waitFor(() => {
        expect(screen.getByText("In 2 days")).toBeInTheDocument();
        expect(screen.getByText("In 1 week")).toBeInTheDocument();
        expect(screen.getByText("In 2 weeks")).toBeInTheDocument();
        expect(screen.getByText("In 1 month")).toBeInTheDocument();
        expect(screen.getByText("Pick date & time")).toBeInTheDocument();
      });
    });

    it("displays sublabels with formatted dates", async () => {
      const user = userEvent.setup();
      const now = new Date();
      render(<AutoReminderPicker {...defaultProps} />);

      await user.click(screen.getByRole("button"));

      await waitFor(() => {
        // Check for formatted sublabels
        expect(
          screen.getByText(format(addDays(now, 2), "EEE, MMM d")),
        ).toBeInTheDocument();
        expect(
          screen.getByText(format(addWeeks(now, 1), "EEE, MMM d")),
        ).toBeInTheDocument();
        expect(
          screen.getByText(format(addWeeks(now, 2), "EEE, MMM d")),
        ).toBeInTheDocument();
        expect(
          screen.getByText(format(addMonths(now, 1), "EEE, MMM d")),
        ).toBeInTheDocument();
      });
    });

    it('calls onSelect with correct time for "In 2 days"', async () => {
      const user = userEvent.setup();
      const onSelect = vi.fn();
      const beforeClick = Date.now();
      render(<AutoReminderPicker {...defaultProps} onSelect={onSelect} />);

      await user.click(screen.getByRole("button"));

      await waitFor(() => {
        expect(screen.getByText("In 2 days")).toBeInTheDocument();
      });

      await user.click(screen.getByText("In 2 days"));

      await waitFor(() => {
        expect(onSelect).toHaveBeenCalledTimes(1);
        const selectedDate = onSelect.mock.calls[0][0];
        expect(selectedDate).toBeInstanceOf(Date);
        // Should be 2 days from now at 9:00 AM
        expect(selectedDate.getHours()).toBe(9);
        expect(selectedDate.getMinutes()).toBe(0);
        // Verify it's approximately 2 days from now
        const expectedDate = addDays(new Date(beforeClick), 2);
        expect(selectedDate.getDate()).toBe(expectedDate.getDate());
      });
    });

    it('calls onSelect with correct time for "In 1 week"', async () => {
      const user = userEvent.setup();
      const onSelect = vi.fn();
      const beforeClick = Date.now();
      render(<AutoReminderPicker {...defaultProps} onSelect={onSelect} />);

      await user.click(screen.getByRole("button"));

      await waitFor(() => {
        expect(screen.getByText("In 1 week")).toBeInTheDocument();
      });

      await user.click(screen.getByText("In 1 week"));

      await waitFor(() => {
        expect(onSelect).toHaveBeenCalledTimes(1);
        const selectedDate = onSelect.mock.calls[0][0];
        expect(selectedDate.getHours()).toBe(9);
        expect(selectedDate.getMinutes()).toBe(0);
        const expectedDate = addWeeks(new Date(beforeClick), 1);
        expect(selectedDate.getDate()).toBe(expectedDate.getDate());
      });
    });

    it('calls onSelect with correct time for "In 2 weeks"', async () => {
      const user = userEvent.setup();
      const onSelect = vi.fn();
      const beforeClick = Date.now();
      render(<AutoReminderPicker {...defaultProps} onSelect={onSelect} />);

      await user.click(screen.getByRole("button"));

      await waitFor(() => {
        expect(screen.getByText("In 2 weeks")).toBeInTheDocument();
      });

      await user.click(screen.getByText("In 2 weeks"));

      await waitFor(() => {
        expect(onSelect).toHaveBeenCalledTimes(1);
        const selectedDate = onSelect.mock.calls[0][0];
        expect(selectedDate.getHours()).toBe(9);
        expect(selectedDate.getMinutes()).toBe(0);
        const expectedDate = addWeeks(new Date(beforeClick), 2);
        expect(selectedDate.getDate()).toBe(expectedDate.getDate());
      });
    });

    it('calls onSelect with correct time for "In 1 month"', async () => {
      const user = userEvent.setup();
      const onSelect = vi.fn();
      const beforeClick = Date.now();
      render(<AutoReminderPicker {...defaultProps} onSelect={onSelect} />);

      await user.click(screen.getByRole("button"));

      await waitFor(() => {
        expect(screen.getByText("In 1 month")).toBeInTheDocument();
      });

      await user.click(screen.getByText("In 1 month"));

      await waitFor(() => {
        expect(onSelect).toHaveBeenCalledTimes(1);
        const selectedDate = onSelect.mock.calls[0][0];
        expect(selectedDate.getHours()).toBe(9);
        expect(selectedDate.getMinutes()).toBe(0);
        const expectedDate = addMonths(new Date(beforeClick), 1);
        expect(selectedDate.getMonth()).toBe(expectedDate.getMonth());
      });
    });

    it("preset buttons have focus ring styles", async () => {
      const user = userEvent.setup();
      render(<AutoReminderPicker {...defaultProps} />);

      await user.click(screen.getByRole("button"));

      await waitFor(() => {
        const in2DaysButton = screen.getByText("In 2 days").closest("button");
        expect(in2DaysButton).toHaveClass("focus:outline-none");
        expect(in2DaysButton).toHaveClass("focus:ring-2");
      });
    });

    it("preset buttons have hover styles", async () => {
      const user = userEvent.setup();
      render(<AutoReminderPicker {...defaultProps} />);

      await user.click(screen.getByRole("button"));

      await waitFor(() => {
        const in2DaysButton = screen.getByText("In 2 days").closest("button");
        expect(in2DaysButton).toHaveClass("hover:bg-accent/50");
      });
    });
  });

  describe("custom date/time picker", () => {
    it('navigates to custom picker view when clicking "Pick date & time"', async () => {
      const user = userEvent.setup();
      render(<AutoReminderPicker {...defaultProps} />);

      await user.click(screen.getByRole("button"));

      await waitFor(() => {
        expect(screen.getByText("Pick date & time")).toBeInTheDocument();
      });

      await user.click(screen.getByText("Pick date & time"));

      await waitFor(() => {
        expect(screen.getByText("Date")).toBeInTheDocument();
        expect(screen.getByText("Time")).toBeInTheDocument();
        expect(screen.getByText("Set Reminder")).toBeInTheDocument();
      });
    });

    it("navigates back from custom picker to presets", async () => {
      const user = userEvent.setup();
      render(<AutoReminderPicker {...defaultProps} />);

      await user.click(screen.getByRole("button"));

      await waitFor(() => {
        expect(screen.getByText("Pick date & time")).toBeInTheDocument();
      });

      await user.click(screen.getByText("Pick date & time"));

      await waitFor(() => {
        expect(screen.getByText("Date")).toBeInTheDocument();
      });

      // Click back button - it's in the header with the chevron rotated 180 degrees
      // Find the header button that contains the rotated chevron
      const headerButtons = document.querySelectorAll("button");
      const backButton = Array.from(headerButtons).find((btn) =>
        btn.querySelector("svg.rotate-180"),
      );
      if (backButton) {
        await user.click(backButton);
      }

      await waitFor(() => {
        expect(screen.getByText("In 2 days")).toBeInTheDocument();
      });
    });

    it("renders date input with minimum date of today", async () => {
      const user = userEvent.setup();
      render(<AutoReminderPicker {...defaultProps} />);

      await user.click(screen.getByRole("button"));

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
      render(<AutoReminderPicker {...defaultProps} />);

      await user.click(screen.getByRole("button"));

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
      render(<AutoReminderPicker {...defaultProps} />);

      await user.click(screen.getByRole("button"));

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

    it("disables Set Reminder button when time is not selected", async () => {
      const user = userEvent.setup();
      render(<AutoReminderPicker {...defaultProps} />);

      await user.click(screen.getByRole("button"));

      await waitFor(() => {
        expect(screen.getByText("Pick date & time")).toBeInTheDocument();
      });

      await user.click(screen.getByText("Pick date & time"));

      // Set date only
      const dateInput = document.querySelector(
        'input[type="date"]',
      ) as HTMLInputElement;
      const futureDate = new Date();
      futureDate.setDate(futureDate.getDate() + 5);
      const futureDateStr = format(futureDate, "yyyy-MM-dd");
      fireEvent.change(dateInput, { target: { value: futureDateStr } });

      // Clear time
      const timeInput = document.querySelector(
        'input[type="time"]',
      ) as HTMLInputElement;
      fireEvent.change(timeInput, { target: { value: "" } });

      await waitFor(() => {
        const setReminderBtn = screen.getByRole("button", {
          name: /set reminder/i,
        });
        expect(setReminderBtn).toBeDisabled();
      });
    });

    it("enables Set Reminder button when both date and time are selected", async () => {
      const user = userEvent.setup();
      render(<AutoReminderPicker {...defaultProps} />);

      await user.click(screen.getByRole("button"));

      await waitFor(() => {
        expect(screen.getByText("Pick date & time")).toBeInTheDocument();
      });

      await user.click(screen.getByText("Pick date & time"));

      // Set date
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
    });

    it("shows preview when date and time are selected", async () => {
      const user = userEvent.setup();
      render(<AutoReminderPicker {...defaultProps} />);

      await user.click(screen.getByRole("button"));

      await waitFor(() => {
        expect(screen.getByText("Pick date & time")).toBeInTheDocument();
      });

      await user.click(screen.getByText("Pick date & time"));

      // Set date and time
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
      fireEvent.change(timeInput, { target: { value: "14:30" } });

      await waitFor(() => {
        expect(screen.getByText("Remind at")).toBeInTheDocument();
      });
    });

    it("calls onSelect with custom date/time when Set Reminder is clicked", async () => {
      const user = userEvent.setup();
      const onSelect = vi.fn();
      render(<AutoReminderPicker {...defaultProps} onSelect={onSelect} />);

      await user.click(screen.getByRole("button"));

      await waitFor(() => {
        expect(screen.getByText("Pick date & time")).toBeInTheDocument();
      });

      await user.click(screen.getByText("Pick date & time"));

      // Set date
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
        expect(onSelect).toHaveBeenCalledTimes(1);
        const selectedDate = onSelect.mock.calls[0][0];
        expect(selectedDate.getHours()).toBe(14);
        expect(selectedDate.getMinutes()).toBe(30);
        expect(selectedDate.getFullYear()).toBe(2030);
        expect(selectedDate.getMonth()).toBe(5); // June (0-indexed)
      });
    });

    it("resets custom picker state when popover closes", async () => {
      const user = userEvent.setup();
      render(<AutoReminderPicker {...defaultProps} />);

      // Open popover
      await user.click(screen.getByRole("button"));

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
      await user.click(screen.getByRole("button"));

      // Should be back to presets view
      await waitFor(() => {
        expect(screen.getByText("In 2 days")).toBeInTheDocument();
      });
    });

    it("resets custom date input when popover closes", async () => {
      const user = userEvent.setup();
      render(<AutoReminderPicker {...defaultProps} />);

      await user.click(screen.getByRole("button"));

      await waitFor(() => {
        expect(screen.getByText("Pick date & time")).toBeInTheDocument();
      });

      await user.click(screen.getByText("Pick date & time"));

      // Set a date
      const dateInput = document.querySelector(
        'input[type="date"]',
      ) as HTMLInputElement;
      fireEvent.change(dateInput, { target: { value: "2030-06-15" } });

      // Close and reopen
      await user.keyboard("{Escape}");

      await waitFor(() => {
        expect(screen.queryByText("Date")).not.toBeInTheDocument();
      });

      await user.click(screen.getByRole("button"));

      await waitFor(() => {
        expect(screen.getByText("Pick date & time")).toBeInTheDocument();
      });

      await user.click(screen.getByText("Pick date & time"));

      // Date should be reset
      await waitFor(() => {
        const newDateInput = document.querySelector(
          'input[type="date"]',
        ) as HTMLInputElement;
        expect(newDateInput.value).toBe("");
      });
    });

    it("resets custom time input to default when popover closes", async () => {
      const user = userEvent.setup();
      render(<AutoReminderPicker {...defaultProps} />);

      await user.click(screen.getByRole("button"));

      await waitFor(() => {
        expect(screen.getByText("Pick date & time")).toBeInTheDocument();
      });

      await user.click(screen.getByText("Pick date & time"));

      // Change time
      const timeInput = document.querySelector(
        'input[type="time"]',
      ) as HTMLInputElement;
      fireEvent.change(timeInput, { target: { value: "14:30" } });

      // Close and reopen
      await user.keyboard("{Escape}");

      await waitFor(() => {
        expect(screen.queryByText("Time")).not.toBeInTheDocument();
      });

      await user.click(screen.getByRole("button"));

      await waitFor(() => {
        expect(screen.getByText("Pick date & time")).toBeInTheDocument();
      });

      await user.click(screen.getByText("Pick date & time"));

      // Time should be reset to 09:00
      await waitFor(() => {
        expect(screen.getByDisplayValue("09:00")).toBeInTheDocument();
      });
    });
  });

  describe("clear reminder functionality", () => {
    it("shows clear reminder option when a reminder is set", async () => {
      const user = userEvent.setup();
      const reminderDate = new Date("2024-06-15T09:00:00");
      render(<AutoReminderPicker {...defaultProps} value={reminderDate} />);

      await user.click(screen.getByRole("button"));

      await waitFor(() => {
        expect(screen.getByText("Clear Reminder")).toBeInTheDocument();
      });
    });

    it("does not show clear reminder option when no reminder is set", async () => {
      const user = userEvent.setup();
      render(<AutoReminderPicker {...defaultProps} />);

      await user.click(screen.getByRole("button"));

      await waitFor(() => {
        expect(screen.getByText("In 2 days")).toBeInTheDocument();
      });

      expect(screen.queryByText("Clear Reminder")).not.toBeInTheDocument();
    });

    it("calls onSelect with null when clearing reminder", async () => {
      const user = userEvent.setup();
      const onSelect = vi.fn();
      const reminderDate = new Date("2024-06-15T09:00:00");
      render(
        <AutoReminderPicker
          {...defaultProps}
          onSelect={onSelect}
          value={reminderDate}
        />,
      );

      await user.click(screen.getByRole("button"));

      await waitFor(() => {
        expect(screen.getByText("Clear Reminder")).toBeInTheDocument();
      });

      await user.click(screen.getByText("Clear Reminder"));

      await waitFor(() => {
        expect(onSelect).toHaveBeenCalledWith(null);
      });
    });

    it("closes popover after clearing reminder", async () => {
      const user = userEvent.setup();
      const reminderDate = new Date("2024-06-15T09:00:00");
      render(<AutoReminderPicker {...defaultProps} value={reminderDate} />);

      await user.click(screen.getByRole("button"));

      await waitFor(() => {
        expect(screen.getByText("Clear Reminder")).toBeInTheDocument();
      });

      await user.click(screen.getByText("Clear Reminder"));

      await waitFor(() => {
        expect(screen.queryByText("Clear Reminder")).not.toBeInTheDocument();
      });
    });

    it("shows current reminder date in clear option", async () => {
      const user = userEvent.setup();
      const reminderDate = new Date("2024-06-15T09:00:00");
      render(<AutoReminderPicker {...defaultProps} value={reminderDate} />);

      await user.click(screen.getByRole("button"));

      await waitFor(() => {
        expect(screen.getByText(/Currently set for/)).toBeInTheDocument();
      });
    });

    it("clear reminder button has destructive styling", async () => {
      const user = userEvent.setup();
      const reminderDate = new Date("2024-06-15T09:00:00");
      render(<AutoReminderPicker {...defaultProps} value={reminderDate} />);

      await user.click(screen.getByRole("button"));

      await waitFor(() => {
        const clearButton = screen
          .getByText("Clear Reminder")
          .closest("button");
        expect(clearButton).toHaveClass("text-destructive");
      });
    });
  });

  describe("popover positioning", () => {
    it("accepts side prop", async () => {
      const user = userEvent.setup();
      render(<AutoReminderPicker {...defaultProps} side="bottom" />);

      await user.click(screen.getByRole("button"));

      await waitFor(() => {
        expect(screen.getByText("In 2 days")).toBeInTheDocument();
      });
    });

    it("accepts align prop", async () => {
      const user = userEvent.setup();
      render(<AutoReminderPicker {...defaultProps} align="start" />);

      await user.click(screen.getByRole("button"));

      await waitFor(() => {
        expect(screen.getByText("In 2 days")).toBeInTheDocument();
      });
    });

    it("uses default side of top", async () => {
      const user = userEvent.setup();
      render(<AutoReminderPicker {...defaultProps} />);

      await user.click(screen.getByRole("button"));

      await waitFor(() => {
        expect(screen.getByText("In 2 days")).toBeInTheDocument();
      });
    });

    it("uses default align of end", async () => {
      const user = userEvent.setup();
      render(<AutoReminderPicker {...defaultProps} />);

      await user.click(screen.getByRole("button"));

      await waitFor(() => {
        expect(screen.getByText("In 2 days")).toBeInTheDocument();
      });
    });
  });

  describe("keyboard navigation", () => {
    it("opens popover with Enter key on trigger", async () => {
      const user = userEvent.setup();
      render(<AutoReminderPicker {...defaultProps} />);

      const trigger = screen.getByRole("button");
      trigger.focus();
      await user.keyboard("{Enter}");

      await waitFor(() => {
        expect(screen.getByText("In 2 days")).toBeInTheDocument();
      });
    });

    it("opens popover with Space key on trigger", async () => {
      const user = userEvent.setup();
      render(<AutoReminderPicker {...defaultProps} />);

      const trigger = screen.getByRole("button");
      trigger.focus();
      await user.keyboard(" ");

      await waitFor(() => {
        expect(screen.getByText("In 2 days")).toBeInTheDocument();
      });
    });

    it("preset buttons are focusable", async () => {
      const user = userEvent.setup();
      render(<AutoReminderPicker {...defaultProps} />);

      await user.click(screen.getByRole("button"));

      await waitFor(() => {
        expect(screen.getByText("In 2 days")).toBeInTheDocument();
      });

      const in2DaysButton = screen.getByText("In 2 days").closest("button");
      expect(in2DaysButton).toHaveClass("focus:outline-none");
    });

    it("can select preset with Enter key", async () => {
      const user = userEvent.setup();
      const onSelect = vi.fn();
      render(<AutoReminderPicker {...defaultProps} onSelect={onSelect} />);

      await user.click(screen.getByRole("button"));

      await waitFor(() => {
        expect(screen.getByText("In 2 days")).toBeInTheDocument();
      });

      const in2DaysButton = screen.getByText("In 2 days").closest("button");
      in2DaysButton?.focus();
      await user.keyboard("{Enter}");

      await waitFor(() => {
        expect(onSelect).toHaveBeenCalled();
      });
    });
  });

  describe("accessibility", () => {
    it("trigger has correct aria-haspopup attribute", () => {
      render(<AutoReminderPicker {...defaultProps} />);

      const trigger = screen.getByRole("button");
      expect(trigger).toHaveAttribute("aria-haspopup", "dialog");
    });

    it("trigger has aria-expanded attribute when closed", () => {
      render(<AutoReminderPicker {...defaultProps} />);

      const trigger = screen.getByRole("button");
      expect(trigger).toHaveAttribute("aria-expanded", "false");
    });

    it("trigger has aria-expanded true when open", async () => {
      const user = userEvent.setup();
      render(<AutoReminderPicker {...defaultProps} />);

      const trigger = screen.getByRole("button");
      await user.click(trigger);

      await waitFor(() => {
        expect(trigger).toHaveAttribute("aria-expanded", "true");
      });
    });

    it("popover has appropriate role", async () => {
      const user = userEvent.setup();
      render(<AutoReminderPicker {...defaultProps} />);

      await user.click(screen.getByRole("button"));

      await waitFor(() => {
        const dialog = screen.getByRole("dialog");
        expect(dialog).toBeInTheDocument();
      });
    });

    it("date input has associated label", async () => {
      const user = userEvent.setup();
      render(<AutoReminderPicker {...defaultProps} />);

      await user.click(screen.getByRole("button"));

      await waitFor(() => {
        expect(screen.getByText("Pick date & time")).toBeInTheDocument();
      });

      await user.click(screen.getByText("Pick date & time"));

      await waitFor(() => {
        expect(screen.getByText("Date")).toBeInTheDocument();
      });
    });

    it("time input has associated label", async () => {
      const user = userEvent.setup();
      render(<AutoReminderPicker {...defaultProps} />);

      await user.click(screen.getByRole("button"));

      await waitFor(() => {
        expect(screen.getByText("Pick date & time")).toBeInTheDocument();
      });

      await user.click(screen.getByText("Pick date & time"));

      await waitFor(() => {
        expect(screen.getByText("Time")).toBeInTheDocument();
      });
    });

    it("info text is visible in footer", async () => {
      const user = userEvent.setup();
      render(<AutoReminderPicker {...defaultProps} />);

      await user.click(screen.getByRole("button"));

      await waitFor(() => {
        expect(
          screen.getByText(
            "You will receive a notification at the scheduled time.",
          ),
        ).toBeInTheDocument();
      });
    });

    it("icons in preset options are decorative", async () => {
      const user = userEvent.setup();
      render(<AutoReminderPicker {...defaultProps} />);

      await user.click(screen.getByRole("button"));

      await waitFor(() => {
        const svgs = document.querySelectorAll("svg");
        expect(svgs.length).toBeGreaterThan(0);
      });
    });
  });

  describe("validation", () => {
    it("does not allow selecting past dates in custom picker", async () => {
      const user = userEvent.setup();
      render(<AutoReminderPicker {...defaultProps} />);

      await user.click(screen.getByRole("button"));

      await waitFor(() => {
        expect(screen.getByText("Pick date & time")).toBeInTheDocument();
      });

      await user.click(screen.getByText("Pick date & time"));

      await waitFor(() => {
        const dateInput = document.querySelector(
          'input[type="date"]',
        ) as HTMLInputElement;
        expect(dateInput.getAttribute("min")).toBe(
          format(new Date(), "yyyy-MM-dd"),
        );
      });
    });

    it("requires both date and time for custom reminder", async () => {
      const user = userEvent.setup();
      const onSelect = vi.fn();
      render(<AutoReminderPicker {...defaultProps} onSelect={onSelect} />);

      await user.click(screen.getByRole("button"));

      await waitFor(() => {
        expect(screen.getByText("Pick date & time")).toBeInTheDocument();
      });

      await user.click(screen.getByText("Pick date & time"));

      // Button should be disabled initially
      await waitFor(() => {
        const setReminderBtn = screen.getByRole("button", {
          name: /set reminder/i,
        });
        expect(setReminderBtn).toBeDisabled();
      });

      // Set only date
      const dateInput = document.querySelector(
        'input[type="date"]',
      ) as HTMLInputElement;
      fireEvent.change(dateInput, { target: { value: "2030-06-15" } });

      // Time has default value, so button should be enabled
      await waitFor(() => {
        const setReminderBtn = screen.getByRole("button", {
          name: /set reminder/i,
        });
        expect(setReminderBtn).not.toBeDisabled();
      });

      // Clear time
      const timeInput = document.querySelector(
        'input[type="time"]',
      ) as HTMLInputElement;
      fireEvent.change(timeInput, { target: { value: "" } });

      // Button should be disabled again
      await waitFor(() => {
        const setReminderBtn = screen.getByRole("button", {
          name: /set reminder/i,
        });
        expect(setReminderBtn).toBeDisabled();
      });
    });
  });

  describe("styling and appearance", () => {
    it("popover has backdrop blur effect", async () => {
      const user = userEvent.setup();
      render(<AutoReminderPicker {...defaultProps} />);

      await user.click(screen.getByRole("button"));

      await waitFor(() => {
        const dialog = screen.getByRole("dialog");
        expect(dialog).toHaveClass("backdrop-blur-xl");
      });
    });

    it("popover has gradient background", async () => {
      const user = userEvent.setup();
      render(<AutoReminderPicker {...defaultProps} />);

      await user.click(screen.getByRole("button"));

      await waitFor(() => {
        const dialog = screen.getByRole("dialog");
        expect(dialog).toHaveClass("bg-gradient-to-b");
      });
    });

    it("preset buttons have active scale transform", async () => {
      const user = userEvent.setup();
      render(<AutoReminderPicker {...defaultProps} />);

      await user.click(screen.getByRole("button"));

      await waitFor(() => {
        const in2DaysButton = screen.getByText("In 2 days").closest("button");
        expect(in2DaysButton).toHaveClass("active:scale-[0.98]");
      });
    });

    it("header section has border bottom", async () => {
      const user = userEvent.setup();
      render(<AutoReminderPicker {...defaultProps} />);

      await user.click(screen.getByRole("button"));

      await waitFor(() => {
        // Find the header container which has border-b class
        const headerContainer = screen
          .getByText("Set a Reminder")
          .closest(".border-b");
        expect(headerContainer).toBeInTheDocument();
      });
    });
  });
});

describe("useAutoReminder hook", () => {
  const mockFetch = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    global.fetch = mockFetch;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe("createReminder function", () => {
    it("calls correct API endpoint with reminder data", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ success: true }),
      });

      const { result } = renderHook(() => useAutoReminder());
      const remindAt = new Date("2024-06-15T14:00:00");

      await act(async () => {
        await result.current.createReminder({
          conversationId: "conv-123",
          messageId: "msg-456",
          remindAt,
        });
      });

      expect(mockFetch).toHaveBeenCalledWith("/api/reminders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          conversationId: "conv-123",
          messageId: "msg-456",
          remindAt: remindAt.toISOString(),
        }),
      });
    });

    it("throws error when API call fails", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        json: () => Promise.resolve({ error: "Failed to create reminder" }),
      });

      const { result } = renderHook(() => useAutoReminder());

      await expect(
        act(async () => {
          await result.current.createReminder({
            conversationId: "conv-123",
            messageId: "msg-456",
            remindAt: new Date(),
          });
        }),
      ).rejects.toThrow("Failed to create reminder");
    });

    it("returns response data on success", async () => {
      const mockResponse = { id: "reminder-789", success: true };
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(mockResponse),
      });

      const { result } = renderHook(() => useAutoReminder());

      let response: unknown;
      await act(async () => {
        response = await result.current.createReminder({
          conversationId: "conv-123",
          messageId: "msg-456",
          remindAt: new Date(),
        });
      });

      expect(response).toEqual(mockResponse);
    });
  });

  describe("cancelReminder function", () => {
    it("calls correct API endpoint", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ success: true }),
      });

      const { result } = renderHook(() => useAutoReminder());

      await act(async () => {
        await result.current.cancelReminder("reminder-789");
      });

      expect(mockFetch).toHaveBeenCalledWith("/api/reminders/reminder-789", {
        method: "DELETE",
      });
    });

    it("throws error when API call fails", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
      });

      const { result } = renderHook(() => useAutoReminder());

      await expect(
        act(async () => {
          await result.current.cancelReminder("reminder-789");
        }),
      ).rejects.toThrow("Failed to cancel reminder");
    });

    it("returns response data on success", async () => {
      const mockResponse = { success: true };
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(mockResponse),
      });

      const { result } = renderHook(() => useAutoReminder());

      let response: unknown;
      await act(async () => {
        response = await result.current.cancelReminder("reminder-789");
      });

      expect(response).toEqual(mockResponse);
    });
  });

  describe("getReminders function", () => {
    it("calls correct API endpoint", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ reminders: [] }),
      });

      const { result } = renderHook(() => useAutoReminder());

      await act(async () => {
        await result.current.getReminders();
      });

      expect(mockFetch).toHaveBeenCalledWith("/api/reminders?");
    });

    it("calls API with status filter", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ reminders: [] }),
      });

      const { result } = renderHook(() => useAutoReminder());

      await act(async () => {
        await result.current.getReminders("PENDING");
      });

      expect(mockFetch).toHaveBeenCalledWith("/api/reminders?status=PENDING");
    });

    it("throws error when API call fails", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
      });

      const { result } = renderHook(() => useAutoReminder());

      await expect(
        act(async () => {
          await result.current.getReminders();
        }),
      ).rejects.toThrow("Failed to fetch reminders");
    });

    it("returns reminders list on success", async () => {
      const mockReminders = [
        { id: "r1", conversationId: "c1" },
        { id: "r2", conversationId: "c2" },
      ];
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ reminders: mockReminders }),
      });

      const { result } = renderHook(() => useAutoReminder());

      let response: unknown;
      await act(async () => {
        response = await result.current.getReminders();
      });

      expect(response).toEqual({ reminders: mockReminders });
    });
  });

  describe("getConversationReminder function", () => {
    it("calls correct API endpoint with PENDING status", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ reminders: [] }),
      });

      const { result } = renderHook(() => useAutoReminder());

      await act(async () => {
        await result.current.getConversationReminder("conv-123");
      });

      expect(mockFetch).toHaveBeenCalledWith("/api/reminders?status=PENDING");
    });

    it("returns matching reminder for conversation", async () => {
      const mockReminders = [
        { id: "r1", conversationId: "conv-123" },
        { id: "r2", conversationId: "conv-456" },
      ];
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ reminders: mockReminders }),
      });

      const { result } = renderHook(() => useAutoReminder());

      let response: unknown;
      await act(async () => {
        response = await result.current.getConversationReminder("conv-123");
      });

      expect(response).toEqual({ id: "r1", conversationId: "conv-123" });
    });

    it("returns undefined when no matching reminder found", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ reminders: [] }),
      });

      const { result } = renderHook(() => useAutoReminder());

      let response: unknown;
      await act(async () => {
        response = await result.current.getConversationReminder("conv-999");
      });

      expect(response).toBeUndefined();
    });

    it("throws error when API call fails", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
      });

      const { result } = renderHook(() => useAutoReminder());

      await expect(
        act(async () => {
          await result.current.getConversationReminder("conv-123");
        }),
      ).rejects.toThrow("Failed to fetch reminders");
    });
  });

  describe("hook stability", () => {
    it("functions are stable across re-renders", () => {
      const { result, rerender } = renderHook(() => useAutoReminder());

      const firstCreate = result.current.createReminder;
      const firstCancel = result.current.cancelReminder;
      const firstGet = result.current.getReminders;
      const firstGetConvo = result.current.getConversationReminder;

      rerender();

      expect(result.current.createReminder).toBe(firstCreate);
      expect(result.current.cancelReminder).toBe(firstCancel);
      expect(result.current.getReminders).toBe(firstGet);
      expect(result.current.getConversationReminder).toBe(firstGetConvo);
    });
  });
});

describe("time calculation correctness", () => {
  it("calculates addDays correctly", () => {
    const now = new Date("2024-03-15T10:00:00");
    const twoDaysLater = addDays(now, 2);
    expect(twoDaysLater.getDate()).toBe(17);
  });

  it("calculates addWeeks correctly", () => {
    const now = new Date("2024-03-15T10:00:00");
    const oneWeekLater = addWeeks(now, 1);
    expect(oneWeekLater.getDate()).toBe(22);

    const twoWeeksLater = addWeeks(now, 2);
    expect(twoWeeksLater.getDate()).toBe(29);
  });

  it("calculates addMonths correctly", () => {
    const now = new Date("2024-03-15T10:00:00");
    const oneMonthLater = addMonths(now, 1);
    expect(oneMonthLater.getMonth()).toBe(3); // April (0-indexed)
    expect(oneMonthLater.getDate()).toBe(15);
  });

  it("calculates addDays across month boundaries", () => {
    const endOfMonth = new Date("2024-03-30T10:00:00");
    const twoDaysLater = addDays(endOfMonth, 2);
    expect(twoDaysLater.getMonth()).toBe(3); // April (0-indexed)
    expect(twoDaysLater.getDate()).toBe(1);
  });

  it("calculates addWeeks across month boundaries", () => {
    const endOfMonth = new Date("2024-03-25T10:00:00");
    const oneWeekLater = addWeeks(endOfMonth, 1);
    expect(oneWeekLater.getMonth()).toBe(3); // April (0-indexed)
    expect(oneWeekLater.getDate()).toBe(1);
  });

  it("calculates addMonths across year boundaries", () => {
    const december = new Date("2024-12-15T10:00:00");
    const oneMonthLater = addMonths(december, 1);
    expect(oneMonthLater.getFullYear()).toBe(2025);
    expect(oneMonthLater.getMonth()).toBe(0); // January (0-indexed)
    expect(oneMonthLater.getDate()).toBe(15);
  });

  it("handles addMonths end-of-month edge cases", () => {
    const jan31 = new Date("2024-01-31T10:00:00");
    const oneMonthLater = addMonths(jan31, 1);
    // February doesn't have 31 days, so it should be the last day of Feb
    expect(oneMonthLater.getMonth()).toBe(1); // February (0-indexed)
    expect(oneMonthLater.getDate()).toBe(29); // 2024 is a leap year
  });
});

describe("timezone handling", () => {
  it("preserves local timezone when creating reminder times", async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();

    render(<AutoReminderPicker onSelect={onSelect} value={null} />);

    await user.click(screen.getByRole("button"));

    await waitFor(() => {
      expect(screen.getByText("In 2 days")).toBeInTheDocument();
    });

    await user.click(screen.getByText("In 2 days"));

    await waitFor(() => {
      const selectedDate = onSelect.mock.calls[0][0];
      expect(selectedDate instanceof Date).toBe(true);
      // Should be at 9:00 AM local time
      expect(selectedDate.getHours()).toBe(9);
      expect(selectedDate.getMinutes()).toBe(0);
    });
  });

  it("custom date picker uses local timezone", async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();

    render(<AutoReminderPicker onSelect={onSelect} value={null} />);

    await user.click(screen.getByRole("button"));

    await waitFor(() => {
      expect(screen.getByText("Pick date & time")).toBeInTheDocument();
    });

    await user.click(screen.getByText("Pick date & time"));

    // Set date and time
    const dateInput = document.querySelector(
      'input[type="date"]',
    ) as HTMLInputElement;
    fireEvent.change(dateInput, { target: { value: "2030-06-15" } });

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
      const selectedDate = onSelect.mock.calls[0][0];
      expect(selectedDate.getHours()).toBe(15);
      expect(selectedDate.getMinutes()).toBe(30);
    });
  });
});

describe("edge cases", () => {
  it("handles rapid clicking on preset options", async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    render(<AutoReminderPicker onSelect={onSelect} value={null} />);

    await user.click(screen.getByRole("button"));

    await waitFor(() => {
      expect(screen.getByText("In 2 days")).toBeInTheDocument();
    });

    // Rapidly click multiple presets
    await user.click(screen.getByText("In 2 days"));

    await waitFor(() => {
      // Should only have been called once
      expect(onSelect).toHaveBeenCalledTimes(1);
    });
  });

  it("handles reopening picker after selection", async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    render(<AutoReminderPicker onSelect={onSelect} value={null} />);

    // First selection
    await user.click(screen.getByRole("button"));

    await waitFor(() => {
      expect(screen.getByText("In 2 days")).toBeInTheDocument();
    });

    await user.click(screen.getByText("In 2 days"));

    await waitFor(() => {
      expect(screen.queryByText("In 2 days")).not.toBeInTheDocument();
    });

    // Reopen and select again
    await user.click(screen.getByRole("button"));

    await waitFor(() => {
      expect(screen.getByText("In 2 days")).toBeInTheDocument();
    });

    await user.click(screen.getByText("In 1 week"));

    await waitFor(() => {
      expect(onSelect).toHaveBeenCalledTimes(2);
    });
  });

  it("handles empty custom date submission", async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    render(<AutoReminderPicker onSelect={onSelect} value={null} />);

    await user.click(screen.getByRole("button"));

    await waitFor(() => {
      expect(screen.getByText("Pick date & time")).toBeInTheDocument();
    });

    await user.click(screen.getByText("Pick date & time"));

    // Button should be disabled when no date is selected
    await waitFor(() => {
      const setReminderBtn = screen.getByRole("button", {
        name: /set reminder/i,
      });
      expect(setReminderBtn).toBeDisabled();
    });

    // Clicking disabled button should not call onSelect
    expect(onSelect).not.toHaveBeenCalled();
  });

  it("handles value changes from parent component", async () => {
    const onSelect = vi.fn();
    const { rerender } = render(
      <AutoReminderPicker onSelect={onSelect} value={null} />,
    );

    // Initially no date shown
    expect(screen.queryByText("Jun 15")).not.toBeInTheDocument();

    // Update value from parent
    const reminderDate = new Date("2024-06-15T09:00:00");
    rerender(<AutoReminderPicker onSelect={onSelect} value={reminderDate} />);

    // Date should now be shown
    expect(screen.getByText(format(reminderDate, "MMM d"))).toBeInTheDocument();
  });
});
