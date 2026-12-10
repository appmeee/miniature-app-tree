import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  render,
  screen,
  waitFor,
  act,
  fireEvent,
} from "@testing-library/react";
import { renderHook } from "@testing-library/react";
import { RecentOpens, useRecentOpens } from "../recent-opens";

// Mock ResizeObserver for Radix UI components
class ResizeObserverMock {
  observe() {}
  unobserve() {}
  disconnect() {}
}

global.ResizeObserver = ResizeObserverMock;

// Mock framer-motion to avoid animation issues in tests
vi.mock("framer-motion", () => ({
  motion: {
    div: ({
      children,
      layout: _layout,
      initial: _initial,
      animate: _animate,
      exit: _exit,
      transition: _transition,
      ...props
    }: React.HTMLAttributes<HTMLDivElement> & {
      initial?: unknown;
      animate?: unknown;
      exit?: unknown;
      layout?: boolean;
      transition?: unknown;
    }) => <div {...props}>{children}</div>,
  },
  AnimatePresence: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
}));

// Mock i18n translation hook
const mockT = vi.fn((key: string) => {
  const translations: Record<string, string> = {
    "inbox.recentOpens.title": "Recent Opens",
    "inbox.recentOpens.emptyTitle": "No opens yet",
    "inbox.recentOpens.emptyDescription":
      "When recipients open your tracked emails, they will appear here.",
    "inbox.recentOpens.refresh": "Refresh",
    "inbox.recentOpens.disableNotifications": "Disable notifications",
    "inbox.recentOpens.enableNotifications": "Enable notifications",
    "inbox.recentOpens.viewConversation": "View conversation",
    "inbox.recentOpens.noSubject": "(No subject)",
    "inbox.recentOpens.never": "Never",
    "inbox.recentOpens.openedTimes": "Opened multiple times",
    "inbox.recentOpens.openedTimesPlural": "Opened multiple times",
  };
  return translations[key] || key;
});

vi.mock("@/lib/i18n", () => ({
  useTranslation: () => ({ t: mockT }),
}));

// Mock lucide-react icons
vi.mock("lucide-react", () => ({
  Eye: ({ className, ...props }: React.SVGProps<SVGSVGElement>) => (
    <svg
      data-testid="eye-icon"
      className={className}
      aria-hidden="true"
      {...props}
    />
  ),
  Monitor: ({ className, ...props }: React.SVGProps<SVGSVGElement>) => (
    <svg
      data-testid="monitor-icon"
      className={className}
      aria-hidden="true"
      {...props}
    />
  ),
  Smartphone: ({ className, ...props }: React.SVGProps<SVGSVGElement>) => (
    <svg
      data-testid="smartphone-icon"
      className={className}
      aria-hidden="true"
      {...props}
    />
  ),
  Tablet: ({ className, ...props }: React.SVGProps<SVGSVGElement>) => (
    <svg
      data-testid="tablet-icon"
      className={className}
      aria-hidden="true"
      {...props}
    />
  ),
  Clock: ({ className, ...props }: React.SVGProps<SVGSVGElement>) => (
    <svg
      data-testid="clock-icon"
      className={className}
      aria-hidden="true"
      {...props}
    />
  ),
  ExternalLink: ({ className, ...props }: React.SVGProps<SVGSVGElement>) => (
    <svg
      data-testid="external-link-icon"
      className={className}
      aria-hidden="true"
      {...props}
    />
  ),
  RefreshCw: ({ className, ...props }: React.SVGProps<SVGSVGElement>) => (
    <svg
      data-testid="refresh-icon"
      className={className}
      aria-hidden="true"
      {...props}
    />
  ),
  Bell: ({ className, ...props }: React.SVGProps<SVGSVGElement>) => (
    <svg
      data-testid="bell-icon"
      className={className}
      aria-hidden="true"
      {...props}
    />
  ),
  BellOff: ({ className, ...props }: React.SVGProps<SVGSVGElement>) => (
    <svg
      data-testid="bell-off-icon"
      className={className}
      aria-hidden="true"
      {...props}
    />
  ),
}));

// Mock date-fns functions for consistent testing
vi.mock("date-fns", () => ({
  formatDistanceToNow: vi.fn(() => "2 days ago"),
}));

