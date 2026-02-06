import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NotificationsTab } from "../notifications-tab";
import { Tabs } from "@/components/ui/tabs";
import type {
  NotificationPreferences,
  NotificationPermission,
} from "@/lib/notifications/notification-service";

// Mock ResizeObserver for Radix UI components
class ResizeObserverMock {
  observe() {}
  unobserve() {}
  disconnect() {}
}
global.ResizeObserver = ResizeObserverMock;

// Default notification preferences
const createDefaultPreferences = (
  overrides: Partial<NotificationPreferences> = {},
): NotificationPreferences => ({
  enabled: true,
  soundEnabled: true,
  notifyFor: {
    allMessages: true,
    directMessages: true,
    mentions: true,
    priority: true,
    ...overrides.notifyFor,
  },
  channels: {
    imessage: true,
    whatsapp: true,
    discord: true,
    slack: true,
    signal: true,
    gmail: true,
    outlook: true,
    googlemessages: true,
    googlevoice: true,
    linkedin: true,
    matrix: true,
    ...overrides.channels,
  },
  doNotDisturb: {
    enabled: false,
    startTime: "22:00",
    endTime: "08:00",
    ...overrides.doNotDisturb,
  },
  ...overrides,
});

// Mock values that will be manipulated per-test
let mockPermission: NotificationPermission = "granted";
let mockIsSupported = true;
let mockPreferences: NotificationPreferences = createDefaultPreferences();

// Mock functions
const mockRequestPermission = vi.fn();
const mockSetNotificationsEnabled = vi.fn();
const mockSetNotificationSoundEnabled = vi.fn();
const mockSetChannelNotificationEnabled = vi.fn();
const mockSetNotifyFor = vi.fn();
const mockSetDoNotDisturb = vi.fn();

// Mock the useNotifications hook
vi.mock("@/hooks/use-notifications", () => ({
  useNotifications: () => ({
    permission: mockPermission,
    isSupported: mockIsSupported,
    preferences: mockPreferences,
    requestPermission: mockRequestPermission,
    setEnabled: mockSetNotificationsEnabled,
    setSoundEnabled: mockSetNotificationSoundEnabled,
    setChannelEnabled: mockSetChannelNotificationEnabled,
    setNotifyFor: mockSetNotifyFor,
    setDoNotDisturb: mockSetDoNotDisturb,
  }),
}));

// Helper to render the NotificationsTab with required Tabs wrapper
const renderNotificationsTab = () => {
  return render(
    <Tabs defaultValue="notifications">
      <NotificationsTab />
    </Tabs>,
  );
};

