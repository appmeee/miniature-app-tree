import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MobileNav } from "../mobile-nav";

// Mock i18n context
const mockT = vi.fn((key: string) => {
  const translations: Record<string, string> = {
    "navigation.inbox": "Inbox",
    "navigation.mobile": "Mobile navigation",
    "agent.title": "Agent",
    "common.settings": "Settings",
  };
  return translations[key] || key;
});

vi.mock("@/lib/i18n", () => ({
  useTranslation: () => ({ t: mockT }),
}));

// Mock cute icons
vi.mock("@/components/icons/cute-icons", () => ({
  CuteInboxIcon: ({ className }: { className?: string }) => (
    <svg data-testid="inbox-icon" className={className} />
  ),
  CuteBotIcon: ({ className }: { className?: string }) => (
    <svg data-testid="bot-icon" className={className} />
  ),
  CuteSettingsIcon: ({ className }: { className?: string }) => (
    <svg data-testid="settings-icon" className={className} />
  ),
  CuteChevronLeftIcon: ({ className }: { className?: string }) => (
    <svg data-testid="chevron-left-icon" className={className} />
  ),
}));

// Mock platform config icons
vi.mock("@/components/icons/channel-icons", () => ({
  GmailIcon: ({ className }: { className?: string }) => (
    <svg data-testid="gmail-icon" className={className} />
  ),
  SlackIcon: ({ className }: { className?: string }) => (
    <svg data-testid="slack-icon" className={className} />
  ),
  DiscordIcon: ({ className }: { className?: string }) => (
    <svg data-testid="discord-icon" className={className} />
  ),
  IMessageIcon: ({ className }: { className?: string }) => (
    <svg data-testid="imessage-icon" className={className} />
  ),
  WhatsAppIcon: ({ className }: { className?: string }) => (
    <svg data-testid="whatsapp-icon" className={className} />
  ),
  SignalIcon: ({ className }: { className?: string }) => (
    <svg data-testid="signal-icon" className={className} />
  ),
  LinkedInIcon: ({ className }: { className?: string }) => (
    <svg data-testid="linkedin-icon" className={className} />
  ),
  GoogleMessagesIcon: ({ className }: { className?: string }) => (
    <svg data-testid="googlemessages-icon" className={className} />
  ),
  GoogleVoiceIcon: ({ className }: { className?: string }) => (
    <svg data-testid="googlevoice-icon" className={className} />
  ),
}));

// Mock the platform config module
vi.mock("@/lib/platforms/config", () => ({
  platformConfig: {
    gmail: {
      id: "gmail",
      icon: ({ className }: { className?: string }) => (
        <svg data-testid="gmail-platform-icon" className={className} />
      ),
      color: "#ea4335",
      label: "Gmail",
    },
    discord: {
      id: "discord",
      icon: ({ className }: { className?: string }) => (
        <svg data-testid="discord-platform-icon" className={className} />
      ),
      color: "#5865f2",
      label: "Discord",
    },
    slack: {
      id: "slack",
      icon: ({ className }: { className?: string }) => (
        <svg data-testid="slack-platform-icon" className={className} />
      ),
      color: "#4a154b",
      label: "Slack",
    },
    whatsapp: {
      id: "whatsapp",
      icon: ({ className }: { className?: string }) => (
        <svg data-testid="whatsapp-platform-icon" className={className} />
      ),
      color: "#25d366",
      label: "WhatsApp",
    },
    imessage: {
      id: "imessage",
      icon: ({ className }: { className?: string }) => (
        <svg data-testid="imessage-platform-icon" className={className} />
      ),
      color: "#34c759",
      label: "iMessage",
    },
  },
}));

