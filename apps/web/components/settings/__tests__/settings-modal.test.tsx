import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SettingsModal } from "../settings-modal";

// Mock i18n context
const mockT = vi.fn((key: string) => {
  const translations: Record<string, string> = {
    "settings.title": "Settings",
    "common.profile": "Profile",
    "settings.notifications": "Notifications",
    "settings.ai.tab": "AI",
  };
  return translations[key] || key;
});

vi.mock("@/lib/i18n", () => ({
  useTranslation: () => ({ t: mockT }),
}));

// Mock the tab components to simplify testing
vi.mock("../tabs", () => ({
  ProfileTab: () => (
    <div data-testid="profile-tab-content">Profile Tab Content</div>
  ),
  ChannelsTab: () => (
    <div data-testid="channels-tab-content">Channels Tab Content</div>
  ),
  PreferencesTab: () => (
    <div data-testid="preferences-tab-content">Preferences Tab Content</div>
  ),
  NotificationsTab: () => (
    <div data-testid="notifications-tab-content">Notifications Tab Content</div>
  ),
  SecurityTab: () => (
    <div data-testid="security-tab-content">Security Tab Content</div>
  ),
  PasskeysTab: () => (
    <div data-testid="passkeys-tab-content">Passkeys Tab Content</div>
  ),
  AutomationTab: () => (
    <div data-testid="automation-tab-content">Automation Tab Content</div>
  ),
  AgentTab: () => <div data-testid="agent-tab-content">Agent Tab Content</div>,
  AITab: () => <div data-testid="ai-tab-content">AI Tab Content</div>,
}));

// Mock icons - source imports from @/components/icons (consolidated barrel)
vi.mock("@/components/icons", () => ({
  CuteUserIcon: ({ className }: { className?: string }) => (
    <span data-testid="user-icon" className={className} />
  ),
  CuteBellIcon: ({ className }: { className?: string }) => (
    <span data-testid="bell-icon" className={className} />
  ),
  CuteShieldIcon: ({ className }: { className?: string }) => (
    <span data-testid="shield-icon" className={className} />
  ),
  CutePaletteIcon: ({ className }: { className?: string }) => (
    <span data-testid="palette-icon" className={className} />
  ),
  CuteLinkIcon: ({ className }: { className?: string }) => (
    <span data-testid="link-icon" className={className} />
  ),
  CuteZapIcon: ({ className }: { className?: string }) => (
    <span data-testid="zap-icon" className={className} />
  ),
  CuteBotIcon: ({ className }: { className?: string }) => (
    <span data-testid="bot-icon" className={className} />
  ),
  CuteKeyIcon: ({ className }: { className?: string }) => (
    <span data-testid="key-icon" className={className} />
  ),
  CuteSparklesIcon: ({ className }: { className?: string }) => (
    <span data-testid="sparkles-icon" className={className} />
  ),
}));

// Mock localStorage
const localStorageMock = {
  getItem: vi.fn(),
  setItem: vi.fn(),
  removeItem: vi.fn(),
  clear: vi.fn(),
};
Object.defineProperty(window, "localStorage", { value: localStorageMock });

// Mock scrollIntoView for JSDOM
Element.prototype.scrollIntoView = vi.fn();

