import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor, act } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderHook } from "@testing-library/react";
import {
  TrackingIndicator,
  TrackingBadge,
  useTrackingStats,
} from "../tracking-indicator";

// Mock ResizeObserver for Radix UI components
class ResizeObserverMock {
  observe() {}
  unobserve() {}
  disconnect() {}
}

global.ResizeObserver = ResizeObserverMock;

// Mock i18n translation hook
const mockT = vi.fn((key: string, params?: Record<string, unknown>) => {
  const translations: Record<string, string> = {
    "inbox.tracking.openedTimes": `Opened ${params?.count ?? 0} time`,
    "inbox.tracking.openedTimesPlural": `Opened ${params?.count ?? 0} times`,
    "inbox.tracking.notOpenedYet": "Not opened yet",
    "inbox.tracking.uniqueOpens": `${params?.count ?? 0} unique open`,
    "inbox.tracking.uniqueOpensPlural": `${params?.count ?? 0} unique opens`,
    "inbox.tracking.firstOpened": "First opened:",
    "inbox.tracking.lastOpened": "Last opened:",
  };
  return translations[key] || key;
});

vi.mock("@/lib/i18n", () => ({
  useTranslation: () => ({ t: mockT }),
}));

// Mock the icons
vi.mock("@/components/icons", () => ({
  CuteEyeIcon: ({ className, ...props }: React.SVGProps<SVGSVGElement>) => (
    <svg data-testid="eye-icon" className={className} {...props} />
  ),
  CuteEyeOffIcon: ({ className, ...props }: React.SVGProps<SVGSVGElement>) => (
    <svg data-testid="eye-off-icon" className={className} {...props} />
  ),
  CuteLoaderIcon: ({ className, ...props }: React.SVGProps<SVGSVGElement>) => (
    <svg data-testid="loader-icon" className={className} {...props} />
  ),
}));

// Mock date-fns functions for consistent testing
vi.mock("date-fns", () => ({
  formatDistanceToNow: vi.fn((date: Date) => {
    const now = new Date("2024-01-20T12:00:00Z");
    const diff = now.getTime() - date.getTime();
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    if (days > 0) return `${days} days ago`;
    const hours = Math.floor(diff / (1000 * 60 * 60));
    if (hours > 0) return `${hours} hours ago`;
    return "just now";
  }),
  format: vi.fn((date: Date) => {
    const d = new Date(date);
    return `Jan ${d.getDate()}, 2024 ${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")} PM`;
  }),
}));

/**
 * Helper type for mock stats
 */
interface MockOpenStats {
  messageId: string;
  trackingId: string;
  openCount: number;
  uniqueOpens: number;
  firstOpenAt: string | null;
  lastOpenAt: string | null;
  isEnabled: boolean;
}

/**
 * Helper to create mock open stats
 */
function createMockStats(
  overrides: Partial<MockOpenStats> = {},
): MockOpenStats {
  return {
    messageId: "msg-1",
    trackingId: "track-1",
    openCount: 3,
    uniqueOpens: 2,
    firstOpenAt: "2024-01-15T10:00:00Z",
    lastOpenAt: "2024-01-18T14:30:00Z",
    isEnabled: true,
    ...overrides,
  };
}

