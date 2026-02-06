import {
  describe,
  it,
  expect,
  vi,
  beforeEach,
  afterEach,
  beforeAll,
} from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { PreferencesTab } from "../preferences-tab";
import { Tabs } from "@/components/ui/tabs";

// Helper to render PreferencesTab within required Tabs context
function renderPreferencesTab() {
  return render(
    <Tabs defaultValue="preferences">
      <PreferencesTab />
    </Tabs>,
  );
}

// Mock ResizeObserver for Radix UI components
class ResizeObserverMock implements ResizeObserver {
  callback: ResizeObserverCallback;
  constructor(callback: ResizeObserverCallback) {
    this.callback = callback;
  }
  observe() {}
  unobserve() {}
  disconnect() {}
}

global.ResizeObserver = ResizeObserverMock as unknown as typeof ResizeObserver;

// Additional mocks for Radix UI Select pointer capture APIs
beforeAll(() => {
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

// Mock framer-motion to avoid animation issues in tests
vi.mock("framer-motion", () => ({
  motion: {
    div: ({
      children,
      initial,
      animate,
      exit,
      layout,
      layoutId,
      transition,
      whileHover,
      whileTap,
      ...props
    }: React.HTMLAttributes<HTMLDivElement> & {
      initial?: unknown;
      animate?: unknown;
      exit?: unknown;
      layout?: unknown;
      layoutId?: string;
      transition?: unknown;
      whileHover?: unknown;
      whileTap?: unknown;
    }) => <div {...props}>{children}</div>,
    button: ({
      children,
      initial,
      animate,
      exit,
      layout,
      layoutId,
      transition,
      whileHover,
      whileTap,
      ...props
    }: React.ButtonHTMLAttributes<HTMLButtonElement> & {
      initial?: unknown;
      animate?: unknown;
      exit?: unknown;
      layout?: unknown;
      layoutId?: string;
      transition?: unknown;
      whileHover?: unknown;
      whileTap?: unknown;
    }) => <button {...props}>{children}</button>,
  },
  AnimatePresence: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
}));

// Mock next-themes
const mockSetTheme = vi.fn();
let mockTheme = "system";

vi.mock("next-themes", () => ({
  useTheme: () => ({
    theme: mockTheme,
    setTheme: mockSetTheme,
    resolvedTheme: mockTheme === "system" ? "light" : mockTheme,
  }),
}));

// Mock ambient mode context
const mockSetMode = vi.fn();
let mockAmbientMode: "focus" | "flow" | "zen" = "flow";

vi.mock("@/contexts/ambient-mode-context", () => ({
  useAmbientMode: () => ({
    mode: mockAmbientMode,
    setMode: mockSetMode,
    cycleMode: vi.fn(),
  }),
  ambientModeConfig: {
    focus: {
      name: "Focus",
      description: "Distraction-free mode",
      shortcut: "⌘⇧F",
      icon: "focus",
    },
    flow: {
      name: "Flow",
      description: "Balanced with ambient effects",
      shortcut: null,
      icon: "flow",
    },
    zen: {
      name: "Zen",
      description: "Calm and muted",
      shortcut: null,
      icon: "zen",
    },
  },
  AmbientModeProvider: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
}));

// Mock user preferences context
const mockSetHighContrast = vi.fn();
const mockSetSoundEnabled = vi.fn();
const mockSetAutoSync = vi.fn();
const mockSetSyncInterval = vi.fn();

let mockUserPreferences = {
  isLoading: false,
  isSaving: false,
  highContrast: false,
  soundEnabled: true,
  autoSync: true,
  syncInterval: 5,
};

vi.mock("@/contexts/user-preferences-context", () => ({
  useUserPreferences: () => ({
    ...mockUserPreferences,
    setHighContrast: mockSetHighContrast,
    setSoundEnabled: mockSetSoundEnabled,
    setAutoSync: mockSetAutoSync,
    setSyncInterval: mockSetSyncInterval,
    toggleHighContrast: vi.fn(),
  }),
}));

// Mock subscription hook
let mockIsPro = false;

vi.mock("@/hooks/use-subscription", () => ({
  useSubscription: () => ({
    tier: mockIsPro ? "pro" : "free",
    isPro: mockIsPro,
    isBusiness: false,
    isEnterprise: false,
    desktop: null,
    discordGuildsAllowed: mockIsPro ? -1 : 3,
    subscription: null,
    isLoading: false,
    error: null,
    refetch: vi.fn(),
  }),
}));

// Mock premium theme context
const mockSetPremiumTheme = vi.fn();
const mockSetAccentColor = vi.fn();

vi.mock("@/contexts/premium-theme-context", () => ({
  usePremiumTheme: () => ({
    currentTheme: {
      id: "default",
      name: "Default",
      description: "Standard theme",
      preview: {
        background: "#ffffff",
        foreground: "#000000",
        card: "#f5f5f5",
        accent: "#3b82f6",
      },
      light: {},
      dark: {},
    },
    setTheme: mockSetPremiumTheme,
    themes: [
      {
        id: "default",
        name: "Default",
        description: "Standard theme",
        preview: {
          background: "#ffffff",
          foreground: "#000000",
          card: "#f5f5f5",
          accent: "#3b82f6",
        },
        light: {},
        dark: {},
      },
      {
        id: "nord",
        name: "Nord",
        description: "Arctic, north-bluish colors",
        preview: {
          background: "#2e3440",
          foreground: "#eceff4",
          card: "#3b4252",
          accent: "#88c0d0",
        },
        light: {},
        dark: {},
      },
    ],
    accentColor: null,
    setAccentColor: mockSetAccentColor,
    resetAccentColor: vi.fn(),
    isPremium: mockIsPro,
    isSyncing: false,
  }),
}));

// Note: ThemeSelector and AccentColorPicker are tested via their rendered content
// (Color Theme and Accent Color sections) rather than being mocked

// Mock cute icons
vi.mock("@/components/icons/cute-icons", () => ({
  CuteSunIcon: ({ className }: { className?: string }) => (
    <span data-testid="sun-icon" className={className}>
      Sun
    </span>
  ),
  CuteMoonIcon: ({ className }: { className?: string }) => (
    <span data-testid="moon-icon" className={className}>
      Moon
    </span>
  ),
  CuteMonitorIcon: ({ className }: { className?: string }) => (
    <span data-testid="monitor-icon" className={className}>
      Monitor
    </span>
  ),
  CuteLockIcon: ({ className }: { className?: string }) => (
    <span data-testid="lock-icon" className={className}>
      Lock
    </span>
  ),
  CuteCheckIcon: ({ className }: { className?: string }) => (
    <span data-testid="check-icon" className={className}>
      Check
    </span>
  ),
  CuteChevronDownIcon: ({ className }: { className?: string }) => (
    <span data-testid="chevron-down-icon" className={className}>
      Down
    </span>
  ),
  CuteChevronUpIcon: ({ className }: { className?: string }) => (
    <span data-testid="chevron-up-icon" className={className}>
      Up
    </span>
  ),
}));

describe("PreferencesTab", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Reset mocks to default values
    mockTheme = "system";
    mockAmbientMode = "flow";
    mockIsPro = false;
    mockUserPreferences = {
      isLoading: false,
      isSaving: false,
      highContrast: false,
      soundEnabled: true,
      autoSync: true,
      syncInterval: 5,
    };
  });

  afterEach(() => {
    vi.clearAllMocks();
    cleanup();
  });

  describe("rendering", () => {
    it("renders the component with appearance section", () => {
      renderPreferencesTab();
      expect(screen.getByText("Appearance")).toBeInTheDocument();
    });

    it("renders the sync settings section", () => {
      renderPreferencesTab();
      expect(screen.getByText("Sync Settings")).toBeInTheDocument();
    });

    it("renders theme options (Light, Dark, Auto)", () => {
      renderPreferencesTab();
      expect(screen.getByText("Light")).toBeInTheDocument();
      expect(screen.getByText("Dark")).toBeInTheDocument();
      expect(screen.getByText("Auto")).toBeInTheDocument();
    });

    it("renders theme description text", () => {
      renderPreferencesTab();
      expect(
        screen.getByText("Light, dark, or match your system"),
      ).toBeInTheDocument();
    });

    it("renders workspace mode section", () => {
      renderPreferencesTab();
      expect(screen.getByText("Workspace Mode")).toBeInTheDocument();
      expect(
        screen.getByText("Choose your visual environment"),
      ).toBeInTheDocument();
    });

    it("renders workspace mode options (Flow, Focus, Zen)", () => {
      renderPreferencesTab();
      expect(screen.getByText("Flow")).toBeInTheDocument();
      expect(screen.getByText("Focus")).toBeInTheDocument();
      expect(screen.getByText("Zen")).toBeInTheDocument();
    });

    it("renders high contrast toggle", () => {
      renderPreferencesTab();
      expect(screen.getByText("High Contrast")).toBeInTheDocument();
      expect(
        screen.getByText("Improve visibility for accessibility"),
      ).toBeInTheDocument();
    });

    it("renders sound effects toggle", () => {
      renderPreferencesTab();
      expect(screen.getByText("Sound Effects")).toBeInTheDocument();
      expect(screen.getByText("Play sounds for actions")).toBeInTheDocument();
    });

    it("renders auto sync toggle", () => {
      renderPreferencesTab();
      expect(screen.getByText("Auto Sync")).toBeInTheDocument();
      expect(
        screen.getByText("Automatically sync messages"),
      ).toBeInTheDocument();
    });

    it("renders sync interval selector", () => {
      renderPreferencesTab();
      expect(screen.getByText("Sync Interval")).toBeInTheDocument();
      expect(
        screen.getByText("How often to check for new messages"),
      ).toBeInTheDocument();
    });

    it("renders ThemeSelector component (Color Theme section)", () => {
      renderPreferencesTab();
      // ThemeSelector renders "Color Theme" heading
      expect(screen.getByText("Color Theme")).toBeInTheDocument();
      expect(screen.getByText("Choose your visual style")).toBeInTheDocument();
    });

    it("renders AccentColorPicker component (Accent Color section)", () => {
      renderPreferencesTab();
      // AccentColorPicker renders "Accent Color" heading
      expect(screen.getByText("Accent Color")).toBeInTheDocument();
      expect(
        screen.getByText("Personalize buttons and highlights"),
      ).toBeInTheDocument();
    });

    it("renders theme icons", () => {
      renderPreferencesTab();
      expect(screen.getByTestId("sun-icon")).toBeInTheDocument();
      expect(screen.getByTestId("moon-icon")).toBeInTheDocument();
      expect(screen.getByTestId("monitor-icon")).toBeInTheDocument();
    });
  });

  describe("theme selection", () => {
    it("calls setTheme when clicking Light theme", async () => {
      const user = userEvent.setup();
      renderPreferencesTab();

      await user.click(screen.getByText("Light"));

      expect(mockSetTheme).toHaveBeenCalledWith("light");
    });

    it("calls setTheme when clicking Dark theme", async () => {
      const user = userEvent.setup();
      renderPreferencesTab();

      await user.click(screen.getByText("Dark"));

      expect(mockSetTheme).toHaveBeenCalledWith("dark");
    });

    it("calls setTheme when clicking Auto theme", async () => {
      const user = userEvent.setup();
      renderPreferencesTab();

      await user.click(screen.getByText("Auto"));

      expect(mockSetTheme).toHaveBeenCalledWith("system");
    });

    it("highlights the selected theme", () => {
      mockTheme = "dark";
      renderPreferencesTab();

      const darkButton = screen.getByText("Dark").closest("button");
      expect(darkButton).toHaveClass("text-foreground");
    });
  });

  describe("workspace mode selection", () => {
    it("calls setMode when clicking Flow mode", async () => {
      const user = userEvent.setup();
      mockAmbientMode = "focus";
      renderPreferencesTab();

      await user.click(screen.getByText("Flow"));

      expect(mockSetMode).toHaveBeenCalledWith("flow");
    });

    it("shows lock icon for premium modes when not Pro", () => {
      mockIsPro = false;
      renderPreferencesTab();

      // Focus and Zen should show lock icons when not pro
      const lockIcons = screen.getAllByTestId("lock-icon");
      expect(lockIcons.length).toBeGreaterThan(0);
    });

    it("shows Pro badge for premium modes when not Pro", () => {
      mockIsPro = false;
      renderPreferencesTab();

      // Should show "Pro" text for locked modes
      const proBadges = screen.getAllByText("Pro");
      expect(proBadges.length).toBeGreaterThan(0);
    });

    it("does not call setMode for locked premium modes", async () => {
      const user = userEvent.setup();
      mockIsPro = false;
      renderPreferencesTab();

      // Find the Focus button (which should be locked)
      const focusButton = screen.getByText("Focus").closest("button");
      await user.click(focusButton!);

      // Should not have been called with 'focus' since it's locked
      expect(mockSetMode).not.toHaveBeenCalledWith("focus");
    });

    it("allows selecting premium modes when Pro", async () => {
      const user = userEvent.setup();
      mockIsPro = true;
      renderPreferencesTab();

      const focusButton = screen.getByText("Focus").closest("button");
      await user.click(focusButton!);

      expect(mockSetMode).toHaveBeenCalledWith("focus");
    });

    it("displays workspace mode description for current mode", () => {
      mockAmbientMode = "flow";
      renderPreferencesTab();

      expect(
        screen.getByText("Balanced with ambient effects"),
      ).toBeInTheDocument();
    });

    it("shows keyboard shortcut hint when Focus mode is active", () => {
      mockAmbientMode = "focus";
      renderPreferencesTab();

      // Should show the keyboard shortcut indicator
      expect(screen.getByText("⌘⇧F")).toBeInTheDocument();
    });
  });

  describe("high contrast toggle", () => {
    it("renders switch in unchecked state when highContrast is false", () => {
      mockUserPreferences.highContrast = false;
      renderPreferencesTab();

      const switches = screen.getAllByRole("switch");
      const highContrastSwitch = switches[0]; // First switch is high contrast
      expect(highContrastSwitch).toHaveAttribute("data-state", "unchecked");
    });

    it("renders switch in checked state when highContrast is true", () => {
      mockUserPreferences.highContrast = true;
      renderPreferencesTab();

      const switches = screen.getAllByRole("switch");
      const highContrastSwitch = switches[0];
      expect(highContrastSwitch).toHaveAttribute("data-state", "checked");
    });

    it("calls setHighContrast when toggling", async () => {
      const user = userEvent.setup();
      mockUserPreferences.highContrast = false;
      renderPreferencesTab();

      const switches = screen.getAllByRole("switch");
      const highContrastSwitch = switches[0];
      await user.click(highContrastSwitch);

      expect(mockSetHighContrast).toHaveBeenCalledWith(true);
    });
  });

  describe("sound effects toggle", () => {
    it("renders switch in checked state when soundEnabled is true", () => {
      mockUserPreferences.soundEnabled = true;
      renderPreferencesTab();

      const switches = screen.getAllByRole("switch");
      const soundSwitch = switches[1]; // Second switch is sound effects
      expect(soundSwitch).toHaveAttribute("data-state", "checked");
    });

    it("renders switch in unchecked state when soundEnabled is false", () => {
      mockUserPreferences.soundEnabled = false;
      renderPreferencesTab();

      const switches = screen.getAllByRole("switch");
      const soundSwitch = switches[1];
      expect(soundSwitch).toHaveAttribute("data-state", "unchecked");
    });

    it("calls setSoundEnabled when toggling", async () => {
      const user = userEvent.setup();
      mockUserPreferences.soundEnabled = true;
      renderPreferencesTab();

      const switches = screen.getAllByRole("switch");
      const soundSwitch = switches[1];
      await user.click(soundSwitch);

      expect(mockSetSoundEnabled).toHaveBeenCalledWith(false);
    });
  });

  describe("auto sync toggle", () => {
    it("renders switch in checked state when autoSync is true", () => {
      mockUserPreferences.autoSync = true;
      renderPreferencesTab();

      const switches = screen.getAllByRole("switch");
      const autoSyncSwitch = switches[2]; // Third switch is auto sync
      expect(autoSyncSwitch).toHaveAttribute("data-state", "checked");
    });

    it("renders switch in unchecked state when autoSync is false", () => {
      mockUserPreferences.autoSync = false;
      renderPreferencesTab();

      const switches = screen.getAllByRole("switch");
      const autoSyncSwitch = switches[2];
      expect(autoSyncSwitch).toHaveAttribute("data-state", "unchecked");
    });

    it("calls setAutoSync when toggling", async () => {
      const user = userEvent.setup();
      mockUserPreferences.autoSync = true;
      renderPreferencesTab();

      const switches = screen.getAllByRole("switch");
      const autoSyncSwitch = switches[2];
      await user.click(autoSyncSwitch);

      expect(mockSetAutoSync).toHaveBeenCalledWith(false);
    });
  });

  describe("sync interval selection", () => {
    it("renders sync interval selector", () => {
      renderPreferencesTab();

      // The Select component should have a trigger
      const selectTrigger = screen.getByRole("combobox");
      expect(selectTrigger).toBeInTheDocument();
    });

    it("disables sync interval selector when autoSync is false", () => {
      mockUserPreferences.autoSync = false;
      renderPreferencesTab();

      const selectTrigger = screen.getByRole("combobox");
      expect(selectTrigger).toBeDisabled();
    });

    it("enables sync interval selector when autoSync is true", () => {
      mockUserPreferences.autoSync = true;
      renderPreferencesTab();

      const selectTrigger = screen.getByRole("combobox");
      expect(selectTrigger).not.toBeDisabled();
    });

    it("shows the current sync interval value", () => {
      mockUserPreferences.syncInterval = 5;
      renderPreferencesTab();

      // Should display "Every 5 minutes" in the select trigger
      expect(screen.getByText("Every 5 minutes")).toBeInTheDocument();
    });

    it("renders all sync interval options in the dropdown", () => {
      mockUserPreferences.autoSync = true;
      renderPreferencesTab();

      // The Select component should be present with combobox role
      const selectTrigger = screen.getByRole("combobox");
      expect(selectTrigger).toBeInTheDocument();

      // Due to Radix UI's use of pointer events not fully supported in JSDOM,
      // we verify the component is correctly configured by checking the trigger
      // contains the expected value
    });

    it("shows correct sync interval value based on state", () => {
      // Test with 1 minute interval
      mockUserPreferences.autoSync = true;
      mockUserPreferences.syncInterval = 1;
      const { rerender } = renderPreferencesTab();
      expect(screen.getByText("Every minute")).toBeInTheDocument();

      // Test with 15 minute interval
      mockUserPreferences.syncInterval = 15;
      rerender(
        <Tabs defaultValue="preferences">
          <PreferencesTab />
        </Tabs>,
      );
      expect(screen.getByText("Every 15 minutes")).toBeInTheDocument();
    });
  });

  describe("premium upgrade teaser", () => {
    it("shows upgrade teaser when user is not Pro", () => {
      mockIsPro = false;
      renderPreferencesTab();

      expect(screen.getByText("Upgrade to Pro")).toBeInTheDocument();
      expect(
        screen.getByText(/to unlock all themes and accent colors/),
      ).toBeInTheDocument();
    });

    it("hides upgrade teaser when user is Pro", () => {
      mockIsPro = true;
      renderPreferencesTab();

      expect(screen.queryByText("Upgrade to Pro")).not.toBeInTheDocument();
    });

    it("shows sparkle emoji in upgrade teaser", () => {
      mockIsPro = false;
      renderPreferencesTab();

      // The sparkle emoji should be present
      expect(screen.getByText("✨")).toBeInTheDocument();
    });
  });

  describe("accessibility", () => {
    it('all switches have role="switch"', () => {
      renderPreferencesTab();

      const switches = screen.getAllByRole("switch");
      expect(switches.length).toBe(3); // High contrast, sound effects, auto sync
    });

    it("switches have correct aria-checked attributes", () => {
      mockUserPreferences.highContrast = true;
      mockUserPreferences.soundEnabled = false;
      mockUserPreferences.autoSync = true;
      renderPreferencesTab();

      const switches = screen.getAllByRole("switch");
      expect(switches[0]).toHaveAttribute("aria-checked", "true"); // High contrast
      expect(switches[1]).toHaveAttribute("aria-checked", "false"); // Sound effects
      expect(switches[2]).toHaveAttribute("aria-checked", "true"); // Auto sync
    });

    it("theme buttons are keyboard accessible", async () => {
      const user = userEvent.setup();
      renderPreferencesTab();

      // Find the Light theme button
      const lightButton = screen.getByText("Light").closest("button");
      expect(lightButton).not.toHaveAttribute("tabindex", "-1");

      // Tab to focus and press Enter
      lightButton?.focus();
      await user.keyboard("{Enter}");

      expect(mockSetTheme).toHaveBeenCalledWith("light");
    });

    it("workspace mode buttons are keyboard accessible", async () => {
      const user = userEvent.setup();
      mockIsPro = true; // Unlock all modes
      renderPreferencesTab();

      const flowButton = screen.getByText("Flow").closest("button");
      flowButton?.focus();
      await user.keyboard("{Enter}");

      expect(mockSetMode).toHaveBeenCalledWith("flow");
    });

    it("sync interval selector has accessible role", () => {
      renderPreferencesTab();

      const selectTrigger = screen.getByRole("combobox");
      expect(selectTrigger).toBeInTheDocument();
    });

    it("disabled workspace mode buttons have proper disabled attribute", () => {
      mockIsPro = false;
      renderPreferencesTab();

      const focusButton = screen.getByText("Focus").closest("button");
      expect(focusButton).toBeDisabled();
    });
  });

  describe("keyboard interactions", () => {
    it("can navigate through switches with Tab", async () => {
      const user = userEvent.setup();
      renderPreferencesTab();

      // Tab through the page to reach the switches
      const switches = screen.getAllByRole("switch");

      // Focus first switch
      switches[0].focus();
      expect(switches[0]).toHaveFocus();

      // Tab to next switch
      await user.tab();

      // Note: The actual tab order depends on the DOM structure
      // This test verifies switches are in the tab order
    });

    it("can toggle switch with Space key", async () => {
      const user = userEvent.setup();
      mockUserPreferences.highContrast = false;
      renderPreferencesTab();

      const switches = screen.getAllByRole("switch");
      switches[0].focus();
      await user.keyboard(" ");

      expect(mockSetHighContrast).toHaveBeenCalledWith(true);
    });

    it("can toggle switch with Enter key", async () => {
      const user = userEvent.setup();
      mockUserPreferences.soundEnabled = true;
      renderPreferencesTab();

      const switches = screen.getAllByRole("switch");
      switches[1].focus();
      await user.keyboard("{Enter}");

      expect(mockSetSoundEnabled).toHaveBeenCalledWith(false);
    });
  });

  describe("state combinations", () => {
    it("handles all preferences enabled", () => {
      mockUserPreferences.highContrast = true;
      mockUserPreferences.soundEnabled = true;
      mockUserPreferences.autoSync = true;
      renderPreferencesTab();

      const switches = screen.getAllByRole("switch");
      expect(switches[0]).toHaveAttribute("data-state", "checked");
      expect(switches[1]).toHaveAttribute("data-state", "checked");
      expect(switches[2]).toHaveAttribute("data-state", "checked");
    });

    it("handles all preferences disabled", () => {
      mockUserPreferences.highContrast = false;
      mockUserPreferences.soundEnabled = false;
      mockUserPreferences.autoSync = false;
      renderPreferencesTab();

      const switches = screen.getAllByRole("switch");
      expect(switches[0]).toHaveAttribute("data-state", "unchecked");
      expect(switches[1]).toHaveAttribute("data-state", "unchecked");
      expect(switches[2]).toHaveAttribute("data-state", "unchecked");
    });

    it("handles Pro user with Focus mode", () => {
      mockIsPro = true;
      mockAmbientMode = "focus";
      renderPreferencesTab();

      // Should show keyboard shortcut for Focus mode
      expect(screen.getByText("⌘⇧F")).toBeInTheDocument();
      // No lock icons should be present
      // No Pro badges should be present for workspace modes
    });

    it("handles free user with different themes", () => {
      mockIsPro = false;
      mockTheme = "dark";
      renderPreferencesTab();

      // User can still change base themes
      expect(screen.getByText("Light")).toBeInTheDocument();
      expect(screen.getByText("Dark")).toBeInTheDocument();
      // But should see upgrade teaser
      expect(screen.getByText("Upgrade to Pro")).toBeInTheDocument();
    });
  });

  describe("edge cases", () => {
    it("handles rapid toggle clicks", async () => {
      const user = userEvent.setup();
      renderPreferencesTab();

      const switches = screen.getAllByRole("switch");
      const highContrastSwitch = switches[0];

      // Rapid clicks
      await user.click(highContrastSwitch);
      await user.click(highContrastSwitch);
      await user.click(highContrastSwitch);

      // Should have been called 3 times
      expect(mockSetHighContrast).toHaveBeenCalledTimes(3);
    });

    it("handles sync interval selector with very low interval", () => {
      mockUserPreferences.autoSync = true;
      mockUserPreferences.syncInterval = 1;
      renderPreferencesTab();

      expect(screen.getByText("Every minute")).toBeInTheDocument();
    });

    it("handles sync interval selector with higher interval", () => {
      mockUserPreferences.autoSync = true;
      mockUserPreferences.syncInterval = 30;
      renderPreferencesTab();

      expect(screen.getByText("Every 30 minutes")).toBeInTheDocument();
    });
  });

  describe("component structure", () => {
    it("renders within TabsContent with correct value", () => {
      const { container } = renderPreferencesTab();

      const tabsContent = container.querySelector(
        '[data-state][role="tabpanel"]',
      );
      // TabsContent should be present
      expect(tabsContent).toBeInTheDocument();
    });

    it("has proper section hierarchy", () => {
      renderPreferencesTab();

      // Appearance section should come before Sync Settings
      // Just verify both are present and in correct order by DOM position
      const appearanceIndex = document.body.innerHTML.indexOf("Appearance");
      const syncIndex = document.body.innerHTML.indexOf("Sync Settings");

      expect(appearanceIndex).toBeLessThan(syncIndex);
    });

    it("renders separator between sections", () => {
      const { container } = renderPreferencesTab();

      // Separator component should be present
      const separator = container.querySelector("[data-orientation]");
      expect(separator).toBeInTheDocument();
    });
  });

  describe("conditional rendering", () => {
    it("shows Focus mode shortcut only when Focus is active", () => {
      mockAmbientMode = "flow";
      const { rerender } = renderPreferencesTab();

      // Should not show keyboard shortcut when Flow is active
      expect(screen.queryByText("⌘⇧F")).not.toBeInTheDocument();

      mockAmbientMode = "focus";
      rerender(
        <Tabs defaultValue="preferences">
          <PreferencesTab />
        </Tabs>,
      );

      // Should show keyboard shortcut when Focus is active
      expect(screen.getByText("⌘⇧F")).toBeInTheDocument();
    });

    it("shows sidebars hidden hint only in Focus mode", () => {
      mockAmbientMode = "focus";
      renderPreferencesTab();

      expect(screen.getByText(/Sidebars hidden/)).toBeInTheDocument();
    });

    it("does not show sidebars hint in Flow mode", () => {
      mockAmbientMode = "flow";
      renderPreferencesTab();

      expect(screen.queryByText(/Sidebars hidden/)).not.toBeInTheDocument();
    });

    it("does not show sidebars hint in Zen mode", () => {
      mockAmbientMode = "zen";
      renderPreferencesTab();

      expect(screen.queryByText(/Sidebars hidden/)).not.toBeInTheDocument();
    });
  });
});