describe("SettingsModal", () => {
  const defaultProps = {
    open: true,
    onOpenChange: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    localStorageMock.setItem.mockClear();
  });

  describe("rendering", () => {
    it("renders the modal when open is true", () => {
      render(<SettingsModal {...defaultProps} />);
      expect(screen.getByRole("dialog")).toBeInTheDocument();
    });

    it("does not render the modal when open is false", () => {
      render(<SettingsModal {...defaultProps} open={false} />);
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    it("renders the modal title", () => {
      render(<SettingsModal {...defaultProps} />);
      expect(screen.getByText("Settings")).toBeInTheDocument();
    });

    it("renders the modal description", () => {
      render(<SettingsModal {...defaultProps} />);
      expect(
        screen.getByText(
          "Manage your account settings, connected channels, and preferences.",
        ),
      ).toBeInTheDocument();
    });

    it("renders the Close button in footer", () => {
      render(<SettingsModal {...defaultProps} />);
      // The Close button is in the footer
      const buttons = screen.getAllByRole("button", { name: "Close" });
      expect(buttons.length).toBeGreaterThan(0);
    });

    it("renders the Save Preferences button", () => {
      render(<SettingsModal {...defaultProps} />);
      expect(
        screen.getByRole("button", { name: "Save Preferences" }),
      ).toBeInTheDocument();
    });
  });

  describe("tabs rendering", () => {
    it("renders all tab triggers", () => {
      render(<SettingsModal {...defaultProps} />);

      expect(screen.getByRole("tab", { name: /Profile/i })).toBeInTheDocument();
      expect(
        screen.getByRole("tab", { name: /Channels/i }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("tab", { name: /Preferences/i }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("tab", { name: /Notifications/i }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("tab", { name: /Security/i }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("tab", { name: /Passkeys/i }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("tab", { name: /Automation/i }),
      ).toBeInTheDocument();
      expect(screen.getByRole("tab", { name: /Agent/i })).toBeInTheDocument();
      expect(screen.getByRole("tab", { name: "AI" })).toBeInTheDocument();
    });

    it("renders all 9 tabs", () => {
      render(<SettingsModal {...defaultProps} />);
      const tabs = screen.getAllByRole("tab");
      expect(tabs).toHaveLength(9);
    });

    it("renders icons for each tab", () => {
      render(<SettingsModal {...defaultProps} />);

      expect(screen.getByTestId("user-icon")).toBeInTheDocument();
      expect(screen.getByTestId("link-icon")).toBeInTheDocument();
      expect(screen.getByTestId("palette-icon")).toBeInTheDocument();
      expect(screen.getByTestId("bell-icon")).toBeInTheDocument();
      expect(screen.getByTestId("shield-icon")).toBeInTheDocument();
      expect(screen.getByTestId("zap-icon")).toBeInTheDocument();
      expect(screen.getByTestId("bot-icon")).toBeInTheDocument();
      expect(screen.getByTestId("sparkles-icon")).toBeInTheDocument();
    });
  });

  describe("initial tab selection", () => {
    it("defaults to profile tab when no initialTab is provided", () => {
      render(<SettingsModal {...defaultProps} />);

      const profileTab = screen.getByRole("tab", { name: /Profile/i });
      expect(profileTab).toHaveAttribute("data-state", "active");
    });

    it("selects the specified initialTab", () => {
      render(<SettingsModal {...defaultProps} initialTab="security" />);

      const securityTab = screen.getByRole("tab", { name: /Security/i });
      expect(securityTab).toHaveAttribute("data-state", "active");
    });

    it("selects channels tab when initialTab is channels", () => {
      render(<SettingsModal {...defaultProps} initialTab="channels" />);

      const channelsTab = screen.getByRole("tab", { name: /Channels/i });
      expect(channelsTab).toHaveAttribute("data-state", "active");
    });

    it("selects preferences tab when initialTab is preferences", () => {
      render(<SettingsModal {...defaultProps} initialTab="preferences" />);

      const preferencesTab = screen.getByRole("tab", { name: /Preferences/i });
      expect(preferencesTab).toHaveAttribute("data-state", "active");
    });

    it("selects notifications tab when initialTab is notifications", () => {
      render(<SettingsModal {...defaultProps} initialTab="notifications" />);

      const notificationsTab = screen.getByRole("tab", {
        name: /Notifications/i,
      });
      expect(notificationsTab).toHaveAttribute("data-state", "active");
    });

    it("selects passkeys tab when initialTab is passkeys", () => {
      render(<SettingsModal {...defaultProps} initialTab="passkeys" />);

      const passkeysTab = screen.getByRole("tab", { name: /Passkeys/i });
      expect(passkeysTab).toHaveAttribute("data-state", "active");
    });

    it("selects automation tab when initialTab is automation", () => {
      render(<SettingsModal {...defaultProps} initialTab="automation" />);

      const automationTab = screen.getByRole("tab", { name: /Automation/i });
      expect(automationTab).toHaveAttribute("data-state", "active");
    });

    it("selects agent tab when initialTab is agent", () => {
      render(<SettingsModal {...defaultProps} initialTab="agent" />);

      const agentTab = screen.getByRole("tab", { name: /Agent/i });
      expect(agentTab).toHaveAttribute("data-state", "active");
    });

    it("selects the AI tab when initialTab is ai", () => {
      render(<SettingsModal {...defaultProps} initialTab="ai" />);

      const aiTab = screen.getByRole("tab", { name: "AI" });
      expect(aiTab).toHaveAttribute("data-state", "active");
    });
  });

  describe("tab navigation", () => {
    it("switches to channels tab on click", async () => {
      const user = userEvent.setup();
      render(<SettingsModal {...defaultProps} />);

      const channelsTab = screen.getByRole("tab", { name: /Channels/i });
      await user.click(channelsTab);

      expect(channelsTab).toHaveAttribute("data-state", "active");
      expect(screen.getByRole("tab", { name: /Profile/i })).toHaveAttribute(
        "data-state",
        "inactive",
      );
    });

    it("switches to security tab on click", async () => {
      const user = userEvent.setup();
      render(<SettingsModal {...defaultProps} />);

      const securityTab = screen.getByRole("tab", { name: /Security/i });
      await user.click(securityTab);

      expect(securityTab).toHaveAttribute("data-state", "active");
    });

    it("switches between multiple tabs", async () => {
      const user = userEvent.setup();
      render(<SettingsModal {...defaultProps} />);

      // Switch to channels
      await user.click(screen.getByRole("tab", { name: /Channels/i }));
      expect(screen.getByRole("tab", { name: /Channels/i })).toHaveAttribute(
        "data-state",
        "active",
      );

      // Switch to preferences
      await user.click(screen.getByRole("tab", { name: /Preferences/i }));
      expect(screen.getByRole("tab", { name: /Preferences/i })).toHaveAttribute(
        "data-state",
        "active",
      );
      expect(screen.getByRole("tab", { name: /Channels/i })).toHaveAttribute(
        "data-state",
        "inactive",
      );

      // Switch to agent
      await user.click(screen.getByRole("tab", { name: /Agent/i }));
      expect(screen.getByRole("tab", { name: /Agent/i })).toHaveAttribute(
        "data-state",
        "active",
      );
      expect(screen.getByRole("tab", { name: /Preferences/i })).toHaveAttribute(
        "data-state",
        "inactive",
      );
    });

    it("can switch back to profile tab", async () => {
      const user = userEvent.setup();
      render(<SettingsModal {...defaultProps} />);

      // Switch away from profile
      await user.click(screen.getByRole("tab", { name: /Security/i }));
      expect(screen.getByRole("tab", { name: /Security/i })).toHaveAttribute(
        "data-state",
        "active",
      );

      // Switch back to profile
      await user.click(screen.getByRole("tab", { name: /Profile/i }));
      expect(screen.getByRole("tab", { name: /Profile/i })).toHaveAttribute(
        "data-state",
        "active",
      );
    });
  });

  describe("keyboard navigation", () => {
    it("navigates to next tab with ArrowRight", async () => {
      const user = userEvent.setup();
      render(<SettingsModal {...defaultProps} />);

      const profileTab = screen.getByRole("tab", { name: /Profile/i });
      profileTab.focus();

      await user.keyboard("{ArrowRight}");

      expect(screen.getByRole("tab", { name: /Channels/i })).toHaveFocus();
    });

    it("navigates to previous tab with ArrowLeft", async () => {
      const user = userEvent.setup();
      render(<SettingsModal {...defaultProps} initialTab="channels" />);

      const channelsTab = screen.getByRole("tab", { name: /Channels/i });
      channelsTab.focus();

      await user.keyboard("{ArrowLeft}");

      expect(screen.getByRole("tab", { name: /Profile/i })).toHaveFocus();
    });

    it("wraps from last tab to first with ArrowRight", async () => {
      const user = userEvent.setup();
      render(<SettingsModal {...defaultProps} initialTab="agent" />);

      const agentTab = screen.getByRole("tab", { name: /Agent/i });
      agentTab.focus();

      await user.keyboard("{ArrowRight}");

      expect(screen.getByRole("tab", { name: /Profile/i })).toHaveFocus();
    });

    it("wraps from first tab to last with ArrowLeft", async () => {
      const user = userEvent.setup();
      render(<SettingsModal {...defaultProps} />);

      const profileTab = screen.getByRole("tab", { name: /Profile/i });
      profileTab.focus();

      await user.keyboard("{ArrowLeft}");

      expect(screen.getByRole("tab", { name: /Agent/i })).toHaveFocus();
    });

    it("navigates to first tab with Home key", async () => {
      const user = userEvent.setup();
      render(<SettingsModal {...defaultProps} initialTab="security" />);

      const securityTab = screen.getByRole("tab", { name: /Security/i });
      securityTab.focus();

      await user.keyboard("{Home}");

      expect(screen.getByRole("tab", { name: /Profile/i })).toHaveFocus();
    });

    it("navigates to last tab with End key", async () => {
      const user = userEvent.setup();
      render(<SettingsModal {...defaultProps} />);

      const profileTab = screen.getByRole("tab", { name: /Profile/i });
      profileTab.focus();

      await user.keyboard("{End}");

      expect(screen.getByRole("tab", { name: /Agent/i })).toHaveFocus();
    });

    it("activates tab on Enter key", async () => {
      const user = userEvent.setup();
      render(<SettingsModal {...defaultProps} />);

      const profileTab = screen.getByRole("tab", { name: /Profile/i });
      profileTab.focus();

      await user.keyboard("{ArrowRight}");
      await user.keyboard("{Enter}");

      expect(screen.getByRole("tab", { name: /Channels/i })).toHaveAttribute(
        "data-state",
        "active",
      );
    });

    it("activates tab on Space key", async () => {
      const user = userEvent.setup();
      render(<SettingsModal {...defaultProps} />);

      const profileTab = screen.getByRole("tab", { name: /Profile/i });
      profileTab.focus();

      await user.keyboard("{ArrowRight}");
      await user.keyboard(" ");

      expect(screen.getByRole("tab", { name: /Channels/i })).toHaveAttribute(
        "data-state",
        "active",
      );
    });
  });

  describe("modal open/close behavior", () => {
    it("calls onOpenChange(false) when Close button is clicked", async () => {
      const onOpenChange = vi.fn();
      const user = userEvent.setup();
      render(<SettingsModal {...defaultProps} onOpenChange={onOpenChange} />);

      // Get the footer Close button (there may be multiple Close buttons)
      const closeButtons = screen.getAllByRole("button", { name: "Close" });
      // The footer Close button is the one with tabIndex="0"
      const footerCloseButton = closeButtons.find(
        (btn) => btn.getAttribute("tabindex") === "0",
      );
      await user.click(footerCloseButton!);

      expect(onOpenChange).toHaveBeenCalledWith(false);
    });

    it("calls onOpenChange(false) when Save Preferences is clicked", async () => {
      const onOpenChange = vi.fn();
      const user = userEvent.setup();
      render(<SettingsModal {...defaultProps} onOpenChange={onOpenChange} />);

      await user.click(
        screen.getByRole("button", { name: "Save Preferences" }),
      );

      expect(onOpenChange).toHaveBeenCalledWith(false);
    });

    it("closes modal when pressing Escape key", async () => {
      const onOpenChange = vi.fn();
      const user = userEvent.setup();
      render(<SettingsModal {...defaultProps} onOpenChange={onOpenChange} />);

      await user.keyboard("{Escape}");

      await waitFor(() => {
        expect(onOpenChange).toHaveBeenCalledWith(false);
      });
    });

    it("resets to initialTab when modal reopens", async () => {
      const { rerender } = render(
        <SettingsModal {...defaultProps} initialTab="profile" />,
      );

      // Verify profile tab is selected initially
      expect(screen.getByRole("tab", { name: /Profile/i })).toHaveAttribute(
        "data-state",
        "active",
      );

      // Close and reopen with different initialTab
      rerender(
        <SettingsModal {...defaultProps} open={false} initialTab="profile" />,
      );
      rerender(
        <SettingsModal {...defaultProps} open={true} initialTab="security" />,
      );

      await waitFor(() => {
        expect(screen.getByRole("tab", { name: /Security/i })).toHaveAttribute(
          "data-state",
          "active",
        );
      });
    });
  });

  describe("save preferences functionality", () => {
    it("saves preferences to localStorage when Save Preferences is clicked", async () => {
      const user = userEvent.setup();
      render(<SettingsModal {...defaultProps} />);

      await user.click(
        screen.getByRole("button", { name: "Save Preferences" }),
      );

      expect(localStorageMock.setItem).toHaveBeenCalledWith(
        "userPreferences",
        expect.any(String),
      );
    });

    it("saves preferences as JSON", async () => {
      const user = userEvent.setup();
      render(<SettingsModal {...defaultProps} />);

      await user.click(
        screen.getByRole("button", { name: "Save Preferences" }),
      );

      const savedValue = localStorageMock.setItem.mock.calls[0][1];
      expect(() => JSON.parse(savedValue)).not.toThrow();
    });
  });

  describe("tab layout", () => {
    it("lists the tabs down the left side from 768px wide", () => {
      render(<SettingsModal {...defaultProps} />);
      expect(screen.getByRole("tablist")).toHaveClass(
        "md:flex-col",
        "md:w-full",
      );
    });

    it("scrolls the tab row sideways below 768px", () => {
      render(<SettingsModal {...defaultProps} />);
      expect(screen.getByRole("tablist").parentElement).toHaveClass(
        "overflow-x-auto",
        "md:overflow-x-visible",
      );
    });

    it("shows no fade while every tab fits", () => {
      render(<SettingsModal {...defaultProps} />);
      expect(screen.queryByTestId("tabs-fade")).not.toBeInTheDocument();
    });

    it("fades the end of the tab row while tabs are hidden", async () => {
      const original = Object.getOwnPropertyDescriptor(
        HTMLElement.prototype,
        "scrollWidth",
      );
      Object.defineProperty(HTMLElement.prototype, "scrollWidth", {
        configurable: true,
        get: () => 900,
      });
      render(<SettingsModal {...defaultProps} />);
      expect(await screen.findByTestId("tabs-fade")).toHaveClass("md:hidden");
      if (original) {
        Object.defineProperty(HTMLElement.prototype, "scrollWidth", original);
      } else {
        Reflect.deleteProperty(HTMLElement.prototype, "scrollWidth");
      }
    });

    it("moves down the tab list with the arrow keys from 768px wide", async () => {
      const user = userEvent.setup();
      const matchMedia = vi.mocked(window.matchMedia);
      const narrow = matchMedia.getMockImplementation();
      matchMedia.mockImplementation((query: string) => ({
        matches: query === "(min-width: 768px)",
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      }));
      render(<SettingsModal {...defaultProps} />);
      const tabs = screen.getAllByRole("tab");
      expect(screen.getByRole("tablist")).toHaveAttribute(
        "aria-orientation",
        "vertical",
      );
      tabs[0].focus();
      await user.keyboard("{ArrowDown}");
      expect(tabs[1]).toHaveFocus();
      await user.keyboard("{ArrowRight}");
      expect(tabs[1]).toHaveFocus();
      if (narrow) matchMedia.mockImplementation(narrow);
    });

    it("moves along the tab row with the arrow keys below 768px", async () => {
      const user = userEvent.setup();
      render(<SettingsModal {...defaultProps} />);
      const tabs = screen.getAllByRole("tab");
      expect(screen.getByRole("tablist")).toHaveAttribute(
        "aria-orientation",
        "horizontal",
      );
      tabs[0].focus();
      await user.keyboard("{ArrowRight}");
      expect(tabs[1]).toHaveFocus();
      await user.keyboard("{ArrowDown}");
      expect(tabs[1]).toHaveFocus();
    });

    it("aligns the footer buttons to the right in one row", () => {
      render(<SettingsModal {...defaultProps} />);
      const footer = screen.getByRole("button", { name: "Save Preferences" })
        .parentElement;
      expect(footer).toHaveClass("flex-row", "justify-end");
    });
  });

  describe("accessibility", () => {
    it('has role="dialog" on the modal', () => {
      render(<SettingsModal {...defaultProps} />);
      expect(screen.getByRole("dialog")).toBeInTheDocument();
    });

    it("has a tablist role for tabs container", () => {
      render(<SettingsModal {...defaultProps} />);
      expect(screen.getByRole("tablist")).toBeInTheDocument();
    });

    it('each tab trigger has role="tab"', () => {
      render(<SettingsModal {...defaultProps} />);
      const tabs = screen.getAllByRole("tab");
      expect(tabs).toHaveLength(9);
    });

    it('active tab has aria-selected="true"', () => {
      render(<SettingsModal {...defaultProps} />);

      const profileTab = screen.getByRole("tab", { name: /Profile/i });
      expect(profileTab).toHaveAttribute("aria-selected", "true");
    });

    it('inactive tabs have aria-selected="false"', () => {
      render(<SettingsModal {...defaultProps} />);

      const channelsTab = screen.getByRole("tab", { name: /Channels/i });
      expect(channelsTab).toHaveAttribute("aria-selected", "false");
    });

    it("updates aria-selected when tab changes", async () => {
      const user = userEvent.setup();
      render(<SettingsModal {...defaultProps} />);

      const profileTab = screen.getByRole("tab", { name: /Profile/i });
      const channelsTab = screen.getByRole("tab", { name: /Channels/i });

      expect(profileTab).toHaveAttribute("aria-selected", "true");
      expect(channelsTab).toHaveAttribute("aria-selected", "false");

      await user.click(channelsTab);

      expect(profileTab).toHaveAttribute("aria-selected", "false");
      expect(channelsTab).toHaveAttribute("aria-selected", "true");
    });

    it("dialog is labeled by title", () => {
      render(<SettingsModal {...defaultProps} />);

      const dialog = screen.getByRole("dialog");
      const title = screen.getByText("Settings");

      expect(dialog).toHaveAttribute("aria-labelledby", title.id);
    });

    it("dialog is described by description", () => {
      render(<SettingsModal {...defaultProps} />);

      const dialog = screen.getByRole("dialog");
      const description = screen.getByText(
        "Manage your account settings, connected channels, and preferences.",
      );

      expect(dialog).toHaveAttribute("aria-describedby", description.id);
    });

    it("footer buttons are focusable", async () => {
      render(<SettingsModal {...defaultProps} />);

      // Get the footer Close button (there may be multiple Close buttons)
      const closeButtons = screen.getAllByRole("button", { name: "Close" });
      const footerCloseButton = closeButtons.find(
        (btn) => btn.getAttribute("tabindex") === "0",
      );
      const saveButton = screen.getByRole("button", {
        name: "Save Preferences",
      });

      expect(footerCloseButton).toHaveAttribute("tabindex", "0");
      expect(saveButton).toHaveAttribute("tabindex", "0");
    });
  });

  describe("active tab styling", () => {
    it('active tab has data-state="active"', () => {
      render(<SettingsModal {...defaultProps} />);

      const profileTab = screen.getByRole("tab", { name: /Profile/i });
      expect(profileTab).toHaveAttribute("data-state", "active");
    });

    it('inactive tabs have data-state="inactive"', () => {
      render(<SettingsModal {...defaultProps} />);

      const channelsTab = screen.getByRole("tab", { name: /Channels/i });
      const securityTab = screen.getByRole("tab", { name: /Security/i });

      expect(channelsTab).toHaveAttribute("data-state", "inactive");
      expect(securityTab).toHaveAttribute("data-state", "inactive");
    });

    it("updates data-state when tab changes", async () => {
      const user = userEvent.setup();
      render(<SettingsModal {...defaultProps} />);

      const profileTab = screen.getByRole("tab", { name: /Profile/i });
      const channelsTab = screen.getByRole("tab", { name: /Channels/i });

      expect(profileTab).toHaveAttribute("data-state", "active");
      expect(channelsTab).toHaveAttribute("data-state", "inactive");

      await user.click(channelsTab);

      expect(profileTab).toHaveAttribute("data-state", "inactive");
      expect(channelsTab).toHaveAttribute("data-state", "active");
    });
  });

  describe("tab content switching", () => {
    it("renders all tab content components", () => {
      render(<SettingsModal {...defaultProps} />);

      // All tab contents should be rendered but only active one is visible
      expect(screen.getByTestId("profile-tab-content")).toBeInTheDocument();
      expect(screen.getByTestId("channels-tab-content")).toBeInTheDocument();
      expect(screen.getByTestId("preferences-tab-content")).toBeInTheDocument();
      expect(
        screen.getByTestId("notifications-tab-content"),
      ).toBeInTheDocument();
      expect(screen.getByTestId("security-tab-content")).toBeInTheDocument();
      expect(screen.getByTestId("passkeys-tab-content")).toBeInTheDocument();
      expect(screen.getByTestId("automation-tab-content")).toBeInTheDocument();
      expect(screen.getByTestId("agent-tab-content")).toBeInTheDocument();
      expect(screen.getByTestId("ai-tab-content")).toBeInTheDocument();
    });
  });

  describe("controlled state behavior", () => {
    it("respects controlled open state", () => {
      const { rerender } = render(
        <SettingsModal {...defaultProps} open={false} />,
      );

      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

      rerender(<SettingsModal {...defaultProps} open={true} />);

      expect(screen.getByRole("dialog")).toBeInTheDocument();
    });

    it("updates when open prop changes", () => {
      const { rerender } = render(
        <SettingsModal {...defaultProps} open={true} />,
      );

      expect(screen.getByRole("dialog")).toBeInTheDocument();

      rerender(<SettingsModal {...defaultProps} open={false} />);

      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
  });

  describe("close button functionality", () => {
    it("dialog close button exists", () => {
      render(<SettingsModal {...defaultProps} />);

      // There should be Close buttons (X icon and footer Close)
      const closeButtons = screen.getAllByRole("button", { name: "Close" });
      expect(closeButtons.length).toBeGreaterThan(0);
    });

    it("footer Close button closes the modal", async () => {
      const onOpenChange = vi.fn();
      const user = userEvent.setup();
      render(<SettingsModal {...defaultProps} onOpenChange={onOpenChange} />);

      // Get the footer Close button (there may be multiple Close buttons)
      const closeButtons = screen.getAllByRole("button", { name: "Close" });
      const footerCloseButton = closeButtons.find(
        (btn) => btn.getAttribute("tabindex") === "0",
      );
      await user.click(footerCloseButton!);

      expect(onOpenChange).toHaveBeenCalledWith(false);
    });
  });

  describe("edge cases", () => {
    it("handles rapid tab clicks", async () => {
      const user = userEvent.setup();
      render(<SettingsModal {...defaultProps} />);

      // Rapid clicks
      await user.click(screen.getByRole("tab", { name: /Channels/i }));
      await user.click(screen.getByRole("tab", { name: /Security/i }));
      await user.click(screen.getByRole("tab", { name: /Agent/i }));

      expect(screen.getByRole("tab", { name: /Agent/i })).toHaveAttribute(
        "data-state",
        "active",
      );
    });

    it("handles modal open/close rapidly", async () => {
      const onOpenChange = vi.fn();
      const { rerender } = render(
        <SettingsModal
          {...defaultProps}
          onOpenChange={onOpenChange}
          open={true}
        />,
      );

      rerender(
        <SettingsModal
          {...defaultProps}
          onOpenChange={onOpenChange}
          open={false}
        />,
      );
      rerender(
        <SettingsModal
          {...defaultProps}
          onOpenChange={onOpenChange}
          open={true}
        />,
      );
      rerender(
        <SettingsModal
          {...defaultProps}
          onOpenChange={onOpenChange}
          open={false}
        />,
      );
      rerender(
        <SettingsModal
          {...defaultProps}
          onOpenChange={onOpenChange}
          open={true}
        />,
      );

      expect(screen.getByRole("dialog")).toBeInTheDocument();
    });

    it("maintains tab selection after modal reopen with same initialTab", async () => {
      const user = userEvent.setup();
      const onOpenChange = vi.fn();
      const { rerender } = render(
        <SettingsModal
          {...defaultProps}
          onOpenChange={onOpenChange}
          initialTab="profile"
        />,
      );

      // Change tab
      await user.click(screen.getByRole("tab", { name: /Security/i }));
      expect(screen.getByRole("tab", { name: /Security/i })).toHaveAttribute(
        "data-state",
        "active",
      );

      // Close and reopen
      rerender(
        <SettingsModal
          {...defaultProps}
          onOpenChange={onOpenChange}
          open={false}
          initialTab="profile"
        />,
      );
      rerender(
        <SettingsModal
          {...defaultProps}
          onOpenChange={onOpenChange}
          open={true}
          initialTab="profile"
        />,
      );

      // Should reset to initialTab
      await waitFor(() => {
        expect(screen.getByRole("tab", { name: /Profile/i })).toHaveAttribute(
          "data-state",
          "active",
        );
      });
    });
  });

  describe("footer buttons", () => {
    it("renders both footer buttons", () => {
      render(<SettingsModal {...defaultProps} />);

      // Get Close buttons and find the one in the footer (has tabindex=0)
      const closeButtons = screen.getAllByRole("button", { name: "Close" });
      const footerCloseButton = closeButtons.find(
        (btn) => btn.getAttribute("tabindex") === "0",
      );
      expect(footerCloseButton).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Save Preferences" }),
      ).toBeInTheDocument();
    });

    it("footer buttons have proper tabIndex", () => {
      render(<SettingsModal {...defaultProps} />);

      const closeButtons = screen.getAllByRole("button", { name: "Close" });
      const footerCloseButton = closeButtons.find(
        (btn) => btn.getAttribute("tabindex") === "0",
      );
      expect(footerCloseButton).toHaveAttribute("tabindex", "0");
      expect(
        screen.getByRole("button", { name: "Save Preferences" }),
      ).toHaveAttribute("tabindex", "0");
    });
  });

  describe("translation integration", () => {
    it("uses translation for title", () => {
      render(<SettingsModal {...defaultProps} />);
      expect(mockT).toHaveBeenCalledWith("settings.title");
    });

    it("uses translation for profile tab", () => {
      render(<SettingsModal {...defaultProps} />);
      expect(mockT).toHaveBeenCalledWith("common.profile");
    });

    it("uses translation for notifications tab", () => {
      render(<SettingsModal {...defaultProps} />);
      expect(mockT).toHaveBeenCalledWith("settings.notifications");
    });
  });
});