/**
 * Interface for mock tracking record
 */
interface MockTrackingRecord {
  id: string;
  messageId: string;
  subject: string;
  preview: string;
  sentAt: string | null;
  openCount: number;
  firstOpenAt: string | null;
  lastOpenAt: string | null;
  conversationId: string | null;
}

/**
 * Interface for mock email open
 */
interface MockEmailOpen {
  id: string;
  trackingId: string;
  openedAt: string;
  device: string | null;
  country?: string | null;
  region?: string | null;
}

/**
 * Helper to create mock tracking record
 */
function createMockTrackingRecord(
  overrides: Partial<MockTrackingRecord> = {},
): MockTrackingRecord {
  return {
    id: "track-1",
    messageId: "msg-1",
    subject: "Test Email Subject",
    preview: "This is a preview of the email content...",
    sentAt: "2024-01-15T10:00:00Z",
    openCount: 3,
    firstOpenAt: "2024-01-16T08:00:00Z",
    lastOpenAt: "2024-01-18T14:30:00Z",
    conversationId: "conv-1",
    ...overrides,
  };
}

/**
 * Helper to create mock email open
 */
function createMockEmailOpen(
  overrides: Partial<MockEmailOpen> = {},
): MockEmailOpen {
  return {
    id: "open-1",
    trackingId: "track-1",
    openedAt: "2024-01-18T14:30:00Z",
    device: "Desktop",
    country: "US",
    region: "California",
    ...overrides,
  };
}

/**
 * Helper to create API response
 */
function createMockApiResponse(
  tracking: MockTrackingRecord[] = [],
  recentOpens: MockEmailOpen[] = [],
) {
  return { tracking, recentOpens };
}