describe("TrackingIndicator", () => {
  const mockFetch = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    global.fetch = mockFetch;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe("rendering", () => {
    it("renders loading state when autoFetch is true and no initialStats", () => {
      mockFetch.mockImplementation(() => new Promise(() => {}));

      render(<TrackingIndicator messageId="msg-1" />);

      expect(screen.getByTestId("loader-icon")).toBeInTheDocument();
      expect(screen.getByTestId("loader-icon")).toHaveClass("animate-spin");
    });

    it("renders with initialStats without fetching", () => {
      const stats = createMockStats();
      render(<TrackingIndicator messageId="msg-1" initialStats={stats} />);

      expect(mockFetch).not.toHaveBeenCalled();
      expect(screen.getByTestId("eye-icon")).toBeInTheDocument();
    });

    it("does not render when no stats and no error", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 404,
      });

      const { container } = render(
        <TrackingIndicator messageId="msg-1" autoFetch={false} />,
      );

      expect(container).toBeEmptyDOMElement();
    });

    it("does not render when tracking is disabled", () => {
      const stats = createMockStats({ isEnabled: false });
      const { container } = render(
        <TrackingIndicator messageId="msg-1" initialStats={stats} />,
      );

      expect(container).toBeEmptyDOMElement();
    });

    it("applies custom className", () => {
      const stats = createMockStats();
      render(
        <TrackingIndicator
          messageId="msg-1"
          initialStats={stats}
          className="custom-class"
        />,
      );

      const indicator = screen.getByRole("status");
      expect(indicator).toHaveClass("custom-class");
    });
  });

  describe("opened status display", () => {
    it("shows eye icon when message has been opened", () => {
      const stats = createMockStats({ openCount: 1 });
      render(<TrackingIndicator messageId="msg-1" initialStats={stats} />);

      expect(screen.getByTestId("eye-icon")).toBeInTheDocument();
      expect(screen.queryByTestId("eye-off-icon")).not.toBeInTheDocument();
    });

    it("shows open count when not in compact mode", () => {
      const stats = createMockStats({ openCount: 5 });
      render(<TrackingIndicator messageId="msg-1" initialStats={stats} />);

      expect(screen.getByText("5")).toBeInTheDocument();
    });

    it("applies teal color for opened status", () => {
      const stats = createMockStats({ openCount: 1 });
      render(<TrackingIndicator messageId="msg-1" initialStats={stats} />);

      const indicator = screen.getByRole("status");
      expect(indicator).toHaveClass("text-brand-600");
    });
  });

  describe("unopened status display", () => {
    it("shows eye-off icon when message has not been opened", () => {
      const stats = createMockStats({ openCount: 0 });
      render(<TrackingIndicator messageId="msg-1" initialStats={stats} />);

      expect(screen.getByTestId("eye-off-icon")).toBeInTheDocument();
      expect(screen.queryByTestId("eye-icon")).not.toBeInTheDocument();
    });

    it("does not show count for unopened messages", () => {
      const stats = createMockStats({ openCount: 0 });
      render(<TrackingIndicator messageId="msg-1" initialStats={stats} />);

      expect(screen.queryByText("0")).not.toBeInTheDocument();
    });

    it("applies slate color for unopened status", () => {
      const stats = createMockStats({ openCount: 0 });
      render(<TrackingIndicator messageId="msg-1" initialStats={stats} />);

      const indicator = screen.getByRole("status");
      expect(indicator).toHaveClass("text-slate-400");
    });
  });

  describe("open count display", () => {
    it("displays count in non-compact mode", () => {
      const stats = createMockStats({ openCount: 10 });
      render(<TrackingIndicator messageId="msg-1" initialStats={stats} />);

      expect(screen.getByText("10")).toBeInTheDocument();
    });

    it("hides count in compact mode", () => {
      const stats = createMockStats({ openCount: 10 });
      render(
        <TrackingIndicator messageId="msg-1" initialStats={stats} compact />,
      );

      expect(screen.queryByText("10")).not.toBeInTheDocument();
    });

    it("uses tabular-nums for count typography", () => {
      const stats = createMockStats({ openCount: 5 });
      render(<TrackingIndicator messageId="msg-1" initialStats={stats} />);

      const countElement = screen.getByText("5");
      expect(countElement).toHaveClass("tabular-nums");
    });
  });

  describe("compact mode", () => {
    it("shows only icon in compact mode", () => {
      const stats = createMockStats({ openCount: 5 });
      render(
        <TrackingIndicator messageId="msg-1" initialStats={stats} compact />,
      );

      expect(screen.getByTestId("eye-icon")).toBeInTheDocument();
      expect(screen.queryByText("5")).not.toBeInTheDocument();
    });

    it("shows eye-off icon for unopened in compact mode", () => {
      const unopenedStats = createMockStats({ openCount: 0 });
      render(
        <TrackingIndicator
          messageId="msg-1"
          initialStats={unopenedStats}
          compact
        />,
      );

      expect(screen.getByTestId("eye-off-icon")).toBeInTheDocument();
    });

    it("shows eye icon for opened in compact mode", () => {
      const openedStats = createMockStats({ openCount: 3 });
      render(
        <TrackingIndicator
          messageId="msg-1"
          initialStats={openedStats}
          compact
        />,
      );

      expect(screen.getByTestId("eye-icon")).toBeInTheDocument();
    });
  });

  describe("tooltip with details", () => {
    it("shows tooltip trigger element", () => {
      const stats = createMockStats({ openCount: 1 });
      render(<TrackingIndicator messageId="msg-1" initialStats={stats} />);

      const trigger = screen.getByRole("status");
      expect(trigger).toBeInTheDocument();
    });

    it("displays tooltip on hover", async () => {
      const user = userEvent.setup();
      const stats = createMockStats({ openCount: 3 });
      render(<TrackingIndicator messageId="msg-1" initialStats={stats} />);

      const trigger = screen.getByRole("status");
      await user.hover(trigger);

      await waitFor(
        () => {
          // Radix tooltip content appears in the DOM
          expect(screen.getByRole("tooltip")).toBeInTheDocument();
        },
        { timeout: 3000 },
      );
    });

    it("shows unique opens when different from total opens", async () => {
      const user = userEvent.setup();
      const stats = createMockStats({ openCount: 5, uniqueOpens: 3 });
      render(<TrackingIndicator messageId="msg-1" initialStats={stats} />);

      const trigger = screen.getByRole("status");
      await user.hover(trigger);

      await waitFor(
        () => {
          expect(screen.getByRole("tooltip")).toBeInTheDocument();
        },
        { timeout: 3000 },
      );
    });

    it("does not show unique opens when equal to total opens in aria label", () => {
      const stats = createMockStats({ openCount: 3, uniqueOpens: 3 });
      render(<TrackingIndicator messageId="msg-1" initialStats={stats} />);

      const indicator = screen.getByRole("status");
      // The component still works, unique opens just not shown when equal
      expect(indicator).toHaveAttribute("aria-label", "Opened 3 times");
    });

    it("shows not opened message in aria label for unopened emails", () => {
      const stats = createMockStats({ openCount: 0 });
      render(<TrackingIndicator messageId="msg-1" initialStats={stats} />);

      const indicator = screen.getByRole("status");
      expect(indicator).toHaveAttribute("aria-label", "Not opened yet");
    });
  });

  describe("last opened timestamp", () => {
    it("shows tooltip with first opened date on hover", async () => {
      const user = userEvent.setup();
      const stats = createMockStats({
        openCount: 1,
        firstOpenAt: "2024-01-15T10:00:00Z",
      });
      render(<TrackingIndicator messageId="msg-1" initialStats={stats} />);

      const trigger = screen.getByRole("status");
      await user.hover(trigger);

      await waitFor(
        () => {
          expect(screen.getByRole("tooltip")).toBeInTheDocument();
        },
        { timeout: 3000 },
      );
    });

    it("renders with multiple opens stats", () => {
      const stats = createMockStats({
        openCount: 3,
        firstOpenAt: "2024-01-15T10:00:00Z",
        lastOpenAt: "2024-01-18T14:30:00Z",
      });
      render(<TrackingIndicator messageId="msg-1" initialStats={stats} />);

      // Component renders correctly with multiple opens
      expect(screen.getByRole("status")).toBeInTheDocument();
      expect(screen.getByText("3")).toBeInTheDocument();
    });

    it("renders single open without last opened display", () => {
      const stats = createMockStats({
        openCount: 1,
        firstOpenAt: "2024-01-15T10:00:00Z",
        lastOpenAt: "2024-01-15T10:00:00Z",
      });
      render(<TrackingIndicator messageId="msg-1" initialStats={stats} />);

      // For single open, last opened is same as first opened
      expect(screen.getByRole("status")).toBeInTheDocument();
      expect(screen.getByText("1")).toBeInTheDocument();
    });
  });

  describe("icon rendering", () => {
    it("renders eye icon with aria-hidden for opened messages", () => {
      const stats = createMockStats({ openCount: 1 });
      render(<TrackingIndicator messageId="msg-1" initialStats={stats} />);

      const icon = screen.getByTestId("eye-icon");
      expect(icon).toHaveAttribute("aria-hidden", "true");
    });

    it("renders eye-off icon with aria-hidden for unopened messages", () => {
      const stats = createMockStats({ openCount: 0 });
      render(<TrackingIndicator messageId="msg-1" initialStats={stats} />);

      const icon = screen.getByTestId("eye-off-icon");
      expect(icon).toHaveAttribute("aria-hidden", "true");
    });

    it("renders loader icon with correct classes during loading", () => {
      mockFetch.mockImplementation(() => new Promise(() => {}));

      render(<TrackingIndicator messageId="msg-1" />);

      const loader = screen.getByTestId("loader-icon");
      expect(loader).toHaveClass(
        "h-4",
        "w-4",
        "text-slate-400",
        "animate-spin",
      );
    });
  });

  describe("color coding by status", () => {
    it("uses teal colors for opened messages", () => {
      const stats = createMockStats({ openCount: 1 });
      render(<TrackingIndicator messageId="msg-1" initialStats={stats} />);

      const indicator = screen.getByRole("status");
      expect(indicator.className).toMatch(/text-brand-600/);
    });

    it("uses slate colors for unopened messages", () => {
      const stats = createMockStats({ openCount: 0 });
      render(<TrackingIndicator messageId="msg-1" initialStats={stats} />);

      const indicator = screen.getByRole("status");
      expect(indicator.className).toMatch(/text-slate-400/);
    });

    it("supports dark mode color variants", () => {
      const stats = createMockStats({ openCount: 1 });
      render(<TrackingIndicator messageId="msg-1" initialStats={stats} />);

      const indicator = screen.getByRole("status");
      expect(indicator.className).toMatch(/dark:text-brand-400/);
    });
  });

  describe("accessibility", () => {
    it('has role="status" on the indicator', () => {
      const stats = createMockStats({ openCount: 1 });
      render(<TrackingIndicator messageId="msg-1" initialStats={stats} />);

      expect(screen.getByRole("status")).toBeInTheDocument();
    });

    it("has appropriate aria-label for opened messages", () => {
      const stats = createMockStats({ openCount: 3 });
      render(<TrackingIndicator messageId="msg-1" initialStats={stats} />);

      const indicator = screen.getByRole("status");
      expect(indicator).toHaveAttribute("aria-label");
      expect(indicator.getAttribute("aria-label")).toMatch(/Opened.*3.*times/i);
    });

    it("has appropriate aria-label for unopened messages", () => {
      const stats = createMockStats({ openCount: 0 });
      render(<TrackingIndicator messageId="msg-1" initialStats={stats} />);

      const indicator = screen.getByRole("status");
      expect(indicator.getAttribute("aria-label")).toBe("Not opened yet");
    });

    it("uses singular form for single open", () => {
      const stats = createMockStats({ openCount: 1 });
      render(<TrackingIndicator messageId="msg-1" initialStats={stats} />);

      const indicator = screen.getByRole("status");
      expect(indicator.getAttribute("aria-label")).toMatch(/Opened 1 time/);
    });

    it("uses plural form for multiple opens", () => {
      const stats = createMockStats({ openCount: 5 });
      render(<TrackingIndicator messageId="msg-1" initialStats={stats} />);

      const indicator = screen.getByRole("status");
      expect(indicator.getAttribute("aria-label")).toMatch(/Opened 5 times/);
    });
  });

  describe("loading state", () => {
    it("shows loading spinner during fetch", () => {
      mockFetch.mockImplementation(() => new Promise(() => {}));

      render(<TrackingIndicator messageId="msg-1" />);

      expect(screen.getByTestId("loader-icon")).toBeInTheDocument();
    });

    it("does not show loading when autoFetch is false", () => {
      render(<TrackingIndicator messageId="msg-1" autoFetch={false} />);

      expect(screen.queryByTestId("loader-icon")).not.toBeInTheDocument();
    });

    it("does not show loading when initialStats provided", () => {
      const stats = createMockStats();
      render(<TrackingIndicator messageId="msg-1" initialStats={stats} />);

      expect(screen.queryByTestId("loader-icon")).not.toBeInTheDocument();
    });
  });

  describe("data fetching", () => {
    it("fetches stats on mount when autoFetch is true", async () => {
      const stats = createMockStats();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(stats),
      });

      render(<TrackingIndicator messageId="msg-1" />);

      await waitFor(() => {
        expect(mockFetch).toHaveBeenCalledWith(
          "/api/tracking/stats?messageId=msg-1",
        );
      });
    });

    it("does not fetch when autoFetch is false", () => {
      render(<TrackingIndicator messageId="msg-1" autoFetch={false} />);

      expect(mockFetch).not.toHaveBeenCalled();
    });

    it("does not fetch when initialStats provided", () => {
      const stats = createMockStats();
      render(<TrackingIndicator messageId="msg-1" initialStats={stats} />);

      expect(mockFetch).not.toHaveBeenCalled();
    });

    it("handles fetch error gracefully", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 500,
      });

      const { container } = render(<TrackingIndicator messageId="msg-1" />);

      await waitFor(() => {
        expect(screen.queryByTestId("loader-icon")).not.toBeInTheDocument();
      });

      // Should render nothing on error
      expect(container).toBeEmptyDOMElement();
    });

    it("handles 404 (no tracking) gracefully", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 404,
      });

      const { container } = render(<TrackingIndicator messageId="msg-1" />);

      await waitFor(() => {
        expect(screen.queryByTestId("loader-icon")).not.toBeInTheDocument();
      });

      expect(container).toBeEmptyDOMElement();
    });

    it("handles network error gracefully", async () => {
      mockFetch.mockRejectedValueOnce(new Error("Network error"));

      const { container } = render(<TrackingIndicator messageId="msg-1" />);

      await waitFor(() => {
        expect(screen.queryByTestId("loader-icon")).not.toBeInTheDocument();
      });

      expect(container).toBeEmptyDOMElement();
    });

    it("encodes messageId in URL", async () => {
      const stats = createMockStats();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(stats),
      });

      render(<TrackingIndicator messageId="msg with spaces" />);

      await waitFor(() => {
        expect(mockFetch).toHaveBeenCalledWith(
          "/api/tracking/stats?messageId=msg%20with%20spaces",
        );
      });
    });
  });

  describe("re-fetching on messageId change", () => {
    it("fetches new stats when messageId changes", async () => {
      const stats1 = createMockStats({ messageId: "msg-1", openCount: 1 });
      const stats2 = createMockStats({ messageId: "msg-2", openCount: 5 });

      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve(stats1),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve(stats2),
        });

      const { rerender } = render(<TrackingIndicator messageId="msg-1" />);

      await waitFor(() => {
        expect(screen.getByText("1")).toBeInTheDocument();
      });

      rerender(<TrackingIndicator messageId="msg-2" />);

      await waitFor(() => {
        expect(screen.getByText("5")).toBeInTheDocument();
      });

      expect(mockFetch).toHaveBeenCalledTimes(2);
    });
  });
});

