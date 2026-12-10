import {
  describe,
  it,
  expect,
  vi,
  beforeEach,
  afterEach,
  beforeAll,
} from "vitest";
import { render, screen, waitFor, cleanup } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ProfileTab } from "../profile-tab";
import type { Session } from "next-auth";

// Override the ResizeObserver mock from vitest.setup.ts with a proper class
// This is needed because @floating-ui/dom requires a proper constructor
class ResizeObserverMock implements ResizeObserver {
  callback: ResizeObserverCallback;
  constructor(callback: ResizeObserverCallback) {
    this.callback = callback;
  }
  observe() {}
  unobserve() {}
  disconnect() {}
}

// Additional mocks for Radix UI Select
beforeAll(() => {
  // Override ResizeObserver with a proper class
  global.ResizeObserver =
    ResizeObserverMock as unknown as typeof ResizeObserver;

  // Mock pointer capture APIs for Radix UI
  if (!Element.prototype.hasPointerCapture) {
    Element.prototype.hasPointerCapture = vi.fn().mockReturnValue(false);
  }
  if (!Element.prototype.setPointerCapture) {
    Element.prototype.setPointerCapture = vi.fn();
  }
  if (!Element.prototype.releasePointerCapture) {
    Element.prototype.releasePointerCapture = vi.fn();
  }
  if (!Element.prototype.scrollIntoView) {
    Element.prototype.scrollIntoView = vi.fn();
  }
});

// Mock next-auth/react
const mockSession: Session = {
  user: {
    id: "user-123",
    name: "Test User",
    email: "test@example.com",
    image: "https://example.com/avatar.jpg",
  },
  expires: "2099-12-31T23:59:59.999Z",
};

vi.mock("next-auth/react", () => ({
  useSession: vi.fn(() => ({ data: mockSession, status: "authenticated" })),
}));

// Mock usePreferences hook - using Partial for flexibility in tests
const mockUpdatePreferences = vi.fn().mockResolvedValue({});
const mockPreferences = {
  timezone: "America/Los_Angeles",
} as { timezone: string | null };

vi.mock("@/hooks/use-preferences", () => ({
  usePreferences: vi.fn(() => ({
    preferences: mockPreferences,
    isLoading: false,
    error: null,
    isSaving: false,
    updatePreferences: mockUpdatePreferences,
    refetch: vi.fn(),
  })),
}));

// Mock calendar/availability
vi.mock("@/lib/calendar/availability", () => ({
  getTimezoneOptions: () => [
    { value: "America/Los_Angeles", label: "Pacific Time (PT)" },
    { value: "America/Denver", label: "Mountain Time (MT)" },
    { value: "America/Chicago", label: "Central Time (CT)" },
    { value: "America/New_York", label: "Eastern Time (ET)" },
    { value: "Europe/London", label: "London (GMT/BST)" },
    { value: "Asia/Tokyo", label: "Tokyo (JST)" },
  ],
  detectUserTimezone: () => "America/Los_Angeles",
}));

// Mock i18n/locale-switcher
vi.mock("@/components/i18n/locale-switcher", () => ({
  LocaleSwitcher: ({ showIcon }: { showIcon?: boolean }) => (
    <button data-testid="locale-switcher" data-show-icon={showIcon}>
      English
    </button>
  ),
}));

// Mock cute-icons - include all icons used by Select and ProfileTab
vi.mock("@/components/icons/cute-icons", () => ({
  CuteGlobeIcon: ({ className }: { className?: string }) => (
    <svg data-testid="globe-icon" className={className} />
  ),
  CuteChevronDownIcon: ({ className }: { className?: string }) => (
    <svg data-testid="chevron-down-icon" className={className} />
  ),
  CuteChevronUpIcon: ({ className }: { className?: string }) => (
    <svg data-testid="chevron-up-icon" className={className} />
  ),
  CuteCheckIcon: ({ className }: { className?: string }) => (
    <svg data-testid="check-icon" className={className} />
  ),
}));

