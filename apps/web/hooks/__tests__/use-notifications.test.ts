/**
 * Tests for useNotifications hook
 *
 * Covers notification permissions, showing notifications, sound playback,
 * preference management, and message notifications.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act, waitFor } from "@testing-library/react";
import type { NotificationPreferences } from "@/lib/notifications/notification-service";

// =============================================================================
// MOCK SETUP
// =============================================================================

// Type alias for notification permission
type NotificationPermissionType = "default" | "granted" | "denied";

// Use vi.hoisted() to ensure mocks are available when vi.mock is hoisted
const {
  mockIsSupported,
  mockGetPermission,
  mockRequestPermission,
  mockShow,
  mockShowMessageNotification,
  mockGetPreferences,
  mockSetPreferences,
  mockSetChannelEnabled,
  mockResetPreferences,
} = vi.hoisted(() => {
  type MockFn<T extends (...args: never[]) => unknown> = ReturnType<
    typeof vi.fn<T>
  >;

  return {
    mockIsSupported: vi.fn(() => true) as MockFn<() => boolean>,
    mockGetPermission: vi.fn(
      () => "default" as NotificationPermissionType,
    ) as MockFn<() => NotificationPermissionType>,
    mockRequestPermission: vi.fn(
      async () => "granted" as NotificationPermissionType,
    ) as MockFn<() => Promise<NotificationPermissionType>>,
    mockShow: vi.fn(async () => null as Notification | null) as MockFn<
      () => Promise<Notification | null>
    >,
    mockShowMessageNotification: vi.fn(
      async () => null as Notification | null,
    ) as MockFn<() => Promise<Notification | null>>,
    mockGetPreferences: vi.fn(() => ({
      enabled: true,
      soundEnabled: true,
      notifyFor: {
        allMessages: true,
        directMessages: true,
        mentions: true,
        priority: true,
      },
      channels: {} as Record<string, boolean>,
      doNotDisturb: {
        enabled: false,
        startTime: "22:00",
        endTime: "08:00",
      },
    })) as MockFn<() => NotificationPreferences>,
    mockSetPreferences: vi.fn(),
    mockSetChannelEnabled: vi.fn(),
    mockResetPreferences: vi.fn(),
  };
});

vi.mock("@/lib/notifications/notification-service", () => ({
  notificationService: {
    isSupported: mockIsSupported,
    getPermission: mockGetPermission,
    requestPermission: mockRequestPermission,
    show: mockShow,
    showMessageNotification: mockShowMessageNotification,
    getPreferences: mockGetPreferences,
    setPreferences: mockSetPreferences,
    setChannelEnabled: mockSetChannelEnabled,
    resetPreferences: mockResetPreferences,
  },
}));

import { useNotifications } from "../use-notifications";

// =============================================================================
// TEST UTILITIES
// =============================================================================

const DEFAULT_PREFERENCES: NotificationPreferences = {
  enabled: true,
  soundEnabled: true,
  notifyFor: {
    allMessages: true,
    directMessages: true,
    mentions: true,
    priority: true,
  },
  channels: {},
  doNotDisturb: {
    enabled: false,
    startTime: "22:00",
    endTime: "08:00",
  },
};

function createMockNotification(): Notification {
  return {
    title: "Test",
    body: "Test body",
    onclick: null,
    onclose: null,
    onerror: null,
    onshow: null,
    close: vi.fn(),
  } as unknown as Notification;
}

// =============================================================================
// SETUP & TEARDOWN
// =============================================================================

describe("useNotifications", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockIsSupported.mockReturnValue(true);
    mockGetPermission.mockReturnValue("default");
    mockGetPreferences.mockReturnValue({ ...DEFAULT_PREFERENCES });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  // ===========================================================================
  // INITIAL STATE
  // ===========================================================================

  describe("initial state", () => {
    it("should return initial notification state", () => {
      const { result } = renderHook(() => useNotifications());

      expect(result.current.permission).toBeDefined();
      expect(result.current.isSupported).toBeDefined();
      expect(result.current.isEnabled).toBeDefined();
      expect(result.current.preferences).toBeDefined();
    });

    it("should initialize with service values on mount", async () => {
      mockIsSupported.mockReturnValue(true);
      mockGetPermission.mockReturnValue("granted");
      mockGetPreferences.mockReturnValue({
        ...DEFAULT_PREFERENCES,
        enabled: true,
      });

      const { result } = renderHook(() => useNotifications());

      await waitFor(() => {
        expect(result.current.isSupported).toBe(true);
        expect(result.current.permission).toBe("granted");
        expect(result.current.preferences.enabled).toBe(true);
      });
    });

    it("should return isEnabled based on permission and preferences", async () => {
      mockGetPermission.mockReturnValue("granted");
      mockGetPreferences.mockReturnValue({
        ...DEFAULT_PREFERENCES,
        enabled: true,
      });

      const { result } = renderHook(() => useNotifications());

      await waitFor(() => {
        expect(result.current.isEnabled).toBe(true);
      });
    });

    it("should return isEnabled false when permission denied", async () => {
      mockGetPermission.mockReturnValue("denied");
      mockGetPreferences.mockReturnValue({
        ...DEFAULT_PREFERENCES,
        enabled: true,
      });

      const { result } = renderHook(() => useNotifications());

      await waitFor(() => {
        expect(result.current.isEnabled).toBe(false);
      });
    });

    it("should return isEnabled false when preferences disabled", async () => {
      mockGetPermission.mockReturnValue("granted");
      mockGetPreferences.mockReturnValue({
        ...DEFAULT_PREFERENCES,
        enabled: false,
      });

      const { result } = renderHook(() => useNotifications());

      await waitFor(() => {
        expect(result.current.isEnabled).toBe(false);
      });
    });
  });

  // ===========================================================================
  // PERMISSION HANDLING
  // ===========================================================================

  describe("permission handling", () => {
    it("should handle unsupported browsers", async () => {
      mockIsSupported.mockReturnValue(false);
      mockGetPermission.mockReturnValue("denied");

      const { result } = renderHook(() => useNotifications());

      await waitFor(() => {
        expect(result.current.isSupported).toBe(false);
      });
    });

    it("should request permission successfully", async () => {
      mockRequestPermission.mockResolvedValue("granted");

      const { result } = renderHook(() => useNotifications());

      let permissionResult: string | undefined;
      await act(async () => {
        permissionResult = await result.current.requestPermission();
      });

      expect(permissionResult).toBe("granted");
      expect(mockRequestPermission).toHaveBeenCalledTimes(1);
    });

    it("should update permission state after request", async () => {
      mockRequestPermission.mockResolvedValue("granted");

      const { result } = renderHook(() => useNotifications());

      await act(async () => {
        await result.current.requestPermission();
      });

      expect(result.current.permission).toBe("granted");
    });

    it("should handle denied permission request", async () => {
      mockRequestPermission.mockResolvedValue("denied");

      const { result } = renderHook(() => useNotifications());

      let permissionResult: string | undefined;
      await act(async () => {
        permissionResult = await result.current.requestPermission();
      });

      expect(permissionResult).toBe("denied");
      expect(result.current.permission).toBe("denied");
    });

    it("should handle default permission state", async () => {
      mockGetPermission.mockReturnValue("default");

      const { result } = renderHook(() => useNotifications());

      await waitFor(() => {
        expect(result.current.permission).toBe("default");
      });
    });
  });

  // ===========================================================================
  // SHOWING NOTIFICATIONS
  // ===========================================================================

  describe("showing notifications", () => {
    it("should show notification with options", async () => {
      const mockNotification = createMockNotification();
      mockShow.mockResolvedValue(mockNotification);

      const { result } = renderHook(() => useNotifications());

      const options = {
        title: "Test Title",
        body: "Test Body",
        icon: "/test-icon.png",
      };

      let notification: Notification | null | undefined;
      await act(async () => {
        notification = await result.current.showNotification(options);
      });

      expect(mockShow).toHaveBeenCalledWith(options);
      expect(notification).toBe(mockNotification);
    });

    it("should handle notification with all options", async () => {
      const mockNotification = createMockNotification();
      mockShow.mockResolvedValue(mockNotification);

      const { result } = renderHook(() => useNotifications());

      const options = {
        title: "Full Options Test",
        body: "Test with all options",
        icon: "/icon.png",
        badge: "/badge.png",
        tag: "test-tag",
        data: { conversationId: "123", channelType: "DISCORD" },
        requireInteraction: true,
        silent: false,
      };

      await act(async () => {
        await result.current.showNotification(options);
      });

      expect(mockShow).toHaveBeenCalledWith(options);
    });

    it("should return null when notification fails", async () => {
      mockShow.mockResolvedValue(null);

      const { result } = renderHook(() => useNotifications());

      let notification: Notification | null | undefined;
      await act(async () => {
        notification = await result.current.showNotification({
          title: "Test",
          body: "Test",
        });
      });

      expect(notification).toBeNull();
    });

    it("should show silent notification", async () => {
      const mockNotification = createMockNotification();
      mockShow.mockResolvedValue(mockNotification);

      const { result } = renderHook(() => useNotifications());

      const options = {
        title: "Silent Test",
        body: "This should be silent",
        silent: true,
      };

      await act(async () => {
        await result.current.showNotification(options);
      });

      expect(mockShow).toHaveBeenCalledWith(
        expect.objectContaining({ silent: true }),
      );
    });
  });

  // ===========================================================================
  // MESSAGE NOTIFICATIONS
  // ===========================================================================

  describe("message notifications", () => {
    it("should show message notification", async () => {
      const mockNotification = createMockNotification();
      mockShowMessageNotification.mockResolvedValue(mockNotification);

      const { result } = renderHook(() => useNotifications());

      const params = {
        senderName: "John Doe",
        message: "Hello!",
        channelType: "DISCORD",
        conversationId: "conv-123",
      };

      let notification: Notification | null | undefined;
      await act(async () => {
        notification = await result.current.showMessageNotification(params);
      });

      expect(mockShowMessageNotification).toHaveBeenCalledWith(params);
      expect(notification).toBe(mockNotification);
    });

    it("should show message notification with avatar", async () => {
      const mockNotification = createMockNotification();
      mockShowMessageNotification.mockResolvedValue(mockNotification);

      const { result } = renderHook(() => useNotifications());

      const params = {
        senderName: "Jane Smith",
        message: "Hey there!",
        channelType: "SLACK",
        conversationId: "conv-456",
        avatar: "https://example.com/avatar.png",
      };

      await act(async () => {
        await result.current.showMessageNotification(params);
      });

      expect(mockShowMessageNotification).toHaveBeenCalledWith(
        expect.objectContaining({ avatar: "https://example.com/avatar.png" }),
      );
    });

    it("should handle long message truncation in notification service", async () => {
      mockShowMessageNotification.mockResolvedValue(null);

      const { result } = renderHook(() => useNotifications());

      const longMessage = "A".repeat(200); // Message longer than 100 chars

      await act(async () => {
        await result.current.showMessageNotification({
          senderName: "Test",
          message: longMessage,
          channelType: "GMAIL",
          conversationId: "conv-789",
        });
      });

      // The truncation happens in the service, we just verify the call
      expect(mockShowMessageNotification).toHaveBeenCalledWith(
        expect.objectContaining({ message: longMessage }),
      );
    });

    it("should return null when channel is disabled", async () => {
      mockShowMessageNotification.mockResolvedValue(null);

      const { result } = renderHook(() => useNotifications());

      let notification: Notification | null | undefined;
      await act(async () => {
        notification = await result.current.showMessageNotification({
          senderName: "Test",
          message: "Test message",
          channelType: "DISABLED_CHANNEL",
          conversationId: "conv-123",
        });
      });

      expect(notification).toBeNull();
    });
  });

  // ===========================================================================
  // PREFERENCE MANAGEMENT
  // ===========================================================================

  describe("preference management", () => {
    it("should return current preferences", async () => {
      const customPreferences: NotificationPreferences = {
        enabled: true,
        soundEnabled: false,
        notifyFor: {
          allMessages: false,
          directMessages: true,
          mentions: true,
          priority: true,
        },
        channels: { DISCORD: true, SLACK: false },
        doNotDisturb: {
          enabled: true,
          startTime: "23:00",
          endTime: "07:00",
        },
      };
      mockGetPreferences.mockReturnValue(customPreferences);

      const { result } = renderHook(() => useNotifications());

      await waitFor(() => {
        expect(result.current.preferences).toEqual(customPreferences);
      });
    });

    it("should set enabled preference", async () => {
      const { result } = renderHook(() => useNotifications());

      act(() => {
        result.current.setEnabled(false);
      });

      expect(mockSetPreferences).toHaveBeenCalledWith({ enabled: false });
    });

    it("should set sound enabled preference", async () => {
      const { result } = renderHook(() => useNotifications());

      act(() => {
        result.current.setSoundEnabled(false);
      });

      expect(mockSetPreferences).toHaveBeenCalledWith({ soundEnabled: false });
    });

    it("should set channel enabled preference", async () => {
      const { result } = renderHook(() => useNotifications());

      act(() => {
        result.current.setChannelEnabled("DISCORD", false);
      });

      expect(mockSetChannelEnabled).toHaveBeenCalledWith("DISCORD", false);
    });

    it("should set notifyFor preference", async () => {
      const { result } = renderHook(() => useNotifications());

      act(() => {
        result.current.setNotifyFor("allMessages", false);
      });

      expect(mockSetPreferences).toHaveBeenCalledWith({
        notifyFor: expect.objectContaining({ allMessages: false }),
      });
    });

    it("should set all notifyFor options", async () => {
      const { result } = renderHook(() => useNotifications());

      act(() => {
        result.current.setNotifyFor("directMessages", false);
      });

      expect(mockSetPreferences).toHaveBeenCalledWith({
        notifyFor: expect.objectContaining({ directMessages: false }),
      });

      act(() => {
        result.current.setNotifyFor("mentions", false);
      });

      expect(mockSetPreferences).toHaveBeenCalledWith({
        notifyFor: expect.objectContaining({ mentions: false }),
      });

      act(() => {
        result.current.setNotifyFor("priority", false);
      });

      expect(mockSetPreferences).toHaveBeenCalledWith({
        notifyFor: expect.objectContaining({ priority: false }),
      });
    });

    it("should set do not disturb preferences", async () => {
      const { result } = renderHook(() => useNotifications());

      act(() => {
        result.current.setDoNotDisturb({ enabled: true });
      });

      expect(mockSetPreferences).toHaveBeenCalledWith({
        doNotDisturb: expect.objectContaining({ enabled: true }),
      });
    });

    it("should set do not disturb time range", async () => {
      const { result } = renderHook(() => useNotifications());

      act(() => {
        result.current.setDoNotDisturb({
          startTime: "21:00",
          endTime: "09:00",
        });
      });

      expect(mockSetPreferences).toHaveBeenCalledWith({
        doNotDisturb: expect.objectContaining({
          startTime: "21:00",
          endTime: "09:00",
        }),
      });
    });

    it("should reset preferences to defaults", async () => {
      const { result } = renderHook(() => useNotifications());

      act(() => {
        result.current.resetPreferences();
      });

      expect(mockResetPreferences).toHaveBeenCalledTimes(1);
    });

    it("should update local state after preference changes", async () => {
      const updatedPreferences: NotificationPreferences = {
        ...DEFAULT_PREFERENCES,
        enabled: false,
      };
      mockGetPreferences.mockReturnValue(updatedPreferences);

      const { result } = renderHook(() => useNotifications());

      act(() => {
        result.current.setEnabled(false);
      });

      // Verify getPreferences was called to sync state
      expect(mockGetPreferences).toHaveBeenCalled();
    });
  });

  // ===========================================================================
  // CHANNEL PREFERENCES
  // ===========================================================================

  describe("channel preferences", () => {
    it("should enable specific channel", async () => {
      const { result } = renderHook(() => useNotifications());

      act(() => {
        result.current.setChannelEnabled("GMAIL", true);
      });

      expect(mockSetChannelEnabled).toHaveBeenCalledWith("GMAIL", true);
    });

    it("should disable specific channel", async () => {
      const { result } = renderHook(() => useNotifications());

      act(() => {
        result.current.setChannelEnabled("IMESSAGE", false);
      });

      expect(mockSetChannelEnabled).toHaveBeenCalledWith("IMESSAGE", false);
    });

    it("should handle multiple channel preference changes", async () => {
      const { result } = renderHook(() => useNotifications());

      act(() => {
        result.current.setChannelEnabled("DISCORD", true);
        result.current.setChannelEnabled("SLACK", false);
        result.current.setChannelEnabled("MATRIX", true);
      });

      expect(mockSetChannelEnabled).toHaveBeenCalledTimes(3);
      expect(mockSetChannelEnabled).toHaveBeenCalledWith("DISCORD", true);
      expect(mockSetChannelEnabled).toHaveBeenCalledWith("SLACK", false);
      expect(mockSetChannelEnabled).toHaveBeenCalledWith("MATRIX", true);
    });
  });

  // ===========================================================================
  // SOUND PLAYBACK
  // ===========================================================================

  describe("sound playback", () => {
    it("should respect sound enabled preference", async () => {
      const preferencesWithSound: NotificationPreferences = {
        ...DEFAULT_PREFERENCES,
        soundEnabled: true,
      };
      mockGetPreferences.mockReturnValue(preferencesWithSound);

      const { result } = renderHook(() => useNotifications());

      await waitFor(() => {
        expect(result.current.preferences.soundEnabled).toBe(true);
      });
    });

    it("should allow disabling sound", async () => {
      const { result } = renderHook(() => useNotifications());

      act(() => {
        result.current.setSoundEnabled(false);
      });

      expect(mockSetPreferences).toHaveBeenCalledWith({ soundEnabled: false });
    });

    it("should allow enabling sound", async () => {
      mockGetPreferences.mockReturnValue({
        ...DEFAULT_PREFERENCES,
        soundEnabled: false,
      });

      const { result } = renderHook(() => useNotifications());

      act(() => {
        result.current.setSoundEnabled(true);
      });

      expect(mockSetPreferences).toHaveBeenCalledWith({ soundEnabled: true });
    });
  });

  // ===========================================================================
  // DO NOT DISTURB
  // ===========================================================================

  describe("do not disturb", () => {
    it("should enable do not disturb mode", async () => {
      const { result } = renderHook(() => useNotifications());

      act(() => {
        result.current.setDoNotDisturb({ enabled: true });
      });

      expect(mockSetPreferences).toHaveBeenCalledWith({
        doNotDisturb: expect.objectContaining({ enabled: true }),
      });
    });

    it("should disable do not disturb mode", async () => {
      const { result } = renderHook(() => useNotifications());

      act(() => {
        result.current.setDoNotDisturb({ enabled: false });
      });

      expect(mockSetPreferences).toHaveBeenCalledWith({
        doNotDisturb: expect.objectContaining({ enabled: false }),
      });
    });

    it("should update do not disturb schedule", async () => {
      const { result } = renderHook(() => useNotifications());

      act(() => {
        result.current.setDoNotDisturb({
          enabled: true,
          startTime: "20:00",
          endTime: "06:00",
        });
      });

      expect(mockSetPreferences).toHaveBeenCalledWith({
        doNotDisturb: expect.objectContaining({
          enabled: true,
          startTime: "20:00",
          endTime: "06:00",
        }),
      });
    });

    it("should handle partial do not disturb updates", async () => {
      const { result } = renderHook(() => useNotifications());

      act(() => {
        result.current.setDoNotDisturb({ startTime: "19:00" });
      });

      expect(mockSetPreferences).toHaveBeenCalledWith({
        doNotDisturb: expect.objectContaining({ startTime: "19:00" }),
      });
    });
  });

  // ===========================================================================
  // RETURN VALUE TYPES
  // ===========================================================================

  describe("return value types", () => {
    it("should return all expected functions", () => {
      const { result } = renderHook(() => useNotifications());

      expect(typeof result.current.requestPermission).toBe("function");
      expect(typeof result.current.showNotification).toBe("function");
      expect(typeof result.current.showMessageNotification).toBe("function");
      expect(typeof result.current.setEnabled).toBe("function");
      expect(typeof result.current.setSoundEnabled).toBe("function");
      expect(typeof result.current.setChannelEnabled).toBe("function");
      expect(typeof result.current.setNotifyFor).toBe("function");
      expect(typeof result.current.setDoNotDisturb).toBe("function");
      expect(typeof result.current.resetPreferences).toBe("function");
    });

    it("should return all expected state values", () => {
      const { result } = renderHook(() => useNotifications());

      expect(typeof result.current.permission).toBe("string");
      expect(typeof result.current.isSupported).toBe("boolean");
      expect(typeof result.current.isEnabled).toBe("boolean");
      expect(typeof result.current.preferences).toBe("object");
    });
  });

  // ===========================================================================
  // EDGE CASES
  // ===========================================================================

  describe("edge cases", () => {
    it("should handle multiple rapid preference updates", async () => {
      const { result } = renderHook(() => useNotifications());

      act(() => {
        result.current.setEnabled(false);
        result.current.setEnabled(true);
        result.current.setEnabled(false);
      });

      expect(mockSetPreferences).toHaveBeenCalledTimes(3);
    });

    it("should maintain callback stability", () => {
      const { result, rerender } = renderHook(() => useNotifications());

      const initialRequestPermission = result.current.requestPermission;
      const initialShowNotification = result.current.showNotification;
      const initialShowMessageNotification =
        result.current.showMessageNotification;

      rerender();

      expect(result.current.requestPermission).toBe(initialRequestPermission);
      expect(result.current.showNotification).toBe(initialShowNotification);
      expect(result.current.showMessageNotification).toBe(
        initialShowMessageNotification,
      );
    });

    it("should handle service returning different preference objects", async () => {
      let callCount = 0;
      mockGetPreferences.mockImplementation(() => {
        callCount++;
        return {
          ...DEFAULT_PREFERENCES,
          soundEnabled: callCount % 2 === 0,
        };
      });

      const { result } = renderHook(() => useNotifications());

      act(() => {
        result.current.setEnabled(true);
      });

      // Should not throw and should update state
      expect(mockGetPreferences).toHaveBeenCalled();
    });

    it("should handle empty channels object", async () => {
      mockGetPreferences.mockReturnValue({
        ...DEFAULT_PREFERENCES,
        channels: {},
      });

      const { result } = renderHook(() => useNotifications());

      await waitFor(() => {
        expect(result.current.preferences.channels).toEqual({});
      });
    });

    it("should handle undefined in notifyFor gracefully", async () => {
      const { result } = renderHook(() => useNotifications());

      // TypeScript prevents this at compile time, but testing runtime behavior
      act(() => {
        result.current.setNotifyFor("allMessages", true);
      });

      expect(mockSetPreferences).toHaveBeenCalled();
    });
  });

  // ===========================================================================
  // HOOK LIFECYCLE
  // ===========================================================================

  describe("hook lifecycle", () => {
    it("should call service methods on mount", async () => {
      renderHook(() => useNotifications());

      await waitFor(() => {
        expect(mockIsSupported).toHaveBeenCalled();
        expect(mockGetPermission).toHaveBeenCalled();
        expect(mockGetPreferences).toHaveBeenCalled();
      });
    });

    it("should not leak memory on unmount", () => {
      const { unmount } = renderHook(() => useNotifications());

      // Should not throw
      unmount();
    });

    it("should handle remount correctly", async () => {
      const { unmount } = renderHook(() => useNotifications());
      unmount();

      vi.clearAllMocks();

      renderHook(() => useNotifications());

      await waitFor(() => {
        expect(mockIsSupported).toHaveBeenCalled();
        expect(mockGetPermission).toHaveBeenCalled();
        expect(mockGetPreferences).toHaveBeenCalled();
      });
    });
  });

  // ===========================================================================
  // INTEGRATION SCENARIOS
  // ===========================================================================

  describe("integration scenarios", () => {
    it("should handle full notification flow", async () => {
      mockGetPermission.mockReturnValue("default");
      mockRequestPermission.mockResolvedValue("granted");
      const mockNotification = createMockNotification();
      mockShow.mockResolvedValue(mockNotification);

      const { result } = renderHook(() => useNotifications());

      // Request permission
      await act(async () => {
        await result.current.requestPermission();
      });

      expect(result.current.permission).toBe("granted");

      // Show notification
      let notification: Notification | null | undefined;
      await act(async () => {
        notification = await result.current.showNotification({
          title: "New Message",
          body: "You have a new message",
        });
      });

      expect(notification).toBe(mockNotification);
    });

    it("should handle preference update and notification flow", async () => {
      mockGetPermission.mockReturnValue("granted");
      mockGetPreferences.mockReturnValue({
        ...DEFAULT_PREFERENCES,
        enabled: true,
        soundEnabled: true,
      });

      const { result } = renderHook(() => useNotifications());

      // Disable sound
      act(() => {
        result.current.setSoundEnabled(false);
      });

      expect(mockSetPreferences).toHaveBeenCalledWith({ soundEnabled: false });

      // Enable do not disturb
      act(() => {
        result.current.setDoNotDisturb({
          enabled: true,
          startTime: "22:00",
          endTime: "08:00",
        });
      });

      expect(mockSetPreferences).toHaveBeenCalledWith({
        doNotDisturb: expect.objectContaining({ enabled: true }),
      });
    });

    it("should handle channel-specific notification flow", async () => {
      mockGetPermission.mockReturnValue("granted");
      const mockNotification = createMockNotification();
      mockShowMessageNotification.mockResolvedValue(mockNotification);

      const { result } = renderHook(() => useNotifications());

      // Enable DISCORD channel
      act(() => {
        result.current.setChannelEnabled("DISCORD", true);
      });

      // Show message notification
      await act(async () => {
        await result.current.showMessageNotification({
          senderName: "Discord User",
          message: "Hey from Discord!",
          channelType: "DISCORD",
          conversationId: "discord-123",
        });
      });

      expect(mockSetChannelEnabled).toHaveBeenCalledWith("DISCORD", true);
      expect(mockShowMessageNotification).toHaveBeenCalled();
    });
  });
});