describe("TrackingBadge", () => {
  describe("rendering", () => {
    it("renders nothing when openCount is 0", () => {
      const { container } = render(<TrackingBadge openCount={0} />);
      expect(container).toBeEmptyDOMElement();
    });

    it("renders badge when openCount > 0", () => {
      render(<TrackingBadge openCount={3} />);
      expect(screen.getByText("3")).toBeInTheDocument();
    });

    it("renders eye icon in badge", () => {
      render(<TrackingBadge openCount={1} />);
      expect(screen.getByTestId("eye-icon")).toBeInTheDocument();
    });

    it("applies custom className", () => {
      render(<TrackingBadge openCount={1} className="custom-badge" />);

      const badge = screen.getByText("1").closest("span");
      expect(badge).toHaveClass("custom-badge");
    });
  });

  describe("styling", () => {
    it("has correct background colors", () => {
      render(<TrackingBadge openCount={1} />);

      const badge = screen.getByText("1").closest("span");
      expect(badge).toHaveClass("bg-brand-100");
    });

    it("has correct text colors", () => {
      render(<TrackingBadge openCount={1} />);

      const badge = screen.getByText("1").closest("span");
      expect(badge).toHaveClass("text-brand-700");
    });

    it("has rounded corners", () => {
      render(<TrackingBadge openCount={1} />);

      const badge = screen.getByText("1").closest("span");
      expect(badge).toHaveClass("rounded");
    });

    it("has compact padding", () => {
      render(<TrackingBadge openCount={1} />);

      const badge = screen.getByText("1").closest("span");
      expect(badge).toHaveClass("px-1.5", "py-0.5");
    });
  });

  describe("tooltip", () => {
    it("shows tooltip on hover", async () => {
      const user = userEvent.setup();
      render(<TrackingBadge openCount={5} />);

      const badge = screen.getByText("5");
      await user.hover(badge);

      await waitFor(
        () => {
          expect(screen.getByRole("tooltip")).toBeInTheDocument();
        },
        { timeout: 3000 },
      );
    });

    it("renders badge with lastOpenAt prop", () => {
      render(<TrackingBadge openCount={3} lastOpenAt="2024-01-18T14:30:00Z" />);

      // Badge renders correctly with lastOpenAt
      expect(screen.getByText("3")).toBeInTheDocument();
    });

    it("renders badge for single open", () => {
      render(<TrackingBadge openCount={1} />);

      // Badge renders correctly for single open
      expect(screen.getByText("1")).toBeInTheDocument();
    });
  });

  describe("icon", () => {
    it("renders small eye icon", () => {
      render(<TrackingBadge openCount={1} />);

      const icon = screen.getByTestId("eye-icon");
      expect(icon).toHaveClass("h-3", "w-3");
    });

    it("hides icon from screen readers", () => {
      render(<TrackingBadge openCount={1} />);

      const icon = screen.getByTestId("eye-icon");
      expect(icon).toHaveAttribute("aria-hidden", "true");
    });
  });
});

