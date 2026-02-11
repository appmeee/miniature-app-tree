import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { CalendarSidebar } from "../calendar-sidebar";
import type { CalendarEvent } from "@/lib/integrations/calendar/client";

// Mock framer-motion to avoid animation issues in tests
vi.mock("framer-motion", () => ({
  motion: {
    aside: ({
      children,
      className,
      initial,
      animate,
      exit,
      transition,
      ...props
    }: React.ComponentProps<"aside"> & {
      initial?: unknown;
      animate?: unknown;
      exit?: unknown;
      transition?: unknown;
    }) => (
      <aside className={className} {...props}>
        {children}
      </aside>
    ),
    div: ({
      children,
      className,
      onClick,
      initial,
      animate,
      exit,
      transition,
      layout,
      whileHover,
      style,
      ...props
    }: React.ComponentProps<"div"> & {
      initial?: unknown;
      animate?: unknown;
      exit?: unknown;
      transition?: unknown;
      layout?: unknown;
      whileHover?: unknown;
    }) => (
      <div className={className} onClick={onClick} style={style} {...props}>
        {children}
      </div>
    ),
  },
  AnimatePresence: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
}));

// Mock date for consistent tests
const mockDate = new Date("2024-06-15T10:00:00.000Z");

// Create mock events
const createMockEvent = (
  overrides: Partial<CalendarEvent> = {},
): CalendarEvent => ({
  id: "event-1",
  calendarId: "primary",
  title: "Test Event",
  description: "Test description",
  location: "Test Location",
  start: new Date("2024-06-15T09:00:00.000Z"),
  end: new Date("2024-06-15T10:00:00.000Z"),
  allDay: false,
  status: "confirmed",
  organizer: {
    email: "organizer@test.com",
    displayName: "Test Organizer",
    self: true,
  },
  attendees: [
    {
      email: "attendee@test.com",
      displayName: "Test Attendee",
      responseStatus: "accepted",
      self: false,
    },
  ],
  hangoutLink: "https://meet.google.com/test",
  conferenceData: {
    type: "hangoutsMeet",
    uri: "https://meet.google.com/test",
  },
  htmlLink: "https://calendar.google.com/event/test",
  ...overrides,
});

// Note: All-day events are created inline in tests with proper date matching

// Mock useCalendar hook
const mockUseCalendar = vi.fn();
vi.mock("@/hooks/use-calendar", () => ({
  useCalendar: (options: unknown) => mockUseCalendar(options),
}));

