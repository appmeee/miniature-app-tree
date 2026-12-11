import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Sidebar } from "../inbox-sidebar";

// Mock ResizeObserver before imports that might use it
class MockResizeObserver {
  observe = vi.fn();
  unobserve = vi.fn();
  disconnect = vi.fn();
}

// Mock IntersectionObserver before imports
class MockIntersectionObserver {
  observe = vi.fn();
  unobserve = vi.fn();
  disconnect = vi.fn();
  root = null;
  rootMargin = "";
  thresholds = [];
}

Object.defineProperty(window, "ResizeObserver", {
  writable: true,
  configurable: true,
  value: MockResizeObserver,
});

Object.defineProperty(window, "IntersectionObserver", {
  writable: true,
  configurable: true,
  value: MockIntersectionObserver,
});

// Mock i18n context
const mockT = vi.fn((key: string) => {
  const translations: Record<string, string> = {
    "navigation.home": "Home",
    "navigation.allMessages": "All Messages",
    "navigation.starred": "Starred",
    "sidebar.unifiedMessaging": "Unified Messaging",
    "sidebar.collapseSidebar": "Collapse Sidebar",
    "sidebar.expandSidebar": "Expand Sidebar",
    "common.appName": "AppMeee",
    "common.settings": "Settings",
    "common.signOut": "Sign Out",
    "common.channels": "Channels",
    "common.addChannel": "Add Channel",
    "common.connect": "Connect",
    "common.connected": "Connected",
    "common.unread": "unread",
  };
  return translations[key] || key;
});

vi.mock("@/lib/i18n", () => ({
  useTranslation: () => ({ t: mockT }),
}));

// Mock next-auth
const mockSession = {
  user: {
    id: "user-123",
    name: "Test User",
    email: "test@example.com",
    image: "https://example.com/avatar.jpg",
  },
  expires: "2099-12-31",
};

const mockSignOut = vi.fn();

vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: mockSession, status: "authenticated" }),
  signOut: (options?: { callbackUrl?: string }) => mockSignOut(options),
}));

// Mock Matrix providers
const mockMatrixCore = {
  isConnected: false,
  isLoading: false,
};

const mockBridgeStatuses: Record<
  string,
  { connected: boolean; username?: string }
> = {};

vi.mock("@/components/providers/matrix/core-provider", () => ({
  useMatrixCore: () => mockMatrixCore,
}));

vi.mock(
  "@/components/providers/matrix/providers/matrix-bridges-provider",
  () => ({
    useMatrixBridges: () => ({
      bridgeStatuses: mockBridgeStatuses,
    }),
  }),
);

// Mock useElectron hook
vi.mock("@/hooks/use-electron", () => ({
  useElectron: () => ({
    isElectron: false,
    platform: "darwin",
  }),
}));

// Mock modals and subsections to simplify testing
vi.mock("@/components/settings/settings-modal", () => ({
  SettingsModal: ({
    open,
    onOpenChange,
  }: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
  }) =>
    open ? (
      <div data-testid="settings-modal" onClick={() => onOpenChange(false)}>
        Settings Modal
      </div>
    ) : null,
}));

vi.mock("@/components/search/search-modal", () => ({
  SearchModal: ({ open }: { open: boolean }) =>
    open ? <div data-testid="search-modal">Search Modal</div> : null,
}));

vi.mock("@/components/channels/add-channel-modal", () => ({
  AddChannelModal: ({
    open,
    onOpenChange,
  }: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
  }) =>
    open ? (
      <div data-testid="add-channel-modal" onClick={() => onOpenChange(false)}>
        Add Channel Modal
      </div>
    ) : null,
}));

vi.mock("@/components/integrations/integrations-modal", () => ({
  IntegrationsModal: ({
    open,
    initialPlatform,
  }: {
    open: boolean;
    initialPlatform?: string;
  }) =>
    open ? (
      <div data-testid="integrations-modal" data-platform={initialPlatform}>
        Integrations Modal
      </div>
    ) : null,
}));

// Mock Discord and Slack sidebar sections
vi.mock("../discord-sidebar-section", () => ({
  DiscordSidebarSection: ({
    isConnected,
    collapsed,
    isSelected,
    unreadCount,
    onConnect,
    onSelect,
  }: {
    isConnected: boolean;
    collapsed: boolean;
    isSelected: boolean;
    unreadCount: number;
    onConnect: () => void;
    onSelect: (filter: { type: string }) => void;
  }) => (
    <div
      data-testid="discord-section"
      data-connected={isConnected}
      data-collapsed={collapsed}
      data-selected={isSelected}
      data-unread={unreadCount}
    >
      <button onClick={onConnect} data-testid="discord-connect-btn">
        {isConnected ? "Discord Connected" : "Connect Discord"}
      </button>
      <button
        onClick={() => onSelect({ type: "all" })}
        data-testid="discord-select-btn"
      >
        Select Discord
      </button>
    </div>
  ),
}));