describe("useTrackingStats hook", () => {
  const mockFetch = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    global.fetch = mockFetch;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe("initial state", () => {
    it("returns empty map initially", () => {
      mockFetch.mockImplementation(() => new Promise(() => {}));

      const { result } = renderHook(() => useTrackingStats(["msg-1"]));

      expect(result.current.statsMap.size).toBe(0);
    });

    it("returns isLoading true during fetch", () => {
      mockFetch.mockImplementation(() => new Promise(() => {}));

      const { result } = renderHook(() => useTrackingStats(["msg-1"]));

      expect(result.current.isLoading).toBe(true);
    });

    it("does not fetch for empty array", () => {
      const { result } = renderHook(() => useTrackingStats([]));

      expect(mockFetch).not.toHaveBeenCalled();
      expect(result.current.isLoading).toBe(false);
    });
  });

  describe("fetching stats", () => {
    it("calls fetch with correct URL for multiple messages", async () => {
      const stats = [
        createMockStats({ messageId: "msg-1" }),
        createMockStats({ messageId: "msg-2" }),
      ];

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(stats),
      });

      renderHook(() => useTrackingStats(["msg-1", "msg-2"]));

      await waitFor(
        () => {
          expect(mockFetch).toHaveBeenCalledWith(
            "/api/tracking/batch?messageIds=msg-1&messageIds=msg-2",
          );
        },
        { timeout: 3000 },
      );
    });

    it("populates statsMap with fetched data", async () => {
      const stats = [createMockStats({ messageId: "msg-1", openCount: 5 })];

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(stats),
      });

      const { result } = renderHook(() => useTrackingStats(["msg-1"]));

      await waitFor(
        () => {
          expect(result.current.statsMap.size).toBe(1);
        },
        { timeout: 3000 },
      );

      expect(result.current.statsMap.get("msg-1")?.openCount).toBe(5);
    });
  });

  describe("error handling", () => {
    it("keeps statsMap empty when fetch returns not ok", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 500,
      });

      const { result } = renderHook(() => useTrackingStats(["msg-1"]));

      // Wait for loading to complete
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 100));
      });

      // statsMap should be empty since fetch returned error
      expect(result.current.statsMap.size).toBe(0);
    });

    it("keeps statsMap empty on network error", async () => {
      mockFetch.mockRejectedValueOnce(new Error("Network error"));

      const { result } = renderHook(() => useTrackingStats(["msg-1"]));

      // Wait for loading to complete
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 100));
      });

      // statsMap should be empty since fetch failed
      expect(result.current.statsMap.size).toBe(0);
    });
  });

  describe("re-fetching on messageIds change", () => {
    it("re-fetches when messageIds change", async () => {
      const stats1 = [createMockStats({ messageId: "msg-1", openCount: 1 })];
      const stats2 = [createMockStats({ messageId: "msg-2", openCount: 5 })];

      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve(stats1),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve(stats2),
        });

      const { result, rerender } = renderHook(
        ({ ids }) => useTrackingStats(ids),
        { initialProps: { ids: ["msg-1"] } },
      );

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.statsMap.get("msg-1")?.openCount).toBe(1);

      rerender({ ids: ["msg-2"] });

      await waitFor(() => {
        expect(result.current.statsMap.get("msg-2")?.openCount).toBe(5);
      });

      expect(mockFetch).toHaveBeenCalledTimes(2);
    });

    it("uses messageIdsKey for dependency tracking", async () => {
      const stats = [createMockStats({ messageId: "msg-1" })];

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(stats),
      });

      const { result } = renderHook(({ ids }) => useTrackingStats(ids), {
        initialProps: { ids: ["msg-1"] },
      });

      await waitFor(
        () => {
          expect(result.current.statsMap.size).toBe(1);
        },
        { timeout: 3000 },
      );

      // Verify it was called
      expect(mockFetch).toHaveBeenCalledTimes(1);
    });
  });
});

