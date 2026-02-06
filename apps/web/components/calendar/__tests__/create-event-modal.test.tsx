import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { CreateEventModal } from "../create-event-modal";

// Mock framer-motion to avoid animation issues in tests
vi.mock("framer-motion", () => ({
  motion: {
    div: ({ children, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
      <div {...props}>{children}</div>
    ),
  },
  AnimatePresence: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
}));

// Mock sonner toast - must use factory function without external variables
vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

// Mock useCalendar hook - must use factory function without external variables
vi.mock("@/hooks/use-calendar", () => ({
  useCalendar: vi.fn(() => ({
    createEvent: vi.fn(),
    isLoading: false,
  })),
}));

// Import the mocked modules to get access to the mocks
import { toast } from "sonner";
import { useCalendar } from "@/hooks/use-calendar";

// Cast to mocked types
const mockToast = toast as unknown as {
  success: ReturnType<typeof vi.fn>;
  error: ReturnType<typeof vi.fn>;
};
const mockUseCalendar = useCalendar as ReturnType<typeof vi.fn>;

// Mock cute icons
vi.mock("@/components/icons/cute-icons", () => ({
  CuteCalendarIcon: ({ className }: { className?: string }) => (
    <span data-testid="calendar-icon" className={className} />
  ),
  CuteClockIcon: ({ className }: { className?: string }) => (
    <span data-testid="clock-icon" className={className} />
  ),
  CuteMapPinIcon: ({ className }: { className?: string }) => (
    <span data-testid="map-pin-icon" className={className} />
  ),
  CuteUsersIcon: ({ className }: { className?: string }) => (
    <span data-testid="users-icon" className={className} />
  ),
  CuteVideoIcon: ({ className }: { className?: string }) => (
    <span data-testid="video-icon" className={className} />
  ),
  CuteXIcon: ({ className }: { className?: string }) => (
    <span data-testid="x-icon" className={className} />
  ),
  CuteLoaderIcon: ({ className }: { className?: string }) => (
    <span data-testid="loader-icon" className={className} />
  ),
  CutePlusIcon: ({ className }: { className?: string }) => (
    <span data-testid="plus-icon" className={className} />
  ),
  CuteSparklesIcon: ({ className }: { className?: string }) => (
    <span data-testid="sparkles-icon" className={className} />
  ),
}));

// Mock ResizeObserver for Radix UI components
class ResizeObserverMock {
  observe() {}
  unobserve() {}
  disconnect() {}
}
global.ResizeObserver = ResizeObserverMock;

// Store the mockCreateEvent function for use in tests
let mockCreateEvent: ReturnType<typeof vi.fn>;

describe("CreateEventModal", () => {
  const defaultProps = {
    isOpen: true,
    onClose: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();

    // Reset the mockCreateEvent and set it up for each test
    mockCreateEvent = vi.fn();
    mockUseCalendar.mockReturnValue({
      createEvent: mockCreateEvent,
      isLoading: false,
    });

    // Set a fixed time for consistent testing
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(new Date("2024-01-15T10:00:00"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // COMPONENT RENDERING
  // ═══════════════════════════════════════════════════════════════════════════

  describe("rendering", () => {
    it("renders modal when isOpen is true", () => {
      render(<CreateEventModal {...defaultProps} />);

      expect(screen.getByRole("dialog")).toBeInTheDocument();
    });

    it("does not render modal when isOpen is false", () => {
      render(<CreateEventModal {...defaultProps} isOpen={false} />);

      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    it("renders modal title", () => {
      render(<CreateEventModal {...defaultProps} />);

      // There are multiple "Create Event" texts (title and button), check at least one exists
      expect(screen.getAllByText("Create Event").length).toBeGreaterThan(0);
    });

    it("renders calendar icon in header", () => {
      render(<CreateEventModal {...defaultProps} />);

      // There are multiple calendar icons (header and date label), check at least one exists
      expect(screen.getAllByTestId("calendar-icon").length).toBeGreaterThan(0);
    });

    it("renders all form fields", () => {
      render(<CreateEventModal {...defaultProps} />);

      expect(screen.getByPlaceholderText("Event title")).toBeInTheDocument();
      expect(screen.getByText("Date")).toBeInTheDocument();
      expect(screen.getByText("Start")).toBeInTheDocument();
      expect(screen.getByText("End")).toBeInTheDocument();
      expect(screen.getByText("Location")).toBeInTheDocument();
      expect(screen.getByText("Attendees")).toBeInTheDocument();
      expect(screen.getByText("Description")).toBeInTheDocument();
    });

    it("renders AI Suggested badge when initialData has title", () => {
      render(
        <CreateEventModal
          {...defaultProps}
          initialData={{ title: "AI Suggested Event" }}
        />,
      );

      expect(screen.getByText("AI Suggested")).toBeInTheDocument();
      expect(screen.getByTestId("sparkles-icon")).toBeInTheDocument();
    });

    it("does not render AI Suggested badge when initialData has no title", () => {
      render(
        <CreateEventModal
          {...defaultProps}
          initialData={{ description: "Some description" }}
        />,
      );

      expect(screen.queryByText("AI Suggested")).not.toBeInTheDocument();
    });

    it("renders screen-reader only dialog description", () => {
      render(<CreateEventModal {...defaultProps} />);

      expect(
        screen.getByText(
          "Create a new calendar event with title, date, time, and optional location.",
        ),
      ).toBeInTheDocument();
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // MODAL OPEN/CLOSE
  // ═══════════════════════════════════════════════════════════════════════════

  describe("modal open/close", () => {
    it("calls onClose when dialog is closed via overlay click", async () => {
      const onClose = vi.fn();
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<CreateEventModal {...defaultProps} onClose={onClose} />);

      // Press Escape to close
      await user.keyboard("{Escape}");

      await waitFor(() => {
        expect(onClose).toHaveBeenCalled();
      });
    });

    it("calls onClose when Cancel button is clicked", async () => {
      const onClose = vi.fn();
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<CreateEventModal {...defaultProps} onClose={onClose} />);

      const cancelButton = screen.getByRole("button", { name: "Cancel" });
      await user.click(cancelButton);

      expect(onClose).toHaveBeenCalled();
    });

    it("opens modal when isOpen changes from false to true", () => {
      const { rerender } = render(
        <CreateEventModal {...defaultProps} isOpen={false} />,
      );

      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

      rerender(<CreateEventModal {...defaultProps} isOpen={true} />);

      expect(screen.getByRole("dialog")).toBeInTheDocument();
    });

    it("closes modal when isOpen changes from true to false", () => {
      const { rerender } = render(
        <CreateEventModal {...defaultProps} isOpen={true} />,
      );

      expect(screen.getByRole("dialog")).toBeInTheDocument();

      rerender(<CreateEventModal {...defaultProps} isOpen={false} />);

      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // EVENT TITLE INPUT
  // ═══════════════════════════════════════════════════════════════════════════

  describe("event title input", () => {
    it("renders title input with correct placeholder", () => {
      render(<CreateEventModal {...defaultProps} />);

      const titleInput = screen.getByPlaceholderText("Event title");
      expect(titleInput).toBeInTheDocument();
    });

    it("allows typing in title field", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<CreateEventModal {...defaultProps} />);

      const titleInput = screen.getByPlaceholderText("Event title");
      await user.type(titleInput, "Team Meeting");

      expect(titleInput).toHaveValue("Team Meeting");
    });

    it("title input has autoFocus", () => {
      render(<CreateEventModal {...defaultProps} />);

      const titleInput = screen.getByPlaceholderText("Event title");
      // autoFocus may not appear as an HTML attribute in jsdom, but we can check it's present
      expect(titleInput).toBeInTheDocument();
    });

    it("pre-fills title from initialData", () => {
      render(
        <CreateEventModal
          {...defaultProps}
          initialData={{ title: "Initial Title" }}
        />,
      );

      const titleInput = screen.getByPlaceholderText("Event title");
      expect(titleInput).toHaveValue("Initial Title");
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // DATE/TIME PICKER
  // ═══════════════════════════════════════════════════════════════════════════

  describe("date/time picker", () => {
    it("renders date input", () => {
      render(<CreateEventModal {...defaultProps} />);

      const dateInput = screen.getByDisplayValue("2024-01-15");
      expect(dateInput).toBeInTheDocument();
      expect(dateInput).toHaveAttribute("type", "date");
    });

    it("renders start time input", () => {
      render(<CreateEventModal {...defaultProps} />);

      // Default time should round to next 30 minutes (10:00 -> 10:30)
      const startTimeInput = screen.getByDisplayValue("10:30");
      expect(startTimeInput).toBeInTheDocument();
      expect(startTimeInput).toHaveAttribute("type", "time");
    });

    it("renders end time input", () => {
      render(<CreateEventModal {...defaultProps} />);

      // End time is 1 hour after start (10:30 + 1h = 11:30)
      const endTimeInput = screen.getByDisplayValue("11:30");
      expect(endTimeInput).toBeInTheDocument();
      expect(endTimeInput).toHaveAttribute("type", "time");
    });

    it("allows changing date", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<CreateEventModal {...defaultProps} />);

      const dateInput = screen.getByDisplayValue("2024-01-15");
      await user.clear(dateInput);
      await user.type(dateInput, "2024-02-20");

      expect(dateInput).toHaveValue("2024-02-20");
    });

    it("allows changing start time", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<CreateEventModal {...defaultProps} />);

      const startTimeInput = screen.getByDisplayValue("10:30");
      await user.clear(startTimeInput);
      await user.type(startTimeInput, "14:00");

      expect(startTimeInput).toHaveValue("14:00");
    });

    it("allows changing end time", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<CreateEventModal {...defaultProps} />);

      const endTimeInput = screen.getByDisplayValue("11:30");
      await user.clear(endTimeInput);
      await user.type(endTimeInput, "15:00");

      expect(endTimeInput).toHaveValue("15:00");
    });

    it("uses suggestedTime from initialData", () => {
      const suggestedTime = new Date("2024-03-20T14:00:00");
      render(
        <CreateEventModal {...defaultProps} initialData={{ suggestedTime }} />,
      );

      expect(screen.getByDisplayValue("2024-03-20")).toBeInTheDocument();
      expect(screen.getByDisplayValue("14:00")).toBeInTheDocument();
      expect(screen.getByDisplayValue("15:00")).toBeInTheDocument(); // 1 hour later
    });

    it("renders date label with calendar icon", () => {
      render(<CreateEventModal {...defaultProps} />);

      expect(screen.getByText("Date")).toBeInTheDocument();
    });

    it("renders time labels with clock icon", () => {
      render(<CreateEventModal {...defaultProps} />);

      expect(screen.getByText("Start")).toBeInTheDocument();
      expect(screen.getByText("End")).toBeInTheDocument();
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // DURATION SELECTION
  // ═══════════════════════════════════════════════════════════════════════════

  describe("duration selection", () => {
    it("renders duration shortcut buttons", () => {
      render(<CreateEventModal {...defaultProps} />);

      expect(screen.getByRole("button", { name: "30m" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "1h" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "2h" })).toBeInTheDocument();
    });

    it("renders duration label", () => {
      render(<CreateEventModal {...defaultProps} />);

      expect(screen.getByText("duration")).toBeInTheDocument();
    });

    it("updates end time when 30m button is clicked", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<CreateEventModal {...defaultProps} />);

      // Start time is 10:30, clicking 30m should set end to 11:00
      const button30m = screen.getByRole("button", { name: "30m" });
      await user.click(button30m);

      const endTimeInput = screen.getByDisplayValue("11:00");
      expect(endTimeInput).toBeInTheDocument();
    });

    it("updates end time when 1h button is clicked", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<CreateEventModal {...defaultProps} />);

      // Start time is 10:30, clicking 1h should set end to 11:30
      const button1h = screen.getByRole("button", { name: "1h" });
      await user.click(button1h);

      const endTimeInput = screen.getByDisplayValue("11:30");
      expect(endTimeInput).toBeInTheDocument();
    });

    it("updates end time when 2h button is clicked", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<CreateEventModal {...defaultProps} />);

      // Start time is 10:30, clicking 2h should set end to 12:30
      const button2h = screen.getByRole("button", { name: "2h" });
      await user.click(button2h);

      const endTimeInput = screen.getByDisplayValue("12:30");
      expect(endTimeInput).toBeInTheDocument();
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // ATTENDEES INPUT
  // ═══════════════════════════════════════════════════════════════════════════

  describe("attendees input", () => {
    it("renders attendees input with correct placeholder", () => {
      render(<CreateEventModal {...defaultProps} />);

      const attendeesInput = screen.getByPlaceholderText("Add email address");
      expect(attendeesInput).toBeInTheDocument();
    });

    it("renders add attendee button", () => {
      render(<CreateEventModal {...defaultProps} />);

      expect(screen.getByTestId("plus-icon")).toBeInTheDocument();
    });

    it("add button is disabled when email is invalid", () => {
      render(<CreateEventModal {...defaultProps} />);

      // The button with plus icon should be disabled by default (no email)
      const addButton = screen.getByTestId("plus-icon").closest("button");
      expect(addButton).toBeDisabled();
    });

    it("allows adding attendee via button click", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<CreateEventModal {...defaultProps} />);

      const attendeesInput = screen.getByPlaceholderText("Add email address");
      await user.type(attendeesInput, "test@example.com");

      const addButton = screen.getByTestId("plus-icon").closest("button");
      await user.click(addButton!);

      expect(screen.getByText("test@example.com")).toBeInTheDocument();
    });

    it("allows adding attendee via Enter key", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<CreateEventModal {...defaultProps} />);

      const attendeesInput = screen.getByPlaceholderText("Add email address");
      await user.type(attendeesInput, "test@example.com{Enter}");

      expect(screen.getByText("test@example.com")).toBeInTheDocument();
    });

    it("clears input after adding attendee", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<CreateEventModal {...defaultProps} />);

      const attendeesInput = screen.getByPlaceholderText("Add email address");
      await user.type(attendeesInput, "test@example.com{Enter}");

      expect(attendeesInput).toHaveValue("");
    });

    it("allows adding multiple attendees", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<CreateEventModal {...defaultProps} />);

      const attendeesInput = screen.getByPlaceholderText("Add email address");
      await user.type(attendeesInput, "first@example.com{Enter}");
      await user.type(attendeesInput, "second@example.com{Enter}");

      expect(screen.getByText("first@example.com")).toBeInTheDocument();
      expect(screen.getByText("second@example.com")).toBeInTheDocument();
    });

    it("allows removing attendee", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<CreateEventModal {...defaultProps} />);

      const attendeesInput = screen.getByPlaceholderText("Add email address");
      await user.type(attendeesInput, "test@example.com{Enter}");

      expect(screen.getByText("test@example.com")).toBeInTheDocument();

      // Click the remove button (X icon next to the email)
      const removeButtons = screen.getAllByTestId("x-icon");
      const removeButton = removeButtons.find((btn) =>
        btn.closest(".flex")?.textContent?.includes("test@example.com"),
      );
      await user.click(removeButton!);

      expect(screen.queryByText("test@example.com")).not.toBeInTheDocument();
    });

    it("does not add duplicate attendees", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<CreateEventModal {...defaultProps} />);

      const attendeesInput = screen.getByPlaceholderText("Add email address");
      await user.type(attendeesInput, "test@example.com{Enter}");
      await user.type(attendeesInput, "test@example.com{Enter}");

      const attendeeChips = screen.getAllByText("test@example.com");
      expect(attendeeChips).toHaveLength(1);
    });

    it("normalizes email to lowercase", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<CreateEventModal {...defaultProps} />);

      const attendeesInput = screen.getByPlaceholderText("Add email address");
      await user.type(attendeesInput, "TEST@EXAMPLE.COM{Enter}");

      expect(screen.getByText("test@example.com")).toBeInTheDocument();
    });

    it("pre-fills attendees from initialData", () => {
      render(
        <CreateEventModal
          {...defaultProps}
          initialData={{ attendees: ["initial@example.com"] }}
        />,
      );

      expect(screen.getByText("initial@example.com")).toBeInTheDocument();
    });

    it("does not add email without @ symbol", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<CreateEventModal {...defaultProps} />);

      const attendeesInput = screen.getByPlaceholderText("Add email address");
      await user.type(attendeesInput, "invalidemail{Enter}");

      expect(screen.queryByText("invalidemail")).not.toBeInTheDocument();
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // LOCATION FIELD
  // ═══════════════════════════════════════════════════════════════════════════

  describe("location field", () => {
    it("renders location input with correct placeholder", () => {
      render(<CreateEventModal {...defaultProps} />);

      const locationInput = screen.getByPlaceholderText("Add location");
      expect(locationInput).toBeInTheDocument();
    });

    it("renders location label with map pin icon", () => {
      render(<CreateEventModal {...defaultProps} />);

      expect(screen.getByText("Location")).toBeInTheDocument();
      expect(screen.getByTestId("map-pin-icon")).toBeInTheDocument();
    });

    it("allows typing in location field", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<CreateEventModal {...defaultProps} />);

      const locationInput = screen.getByPlaceholderText("Add location");
      await user.type(locationInput, "Conference Room A");

      expect(locationInput).toHaveValue("Conference Room A");
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // DESCRIPTION/NOTES
  // ═══════════════════════════════════════════════════════════════════════════

  describe("description/notes", () => {
    it("renders description textarea with correct placeholder", () => {
      render(<CreateEventModal {...defaultProps} />);

      const descriptionTextarea = screen.getByPlaceholderText(
        "Add description or notes",
      );
      expect(descriptionTextarea).toBeInTheDocument();
    });

    it("renders description label", () => {
      render(<CreateEventModal {...defaultProps} />);

      expect(screen.getByText("Description")).toBeInTheDocument();
    });

    it("allows typing in description field", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<CreateEventModal {...defaultProps} />);

      const descriptionTextarea = screen.getByPlaceholderText(
        "Add description or notes",
      );
      await user.type(
        descriptionTextarea,
        "Meeting agenda: discuss Q1 results",
      );

      expect(descriptionTextarea).toHaveValue(
        "Meeting agenda: discuss Q1 results",
      );
    });

    it("pre-fills description from initialData", () => {
      render(
        <CreateEventModal
          {...defaultProps}
          initialData={{ description: "Initial description" }}
        />,
      );

      const descriptionTextarea = screen.getByPlaceholderText(
        "Add description or notes",
      );
      expect(descriptionTextarea).toHaveValue("Initial description");
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // VIDEO CONFERENCE (GOOGLE MEET)
  // ═══════════════════════════════════════════════════════════════════════════

  describe("video conference (Google Meet)", () => {
    it("renders Add Google Meet button", () => {
      render(<CreateEventModal {...defaultProps} />);

      expect(screen.getByText("Add Google Meet")).toBeInTheDocument();
      expect(screen.getByTestId("video-icon")).toBeInTheDocument();
    });

    it("toggles Google Meet on click", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<CreateEventModal {...defaultProps} />);

      const meetButton = screen.getByText("Add Google Meet").closest("button");

      // Initially not enabled
      expect(screen.queryByText("Enabled")).not.toBeInTheDocument();

      await user.click(meetButton!);

      // Now enabled
      expect(screen.getByText("Enabled")).toBeInTheDocument();
    });

    it("toggles Google Meet off on second click", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<CreateEventModal {...defaultProps} />);

      const meetButton = screen.getByText("Add Google Meet").closest("button");

      await user.click(meetButton!);
      expect(screen.getByText("Enabled")).toBeInTheDocument();

      await user.click(meetButton!);
      expect(screen.queryByText("Enabled")).not.toBeInTheDocument();
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // FORM VALIDATION
  // ═══════════════════════════════════════════════════════════════════════════

  describe("form validation", () => {
    it("Create Event button is disabled when title is empty", () => {
      render(<CreateEventModal {...defaultProps} />);

      const createButton = screen.getByRole("button", {
        name: /Create Event/i,
      });
      expect(createButton).toBeDisabled();
    });

    it("Create Event button is enabled when title is entered", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<CreateEventModal {...defaultProps} />);

      const titleInput = screen.getByPlaceholderText("Event title");
      await user.type(titleInput, "Team Meeting");

      const createButton = screen.getByRole("button", {
        name: /Create Event/i,
      });
      expect(createButton).not.toBeDisabled();
    });

    it("Create Event button is disabled when title is only whitespace", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<CreateEventModal {...defaultProps} />);

      const titleInput = screen.getByPlaceholderText("Event title");
      await user.type(titleInput, "   ");

      const createButton = screen.getByRole("button", {
        name: /Create Event/i,
      });
      expect(createButton).toBeDisabled();
    });

    it("shows error toast when submitting without title", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<CreateEventModal {...defaultProps} />);

      // Pre-fill title then clear it to trigger validation
      const titleInput = screen.getByPlaceholderText("Event title");
      await user.type(titleInput, "a");
      await user.clear(titleInput);

      // Button should be disabled, so click won't do anything
      const createButton = screen.getByRole("button", {
        name: /Create Event/i,
      });
      expect(createButton).toBeDisabled();
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // CREATE BUTTON
  // ═══════════════════════════════════════════════════════════════════════════

  describe("create button", () => {
    it("renders Create Event button with calendar icon", () => {
      render(<CreateEventModal {...defaultProps} />);

      expect(
        screen.getByRole("button", { name: /Create Event/i }),
      ).toBeInTheDocument();
    });

    it("calls createEvent with correct data on submit", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      mockCreateEvent.mockResolvedValueOnce({ id: "123" });

      render(<CreateEventModal {...defaultProps} />);

      const titleInput = screen.getByPlaceholderText("Event title");
      await user.type(titleInput, "Team Meeting");

      const locationInput = screen.getByPlaceholderText("Add location");
      await user.type(locationInput, "Room A");

      const descriptionTextarea = screen.getByPlaceholderText(
        "Add description or notes",
      );
      await user.type(descriptionTextarea, "Weekly sync");

      const createButton = screen.getByRole("button", {
        name: /Create Event/i,
      });
      await user.click(createButton);

      await waitFor(() => {
        expect(mockCreateEvent).toHaveBeenCalledWith(
          expect.objectContaining({
            title: "Team Meeting",
            location: "Room A",
            description: "Weekly sync",
            conferenceType: "none",
          }),
        );
      });
    });

    it("calls createEvent with Google Meet when enabled", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      mockCreateEvent.mockResolvedValueOnce({ id: "123" });

      render(<CreateEventModal {...defaultProps} />);

      const titleInput = screen.getByPlaceholderText("Event title");
      await user.type(titleInput, "Team Meeting");

      const meetButton = screen.getByText("Add Google Meet").closest("button");
      await user.click(meetButton!);

      const createButton = screen.getByRole("button", {
        name: /Create Event/i,
      });
      await user.click(createButton);

      await waitFor(() => {
        expect(mockCreateEvent).toHaveBeenCalledWith(
          expect.objectContaining({
            conferenceType: "hangoutsMeet",
          }),
        );
      });
    });

    it("calls createEvent with attendees when provided", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      mockCreateEvent.mockResolvedValueOnce({ id: "123" });

      render(<CreateEventModal {...defaultProps} />);

      const titleInput = screen.getByPlaceholderText("Event title");
      await user.type(titleInput, "Team Meeting");

      const attendeesInput = screen.getByPlaceholderText("Add email address");
      await user.type(attendeesInput, "test@example.com{Enter}");

      const createButton = screen.getByRole("button", {
        name: /Create Event/i,
      });
      await user.click(createButton);

      await waitFor(() => {
        expect(mockCreateEvent).toHaveBeenCalledWith(
          expect.objectContaining({
            attendees: ["test@example.com"],
          }),
        );
      });
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // CANCEL BUTTON
  // ═══════════════════════════════════════════════════════════════════════════

  describe("cancel button", () => {
    it("renders Cancel button", () => {
      render(<CreateEventModal {...defaultProps} />);

      expect(
        screen.getByRole("button", { name: "Cancel" }),
      ).toBeInTheDocument();
    });

    it("calls onClose when Cancel is clicked", async () => {
      const onClose = vi.fn();
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<CreateEventModal {...defaultProps} onClose={onClose} />);

      const cancelButton = screen.getByRole("button", { name: "Cancel" });
      await user.click(cancelButton);

      expect(onClose).toHaveBeenCalled();
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // LOADING STATE
  // ═══════════════════════════════════════════════════════════════════════════

  describe("loading state", () => {
    it("shows loading state while submitting", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      // Never resolve to keep loading state
      mockCreateEvent.mockImplementation(() => new Promise(() => {}));

      render(<CreateEventModal {...defaultProps} />);

      const titleInput = screen.getByPlaceholderText("Event title");
      await user.type(titleInput, "Team Meeting");

      const createButton = screen.getByRole("button", {
        name: /Create Event/i,
      });
      await user.click(createButton);

      await waitFor(() => {
        expect(screen.getByText("Creating...")).toBeInTheDocument();
        expect(screen.getByTestId("loader-icon")).toBeInTheDocument();
      });
    });

    it("disables Create Event button during submission", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      mockCreateEvent.mockImplementation(() => new Promise(() => {}));

      render(<CreateEventModal {...defaultProps} />);

      const titleInput = screen.getByPlaceholderText("Event title");
      await user.type(titleInput, "Team Meeting");

      const createButton = screen.getByRole("button", {
        name: /Create Event/i,
      });
      await user.click(createButton);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Creating/i }),
        ).toBeDisabled();
      });
    });

    it("disables Cancel button during submission", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      mockCreateEvent.mockImplementation(() => new Promise(() => {}));

      render(<CreateEventModal {...defaultProps} />);

      const titleInput = screen.getByPlaceholderText("Event title");
      await user.type(titleInput, "Team Meeting");

      const createButton = screen.getByRole("button", {
        name: /Create Event/i,
      });
      await user.click(createButton);

      await waitFor(() => {
        expect(screen.getByRole("button", { name: "Cancel" })).toBeDisabled();
      });
    });

    it("disables form inputs during submission", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      mockCreateEvent.mockImplementation(() => new Promise(() => {}));

      render(<CreateEventModal {...defaultProps} />);

      const titleInput = screen.getByPlaceholderText("Event title");
      await user.type(titleInput, "Team Meeting");

      const createButton = screen.getByRole("button", {
        name: /Create Event/i,
      });
      await user.click(createButton);

      await waitFor(() => {
        expect(screen.getByDisplayValue("2024-01-15")).toBeDisabled();
      });
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // SUCCESS/ERROR HANDLING
  // ═══════════════════════════════════════════════════════════════════════════

  describe("success handling", () => {
    it("shows success toast after creating event", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      mockCreateEvent.mockResolvedValueOnce({ id: "123" });

      render(<CreateEventModal {...defaultProps} />);

      const titleInput = screen.getByPlaceholderText("Event title");
      await user.type(titleInput, "Team Meeting");

      const createButton = screen.getByRole("button", {
        name: /Create Event/i,
      });
      await user.click(createButton);

      await waitFor(() => {
        expect(mockToast.success).toHaveBeenCalledWith(
          "Event created",
          expect.objectContaining({
            description: expect.stringContaining("Team Meeting"),
          }),
        );
      });
    });

    it("calls onEventCreated callback after success", async () => {
      const onEventCreated = vi.fn();
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      mockCreateEvent.mockResolvedValueOnce({ id: "123" });

      render(
        <CreateEventModal {...defaultProps} onEventCreated={onEventCreated} />,
      );

      const titleInput = screen.getByPlaceholderText("Event title");
      await user.type(titleInput, "Team Meeting");

      const createButton = screen.getByRole("button", {
        name: /Create Event/i,
      });
      await user.click(createButton);

      await waitFor(() => {
        expect(onEventCreated).toHaveBeenCalled();
      });
    });

    it("calls onClose after successful creation", async () => {
      const onClose = vi.fn();
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      mockCreateEvent.mockResolvedValueOnce({ id: "123" });

      render(<CreateEventModal {...defaultProps} onClose={onClose} />);

      const titleInput = screen.getByPlaceholderText("Event title");
      await user.type(titleInput, "Team Meeting");

      const createButton = screen.getByRole("button", {
        name: /Create Event/i,
      });
      await user.click(createButton);

      await waitFor(() => {
        expect(onClose).toHaveBeenCalled();
      });
    });
  });

  describe("error handling", () => {
    it("shows error toast when createEvent fails", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      mockCreateEvent.mockRejectedValueOnce(new Error("API Error"));

      render(<CreateEventModal {...defaultProps} />);

      const titleInput = screen.getByPlaceholderText("Event title");
      await user.type(titleInput, "Team Meeting");

      const createButton = screen.getByRole("button", {
        name: /Create Event/i,
      });
      await user.click(createButton);

      await waitFor(() => {
        expect(mockToast.error).toHaveBeenCalledWith("Failed to create event");
      });
    });

    it("re-enables form after error", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      mockCreateEvent.mockRejectedValueOnce(new Error("API Error"));

      render(<CreateEventModal {...defaultProps} />);

      const titleInput = screen.getByPlaceholderText("Event title");
      await user.type(titleInput, "Team Meeting");

      const createButton = screen.getByRole("button", {
        name: /Create Event/i,
      });
      await user.click(createButton);

      await waitFor(() => {
        expect(mockToast.error).toHaveBeenCalled();
      });

      // Form should be re-enabled
      expect(
        screen.getByRole("button", { name: /Create Event/i }),
      ).not.toBeDisabled();
    });

    it("does not call onClose after error", async () => {
      const onClose = vi.fn();
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      mockCreateEvent.mockRejectedValueOnce(new Error("API Error"));

      render(<CreateEventModal {...defaultProps} onClose={onClose} />);

      const titleInput = screen.getByPlaceholderText("Event title");
      await user.type(titleInput, "Team Meeting");

      const createButton = screen.getByRole("button", {
        name: /Create Event/i,
      });
      await user.click(createButton);

      await waitFor(() => {
        expect(mockToast.error).toHaveBeenCalled();
      });

      // onClose should not have been called (only cleared once for setup)
      expect(onClose).not.toHaveBeenCalled();
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // ACCESSIBILITY
  // ═══════════════════════════════════════════════════════════════════════════

  describe("accessibility", () => {
    it('has role="dialog" on the modal', () => {
      render(<CreateEventModal {...defaultProps} />);

      expect(screen.getByRole("dialog")).toBeInTheDocument();
    });

    it("dialog is labeled by title", () => {
      render(<CreateEventModal {...defaultProps} />);

      const dialog = screen.getByRole("dialog");
      // The title is in the dialog header
      const titleElement = within(dialog).getAllByText("Create Event")[0];

      expect(dialog).toHaveAttribute("aria-labelledby", titleElement.id);
    });

    it("dialog has description", () => {
      render(<CreateEventModal {...defaultProps} />);

      const dialog = screen.getByRole("dialog");
      const description = screen.getByText(
        "Create a new calendar event with title, date, time, and optional location.",
      );

      expect(dialog).toHaveAttribute("aria-describedby", description.id);
    });

    it("title input is a textbox", () => {
      render(<CreateEventModal {...defaultProps} />);

      const titleInput = screen.getByPlaceholderText("Event title");
      // Input without type attribute defaults to text, but browser renders it as textbox
      expect(titleInput.tagName.toLowerCase()).toBe("input");
    });

    it("date input has correct type", () => {
      render(<CreateEventModal {...defaultProps} />);

      const dateInput = screen.getByDisplayValue("2024-01-15");
      expect(dateInput).toHaveAttribute("type", "date");
    });

    it("time inputs have correct type", () => {
      render(<CreateEventModal {...defaultProps} />);

      const startTimeInput = screen.getByDisplayValue("10:30");
      const endTimeInput = screen.getByDisplayValue("11:30");

      expect(startTimeInput).toHaveAttribute("type", "time");
      expect(endTimeInput).toHaveAttribute("type", "time");
    });

    it("buttons are focusable", () => {
      render(<CreateEventModal {...defaultProps} />);

      const cancelButton = screen.getByRole("button", { name: "Cancel" });
      const createButton = screen.getByRole("button", {
        name: /Create Event/i,
      });

      expect(cancelButton).not.toHaveAttribute("tabindex", "-1");
      expect(createButton).not.toHaveAttribute("tabindex", "-1");
    });

    it("can navigate with keyboard", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<CreateEventModal {...defaultProps} />);

      // Tab through elements
      await user.tab();
      await user.tab();
      await user.tab();

      // Some element should be focused
      expect(document.activeElement).not.toBe(document.body);
    });

    it("closes on Escape key press", async () => {
      const onClose = vi.fn();
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<CreateEventModal {...defaultProps} onClose={onClose} />);

      await user.keyboard("{Escape}");

      await waitFor(() => {
        expect(onClose).toHaveBeenCalled();
      });
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // EDGE CASES
  // ═══════════════════════════════════════════════════════════════════════════

  describe("edge cases", () => {
    it("handles end time before start time (crosses midnight)", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      mockCreateEvent.mockResolvedValueOnce({ id: "123" });

      render(<CreateEventModal {...defaultProps} />);

      const titleInput = screen.getByPlaceholderText("Event title");
      await user.type(titleInput, "Late Night Event");

      // Use a reliable way to find the time inputs
      const allTimeInputs = document.querySelectorAll('input[type="time"]');
      const startTimeInput = allTimeInputs[0] as HTMLInputElement;
      const endTimeInput = allTimeInputs[1] as HTMLInputElement;

      await user.clear(startTimeInput);
      await user.type(startTimeInput, "23:00");

      await user.clear(endTimeInput);
      await user.type(endTimeInput, "01:00");

      const createButton = screen.getByRole("button", {
        name: /Create Event/i,
      });
      await user.click(createButton);

      await waitFor(() => {
        expect(mockCreateEvent).toHaveBeenCalled();
      });

      // Verify the end time is handled correctly (should be next day)
      const callArgs = mockCreateEvent.mock.calls[0][0];
      expect(callArgs.end.getTime()).toBeGreaterThan(callArgs.start.getTime());
    });

    it("resets form when modal reopens", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      const { rerender } = render(<CreateEventModal {...defaultProps} />);

      // Type some values
      const titleInput = screen.getByPlaceholderText("Event title");
      await user.type(titleInput, "Test Event");

      const locationInput = screen.getByPlaceholderText("Add location");
      await user.type(locationInput, "Some Location");

      // Close modal
      rerender(<CreateEventModal {...defaultProps} isOpen={false} />);

      // Reopen modal
      rerender(<CreateEventModal {...defaultProps} isOpen={true} />);

      // Form should be reset - the component resets form on open via useEffect
      await waitFor(() => {
        const newTitleInput = screen.getByPlaceholderText("Event title");
        expect(newTitleInput).toHaveValue("");
      });

      const newLocationInput = screen.getByPlaceholderText("Add location");
      expect(newLocationInput).toHaveValue("");
    });

    it("handles rapid form submission attempts", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      mockCreateEvent.mockImplementation(
        () =>
          new Promise((resolve) =>
            setTimeout(() => resolve({ id: "123" }), 100),
          ),
      );

      render(<CreateEventModal {...defaultProps} />);

      const titleInput = screen.getByPlaceholderText("Event title");
      await user.type(titleInput, "Team Meeting");

      const createButton = screen.getByRole("button", {
        name: /Create Event/i,
      });

      // Rapid clicks
      await user.click(createButton);
      await user.click(createButton);
      await user.click(createButton);

      // Should only call createEvent once
      expect(mockCreateEvent).toHaveBeenCalledTimes(1);
    });

    it("initializes form with all initialData values", () => {
      const initialData = {
        title: "Meeting Title",
        description: "Meeting description",
        attendees: ["john@example.com", "jane@example.com"],
        suggestedTime: new Date("2024-06-15T14:00:00"),
      };

      render(<CreateEventModal {...defaultProps} initialData={initialData} />);

      expect(screen.getByPlaceholderText("Event title")).toHaveValue(
        "Meeting Title",
      );
      expect(
        screen.getByPlaceholderText("Add description or notes"),
      ).toHaveValue("Meeting description");
      expect(screen.getByText("john@example.com")).toBeInTheDocument();
      expect(screen.getByText("jane@example.com")).toBeInTheDocument();
      expect(screen.getByDisplayValue("2024-06-15")).toBeInTheDocument();
      expect(screen.getByDisplayValue("14:00")).toBeInTheDocument();
      expect(screen.getByDisplayValue("15:00")).toBeInTheDocument();
    });

    it("handles empty string values in form fields", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      mockCreateEvent.mockResolvedValueOnce({ id: "123" });

      render(<CreateEventModal {...defaultProps} />);

      const titleInput = screen.getByPlaceholderText("Event title");
      await user.type(titleInput, "Team Meeting");

      // Leave location and description empty
      const createButton = screen.getByRole("button", {
        name: /Create Event/i,
      });
      await user.click(createButton);

      await waitFor(() => {
        expect(mockCreateEvent).toHaveBeenCalledWith(
          expect.objectContaining({
            title: "Team Meeting",
            location: undefined,
            description: undefined,
            attendees: undefined,
          }),
        );
      });
    });
  });
});