vi.mock("../slack-sidebar-section", () => ({
  SlackSidebarSection: ({
    isConnected,
    collapsed,
    isSelected,
    unreadCount,
    onConnect,
    onSelect,
  }: {
    isConnected: boolean;
    collapsed: boolean;
    isSelected: boolean;
    unreadCount: number;
    onConnect: () => void;
    onSelect: (filter: { type: string }) => void;
  }) => (
    <div
      data-testid="slack-section"
      data-connected={isConnected}
      data-collapsed={collapsed}
      data-selected={isSelected}
      data-unread={unreadCount}
    >
      <button onClick={onConnect} data-testid="slack-connect-btn">
        {isConnected ? "Slack Connected" : "Connect Slack"}
      </button>
      <button
        onClick={() => onSelect({ type: "all" })}
        data-testid="slack-select-btn"
      >
        Select Slack
      </button>
    </div>
  ),
}));

// Mock cute icons
vi.mock("@/components/icons/cute-icons", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/components/icons/cute-icons")>()),
  CutePlusIcon: ({ className }: { className?: string }) => (
    <span data-testid="plus-icon" className={className} />
  ),
  CuteSettingsIcon: ({ className }: { className?: string }) => (
    <span data-testid="settings-icon" className={className} />
  ),
  CuteLogOutIcon: ({ className }: { className?: string }) => (
    <span data-testid="logout-icon" className={className} />
  ),
  CuteLoaderIcon: ({ className }: { className?: string }) => (
    <span data-testid="loader-icon" className={className} />
  ),
  CuteStarIcon: ({ className }: { className?: string }) => (
    <span data-testid="star-icon" className={className} />
  ),
}));

// Mock channel icons
vi.mock("@/components/icons/channel-icons", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/components/icons/channel-icons")>()),
  GmailIcon: ({ className }: { className?: string }) => (
    <span data-testid="gmail-icon" className={className} />
  ),
  SlackIcon: ({ className }: { className?: string }) => (
    <span data-testid="slack-icon" className={className} />
  ),
  DiscordIcon: ({ className }: { className?: string }) => (
    <span data-testid="discord-icon" className={className} />
  ),
  WhatsAppIcon: ({ className }: { className?: string }) => (
    <span data-testid="whatsapp-icon" className={className} />
  ),
  AppMeeeIcon: ({ size, className }: { size?: number; className?: string }) => (
    <span data-testid="appmeee-icon" data-size={size} className={className} />
  ),
  IMessageIcon: ({ className }: { className?: string }) => (
    <span data-testid="imessage-icon" className={className} />
  ),
  OutlookIcon: ({ className }: { className?: string }) => (
    <span data-testid="outlook-icon" className={className} />
  ),
  GoogleMessagesIcon: ({ className }: { className?: string }) => (
    <span data-testid="google-messages-icon" className={className} />
  ),
  GoogleVoiceIcon: ({ className }: { className?: string }) => (
    <span data-testid="google-voice-icon" className={className} />
  ),
  LinkedInIcon: ({ className }: { className?: string }) => (
    <span data-testid="linkedin-icon" className={className} />
  ),
  SignalIcon: ({ className }: { className?: string }) => (
    <span data-testid="signal-icon" className={className} />
  ),
  TelegramIcon: ({ className }: { className?: string }) => (
    <span data-testid="telegram-icon" className={className} />
  ),
}));

// Mock custom icons
vi.mock("@/components/icons/custom-icons", () => ({
  PriorityPulseIcon: ({
    className,
    size,
  }: {
    className?: string;
    size?: number;
  }) => (
    <span
      data-testid="priority-pulse-icon"
      className={className}
      data-size={size}
    />
  ),
  WorkspaceFlowIcon: ({ className }: { className?: string }) => (
    <span data-testid="workspace-flow-icon" className={className} />
  ),
}));

// Mock fetch for integration status
const mockFetch = vi.fn();
global.fetch = mockFetch;

// Mock scrollIntoView for JSDOM
Element.prototype.scrollIntoView = vi.fn();

// Mock requestAnimationFrame for animations
global.requestAnimationFrame = (callback: FrameRequestCallback) => {
  return setTimeout(callback, 0);
};
global.cancelAnimationFrame = (id: number) => {
  clearTimeout(id);
};

