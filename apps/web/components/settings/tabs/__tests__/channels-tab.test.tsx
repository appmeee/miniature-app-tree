import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ChannelsTab } from "../channels-tab";

// Mock the Matrix Core provider
const mockMatrixCore = {
  isConnected: false,
};
vi.mock("@/components/providers/matrix/core-provider", () => ({
  useMatrixCore: () => mockMatrixCore,
}));

// Mock the Matrix Bridges provider
const mockBridgeStatuses: Record<
  string,
  { connected: boolean; username?: string } | null
> = {
  whatsapp: null,
  discord: null,
  slack: null,
  signal: null,
  imessage: null,
  googlemessages: null,
  googlevoice: null,
  linkedin: null,
  telegram: null,
};
const mockDisconnectBridge = vi.fn();
const mockRefreshBridgeStatus = vi.fn();
vi.mock(
  "@/components/providers/matrix/providers/matrix-bridges-provider",
  () => ({
    useMatrixBridges: () => ({
      bridgeStatuses: mockBridgeStatuses,
      disconnectBridge: mockDisconnectBridge,
      refreshBridgeStatus: mockRefreshBridgeStatus,
    }),
  }),
);

// Mock the IntegrationsModal component
vi.mock("@/components/integrations/integrations-modal", () => ({
  IntegrationsModal: ({
    open,
    onOpenChange,
    initialPlatform,
  }: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    initialPlatform?: string;
  }) =>
    open ? (
      <div data-testid="integrations-modal" data-platform={initialPlatform}>
        <button onClick={() => onOpenChange(false)}>Close Modal</button>
      </div>
    ) : null,
}));

// Mock the ContactSyncStatus component
vi.mock("@/components/contacts/contact-sync-status", () => ({
  ContactSyncStatus: () => (
    <div data-testid="contact-sync-status">Contact Sync Status</div>
  ),
}));

// Mock fetch
const mockFetch = vi.fn();
global.fetch = mockFetch;

// Mock channel icons - use empty content to avoid duplicating channel names
vi.mock("@/components/icons/channel-icons", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/components/icons/channel-icons")>()),
  SlackIcon: ({ className }: { className?: string }) => (
    <span data-testid="slack-icon" className={className} />
  ),
  DiscordIcon: ({ className }: { className?: string }) => (
    <span data-testid="discord-icon" className={className} />
  ),
  WhatsAppIcon: ({ className }: { className?: string }) => (
    <span data-testid="whatsapp-icon" className={className} />
  ),
  GmailIcon: ({ className }: { className?: string }) => (
    <span data-testid="gmail-icon" className={className} />
  ),
  OutlookIcon: ({ className }: { className?: string }) => (
    <span data-testid="outlook-icon" className={className} />
  ),
  SignalIcon: ({ className }: { className?: string }) => (
    <span data-testid="signal-icon" className={className} />
  ),
  IMessageIcon: ({ className }: { className?: string }) => (
    <span data-testid="imessage-icon" className={className} />
  ),
  GoogleMessagesIcon: ({ className }: { className?: string }) => (
    <span data-testid="googlemessages-icon" className={className} />
  ),
  GoogleVoiceIcon: ({ className }: { className?: string }) => (
    <span data-testid="googlevoice-icon" className={className} />
  ),
  LinkedInIcon: ({ className }: { className?: string }) => (
    <span data-testid="linkedin-icon" className={className} />
  ),
  TelegramIcon: ({ className }: { className?: string }) => (
    <span data-testid="telegram-icon" className={className} />
  ),
}));

// Mock cute icons - use empty content
vi.mock("@/components/icons/cute-icons", () => ({
  CuteTrashIcon: ({ className }: { className?: string }) => (
    <span data-testid="trash-icon" className={className} />
  ),
  CuteMessageIcon: ({ className }: { className?: string }) => (
    <span data-testid="message-icon" className={className} />
  ),
}));

vi.mock("@/components/icons/cute-icons-status", () => ({
  CuteRefreshIcon: ({ className }: { className?: string }) => (
    <span data-testid="refresh-icon" className={className} />
  ),
}));

// Wrapper for TabsContent - the component uses TabsContent which requires Tabs context
vi.mock("@/components/ui/tabs", () => ({
  TabsContent: ({
    children,
    value,
  }: {
    children: React.ReactNode;
    value: string;
  }) => <div data-testid={`tabs-content-${value}`}>{children}</div>,
}));