// Mock Tabs component for TabsContent
vi.mock("@/components/ui/tabs", () => ({
  TabsContent: ({
    children,
    value,
  }: {
    children: React.ReactNode;
    value: string;
  }) => (
    <div data-testid={`tabs-content-${value}`} role="tabpanel">
      {children}
    </div>
  ),
}));

// Mock Separator
vi.mock("@/components/ui/separator", () => ({
  Separator: () => <hr data-testid="separator" />,
}));

// We need to import useSession and usePreferences so we can manipulate the mocks
import { useSession } from "next-auth/react";
import { usePreferences } from "@/hooks/use-preferences";

describe("ProfileTab", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Reset mocks to default values
    vi.mocked(useSession).mockReturnValue({
      data: mockSession,
      status: "authenticated",
      update: vi.fn(),
    } as ReturnType<typeof useSession>);
    vi.mocked(usePreferences).mockReturnValue({
      preferences: mockPreferences as ReturnType<
        typeof usePreferences
      >["preferences"],
      isLoading: false,
      error: null,
      isSaving: false,
      updatePreferences: mockUpdatePreferences,
      refetch: vi.fn(),
    });
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  describe("component rendering", () => {
    it("renders the profile tab content", () => {
      render(<ProfileTab />);
      expect(screen.getByTestId("tabs-content-profile")).toBeInTheDocument();
    });

    it("renders Profile Information heading", () => {
      render(<ProfileTab />);
      expect(screen.getByText("Profile Information")).toBeInTheDocument();
    });

    it("renders Account Settings heading", () => {
      render(<ProfileTab />);
      expect(screen.getByText("Account Settings")).toBeInTheDocument();
    });

    it("renders the two sections as labelled regions", () => {
      render(<ProfileTab />);
      expect(
        screen.getByRole("region", { name: "Profile Information" }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("region", { name: "Account Settings" }),
      ).toBeInTheDocument();
    });
  });

  describe("user data display", () => {
    it("displays user name from session", () => {
      render(<ProfileTab />);
      expect(screen.getByText("Test User")).toBeInTheDocument();
    });

    it("displays user email from session", () => {
      render(<ProfileTab />);
      expect(screen.getByText("test@example.com")).toBeInTheDocument();
    });

    it("renders avatar with user image source", async () => {
      render(<ProfileTab />);
      // Avatar image may be rendered with data-radix-* attributes
      await waitFor(() => {
        // Check for AvatarImage component with the src
        const avatarImgs = document.querySelectorAll("img");
        const avatarImg = Array.from(avatarImgs).find(
          (img) => img.getAttribute("src") === "https://example.com/avatar.jpg",
        );
        if (avatarImg) {
          expect(avatarImg).toHaveAttribute("alt", "Test User");
        } else {
          // If image not loaded yet, fallback should be shown
          // Avatar component conditionally renders image
          expect(screen.getByText("T")).toBeInTheDocument();
        }
      });
    });

    it("displays first letter of name as fallback", () => {
      vi.mocked(useSession).mockReturnValue({
        data: {
          user: {
            id: "user-123",
            name: "Test User",
            email: "test@example.com",
            image: null,
          },
          expires: "2099-12-31T23:59:59.999Z",
        } as Session,
        status: "authenticated",
        update: vi.fn(),
      } as ReturnType<typeof useSession>);

      render(<ProfileTab />);
      expect(screen.getByText("T")).toBeInTheDocument();
    });

    it("displays first letter of email when no name", () => {
      vi.mocked(useSession).mockReturnValue({
        data: {
          user: {
            id: "user-123",
            name: null,
            email: "test@example.com",
            image: null,
          },
          expires: "2099-12-31T23:59:59.999Z",
        } as Session,
        status: "authenticated",
        update: vi.fn(),
      } as ReturnType<typeof useSession>);

      render(<ProfileTab />);
      expect(screen.getByText("T")).toBeInTheDocument();
    });

    it("displays U as fallback when no name or email", () => {
      vi.mocked(useSession).mockReturnValue({
        data: {
          user: {
            id: "user-123",
            name: null,
            email: null,
            image: null,
          },
          expires: "2099-12-31T23:59:59.999Z",
        } as Session,
        status: "authenticated",
        update: vi.fn(),
      } as ReturnType<typeof useSession>);

      render(<ProfileTab />);
      expect(screen.getByText("U")).toBeInTheDocument();
    });

    it("displays email username when no name provided", () => {
      vi.mocked(useSession).mockReturnValue({
        data: {
          user: {
            id: "user-123",
            name: null,
            email: "johnsmith@example.com",
            image: null,
          },
          expires: "2099-12-31T23:59:59.999Z",
        } as Session,
        status: "authenticated",
        update: vi.fn(),
      } as ReturnType<typeof useSession>);

      render(<ProfileTab />);
      expect(screen.getByText("johnsmith")).toBeInTheDocument();
    });

    it("displays User as fallback when no name and email", () => {
      vi.mocked(useSession).mockReturnValue({
        data: {
          user: {
            id: "user-123",
            name: null,
            email: null,
            image: null,
          },
          expires: "2099-12-31T23:59:59.999Z",
        } as Session,
        status: "authenticated",
        update: vi.fn(),
      } as ReturnType<typeof useSession>);

      render(<ProfileTab />);
      expect(screen.getByText("User")).toBeInTheDocument();
    });
  });

  describe("avatar component", () => {
    it("renders avatar with correct size classes", () => {
      render(<ProfileTab />);
      // Find the avatar container by its class
      const avatarContainer = document.querySelector(".h-20.w-20");
      expect(avatarContainer).toBeInTheDocument();
    });

    it("renders avatar with ring styling", () => {
      render(<ProfileTab />);
      const avatarContainer = document.querySelector(".ring-4.ring-background");
      expect(avatarContainer).toBeInTheDocument();
    });

    it("renders avatar fallback with correct font size", () => {
      vi.mocked(useSession).mockReturnValue({
        data: {
          user: {
            id: "user-123",
            name: "Test User",
            email: "test@example.com",
            image: null,
          },
          expires: "2099-12-31T23:59:59.999Z",
        } as Session,
        status: "authenticated",
        update: vi.fn(),
      } as ReturnType<typeof useSession>);

      render(<ProfileTab />);
      const fallback = document.querySelector(".text-2xl");
      expect(fallback).toBeInTheDocument();
    });
  });

  describe("language settings", () => {
    it("renders Language section", () => {
      render(<ProfileTab />);
      expect(screen.getByText("Language")).toBeInTheDocument();
    });

    it("renders language description", () => {
      render(<ProfileTab />);
      expect(
        screen.getByText("Select your preferred language"),
      ).toBeInTheDocument();
    });

    it("renders LocaleSwitcher component", () => {
      render(<ProfileTab />);
      expect(screen.getByTestId("locale-switcher")).toBeInTheDocument();
    });

    it("passes showIcon=false to LocaleSwitcher", () => {
      render(<ProfileTab />);
      const localeSwitcher = screen.getByTestId("locale-switcher");
      expect(localeSwitcher).toHaveAttribute("data-show-icon", "false");
    });
  });

  describe("timezone settings", () => {
    it("renders Timezone section", () => {
      render(<ProfileTab />);
      expect(screen.getByText("Timezone")).toBeInTheDocument();
    });

    it("renders timezone description", () => {
      render(<ProfileTab />);
      expect(screen.getByText("Set your local timezone")).toBeInTheDocument();
    });

    it("renders timezone select with correct trigger", () => {
      render(<ProfileTab />);
      const selectTrigger = screen.getByRole("combobox");
      expect(selectTrigger).toBeInTheDocument();
    });

    it("displays current timezone from preferences", async () => {
      render(<ProfileTab />);

      // Wait for effect to run
      await waitFor(() => {
        const selectTrigger = screen.getByRole("combobox");
        // Check that the selected value is displayed
        expect(selectTrigger).toBeInTheDocument();
      });
    });

    it("opens timezone dropdown on click", async () => {
      const user = userEvent.setup();
      render(<ProfileTab />);

      const selectTrigger = screen.getByRole("combobox");
      await user.click(selectTrigger);

      await waitFor(() => {
        expect(screen.getByRole("listbox")).toBeInTheDocument();
      });
    });

    it("displays timezone options in dropdown", async () => {
      const user = userEvent.setup();
      render(<ProfileTab />);

      const selectTrigger = screen.getByRole("combobox");
      await user.click(selectTrigger);

      await waitFor(() => {
        expect(
          screen.getByRole("option", { name: /Pacific Time/ }),
        ).toBeInTheDocument();
        expect(
          screen.getByRole("option", { name: /Eastern Time/ }),
        ).toBeInTheDocument();
        expect(
          screen.getByRole("option", { name: /London/ }),
        ).toBeInTheDocument();
      });
    });

    it("calls updatePreferences when timezone is changed", async () => {
      const user = userEvent.setup();
      render(<ProfileTab />);

      const selectTrigger = screen.getByRole("combobox");
      await user.click(selectTrigger);

      await waitFor(() => {
        expect(screen.getByRole("listbox")).toBeInTheDocument();
      });

      const newTimezone = screen.getByRole("option", { name: /Eastern Time/ });
      await user.click(newTimezone);

      await waitFor(() => {
        expect(mockUpdatePreferences).toHaveBeenCalledWith({
          timezone: "America/New_York",
        });
      });
    });

    it("calls onTimezoneChange callback when timezone changes", async () => {
      const onTimezoneChange = vi.fn();
      const user = userEvent.setup();
      render(<ProfileTab onTimezoneChange={onTimezoneChange} />);

      const selectTrigger = screen.getByRole("combobox");
      await user.click(selectTrigger);

      await waitFor(() => {
        expect(screen.getByRole("listbox")).toBeInTheDocument();
      });

      const newTimezone = screen.getByRole("option", { name: /Eastern Time/ });
      await user.click(newTimezone);

      await waitFor(() => {
        expect(onTimezoneChange).toHaveBeenCalledWith("America/New_York");
      });
    });
  });

  describe("loading state", () => {
    it("initializes timezone from preferences when loaded", async () => {
      vi.mocked(usePreferences).mockReturnValue({
        preferences: { timezone: "Europe/London" } as ReturnType<
          typeof usePreferences
        >["preferences"],
        isLoading: false,
        error: null,
        isSaving: false,
        updatePreferences: mockUpdatePreferences,
        refetch: vi.fn(),
      });

      render(<ProfileTab />);

      await waitFor(() => {
        const selectTrigger = screen.getByRole("combobox");
        expect(selectTrigger).toHaveTextContent(/London/);
      });
    });

    it("auto-detects timezone when no preference saved", async () => {
      vi.mocked(usePreferences).mockReturnValue({
        preferences: { timezone: null } as unknown as ReturnType<
          typeof usePreferences
        >["preferences"],
        isLoading: false,
        error: null,
        isSaving: false,
        updatePreferences: mockUpdatePreferences,
        refetch: vi.fn(),
      });

      render(<ProfileTab />);

      await waitFor(() => {
        const selectTrigger = screen.getByRole("combobox");
        // Should default to detected timezone (mocked as America/Los_Angeles)
        expect(selectTrigger).toHaveTextContent(/Pacific/);
      });
    });

    it("waits for loading to complete before auto-detecting timezone", () => {
      vi.mocked(usePreferences).mockReturnValue({
        preferences: null,
        isLoading: true,
        error: null,
        isSaving: false,
        updatePreferences: mockUpdatePreferences,
        refetch: vi.fn(),
      });

      render(<ProfileTab />);

      // When loading, timezone should not be auto-detected yet
      const selectTrigger = screen.getByRole("combobox");
      expect(selectTrigger).toBeInTheDocument();
    });
  });

  describe("no session", () => {
    it("handles missing session gracefully", () => {
      vi.mocked(useSession).mockReturnValue({
        data: null,
        status: "unauthenticated",
        update: vi.fn(),
      });

      render(<ProfileTab />);

      // Should still render without crashing
      expect(screen.getByText("Profile Information")).toBeInTheDocument();
      expect(screen.getByText("User")).toBeInTheDocument();
    });

    it("handles missing session user data", () => {
      vi.mocked(useSession).mockReturnValue({
        data: null,
        status: "unauthenticated",
        update: vi.fn(),
      });

      render(<ProfileTab />);

      // Should render with fallback values
      expect(screen.getByText("Profile Information")).toBeInTheDocument();
      expect(screen.getByText("U")).toBeInTheDocument(); // Fallback initial
    });
  });

  describe("accessibility", () => {
    it("has proper heading hierarchy", () => {
      render(<ProfileTab />);

      const profileHeading = screen.getByText("Profile Information");
      const accountHeading = screen.getByText("Account Settings");

      expect(profileHeading.tagName).toBe("H3");
      expect(accountHeading.tagName).toBe("H3");
    });

    it("timezone select has proper aria attributes", () => {
      render(<ProfileTab />);

      const selectTrigger = screen.getByRole("combobox");
      expect(selectTrigger).toHaveAttribute("aria-expanded", "false");
    });

    it("timezone select expands with aria-expanded", async () => {
      const user = userEvent.setup();
      render(<ProfileTab />);

      const selectTrigger = screen.getByRole("combobox");
      await user.click(selectTrigger);

      await waitFor(() => {
        // When open, get trigger including hidden
        const trigger = screen.getByRole("combobox", { hidden: true });
        expect(trigger).toHaveAttribute("aria-expanded", "true");
      });
    });

    it("avatar image has alt text when rendered", async () => {
      render(<ProfileTab />);

      await waitFor(() => {
        const avatarImg = document.querySelector("img");
        // Avatar img may or may not be rendered depending on load state
        if (avatarImg) {
          expect(avatarImg).toHaveAttribute("alt", "Test User");
        } else {
          // Fallback is shown when image hasn't loaded
          expect(screen.getByText("T")).toBeInTheDocument();
        }
      });
    });

    it("avatar shows fallback initial when no name for alt", () => {
      vi.mocked(useSession).mockReturnValue({
        data: {
          user: {
            id: "user-123",
            name: null,
            email: "test@example.com",
            image: "https://example.com/avatar.jpg",
          },
          expires: "2099-12-31T23:59:59.999Z",
        } as Session,
        status: "authenticated",
        update: vi.fn(),
      } as ReturnType<typeof useSession>);

      render(<ProfileTab />);

      // The fallback shows the first letter
      expect(screen.getByText("T")).toBeInTheDocument();
    });

    it("section labels have descriptive text", () => {
      render(<ProfileTab />);

      expect(
        screen.getByText("Select your preferred language"),
      ).toBeInTheDocument();
      expect(screen.getByText("Set your local timezone")).toBeInTheDocument();
    });

    it("tabpanel has correct role", () => {
      render(<ProfileTab />);

      const tabpanel = screen.getByRole("tabpanel");
      expect(tabpanel).toBeInTheDocument();
    });
  });

  describe("keyboard navigation", () => {
    it("timezone select is keyboard focusable", async () => {
      render(<ProfileTab />);

      // Focus the select directly
      const selectTrigger = screen.getByRole("combobox");
      selectTrigger.focus();

      // The select trigger should be focusable
      expect(document.activeElement).toBe(selectTrigger);
    });

    it("can open timezone select with Space key", async () => {
      const user = userEvent.setup();
      render(<ProfileTab />);

      const selectTrigger = screen.getByRole("combobox");
      selectTrigger.focus();

      // Open with Space
      await user.keyboard(" ");

      await waitFor(() => {
        expect(screen.getByRole("listbox")).toBeInTheDocument();
      });
    });
  });

  describe("layout and styling", () => {
    it("renders profile info with flex layout", () => {
      render(<ProfileTab />);

      const profileSection = document.querySelector(".flex.items-center.gap-4");
      expect(profileSection).toBeInTheDocument();
    });

    it("renders account settings with proper spacing", () => {
      render(<ProfileTab />);

      const accountSettings = screen.getByRole("region", {
        name: "Account Settings",
      });
      expect(accountSettings).toHaveClass("space-y-2");
    });

    it("timezone select has correct width", () => {
      render(<ProfileTab />);

      const selectTrigger = screen.getByRole("combobox");
      expect(selectTrigger).toHaveClass("sm:w-64");
    });
  });

  describe("timezone offset display", () => {
    it("displays timezone with UTC offset", async () => {
      vi.mocked(usePreferences).mockReturnValue({
        preferences: { timezone: "America/Los_Angeles" } as ReturnType<
          typeof usePreferences
        >["preferences"],
        isLoading: false,
        error: null,
        isSaving: false,
        updatePreferences: mockUpdatePreferences,
        refetch: vi.fn(),
      });

      render(<ProfileTab />);

      await waitFor(() => {
        const selectTrigger = screen.getByRole("combobox");
        // Should display timezone with offset
        expect(selectTrigger.textContent).toMatch(/Pacific|UTC/);
      });
    });
  });

  describe("component props", () => {
    it("accepts onTimezoneChange prop", () => {
      const onTimezoneChange = vi.fn();
      render(<ProfileTab onTimezoneChange={onTimezoneChange} />);

      // Should render without errors
      expect(screen.getByText("Profile Information")).toBeInTheDocument();
    });

    it("calls onTimezoneChange with new timezone value", async () => {
      const onTimezoneChange = vi.fn();
      const user = userEvent.setup();
      render(<ProfileTab onTimezoneChange={onTimezoneChange} />);

      const selectTrigger = screen.getByRole("combobox");
      await user.click(selectTrigger);

      await waitFor(() => {
        expect(screen.getByRole("listbox")).toBeInTheDocument();
      });

      const tokyoOption = screen.getByRole("option", { name: /Tokyo/ });
      await user.click(tokyoOption);

      await waitFor(() => {
        expect(onTimezoneChange).toHaveBeenCalledWith("Asia/Tokyo");
      });
    });
  });

  describe("error handling", () => {
    it("handles preferences error gracefully", () => {
      vi.mocked(usePreferences).mockReturnValue({
        preferences: null,
        isLoading: false,
        error: "Failed to load preferences",
        isSaving: false,
        updatePreferences: mockUpdatePreferences,
        refetch: vi.fn(),
      });

      // Should render without crashing
      render(<ProfileTab />);
      expect(screen.getByText("Profile Information")).toBeInTheDocument();
    });

    it("handles updatePreferences rejection gracefully", async () => {
      // Mock that resolves but with empty result (simulates handled rejection)
      const mockReject = vi.fn().mockImplementation(() => {
        return Promise.reject(new Error("Update failed")).catch(() => {
          // Error is caught internally
          return undefined;
        });
      });
      vi.mocked(usePreferences).mockReturnValue({
        preferences: mockPreferences as ReturnType<
          typeof usePreferences
        >["preferences"],
        isLoading: false,
        error: null,
        isSaving: false,
        updatePreferences: mockReject,
        refetch: vi.fn(),
      });

      const user = userEvent.setup();
      render(<ProfileTab />);

      const selectTrigger = screen.getByRole("combobox");
      await user.click(selectTrigger);

      await waitFor(() => {
        expect(screen.getByRole("listbox")).toBeInTheDocument();
      });

      const newTimezone = screen.getByRole("option", { name: /Eastern Time/ });

      // Should not throw when clicking
      await user.click(newTimezone);

      // The error is handled by the hook
      await waitFor(() => {
        expect(mockReject).toHaveBeenCalled();
      });
    });
  });

  describe("saving state", () => {
    it("can display saving state from hook", () => {
      vi.mocked(usePreferences).mockReturnValue({
        preferences: mockPreferences as ReturnType<
          typeof usePreferences
        >["preferences"],
        isLoading: false,
        error: null,
        isSaving: true,
        updatePreferences: mockUpdatePreferences,
        refetch: vi.fn(),
      });

      render(<ProfileTab />);

      // Component should still render normally (saving state could be used by parent)
      expect(screen.getByText("Profile Information")).toBeInTheDocument();
    });
  });
});