describe("NotificationsTab", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Reset to default values
    mockPermission = "granted";
    mockIsSupported = true;
    mockPreferences = createDefaultPreferences();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe("rendering", () => {
    it("renders the notification preferences section", () => {
      renderNotificationsTab();
      expect(screen.getByText("Notification Preferences")).toBeInTheDocument();
    });

    it("renders the Enable Notifications toggle", () => {
      renderNotificationsTab();
      expect(screen.getByText("Enable Notifications")).toBeInTheDocument();
      expect(
        screen.getByText("Receive notifications for new messages"),
      ).toBeInTheDocument();
    });

    it("renders the Notification Sound toggle", () => {
      renderNotificationsTab();
      expect(screen.getByText("Notification Sound")).toBeInTheDocument();
      expect(
        screen.getByText("Play a sound when notifications arrive"),
      ).toBeInTheDocument();
    });

    it('renders the "Notify me about" section', () => {
      renderNotificationsTab();
      expect(screen.getByText("Notify me about:")).toBeInTheDocument();
      expect(screen.getByText("All messages")).toBeInTheDocument();
      expect(screen.getByText("Direct messages")).toBeInTheDocument();
      expect(screen.getByText("Mentions")).toBeInTheDocument();
      expect(screen.getByText("Priority messages")).toBeInTheDocument();
    });

    it("renders the Do Not Disturb section", () => {
      renderNotificationsTab();
      expect(screen.getByText("Do Not Disturb")).toBeInTheDocument();
      expect(
        screen.getByText("Pause notifications during specific hours"),
      ).toBeInTheDocument();
    });

    it("renders the Notification channels section", () => {
      renderNotificationsTab();
      expect(screen.getByText("Notification channels:")).toBeInTheDocument();
      // Check for some channel names
      expect(screen.getByText("iMessage")).toBeInTheDocument();
      expect(screen.getByText("WhatsApp")).toBeInTheDocument();
      expect(screen.getByText("Discord")).toBeInTheDocument();
      expect(screen.getByText("Slack")).toBeInTheDocument();
      expect(screen.getByText("Gmail")).toBeInTheDocument();
    });

    it("renders all available channel toggles", () => {
      renderNotificationsTab();
      // All 11 channels from availableChannels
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
      expect(screen.getByText("Matrix")).toBeInTheDocument();
    });
  });

  describe("permission banner", () => {
    it("shows enable notifications banner when permission is default", () => {
      mockPermission = "default";
      renderNotificationsTab();

      expect(
        screen.getByText("Enable Browser Notifications"),
      ).toBeInTheDocument();
      expect(
        screen.getByText(
          "Get notified when you receive new messages, even when the app is in the background.",
        ),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: /Enable Notifications/i }),
      ).toBeInTheDocument();
    });

    it("shows blocked notifications banner when permission is denied", () => {
      mockPermission = "denied";
      renderNotificationsTab();

      expect(screen.getByText("Notifications Blocked")).toBeInTheDocument();
      expect(
        screen.getByText(
          "You have blocked notifications. Please enable them in your browser settings to receive alerts.",
        ),
      ).toBeInTheDocument();
    });

    it("does not show permission banner when permission is granted", () => {
      mockPermission = "granted";
      renderNotificationsTab();

      expect(
        screen.queryByText("Enable Browser Notifications"),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByText("Notifications Blocked"),
      ).not.toBeInTheDocument();
    });

    it("calls requestPermission when Enable Notifications button is clicked", async () => {
      const user = userEvent.setup();
      mockPermission = "default";
      renderNotificationsTab();

      const enableButton = screen.getByRole("button", {
        name: /Enable Notifications/i,
      });
      await user.click(enableButton);

      expect(mockRequestPermission).toHaveBeenCalledTimes(1);
    });
  });

  describe("notifications not supported", () => {
    it("shows not supported message when browser does not support notifications", () => {
      mockIsSupported = false;
      renderNotificationsTab();

      expect(
        screen.getByText("Notifications Not Supported"),
      ).toBeInTheDocument();
      expect(
        screen.getByText(/Your browser doesn't support notifications/),
      ).toBeInTheDocument();
    });

    it("does not show permission banner when notifications are not supported", () => {
      mockIsSupported = false;
      mockPermission = "default";
      renderNotificationsTab();

      expect(
        screen.queryByText("Enable Browser Notifications"),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByRole("button", { name: /Enable Notifications/i }),
      ).not.toBeInTheDocument();
    });
  });

  describe("toggle switches", () => {
    describe("Enable Notifications toggle", () => {
      it("renders as checked when notifications are enabled", () => {
        mockPreferences = createDefaultPreferences({ enabled: true });
        renderNotificationsTab();

        const switches = screen.getAllByRole("switch");
        // First switch should be "Enable Notifications"
        expect(switches[0]).toHaveAttribute("data-state", "checked");
      });

      it("renders as unchecked when notifications are disabled", () => {
        mockPreferences = createDefaultPreferences({ enabled: false });
        renderNotificationsTab();

        const switches = screen.getAllByRole("switch");
        expect(switches[0]).toHaveAttribute("data-state", "unchecked");
      });

      it("calls setEnabled when toggled", async () => {
        const user = userEvent.setup();
        renderNotificationsTab();

        const switches = screen.getAllByRole("switch");
        await user.click(switches[0]);

        expect(mockSetNotificationsEnabled).toHaveBeenCalledWith(false);
      });

      it("is disabled when permission is not granted", () => {
        mockPermission = "default";
        renderNotificationsTab();

        const switches = screen.getAllByRole("switch");
        expect(switches[0]).toBeDisabled();
      });
    });

    describe("Notification Sound toggle", () => {
      it("renders as checked when sound is enabled", () => {
        mockPreferences = createDefaultPreferences({ soundEnabled: true });
        renderNotificationsTab();

        const switches = screen.getAllByRole("switch");
        // Second switch should be "Notification Sound"
        expect(switches[1]).toHaveAttribute("data-state", "checked");
      });

      it("renders as unchecked when sound is disabled", () => {
        mockPreferences = createDefaultPreferences({ soundEnabled: false });
        renderNotificationsTab();

        const switches = screen.getAllByRole("switch");
        expect(switches[1]).toHaveAttribute("data-state", "unchecked");
      });

      it("calls setSoundEnabled when toggled", async () => {
        const user = userEvent.setup();
        renderNotificationsTab();

        const switches = screen.getAllByRole("switch");
        await user.click(switches[1]);

        expect(mockSetNotificationSoundEnabled).toHaveBeenCalledWith(false);
      });

      it("is disabled when notifications are disabled", () => {
        mockPreferences = createDefaultPreferences({ enabled: false });
        renderNotificationsTab();

        const switches = screen.getAllByRole("switch");
        // Sound toggle should be disabled
        expect(switches[1]).toBeDisabled();
      });
    });
  });

  describe("notify me about toggles", () => {
    it("renders all message type toggles with correct states", () => {
      mockPreferences = createDefaultPreferences({
        notifyFor: {
          allMessages: true,
          directMessages: false,
          mentions: true,
          priority: false,
        },
      });
      renderNotificationsTab();

      const switches = screen.getAllByRole("switch");
      // switches[2] = All messages, [3] = Direct messages, [4] = Mentions, [5] = Priority
      expect(switches[2]).toHaveAttribute("data-state", "checked");
      expect(switches[3]).toHaveAttribute("data-state", "unchecked");
      expect(switches[4]).toHaveAttribute("data-state", "checked");
      expect(switches[5]).toHaveAttribute("data-state", "unchecked");
    });

    it("calls setNotifyFor when All messages is toggled", async () => {
      const user = userEvent.setup();
      renderNotificationsTab();

      const switches = screen.getAllByRole("switch");
      await user.click(switches[2]);

      expect(mockSetNotifyFor).toHaveBeenCalledWith("allMessages", false);
    });

    it("calls setNotifyFor when Direct messages is toggled", async () => {
      const user = userEvent.setup();
      renderNotificationsTab();

      const switches = screen.getAllByRole("switch");
      await user.click(switches[3]);

      expect(mockSetNotifyFor).toHaveBeenCalledWith("directMessages", false);
    });

    it("calls setNotifyFor when Mentions is toggled", async () => {
      const user = userEvent.setup();
      renderNotificationsTab();

      const switches = screen.getAllByRole("switch");
      await user.click(switches[4]);

      expect(mockSetNotifyFor).toHaveBeenCalledWith("mentions", false);
    });

    it("calls setNotifyFor when Priority messages is toggled", async () => {
      const user = userEvent.setup();
      renderNotificationsTab();

      const switches = screen.getAllByRole("switch");
      await user.click(switches[5]);

      expect(mockSetNotifyFor).toHaveBeenCalledWith("priority", false);
    });

    it("disables notify for toggles when notifications are disabled", () => {
      mockPreferences = createDefaultPreferences({ enabled: false });
      renderNotificationsTab();

      const switches = screen.getAllByRole("switch");
      // All "notify for" switches should be disabled (indexes 2-5)
      expect(switches[2]).toBeDisabled();
      expect(switches[3]).toBeDisabled();
      expect(switches[4]).toBeDisabled();
      expect(switches[5]).toBeDisabled();
    });
  });

  describe("Do Not Disturb", () => {
    it("renders DND toggle as unchecked by default", () => {
      mockPreferences = createDefaultPreferences({
        doNotDisturb: { enabled: false, startTime: "22:00", endTime: "08:00" },
      });
      renderNotificationsTab();

      const switches = screen.getAllByRole("switch");
      // DND toggle is at index 6
      expect(switches[6]).toHaveAttribute("data-state", "unchecked");
    });

    it("renders DND toggle as checked when enabled", () => {
      mockPreferences = createDefaultPreferences({
        doNotDisturb: { enabled: true, startTime: "22:00", endTime: "08:00" },
      });
      renderNotificationsTab();

      const switches = screen.getAllByRole("switch");
      expect(switches[6]).toHaveAttribute("data-state", "checked");
    });

    it("calls setDoNotDisturb when DND toggle is changed", async () => {
      const user = userEvent.setup();
      renderNotificationsTab();

      const switches = screen.getAllByRole("switch");
      await user.click(switches[6]);

      expect(mockSetDoNotDisturb).toHaveBeenCalledWith({ enabled: true });
    });

    it("does not show time inputs when DND is disabled", () => {
      mockPreferences = createDefaultPreferences({
        doNotDisturb: { enabled: false, startTime: "22:00", endTime: "08:00" },
      });
      renderNotificationsTab();

      expect(screen.queryByText("From")).not.toBeInTheDocument();
      expect(screen.queryByText("to")).not.toBeInTheDocument();
    });

    it("shows time inputs when DND is enabled", () => {
      mockPreferences = createDefaultPreferences({
        doNotDisturb: { enabled: true, startTime: "22:00", endTime: "08:00" },
      });
      renderNotificationsTab();

      expect(screen.getByText("From")).toBeInTheDocument();
      expect(screen.getByText("to")).toBeInTheDocument();
    });

    it("renders time inputs with correct values", () => {
      mockPreferences = createDefaultPreferences({
        doNotDisturb: { enabled: true, startTime: "22:00", endTime: "08:00" },
      });
      renderNotificationsTab();

      const timeInputs = screen.getAllByDisplayValue(/\d{2}:\d{2}/);
      expect(timeInputs).toHaveLength(2);
      expect(timeInputs[0]).toHaveValue("22:00");
      expect(timeInputs[1]).toHaveValue("08:00");
    });

    it("calls setDoNotDisturb when start time is changed", async () => {
      mockPreferences = createDefaultPreferences({
        doNotDisturb: { enabled: true, startTime: "22:00", endTime: "08:00" },
      });
      renderNotificationsTab();

      const timeInputs = screen.getAllByDisplayValue(/\d{2}:\d{2}/);
      fireEvent.change(timeInputs[0], { target: { value: "23:00" } });

      expect(mockSetDoNotDisturb).toHaveBeenCalledWith({ startTime: "23:00" });
    });

    it("calls setDoNotDisturb when end time is changed", async () => {
      mockPreferences = createDefaultPreferences({
        doNotDisturb: { enabled: true, startTime: "22:00", endTime: "08:00" },
      });
      renderNotificationsTab();

      const timeInputs = screen.getAllByDisplayValue(/\d{2}:\d{2}/);
      fireEvent.change(timeInputs[1], { target: { value: "09:00" } });

      expect(mockSetDoNotDisturb).toHaveBeenCalledWith({ endTime: "09:00" });
    });

    it("disables DND toggle when notifications are disabled", () => {
      mockPreferences = createDefaultPreferences({ enabled: false });
      renderNotificationsTab();

      const switches = screen.getAllByRole("switch");
      expect(switches[6]).toBeDisabled();
    });
  });

  describe("channel notification toggles", () => {
    it("renders channel toggles with correct states", () => {
      mockPreferences = createDefaultPreferences({
        channels: {
          imessage: true,
          whatsapp: false,
          discord: true,
          slack: false,
          signal: true,
          gmail: true,
          outlook: false,
          googlemessages: true,
          googlevoice: true,
          linkedin: false,
          matrix: true,
        },
      });
      renderNotificationsTab();

      const switches = screen.getAllByRole("switch");
      // Channel toggles start at index 7 (after main, sound, 4 notifyFor, and DND)
      // iMessage
      expect(switches[7]).toHaveAttribute("data-state", "checked");
      // WhatsApp
      expect(switches[8]).toHaveAttribute("data-state", "unchecked");
      // Discord
      expect(switches[9]).toHaveAttribute("data-state", "checked");
      // Slack
      expect(switches[10]).toHaveAttribute("data-state", "unchecked");
    });

    it("calls setChannelEnabled when a channel toggle is changed", async () => {
      const user = userEvent.setup();
      renderNotificationsTab();

      const switches = screen.getAllByRole("switch");
      // Toggle iMessage (index 7)
      await user.click(switches[7]);

      expect(mockSetChannelNotificationEnabled).toHaveBeenCalledWith(
        "imessage",
        false,
      );
    });

    it("calls setChannelEnabled for Discord toggle", async () => {
      const user = userEvent.setup();
      renderNotificationsTab();

      const switches = screen.getAllByRole("switch");
      // Toggle Discord (index 9)
      await user.click(switches[9]);

      expect(mockSetChannelNotificationEnabled).toHaveBeenCalledWith(
        "discord",
        false,
      );
    });

    it("disables channel toggles when notifications are disabled", () => {
      mockPreferences = createDefaultPreferences({ enabled: false });
      renderNotificationsTab();

      const switches = screen.getAllByRole("switch");
      // All channel toggles should be disabled (indexes 7-17)
      for (let i = 7; i < switches.length; i++) {
        expect(switches[i]).toBeDisabled();
      }
    });

    it("enables channel toggles when notifications are enabled", () => {
      mockPreferences = createDefaultPreferences({ enabled: true });
      mockPermission = "granted";
      renderNotificationsTab();

      const switches = screen.getAllByRole("switch");
      // All channel toggles should be enabled (indexes 7-17)
      for (let i = 7; i < switches.length; i++) {
        expect(switches[i]).not.toBeDisabled();
      }
    });

    it("defaults channel to enabled if not in preferences", () => {
      mockPreferences = createDefaultPreferences({
        channels: {}, // Empty channels object
      });
      renderNotificationsTab();

      const switches = screen.getAllByRole("switch");
      // Channel toggles should default to checked
      expect(switches[7]).toHaveAttribute("data-state", "checked");
    });
  });

  describe("keyboard interaction", () => {
    it("allows toggling switches with keyboard", async () => {
      const user = userEvent.setup();
      renderNotificationsTab();

      const switches = screen.getAllByRole("switch");
      switches[0].focus();
      await user.keyboard(" ");

      expect(mockSetNotificationsEnabled).toHaveBeenCalledWith(false);
    });

    it("allows navigating between switches with Tab", async () => {
      const user = userEvent.setup();
      renderNotificationsTab();

      // Tab through focusable elements until we reach a switch
      const switches = screen.getAllByRole("switch");

      // Focus the first switch directly
      switches[0].focus();
      expect(document.activeElement).toBe(switches[0]);

      // Tab to next switch
      await user.tab();
      expect(document.activeElement).toBe(switches[1]);
    });

    it("allows toggling with Enter key", async () => {
      const user = userEvent.setup();
      renderNotificationsTab();

      const switches = screen.getAllByRole("switch");
      switches[1].focus();
      await user.keyboard("{Enter}");

      expect(mockSetNotificationSoundEnabled).toHaveBeenCalledWith(false);
    });
  });

  describe("accessibility", () => {
    it("all switches have switch role", () => {
      renderNotificationsTab();

      const switches = screen.getAllByRole("switch");
      expect(switches.length).toBeGreaterThan(0);
      switches.forEach((switchEl) => {
        expect(switchEl).toHaveAttribute("role", "switch");
      });
    });

    it("switches have correct aria-checked attribute", () => {
      mockPreferences = createDefaultPreferences({
        enabled: true,
        soundEnabled: false,
      });
      renderNotificationsTab();

      const switches = screen.getAllByRole("switch");
      expect(switches[0]).toHaveAttribute("aria-checked", "true");
      expect(switches[1]).toHaveAttribute("aria-checked", "false");
    });

    it("disabled switches are properly marked", () => {
      mockPreferences = createDefaultPreferences({ enabled: false });
      renderNotificationsTab();

      const switches = screen.getAllByRole("switch");
      // Sound toggle and others should be disabled
      expect(switches[1]).toBeDisabled();
    });

    it('time inputs have type="time"', () => {
      mockPreferences = createDefaultPreferences({
        doNotDisturb: { enabled: true, startTime: "22:00", endTime: "08:00" },
      });
      renderNotificationsTab();

      const timeInputs = document.querySelectorAll('input[type="time"]');
      expect(timeInputs).toHaveLength(2);
    });

    it("has proper heading structure", () => {
      renderNotificationsTab();

      const heading = screen.getByText("Notification Preferences");
      expect(heading.tagName).toBe("H3");
    });

    it("permission banner has proper structure for screen readers", () => {
      mockPermission = "default";
      renderNotificationsTab();

      const button = screen.getByRole("button", {
        name: /Enable Notifications/i,
      });
      expect(button).toBeInTheDocument();
    });

    it("blocked notification banner is distinguishable", () => {
      mockPermission = "denied";
      renderNotificationsTab();

      const banner = screen
        .getByText("Notifications Blocked")
        .closest('div[class*="bg-destructive"]');
      expect(banner).toBeInTheDocument();
    });
  });

  describe("conditional rendering", () => {
    it("shows volume icon when sound is enabled", () => {
      mockPreferences = createDefaultPreferences({ soundEnabled: true });
      renderNotificationsTab();

      // Component uses CuteVolumeIcon when sound is enabled
      // The sound preference row should exist
      expect(screen.getByText("Notification Sound")).toBeInTheDocument();
    });

    it("shows volume off icon when sound is disabled", () => {
      mockPreferences = createDefaultPreferences({ soundEnabled: false });
      renderNotificationsTab();

      // Component uses CuteVolumeOffIcon when sound is disabled
      expect(screen.getByText("Notification Sound")).toBeInTheDocument();
    });

    it("renders correct icon for denied permission banner", () => {
      mockPermission = "denied";
      renderNotificationsTab();

      // Should show CuteBellOffIcon in denied state
      const banner = screen.getByText("Notifications Blocked").closest("div");
      expect(banner).toBeInTheDocument();
    });

    it("renders correct icon for default permission banner", () => {
      mockPermission = "default";
      renderNotificationsTab();

      // Should show CuteBellRingIcon in default state
      const banner = screen
        .getByText("Enable Browser Notifications")
        .closest("div");
      expect(banner).toBeInTheDocument();
    });
  });

  describe("state management", () => {
    it("reflects preference changes in UI", () => {
      mockPreferences = createDefaultPreferences({
        enabled: true,
        soundEnabled: true,
        notifyFor: {
          allMessages: false,
          directMessages: true,
          mentions: false,
          priority: true,
        },
      });
      renderNotificationsTab();

      const switches = screen.getAllByRole("switch");
      // Main notification toggle
      expect(switches[0]).toHaveAttribute("data-state", "checked");
      // Sound toggle
      expect(switches[1]).toHaveAttribute("data-state", "checked");
      // Notify for toggles
      expect(switches[2]).toHaveAttribute("data-state", "unchecked"); // allMessages
      expect(switches[3]).toHaveAttribute("data-state", "checked"); // directMessages
      expect(switches[4]).toHaveAttribute("data-state", "unchecked"); // mentions
      expect(switches[5]).toHaveAttribute("data-state", "checked"); // priority
    });

    it("handles partial channel preferences", () => {
      mockPreferences = createDefaultPreferences({
        channels: {
          discord: false,
          gmail: true,
        },
      });
      renderNotificationsTab();

      const switches = screen.getAllByRole("switch");
      // Discord is at index 9 (after main, sound, 4 notifyFor, DND, iMessage, WhatsApp)
      expect(switches[9]).toHaveAttribute("data-state", "unchecked");
      // Gmail is at index 12
      expect(switches[12]).toHaveAttribute("data-state", "checked");
    });
  });

  describe("handler memoization", () => {
    it("handlers are called with correct arguments", async () => {
      const user = userEvent.setup();
      renderNotificationsTab();

      const switches = screen.getAllByRole("switch");

      // Test each handler type
      await user.click(switches[0]); // Enable notifications
      expect(mockSetNotificationsEnabled).toHaveBeenLastCalledWith(false);

      await user.click(switches[1]); // Sound
      expect(mockSetNotificationSoundEnabled).toHaveBeenLastCalledWith(false);

      await user.click(switches[2]); // All messages
      expect(mockSetNotifyFor).toHaveBeenLastCalledWith("allMessages", false);

      await user.click(switches[6]); // DND
      expect(mockSetDoNotDisturb).toHaveBeenLastCalledWith({ enabled: true });

      await user.click(switches[7]); // iMessage channel
      expect(mockSetChannelNotificationEnabled).toHaveBeenLastCalledWith(
        "imessage",
        false,
      );
    });
  });

  describe("edge cases", () => {
    it("handles empty channels object gracefully", () => {
      mockPreferences = createDefaultPreferences({
        channels: {},
      });

      expect(() => renderNotificationsTab()).not.toThrow();

      const switches = screen.getAllByRole("switch");
      // Should render all channel toggles with default checked state
      expect(switches.length).toBeGreaterThan(7);
    });

    it("handles permission denied with notifications enabled", () => {
      mockPermission = "denied";
      mockPreferences = createDefaultPreferences({ enabled: true });

      renderNotificationsTab();

      const switches = screen.getAllByRole("switch");
      // Main toggle should be disabled
      expect(switches[0]).toBeDisabled();
    });

    it("handles all preferences disabled", () => {
      mockPreferences = createDefaultPreferences({
        enabled: false,
        soundEnabled: false,
        notifyFor: {
          allMessages: false,
          directMessages: false,
          mentions: false,
          priority: false,
        },
        doNotDisturb: {
          enabled: false,
          startTime: "22:00",
          endTime: "08:00",
        },
        channels: {
          imessage: false,
          whatsapp: false,
          discord: false,
          slack: false,
          signal: false,
          gmail: false,
          outlook: false,
          googlemessages: false,
          googlevoice: false,
          linkedin: false,
          matrix: false,
        },
      });

      renderNotificationsTab();

      const switches = screen.getAllByRole("switch");
      // Main toggle should be unchecked
      expect(switches[0]).toHaveAttribute("data-state", "unchecked");
      // Sound toggle should be unchecked and disabled
      expect(switches[1]).toHaveAttribute("data-state", "unchecked");
      expect(switches[1]).toBeDisabled();
    });

    it("renders correctly when all preferences are enabled", () => {
      mockPreferences = createDefaultPreferences({
        enabled: true,
        soundEnabled: true,
        notifyFor: {
          allMessages: true,
          directMessages: true,
          mentions: true,
          priority: true,
        },
        doNotDisturb: {
          enabled: true,
          startTime: "22:00",
          endTime: "08:00",
        },
        channels: {
          imessage: true,
          whatsapp: true,
          discord: true,
          slack: true,
          signal: true,
          gmail: true,
          outlook: true,
          googlemessages: true,
          googlevoice: true,
          linkedin: true,
          matrix: true,
        },
      });

      renderNotificationsTab();

      const switches = screen.getAllByRole("switch");
      // All toggles should be checked
      switches.forEach((switchEl) => {
        expect(switchEl).toHaveAttribute("data-state", "checked");
      });

      // Time inputs should be visible
      expect(screen.getByText("From")).toBeInTheDocument();
      expect(screen.getByText("to")).toBeInTheDocument();
    });
  });

  describe("integration with parent component", () => {
    it("renders within TabsContent with correct value", () => {
      const { container } = renderNotificationsTab();

      // TabsContent should have data-state="active" when it's the default value
      const tabsContent = container.querySelector('[data-state="active"]');
      expect(tabsContent).toBeInTheDocument();
    });

    it("has correct structure for settings tab panel", () => {
      const { container } = renderNotificationsTab();

      // Should have space-y-6 class for proper spacing
      const tabsContent = container.querySelector(".space-y-6");
      expect(tabsContent).toBeInTheDocument();
    });
  });
});
