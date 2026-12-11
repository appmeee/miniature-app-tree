import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  render,
  screen,
  waitFor,
  within,
  cleanup,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NavRail } from "../nav-rail";

// Mock ResizeObserver for Radix UI components
class ResizeObserverMock {
  observe() {}
  unobserve() {}
  disconnect() {}
}

global.ResizeObserver = ResizeObserverMock as unknown as typeof ResizeObserver;

// Mock next-auth/react
const mockSignOut = vi.fn();
const mockSession = {
  user: {
    id: "user-123",
    name: "Test User",
    email: "test@example.com",
    image: "https://example.com/avatar.jpg",
  },
};

vi.mock("next-auth/react", () => ({
  useSession: () => ({
    data: mockSession,
    status: "authenticated",
  }),
  signOut: (options?: { callbackUrl?: string }) => mockSignOut(options),
}));

// Mock i18n translations
const mockTranslations: Record<string, string> = {
  "navigation.home": "Home",
  "navigation.allMessages": "All Messages",
  "common.settings": "Settings",
  "common.addChannel": "Add Channel",
  "common.signOut": "Sign Out",
  "agent.active": "Agent Active",
  "agent.idle": "Agent Idle",
};

vi.mock("@/lib/i18n", () => ({
  useTranslation: () => ({
    t: (key: string) => mockTranslations[key] || key,
  }),
}));

// Mock icons - return simple components with data-testid
vi.mock("@/components/icons/cute-icons", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/components/icons/cute-icons")>()),
  CuteSettingsIcon: ({ className }: { className?: string }) => (
    <span data-testid="settings-icon" className={className} />
  ),
  CutePlusIcon: ({ className }: { className?: string }) => (
    <span data-testid="plus-icon" className={className} />
  ),
  CuteBotIcon: ({ className }: { className?: string }) => (
    <span data-testid="bot-icon" className={className} />
  ),
}));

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
  IMessageIcon: ({ className }: { className?: string }) => (
    <span data-testid="imessage-icon" className={className} />
  ),
  OutlookIcon: ({ className }: { className?: string }) => (
    <span data-testid="outlook-icon" className={className} />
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
  SignalIcon: ({ className }: { className?: string }) => (
    <span data-testid="signal-icon" className={className} />
  ),
  TelegramIcon: ({ className }: { className?: string }) => (
    <span data-testid="telegram-icon" className={className} />
  ),
}));

vi.mock("@/components/icons/custom-icons", () => ({
  WorkspaceFlowIcon: ({ className }: { className?: string }) => (
    <span data-testid="workspace-icon" className={className} />
  ),
}));