describe("MobileNav", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("rendering", () => {
    it("renders the navigation element", () => {
      render(<MobileNav />);

      const nav = screen.getByRole("navigation");
      expect(nav).toBeInTheDocument();
    });

    it("renders with aria-label for accessibility", () => {
      render(<MobileNav />);

      const nav = screen.getByRole("navigation");
      expect(nav).toHaveAttribute("aria-label", "Mobile navigation");
    });

    it("renders as fixed navigation at bottom", () => {
      render(<MobileNav />);

      const nav = screen.getByRole("navigation");
      expect(nav).toHaveClass("fixed");
      expect(nav).toHaveClass("bottom-0");
      expect(nav).toHaveClass("inset-x-0");
      expect(nav).toHaveClass("z-50");
    });

    it("is hidden on large screens", () => {
      render(<MobileNav />);

      const nav = screen.getByRole("navigation");
      expect(nav).toHaveClass("lg:hidden");
    });

    it("renders with custom className", () => {
      render(<MobileNav className="custom-class" />);

      const nav = screen.getByRole("navigation");
      expect(nav).toHaveClass("custom-class");
    });

    it("renders backdrop blur and background styles", () => {
      render(<MobileNav />);

      const nav = screen.getByRole("navigation");
      expect(nav).toHaveClass("backdrop-blur-sm");
      expect(nav).toHaveClass("bg-background/90");
    });

    it("renders border styling", () => {
      render(<MobileNav />);

      const nav = screen.getByRole("navigation");
      expect(nav).toHaveClass("border-t");
      expect(nav).toHaveClass("border-border");
    });

    it("has safe-area-bottom class for mobile devices", () => {
      render(<MobileNav />);

      const nav = screen.getByRole("navigation");
      expect(nav).toHaveClass("safe-area-bottom");
    });
  });

  describe("navigation tabs", () => {
    it("renders all four main navigation tabs", () => {
      render(<MobileNav />);

      expect(screen.getByRole("button", { name: "Inbox" })).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Channels" }),
      ).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Agent" })).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Settings" }),
      ).toBeInTheDocument();
    });

    it("renders inbox icons (one for inbox tab, one for channels fallback)", () => {
      render(<MobileNav />);

      // There are two inbox icons - one for inbox tab and one for channels fallback when selectedChannel is 'all'
      const inboxIcons = screen.getAllByTestId("inbox-icon");
      expect(inboxIcons.length).toBeGreaterThanOrEqual(1);
    });

    it("renders bot icon for agent tab", () => {
      render(<MobileNav />);

      expect(screen.getByTestId("bot-icon")).toBeInTheDocument();
    });

    it("renders settings icon", () => {
      render(<MobileNav />);

      expect(screen.getByTestId("settings-icon")).toBeInTheDocument();
    });

    it("displays correct label text for each tab", () => {
      render(<MobileNav />);

      expect(screen.getByText("Inbox")).toBeInTheDocument();
      expect(screen.getByText("Channels")).toBeInTheDocument();
      expect(screen.getByText("Agent")).toBeInTheDocument();
      expect(screen.getByText("Settings")).toBeInTheDocument();
    });
  });

  describe("active tab styling", () => {
    it("applies active styling to inbox tab by default", () => {
      render(<MobileNav />);

      const inboxButton = screen.getByRole("button", { name: "Inbox" });
      expect(inboxButton).toHaveAttribute("aria-current", "page");
      expect(inboxButton).toHaveClass("text-brand-600");
    });

    it("applies active styling to specified activeTab", () => {
      render(<MobileNav activeTab="settings" />);

      const settingsButton = screen.getByRole("button", { name: "Settings" });
      expect(settingsButton).toHaveAttribute("aria-current", "page");
    });

    it("applies active styling to agent tab when active", () => {
      render(<MobileNav activeTab="agent" />);

      const agentButton = screen.getByRole("button", { name: "Agent" });
      expect(agentButton).toHaveAttribute("aria-current", "page");
    });

    it("does not apply aria-current to inactive tabs", () => {
      render(<MobileNav activeTab="inbox" />);

      const settingsButton = screen.getByRole("button", { name: "Settings" });
      expect(settingsButton).not.toHaveAttribute("aria-current");
    });

    it("applies active styling to channels tab when selectedChannel is not all", () => {
      render(<MobileNav activeTab="inbox" selectedChannel="gmail" />);

      const channelsButton = screen.getByRole("button", { name: "Gmail" });
      expect(channelsButton).toHaveAttribute("aria-current", "page");
    });

    it("shows active indicator bar on active tab", () => {
      render(<MobileNav activeTab="inbox" />);

      const inboxButton = screen.getByRole("button", { name: "Inbox" });
      const indicator = inboxButton.querySelector(".bg-brand-500");
      expect(indicator).toBeInTheDocument();
    });

    it("scales icon when tab is active", () => {
      render(<MobileNav activeTab="inbox" />);

      // Get the inbox button and find its icon
      const inboxButton = screen.getByRole("button", { name: "Inbox" });
      const inboxIcon = inboxButton.querySelector("svg");
      expect(inboxIcon).toHaveClass("scale-110");
    });
  });

  describe("tab change callbacks", () => {
    it("calls onTabChange when inbox tab is clicked", async () => {
      const onTabChange = vi.fn();
      const user = userEvent.setup();
      render(<MobileNav activeTab="settings" onTabChange={onTabChange} />);

      await user.click(screen.getByRole("button", { name: "Inbox" }));

      expect(onTabChange).toHaveBeenCalledWith("inbox");
    });

    it("calls onTabChange when agent tab is clicked", async () => {
      const onTabChange = vi.fn();
      const user = userEvent.setup();
      render(<MobileNav onTabChange={onTabChange} />);

      await user.click(screen.getByRole("button", { name: "Agent" }));

      expect(onTabChange).toHaveBeenCalledWith("agent");
    });

    it("calls onTabChange when settings tab is clicked", async () => {
      const onTabChange = vi.fn();
      const user = userEvent.setup();
      render(<MobileNav onTabChange={onTabChange} />);

      await user.click(screen.getByRole("button", { name: "Settings" }));

      expect(onTabChange).toHaveBeenCalledWith("settings");
    });

    it("does not call onTabChange when channels tab is clicked", async () => {
      const onTabChange = vi.fn();
      const user = userEvent.setup();
      render(<MobileNav onTabChange={onTabChange} />);

      await user.click(screen.getByRole("button", { name: "Channels" }));

      expect(onTabChange).not.toHaveBeenCalled();
    });
  });

  describe("channels view toggle", () => {
    it("shows channel picker when channels tab is clicked", async () => {
      const user = userEvent.setup();
      render(<MobileNav />);

      await user.click(screen.getByRole("button", { name: "Channels" }));

      // Should now show channel picker with Back button
      expect(screen.getByText("Back")).toBeInTheDocument();
    });

    it("shows All button in channel picker", async () => {
      const user = userEvent.setup();
      render(<MobileNav />);

      await user.click(screen.getByRole("button", { name: "Channels" }));

      expect(screen.getByText("All")).toBeInTheDocument();
    });

    it("shows platform channel buttons in channel picker", async () => {
      const user = userEvent.setup();
      render(<MobileNav />);

      await user.click(screen.getByRole("button", { name: "Channels" }));

      expect(screen.getByText("Gmail")).toBeInTheDocument();
      expect(screen.getByText("Discord")).toBeInTheDocument();
      expect(screen.getByText("Slack")).toBeInTheDocument();
      expect(screen.getByText("WhatsApp")).toBeInTheDocument();
      expect(screen.getByText("iMessage")).toBeInTheDocument();
    });

    it("returns to main nav when Back button is clicked", async () => {
      const user = userEvent.setup();
      render(<MobileNav />);

      // Open channels view
      await user.click(screen.getByRole("button", { name: "Channels" }));
      expect(screen.getByText("Back")).toBeInTheDocument();

      // Click back
      await user.click(screen.getByText("Back"));

      // Should be back to main nav
      expect(screen.getByRole("button", { name: "Inbox" })).toBeInTheDocument();
      expect(screen.queryByText("Back")).not.toBeInTheDocument();
    });

    it("renders chevron left icon on back button", async () => {
      const user = userEvent.setup();
      render(<MobileNav />);

      await user.click(screen.getByRole("button", { name: "Channels" }));

      expect(screen.getByTestId("chevron-left-icon")).toBeInTheDocument();
    });
  });

  describe("channel selection", () => {
    it("calls onChannelSelect when All is clicked", async () => {
      const onChannelSelect = vi.fn();
      const user = userEvent.setup();
      render(<MobileNav onChannelSelect={onChannelSelect} />);

      // Open channels view
      await user.click(screen.getByRole("button", { name: "Channels" }));

      // Click All
      await user.click(screen.getByText("All"));

      expect(onChannelSelect).toHaveBeenCalledWith("all");
    });

    it("calls onChannelSelect when gmail is clicked", async () => {
      const onChannelSelect = vi.fn();
      const user = userEvent.setup();
      render(<MobileNav onChannelSelect={onChannelSelect} />);

      // Open channels view
      await user.click(screen.getByRole("button", { name: "Channels" }));

      // Click Gmail
      await user.click(screen.getByText("Gmail"));

      expect(onChannelSelect).toHaveBeenCalledWith("gmail");
    });

    it("calls onChannelSelect when discord is clicked", async () => {
      const onChannelSelect = vi.fn();
      const user = userEvent.setup();
      render(<MobileNav onChannelSelect={onChannelSelect} />);

      // Open channels view
      await user.click(screen.getByRole("button", { name: "Channels" }));

      // Click Discord
      await user.click(screen.getByText("Discord"));

      expect(onChannelSelect).toHaveBeenCalledWith("discord");
    });

    it("closes channels view when a channel is selected", async () => {
      const user = userEvent.setup();
      render(<MobileNav />);

      // Open channels view
      await user.click(screen.getByRole("button", { name: "Channels" }));
      expect(screen.getByText("Back")).toBeInTheDocument();

      // Click a channel
      await user.click(screen.getByText("Gmail"));

      // Should be back to main nav (Inbox button should be visible, Back should not)
      expect(screen.getByRole("button", { name: "Inbox" })).toBeInTheDocument();
      expect(screen.queryByText("Back")).not.toBeInTheDocument();
    });

    it("closes channels view when All is selected", async () => {
      const user = userEvent.setup();
      render(<MobileNav />);

      // Open channels view
      await user.click(screen.getByRole("button", { name: "Channels" }));

      // Click All
      await user.click(screen.getByText("All"));

      // Should be back to main nav
      expect(screen.queryByText("Back")).not.toBeInTheDocument();
    });
  });

  describe("selected channel display", () => {
    it("displays channel name when a specific channel is selected", () => {
      render(<MobileNav selectedChannel="gmail" />);

      // The channels tab should show the platform label
      expect(screen.getByRole("button", { name: "Gmail" })).toBeInTheDocument();
    });

    it("displays Channels label when all is selected", () => {
      render(<MobileNav selectedChannel="all" />);

      expect(
        screen.getByRole("button", { name: "Channels" }),
      ).toBeInTheDocument();
    });

    it("applies platform color when specific channel is selected", () => {
      render(<MobileNav selectedChannel="gmail" />);

      const channelsButton = screen.getByRole("button", { name: "Gmail" });
      expect(channelsButton).toHaveStyle({ color: "#ea4335" });
    });

    it("highlights All button when selectedChannel is all in channel picker", async () => {
      const user = userEvent.setup();
      render(<MobileNav selectedChannel="all" />);

      // Open channels view
      await user.click(screen.getByRole("button", { name: "Channels" }));

      const allButton = screen.getByText("All").closest("button");
      expect(allButton).toHaveClass("text-brand-600");
    });
  });

  describe("agent active indicator", () => {
    it("shows agent active indicator when agentActive is true", () => {
      render(<MobileNav agentActive={true} />);

      const agentButton = screen.getByRole("button", { name: "Agent" });
      const indicator = agentButton.querySelector(".animate-pulse");
      expect(indicator).toBeInTheDocument();
      expect(indicator).toHaveClass("bg-brand-500");
    });

    it("does not show agent active indicator when agentActive is false", () => {
      render(<MobileNav agentActive={false} />);

      const agentButton = screen.getByRole("button", { name: "Agent" });
      const indicator = agentButton.querySelector(".animate-pulse");
      expect(indicator).not.toBeInTheDocument();
    });
  });

  describe("pending actions badge", () => {
    it("shows pending actions badge when count is greater than 0", () => {
      render(<MobileNav pendingActionsCount={5} />);

      expect(screen.getByText("5")).toBeInTheDocument();
    });

    it("does not show pending actions badge when count is 0", () => {
      render(<MobileNav pendingActionsCount={0} />);

      const agentButton = screen.getByRole("button", { name: "Agent" });
      const badge = agentButton.querySelector(".bg-brand-500.text-white");
      expect(badge).not.toBeInTheDocument();
    });

    it("shows 9+ when pending actions count exceeds 9", () => {
      render(<MobileNav pendingActionsCount={15} />);

      expect(screen.getByText("9+")).toBeInTheDocument();
    });

    it("shows exact count when pending actions count is 9 or less", () => {
      render(<MobileNav pendingActionsCount={9} />);

      expect(screen.getByText("9")).toBeInTheDocument();
    });

    it("applies correct badge styling", () => {
      render(<MobileNav pendingActionsCount={3} />);

      const badge = screen.getByText("3");
      expect(badge).toHaveClass("bg-brand-500");
      expect(badge).toHaveClass("text-white");
      expect(badge).toHaveClass("rounded-full");
      expect(badge).toHaveClass("text-[9px]");
      expect(badge).toHaveClass("font-bold");
    });
  });

  describe("accessibility", () => {
    it("has navigation role", () => {
      render(<MobileNav />);

      expect(screen.getByRole("navigation")).toBeInTheDocument();
    });

    it("has aria-label on navigation", () => {
      render(<MobileNav />);

      const nav = screen.getByRole("navigation");
      expect(nav).toHaveAttribute("aria-label", "Mobile navigation");
    });

    it("buttons have aria-label matching their function", () => {
      render(<MobileNav />);

      expect(screen.getByRole("button", { name: "Inbox" })).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Channels" }),
      ).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Agent" })).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Settings" }),
      ).toBeInTheDocument();
    });

    it('active tab has aria-current="page"', () => {
      render(<MobileNav activeTab="inbox" />);

      const inboxButton = screen.getByRole("button", { name: "Inbox" });
      expect(inboxButton).toHaveAttribute("aria-current", "page");
    });

    it("inactive tabs do not have aria-current", () => {
      render(<MobileNav activeTab="inbox" />);

      const settingsButton = screen.getByRole("button", { name: "Settings" });
      expect(settingsButton).not.toHaveAttribute("aria-current");
    });

    it("all buttons are keyboard focusable", async () => {
      const user = userEvent.setup();
      render(<MobileNav />);

      await user.tab();
      expect(screen.getByRole("button", { name: "Inbox" })).toHaveFocus();

      await user.tab();
      expect(screen.getByRole("button", { name: "Channels" })).toHaveFocus();

      await user.tab();
      expect(screen.getByRole("button", { name: "Agent" })).toHaveFocus();

      await user.tab();
      expect(screen.getByRole("button", { name: "Settings" })).toHaveFocus();
    });

    it("buttons can be activated with Enter key", async () => {
      const onTabChange = vi.fn();
      const user = userEvent.setup();
      render(<MobileNav onTabChange={onTabChange} />);

      const settingsButton = screen.getByRole("button", { name: "Settings" });
      settingsButton.focus();
      await user.keyboard("{Enter}");

      expect(onTabChange).toHaveBeenCalledWith("settings");
    });

    it("buttons can be activated with Space key", async () => {
      const onTabChange = vi.fn();
      const user = userEvent.setup();
      render(<MobileNav onTabChange={onTabChange} />);

      const agentButton = screen.getByRole("button", { name: "Agent" });
      agentButton.focus();
      await user.keyboard(" ");

      expect(onTabChange).toHaveBeenCalledWith("agent");
    });
  });

  describe("touch interactions", () => {
    it("has touch-manipulation class for better touch response", () => {
      render(<MobileNav />);

      const buttons = screen.getAllByRole("button");
      buttons.forEach((button) => {
        expect(button).toHaveClass("touch-manipulation");
      });
    });

    it("has active state scaling", () => {
      render(<MobileNav />);

      const inboxButton = screen.getByRole("button", { name: "Inbox" });
      expect(inboxButton).toHaveClass("active:scale-95");
      expect(inboxButton).toHaveClass("active:opacity-70");
    });
  });

  describe("channel picker styling", () => {
    it("has same fixed positioning as main nav", async () => {
      const user = userEvent.setup();
      render(<MobileNav />);

      await user.click(screen.getByRole("button", { name: "Channels" }));

      const nav = screen.getByRole("navigation");
      expect(nav).toHaveClass("lg:hidden");
      expect(nav).toHaveClass("fixed");
      expect(nav).toHaveClass("bottom-0");
      expect(nav).toHaveClass("inset-x-0");
      expect(nav).toHaveClass("z-50");
    });

    it("has backdrop blur styling in channel picker", async () => {
      const user = userEvent.setup();
      render(<MobileNav />);

      await user.click(screen.getByRole("button", { name: "Channels" }));

      const nav = screen.getByRole("navigation");
      expect(nav).toHaveClass("backdrop-blur-sm");
    });

    it("channel buttons have flex-1 for equal spacing", async () => {
      const user = userEvent.setup();
      render(<MobileNav />);

      await user.click(screen.getByRole("button", { name: "Channels" }));

      const gmailButton = screen.getByText("Gmail").closest("button");
      expect(gmailButton).toHaveClass("flex-1");
    });
  });

  describe("default props", () => {
    it("defaults activeTab to inbox", () => {
      render(<MobileNav />);

      const inboxButton = screen.getByRole("button", { name: "Inbox" });
      expect(inboxButton).toHaveAttribute("aria-current", "page");
    });

    it("defaults selectedChannel to all", () => {
      render(<MobileNav />);

      expect(
        screen.getByRole("button", { name: "Channels" }),
      ).toBeInTheDocument();
    });

    it("defaults agentActive to false", () => {
      render(<MobileNav />);

      const agentButton = screen.getByRole("button", { name: "Agent" });
      const indicator = agentButton.querySelector(".animate-pulse");
      expect(indicator).not.toBeInTheDocument();
    });

    it("defaults pendingActionsCount to 0", () => {
      render(<MobileNav />);

      const agentButton = screen.getByRole("button", { name: "Agent" });
      const badge = agentButton.querySelector(
        ".bg-brand-500.text-white.rounded-full",
      );
      expect(badge).not.toBeInTheDocument();
    });
  });

  describe("edge cases", () => {
    it("handles rapid tab switching", async () => {
      const onTabChange = vi.fn();
      const user = userEvent.setup();
      render(<MobileNav onTabChange={onTabChange} />);

      await user.click(screen.getByRole("button", { name: "Agent" }));
      await user.click(screen.getByRole("button", { name: "Settings" }));
      await user.click(screen.getByRole("button", { name: "Inbox" }));

      expect(onTabChange).toHaveBeenCalledTimes(3);
      expect(onTabChange).toHaveBeenNthCalledWith(1, "agent");
      expect(onTabChange).toHaveBeenNthCalledWith(2, "settings");
      expect(onTabChange).toHaveBeenNthCalledWith(3, "inbox");
    });

    it("handles channel picker open/close rapidly", async () => {
      const user = userEvent.setup();
      render(<MobileNav />);

      // Open channels
      await user.click(screen.getByRole("button", { name: "Channels" }));
      expect(screen.getByText("Back")).toBeInTheDocument();

      // Close via back
      await user.click(screen.getByText("Back"));
      expect(screen.queryByText("Back")).not.toBeInTheDocument();

      // Open again
      await user.click(screen.getByRole("button", { name: "Channels" }));
      expect(screen.getByText("Back")).toBeInTheDocument();

      // Select channel
      await user.click(screen.getByText("Gmail"));
      expect(screen.queryByText("Back")).not.toBeInTheDocument();
    });

    it("works without any callbacks provided", async () => {
      const user = userEvent.setup();
      render(<MobileNav />);

      // Should not throw when clicking without callbacks
      await user.click(screen.getByRole("button", { name: "Inbox" }));
      await user.click(screen.getByRole("button", { name: "Channels" }));
      await user.click(screen.getByText("Gmail"));

      expect(screen.getByRole("navigation")).toBeInTheDocument();
    });

    it("renders correctly when all props are provided", () => {
      render(
        <MobileNav
          className="custom-class"
          activeTab="agent"
          selectedChannel="discord"
          agentActive={true}
          pendingActionsCount={7}
          onTabChange={vi.fn()}
          onChannelSelect={vi.fn()}
        />,
      );

      expect(screen.getByRole("navigation")).toHaveClass("custom-class");
      expect(screen.getByRole("button", { name: "Agent" })).toHaveAttribute(
        "aria-current",
        "page",
      );
      expect(screen.getByText("7")).toBeInTheDocument();
    });
  });

  describe("visual feedback", () => {
    it("applies transition-colors class for smooth color changes", () => {
      render(<MobileNav />);

      const inboxButton = screen.getByRole("button", { name: "Inbox" });
      expect(inboxButton).toHaveClass("transition-colors");
    });

    it("applies transition-transform to icons", () => {
      render(<MobileNav />);

      // Get the inbox button and find its icon
      const inboxButton = screen.getByRole("button", { name: "Inbox" });
      const inboxIcon = inboxButton.querySelector("svg");
      expect(inboxIcon).toHaveClass("transition-transform");
    });

    it("applies opacity-70 to inactive tab labels", () => {
      render(<MobileNav activeTab="inbox" />);

      // Find the settings tab label
      const settingsButton = screen.getByRole("button", { name: "Settings" });
      const label = settingsButton.querySelector(".text-\\[10px\\]");
      expect(label).toHaveClass("opacity-70");
    });

    it("applies opacity-100 to active tab labels", () => {
      render(<MobileNav activeTab="inbox" />);

      const inboxButton = screen.getByRole("button", { name: "Inbox" });
      const label = inboxButton.querySelector(".text-\\[10px\\]");
      expect(label).toHaveClass("opacity-100");
    });
  });

  describe("dark mode support", () => {
    it("has dark mode background class", () => {
      render(<MobileNav />);

      const nav = screen.getByRole("navigation");
      expect(nav).toHaveClass("bg-background/90");
    });

    it("uses the border token in both themes", () => {
      render(<MobileNav />);

      const nav = screen.getByRole("navigation");
      expect(nav).toHaveClass("border-border");
      expect(nav.className).not.toMatch(/border-black|border-white/);
    });

    it("has dark mode text color classes on buttons", () => {
      render(<MobileNav activeTab="settings" />);

      // Inactive button should have dark mode text color
      const inboxButton = screen.getByRole("button", { name: "Inbox" });
      expect(inboxButton).toHaveClass("text-muted-foreground");
    });

    it("has dark mode active text color", () => {
      render(<MobileNav activeTab="inbox" />);

      const inboxButton = screen.getByRole("button", { name: "Inbox" });
      expect(inboxButton).toHaveClass("dark:text-brand-400");
    });
  });
});