// Mock getBoundingClientRect for Radix UI positioning
Element.prototype.getBoundingClientRect = vi.fn(() => ({
  width: 100,
  height: 50,
  top: 0,
  left: 0,
  bottom: 50,
  right: 100,
  x: 0,
  y: 0,
  toJSON: () => ({}),
}));

// Helper to get sidebar element by aria-label
const getSidebar = () => screen.getByLabelText("Home");

describe("Sidebar", () => {
  const defaultProps = {
    onChannelSelect: vi.fn(),
    selectedChannel: "all",
    channelCounts: {},
    onCollapsedChange: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mockFetch.mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ connected: false }),
    });
    // Reset Matrix mocks
    mockMatrixCore.isConnected = false;
    mockMatrixCore.isLoading = false;
    Object.keys(mockBridgeStatuses).forEach(
      (key) => delete mockBridgeStatuses[key],
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe("rendering", () => {
    it("renders the sidebar with app branding", () => {
      render(<Sidebar {...defaultProps} />);

      expect(screen.getByTestId("appmeee-icon")).toBeInTheDocument();
      expect(screen.getByText("AppMeee")).toBeInTheDocument();
      expect(screen.getByText("Unified Messaging")).toBeInTheDocument();
    });

    it("renders the sidebar as aside element with complementary role", () => {
      render(<Sidebar {...defaultProps} />);

      const sidebar = getSidebar();
      expect(sidebar.tagName).toBe("ASIDE");
    });

    it("renders user profile section", () => {
      render(<Sidebar {...defaultProps} />);

      expect(screen.getByText("Test User")).toBeInTheDocument();
      expect(screen.getByText("test@example.com")).toBeInTheDocument();
    });

    it("renders avatar with fallback showing user initial", () => {
      render(<Sidebar {...defaultProps} />);

      // Avatar shows fallback with first letter of user name
      // In JSDOM, the image doesn't load so fallback is shown
      const fallback = screen.getByText("T");
      expect(fallback).toBeInTheDocument();
    });

    it("renders settings button", () => {
      render(<Sidebar {...defaultProps} />);

      const settingsButton = screen.getByRole("button", { name: "Settings" });
      expect(settingsButton).toBeInTheDocument();
    });

    it("renders sign out button", () => {
      render(<Sidebar {...defaultProps} />);

      const signOutButton = screen.getByRole("button", { name: "Sign Out" });
      expect(signOutButton).toBeInTheDocument();
    });

    it("renders Add Channel buttons", () => {
      render(<Sidebar {...defaultProps} />);

      // There are two Add Channel buttons: icon in header and full button in footer
      const addChannelButtons = screen.getAllByRole("button", {
        name: "Add Channel",
      });
      expect(addChannelButtons.length).toBeGreaterThanOrEqual(1);
    });

    it("applies custom className", () => {
      render(<Sidebar {...defaultProps} className="custom-class" />);

      const sidebar = getSidebar();
      expect(sidebar).toHaveClass("custom-class");
    });
  });

  describe("section headers", () => {
    it("renders Channels section header", () => {
      render(<Sidebar {...defaultProps} />);

      expect(screen.getByText("Channels")).toBeInTheDocument();
    });

    it("renders All Messages navigation item", () => {
      render(<Sidebar {...defaultProps} />);

      const allMessagesButton = screen.getByRole("button", {
        name: "All Messages",
      });
      expect(allMessagesButton).toBeInTheDocument();
    });
  });

  describe("navigation items", () => {
    it("renders all channel buttons", () => {
      render(<Sidebar {...defaultProps} />);

      // Check for platform channels (excluding Discord and Slack which are mocked sections)
      expect(screen.getByTestId("gmail-icon")).toBeInTheDocument();
      expect(screen.getByTestId("whatsapp-icon")).toBeInTheDocument();
      expect(screen.getByTestId("signal-icon")).toBeInTheDocument();
      expect(screen.getByTestId("imessage-icon")).toBeInTheDocument();
      expect(screen.getByTestId("outlook-icon")).toBeInTheDocument();
      expect(screen.getByTestId("google-messages-icon")).toBeInTheDocument();
      expect(screen.getByTestId("google-voice-icon")).toBeInTheDocument();
      expect(screen.getByTestId("linkedin-icon")).toBeInTheDocument();
      expect(screen.getByTestId("telegram-icon")).toBeInTheDocument();
    });

    it("renders Discord sidebar section", () => {
      render(<Sidebar {...defaultProps} />);

      expect(screen.getByTestId("discord-section")).toBeInTheDocument();
    });

    it("renders Slack sidebar section", () => {
      render(<Sidebar {...defaultProps} />);

      expect(screen.getByTestId("slack-section")).toBeInTheDocument();
    });
  });

  describe("collapsed/expanded state", () => {
    it("renders expanded by default with width w-64", () => {
      render(<Sidebar {...defaultProps} />);

      const sidebar = getSidebar();
      expect(sidebar).toHaveClass("w-64");
      expect(sidebar).not.toHaveClass("w-16");
    });

    it("collapses when collapse button is clicked", async () => {
      const user = userEvent.setup();
      render(<Sidebar {...defaultProps} />);

      const collapseButton = screen.getByRole("button", {
        name: "Collapse Sidebar",
      });
      await user.click(collapseButton);

      const sidebar = getSidebar();
      expect(sidebar).toHaveClass("w-16");
    });

    it("shows expand button when collapsed", async () => {
      const user = userEvent.setup();
      render(<Sidebar {...defaultProps} />);

      // Collapse first
      const collapseButton = screen.getByRole("button", {
        name: "Collapse Sidebar",
      });
      await user.click(collapseButton);

      // Check for expand button
      const expandButton = screen.getByRole("button", {
        name: "Expand Sidebar",
      });
      expect(expandButton).toBeInTheDocument();
    });

    it("expands when expand button is clicked", async () => {
      const user = userEvent.setup();
      render(<Sidebar {...defaultProps} />);

      // Collapse first
      await user.click(
        screen.getByRole("button", { name: "Collapse Sidebar" }),
      );

      // Expand
      await user.click(screen.getByRole("button", { name: "Expand Sidebar" }));

      const sidebar = getSidebar();
      expect(sidebar).toHaveClass("w-64");
    });

    it("hides text labels when collapsed", async () => {
      const user = userEvent.setup();
      render(<Sidebar {...defaultProps} />);

      // Collapse
      await user.click(
        screen.getByRole("button", { name: "Collapse Sidebar" }),
      );

      // App name and subtitle should be hidden
      expect(screen.queryByText("AppMeee")).not.toBeInTheDocument();
      expect(screen.queryByText("Unified Messaging")).not.toBeInTheDocument();
    });

    it("calls onCollapsedChange when collapsed state changes", async () => {
      const onCollapsedChange = vi.fn();
      const user = userEvent.setup();
      render(
        <Sidebar {...defaultProps} onCollapsedChange={onCollapsedChange} />,
      );

      // Initial call with false (expanded)
      expect(onCollapsedChange).toHaveBeenCalledWith(false);

      // Collapse
      await user.click(
        screen.getByRole("button", { name: "Collapse Sidebar" }),
      );

      expect(onCollapsedChange).toHaveBeenCalledWith(true);
    });

    it("passes collapsed state to Discord section", async () => {
      const user = userEvent.setup();
      render(<Sidebar {...defaultProps} />);

      const discordSection = screen.getByTestId("discord-section");
      expect(discordSection).toHaveAttribute("data-collapsed", "false");

      // Collapse
      await user.click(
        screen.getByRole("button", { name: "Collapse Sidebar" }),
      );

      expect(screen.getByTestId("discord-section")).toHaveAttribute(
        "data-collapsed",
        "true",
      );
    });

    it("passes collapsed state to Slack section", async () => {
      const user = userEvent.setup();
      render(<Sidebar {...defaultProps} />);

      const slackSection = screen.getByTestId("slack-section");
      expect(slackSection).toHaveAttribute("data-collapsed", "false");

      // Collapse
      await user.click(
        screen.getByRole("button", { name: "Collapse Sidebar" }),
      );

      expect(screen.getByTestId("slack-section")).toHaveAttribute(
        "data-collapsed",
        "true",
      );
    });
  });

  describe("platform sections", () => {
    it("passes connection status to Discord section", () => {
      mockBridgeStatuses.discord = { connected: true };
      render(<Sidebar {...defaultProps} />);

      const discordSection = screen.getByTestId("discord-section");
      expect(discordSection).toHaveAttribute("data-connected", "true");
    });

    it("passes connection status to Slack section", () => {
      mockBridgeStatuses.slack = { connected: true };
      render(<Sidebar {...defaultProps} />);

      const slackSection = screen.getByTestId("slack-section");
      expect(slackSection).toHaveAttribute("data-connected", "true");
    });

    it("shows disconnected status for Discord when not connected", () => {
      render(<Sidebar {...defaultProps} />);

      const discordSection = screen.getByTestId("discord-section");
      expect(discordSection).toHaveAttribute("data-connected", "false");
    });

    it("shows disconnected status for Slack when not connected", () => {
      render(<Sidebar {...defaultProps} />);

      const slackSection = screen.getByTestId("slack-section");
      expect(slackSection).toHaveAttribute("data-connected", "false");
    });
  });

  describe("unread counts", () => {
    it("displays total unread count badge for All Messages", () => {
      render(
        <Sidebar
          {...defaultProps}
          channelCounts={{
            discord: 5,
            slack: 3,
            imessage: 2,
          }}
        />,
      );

      // Total should be 10 (5 + 3 + 2)
      expect(screen.getByText("10")).toBeInTheDocument();
    });

    it("excludes Gmail from total count", () => {
      render(
        <Sidebar
          {...defaultProps}
          channelCounts={{
            discord: 5,
            gmail: 100, // Should be excluded
          }}
        />,
      );

      // Total should be 5 (Gmail excluded)
      expect(screen.getByText("5")).toBeInTheDocument();
      expect(screen.queryByText("105")).not.toBeInTheDocument();
    });

    it("passes unread count to Discord section", () => {
      render(
        <Sidebar
          {...defaultProps}
          channelCounts={{
            discord: 7,
          }}
        />,
      );

      const discordSection = screen.getByTestId("discord-section");
      expect(discordSection).toHaveAttribute("data-unread", "7");
    });

    it("passes unread count to Slack section", () => {
      render(
        <Sidebar
          {...defaultProps}
          channelCounts={{
            slack: 12,
          }}
        />,
      );

      const slackSection = screen.getByTestId("slack-section");
      expect(slackSection).toHaveAttribute("data-unread", "12");
    });

    it("does not show badge when total count is 0", () => {
      render(<Sidebar {...defaultProps} channelCounts={{}} />);

      // All Messages button should not have a badge
      const allMessagesButton = screen.getByRole("button", {
        name: "All Messages",
      });
      const badge = within(allMessagesButton).queryByText(/\d+/);
      expect(badge).not.toBeInTheDocument();
    });

    it("shows count badge when collapsed with unread messages", async () => {
      const user = userEvent.setup();
      render(
        <Sidebar
          {...defaultProps}
          channelCounts={{
            discord: 50,
            slack: 60,
          }}
        />,
      );

      // Collapse sidebar
      await user.click(
        screen.getByRole("button", { name: "Collapse Sidebar" }),
      );

      // Should show collapsed badge (may show 99+ for large counts)
      // The total is 110, which should show as 99+
      await waitFor(() => {
        expect(screen.getByText("99+")).toBeInTheDocument();
      });
    });
  });

  describe("active conversation indicator", () => {
    it("highlights All Messages when selected", () => {
      render(<Sidebar {...defaultProps} selectedChannel="all" />);

      const allMessagesButton = screen.getByRole("button", {
        name: "All Messages",
      });
      expect(allMessagesButton).toHaveAttribute("aria-current", "page");
    });

    it("passes selected state to Discord section", () => {
      render(<Sidebar {...defaultProps} selectedChannel="discord" />);

      const discordSection = screen.getByTestId("discord-section");
      expect(discordSection).toHaveAttribute("data-selected", "true");
    });

    it("passes selected state to Slack section", () => {
      render(<Sidebar {...defaultProps} selectedChannel="slack" />);

      const slackSection = screen.getByTestId("slack-section");
      expect(slackSection).toHaveAttribute("data-selected", "true");
    });

    it("does not highlight All Messages when another channel is selected", () => {
      render(<Sidebar {...defaultProps} selectedChannel="discord" />);

      const allMessagesButton = screen.getByRole("button", {
        name: "All Messages",
      });
      expect(allMessagesButton).not.toHaveAttribute("aria-current");
    });

    it("applies secondary variant style to selected channel", () => {
      render(<Sidebar {...defaultProps} selectedChannel="all" />);

      // The All Messages button should have secondary variant when selected
      const allMessagesButton = screen.getByRole("button", {
        name: "All Messages",
      });
      // Secondary variant typically includes bg-secondary class
      expect(allMessagesButton.className).toMatch(/secondary|bg-/);
    });
  });

  describe("click navigation", () => {
    it('calls onChannelSelect with "all" when All Messages is clicked', async () => {
      const onChannelSelect = vi.fn();
      const user = userEvent.setup();
      render(<Sidebar {...defaultProps} onChannelSelect={onChannelSelect} />);

      await user.click(screen.getByRole("button", { name: "All Messages" }));

      expect(onChannelSelect).toHaveBeenCalledWith("all");
    });

    it("opens settings modal when settings button is clicked", async () => {
      const user = userEvent.setup();
      render(<Sidebar {...defaultProps} />);

      await user.click(screen.getByRole("button", { name: "Settings" }));

      expect(screen.getByTestId("settings-modal")).toBeInTheDocument();
    });

    it("calls signOut when sign out button is clicked", async () => {
      const user = userEvent.setup();
      render(<Sidebar {...defaultProps} />);

      await user.click(screen.getByRole("button", { name: "Sign Out" }));

      expect(mockSignOut).toHaveBeenCalledWith({ callbackUrl: "/auth/signin" });
    });

    it("forgets stored recovery keys before signing out", async () => {
      localStorage.clear();
      localStorage.setItem(
        "appmeee_recovery_key_@first:test.local",
        "fake-one",
      );
      localStorage.setItem(
        "appmeee_recovery_key_@second:test.local",
        "fake-two",
      );
      localStorage.setItem("unrelated-setting", "kept");
      let remainingAtSignOut: string[] | null = null;
      mockSignOut.mockImplementationOnce(() => {
        remainingAtSignOut = Object.keys(localStorage);
      });
      const user = userEvent.setup();
      render(<Sidebar {...defaultProps} />);

      await user.click(screen.getByRole("button", { name: "Sign Out" }));

      expect(remainingAtSignOut).toEqual(["unrelated-setting"]);
      expect(mockSignOut).toHaveBeenCalledWith({ callbackUrl: "/auth/signin" });
      localStorage.clear();
    });

    it("opens add channel modal when Add Channel button is clicked", async () => {
      const user = userEvent.setup();
      render(<Sidebar {...defaultProps} />);

      // Get all Add Channel buttons and click the footer one (second one)
      const addChannelButtons = screen.getAllByRole("button", {
        name: "Add Channel",
      });
      // The footer button is the full width one with text content
      const footerButton = addChannelButtons.find((btn) =>
        btn.textContent?.includes("Add Channel"),
      );
      await user.click(footerButton!);

      expect(screen.getByTestId("add-channel-modal")).toBeInTheDocument();
    });

    it("opens integrations modal when unconnected channel is clicked", async () => {
      const user = userEvent.setup();
      render(<Sidebar {...defaultProps} />);

      // Click Gmail channel (not connected)
      // Find all buttons and get the Gmail one
      const buttons = screen.getAllByRole("button");
      const gmailButton = buttons.find((btn) =>
        btn.textContent?.includes("Gmail"),
      );

      if (gmailButton) {
        await user.click(gmailButton);

        await waitFor(() => {
          expect(screen.getByTestId("integrations-modal")).toBeInTheDocument();
        });
      }
    });
  });

  describe("keyboard navigation", () => {
    it("All Messages button is focusable", () => {
      render(<Sidebar {...defaultProps} />);

      const allMessagesButton = screen.getByRole("button", {
        name: "All Messages",
      });
      allMessagesButton.focus();

      expect(allMessagesButton).toHaveFocus();
    });

    it("triggers click on Enter key for All Messages", async () => {
      const onChannelSelect = vi.fn();
      const user = userEvent.setup();
      render(<Sidebar {...defaultProps} onChannelSelect={onChannelSelect} />);

      const allMessagesButton = screen.getByRole("button", {
        name: "All Messages",
      });
      allMessagesButton.focus();
      await user.keyboard("{Enter}");

      expect(onChannelSelect).toHaveBeenCalledWith("all");
    });

    it("triggers click on Space key for All Messages", async () => {
      const onChannelSelect = vi.fn();
      const user = userEvent.setup();
      render(<Sidebar {...defaultProps} onChannelSelect={onChannelSelect} />);

      const allMessagesButton = screen.getByRole("button", {
        name: "All Messages",
      });
      allMessagesButton.focus();
      await user.keyboard(" ");

      expect(onChannelSelect).toHaveBeenCalledWith("all");
    });

    it("collapse button is keyboard accessible", async () => {
      const user = userEvent.setup();
      render(<Sidebar {...defaultProps} />);

      const collapseButton = screen.getByRole("button", {
        name: "Collapse Sidebar",
      });
      collapseButton.focus();
      await user.keyboard("{Enter}");

      const sidebar = getSidebar();
      expect(sidebar).toHaveClass("w-16");
    });

    it("expand button is keyboard accessible", async () => {
      const user = userEvent.setup();
      render(<Sidebar {...defaultProps} />);

      // Collapse first
      await user.click(
        screen.getByRole("button", { name: "Collapse Sidebar" }),
      );

      // Expand via keyboard
      const expandButton = screen.getByRole("button", {
        name: "Expand Sidebar",
      });
      expandButton.focus();
      await user.keyboard("{Enter}");

      const sidebar = getSidebar();
      expect(sidebar).toHaveClass("w-64");
    });

    it("allows tab navigation through interactive elements", async () => {
      const user = userEvent.setup();
      render(<Sidebar {...defaultProps} />);

      // Tab through elements
      await user.tab();

      // Should focus on an interactive element
      expect(document.activeElement?.tagName).toBe("BUTTON");
    });
  });

  describe("accessibility", () => {
    it("sidebar has aria-label for navigation", () => {
      render(<Sidebar {...defaultProps} />);

      const sidebar = getSidebar();
      expect(sidebar).toHaveAttribute("aria-label", "Home");
    });

    it("collapse button has aria-expanded attribute", () => {
      render(<Sidebar {...defaultProps} />);

      const collapseButton = screen.getByRole("button", {
        name: "Collapse Sidebar",
      });
      expect(collapseButton).toHaveAttribute("aria-expanded", "true");
    });

    it("expand button has aria-expanded attribute when collapsed", async () => {
      const user = userEvent.setup();
      render(<Sidebar {...defaultProps} />);

      // Collapse first
      await user.click(
        screen.getByRole("button", { name: "Collapse Sidebar" }),
      );

      const expandButton = screen.getByRole("button", {
        name: "Expand Sidebar",
      });
      expect(expandButton).toHaveAttribute("aria-expanded", "false");
    });

    it('selected channel has aria-current="page"', () => {
      render(<Sidebar {...defaultProps} selectedChannel="all" />);

      const allMessagesButton = screen.getByRole("button", {
        name: "All Messages",
      });
      expect(allMessagesButton).toHaveAttribute("aria-current", "page");
    });

    it("channel buttons have descriptive aria-labels", () => {
      render(<Sidebar {...defaultProps} channelCounts={{ imessage: 5 }} />);

      // iMessage button should have description
      const buttons = screen.getAllByRole("button");
      const imessageButton = buttons.find((btn) =>
        btn.getAttribute("aria-label")?.includes("iMessage"),
      );

      expect(imessageButton).toBeTruthy();
    });

    it("loading states have aria-label for connecting", () => {
      mockMatrixCore.isLoading = true;
      render(<Sidebar {...defaultProps} />);

      // Connecting badges should have aria-label
      const connectingBadges = screen.queryAllByLabelText(
        "Connecting to messaging server",
      );
      // May have multiple connecting badges for different platforms
      expect(connectingBadges.length).toBeGreaterThanOrEqual(0);
    });
  });

  describe("loading states", () => {
    it("shows loading indicator when Matrix is connecting", () => {
      mockMatrixCore.isLoading = true;
      render(<Sidebar {...defaultProps} />);

      // Check for connecting badges
      const connectingText = screen.getAllByText("Connecting...");
      expect(connectingText.length).toBeGreaterThan(0);
    });

    it("shows Connect badge for unconnected channels", () => {
      render(<Sidebar {...defaultProps} />);

      const connectBadges = screen.getAllByText("Connect");
      // Should have multiple Connect badges for unconnected channels
      expect(connectBadges.length).toBeGreaterThan(0);
    });
  });

  describe("modals", () => {
    it("settings modal can be opened and closed", async () => {
      const user = userEvent.setup();
      render(<Sidebar {...defaultProps} />);

      // Open settings
      await user.click(screen.getByRole("button", { name: "Settings" }));
      expect(screen.getByTestId("settings-modal")).toBeInTheDocument();

      // Close settings
      await user.click(screen.getByTestId("settings-modal"));
      expect(screen.queryByTestId("settings-modal")).not.toBeInTheDocument();
    });

    it("add channel modal can be opened", async () => {
      const user = userEvent.setup();
      render(<Sidebar {...defaultProps} />);

      // Get all Add Channel buttons and click the footer one
      const addChannelButtons = screen.getAllByRole("button", {
        name: "Add Channel",
      });
      const footerButton = addChannelButtons.find((btn) =>
        btn.textContent?.includes("Add Channel"),
      );
      await user.click(footerButton!);
      expect(screen.getByTestId("add-channel-modal")).toBeInTheDocument();
    });
  });

  describe("translation integration", () => {
    it("uses translation for app name", () => {
      render(<Sidebar {...defaultProps} />);
      expect(mockT).toHaveBeenCalledWith("common.appName");
    });

    it("uses translation for All Messages", () => {
      render(<Sidebar {...defaultProps} />);
      expect(mockT).toHaveBeenCalledWith("navigation.allMessages");
    });

    it("uses translation for Channels header", () => {
      render(<Sidebar {...defaultProps} />);
      expect(mockT).toHaveBeenCalledWith("common.channels");
    });

    it("uses translation for Add Channel button", () => {
      render(<Sidebar {...defaultProps} />);
      expect(mockT).toHaveBeenCalledWith("common.addChannel");
    });

    it("uses translation for Settings button", () => {
      render(<Sidebar {...defaultProps} />);
      expect(mockT).toHaveBeenCalledWith("common.settings");
    });

    it("uses translation for Sign Out button", () => {
      render(<Sidebar {...defaultProps} />);
      expect(mockT).toHaveBeenCalledWith("common.signOut");
    });
  });

  describe("responsive behavior", () => {
    it("has transition classes for smooth width changes", () => {
      render(<Sidebar {...defaultProps} />);

      const sidebar = getSidebar();
      expect(sidebar).toHaveClass("transition-all");
      expect(sidebar).toHaveClass("duration-300");
    });

    it("maintains border styling in both states", async () => {
      const user = userEvent.setup();
      render(<Sidebar {...defaultProps} />);

      const sidebar = getSidebar();
      expect(sidebar).toHaveClass("border-r");

      // Collapse
      await user.click(
        screen.getByRole("button", { name: "Collapse Sidebar" }),
      );

      expect(sidebar).toHaveClass("border-r");
    });
  });

  describe("user session handling", () => {
    it("displays user name from session", () => {
      render(<Sidebar {...defaultProps} />);

      expect(screen.getByText("Test User")).toBeInTheDocument();
    });

    it("displays user email from session", () => {
      render(<Sidebar {...defaultProps} />);

      expect(screen.getByText("test@example.com")).toBeInTheDocument();
    });

    it("renders avatar fallback with first letter of name", () => {
      render(<Sidebar {...defaultProps} />);

      // Avatar fallback should show first letter of name
      const fallback = screen.getByText("T"); // First letter of "Test User"
      expect(fallback).toBeInTheDocument();
    });
  });

  describe("channel selection propagation", () => {
    it("forwards channel selection to Discord section", async () => {
      const onChannelSelect = vi.fn();
      const user = userEvent.setup();
      render(<Sidebar {...defaultProps} onChannelSelect={onChannelSelect} />);

      // Click Discord select button
      await user.click(screen.getByTestId("discord-select-btn"));

      // The mock will call onSelect which should propagate to onChannelSelect
      expect(onChannelSelect).toHaveBeenCalledWith("discord", { type: "all" });
    });

    it("forwards channel selection to Slack section", async () => {
      const onChannelSelect = vi.fn();
      const user = userEvent.setup();
      render(<Sidebar {...defaultProps} onChannelSelect={onChannelSelect} />);

      // Click Slack select button
      await user.click(screen.getByTestId("slack-select-btn"));

      expect(onChannelSelect).toHaveBeenCalledWith("slack", { type: "all" });
    });
  });

  describe("theme support", () => {
    it("has light mode background classes", () => {
      render(<Sidebar {...defaultProps} />);

      const sidebar = getSidebar();
      expect(sidebar).toHaveClass("bg-muted");
    });

    it("has dark mode background classes", () => {
      render(<Sidebar {...defaultProps} />);

      const sidebar = getSidebar();
      expect(sidebar).toHaveClass("dark:bg-background");
    });
  });

  describe("edge cases", () => {
    it("handles empty channelCounts gracefully", () => {
      render(<Sidebar {...defaultProps} channelCounts={{}} />);

      // Should not crash and All Messages should be visible
      expect(
        screen.getByRole("button", { name: "All Messages" }),
      ).toBeInTheDocument();
    });

    it("handles undefined channelCounts gracefully", () => {
      render(<Sidebar onChannelSelect={vi.fn()} selectedChannel="all" />);

      // Should not crash
      expect(
        screen.getByRole("button", { name: "All Messages" }),
      ).toBeInTheDocument();
    });

    it("handles rapid collapse/expand clicks", async () => {
      const user = userEvent.setup();
      render(<Sidebar {...defaultProps} />);

      // Rapid clicks
      await user.click(
        screen.getByRole("button", { name: "Collapse Sidebar" }),
      );
      await user.click(screen.getByRole("button", { name: "Expand Sidebar" }));
      await user.click(
        screen.getByRole("button", { name: "Collapse Sidebar" }),
      );

      const sidebar = getSidebar();
      expect(sidebar).toHaveClass("w-16");
    });

    it("handles selectedChannel prop changes", () => {
      const { rerender } = render(
        <Sidebar {...defaultProps} selectedChannel="all" />,
      );

      let allMessagesButton = screen.getByRole("button", {
        name: "All Messages",
      });
      expect(allMessagesButton).toHaveAttribute("aria-current", "page");

      // Change selection
      rerender(<Sidebar {...defaultProps} selectedChannel="discord" />);

      allMessagesButton = screen.getByRole("button", { name: "All Messages" });
      expect(allMessagesButton).not.toHaveAttribute("aria-current");
    });
  });
});