describe("NavRail", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.clearAllMocks();
    cleanup();
  });

  describe("rendering", () => {
    it("renders without crashing", () => {
      render(<NavRail />);
      expect(screen.getByRole("navigation")).toBeInTheDocument();
    });

    it("renders with aria-label for accessibility", () => {
      render(<NavRail />);
      expect(screen.getByRole("navigation")).toHaveAttribute(
        "aria-label",
        "Home",
      );
    });

    it("renders with custom className", () => {
      render(<NavRail className="custom-class" />);
      const nav = screen.getByRole("navigation");
      expect(nav).toHaveClass("custom-class");
    });

    it("applies base styling classes", () => {
      render(<NavRail />);
      const nav = screen.getByRole("navigation");
      expect(nav).toHaveClass("hidden");
      expect(nav).toHaveClass("lg:flex");
      expect(nav).toHaveClass("flex-col");
      expect(nav).toHaveClass("w-14");
      expect(nav).toHaveClass("h-full");
      expect(nav).toHaveClass("border-r");
    });

    it("renders all default channel icons", () => {
      render(<NavRail />);
      expect(screen.getByTestId("gmail-icon")).toBeInTheDocument();
      expect(screen.getByTestId("outlook-icon")).toBeInTheDocument();
      expect(screen.getByTestId("slack-icon")).toBeInTheDocument();
      expect(screen.getByTestId("discord-icon")).toBeInTheDocument();
      expect(screen.getByTestId("whatsapp-icon")).toBeInTheDocument();
      expect(screen.getByTestId("signal-icon")).toBeInTheDocument();
      expect(screen.getByTestId("imessage-icon")).toBeInTheDocument();
      expect(screen.getByTestId("googlemessages-icon")).toBeInTheDocument();
      expect(screen.getByTestId("googlevoice-icon")).toBeInTheDocument();
      expect(screen.getByTestId("linkedin-icon")).toBeInTheDocument();
      expect(screen.getByTestId("telegram-icon")).toBeInTheDocument();
    });

    it("renders all messages (workspace) icon", () => {
      render(<NavRail />);
      expect(screen.getByTestId("workspace-icon")).toBeInTheDocument();
    });

    it("renders settings icon", () => {
      render(<NavRail />);
      expect(screen.getByTestId("settings-icon")).toBeInTheDocument();
    });

    it("renders add channel button", () => {
      render(<NavRail />);
      expect(screen.getByTestId("plus-icon")).toBeInTheDocument();
    });

    it("renders bot/agent icon", () => {
      render(<NavRail />);
      expect(screen.getByTestId("bot-icon")).toBeInTheDocument();
    });
  });

  describe("navigation items with icons", () => {
    it("renders all messages item with correct aria-label", () => {
      render(<NavRail />);
      const allMessagesButton = screen.getByRole("button", {
        name: "All Messages",
      });
      expect(allMessagesButton).toBeInTheDocument();
    });

    it("renders Gmail channel item", () => {
      render(<NavRail />);
      const gmailButton = screen.getByRole("button", { name: "Gmail" });
      expect(gmailButton).toBeInTheDocument();
    });

    it("renders Slack channel item", () => {
      render(<NavRail />);
      const slackButton = screen.getByRole("button", { name: "Slack" });
      expect(slackButton).toBeInTheDocument();
    });

    it("renders Discord channel item", () => {
      render(<NavRail />);
      const discordButton = screen.getByRole("button", { name: "Discord" });
      expect(discordButton).toBeInTheDocument();
    });

    it("renders all eleven default channels", () => {
      render(<NavRail />);
      const channelNames = [
        "Gmail",
        "Outlook",
        "Slack",
        "Discord",
        "WhatsApp",
        "Signal",
        "iMessage",
        "Messages",
        "Voice",
        "LinkedIn",
        "Telegram",
      ];
      channelNames.forEach((name) => {
        expect(screen.getByRole("button", { name })).toBeInTheDocument();
      });
    });
  });

  describe("active item indication", () => {
    it("marks all messages as selected by default", () => {
      render(<NavRail />);
      const allMessagesButton = screen.getByRole("button", {
        name: "All Messages",
      });
      expect(allMessagesButton).toHaveAttribute("aria-current", "page");
    });

    it("marks selected channel with aria-current", () => {
      render(<NavRail selectedChannel="gmail" />);
      const gmailButton = screen.getByRole("button", { name: "Gmail" });
      expect(gmailButton).toHaveAttribute("aria-current", "page");
    });

    it("does not mark non-selected channels with aria-current", () => {
      render(<NavRail selectedChannel="gmail" />);
      const slackButton = screen.getByRole("button", { name: "Slack" });
      expect(slackButton).not.toHaveAttribute("aria-current");
    });

    it("applies selected styles to active channel", () => {
      render(<NavRail selectedChannel="slack" />);
      const slackButton = screen.getByRole("button", { name: "Slack" });
      expect(slackButton).toHaveClass("bg-black/[0.06]");
    });

    it("handles switching selected channel", () => {
      const { rerender } = render(<NavRail selectedChannel="gmail" />);

      expect(screen.getByRole("button", { name: "Gmail" })).toHaveAttribute(
        "aria-current",
        "page",
      );

      rerender(<NavRail selectedChannel="slack" />);

      expect(screen.getByRole("button", { name: "Gmail" })).not.toHaveAttribute(
        "aria-current",
      );
      expect(screen.getByRole("button", { name: "Slack" })).toHaveAttribute(
        "aria-current",
        "page",
      );
    });
  });

  describe("tooltip on hover", () => {
    it("shows tooltip for All Messages on hover", async () => {
      const user = userEvent.setup();
      render(<NavRail />);

      const allMessagesButton = screen.getByRole("button", {
        name: "All Messages",
      });
      await user.hover(allMessagesButton);

      await waitFor(() => {
        expect(screen.getByRole("tooltip")).toBeInTheDocument();
      });
    });

    it("shows tooltip for channel items on hover", async () => {
      const user = userEvent.setup();
      render(<NavRail />);

      const gmailButton = screen.getByRole("button", { name: "Gmail" });
      await user.hover(gmailButton);

      await waitFor(() => {
        expect(screen.getByRole("tooltip")).toBeInTheDocument();
      });
    });

    it("shows tooltip for settings button on hover", async () => {
      const user = userEvent.setup();
      render(<NavRail />);

      const settingsButton = screen.getByRole("button", { name: "Settings" });
      await user.hover(settingsButton);

      await waitFor(() => {
        expect(screen.getByRole("tooltip")).toBeInTheDocument();
      });
    });

    it("shows tooltip for add channel button on hover", async () => {
      const user = userEvent.setup();
      render(<NavRail />);

      const addChannelButton = screen.getByRole("button", {
        name: "Add Channel",
      });
      await user.hover(addChannelButton);

      await waitFor(() => {
        expect(screen.getByRole("tooltip")).toBeInTheDocument();
      });
    });

    it("shows tooltip with count for channel with unread messages", async () => {
      const user = userEvent.setup();
      render(<NavRail channelCounts={{ gmail: 5 }} />);

      const gmailButton = screen.getByRole("button", { name: "Gmail" });
      await user.hover(gmailButton);

      await waitFor(() => {
        const tooltip = screen.getByRole("tooltip");
        expect(tooltip).toHaveTextContent("Gmail (5)");
      });
    });
  });

  describe("click navigation", () => {
    it("calls onChannelSelect when channel is clicked", async () => {
      const user = userEvent.setup();
      const handleChannelSelect = vi.fn();
      render(<NavRail onChannelSelect={handleChannelSelect} />);

      const gmailButton = screen.getByRole("button", { name: "Gmail" });
      await user.click(gmailButton);

      expect(handleChannelSelect).toHaveBeenCalledWith("gmail");
    });

    it('calls onChannelSelect with "all" when all messages is clicked', async () => {
      const user = userEvent.setup();
      const handleChannelSelect = vi.fn();
      render(
        <NavRail
          onChannelSelect={handleChannelSelect}
          selectedChannel="gmail"
        />,
      );

      const allMessagesButton = screen.getByRole("button", {
        name: "All Messages",
      });
      await user.click(allMessagesButton);

      expect(handleChannelSelect).toHaveBeenCalledWith("all");
    });

    it("calls onSettingsClick when settings button is clicked", async () => {
      const user = userEvent.setup();
      const handleSettingsClick = vi.fn();
      render(<NavRail onSettingsClick={handleSettingsClick} />);

      const settingsButton = screen.getByRole("button", { name: "Settings" });
      await user.click(settingsButton);

      expect(handleSettingsClick).toHaveBeenCalledTimes(1);
    });

    it("calls onAddChannelClick when add channel button is clicked", async () => {
      const user = userEvent.setup();
      const handleAddChannelClick = vi.fn();
      render(<NavRail onAddChannelClick={handleAddChannelClick} />);

      const addChannelButton = screen.getByRole("button", {
        name: "Add Channel",
      });
      await user.click(addChannelButton);

      expect(handleAddChannelClick).toHaveBeenCalledTimes(1);
    });

    it("calls onAgentClick when agent button is clicked", async () => {
      const user = userEvent.setup();
      const handleAgentClick = vi.fn();
      render(<NavRail onAgentClick={handleAgentClick} />);

      const agentButton = screen.getByRole("button", { name: "Agent Idle" });
      await user.click(agentButton);

      expect(handleAgentClick).toHaveBeenCalledTimes(1);
    });

    it("handles clicking multiple channels in sequence", async () => {
      const user = userEvent.setup();
      const handleChannelSelect = vi.fn();
      render(<NavRail onChannelSelect={handleChannelSelect} />);

      await user.click(screen.getByRole("button", { name: "Gmail" }));
      await user.click(screen.getByRole("button", { name: "Slack" }));
      await user.click(screen.getByRole("button", { name: "Discord" }));

      expect(handleChannelSelect).toHaveBeenCalledTimes(3);
      expect(handleChannelSelect).toHaveBeenNthCalledWith(1, "gmail");
      expect(handleChannelSelect).toHaveBeenNthCalledWith(2, "slack");
      expect(handleChannelSelect).toHaveBeenNthCalledWith(3, "discord");
    });
  });

  describe("badge/notification counts", () => {
    it("displays badge when channel has unread count", () => {
      render(<NavRail channelCounts={{ gmail: 5 }} />);
      expect(screen.getByText("5")).toBeInTheDocument();
    });

    it("displays multiple badges for multiple channels", () => {
      render(<NavRail channelCounts={{ gmail: 3, slack: 10, discord: 2 }} />);
      expect(screen.getByText("3")).toBeInTheDocument();
      expect(screen.getByText("10")).toBeInTheDocument();
      expect(screen.getByText("2")).toBeInTheDocument();
    });

    it("displays 99+ when count exceeds 99", () => {
      render(<NavRail channelCounts={{ gmail: 150 }} />);
      expect(screen.getByText("99+")).toBeInTheDocument();
    });

    it("does not display badge when count is 0", () => {
      render(<NavRail channelCounts={{ gmail: 0 }} />);
      const gmailButton = screen.getByRole("button", { name: "Gmail" });
      // Badge should not be present when count is 0
      const badge = gmailButton.querySelector(".bg-brand-500");
      expect(badge).not.toBeInTheDocument();
    });

    it("does not display badge when count is undefined", () => {
      render(<NavRail channelCounts={{}} />);
      const gmailButton = screen.getByRole("button", { name: "Gmail" });
      const badge = within(gmailButton).queryByText(/\d+/);
      expect(badge).not.toBeInTheDocument();
    });

    it("displays total count on All Messages (excluding gmail)", () => {
      render(<NavRail channelCounts={{ gmail: 5, slack: 10, discord: 3 }} />);
      // Total should be slack(10) + discord(3) = 13 (gmail excluded)
      expect(screen.getByText("13")).toBeInTheDocument();
    });

    it("displays total count correctly when only gmail has messages", () => {
      render(<NavRail channelCounts={{ gmail: 5 }} />);
      // Total should be 0 since gmail is excluded, so no badge should show
      const allMessagesButton = screen.getByRole("button", {
        name: "All Messages",
      });
      // Badge element should not be present when totalCount is 0
      const badge = allMessagesButton.querySelector(".bg-brand-500");
      expect(badge).not.toBeInTheDocument();
    });
  });

  describe("connection indicator", () => {
    it("shows connection indicator for connected channel", () => {
      render(<NavRail channelConnected={{ gmail: true }} />);
      const gmailButton = screen.getByRole("button", { name: "Gmail" });
      // Connection indicator has bg-semantic-success class
      const indicator = gmailButton.querySelector(".bg-semantic-success");
      expect(indicator).toBeInTheDocument();
    });

    it("does not show connection indicator for disconnected channel", () => {
      render(<NavRail channelConnected={{ gmail: false }} />);
      const gmailButton = screen.getByRole("button", { name: "Gmail" });
      const indicator = gmailButton.querySelector(".bg-semantic-success");
      expect(indicator).not.toBeInTheDocument();
    });

    it("shows multiple connection indicators", () => {
      render(
        <NavRail
          channelConnected={{ gmail: true, slack: true, discord: false }}
        />,
      );
      const gmailButton = screen.getByRole("button", { name: "Gmail" });
      const slackButton = screen.getByRole("button", { name: "Slack" });
      const discordButton = screen.getByRole("button", { name: "Discord" });

      expect(
        gmailButton.querySelector(".bg-semantic-success"),
      ).toBeInTheDocument();
      expect(
        slackButton.querySelector(".bg-semantic-success"),
      ).toBeInTheDocument();
      expect(
        discordButton.querySelector(".bg-semantic-success"),
      ).not.toBeInTheDocument();
    });
  });

  describe("user avatar at bottom", () => {
    it("renders user avatar", () => {
      render(<NavRail />);
      const avatar = screen.getByRole("button", { name: "Sign Out" });
      expect(avatar).toBeInTheDocument();
    });

    it("displays user initials in avatar fallback", () => {
      render(<NavRail />);
      // User name is "Test User", so initial should be "T"
      expect(screen.getByText("T")).toBeInTheDocument();
    });

    it("calls signOut when avatar is clicked", async () => {
      const user = userEvent.setup();
      render(<NavRail />);

      const avatarButton = screen.getByRole("button", { name: "Sign Out" });
      await user.click(avatarButton);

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
      render(<NavRail />);

      await user.click(screen.getByRole("button", { name: "Sign Out" }));

      expect(remainingAtSignOut).toEqual(["unrelated-setting"]);
      expect(mockSignOut).toHaveBeenCalledWith({ callbackUrl: "/auth/signin" });
      localStorage.clear();
    });

    it("shows tooltip with user name and sign out text on hover", async () => {
      const user = userEvent.setup();
      render(<NavRail />);

      const avatarButton = screen.getByRole("button", { name: "Sign Out" });
      await user.hover(avatarButton);

      await waitFor(() => {
        const tooltip = screen.getByRole("tooltip");
        expect(tooltip).toHaveTextContent("Test User");
        expect(tooltip).toHaveTextContent("Sign Out");
      });
    });
  });

  describe("settings link", () => {
    it("renders settings button with correct aria-label", () => {
      render(<NavRail />);
      const settingsButton = screen.getByRole("button", { name: "Settings" });
      expect(settingsButton).toBeInTheDocument();
    });

    it("settings button has ghost variant styling", () => {
      render(<NavRail />);
      const settingsButton = screen.getByRole("button", { name: "Settings" });
      expect(settingsButton).toHaveClass("w-8", "h-8");
    });
  });

  describe("agent status", () => {
    it("shows idle state by default", () => {
      render(<NavRail />);
      const agentButton = screen.getByRole("button", { name: "Agent Idle" });
      expect(agentButton).toBeInTheDocument();
    });

    it("shows active state when agentActive is true", () => {
      render(<NavRail agentActive={true} />);
      const agentButton = screen.getByRole("button", { name: "Agent Active" });
      expect(agentButton).toBeInTheDocument();
    });

    it("shows pulsing indicator when agent is active", () => {
      render(<NavRail agentActive={true} />);
      const agentButton = screen.getByRole("button", { name: "Agent Active" });
      const pulsingIndicator = agentButton.querySelector(".animate-pulse");
      expect(pulsingIndicator).toBeInTheDocument();
    });

    it("does not show pulsing indicator when agent is idle", () => {
      render(<NavRail agentActive={false} />);
      const agentButton = screen.getByRole("button", { name: "Agent Idle" });
      const pulsingIndicator = agentButton.querySelector(".animate-pulse");
      expect(pulsingIndicator).not.toBeInTheDocument();
    });

    it("applies brand color when agent is active", () => {
      render(<NavRail agentActive={true} />);
      const agentButton = screen.getByRole("button", { name: "Agent Active" });
      expect(agentButton).toHaveClass("text-brand-600");
    });
  });

  describe("keyboard navigation", () => {
    it("allows tab navigation through buttons", async () => {
      const user = userEvent.setup();
      render(<NavRail />);

      await user.tab();
      // First focusable element should be All Messages
      expect(
        screen.getByRole("button", { name: "All Messages" }),
      ).toHaveFocus();

      await user.tab();
      // Next should be Gmail
      expect(screen.getByRole("button", { name: "Gmail" })).toHaveFocus();
    });

    it("triggers click on Enter key", async () => {
      const user = userEvent.setup();
      const handleChannelSelect = vi.fn();
      render(<NavRail onChannelSelect={handleChannelSelect} />);

      const gmailButton = screen.getByRole("button", { name: "Gmail" });
      gmailButton.focus();
      await user.keyboard("{Enter}");

      expect(handleChannelSelect).toHaveBeenCalledWith("gmail");
    });

    it("triggers click on Space key", async () => {
      const user = userEvent.setup();
      const handleChannelSelect = vi.fn();
      render(<NavRail onChannelSelect={handleChannelSelect} />);

      const gmailButton = screen.getByRole("button", { name: "Gmail" });
      gmailButton.focus();
      await user.keyboard(" ");

      expect(handleChannelSelect).toHaveBeenCalledWith("gmail");
    });

    it("shows tooltip on focus", async () => {
      const user = userEvent.setup();
      render(<NavRail />);

      await user.tab();

      await waitFor(() => {
        expect(screen.getByRole("tooltip")).toBeInTheDocument();
      });
    });

    it("hides tooltip when focus moves away", async () => {
      const user = userEvent.setup();
      render(
        <div>
          <NavRail />
          <button>Outside button</button>
        </div>,
      );

      await user.tab();
      await waitFor(() => {
        expect(screen.getByRole("tooltip")).toBeInTheDocument();
      });

      const outsideButton = screen.getByRole("button", {
        name: "Outside button",
      });
      for (let i = 0; i < 100 && document.activeElement !== outsideButton; i++) {
        await user.tab();
      }
      expect(outsideButton).toHaveFocus();

      await waitFor(() => {
        expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
      });
    });
  });

  describe("accessibility", () => {
    it("has navigation landmark role", () => {
      render(<NavRail />);
      expect(screen.getByRole("navigation")).toBeInTheDocument();
    });

    it("has aria-label on navigation", () => {
      render(<NavRail />);
      expect(screen.getByRole("navigation")).toHaveAttribute("aria-label");
    });

    it("all buttons have accessible names", () => {
      render(<NavRail />);
      const buttons = screen.getAllByRole("button");
      buttons.forEach((button) => {
        expect(button).toHaveAccessibleName();
      });
    });

    it("uses aria-current for active item", () => {
      render(<NavRail selectedChannel="gmail" />);
      const gmailButton = screen.getByRole("button", { name: "Gmail" });
      expect(gmailButton).toHaveAttribute("aria-current", "page");
    });

    it("agent button has descriptive aria-label based on state", () => {
      const { rerender } = render(<NavRail agentActive={false} />);
      expect(
        screen.getByRole("button", { name: "Agent Idle" }),
      ).toBeInTheDocument();

      rerender(<NavRail agentActive={true} />);
      expect(
        screen.getByRole("button", { name: "Agent Active" }),
      ).toBeInTheDocument();
    });

    it("add channel button has aria-label", () => {
      render(<NavRail />);
      expect(
        screen.getByRole("button", { name: "Add Channel" }),
      ).toBeInTheDocument();
    });

    it("settings button has aria-label", () => {
      render(<NavRail />);
      expect(
        screen.getByRole("button", { name: "Settings" }),
      ).toBeInTheDocument();
    });

    it("user avatar button has aria-label", () => {
      render(<NavRail />);
      expect(
        screen.getByRole("button", { name: "Sign Out" }),
      ).toBeInTheDocument();
    });
  });

  describe("responsive behavior", () => {
    it("has hidden class for mobile by default", () => {
      render(<NavRail />);
      const nav = screen.getByRole("navigation");
      expect(nav).toHaveClass("hidden");
    });

    it("has lg:flex class for desktop display", () => {
      render(<NavRail />);
      const nav = screen.getByRole("navigation");
      expect(nav).toHaveClass("lg:flex");
    });
  });

  describe("divider between sections", () => {
    it("renders divider between all messages and channels", () => {
      const { container } = render(<NavRail />);
      // Divider has specific classes
      const divider = container.querySelector(".w-8.h-px.bg-black\\/5");
      expect(divider).toBeInTheDocument();
    });
  });

  describe("edge cases", () => {
    it("handles undefined callback props gracefully", async () => {
      const user = userEvent.setup();
      render(<NavRail />);

      // These should not throw errors even without callbacks
      await user.click(screen.getByRole("button", { name: "Gmail" }));
      await user.click(screen.getByRole("button", { name: "Settings" }));
      await user.click(screen.getByRole("button", { name: "Add Channel" }));
      await user.click(screen.getByRole("button", { name: "Agent Idle" }));
    });

    it("handles empty channelCounts object", () => {
      render(<NavRail channelCounts={{}} />);
      expect(screen.getByRole("navigation")).toBeInTheDocument();
    });

    it("handles empty channelConnected object", () => {
      render(<NavRail channelConnected={{}} />);
      expect(screen.getByRole("navigation")).toBeInTheDocument();
    });

    it("handles very large counts", () => {
      render(<NavRail channelCounts={{ gmail: 999999 }} />);
      expect(screen.getByText("99+")).toBeInTheDocument();
    });

    it("handles count of exactly 99", () => {
      render(<NavRail channelCounts={{ gmail: 99 }} />);
      expect(screen.getByText("99")).toBeInTheDocument();
    });

    it("handles count of exactly 100", () => {
      render(<NavRail channelCounts={{ gmail: 100 }} />);
      expect(screen.getByText("99+")).toBeInTheDocument();
    });
  });

  describe("styling and theming", () => {
    it("has dark mode background classes", () => {
      render(<NavRail />);
      const nav = screen.getByRole("navigation");
      expect(nav).toHaveClass("bg-background");
    });

    it("has dark mode border classes", () => {
      render(<NavRail />);
      const nav = screen.getByRole("navigation");
      expect(nav).toHaveClass("dark:border-white/5");
    });

    it("has light mode background classes", () => {
      render(<NavRail />);
      const nav = screen.getByRole("navigation");
      expect(nav).toHaveClass("bg-background");
    });
  });

  describe("bottom section", () => {
    it("renders bottom section with border-t", () => {
      const { container } = render(<NavRail />);
      const bottomSection = container.querySelector(".border-t");
      expect(bottomSection).toBeInTheDocument();
    });

    it("contains agent, settings, and avatar in bottom section", () => {
      render(<NavRail />);
      // All three buttons should be present
      expect(
        screen.getByRole("button", { name: "Agent Idle" }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Settings" }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Sign Out" }),
      ).toBeInTheDocument();
    });
  });

  describe("real-world usage patterns", () => {
    it("handles typical usage with selected channel and counts", async () => {
      const user = userEvent.setup();
      const handleChannelSelect = vi.fn();
      const handleSettingsClick = vi.fn();

      render(
        <NavRail
          selectedChannel="gmail"
          channelCounts={{ gmail: 10, slack: 5, discord: 3 }}
          channelConnected={{ gmail: true, slack: true, discord: false }}
          agentActive={true}
          onChannelSelect={handleChannelSelect}
          onSettingsClick={handleSettingsClick}
        />,
      );

      // Gmail should be selected
      expect(screen.getByRole("button", { name: "Gmail" })).toHaveAttribute(
        "aria-current",
        "page",
      );

      // Counts should be visible
      expect(screen.getByText("10")).toBeInTheDocument();
      expect(screen.getByText("5")).toBeInTheDocument();
      expect(screen.getByText("3")).toBeInTheDocument();

      // Total count (excluding gmail) should be 5 + 3 = 8
      expect(screen.getByText("8")).toBeInTheDocument();

      // Agent should be active
      expect(
        screen.getByRole("button", { name: "Agent Active" }),
      ).toBeInTheDocument();

      // Click to change channel
      await user.click(screen.getByRole("button", { name: "Slack" }));
      expect(handleChannelSelect).toHaveBeenCalledWith("slack");

      // Click settings
      await user.click(screen.getByRole("button", { name: "Settings" }));
      expect(handleSettingsClick).toHaveBeenCalledTimes(1);
    });
  });
});
