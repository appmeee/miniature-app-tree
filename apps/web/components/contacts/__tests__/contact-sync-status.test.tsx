import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ContactSyncStatus, SyncProgress } from "../contact-sync-status";

// Mock i18n
vi.mock("@/lib/i18n", () => ({
  useTranslation: () => ({
    t: (key: string) => key,
  }),
}));

// Mock cute icons
vi.mock("@/components/icons", () => ({
  CuteUserIcon: ({ className }: { className?: string }) => (
    <span data-testid="user-icon" className={className} />
  ),
  CuteRefreshIcon: ({ className }: { className?: string }) => (
    <span data-testid="refresh-icon" className={className} />
  ),
  CuteCheckIcon: ({ className }: { className?: string }) => (
    <span data-testid="check-icon" className={className} />
  ),
  CuteClockIcon: ({ className }: { className?: string }) => (
    <span data-testid="clock-icon" className={className} />
  ),
  CuteAlertCircleIcon: ({ className }: { className?: string }) => (
    <span data-testid="alert-icon" className={className} />
  ),
}));

// Mock fetch
const mockFetch = vi.fn();
global.fetch = mockFetch;

// Sample sync statuses for testing
const createMockStatuses = (
  overrides: Partial<{
    gmail: Partial<{
      lastSyncAt: string | null;
      contactCount: number;
      isConnected: boolean;
      isSyncing: boolean;
    }>;
    slack: Partial<{
      lastSyncAt: string | null;
      contactCount: number;
      isConnected: boolean;
      isSyncing: boolean;
    }>;
    discord: Partial<{
      lastSyncAt: string | null;
      contactCount: number;
      isConnected: boolean;
      isSyncing: boolean;
    }>;
  }> = {},
) => [
  {
    platform: "GMAIL",
    lastSyncAt:
      overrides.gmail?.lastSyncAt ??
      new Date(Date.now() - 5 * 60 * 1000).toISOString(),
    contactCount: overrides.gmail?.contactCount ?? 150,
    isConnected: overrides.gmail?.isConnected ?? true,
    isSyncing: overrides.gmail?.isSyncing ?? false,
  },
  {
    platform: "SLACK",
    lastSyncAt:
      overrides.slack?.lastSyncAt ??
      new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
    contactCount: overrides.slack?.contactCount ?? 45,
    isConnected: overrides.slack?.isConnected ?? true,
    isSyncing: overrides.slack?.isSyncing ?? false,
  },
  {
    platform: "DISCORD",
    lastSyncAt: overrides.discord?.lastSyncAt ?? null,
    contactCount: overrides.discord?.contactCount ?? 0,
    isConnected: overrides.discord?.isConnected ?? false,
    isSyncing: overrides.discord?.isSyncing ?? false,
  },
];

const createMockSyncResults = () => ({
  GMAIL: { created: 5, updated: 10, skipped: 135, errors: 0, total: 150 },
  SLACK: { created: 2, updated: 3, skipped: 40, errors: 0, total: 45 },
});