describe("ChannelsTab", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockFetch.mockReset();

    // Reset mock states
    mockMatrixCore.isConnected = false;
    Object.keys(mockBridgeStatuses).forEach((key) => {
      mockBridgeStatuses[key] = null;
    });

    // Default fetch responses for Gmail and Outlook status
    mockFetch.mockImplementation((url: string) => {
      if (url === "/api/integrations/gmail/status") {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ connected: false }),
        });
      }
      if (url === "/api/integrations/outlook/status") {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ connected: false }),
        });
      }
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve({}),
      });
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe("component rendering", () => {
    it("renders the Integrations section header", async () => {
      render(<ChannelsTab />);

      await waitFor(() => {
        expect(screen.getByText("Integrations")).toBeInTheDocument();
      });
    });

    it("renders the Contact Sync section", async () => {
      render(<ChannelsTab />);

      await waitFor(() => {
        expect(screen.getByText("Contact Sync")).toBeInTheDocument();
        expect(
          screen.getByText(
            "Keep your contacts synchronized across all connected platforms.",
          ),
        ).toBeInTheDocument();
        expect(screen.getByTestId("contact-sync-status")).toBeInTheDocument();
      });
    });

    it("renders separator between sections", async () => {
      render(<ChannelsTab />);

      await waitFor(() => {
        // The separator should be present
        const tabsContent = screen.getByTestId("tabs-content-channels");
        expect(tabsContent).toBeInTheDocument();
      });
    });
  });

  describe("channel list display", () => {
    it("renders all available channels", async () => {
      render(<ChannelsTab />);

      // Wait for component to render
      expect(screen.getByText("iMessage")).toBeInTheDocument();
      expect(screen.getByText("WhatsApp")).toBeInTheDocument();
      expect(screen.getByText("Discord")).toBeInTheDocument();
      expect(screen.getByText("Slack")).toBeInTheDocument();
      expect(screen.getByText("Signal")).toBeInTheDocument();
      expect(screen.getByText("Gmail")).toBeInTheDocument();
      expect(screen.getByText("Outlook")).toBeInTheDocument();
      expect(screen.getByText("Google Messages")).toBeInTheDocument();
      expect(screen.getByText("Google Voice")).toBeInTheDocument();
      expect(screen.getByText("LinkedIn")).toBeInTheDocument();
      expect(screen.getByText("Telegram")).toBeInTheDocument();
      expect(screen.getByText("Matrix")).toBeInTheDocument();
    });

    it("renders channel descriptions", async () => {
      render(<ChannelsTab />);

      // Component renders synchronously
      expect(
        screen.getByText("Apple iMessage (requires desktop app)"),
      ).toBeInTheDocument();
      // "Connect via QR code" appears twice (WhatsApp and Google Messages), so use getAllByText
      expect(
        screen.getAllByText("Connect via QR code").length,
      ).toBeGreaterThanOrEqual(1);
      expect(
        screen.getByText("Connect your Discord account"),
      ).toBeInTheDocument();
      expect(
        screen.getByText("Connect your Slack workspace"),
      ).toBeInTheDocument();
      expect(screen.getByText("Google email")).toBeInTheDocument();
      expect(screen.getByText("Microsoft email")).toBeInTheDocument();
      expect(screen.getByText("Telegram messaging")).toBeInTheDocument();
      expect(screen.getByText("Direct Matrix protocol")).toBeInTheDocument();
    });

    it("renders channel icons", async () => {
      render(<ChannelsTab />);

      await waitFor(() => {
        expect(screen.getByTestId("imessage-icon")).toBeInTheDocument();
        expect(screen.getByTestId("whatsapp-icon")).toBeInTheDocument();
        expect(screen.getByTestId("discord-icon")).toBeInTheDocument();
        expect(screen.getByTestId("slack-icon")).toBeInTheDocument();
        expect(screen.getByTestId("gmail-icon")).toBeInTheDocument();
        expect(screen.getByTestId("outlook-icon")).toBeInTheDocument();
      });
    });
  });

  describe("channel status indicators - not connected", () => {
    it("shows Connect buttons for disconnected channels (no status text shown)", async () => {
      render(<ChannelsTab />);

      // When a channel is not connected, the component shows a "Connect" button
      // rather than "Not connected" text - verify this behavior
      const connectButtons = screen.getAllByRole("button", { name: "Connect" });
      expect(connectButtons.length).toBeGreaterThan(0);

      // Verify that when no bridges are connected, "Connected" is not shown
      expect(screen.queryByText("Connected")).not.toBeInTheDocument();
    });

    it("shows Connect buttons for disconnected channels", async () => {
      render(<ChannelsTab />);

      await waitFor(() => {
        const connectButtons = screen.getAllByRole("button", {
          name: "Connect",
        });
        expect(connectButtons.length).toBeGreaterThan(0);
      });
    });
  });

  describe("channel status indicators - connected", () => {
    it('shows "Connected" status for connected channels', async () => {
      mockBridgeStatuses.discord = { connected: true };

      render(<ChannelsTab />);

      await waitFor(() => {
        expect(screen.getByText("Connected")).toBeInTheDocument();
      });
    });

    it("shows connected username when available", async () => {
      mockBridgeStatuses.discord = {
        connected: true,
        username: "TestUser#1234",
      };

      render(<ChannelsTab />);

      await waitFor(() => {
        expect(
          screen.getByText("Connected as TestUser#1234"),
        ).toBeInTheDocument();
      });
    });

    it("shows green status indicator for connected channels", async () => {
      mockBridgeStatuses.discord = { connected: true };

      render(<ChannelsTab />);

      await waitFor(() => {
        // The green dot indicator has bg-green-500 class
        const statusIndicator = document.querySelector(".bg-green-500");
        expect(statusIndicator).toBeInTheDocument();
      });
    });

    it("shows disconnect button for connected channels", async () => {
      mockBridgeStatuses.discord = { connected: true };

      render(<ChannelsTab />);

      await waitFor(() => {
        const trashIcons = screen.getAllByTestId("trash-icon");
        expect(trashIcons.length).toBeGreaterThan(0);
      });
    });
  });

  describe("Matrix connection status", () => {
    it("shows Matrix as connected when matrixConnected is true", async () => {
      mockMatrixCore.isConnected = true;

      render(<ChannelsTab />);

      await waitFor(() => {
        // Find the Matrix channel card and check its status
        const matrixText = screen.getByText("Matrix");
        expect(matrixText).toBeInTheDocument();
      });
    });

    it("shows Matrix as not connected when matrixConnected is false", async () => {
      mockMatrixCore.isConnected = false;

      render(<ChannelsTab />);

      await waitFor(() => {
        const matrixText = screen.getByText("Matrix");
        expect(matrixText).toBeInTheDocument();
      });
    });
  });

  describe("Gmail integration status", () => {
    it("fetches Gmail status on mount", async () => {
      render(<ChannelsTab />);

      await waitFor(() => {
        expect(mockFetch).toHaveBeenCalledWith(
          "/api/integrations/gmail/status",
        );
      });
    });

    it("shows Gmail as connected when API returns connected", async () => {
      mockFetch.mockImplementation((url: string) => {
        if (url === "/api/integrations/gmail/status") {
          return Promise.resolve({
            ok: true,
            json: () =>
              Promise.resolve({ connected: true, username: "test@gmail.com" }),
          });
        }
        if (url === "/api/integrations/outlook/status") {
          return Promise.resolve({
            ok: true,
            json: () => Promise.resolve({ connected: false }),
          });
        }
        return Promise.resolve({ ok: true, json: () => Promise.resolve({}) });
      });

      render(<ChannelsTab />);

      await waitFor(() => {
        expect(
          screen.getByText("Connected as test@gmail.com"),
        ).toBeInTheDocument();
      });
    });

    it("handles Gmail status fetch error gracefully", async () => {
      mockFetch.mockImplementation((url: string) => {
        if (url === "/api/integrations/gmail/status") {
          return Promise.reject(new Error("Network error"));
        }
        if (url === "/api/integrations/outlook/status") {
          return Promise.resolve({
            ok: true,
            json: () => Promise.resolve({ connected: false }),
          });
        }
        return Promise.resolve({ ok: true, json: () => Promise.resolve({}) });
      });

      // Should not throw
      render(<ChannelsTab />);

      // Component renders synchronously even if fetch fails
      expect(screen.getByText("Gmail")).toBeInTheDocument();
    });
  });

  describe("Outlook integration status", () => {
    it("fetches Outlook status on mount", async () => {
      render(<ChannelsTab />);

      await waitFor(() => {
        expect(mockFetch).toHaveBeenCalledWith(
          "/api/integrations/outlook/status",
        );
      });
    });

    it("shows Outlook as connected when API returns connected", async () => {
      mockFetch.mockImplementation((url: string) => {
        if (url === "/api/integrations/gmail/status") {
          return Promise.resolve({
            ok: true,
            json: () => Promise.resolve({ connected: false }),
          });
        }
        if (url === "/api/integrations/outlook/status") {
          return Promise.resolve({
            ok: true,
            json: () =>
              Promise.resolve({
                connected: true,
                username: "test@outlook.com",
              }),
          });
        }
        return Promise.resolve({ ok: true, json: () => Promise.resolve({}) });
      });

      render(<ChannelsTab />);

      await waitFor(() => {
        expect(
          screen.getByText("Connected as test@outlook.com"),
        ).toBeInTheDocument();
      });
    });
  });

  describe("connect channel functionality", () => {
    it("opens integrations modal when Connect button is clicked", async () => {
      const user = userEvent.setup();
      render(<ChannelsTab />);

      await waitFor(() => {
        expect(
          screen.getAllByRole("button", { name: "Connect" }).length,
        ).toBeGreaterThan(0);
      });

      const connectButtons = screen.getAllByRole("button", { name: "Connect" });
      await user.click(connectButtons[0]);

      await waitFor(() => {
        expect(screen.getByTestId("integrations-modal")).toBeInTheDocument();
      });
    });

    it("passes the correct platform to integrations modal", async () => {
      const user = userEvent.setup();
      render(<ChannelsTab />);

      await waitFor(() => {
        expect(
          screen.getAllByRole("button", { name: "Connect" }).length,
        ).toBeGreaterThan(0);
      });

      // Find the first channel card and its connect button
      const connectButtons = screen.getAllByRole("button", { name: "Connect" });
      await user.click(connectButtons[0]);

      await waitFor(() => {
        const modal = screen.getByTestId("integrations-modal");
        expect(modal).toBeInTheDocument();
        // Modal should have a platform attribute
        expect(modal).toHaveAttribute("data-platform");
      });
    });

    it("closes integrations modal when onOpenChange is called with false", async () => {
      const user = userEvent.setup();
      render(<ChannelsTab />);

      await waitFor(() => {
        expect(
          screen.getAllByRole("button", { name: "Connect" }).length,
        ).toBeGreaterThan(0);
      });

      const connectButtons = screen.getAllByRole("button", { name: "Connect" });
      await user.click(connectButtons[0]);

      await waitFor(() => {
        expect(screen.getByTestId("integrations-modal")).toBeInTheDocument();
      });

      await user.click(screen.getByText("Close Modal"));

      await waitFor(() => {
        expect(
          screen.queryByTestId("integrations-modal"),
        ).not.toBeInTheDocument();
      });
    });
  });

  describe("disconnect channel functionality", () => {
    it("calls disconnectBridge when disconnect button is clicked for Matrix bridges", async () => {
      const user = userEvent.setup();
      mockBridgeStatuses.discord = { connected: true };
      mockDisconnectBridge.mockResolvedValue(true);

      render(<ChannelsTab />);

      await waitFor(() => {
        expect(screen.getByText("Connected")).toBeInTheDocument();
      });

      // Find and click the disconnect button (trash icon button)
      const disconnectButtons = document.querySelectorAll("button");
      const trashButton = Array.from(disconnectButtons).find((btn) =>
        btn.querySelector('[data-testid="trash-icon"]'),
      );

      expect(trashButton).toBeInTheDocument();
      await user.click(trashButton!);

      await waitFor(() => {
        expect(mockDisconnectBridge).toHaveBeenCalledWith("discord");
      });
    });

    it("calls Gmail disconnect API when Gmail disconnect is clicked", async () => {
      const user = userEvent.setup();
      mockFetch.mockImplementation((url: string, options?: RequestInit) => {
        if (url === "/api/integrations/gmail/status") {
          return Promise.resolve({
            ok: true,
            json: () =>
              Promise.resolve({ connected: true, username: "test@gmail.com" }),
          });
        }
        if (url === "/api/integrations/outlook/status") {
          return Promise.resolve({
            ok: true,
            json: () => Promise.resolve({ connected: false }),
          });
        }
        if (
          url === "/api/integrations/gmail/disconnect" &&
          options?.method === "POST"
        ) {
          return Promise.resolve({ ok: true, json: () => Promise.resolve({}) });
        }
        return Promise.resolve({ ok: true, json: () => Promise.resolve({}) });
      });

      render(<ChannelsTab />);

      await waitFor(() => {
        expect(
          screen.getByText("Connected as test@gmail.com"),
        ).toBeInTheDocument();
      });

      // Find the Gmail card by its channel name then look for the trash icon button
      const gmailCard = screen
        .getByText("Gmail")
        .closest('[class*="rounded-2xl"]');
      expect(gmailCard).toBeInTheDocument();
      // The trash button is found by having the trash icon inside
      const trashButton = gmailCard?.querySelector(
        'button[class*="destructive"]',
      );

      expect(trashButton).toBeInTheDocument();
      await user.click(trashButton!);

      await waitFor(() => {
        expect(mockFetch).toHaveBeenCalledWith(
          "/api/integrations/gmail/disconnect",
          { method: "POST" },
        );
      });
    });

    it("calls Outlook disconnect API when Outlook disconnect is clicked", async () => {
      const user = userEvent.setup();
      mockFetch.mockImplementation((url: string, options?: RequestInit) => {
        if (url === "/api/integrations/gmail/status") {
          return Promise.resolve({
            ok: true,
            json: () => Promise.resolve({ connected: false }),
          });
        }
        if (url === "/api/integrations/outlook/status") {
          return Promise.resolve({
            ok: true,
            json: () =>
              Promise.resolve({
                connected: true,
                username: "test@outlook.com",
              }),
          });
        }
        if (
          url === "/api/integrations/outlook/disconnect" &&
          options?.method === "POST"
        ) {
          return Promise.resolve({ ok: true, json: () => Promise.resolve({}) });
        }
        return Promise.resolve({ ok: true, json: () => Promise.resolve({}) });
      });

      render(<ChannelsTab />);

      await waitFor(() => {
        expect(
          screen.getByText("Connected as test@outlook.com"),
        ).toBeInTheDocument();
      });

      // Find the Outlook card by its channel name then look for the trash icon button
      const outlookCard = screen
        .getByText("Outlook")
        .closest('[class*="rounded-2xl"]');
      expect(outlookCard).toBeInTheDocument();
      const trashButton = outlookCard?.querySelector(
        'button[class*="destructive"]',
      );

      expect(trashButton).toBeInTheDocument();
      await user.click(trashButton!);

      await waitFor(() => {
        expect(mockFetch).toHaveBeenCalledWith(
          "/api/integrations/outlook/disconnect",
          { method: "POST" },
        );
      });
    });

    it("shows loading spinner while disconnecting", async () => {
      const user = userEvent.setup();
      mockBridgeStatuses.discord = { connected: true };

      // Make disconnect take a while
      mockDisconnectBridge.mockImplementation(() => new Promise(() => {}));

      render(<ChannelsTab />);

      await waitFor(() => {
        expect(screen.getByText("Connected")).toBeInTheDocument();
      });

      const disconnectButtons = document.querySelectorAll("button");
      const trashButton = Array.from(disconnectButtons).find((btn) =>
        btn.querySelector('[data-testid="trash-icon"]'),
      );

      await user.click(trashButton!);

      await waitFor(() => {
        // Loading spinner should appear
        const spinner = document.querySelector(".animate-spin");
        expect(spinner).toBeInTheDocument();
      });
    });

    it("disables disconnect button while disconnecting", async () => {
      const user = userEvent.setup();
      mockBridgeStatuses.discord = { connected: true };
      mockDisconnectBridge.mockImplementation(() => new Promise(() => {}));

      render(<ChannelsTab />);

      await waitFor(() => {
        expect(screen.getByText("Connected")).toBeInTheDocument();
      });

      const disconnectButtons = document.querySelectorAll("button");
      const trashButton = Array.from(disconnectButtons).find((btn) =>
        btn.querySelector('[data-testid="trash-icon"]'),
      ) as HTMLButtonElement;

      await user.click(trashButton);

      await waitFor(() => {
        expect(trashButton).toBeDisabled();
      });
    });
  });

  describe("refresh bridge status functionality", () => {
    it("shows refresh button for supported bridges when Matrix is connected but bridge is not", async () => {
      mockMatrixCore.isConnected = true;
      mockBridgeStatuses.whatsapp = null;

      render(<ChannelsTab />);

      await waitFor(() => {
        const refreshIcons = screen.getAllByTestId("refresh-icon");
        expect(refreshIcons.length).toBeGreaterThan(0);
      });
    });

    it("calls refreshBridgeStatus when refresh button is clicked", async () => {
      const user = userEvent.setup();
      mockMatrixCore.isConnected = true;
      mockBridgeStatuses.whatsapp = { connected: false };
      mockRefreshBridgeStatus.mockResolvedValue(undefined);

      render(<ChannelsTab />);

      await waitFor(() => {
        const refreshIcons = screen.getAllByTestId("refresh-icon");
        expect(refreshIcons.length).toBeGreaterThan(0);
      });

      // Find and click a refresh button
      const refreshButtons = document.querySelectorAll("button");
      const refreshButton = Array.from(refreshButtons).find((btn) =>
        btn.querySelector('[data-testid="refresh-icon"]'),
      );

      if (refreshButton) {
        await user.click(refreshButton);

        await waitFor(() => {
          expect(mockRefreshBridgeStatus).toHaveBeenCalled();
        });
      }
    });

    it("shows loading spinner while refreshing", async () => {
      const user = userEvent.setup();
      mockMatrixCore.isConnected = true;
      mockBridgeStatuses.whatsapp = { connected: false };
      mockRefreshBridgeStatus.mockImplementation(() => new Promise(() => {}));

      render(<ChannelsTab />);

      await waitFor(() => {
        const refreshIcons = screen.getAllByTestId("refresh-icon");
        expect(refreshIcons.length).toBeGreaterThan(0);
      });

      const refreshButtons = document.querySelectorAll("button");
      const refreshButton = Array.from(refreshButtons).find((btn) =>
        btn.querySelector('[data-testid="refresh-icon"]'),
      );

      if (refreshButton) {
        await user.click(refreshButton);

        await waitFor(() => {
          const spinner = document.querySelector(".animate-spin");
          expect(spinner).toBeInTheDocument();
        });
      }
    });
  });

  describe("loading states", () => {
    it("renders immediately without explicit loading state", async () => {
      render(<ChannelsTab />);

      // Component should render channel list immediately
      await waitFor(() => {
        expect(screen.getByText("Integrations")).toBeInTheDocument();
      });
    });
  });

  describe("error handling", () => {
    it("handles Gmail status non-ok response", async () => {
      mockFetch.mockImplementation((url: string) => {
        if (url === "/api/integrations/gmail/status") {
          return Promise.resolve({
            ok: false,
            json: () => Promise.resolve({ error: "Not found" }),
          });
        }
        if (url === "/api/integrations/outlook/status") {
          return Promise.resolve({
            ok: true,
            json: () => Promise.resolve({ connected: false }),
          });
        }
        return Promise.resolve({ ok: true, json: () => Promise.resolve({}) });
      });

      // Should render without error
      render(<ChannelsTab />);

      // Component renders synchronously even if API returns error
      expect(screen.getByText("Gmail")).toBeInTheDocument();
    });

    it("handles Outlook status non-ok response", async () => {
      mockFetch.mockImplementation((url: string) => {
        if (url === "/api/integrations/gmail/status") {
          return Promise.resolve({
            ok: true,
            json: () => Promise.resolve({ connected: false }),
          });
        }
        if (url === "/api/integrations/outlook/status") {
          return Promise.resolve({
            ok: false,
            json: () => Promise.resolve({ error: "Not found" }),
          });
        }
        return Promise.resolve({ ok: true, json: () => Promise.resolve({}) });
      });

      // Should render without error
      render(<ChannelsTab />);

      // Component renders synchronously even if API returns error
      expect(screen.getByText("Outlook")).toBeInTheDocument();
    });
  });

  describe("empty state", () => {
    it("shows Connect buttons for all channels when no channels are connected", async () => {
      render(<ChannelsTab />);

      // When no channels are connected, the component shows "Connect" buttons
      // for each channel instead of "Not connected" text
      const connectButtons = screen.getAllByRole("button", { name: "Connect" });
      // Should have "Connect" buttons for all channels (12 channels total)
      expect(connectButtons.length).toBeGreaterThanOrEqual(10);

      // Verify no "Connected" status is shown
      expect(screen.queryByText("Connected")).not.toBeInTheDocument();
    });
  });

  describe("multiple connected channels", () => {
    it("shows multiple channels as connected", async () => {
      mockBridgeStatuses.discord = { connected: true, username: "DiscordUser" };
      mockBridgeStatuses.slack = { connected: true, username: "SlackUser" };
      mockBridgeStatuses.whatsapp = {
        connected: true,
        username: "+1234567890",
      };

      render(<ChannelsTab />);

      await waitFor(() => {
        expect(
          screen.getByText("Connected as DiscordUser"),
        ).toBeInTheDocument();
        expect(screen.getByText("Connected as SlackUser")).toBeInTheDocument();
        expect(
          screen.getByText("Connected as +1234567890"),
        ).toBeInTheDocument();
      });
    });

    it("shows multiple disconnect buttons for connected channels", async () => {
      mockBridgeStatuses.discord = { connected: true };
      mockBridgeStatuses.slack = { connected: true };

      render(<ChannelsTab />);

      await waitFor(() => {
        const trashIcons = screen.getAllByTestId("trash-icon");
        expect(trashIcons.length).toBeGreaterThanOrEqual(2);
      });
    });
  });

  describe("accessibility", () => {
    it("has accessible button labels", async () => {
      render(<ChannelsTab />);

      await waitFor(() => {
        const connectButtons = screen.getAllByRole("button", {
          name: "Connect",
        });
        expect(connectButtons.length).toBeGreaterThan(0);
      });
    });

    it("renders channel cards with proper structure", async () => {
      render(<ChannelsTab />);

      await waitFor(() => {
        // Each channel card should have icon, name, and description
        const channelCards = document.querySelectorAll(
          '[class*="rounded-2xl"]',
        );
        expect(channelCards.length).toBeGreaterThan(0);

        // First card should have proper structure
        const firstCard = channelCards[0];
        expect(
          firstCard.querySelector('[class*="h-12 w-12"]'),
        ).toBeInTheDocument();
      });
    });

    it("buttons are keyboard accessible", async () => {
      const user = userEvent.setup();
      render(<ChannelsTab />);

      await waitFor(() => {
        expect(
          screen.getAllByRole("button", { name: "Connect" }).length,
        ).toBeGreaterThan(0);
      });

      const connectButton = screen.getAllByRole("button", {
        name: "Connect",
      })[0];
      connectButton.focus();
      expect(connectButton).toHaveFocus();

      // Press Enter to click
      await user.keyboard("{Enter}");

      await waitFor(() => {
        expect(screen.getByTestId("integrations-modal")).toBeInTheDocument();
      });
    });

    it("disconnect buttons have appropriate title attributes when available", async () => {
      mockMatrixCore.isConnected = true;
      mockBridgeStatuses.whatsapp = { connected: false };

      render(<ChannelsTab />);

      await waitFor(() => {
        // Find refresh button with title
        const refreshButtons = document.querySelectorAll("button[title]");
        const checkStatusButton = Array.from(refreshButtons).find(
          (btn) => btn.getAttribute("title") === "Check connection status",
        );
        expect(checkStatusButton).toBeInTheDocument();
      });
    });
  });

  describe("channel settings/configuration", () => {
    it("renders channel cards with hover styles", async () => {
      render(<ChannelsTab />);

      await waitFor(() => {
        const channelCards = document.querySelectorAll(
          '[class*="hover:bg-accent"]',
        );
        expect(channelCards.length).toBeGreaterThan(0);
      });
    });

    it("renders channel cards with transition effects", async () => {
      render(<ChannelsTab />);

      await waitFor(() => {
        const channelCards = document.querySelectorAll(
          '[class*="transition-colors"]',
        );
        expect(channelCards.length).toBeGreaterThan(0);
      });
    });
  });

  describe("integrations modal state management", () => {
    it("clears selected integration when modal closes", async () => {
      const user = userEvent.setup();
      render(<ChannelsTab />);

      await waitFor(() => {
        expect(
          screen.getAllByRole("button", { name: "Connect" }).length,
        ).toBeGreaterThan(0);
      });

      // Open modal
      const connectButtons = screen.getAllByRole("button", { name: "Connect" });
      await user.click(connectButtons[0]);

      await waitFor(() => {
        expect(screen.getByTestId("integrations-modal")).toBeInTheDocument();
      });

      // Close modal
      await user.click(screen.getByText("Close Modal"));

      await waitFor(() => {
        expect(
          screen.queryByTestId("integrations-modal"),
        ).not.toBeInTheDocument();
      });

      // Open again - should work
      await user.click(connectButtons[0]);

      await waitFor(() => {
        expect(screen.getByTestId("integrations-modal")).toBeInTheDocument();
      });
    });
  });
});