describe("RecentOpens", () => {
  const mockFetch = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    global.fetch = mockFetch;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  // ============================================
  // LOADING STATE TESTS
  // ============================================
  describe("loading state", () => {
    it("shows loading spinner on initial render", () => {
      mockFetch.mockImplementation(() => new Promise(() => {}));
      render(<RecentOpens />);
      const loadingContainer = document.querySelector(".rounded-full");
      expect(loadingContainer).toBeTruthy();
    });

    it("shows header while loading when showHeader is true", () => {
      mockFetch.mockImplementation(() => new Promise(() => {}));
      render(<RecentOpens showHeader={true} />);
      expect(screen.getByText("Recent Opens")).toBeInTheDocument();
    });

    it("hides loading state after data loads", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(createMockApiResponse()),
      });
      render(<RecentOpens />);
      await waitFor(() => {
        expect(screen.getByText("No opens yet")).toBeInTheDocument();
      });
    });

    it("centers loading spinner in container", () => {
      mockFetch.mockImplementation(() => new Promise(() => {}));
      render(<RecentOpens />);
      const loadingContainer = document.querySelector(
        ".flex-1.flex.items-center.justify-center",
      );
      expect(loadingContainer).toBeTruthy();
    });

    it("applies loading spinner border styling", () => {
      mockFetch.mockImplementation(() => new Promise(() => {}));
      render(<RecentOpens />);
      const spinner = document.querySelector(".border-t-brand-500");
      expect(spinner).toBeTruthy();
    });
  });

  // ============================================
  // EMPTY STATE TESTS
  // ============================================
  describe("empty state", () => {
    it("shows empty state when no tracking records exist", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(createMockApiResponse([], [])),
      });
      render(<RecentOpens />);
      await waitFor(() => {
        expect(screen.getByText("No opens yet")).toBeInTheDocument();
      });
    });

    it("shows empty state description", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(createMockApiResponse([], [])),
      });
      render(<RecentOpens />);
      await waitFor(() => {
        expect(
          screen.getByText(
            "When recipients open your tracked emails, they will appear here.",
          ),
        ).toBeInTheDocument();
      });
    });

    it("displays eye icon in empty state", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(createMockApiResponse([], [])),
      });
      render(<RecentOpens />);
      await waitFor(() => {
        const eyeIcons = screen.getAllByTestId("eye-icon");
        expect(eyeIcons.length).toBeGreaterThanOrEqual(1);
      });
    });

    it("applies correct styling to empty state title", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(createMockApiResponse([], [])),
      });
      render(<RecentOpens />);
      await waitFor(() => {
        const emptyTitle = screen.getByText("No opens yet");
        expect(emptyTitle).toHaveClass("text-sm");
        expect(emptyTitle).toHaveClass("font-medium");
      });
    });

    it("centers empty state content", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(createMockApiResponse([], [])),
      });
      render(<RecentOpens />);
      await waitFor(() => {
        const emptyTitle = screen.getByText("No opens yet");
        const container = emptyTitle.closest("div");
        expect(container).toHaveClass("text-center");
      });
    });
  });

  // ============================================
  // HEADER TESTS
  // ============================================
  describe("header", () => {
    it("renders header by default", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(createMockApiResponse([], [])),
      });
      render(<RecentOpens />);
      await waitFor(() => {
        expect(screen.getByText("Recent Opens")).toBeInTheDocument();
      });
    });

    it("hides header when showHeader is false", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(createMockApiResponse([], [])),
      });
      render(<RecentOpens showHeader={false} />);
      await waitFor(() => {
        expect(screen.queryByText("Recent Opens")).not.toBeInTheDocument();
      });
    });

    it("renders refresh button in header", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(createMockApiResponse([], [])),
      });
      render(<RecentOpens showHeader={true} />);
      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: "Refresh" }),
        ).toBeInTheDocument();
      });
    });

    it("renders notification toggle in header", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(createMockApiResponse([], [])),
      });
      render(<RecentOpens showHeader={true} />);
      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: "Disable notifications" }),
        ).toBeInTheDocument();
      });
    });

    it("shows eye icon in header", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(createMockApiResponse([], [])),
      });
      render(<RecentOpens showHeader={true} />);
      await waitFor(() => {
        const eyeIcons = screen.getAllByTestId("eye-icon");
        expect(eyeIcons.length).toBeGreaterThanOrEqual(1);
      });
    });

    it("applies header title styling", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(createMockApiResponse([], [])),
      });
      render(<RecentOpens showHeader={true} />);
      await waitFor(() => {
        const headerTitle = screen.getByText("Recent Opens");
        expect(headerTitle).toHaveClass("text-sm");
        expect(headerTitle).toHaveClass("font-semibold");
      });
    });
  });

  // ============================================
  // REFRESH FUNCTIONALITY TESTS
  // ============================================
  describe("refresh functionality", () => {
    it("calls fetchOpens when refresh button is clicked", async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        json: () => Promise.resolve(createMockApiResponse([], [])),
      });
      render(<RecentOpens showHeader={true} />);
      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: "Refresh" }),
        ).toBeInTheDocument();
      });
      const refreshButton = screen.getByRole("button", { name: "Refresh" });
      fireEvent.click(refreshButton);
      await waitFor(() => {
        expect(mockFetch).toHaveBeenCalledTimes(2);
      });
    });

    it("disables refresh button while refreshing", async () => {
      let resolveSecondFetch: (value: unknown) => void;
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve(createMockApiResponse([], [])),
        })
        .mockImplementationOnce(
          () =>
            new Promise((resolve) => {
              resolveSecondFetch = resolve;
            }),
        );
      render(<RecentOpens showHeader={true} />);
      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: "Refresh" }),
        ).toBeInTheDocument();
      });
      const refreshButton = screen.getByRole("button", { name: "Refresh" });
      fireEvent.click(refreshButton);
      await waitFor(() => {
        expect(refreshButton).toBeDisabled();
      });
      await act(async () => {
        resolveSecondFetch({
          ok: true,
          json: () => Promise.resolve(createMockApiResponse([], [])),
        });
      });
    });

    it("shows spinning animation on refresh icon during refresh", async () => {
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve(createMockApiResponse([], [])),
        })
        .mockImplementationOnce(() => new Promise(() => {}));
      render(<RecentOpens showHeader={true} />);
      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: "Refresh" }),
        ).toBeInTheDocument();
      });
      const refreshButton = screen.getByRole("button", { name: "Refresh" });
      fireEvent.click(refreshButton);
      await waitFor(() => {
        const refreshIcon = screen.getByTestId("refresh-icon");
        expect(refreshIcon).toHaveClass("animate-spin");
      });
    });
  });

  // ============================================
  // NOTIFICATION TOGGLE TESTS
  // ============================================
  describe("notification toggle", () => {
    it("shows bell icon when notifications enabled", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(createMockApiResponse([], [])),
      });
      render(<RecentOpens showHeader={true} />);
      await waitFor(() => {
        expect(screen.getByTestId("bell-icon")).toBeInTheDocument();
      });
    });

    it("toggles to bell-off when clicking notification button", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(createMockApiResponse([], [])),
      });
      render(<RecentOpens showHeader={true} />);
      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: "Disable notifications" }),
        ).toBeInTheDocument();
      });
      const notifyButton = screen.getByRole("button", {
        name: "Disable notifications",
      });
      fireEvent.click(notifyButton);
      await waitFor(() => {
        expect(screen.getByTestId("bell-off-icon")).toBeInTheDocument();
      });
    });

    it("updates aria-label when toggling notifications", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(createMockApiResponse([], [])),
      });
      render(<RecentOpens showHeader={true} />);
      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: "Disable notifications" }),
        ).toBeInTheDocument();
      });
      const notifyButton = screen.getByRole("button", {
        name: "Disable notifications",
      });
      fireEvent.click(notifyButton);
      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: "Enable notifications" }),
        ).toBeInTheDocument();
      });
    });
  });

  // ============================================
  // RECENT ITEMS LIST TESTS
  // ============================================
  describe("recent items list", () => {
    it("renders tracking records", async () => {
      const record = createMockTrackingRecord({ subject: "Important Update" });
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(createMockApiResponse([record], [])),
      });
      render(<RecentOpens />);
      await waitFor(() => {
        expect(screen.getByText("Important Update")).toBeInTheDocument();
      });
    });

    it("renders multiple tracking records", async () => {
      const records = [
        createMockTrackingRecord({ id: "track-1", subject: "Email One" }),
        createMockTrackingRecord({ id: "track-2", subject: "Email Two" }),
        createMockTrackingRecord({ id: "track-3", subject: "Email Three" }),
      ];
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(createMockApiResponse(records, [])),
      });
      render(<RecentOpens />);
      await waitFor(() => {
        expect(screen.getByText("Email One")).toBeInTheDocument();
        expect(screen.getByText("Email Two")).toBeInTheDocument();
        expect(screen.getByText("Email Three")).toBeInTheDocument();
      });
    });

    it("displays preview text for records", async () => {
      const record = createMockTrackingRecord({
        preview: "This is a preview snippet",
      });
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(createMockApiResponse([record], [])),
      });
      render(<RecentOpens />);
      await waitFor(() => {
        expect(
          screen.getByText("This is a preview snippet"),
        ).toBeInTheDocument();
      });
    });

    it("displays open count badge", async () => {
      const record = createMockTrackingRecord({ openCount: 5 });
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(createMockApiResponse([record], [])),
      });
      render(<RecentOpens />);
      await waitFor(() => {
        expect(screen.getByText("5")).toBeInTheDocument();
      });
    });

    it("displays single open count", async () => {
      const record = createMockTrackingRecord({ openCount: 1 });
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(createMockApiResponse([record], [])),
      });
      render(<RecentOpens />);
      await waitFor(() => {
        expect(screen.getByText("1")).toBeInTheDocument();
      });
    });

    it("displays zero open count", async () => {
      const record = createMockTrackingRecord({ openCount: 0 });
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(createMockApiResponse([record], [])),
      });
      render(<RecentOpens />);
      await waitFor(() => {
        expect(screen.getByText("0")).toBeInTheDocument();
      });
    });

    it("respects maxItems prop", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(createMockApiResponse([], [])),
      });
      render(<RecentOpens maxItems={5} />);
      await waitFor(() => {
        expect(mockFetch).toHaveBeenCalledWith("/api/tracking?limit=5");
      });
    });

    it("uses default maxItems of 10", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(createMockApiResponse([], [])),
      });
      render(<RecentOpens />);
      await waitFor(() => {
        expect(mockFetch).toHaveBeenCalledWith("/api/tracking?limit=10");
      });
    });
  });

  // ============================================
  // TIME FORMATTING TESTS
  // ============================================
  describe("theme colours", () => {
    it("uses theme colours for the empty panel and its header", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(createMockApiResponse([], [])),
      });
      const { container } = render(<RecentOpens showHeader={true} />);
      await waitFor(() => {
        expect(screen.getByText("No opens yet")).toHaveClass("text-foreground");
      });
      expect(screen.getByText("Recent Opens")).toHaveClass("text-foreground");
      expect(container.innerHTML).not.toMatch(/zinc-/);
    });

    it("uses theme colours for the list of opens", async () => {
      const record = createMockTrackingRecord({ subject: "Important Update" });
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(createMockApiResponse([record], [])),
      });
      const { container } = render(<RecentOpens showHeader={true} />);
      await waitFor(() => {
        expect(screen.getByText("Important Update")).toHaveClass("text-foreground");
      });
      expect(container.innerHTML).not.toMatch(/zinc-/);
    });
  });

  describe("time formatting", () => {
    it("formats timestamps using formatDistanceToNow", async () => {
      const record = createMockTrackingRecord({
        lastOpenAt: "2024-01-20T11:00:00Z",
      });
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(createMockApiResponse([record], [])),
      });
      render(<RecentOpens />);
      await waitFor(() => {
        expect(screen.getByText("2 days ago")).toBeInTheDocument();
      });
    });

    it('shows "Never" when lastOpenAt is null', async () => {
      const record = createMockTrackingRecord({ lastOpenAt: null });
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(createMockApiResponse([record], [])),
      });
      render(<RecentOpens />);
      await waitFor(() => {
        expect(screen.getByText("Never")).toBeInTheDocument();
      });
    });

    it("displays clock icon with timestamp", async () => {
      const record = createMockTrackingRecord();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(createMockApiResponse([record], [])),
      });
      render(<RecentOpens />);
      await waitFor(() => {
        expect(screen.getByTestId("clock-icon")).toBeInTheDocument();
      });
    });
  });

  // ============================================
  // CLICK NAVIGATION TESTS
  // ============================================
  describe("click navigation", () => {
    it("calls onViewConversation when item is clicked", async () => {
      const onViewConversation = vi.fn();
      const record = createMockTrackingRecord({ conversationId: "conv-123" });
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(createMockApiResponse([record], [])),
      });
      render(<RecentOpens onViewConversation={onViewConversation} />);
      await waitFor(() => {
        expect(screen.getByText("Test Email Subject")).toBeInTheDocument();
      });
      const item = screen
        .getByText("Test Email Subject")
        .closest('div[class*="cursor-pointer"]');
      if (item) {
        fireEvent.click(item);
      }
      expect(onViewConversation).toHaveBeenCalledWith("conv-123");
    });

    it("does not call onViewConversation when conversationId is null", async () => {
      const onViewConversation = vi.fn();
      const record = createMockTrackingRecord({ conversationId: null });
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(createMockApiResponse([record], [])),
      });
      render(<RecentOpens onViewConversation={onViewConversation} />);
      await waitFor(() => {
        expect(screen.getByText("Test Email Subject")).toBeInTheDocument();
      });
      const item = screen
        .getByText("Test Email Subject")
        .closest('div[class*="cursor-pointer"]');
      if (item) {
        fireEvent.click(item);
      }
      expect(onViewConversation).not.toHaveBeenCalled();
    });

    it("shows view button when conversationId exists", async () => {
      const record = createMockTrackingRecord({ conversationId: "conv-123" });
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(createMockApiResponse([record], [])),
      });
      render(<RecentOpens />);
      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: "View conversation" }),
        ).toBeInTheDocument();
      });
    });

    it("hides view button when conversationId is null", async () => {
      const record = createMockTrackingRecord({ conversationId: null });
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(createMockApiResponse([record], [])),
      });
      render(<RecentOpens />);
      await waitFor(() => {
        expect(screen.getByText("Test Email Subject")).toBeInTheDocument();
      });
      expect(
        screen.queryByRole("button", { name: "View conversation" }),
      ).not.toBeInTheDocument();
    });

    it("displays external link icon in view button", async () => {
      const record = createMockTrackingRecord({ conversationId: "conv-123" });
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(createMockApiResponse([record], [])),
      });
      render(<RecentOpens />);
      await waitFor(() => {
        expect(screen.getByTestId("external-link-icon")).toBeInTheDocument();
      });
    });
  });

  // ============================================
  // AUTO-REFRESH TESTS (simplified - no fake timers)
  // ============================================
  describe("auto-refresh", () => {
    it("accepts autoRefresh prop", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(createMockApiResponse([], [])),
      });
      render(<RecentOpens autoRefresh={true} refreshInterval={30000} />);
      await waitFor(() => {
        expect(screen.getByText("No opens yet")).toBeInTheDocument();
      });
    });

    it("accepts autoRefresh=false prop", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(createMockApiResponse([], [])),
      });
      render(<RecentOpens autoRefresh={false} />);
      await waitFor(() => {
        expect(screen.getByText("No opens yet")).toBeInTheDocument();
      });
    });

    it("accepts custom refreshInterval prop", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(createMockApiResponse([], [])),
      });
      render(<RecentOpens autoRefresh={true} refreshInterval={5000} />);
      await waitFor(() => {
        expect(screen.getByText("No opens yet")).toBeInTheDocument();
      });
    });
  });

  // ============================================
  // SUBJECT DISPLAY TESTS
  // ============================================
  describe("subject display", () => {
    it('displays "(No subject)" when subject is empty', async () => {
      const record = createMockTrackingRecord({ subject: "" });
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(createMockApiResponse([record], [])),
      });
      render(<RecentOpens />);
      await waitFor(() => {
        expect(screen.getByText("(No subject)")).toBeInTheDocument();
      });
    });

    it("truncates long subject lines", async () => {
      const record = createMockTrackingRecord({
        subject: "This is a very long email subject that should be truncated",
      });
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(createMockApiResponse([record], [])),
      });
      render(<RecentOpens />);
      await waitFor(() => {
        const subjectElement = screen.getByText(
          "This is a very long email subject that should be truncated",
        );
        expect(subjectElement).toHaveClass("truncate");
      });
    });
  });

  // ============================================
  // CUSTOM CLASS NAME TESTS
  // ============================================
  describe("custom className", () => {
    it("applies custom className to container", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(createMockApiResponse([], [])),
      });
      render(<RecentOpens className="custom-test-class" />);
      await waitFor(() => {
        const container = document.querySelector(".custom-test-class");
        expect(container).toBeTruthy();
      });
    });

    it("merges custom className with default classes", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(createMockApiResponse([], [])),
      });
      render(<RecentOpens className="my-custom-class" />);
      await waitFor(() => {
        const container = document.querySelector(
          ".my-custom-class.flex.flex-col",
        );
        expect(container).toBeTruthy();
      });
    });
  });

  // ============================================
  // DATA FETCHING TESTS
  // ============================================
  describe("data fetching", () => {
    it("fetches data on mount", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(createMockApiResponse([], [])),
      });
      render(<RecentOpens />);
      await waitFor(() => {
        expect(mockFetch).toHaveBeenCalledWith("/api/tracking?limit=10");
      });
    });

    it("handles fetch error gracefully", async () => {
      const consoleError = vi
        .spyOn(console, "error")
        .mockImplementation(() => {});
      mockFetch.mockRejectedValueOnce(new Error("Network error"));
      render(<RecentOpens />);
      await waitFor(() => {
        expect(consoleError).toHaveBeenCalled();
      });
      consoleError.mockRestore();
    });

    it("handles non-ok response", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 500,
      });
      render(<RecentOpens />);
      await waitFor(() => {
        expect(mockFetch).toHaveBeenCalled();
      });
    });

    it("handles empty response gracefully", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({}),
      });
      render(<RecentOpens />);
      await waitFor(() => {
        expect(screen.getByText("No opens yet")).toBeInTheDocument();
      });
    });
  });

  // ============================================
  // NEW ITEM ANIMATION TESTS
  // ============================================
  describe("new item animation", () => {
    it("tracks new open IDs for animation", async () => {
      const record = createMockTrackingRecord({ id: "new-record" });
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(createMockApiResponse([record], [])),
      });
      render(<RecentOpens />);
      await waitFor(() => {
        expect(screen.getByText("Test Email Subject")).toBeInTheDocument();
      });
    });
  });

  // ============================================
  // ACCESSIBILITY TESTS
  // ============================================
  describe("accessibility", () => {
    it("has aria-hidden on decorative icons", async () => {
      const record = createMockTrackingRecord();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(createMockApiResponse([record], [])),
      });
      render(<RecentOpens showHeader={true} />);
      await waitFor(() => {
        const eyeIcons = screen.getAllByTestId("eye-icon");
        eyeIcons.forEach((icon) => {
          expect(icon).toHaveAttribute("aria-hidden", "true");
        });
      });
    });

    it("has accessible labels for action buttons", async () => {
      const record = createMockTrackingRecord({ conversationId: "conv-1" });
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(createMockApiResponse([record], [])),
      });
      render(<RecentOpens showHeader={true} />);
      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: "Refresh" }),
        ).toBeInTheDocument();
        expect(
          screen.getByRole("button", { name: "Disable notifications" }),
        ).toBeInTheDocument();
        expect(
          screen.getByRole("button", { name: "View conversation" }),
        ).toBeInTheDocument();
      });
    });

    it("clock icon has aria-hidden attribute", async () => {
      const record = createMockTrackingRecord();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(createMockApiResponse([record], [])),
      });
      render(<RecentOpens />);
      await waitFor(() => {
        const clockIcon = screen.getByTestId("clock-icon");
        expect(clockIcon).toHaveAttribute("aria-hidden", "true");
      });
    });

    it("external link icon has aria-hidden attribute", async () => {
      const record = createMockTrackingRecord({ conversationId: "conv-1" });
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(createMockApiResponse([record], [])),
      });
      render(<RecentOpens />);
      await waitFor(() => {
        const extLinkIcon = screen.getByTestId("external-link-icon");
        expect(extLinkIcon).toHaveAttribute("aria-hidden", "true");
      });
    });

    it("device icon has aria-hidden attribute", async () => {
      const record = createMockTrackingRecord();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(createMockApiResponse([record], [])),
      });
      render(<RecentOpens />);
      await waitFor(() => {
        const monitorIcon = screen.getByTestId("monitor-icon");
        expect(monitorIcon).toHaveAttribute("aria-hidden", "true");
      });
    });

    it("refresh icon has aria-hidden attribute", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(createMockApiResponse([], [])),
      });
      render(<RecentOpens showHeader={true} />);
      await waitFor(() => {
        const refreshIcon = screen.getByTestId("refresh-icon");
        expect(refreshIcon).toHaveAttribute("aria-hidden", "true");
      });
    });
  });

  // ============================================
  // TOOLTIP TESTS
  // ============================================
  describe("tooltips", () => {
    it("wraps component with TooltipProvider", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(createMockApiResponse([], [])),
      });
      render(<RecentOpens />);
      await waitFor(() => {
        expect(screen.getByText("No opens yet")).toBeInTheDocument();
      });
    });
  });

  // ============================================
  // EDGE CASES
  // ============================================
  describe("edge cases", () => {
    it("handles very large open counts", async () => {
      const record = createMockTrackingRecord({ openCount: 999999 });
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(createMockApiResponse([record], [])),
      });
      render(<RecentOpens />);
      await waitFor(() => {
        expect(screen.getByText("999999")).toBeInTheDocument();
      });
    });

    it("handles special characters in subject", async () => {
      const record = createMockTrackingRecord({
        subject: 'Test <script>alert("xss")</script>',
      });
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(createMockApiResponse([record], [])),
      });
      render(<RecentOpens />);
      await waitFor(() => {
        expect(
          screen.getByText('Test <script>alert("xss")</script>'),
        ).toBeInTheDocument();
      });
    });

    it("handles unicode in subject", async () => {
      const record = createMockTrackingRecord({ subject: "Hello World!" });
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(createMockApiResponse([record], [])),
      });
      render(<RecentOpens />);
      await waitFor(() => {
        expect(screen.getByText("Hello World!")).toBeInTheDocument();
      });
    });

    it("handles empty preview text", async () => {
      const record = createMockTrackingRecord({ preview: "" });
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(createMockApiResponse([record], [])),
      });
      render(<RecentOpens />);
      await waitFor(() => {
        expect(screen.getByText("Test Email Subject")).toBeInTheDocument();
      });
    });
  });
});