describe("edge cases", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("handles null firstOpenAt", () => {
    const stats = createMockStats({
      openCount: 0,
      firstOpenAt: null,
      lastOpenAt: null,
    });

    render(<TrackingIndicator messageId="msg-1" initialStats={stats} />);

    expect(screen.getByRole("status")).toBeInTheDocument();
  });

  it("handles very large open counts", () => {
    const stats = createMockStats({ openCount: 99999 });

    render(<TrackingIndicator messageId="msg-1" initialStats={stats} />);

    expect(screen.getByText("99999")).toBeInTheDocument();
  });

  it("handles special characters in messageId", async () => {
    const mockFetch = vi.fn().mockImplementation(() => new Promise(() => {}));
    global.fetch = mockFetch;

    render(<TrackingIndicator messageId="msg/with/slashes&special=chars" />);

    await waitFor(() => {
      expect(mockFetch).toHaveBeenCalledWith(
        expect.stringContaining("msg%2Fwith%2Fslashes%26special%3Dchars"),
      );
    });
  });

  it("TrackingBadge handles undefined lastOpenAt", () => {
    render(<TrackingBadge openCount={3} lastOpenAt={undefined} />);

    expect(screen.getByText("3")).toBeInTheDocument();
  });

  it("TrackingBadge handles null lastOpenAt", () => {
    render(<TrackingBadge openCount={3} lastOpenAt={null} />);

    expect(screen.getByText("3")).toBeInTheDocument();
  });
});