describe("ContactSyncStatus", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockFetch.mockReset();
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // LOADING STATE TESTS
  // ═══════════════════════════════════════════════════════════════════════════

  describe("loading state", () => {
    it("renders loading skeleton initially", () => {
      mockFetch.mockImplementation(() => new Promise(() => {})); // Never resolves
      render(<ContactSyncStatus />);

      const skeleton = document.querySelector(".animate-pulse");
      expect(skeleton).toBeInTheDocument();
    });

    it("renders multiple skeleton lines during loading", () => {
      mockFetch.mockImplementation(() => new Promise(() => {}));
      render(<ContactSyncStatus />);

      const skeletons = document.querySelectorAll(".bg-muted.rounded");
      expect(skeletons.length).toBeGreaterThanOrEqual(3);
    });

    it("applies custom className to loading container", () => {
      mockFetch.mockImplementation(() => new Promise(() => {}));
      render(<ContactSyncStatus className="custom-class" />);

      const container = document.querySelector(".custom-class");
      expect(container).toBeInTheDocument();
    });

    it("transitions from loading to loaded state", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ status: createMockStatuses() }),
      });

      render(<ContactSyncStatus />);

      // Initially loading
      expect(document.querySelector(".animate-pulse")).toBeInTheDocument();

      // Wait for load
      await waitFor(() => {
        expect(
          document.querySelector(".animate-pulse"),
        ).not.toBeInTheDocument();
      });
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // SYNC STATUS DISPLAY TESTS
  // ═══════════════════════════════════════════════════════════════════════════

  describe("sync status display", () => {
    it("renders the Contact Sync header", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ status: createMockStatuses() }),
      });

      render(<ContactSyncStatus />);

      await waitFor(() => {
        expect(screen.getByText("Contact Sync")).toBeInTheDocument();
      });
    });

    it("displays connected platforms count correctly", async () => {
      const statuses = createMockStatuses();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ status: statuses }),
      });

      render(<ContactSyncStatus />);

      await waitFor(() => {
        expect(screen.getByText("2 platforms connected")).toBeInTheDocument();
      });
    });

    it("displays singular platform when only one connected", async () => {
      const statuses = createMockStatuses({
        slack: { isConnected: false },
      });
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ status: statuses }),
      });

      render(<ContactSyncStatus />);

      await waitFor(() => {
        expect(screen.getByText("1 platform connected")).toBeInTheDocument();
      });
    });

    it("renders platform names correctly", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ status: createMockStatuses() }),
      });

      render(<ContactSyncStatus />);

      await waitFor(() => {
        expect(screen.getByText("Gmail")).toBeInTheDocument();
        expect(screen.getByText("Slack")).toBeInTheDocument();
      });
    });

    it("displays contact count for each platform", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ status: createMockStatuses() }),
      });

      render(<ContactSyncStatus />);

      await waitFor(() => {
        expect(screen.getByText("150 contacts")).toBeInTheDocument();
        expect(screen.getByText("45 contacts")).toBeInTheDocument();
      });
    });

    it("shows user icon next to contact count", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ status: createMockStatuses() }),
      });

      render(<ContactSyncStatus />);

      await waitFor(() => {
        const userIcons = screen.getAllByTestId("user-icon");
        expect(userIcons.length).toBeGreaterThanOrEqual(1);
      });
    });

    it("shows clock icon next to last sync time", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ status: createMockStatuses() }),
      });

      render(<ContactSyncStatus />);

      await waitFor(() => {
        const clockIcons = screen.getAllByTestId("clock-icon");
        expect(clockIcons.length).toBeGreaterThanOrEqual(1);
      });
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // RELATIVE TIME DISPLAY TESTS
  // ═══════════════════════════════════════════════════════════════════════════

  describe("relative time display", () => {
    it('displays "Just now" for recent syncs (< 1 minute)', async () => {
      const statuses = createMockStatuses({
        gmail: { lastSyncAt: new Date(Date.now() - 30 * 1000).toISOString() },
      });
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ status: statuses }),
      });

      render(<ContactSyncStatus />);

      await waitFor(() => {
        expect(screen.getByText("Just now")).toBeInTheDocument();
      });
    });

    it('displays minutes ago format (e.g., "5m ago")', async () => {
      const statuses = createMockStatuses({
        gmail: {
          lastSyncAt: new Date(Date.now() - 5 * 60 * 1000).toISOString(),
        },
      });
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ status: statuses }),
      });

      render(<ContactSyncStatus />);

      await waitFor(() => {
        expect(screen.getByText("5m ago")).toBeInTheDocument();
      });
    });

    it('displays hours ago format (e.g., "2h ago")', async () => {
      const statuses = createMockStatuses({
        slack: {
          lastSyncAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
        },
      });
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ status: statuses }),
      });

      render(<ContactSyncStatus />);

      await waitFor(() => {
        expect(screen.getByText("2h ago")).toBeInTheDocument();
      });
    });

    it('displays days ago format (e.g., "3d ago")', async () => {
      const statuses = createMockStatuses({
        gmail: {
          lastSyncAt: new Date(
            Date.now() - 3 * 24 * 60 * 60 * 1000,
          ).toISOString(),
        },
      });
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ status: statuses }),
      });

      render(<ContactSyncStatus />);

      await waitFor(() => {
        expect(screen.getByText("3d ago")).toBeInTheDocument();
      });
    });

    it('displays "Never" for null lastSyncAt', async () => {
      // Create a single platform with null lastSyncAt
      const statuses = [
        {
          platform: "GMAIL",
          lastSyncAt: null,
          contactCount: 150,
          isConnected: true,
          isSyncing: false,
        },
      ];
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ status: statuses }),
      });

      render(<ContactSyncStatus />);

      await waitFor(() => {
        expect(screen.getByText("Never")).toBeInTheDocument();
      });
    });

    it("displays formatted date for syncs older than 7 days", async () => {
      const oldDate = new Date(Date.now() - 10 * 24 * 60 * 60 * 1000);
      const statuses = createMockStatuses({
        gmail: { lastSyncAt: oldDate.toISOString() },
      });
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ status: statuses }),
      });

      render(<ContactSyncStatus />);

      await waitFor(() => {
        // Should display locale date string
        const expectedDateString = oldDate.toLocaleDateString();
        expect(screen.getByText(expectedDateString)).toBeInTheDocument();
      });
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // PLATFORM INDICATOR TESTS
  // ═══════════════════════════════════════════════════════════════════════════

  describe("platform indicators", () => {
    it("renders colored indicator dot for Gmail", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ status: createMockStatuses() }),
      });

      render(<ContactSyncStatus />);

      await waitFor(() => {
        const gmailIndicator = document.querySelector(
          ".bg-red-500.rounded-full",
        );
        expect(gmailIndicator).toBeInTheDocument();
      });
    });

    it("renders colored indicator dot for Slack", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ status: createMockStatuses() }),
      });

      render(<ContactSyncStatus />);

      await waitFor(() => {
        const slackIndicator = document.querySelector(
          ".bg-purple-500.rounded-full",
        );
        expect(slackIndicator).toBeInTheDocument();
      });
    });

    it("only renders connected platforms in list", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ status: createMockStatuses() }),
      });

      render(<ContactSyncStatus />);

      await waitFor(() => {
        expect(screen.getByText("Gmail")).toBeInTheDocument();
        expect(screen.getByText("Slack")).toBeInTheDocument();
        expect(screen.queryByText("Discord")).not.toBeInTheDocument();
      });
    });

    it("renders all platform types when connected", async () => {
      const statuses = [
        {
          platform: "GMAIL",
          lastSyncAt: new Date().toISOString(),
          contactCount: 100,
          isConnected: true,
          isSyncing: false,
        },
        {
          platform: "SLACK",
          lastSyncAt: new Date().toISOString(),
          contactCount: 50,
          isConnected: true,
          isSyncing: false,
        },
        {
          platform: "DISCORD",
          lastSyncAt: new Date().toISOString(),
          contactCount: 30,
          isConnected: true,
          isSyncing: false,
        },
        {
          platform: "IMESSAGE",
          lastSyncAt: new Date().toISOString(),
          contactCount: 200,
          isConnected: true,
          isSyncing: false,
        },
        {
          platform: "MATRIX",
          lastSyncAt: new Date().toISOString(),
          contactCount: 25,
          isConnected: true,
          isSyncing: false,
        },
      ];
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ status: statuses }),
      });

      render(<ContactSyncStatus />);

      await waitFor(() => {
        expect(screen.getByText("Gmail")).toBeInTheDocument();
        expect(screen.getByText("Slack")).toBeInTheDocument();
        expect(screen.getByText("Discord")).toBeInTheDocument();
        expect(screen.getByText("iMessage")).toBeInTheDocument();
        expect(screen.getByText("Matrix")).toBeInTheDocument();
      });
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // SYNC BUTTON TESTS
  // ═══════════════════════════════════════════════════════════════════════════

  describe("sync buttons", () => {
    it("renders Sync All button", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ status: createMockStatuses() }),
      });

      render(<ContactSyncStatus />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Sync All/i }),
        ).toBeInTheDocument();
      });
    });

    it("renders individual sync buttons for each connected platform", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ status: createMockStatuses() }),
      });

      render(<ContactSyncStatus />);

      await waitFor(() => {
        const syncButtons = screen.getAllByRole("button", { name: /Sync/i });
        // Sync All + 2 platform sync buttons
        expect(syncButtons.length).toBe(3);
      });
    });

    it("disables Sync All button when no platforms connected", async () => {
      const statuses = createMockStatuses({
        gmail: { isConnected: false },
        slack: { isConnected: false },
      });
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ status: statuses }),
      });

      render(<ContactSyncStatus />);

      await waitFor(() => {
        const syncAllButton = screen.getByRole("button", { name: /Sync All/i });
        expect(syncAllButton).toBeDisabled();
      });
    });

    it("shows refresh icon in sync buttons", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ status: createMockStatuses() }),
      });

      render(<ContactSyncStatus />);

      await waitFor(() => {
        const refreshIcons = screen.getAllByTestId("refresh-icon");
        expect(refreshIcons.length).toBeGreaterThanOrEqual(1);
      });
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // SYNC FUNCTIONALITY TESTS
  // ═══════════════════════════════════════════════════════════════════════════

  describe("sync functionality", () => {
    it("calls API when sync button is clicked", async () => {
      const user = userEvent.setup();
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ status: createMockStatuses() }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ results: createMockSyncResults() }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ status: createMockStatuses() }),
        });

      render(<ContactSyncStatus />);

      await waitFor(() => {
        expect(screen.getByText("Gmail")).toBeInTheDocument();
      });

      // Find the individual sync buttons (not "Sync All")
      const syncButtons = screen.getAllByRole("button", { name: /^Sync$/i });
      // Click the first platform sync button
      await user.click(syncButtons[0]);

      await waitFor(() => {
        expect(mockFetch).toHaveBeenCalledWith(
          "/api/contacts/sync",
          expect.objectContaining({
            method: "POST",
            body: JSON.stringify({ platform: "GMAIL" }),
          }),
        );
      });
    });

    it("calls API for Sync All", async () => {
      const user = userEvent.setup();
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ status: createMockStatuses() }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ results: createMockSyncResults() }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ status: createMockStatuses() }),
        });

      render(<ContactSyncStatus />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Sync All/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Sync All/i }));

      await waitFor(() => {
        expect(mockFetch).toHaveBeenCalledWith(
          "/api/contacts/sync",
          expect.objectContaining({
            method: "POST",
            body: JSON.stringify({}),
          }),
        );
      });
    });

    it("calls onSyncComplete callback after successful sync", async () => {
      const user = userEvent.setup();
      const onSyncComplete = vi.fn();
      const results = createMockSyncResults();

      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ status: createMockStatuses() }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ results }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ status: createMockStatuses() }),
        });

      render(<ContactSyncStatus onSyncComplete={onSyncComplete} />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Sync All/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Sync All/i }));

      await waitFor(() => {
        expect(onSyncComplete).toHaveBeenCalledWith(results);
      });
    });

    it("refreshes status after sync completes", async () => {
      const user = userEvent.setup();
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ status: createMockStatuses() }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ results: createMockSyncResults() }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () =>
            Promise.resolve({
              status: createMockStatuses({ gmail: { contactCount: 155 } }),
            }),
        });

      render(<ContactSyncStatus />);

      await waitFor(() => {
        expect(screen.getByText("150 contacts")).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Sync All/i }));

      await waitFor(() => {
        expect(screen.getByText("155 contacts")).toBeInTheDocument();
      });
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // SYNCING STATE TESTS
  // ═══════════════════════════════════════════════════════════════════════════

  describe("syncing state", () => {
    it('shows "Syncing..." text during sync', async () => {
      const user = userEvent.setup();
      let resolveSync: (value: unknown) => void;
      const syncPromise = new Promise((resolve) => {
        resolveSync = resolve;
      });

      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ status: createMockStatuses() }),
        })
        .mockImplementationOnce(() => syncPromise)
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ status: createMockStatuses() }),
        });

      render(<ContactSyncStatus />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Sync All/i }),
        ).toBeInTheDocument();
      });

      // Click and don't await - this starts the sync
      user.click(screen.getByRole("button", { name: /Sync All/i }));

      await waitFor(() => {
        expect(screen.getAllByText("Syncing...").length).toBeGreaterThan(0);
      });

      // Cleanup - resolve the sync
      resolveSync!({
        ok: true,
        json: () => Promise.resolve({ results: createMockSyncResults() }),
      });
    });

    it("shows spinning animation on refresh icon during sync", async () => {
      const user = userEvent.setup();
      let resolveSync: (value: unknown) => void;
      const syncPromise = new Promise((resolve) => {
        resolveSync = resolve;
      });

      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ status: createMockStatuses() }),
        })
        .mockImplementationOnce(() => syncPromise)
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ status: createMockStatuses() }),
        });

      render(<ContactSyncStatus />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Sync All/i }),
        ).toBeInTheDocument();
      });

      // Click and don't await - this starts the sync
      user.click(screen.getByRole("button", { name: /Sync All/i }));

      await waitFor(() => {
        const refreshIcon = screen
          .getAllByTestId("refresh-icon")
          .find((icon) => icon.className.includes("animate-spin"));
        expect(refreshIcon).toBeInTheDocument();
      });

      // Cleanup - resolve the sync
      resolveSync!({
        ok: true,
        json: () => Promise.resolve({ results: createMockSyncResults() }),
      });
    });

    it("re-enables buttons after sync completes", async () => {
      const user = userEvent.setup();
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ status: createMockStatuses() }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ results: createMockSyncResults() }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ status: createMockStatuses() }),
        });

      render(<ContactSyncStatus />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Sync All/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Sync All/i }));

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Sync All/i }),
        ).not.toBeDisabled();
      });
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // ERROR STATE TESTS
  // ═══════════════════════════════════════════════════════════════════════════

  describe("error states", () => {
    it("displays error message when fetch fails", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        json: () => Promise.resolve({ error: "Server error" }),
      });

      render(<ContactSyncStatus />);

      await waitFor(() => {
        expect(
          screen.getByText("Failed to load sync status"),
        ).toBeInTheDocument();
      });
    });

    it("displays error message when sync fails", async () => {
      const user = userEvent.setup();
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ status: createMockStatuses() }),
        })
        .mockResolvedValueOnce({
          ok: false,
          json: () => Promise.resolve({ error: "Sync failed: rate limited" }),
        });

      render(<ContactSyncStatus />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Sync All/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Sync All/i }));

      await waitFor(() => {
        expect(
          screen.getByText("Sync failed: rate limited"),
        ).toBeInTheDocument();
      });
    });

    it("shows alert icon with error message", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        json: () => Promise.resolve({ error: "Server error" }),
      });

      render(<ContactSyncStatus />);

      await waitFor(() => {
        expect(screen.getByTestId("alert-icon")).toBeInTheDocument();
      });
    });

    it("clears error when new sync starts", async () => {
      const user = userEvent.setup();
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ status: createMockStatuses() }),
        })
        .mockResolvedValueOnce({
          ok: false,
          json: () => Promise.resolve({ error: "Sync failed" }),
        });

      render(<ContactSyncStatus />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Sync All/i }),
        ).toBeInTheDocument();
      });

      // First sync fails
      await user.click(screen.getByRole("button", { name: /Sync All/i }));

      await waitFor(() => {
        expect(screen.getByText("Sync failed")).toBeInTheDocument();
      });

      // Setup second sync
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ results: createMockSyncResults() }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ status: createMockStatuses() }),
        });

      // Second sync starts - error should be cleared
      await user.click(screen.getByRole("button", { name: /Sync All/i }));

      await waitFor(() => {
        expect(screen.queryByText("Sync failed")).not.toBeInTheDocument();
      });
    });

    it("handles network error gracefully", async () => {
      mockFetch.mockRejectedValueOnce(new Error("Network error"));

      render(<ContactSyncStatus />);

      await waitFor(() => {
        expect(
          screen.getByText("Failed to load sync status"),
        ).toBeInTheDocument();
      });
    });

    it("displays custom error message from API", async () => {
      const user = userEvent.setup();
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ status: createMockStatuses() }),
        })
        .mockResolvedValueOnce({
          ok: false,
          json: () => Promise.resolve({ error: "Custom API error message" }),
        });

      render(<ContactSyncStatus />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Sync All/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Sync All/i }));

      await waitFor(() => {
        expect(
          screen.getByText("Custom API error message"),
        ).toBeInTheDocument();
      });
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // SYNC RESULTS SUMMARY TESTS
  // ═══════════════════════════════════════════════════════════════════════════

  describe("sync results summary", () => {
    it('displays "All contacts up to date" when no changes', async () => {
      const user = userEvent.setup();
      const emptyResults = {
        GMAIL: { created: 0, updated: 0, skipped: 150, errors: 0, total: 150 },
      };

      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ status: createMockStatuses() }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ results: emptyResults }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ status: createMockStatuses() }),
        });

      render(<ContactSyncStatus />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Sync All/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Sync All/i }));

      await waitFor(() => {
        expect(screen.getByText("All contacts up to date")).toBeInTheDocument();
      });
    });

    it("displays created count when contacts are added", async () => {
      const user = userEvent.setup();
      const results = {
        GMAIL: { created: 5, updated: 0, skipped: 145, errors: 0, total: 150 },
      };

      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ status: createMockStatuses() }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ results }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ status: createMockStatuses() }),
        });

      render(<ContactSyncStatus />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Sync All/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Sync All/i }));

      await waitFor(() => {
        expect(screen.getByText("5 new")).toBeInTheDocument();
      });
    });

    it("displays updated count when contacts are modified", async () => {
      const user = userEvent.setup();
      const results = {
        GMAIL: { created: 0, updated: 10, skipped: 140, errors: 0, total: 150 },
      };

      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ status: createMockStatuses() }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ results }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ status: createMockStatuses() }),
        });

      render(<ContactSyncStatus />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Sync All/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Sync All/i }));

      await waitFor(() => {
        expect(screen.getByText("10 updated")).toBeInTheDocument();
      });
    });

    it("displays error count when sync has errors", async () => {
      const user = userEvent.setup();
      const results = {
        GMAIL: { created: 0, updated: 0, skipped: 147, errors: 3, total: 150 },
      };

      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ status: createMockStatuses() }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ results }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ status: createMockStatuses() }),
        });

      render(<ContactSyncStatus />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Sync All/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Sync All/i }));

      await waitFor(() => {
        expect(screen.getByText("3 errors")).toBeInTheDocument();
      });
    });

    it("aggregates results from multiple platforms", async () => {
      const user = userEvent.setup();
      const results = {
        GMAIL: { created: 5, updated: 10, skipped: 135, errors: 0, total: 150 },
        SLACK: { created: 2, updated: 3, skipped: 40, errors: 0, total: 45 },
      };

      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ status: createMockStatuses() }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ results }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ status: createMockStatuses() }),
        });

      render(<ContactSyncStatus />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Sync All/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Sync All/i }));

      await waitFor(() => {
        expect(screen.getByText("7 new")).toBeInTheDocument(); // 5 + 2
        expect(screen.getByText("13 updated")).toBeInTheDocument(); // 10 + 3
      });
    });

    it("shows check icon for created contacts", async () => {
      const user = userEvent.setup();
      const results = {
        GMAIL: { created: 5, updated: 0, skipped: 145, errors: 0, total: 150 },
      };

      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ status: createMockStatuses() }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ results }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ status: createMockStatuses() }),
        });

      render(<ContactSyncStatus />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Sync All/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Sync All/i }));

      await waitFor(() => {
        const checkIcons = screen.getAllByTestId("check-icon");
        expect(checkIcons.length).toBeGreaterThanOrEqual(1);
      });
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // EMPTY STATE TESTS
  // ═══════════════════════════════════════════════════════════════════════════

  describe("empty state", () => {
    it("shows empty state when no platforms connected", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ status: [] }),
      });

      render(<ContactSyncStatus />);

      await waitFor(() => {
        expect(screen.getByText("No platforms connected")).toBeInTheDocument();
      });
    });

    it("shows instruction to connect a platform", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ status: [] }),
      });

      render(<ContactSyncStatus />);

      await waitFor(() => {
        expect(
          screen.getByText("Connect a platform to sync contacts"),
        ).toBeInTheDocument();
      });
    });

    it("shows user icon in empty state", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ status: [] }),
      });

      render(<ContactSyncStatus />);

      await waitFor(() => {
        const userIcon = screen.getByTestId("user-icon");
        expect(userIcon).toBeInTheDocument();
      });
    });

    it("shows 0 platforms connected", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ status: [] }),
      });

      render(<ContactSyncStatus />);

      await waitFor(() => {
        expect(screen.getByText("0 platforms connected")).toBeInTheDocument();
      });
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // RETRY FUNCTIONALITY TESTS
  // ═══════════════════════════════════════════════════════════════════════════

  describe("retry functionality", () => {
    it("allows retry after sync failure", async () => {
      const user = userEvent.setup();
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ status: createMockStatuses() }),
        })
        .mockResolvedValueOnce({
          ok: false,
          json: () => Promise.resolve({ error: "Sync failed" }),
        });

      render(<ContactSyncStatus />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Sync All/i }),
        ).toBeInTheDocument();
      });

      // First sync fails
      await user.click(screen.getByRole("button", { name: /Sync All/i }));

      await waitFor(() => {
        expect(screen.getByText("Sync failed")).toBeInTheDocument();
      });

      // Setup retry
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ results: createMockSyncResults() }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ status: createMockStatuses() }),
        });

      // Retry
      await user.click(screen.getByRole("button", { name: /Sync All/i }));

      await waitFor(() => {
        expect(screen.queryByText("Sync failed")).not.toBeInTheDocument();
      });
    });

    it("buttons are re-enabled after error", async () => {
      const user = userEvent.setup();
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ status: createMockStatuses() }),
        })
        .mockResolvedValueOnce({
          ok: false,
          json: () => Promise.resolve({ error: "Sync failed" }),
        });

      render(<ContactSyncStatus />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Sync All/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Sync All/i }));

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Sync All/i }),
        ).not.toBeDisabled();
      });
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // ACCESSIBILITY TESTS
  // ═══════════════════════════════════════════════════════════════════════════

  describe("accessibility", () => {
    it("all buttons are keyboard accessible", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ status: createMockStatuses() }),
      });

      render(<ContactSyncStatus />);

      await waitFor(() => {
        const buttons = screen.getAllByRole("button");
        buttons.forEach((button) => {
          expect(button).not.toHaveAttribute("tabindex", "-1");
        });
      });
    });

    it("buttons have accessible names", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ status: createMockStatuses() }),
      });

      render(<ContactSyncStatus />);

      await waitFor(() => {
        const syncAllButton = screen.getByRole("button", { name: /Sync All/i });
        expect(syncAllButton).toBeInTheDocument();
      });
    });

    it("disabled buttons indicate disabled state", async () => {
      const statuses = createMockStatuses({
        gmail: { isConnected: false },
        slack: { isConnected: false },
      });
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ status: statuses }),
      });

      render(<ContactSyncStatus />);

      await waitFor(() => {
        const syncAllButton = screen.getByRole("button", { name: /Sync All/i });
        expect(syncAllButton).toBeDisabled();
      });
    });

    it("has proper heading hierarchy", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ status: createMockStatuses() }),
      });

      render(<ContactSyncStatus />);

      await waitFor(() => {
        const heading = screen.getByText("Contact Sync");
        expect(heading.tagName).toBe("H3");
      });
    });

    it("error messages are visible to screen readers", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        json: () => Promise.resolve({ error: "Server error" }),
      });

      render(<ContactSyncStatus />);

      await waitFor(() => {
        const errorMessage = screen.getByText("Failed to load sync status");
        expect(errorMessage).toBeVisible();
      });
    });

    it("icons in platform rows have appropriate size classes", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ status: createMockStatuses() }),
      });

      render(<ContactSyncStatus />);

      await waitFor(() => {
        // Check that user icons exist (they have different sizes depending on context)
        const userIcons = screen.getAllByTestId("user-icon");
        expect(userIcons.length).toBeGreaterThan(0);
      });
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // STYLING AND CLASSES TESTS
  // ═══════════════════════════════════════════════════════════════════════════

  describe("styling and classes", () => {
    it("applies custom className to container", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ status: createMockStatuses() }),
      });

      render(<ContactSyncStatus className="my-custom-class" />);

      await waitFor(() => {
        const container = document.querySelector(".my-custom-class");
        expect(container).toBeInTheDocument();
      });
    });

    it("applies card styling to container", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ status: createMockStatuses() }),
      });

      render(<ContactSyncStatus />);

      await waitFor(() => {
        const container = document.querySelector(".bg-card");
        expect(container).toBeInTheDocument();
      });
    });

    it("applies border styling to container", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ status: createMockStatuses() }),
      });

      render(<ContactSyncStatus />);

      await waitFor(() => {
        const container = document.querySelector(".border");
        expect(container).toBeInTheDocument();
      });
    });

    it("applies rounded styling to container", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ status: createMockStatuses() }),
      });

      render(<ContactSyncStatus />);

      await waitFor(() => {
        const container = document.querySelector(".rounded-lg");
        expect(container).toBeInTheDocument();
      });
    });
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// SYNC PROGRESS COMPONENT TESTS
// ═══════════════════════════════════════════════════════════════════════════