// ============================================
// useRecentOpens HOOK TESTS
// ============================================
describe("useRecentOpens", () => {
  const mockFetch = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    global.fetch = mockFetch;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe("initial state", () => {
    it("returns empty arrays initially", () => {
      mockFetch.mockImplementation(() => new Promise(() => {}));
      const { result } = renderHook(() => useRecentOpens());
      expect(result.current.latestOpens).toEqual([]);
      expect(result.current.tracking).toEqual([]);
    });

    it("provides refresh function", () => {
      mockFetch.mockImplementation(() => new Promise(() => {}));
      const { result } = renderHook(() => useRecentOpens());
      expect(typeof result.current.refresh).toBe("function");
    });
  });

  describe("data fetching", () => {
    it("fetches data on mount", async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        json: () => Promise.resolve(createMockApiResponse([], [])),
      });
      renderHook(() => useRecentOpens());
      await waitFor(() => {
        expect(mockFetch).toHaveBeenCalledWith("/api/tracking?limit=10");
      });
    });

    it("populates tracking data after fetch", async () => {
      const record = createMockTrackingRecord();
      mockFetch.mockResolvedValue({
        ok: true,
        json: () => Promise.resolve(createMockApiResponse([record], [])),
      });
      const { result } = renderHook(() => useRecentOpens());
      await waitFor(() => {
        expect(result.current.tracking.length).toBe(1);
      });
      expect(result.current.tracking[0].subject).toBe("Test Email Subject");
    });

    it("populates latestOpens data after fetch", async () => {
      const open = createMockEmailOpen();
      mockFetch.mockResolvedValue({
        ok: true,
        json: () => Promise.resolve(createMockApiResponse([], [open])),
      });
      const { result } = renderHook(() => useRecentOpens());
      await waitFor(() => {
        expect(result.current.latestOpens.length).toBe(1);
      });
    });
  });

  describe("onNewOpen callback", () => {
    it("accepts onNewOpen option", async () => {
      const onNewOpen = vi.fn();
      mockFetch.mockResolvedValue({
        ok: true,
        json: () => Promise.resolve(createMockApiResponse([], [])),
      });
      renderHook(() => useRecentOpens({ onNewOpen }));
      await waitFor(() => {
        expect(mockFetch).toHaveBeenCalled();
      });
    });
  });

  describe("polling", () => {
    it("accepts custom poll interval", async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        json: () => Promise.resolve(createMockApiResponse([], [])),
      });
      renderHook(() => useRecentOpens({ pollInterval: 5000 }));
      await waitFor(() => {
        expect(mockFetch).toHaveBeenCalled();
      });
    });
  });

  describe("refresh function", () => {
    it("refresh function is callable", async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        json: () => Promise.resolve(createMockApiResponse([], [])),
      });
      const { result } = renderHook(() => useRecentOpens());
      expect(typeof result.current.refresh).toBe("function");
    });

    it("refresh returns a promise", async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        json: () => Promise.resolve(createMockApiResponse([], [])),
      });
      const { result } = renderHook(() => useRecentOpens());
      const refreshResult = result.current.refresh();
      expect(refreshResult).toBeInstanceOf(Promise);
    });
  });

  describe("error handling", () => {
    it("handles fetch errors gracefully", async () => {
      const consoleError = vi
        .spyOn(console, "error")
        .mockImplementation(() => {});
      mockFetch.mockRejectedValue(new Error("Network error"));
      const { result } = renderHook(() => useRecentOpens());
      await waitFor(() => {
        expect(mockFetch).toHaveBeenCalled();
      });
      expect(result.current.latestOpens).toEqual([]);
      expect(result.current.tracking).toEqual([]);
      consoleError.mockRestore();
    });

    it("handles non-ok response", async () => {
      mockFetch.mockResolvedValue({
        ok: false,
        status: 500,
      });
      const { result } = renderHook(() => useRecentOpens());
      await waitFor(() => {
        expect(mockFetch).toHaveBeenCalled();
      });
      expect(result.current.latestOpens).toEqual([]);
      expect(result.current.tracking).toEqual([]);
    });
  });
});