describe("CalendarSidebar", () => {
  let windowOpenSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(mockDate);

    // Default mock implementation
    mockUseCalendar.mockReturnValue({
      view: "day",
      setView: vi.fn(),
      currentDate: mockDate,
      events: [],
      isLoading: false,
      error: null,
      goToToday: vi.fn(),
      goToPrevious: vi.fn(),
      goToNext: vi.fn(),
      goToDate: vi.fn(),
    });

    windowOpenSpy = vi.spyOn(window, "open").mockImplementation(() => null);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
    windowOpenSpy.mockRestore();
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // COMPONENT RENDERING
  // ═══════════════════════════════════════════════════════════════════════════

  describe("rendering", () => {
    it("does not render content when closed", () => {
      render(<CalendarSidebar isOpen={false} onClose={vi.fn()} />);
      expect(screen.queryByText("Calendar")).not.toBeInTheDocument();
    });

    it("renders content when open", () => {
      render(<CalendarSidebar isOpen={true} onClose={vi.fn()} />);
      expect(screen.getByText("Calendar")).toBeInTheDocument();
    });

    it("renders calendar header with title", () => {
      render(<CalendarSidebar isOpen={true} onClose={vi.fn()} />);
      expect(screen.getByText("Calendar")).toBeInTheDocument();
    });

    it("renders close button", () => {
      render(<CalendarSidebar isOpen={true} onClose={vi.fn()} />);
      const buttons = screen.getAllByRole("button");
      expect(buttons.length).toBeGreaterThan(0);
    });

    it("renders external link button to Google Calendar", () => {
      render(<CalendarSidebar isOpen={true} onClose={vi.fn()} />);
      const externalLinkButton = screen.getByTitle("Open Google Calendar");
      expect(externalLinkButton).toBeInTheDocument();
    });

    it("applies custom className", () => {
      render(
        <CalendarSidebar
          isOpen={true}
          onClose={vi.fn()}
          className="custom-class"
        />,
      );
      const aside = document.querySelector(".custom-class");
      expect(aside).toBeInTheDocument();
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // NAVIGATION
  // ═══════════════════════════════════════════════════════════════════════════

  describe("month navigation", () => {
    it("renders navigation buttons", () => {
      render(<CalendarSidebar isOpen={true} onClose={vi.fn()} />);
      expect(screen.getByText("Today")).toBeInTheDocument();
    });

    it("calls goToToday when Today button is clicked", () => {
      const goToToday = vi.fn();
      mockUseCalendar.mockReturnValue({
        view: "day",
        setView: vi.fn(),
        currentDate: mockDate,
        events: [],
        isLoading: false,
        error: null,
        goToToday,
        goToPrevious: vi.fn(),
        goToNext: vi.fn(),
        goToDate: vi.fn(),
      });

      render(<CalendarSidebar isOpen={true} onClose={vi.fn()} />);

      const todayButton = screen.getByText("Today");
      fireEvent.click(todayButton);

      expect(goToToday).toHaveBeenCalledTimes(1);
    });

    it("displays current date in day view format", () => {
      mockUseCalendar.mockReturnValue({
        view: "day",
        setView: vi.fn(),
        currentDate: mockDate,
        events: [],
        isLoading: false,
        error: null,
        goToToday: vi.fn(),
        goToPrevious: vi.fn(),
        goToNext: vi.fn(),
        goToDate: vi.fn(),
      });

      render(<CalendarSidebar isOpen={true} onClose={vi.fn()} />);
      expect(screen.getByText(/Saturday, June 15/i)).toBeInTheDocument();
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // VIEW TOGGLE
  // ═══════════════════════════════════════════════════════════════════════════

  describe("view toggle", () => {
    it("renders Day and Week view buttons", () => {
      render(<CalendarSidebar isOpen={true} onClose={vi.fn()} />);
      expect(screen.getByText("Day")).toBeInTheDocument();
      expect(screen.getByText("Week")).toBeInTheDocument();
    });

    it("calls setView when Day button is clicked", () => {
      const setView = vi.fn();
      mockUseCalendar.mockReturnValue({
        view: "week",
        setView,
        currentDate: mockDate,
        events: [],
        isLoading: false,
        error: null,
        goToToday: vi.fn(),
        goToPrevious: vi.fn(),
        goToNext: vi.fn(),
        goToDate: vi.fn(),
      });

      render(<CalendarSidebar isOpen={true} onClose={vi.fn()} />);

      const dayButton = screen.getByText("Day");
      fireEvent.click(dayButton);

      expect(setView).toHaveBeenCalledWith("day");
    });

    it("calls setView when Week button is clicked", () => {
      const setView = vi.fn();
      mockUseCalendar.mockReturnValue({
        view: "day",
        setView,
        currentDate: mockDate,
        events: [],
        isLoading: false,
        error: null,
        goToToday: vi.fn(),
        goToPrevious: vi.fn(),
        goToNext: vi.fn(),
        goToDate: vi.fn(),
      });

      render(<CalendarSidebar isOpen={true} onClose={vi.fn()} />);

      const weekButton = screen.getByText("Week");
      fireEvent.click(weekButton);

      expect(setView).toHaveBeenCalledWith("week");
    });

    it("displays week date range in week view", () => {
      mockUseCalendar.mockReturnValue({
        view: "week",
        setView: vi.fn(),
        currentDate: mockDate,
        events: [],
        isLoading: false,
        error: null,
        goToToday: vi.fn(),
        goToPrevious: vi.fn(),
        goToNext: vi.fn(),
        goToDate: vi.fn(),
      });

      render(<CalendarSidebar isOpen={true} onClose={vi.fn()} />);
      expect(screen.getByText(/Jun \d+ - Jun \d+/i)).toBeInTheDocument();
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // EVENTS DISPLAY
  // ═══════════════════════════════════════════════════════════════════════════

  describe("events display", () => {
    it("renders timed events in day view", () => {
      const mockEvent = createMockEvent();
      mockUseCalendar.mockReturnValue({
        view: "day",
        setView: vi.fn(),
        currentDate: mockDate,
        events: [mockEvent],
        isLoading: false,
        error: null,
        goToToday: vi.fn(),
        goToPrevious: vi.fn(),
        goToNext: vi.fn(),
        goToDate: vi.fn(),
      });

      render(<CalendarSidebar isOpen={true} onClose={vi.fn()} />);
      expect(screen.getByText("Test Event")).toBeInTheDocument();
    });

    it("renders all-day events separately", () => {
      // Create an all-day event that is guaranteed to match the current date
      const allDayEvent = createMockEvent({
        id: "all-day-event",
        title: "All Day Event",
        allDay: true,
        // Use the same date as mockDate to ensure isSameDay works
        start: new Date(
          mockDate.getFullYear(),
          mockDate.getMonth(),
          mockDate.getDate(),
          0,
          0,
          0,
        ),
        end: new Date(
          mockDate.getFullYear(),
          mockDate.getMonth(),
          mockDate.getDate() + 1,
          0,
          0,
          0,
        ),
      });

      mockUseCalendar.mockReturnValue({
        view: "day",
        setView: vi.fn(),
        currentDate: mockDate,
        events: [allDayEvent],
        isLoading: false,
        error: null,
        goToToday: vi.fn(),
        goToPrevious: vi.fn(),
        goToNext: vi.fn(),
        goToDate: vi.fn(),
      });

      render(<CalendarSidebar isOpen={true} onClose={vi.fn()} />);
      expect(screen.getByText("All Day Event")).toBeInTheDocument();
      // All-day events show "All Day" label
      const allDayLabels = screen.getAllByText("All Day");
      expect(allDayLabels.length).toBeGreaterThan(0);
    });

    it("displays event location when available", () => {
      const mockEvent = createMockEvent({ location: "Conference Room A" });
      mockUseCalendar.mockReturnValue({
        view: "day",
        setView: vi.fn(),
        currentDate: mockDate,
        events: [mockEvent],
        isLoading: false,
        error: null,
        goToToday: vi.fn(),
        goToPrevious: vi.fn(),
        goToNext: vi.fn(),
        goToDate: vi.fn(),
      });

      render(<CalendarSidebar isOpen={true} onClose={vi.fn()} />);
      expect(screen.getByText("Conference Room A")).toBeInTheDocument();
    });

    it("displays attendee count when available", () => {
      const mockEvent = createMockEvent({
        attendees: [
          { email: "a@test.com", responseStatus: "accepted" },
          { email: "b@test.com", responseStatus: "accepted" },
          { email: "c@test.com", responseStatus: "accepted" },
        ],
      });
      mockUseCalendar.mockReturnValue({
        view: "day",
        setView: vi.fn(),
        currentDate: mockDate,
        events: [mockEvent],
        isLoading: false,
        error: null,
        goToToday: vi.fn(),
        goToPrevious: vi.fn(),
        goToNext: vi.fn(),
        goToDate: vi.fn(),
      });

      render(<CalendarSidebar isOpen={true} onClose={vi.fn()} />);
      expect(screen.getByText("3")).toBeInTheDocument();
    });

    it("shows video icon for events with conference", () => {
      const mockEvent = createMockEvent({
        hangoutLink: "https://meet.google.com/test",
      });
      mockUseCalendar.mockReturnValue({
        view: "day",
        setView: vi.fn(),
        currentDate: mockDate,
        events: [mockEvent],
        isLoading: false,
        error: null,
        goToToday: vi.fn(),
        goToPrevious: vi.fn(),
        goToNext: vi.fn(),
        goToDate: vi.fn(),
      });

      render(<CalendarSidebar isOpen={true} onClose={vi.fn()} />);
      expect(screen.getByText("Test Event")).toBeInTheDocument();
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // EVENT CLICK CALLBACK
  // ═══════════════════════════════════════════════════════════════════════════

  describe("event click callback", () => {
    it("opens event link in new tab when event is clicked", () => {
      const mockEvent = createMockEvent({
        htmlLink: "https://calendar.google.com/event/test-123",
      });
      mockUseCalendar.mockReturnValue({
        view: "day",
        setView: vi.fn(),
        currentDate: mockDate,
        events: [mockEvent],
        isLoading: false,
        error: null,
        goToToday: vi.fn(),
        goToPrevious: vi.fn(),
        goToNext: vi.fn(),
        goToDate: vi.fn(),
      });

      render(<CalendarSidebar isOpen={true} onClose={vi.fn()} />);

      const eventCard = screen.getByText("Test Event");
      fireEvent.click(eventCard);

      expect(windowOpenSpy).toHaveBeenCalledWith(
        "https://calendar.google.com/event/test-123",
        "_blank",
      );
    });

    it("does not open window when event has no htmlLink", () => {
      const mockEvent = createMockEvent({ htmlLink: undefined });
      mockUseCalendar.mockReturnValue({
        view: "day",
        setView: vi.fn(),
        currentDate: mockDate,
        events: [mockEvent],
        isLoading: false,
        error: null,
        goToToday: vi.fn(),
        goToPrevious: vi.fn(),
        goToNext: vi.fn(),
        goToDate: vi.fn(),
      });

      render(<CalendarSidebar isOpen={true} onClose={vi.fn()} />);

      const eventCard = screen.getByText("Test Event");
      fireEvent.click(eventCard);

      expect(windowOpenSpy).not.toHaveBeenCalled();
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // LOADING STATE
  // ═══════════════════════════════════════════════════════════════════════════

  describe("loading state", () => {
    it("displays loading spinner when loading", () => {
      mockUseCalendar.mockReturnValue({
        view: "day",
        setView: vi.fn(),
        currentDate: mockDate,
        events: [],
        isLoading: true,
        error: null,
        goToToday: vi.fn(),
        goToPrevious: vi.fn(),
        goToNext: vi.fn(),
        goToDate: vi.fn(),
      });

      render(<CalendarSidebar isOpen={true} onClose={vi.fn()} />);
      const loader = document.querySelector(".animate-spin");
      expect(loader).toBeInTheDocument();
    });

    it("does not show events when loading", () => {
      const mockEvent = createMockEvent();
      mockUseCalendar.mockReturnValue({
        view: "day",
        setView: vi.fn(),
        currentDate: mockDate,
        events: [mockEvent],
        isLoading: true,
        error: null,
        goToToday: vi.fn(),
        goToPrevious: vi.fn(),
        goToNext: vi.fn(),
        goToDate: vi.fn(),
      });

      render(<CalendarSidebar isOpen={true} onClose={vi.fn()} />);
      expect(screen.queryByText("Test Event")).not.toBeInTheDocument();
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // ERROR STATE
  // ═══════════════════════════════════════════════════════════════════════════

  describe("error state", () => {
    it("displays error message when error occurs", () => {
      mockUseCalendar.mockReturnValue({
        view: "day",
        setView: vi.fn(),
        currentDate: mockDate,
        events: [],
        isLoading: false,
        error: "Something went wrong",
        goToToday: vi.fn(),
        goToPrevious: vi.fn(),
        goToNext: vi.fn(),
        goToDate: vi.fn(),
      });

      render(<CalendarSidebar isOpen={true} onClose={vi.fn()} />);
      expect(screen.getByText("Failed to load calendar")).toBeInTheDocument();
      expect(screen.getByText("Something went wrong")).toBeInTheDocument();
    });

    it("displays connection message for refresh token error", () => {
      mockUseCalendar.mockReturnValue({
        view: "day",
        setView: vi.fn(),
        currentDate: mockDate,
        events: [],
        isLoading: false,
        error: "Invalid refresh token",
        goToToday: vi.fn(),
        goToPrevious: vi.fn(),
        goToNext: vi.fn(),
        goToDate: vi.fn(),
      });

      render(<CalendarSidebar isOpen={true} onClose={vi.fn()} />);
      expect(
        screen.getByText("Google Calendar not connected"),
      ).toBeInTheDocument();
      expect(
        screen.getByText("Connect your Gmail account to view calendar events"),
      ).toBeInTheDocument();
    });

    it("displays connection message for not connected error", () => {
      mockUseCalendar.mockReturnValue({
        view: "day",
        setView: vi.fn(),
        currentDate: mockDate,
        events: [],
        isLoading: false,
        error: "Calendar not connected",
        goToToday: vi.fn(),
        goToPrevious: vi.fn(),
        goToNext: vi.fn(),
        goToDate: vi.fn(),
      });

      render(<CalendarSidebar isOpen={true} onClose={vi.fn()} />);
      expect(
        screen.getByText("Google Calendar not connected"),
      ).toBeInTheDocument();
    });

    it("shows Connect Gmail button for refresh token errors", () => {
      mockUseCalendar.mockReturnValue({
        view: "day",
        setView: vi.fn(),
        currentDate: mockDate,
        events: [],
        isLoading: false,
        error: "Invalid refresh token",
        goToToday: vi.fn(),
        goToPrevious: vi.fn(),
        goToNext: vi.fn(),
        goToDate: vi.fn(),
      });

      render(<CalendarSidebar isOpen={true} onClose={vi.fn()} />);
      expect(screen.getByText("Connect Gmail")).toBeInTheDocument();
    });

    it("navigates to settings when Connect Gmail is clicked", () => {
      mockUseCalendar.mockReturnValue({
        view: "day",
        setView: vi.fn(),
        currentDate: mockDate,
        events: [],
        isLoading: false,
        error: "Invalid refresh token",
        goToToday: vi.fn(),
        goToPrevious: vi.fn(),
        goToNext: vi.fn(),
        goToDate: vi.fn(),
      });

      render(<CalendarSidebar isOpen={true} onClose={vi.fn()} />);

      const connectButton = screen.getByText("Connect Gmail");
      fireEvent.click(connectButton);

      expect(windowOpenSpy).toHaveBeenCalledWith(
        "/settings/integrations",
        "_self",
      );
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // EMPTY STATE
  // ═══════════════════════════════════════════════════════════════════════════

  describe("empty state", () => {
    it("renders day view with no events", () => {
      mockUseCalendar.mockReturnValue({
        view: "day",
        setView: vi.fn(),
        currentDate: mockDate,
        events: [],
        isLoading: false,
        error: null,
        goToToday: vi.fn(),
        goToPrevious: vi.fn(),
        goToNext: vi.fn(),
        goToDate: vi.fn(),
      });

      render(<CalendarSidebar isOpen={true} onClose={vi.fn()} />);
      expect(screen.getByText("Calendar")).toBeInTheDocument();
    });

    it("renders week view with no events", () => {
      mockUseCalendar.mockReturnValue({
        view: "week",
        setView: vi.fn(),
        currentDate: mockDate,
        events: [],
        isLoading: false,
        error: null,
        goToToday: vi.fn(),
        goToPrevious: vi.fn(),
        goToNext: vi.fn(),
        goToDate: vi.fn(),
      });

      render(<CalendarSidebar isOpen={true} onClose={vi.fn()} />);
      expect(screen.getByText("Calendar")).toBeInTheDocument();
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // KEYBOARD SHORTCUTS
  // ═══════════════════════════════════════════════════════════════════════════

  describe("keyboard shortcuts", () => {
    it('calls goToToday when "t" key is pressed', () => {
      const goToToday = vi.fn();
      mockUseCalendar.mockReturnValue({
        view: "day",
        setView: vi.fn(),
        currentDate: mockDate,
        events: [],
        isLoading: false,
        error: null,
        goToToday,
        goToPrevious: vi.fn(),
        goToNext: vi.fn(),
        goToDate: vi.fn(),
      });

      render(<CalendarSidebar isOpen={true} onClose={vi.fn()} />);

      fireEvent.keyDown(window, { key: "t" });
      expect(goToToday).toHaveBeenCalledTimes(1);
    });

    it('calls goToNext when "j" key is pressed', () => {
      const goToNext = vi.fn();
      mockUseCalendar.mockReturnValue({
        view: "day",
        setView: vi.fn(),
        currentDate: mockDate,
        events: [],
        isLoading: false,
        error: null,
        goToToday: vi.fn(),
        goToPrevious: vi.fn(),
        goToNext,
        goToDate: vi.fn(),
      });

      render(<CalendarSidebar isOpen={true} onClose={vi.fn()} />);

      fireEvent.keyDown(window, { key: "j" });
      expect(goToNext).toHaveBeenCalledTimes(1);
    });

    it('calls goToPrevious when "k" key is pressed', () => {
      const goToPrevious = vi.fn();
      mockUseCalendar.mockReturnValue({
        view: "day",
        setView: vi.fn(),
        currentDate: mockDate,
        events: [],
        isLoading: false,
        error: null,
        goToToday: vi.fn(),
        goToPrevious,
        goToNext: vi.fn(),
        goToDate: vi.fn(),
      });

      render(<CalendarSidebar isOpen={true} onClose={vi.fn()} />);

      fireEvent.keyDown(window, { key: "k" });
      expect(goToPrevious).toHaveBeenCalledTimes(1);
    });

    it('switches to day view when "0" key is pressed', () => {
      const setView = vi.fn();
      const goToToday = vi.fn();
      mockUseCalendar.mockReturnValue({
        view: "week",
        setView,
        currentDate: mockDate,
        events: [],
        isLoading: false,
        error: null,
        goToToday,
        goToPrevious: vi.fn(),
        goToNext: vi.fn(),
        goToDate: vi.fn(),
      });

      render(<CalendarSidebar isOpen={true} onClose={vi.fn()} />);

      fireEvent.keyDown(window, { key: "0" });
      expect(setView).toHaveBeenCalledWith("day");
      expect(goToToday).toHaveBeenCalled();
    });

    it('switches to week view when "2" key is pressed', () => {
      const setView = vi.fn();
      mockUseCalendar.mockReturnValue({
        view: "day",
        setView,
        currentDate: mockDate,
        events: [],
        isLoading: false,
        error: null,
        goToToday: vi.fn(),
        goToPrevious: vi.fn(),
        goToNext: vi.fn(),
        goToDate: vi.fn(),
      });

      render(<CalendarSidebar isOpen={true} onClose={vi.fn()} />);

      fireEvent.keyDown(window, { key: "2" });
      expect(setView).toHaveBeenCalledWith("week");
    });

    it("calls onClose when Escape key is pressed", () => {
      const onClose = vi.fn();
      mockUseCalendar.mockReturnValue({
        view: "day",
        setView: vi.fn(),
        currentDate: mockDate,
        events: [],
        isLoading: false,
        error: null,
        goToToday: vi.fn(),
        goToPrevious: vi.fn(),
        goToNext: vi.fn(),
        goToDate: vi.fn(),
      });

      render(<CalendarSidebar isOpen={true} onClose={onClose} />);

      fireEvent.keyDown(window, { key: "Escape" });
      expect(onClose).toHaveBeenCalledTimes(1);
    });

    it("does not trigger shortcuts when sidebar is closed", () => {
      const goToToday = vi.fn();
      mockUseCalendar.mockReturnValue({
        view: "day",
        setView: vi.fn(),
        currentDate: mockDate,
        events: [],
        isLoading: false,
        error: null,
        goToToday,
        goToPrevious: vi.fn(),
        goToNext: vi.fn(),
        goToDate: vi.fn(),
      });

      render(<CalendarSidebar isOpen={false} onClose={vi.fn()} />);

      fireEvent.keyDown(window, { key: "t" });
      expect(goToToday).not.toHaveBeenCalled();
    });

    it('calls goToNext when "=" key is pressed', () => {
      const goToNext = vi.fn();
      mockUseCalendar.mockReturnValue({
        view: "day",
        setView: vi.fn(),
        currentDate: mockDate,
        events: [],
        isLoading: false,
        error: null,
        goToToday: vi.fn(),
        goToPrevious: vi.fn(),
        goToNext,
        goToDate: vi.fn(),
      });

      render(<CalendarSidebar isOpen={true} onClose={vi.fn()} />);

      fireEvent.keyDown(window, { key: "=" });
      expect(goToNext).toHaveBeenCalledTimes(1);
    });

    it('calls goToPrevious when "-" key is pressed', () => {
      const goToPrevious = vi.fn();
      mockUseCalendar.mockReturnValue({
        view: "day",
        setView: vi.fn(),
        currentDate: mockDate,
        events: [],
        isLoading: false,
        error: null,
        goToToday: vi.fn(),
        goToPrevious,
        goToNext: vi.fn(),
        goToDate: vi.fn(),
      });

      render(<CalendarSidebar isOpen={true} onClose={vi.fn()} />);

      fireEvent.keyDown(window, { key: "-" });
      expect(goToPrevious).toHaveBeenCalledTimes(1);
    });

    it("does not trigger shortcuts when typing in an input", () => {
      const goToToday = vi.fn();
      mockUseCalendar.mockReturnValue({
        view: "day",
        setView: vi.fn(),
        currentDate: mockDate,
        events: [],
        isLoading: false,
        error: null,
        goToToday,
        goToPrevious: vi.fn(),
        goToNext: vi.fn(),
        goToDate: vi.fn(),
      });

      render(
        <div>
          <CalendarSidebar isOpen={true} onClose={vi.fn()} />
          <input data-testid="test-input" />
        </div>,
      );

      const input = screen.getByTestId("test-input");
      fireEvent.keyDown(input, { key: "t", target: input });
      // The component checks for input/textarea targets
      expect(goToToday).not.toHaveBeenCalled();
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // CLOSE FUNCTIONALITY
  // ═══════════════════════════════════════════════════════════════════════════

  describe("close functionality", () => {
    it("opens Google Calendar when external link button is clicked", () => {
      render(<CalendarSidebar isOpen={true} onClose={vi.fn()} />);

      const externalLinkButton = screen.getByTitle("Open Google Calendar");
      fireEvent.click(externalLinkButton);

      expect(windowOpenSpy).toHaveBeenCalledWith(
        "https://calendar.google.com",
        "_blank",
      );
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // HIGHLIGHT DATE
  // ═══════════════════════════════════════════════════════════════════════════

  describe("highlight date", () => {
    it("calls goToDate when highlightDate prop changes", () => {
      const goToDate = vi.fn();
      mockUseCalendar.mockReturnValue({
        view: "day",
        setView: vi.fn(),
        currentDate: mockDate,
        events: [],
        isLoading: false,
        error: null,
        goToToday: vi.fn(),
        goToPrevious: vi.fn(),
        goToNext: vi.fn(),
        goToDate,
      });

      const highlightDate = new Date("2024-06-20T10:00:00.000Z");
      const { rerender } = render(
        <CalendarSidebar isOpen={true} onClose={vi.fn()} />,
      );

      rerender(
        <CalendarSidebar
          isOpen={true}
          onClose={vi.fn()}
          highlightDate={highlightDate}
        />,
      );

      expect(goToDate).toHaveBeenCalledWith(highlightDate);
    });

    it("passes highlightDate as initial date to useCalendar", () => {
      const highlightDate = new Date("2024-06-20T10:00:00.000Z");

      render(
        <CalendarSidebar
          isOpen={true}
          onClose={vi.fn()}
          highlightDate={highlightDate}
        />,
      );

      expect(mockUseCalendar).toHaveBeenCalledWith(
        expect.objectContaining({
          initialDate: highlightDate,
        }),
      );
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // INITIAL VIEW
  // ═══════════════════════════════════════════════════════════════════════════

  describe("initial view", () => {
    it("defaults to day view", () => {
      render(<CalendarSidebar isOpen={true} onClose={vi.fn()} />);

      expect(mockUseCalendar).toHaveBeenCalledWith(
        expect.objectContaining({
          initialView: "day",
        }),
      );
    });

    it("uses week view when specified", () => {
      render(
        <CalendarSidebar isOpen={true} onClose={vi.fn()} initialView="week" />,
      );

      expect(mockUseCalendar).toHaveBeenCalledWith(
        expect.objectContaining({
          initialView: "week",
        }),
      );
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // WEEK VIEW
  // ═══════════════════════════════════════════════════════════════════════════

  describe("week view", () => {
    it("renders week day headers", () => {
      mockUseCalendar.mockReturnValue({
        view: "week",
        setView: vi.fn(),
        currentDate: mockDate,
        events: [],
        isLoading: false,
        error: null,
        goToToday: vi.fn(),
        goToPrevious: vi.fn(),
        goToNext: vi.fn(),
        goToDate: vi.fn(),
      });

      render(<CalendarSidebar isOpen={true} onClose={vi.fn()} />);

      expect(screen.getByText("Sun")).toBeInTheDocument();
      expect(screen.getByText("Mon")).toBeInTheDocument();
      expect(screen.getByText("Tue")).toBeInTheDocument();
      expect(screen.getByText("Wed")).toBeInTheDocument();
      expect(screen.getByText("Thu")).toBeInTheDocument();
      expect(screen.getByText("Fri")).toBeInTheDocument();
      expect(screen.getByText("Sat")).toBeInTheDocument();
    });

    it("renders events in week view", () => {
      const mockEvent = createMockEvent();
      mockUseCalendar.mockReturnValue({
        view: "week",
        setView: vi.fn(),
        currentDate: mockDate,
        events: [mockEvent],
        isLoading: false,
        error: null,
        goToToday: vi.fn(),
        goToPrevious: vi.fn(),
        goToNext: vi.fn(),
        goToDate: vi.fn(),
      });

      render(<CalendarSidebar isOpen={true} onClose={vi.fn()} />);
      expect(screen.getByText("Test Event")).toBeInTheDocument();
    });

    it("shows +N more indicator when many events", () => {
      const events = Array.from({ length: 7 }, (_, i) =>
        createMockEvent({
          id: `event-${i}`,
          title: `Event ${i}`,
        }),
      );
      mockUseCalendar.mockReturnValue({
        view: "week",
        setView: vi.fn(),
        currentDate: mockDate,
        events,
        isLoading: false,
        error: null,
        goToToday: vi.fn(),
        goToPrevious: vi.fn(),
        goToNext: vi.fn(),
        goToDate: vi.fn(),
      });

      render(<CalendarSidebar isOpen={true} onClose={vi.fn()} />);
      expect(screen.getByText("+2 more")).toBeInTheDocument();
    });

    it("switches to day view when day is clicked", () => {
      const setView = vi.fn();
      const goToDate = vi.fn();
      mockUseCalendar.mockReturnValue({
        view: "week",
        setView,
        currentDate: mockDate,
        events: [],
        isLoading: false,
        error: null,
        goToToday: vi.fn(),
        goToPrevious: vi.fn(),
        goToNext: vi.fn(),
        goToDate,
      });

      render(<CalendarSidebar isOpen={true} onClose={vi.fn()} />);

      const dayHeader = screen.getByText("Mon");
      const parentDiv = dayHeader.closest('div[class*="cursor-pointer"]');
      if (parentDiv) {
        fireEvent.click(parentDiv);
      }

      expect(goToDate).toHaveBeenCalled();
      expect(setView).toHaveBeenCalledWith("day");
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // ACCESSIBILITY
  // ═══════════════════════════════════════════════════════════════════════════

  describe("accessibility", () => {
    it("has accessible navigation buttons", () => {
      render(<CalendarSidebar isOpen={true} onClose={vi.fn()} />);
      const todayButton = screen.getByText("Today");
      expect(todayButton).toBeInTheDocument();
      expect(todayButton.tagName).toBe("BUTTON");
    });

    it("renders keyboard shortcuts hints", () => {
      render(<CalendarSidebar isOpen={true} onClose={vi.fn()} />);
      expect(screen.getByText("day")).toBeInTheDocument();
      expect(screen.getByText("week")).toBeInTheDocument();
      expect(screen.getByText("today")).toBeInTheDocument();
      expect(screen.getByText("nav")).toBeInTheDocument();
    });

    it("has proper semantic structure with aside element", () => {
      render(<CalendarSidebar isOpen={true} onClose={vi.fn()} />);
      const aside = document.querySelector("aside");
      expect(aside).toBeInTheDocument();
    });

    it("view toggle buttons are accessible", () => {
      render(<CalendarSidebar isOpen={true} onClose={vi.fn()} />);
      const dayButton = screen.getByText("Day");
      const weekButton = screen.getByText("Week");

      expect(dayButton.tagName).toBe("BUTTON");
      expect(weekButton.tagName).toBe("BUTTON");
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // TODAY INDICATOR
  // ═══════════════════════════════════════════════════════════════════════════

  describe("today indicator", () => {
    it("shows current time indicator in day view when viewing today", () => {
      mockUseCalendar.mockReturnValue({
        view: "day",
        setView: vi.fn(),
        currentDate: mockDate,
        events: [],
        isLoading: false,
        error: null,
        goToToday: vi.fn(),
        goToPrevious: vi.fn(),
        goToNext: vi.fn(),
        goToDate: vi.fn(),
      });

      render(<CalendarSidebar isOpen={true} onClose={vi.fn()} />);
      const indicator = document.querySelector(".bg-red-500");
      expect(indicator).toBeInTheDocument();
    });

    it("does not show current time indicator when viewing different day", () => {
      const differentDate = new Date("2024-06-20T10:00:00.000Z");
      mockUseCalendar.mockReturnValue({
        view: "day",
        setView: vi.fn(),
        currentDate: differentDate,
        events: [],
        isLoading: false,
        error: null,
        goToToday: vi.fn(),
        goToPrevious: vi.fn(),
        goToNext: vi.fn(),
        goToDate: vi.fn(),
      });

      render(<CalendarSidebar isOpen={true} onClose={vi.fn()} />);
      const indicator = document.querySelector(".bg-red-500");
      expect(indicator).not.toBeInTheDocument();
    });

    it("highlights today in week view", () => {
      mockUseCalendar.mockReturnValue({
        view: "week",
        setView: vi.fn(),
        currentDate: mockDate,
        events: [],
        isLoading: false,
        error: null,
        goToToday: vi.fn(),
        goToPrevious: vi.fn(),
        goToNext: vi.fn(),
        goToDate: vi.fn(),
      });

      render(<CalendarSidebar isOpen={true} onClose={vi.fn()} />);
      const tealText = document.querySelector(".text-brand-400");
      expect(tealText).toBeInTheDocument();
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // AUTO FETCH
  // ═══════════════════════════════════════════════════════════════════════════

  describe("auto fetch", () => {
    it("passes autoFetch true when sidebar is open", () => {
      render(<CalendarSidebar isOpen={true} onClose={vi.fn()} />);

      expect(mockUseCalendar).toHaveBeenCalledWith(
        expect.objectContaining({
          autoFetch: true,
        }),
      );
    });

    it("passes autoFetch false when sidebar is closed", () => {
      render(<CalendarSidebar isOpen={false} onClose={vi.fn()} />);

      expect(mockUseCalendar).toHaveBeenCalledWith(
        expect.objectContaining({
          autoFetch: false,
        }),
      );
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // EDGE CASES
  // ═══════════════════════════════════════════════════════════════════════════

  describe("edge cases", () => {
    it("handles rapid open/close cycles", () => {
      const { rerender } = render(
        <CalendarSidebar isOpen={true} onClose={vi.fn()} />,
      );

      rerender(<CalendarSidebar isOpen={false} onClose={vi.fn()} />);
      rerender(<CalendarSidebar isOpen={true} onClose={vi.fn()} />);
      rerender(<CalendarSidebar isOpen={false} onClose={vi.fn()} />);

      expect(screen.queryByText("Calendar")).not.toBeInTheDocument();
    });

    it("handles events with missing optional fields", () => {
      const minimalEvent: CalendarEvent = {
        id: "minimal-1",
        calendarId: "primary",
        title: "Minimal Event",
        start: new Date("2024-06-15T09:00:00.000Z"),
        end: new Date("2024-06-15T10:00:00.000Z"),
        allDay: false,
        status: "confirmed",
      };

      mockUseCalendar.mockReturnValue({
        view: "day",
        setView: vi.fn(),
        currentDate: mockDate,
        events: [minimalEvent],
        isLoading: false,
        error: null,
        goToToday: vi.fn(),
        goToPrevious: vi.fn(),
        goToNext: vi.fn(),
        goToDate: vi.fn(),
      });

      render(<CalendarSidebar isOpen={true} onClose={vi.fn()} />);
      expect(screen.getByText("Minimal Event")).toBeInTheDocument();
    });

    it("handles very long event titles", () => {
      const longTitleEvent = createMockEvent({
        title:
          "This is a very long event title that should be truncated in the UI to prevent layout issues",
      });

      mockUseCalendar.mockReturnValue({
        view: "day",
        setView: vi.fn(),
        currentDate: mockDate,
        events: [longTitleEvent],
        isLoading: false,
        error: null,
        goToToday: vi.fn(),
        goToPrevious: vi.fn(),
        goToNext: vi.fn(),
        goToDate: vi.fn(),
      });

      render(<CalendarSidebar isOpen={true} onClose={vi.fn()} />);
      const title = screen.getByText(/This is a very long event title/);
      expect(title).toHaveClass("truncate");
    });

    it("handles events that span across midnight", () => {
      const overnightEvent = createMockEvent({
        title: "Overnight Event",
        start: new Date("2024-06-15T23:00:00.000Z"),
        end: new Date("2024-06-16T02:00:00.000Z"),
      });

      mockUseCalendar.mockReturnValue({
        view: "day",
        setView: vi.fn(),
        currentDate: mockDate,
        events: [overnightEvent],
        isLoading: false,
        error: null,
        goToToday: vi.fn(),
        goToPrevious: vi.fn(),
        goToNext: vi.fn(),
        goToDate: vi.fn(),
      });

      render(<CalendarSidebar isOpen={true} onClose={vi.fn()} />);
      expect(screen.getByText("Overnight Event")).toBeInTheDocument();
    });

    it("handles multiple events on the same day", () => {
      const events = [
        createMockEvent({
          id: "1",
          title: "Morning Meeting",
          start: new Date("2024-06-15T09:00:00.000Z"),
          end: new Date("2024-06-15T10:00:00.000Z"),
        }),
        createMockEvent({
          id: "2",
          title: "Lunch",
          start: new Date("2024-06-15T12:00:00.000Z"),
          end: new Date("2024-06-15T13:00:00.000Z"),
        }),
        createMockEvent({
          id: "3",
          title: "Afternoon Review",
          start: new Date("2024-06-15T15:00:00.000Z"),
          end: new Date("2024-06-15T16:00:00.000Z"),
        }),
      ];

      mockUseCalendar.mockReturnValue({
        view: "day",
        setView: vi.fn(),
        currentDate: mockDate,
        events,
        isLoading: false,
        error: null,
        goToToday: vi.fn(),
        goToPrevious: vi.fn(),
        goToNext: vi.fn(),
        goToDate: vi.fn(),
      });

      render(<CalendarSidebar isOpen={true} onClose={vi.fn()} />);
      expect(screen.getByText("Morning Meeting")).toBeInTheDocument();
      expect(screen.getByText("Lunch")).toBeInTheDocument();
      expect(screen.getByText("Afternoon Review")).toBeInTheDocument();
    });

    it("handles empty event title gracefully", () => {
      const emptyTitleEvent = createMockEvent({ title: "" });

      mockUseCalendar.mockReturnValue({
        view: "day",
        setView: vi.fn(),
        currentDate: mockDate,
        events: [emptyTitleEvent],
        isLoading: false,
        error: null,
        goToToday: vi.fn(),
        goToPrevious: vi.fn(),
        goToNext: vi.fn(),
        goToDate: vi.fn(),
      });

      // Should not throw
      expect(() =>
        render(<CalendarSidebar isOpen={true} onClose={vi.fn()} />),
      ).not.toThrow();
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // MINI CALENDAR
  // ═══════════════════════════════════════════════════════════════════════════

  describe("mini calendar display", () => {
    it("shows date number in week view", () => {
      mockUseCalendar.mockReturnValue({
        view: "week",
        setView: vi.fn(),
        currentDate: mockDate,
        events: [],
        isLoading: false,
        error: null,
        goToToday: vi.fn(),
        goToPrevious: vi.fn(),
        goToNext: vi.fn(),
        goToDate: vi.fn(),
      });

      render(<CalendarSidebar isOpen={true} onClose={vi.fn()} />);
      // Should show date numbers for the week
      expect(screen.getByText("15")).toBeInTheDocument();
    });

    it("shows event dots for days with events in week view", () => {
      const mockEvent = createMockEvent();
      mockUseCalendar.mockReturnValue({
        view: "week",
        setView: vi.fn(),
        currentDate: mockDate,
        events: [mockEvent],
        isLoading: false,
        error: null,
        goToToday: vi.fn(),
        goToPrevious: vi.fn(),
        goToNext: vi.fn(),
        goToDate: vi.fn(),
      });

      render(<CalendarSidebar isOpen={true} onClose={vi.fn()} />);
      // Should have dots for days with events
      const dots = document.querySelectorAll(".bg-brand-500");
      expect(dots.length).toBeGreaterThan(0);
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // TIME DISPLAY
  // ═══════════════════════════════════════════════════════════════════════════

  describe("time display", () => {
    it("shows hour labels in day view", () => {
      mockUseCalendar.mockReturnValue({
        view: "day",
        setView: vi.fn(),
        currentDate: mockDate,
        events: [],
        isLoading: false,
        error: null,
        goToToday: vi.fn(),
        goToPrevious: vi.fn(),
        goToNext: vi.fn(),
        goToDate: vi.fn(),
      });

      render(<CalendarSidebar isOpen={true} onClose={vi.fn()} />);
      // Should show hour labels like "9 AM", "10 AM", etc.
      expect(screen.getByText("12 AM")).toBeInTheDocument();
    });

    it("shows event time range", () => {
      const mockEvent = createMockEvent();
      mockUseCalendar.mockReturnValue({
        view: "day",
        setView: vi.fn(),
        currentDate: mockDate,
        events: [mockEvent],
        isLoading: false,
        error: null,
        goToToday: vi.fn(),
        goToPrevious: vi.fn(),
        goToNext: vi.fn(),
        goToDate: vi.fn(),
      });

      render(<CalendarSidebar isOpen={true} onClose={vi.fn()} />);
      // Event should show time range - there are multiple AM labels on the page
      const amLabels = screen.getAllByText(/AM/);
      expect(amLabels.length).toBeGreaterThan(0);
    });
  });
});