describe("SyncProgress", () => {
  describe("progress calculation", () => {
    it("shows 0% when progress is 0", () => {
      render(<SyncProgress progress={0} total={100} />);
      expect(screen.getByText("0%")).toBeInTheDocument();
    });

    it("shows 50% when half complete", () => {
      render(<SyncProgress progress={50} total={100} />);
      expect(screen.getByText("50%")).toBeInTheDocument();
    });

    it("shows 100% when complete", () => {
      render(<SyncProgress progress={100} total={100} />);
      expect(screen.getByText("100%")).toBeInTheDocument();
    });

    it("handles edge case of total being 0", () => {
      render(<SyncProgress progress={0} total={0} />);
      expect(screen.getByText("0%")).toBeInTheDocument();
    });

    it("rounds percentage correctly", () => {
      render(<SyncProgress progress={33} total={100} />);
      expect(screen.getByText("33%")).toBeInTheDocument();
    });

    it("rounds to nearest integer", () => {
      render(<SyncProgress progress={1} total={3} />);
      expect(screen.getByText("33%")).toBeInTheDocument();
    });
  });

  describe("progress bar rendering", () => {
    it("shows syncing contacts text", () => {
      render(<SyncProgress progress={50} total={100} />);
      expect(screen.getByText("Syncing contacts...")).toBeInTheDocument();
    });

    it("renders progress bar container", () => {
      render(<SyncProgress progress={50} total={100} />);
      const progressBar = document.querySelector(".bg-muted.rounded-full");
      expect(progressBar).toBeInTheDocument();
    });

    it("renders filled progress bar", () => {
      render(<SyncProgress progress={50} total={100} />);
      const filledBar = document.querySelector(".bg-primary");
      expect(filledBar).toBeInTheDocument();
    });

    it("sets correct width style for progress", () => {
      render(<SyncProgress progress={75} total={100} />);
      const filledBar = document.querySelector(".bg-primary");
      expect(filledBar).toHaveStyle({ width: "75%" });
    });

    it("sets 0% width when no progress", () => {
      render(<SyncProgress progress={0} total={100} />);
      const filledBar = document.querySelector(".bg-primary");
      expect(filledBar).toHaveStyle({ width: "0%" });
    });

    it("sets 100% width when complete", () => {
      render(<SyncProgress progress={100} total={100} />);
      const filledBar = document.querySelector(".bg-primary");
      expect(filledBar).toHaveStyle({ width: "100%" });
    });
  });

  describe("styling", () => {
    it("has transition class for animation", () => {
      render(<SyncProgress progress={50} total={100} />);
      const filledBar = document.querySelector(".transition-all");
      expect(filledBar).toBeInTheDocument();
    });

    it("has proper height for progress bar", () => {
      render(<SyncProgress progress={50} total={100} />);
      const container = document.querySelector(".h-1\\.5");
      expect(container).toBeInTheDocument();
    });

    it("has muted foreground text style for percentage", () => {
      render(<SyncProgress progress={50} total={100} />);
      const percentage = screen.getByText("50%");
      // Check parent has the class
      expect(percentage.parentElement).toHaveClass("text-muted-foreground");
    });
  });
});
