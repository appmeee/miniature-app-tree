import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AppearanceSection } from "../appearance-section";

// ============================================================================
// MOCK SETUP
// ============================================================================

// Mock framer-motion to avoid animation issues in tests
vi.mock("framer-motion", () => ({
  motion: {
    button: ({
      children,
      onClick,
      disabled,
      className,
      whileHover,
      whileTap,
      ...props
    }: React.ComponentProps<"button"> & {
      whileHover?: unknown;
      whileTap?: unknown;
    }) => (
      <button
        onClick={onClick}
        disabled={disabled}
        className={className}
        {...props}
      >
        {children}
      </button>
    ),
    div: ({
      children,
      className,
      initial,
      animate,
      exit,
      transition,
      layoutId,
      ...props
    }: React.ComponentProps<"div"> & {
      initial?: unknown;
      animate?: unknown;
      exit?: unknown;
      transition?: unknown;
      layoutId?: string;
    }) => (
      <div className={className} {...props}>
        {children}
      </div>
    ),
  },
  AnimatePresence: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
}));

// Mock next-themes
const mockSetTheme = vi.fn();
const mockThemeState = {
  theme: "light",
  setTheme: mockSetTheme,
  resolvedTheme: "light",
};

vi.mock("next-themes", () => ({
  useTheme: () => mockThemeState,
}));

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
  CuteCheckIcon: ({ className }: { className?: string }) => (
    <span data-testid="check-icon" className={className}>
      Check
    </span>
  ),
  CuteLockIcon: ({ className }: { className?: string }) => (
    <span data-testid="lock-icon" className={className}>
      Lock
    </span>
  ),
}));

// Mock child components
vi.mock("../theme-selector", () => ({
  ThemeSelector: () => (
    <div data-testid="theme-selector">
      <p className="font-medium text-sm">Color Theme</p>
      <p className="text-xs text-muted-foreground">Choose your visual style</p>
    </div>
  ),
}));

vi.mock("../accent-color-picker", () => ({
  AccentColorPicker: () => (
    <div data-testid="accent-color-picker">
      <p className="font-medium text-sm">Accent Color</p>
      <p className="text-xs text-muted-foreground">
        Personalize buttons and highlights
      </p>
    </div>
  ),
}));

vi.mock("../ambient-mode-selector", () => ({
  AmbientModeSelector: () => (
    <div data-testid="ambient-mode-selector">
      <p className="font-medium text-sm">Workspace Mode</p>
      <p className="text-xs text-muted-foreground">
        Choose your visual environment
      </p>
    </div>
  ),
}));

// Mock cn utility
vi.mock("@/lib/utils", () => ({
  cn: (...classes: (string | boolean | undefined)[]) =>
    classes.filter(Boolean).join(" "),
}));

// ============================================================================
// TEST HELPERS
// ============================================================================

function resetMocks() {
  mockThemeState.theme = "light";
  mockThemeState.resolvedTheme = "light";
  mockSetTheme.mockClear();
}

// ============================================================================
// TESTS
// ============================================================================

describe("AppearanceSection", () => {
  beforeEach(() => {
    resetMocks();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  // ==========================================================================
  // COMPONENT RENDERING
  // ==========================================================================

  describe("component rendering", () => {
    it("renders the appearance section", () => {
      render(<AppearanceSection />);
      expect(screen.getByText("Appearance")).toBeInTheDocument();
    });

    it("renders the section header with title", () => {
      render(<AppearanceSection />);
      const heading = screen.getByRole("heading", {
        name: "Appearance",
        level: 3,
      });
      expect(heading).toBeInTheDocument();
    });

    it("renders the section description", () => {
      render(<AppearanceSection />);
      expect(
        screen.getByText("Customize how AppMeee looks and feels"),
      ).toBeInTheDocument();
    });

    it("renders the base theme section", () => {
      render(<AppearanceSection />);
      expect(screen.getByText("Base Theme")).toBeInTheDocument();
    });

    it("renders the base theme description", () => {
      render(<AppearanceSection />);
      expect(
        screen.getByText("Light, dark, or match your system"),
      ).toBeInTheDocument();
    });

    it("renders all glass card containers", () => {
      const { container } = render(<AppearanceSection />);
      // Glass cards have the bg-card/50 class
      const glassCards = container.querySelectorAll(".bg-card\\/50");
      expect(glassCards.length).toBe(4);
    });

    it("renders with proper section spacing", () => {
      const { container } = render(<AppearanceSection />);
      const mainContainer = container.querySelector(".space-y-6");
      expect(mainContainer).toBeInTheDocument();
    });
  });

  // ==========================================================================
  // THEME SECTION DISPLAY
  // ==========================================================================

  describe("theme section display", () => {
    it("renders the ThemeSelector component", () => {
      render(<AppearanceSection />);
      expect(screen.getByTestId("theme-selector")).toBeInTheDocument();
    });

    it("displays Color Theme title in ThemeSelector", () => {
      render(<AppearanceSection />);
      expect(screen.getByText("Color Theme")).toBeInTheDocument();
    });

    it("displays theme description in ThemeSelector", () => {
      render(<AppearanceSection />);
      expect(screen.getByText("Choose your visual style")).toBeInTheDocument();
    });
  });

  // ==========================================================================
  // BASE THEME SELECTOR (Light/Dark/System)
  // ==========================================================================

  describe("base theme selector", () => {
    it("renders all three base theme options", () => {
      render(<AppearanceSection />);
      expect(screen.getByText("Light")).toBeInTheDocument();
      expect(screen.getByText("Dark")).toBeInTheDocument();
      expect(screen.getByText("Auto")).toBeInTheDocument();
    });

    it("renders icons for each theme option", () => {
      render(<AppearanceSection />);
      expect(screen.getByTestId("sun-icon")).toBeInTheDocument();
      expect(screen.getByTestId("moon-icon")).toBeInTheDocument();
      expect(screen.getByTestId("monitor-icon")).toBeInTheDocument();
    });

    it("renders theme buttons for Light, Dark, and Auto", () => {
      render(<AppearanceSection />);
      const lightButton = screen.getByText("Light").closest("button");
      const darkButton = screen.getByText("Dark").closest("button");
      const autoButton = screen.getByText("Auto").closest("button");

      expect(lightButton).toBeInTheDocument();
      expect(darkButton).toBeInTheDocument();
      expect(autoButton).toBeInTheDocument();
    });

    it('calls setTheme with "light" when Light is clicked', async () => {
      const user = userEvent.setup();
      render(<AppearanceSection />);

      const lightButton = screen.getByText("Light").closest("button");
      await user.click(lightButton!);

      expect(mockSetTheme).toHaveBeenCalledWith("light");
    });

    it('calls setTheme with "dark" when Dark is clicked', async () => {
      const user = userEvent.setup();
      render(<AppearanceSection />);

      const darkButton = screen.getByText("Dark").closest("button");
      await user.click(darkButton!);

      expect(mockSetTheme).toHaveBeenCalledWith("dark");
    });

    it('calls setTheme with "system" when Auto is clicked', async () => {
      const user = userEvent.setup();
      render(<AppearanceSection />);

      const autoButton = screen.getByText("Auto").closest("button");
      await user.click(autoButton!);

      expect(mockSetTheme).toHaveBeenCalledWith("system");
    });

    it("highlights the currently selected theme", () => {
      mockThemeState.theme = "dark";
      const { container } = render(<AppearanceSection />);

      // The selected theme button should have an indicator background
      // The layoutId="baseThemeIndicator" div renders when a theme is selected
      const indicatorDivs = container.querySelectorAll(".bg-background");
      expect(indicatorDivs.length).toBeGreaterThan(0);
    });

    it("shows selected styling on light theme when theme is light", () => {
      mockThemeState.theme = "light";
      render(<AppearanceSection />);

      const lightButton = screen.getByText("Light").closest("button");
      expect(lightButton).toHaveClass("text-foreground");
    });

    it("shows selected styling on dark theme when theme is dark", () => {
      mockThemeState.theme = "dark";
      render(<AppearanceSection />);

      const darkButton = screen.getByText("Dark").closest("button");
      expect(darkButton).toHaveClass("text-foreground");
    });

    it("shows selected styling on auto theme when theme is system", () => {
      mockThemeState.theme = "system";
      render(<AppearanceSection />);

      const autoButton = screen.getByText("Auto").closest("button");
      expect(autoButton).toHaveClass("text-foreground");
    });

    it("shows muted styling on unselected themes", () => {
      mockThemeState.theme = "light";
      render(<AppearanceSection />);

      const darkButton = screen.getByText("Dark").closest("button");
      const autoButton = screen.getByText("Auto").closest("button");

      expect(darkButton).toHaveClass("text-muted-foreground");
      expect(autoButton).toHaveClass("text-muted-foreground");
    });
  });

  // ==========================================================================
  // ACCENT COLOR SECTION DISPLAY
  // ==========================================================================

  describe("accent color section display", () => {
    it("renders the AccentColorPicker component", () => {
      render(<AppearanceSection />);
      expect(screen.getByTestId("accent-color-picker")).toBeInTheDocument();
    });

    it("displays Accent Color title", () => {
      render(<AppearanceSection />);
      expect(screen.getByText("Accent Color")).toBeInTheDocument();
    });

    it("displays accent color description", () => {
      render(<AppearanceSection />);
      expect(
        screen.getByText("Personalize buttons and highlights"),
      ).toBeInTheDocument();
    });
  });

  // ==========================================================================
  // AMBIENT MODE SECTION DISPLAY
  // ==========================================================================

  describe("ambient mode section display", () => {
    it("renders the AmbientModeSelector component", () => {
      render(<AppearanceSection />);
      expect(screen.getByTestId("ambient-mode-selector")).toBeInTheDocument();
    });

    it("displays Workspace Mode title", () => {
      render(<AppearanceSection />);
      expect(screen.getByText("Workspace Mode")).toBeInTheDocument();
    });

    it("displays ambient mode description", () => {
      render(<AppearanceSection />);
      expect(
        screen.getByText("Choose your visual environment"),
      ).toBeInTheDocument();
    });
  });

  // ==========================================================================
  // GLASS CARD COMPONENT
  // ==========================================================================

  describe("glass card styling", () => {
    it("renders glass cards with rounded corners", () => {
      const { container } = render(<AppearanceSection />);
      const roundedCards = container.querySelectorAll(".rounded-2xl");
      expect(roundedCards.length).toBeGreaterThan(0);
    });

    it("renders glass cards with backdrop blur", () => {
      const { container } = render(<AppearanceSection />);
      const blurCards = container.querySelectorAll(".backdrop-blur-xl");
      expect(blurCards.length).toBeGreaterThan(0);
    });

    it("renders glass cards with border", () => {
      const { container } = render(<AppearanceSection />);
      const borderedCards = container.querySelectorAll(".border");
      expect(borderedCards.length).toBeGreaterThan(0);
    });

    it("renders glass cards with shadow", () => {
      const { container } = render(<AppearanceSection />);
      const shadowCards = container.querySelectorAll(".shadow-sm");
      expect(shadowCards.length).toBeGreaterThan(0);
    });

    it("renders gradient overlay in glass cards", () => {
      const { container } = render(<AppearanceSection />);
      const gradientOverlays = container.querySelectorAll(".bg-gradient-to-b");
      expect(gradientOverlays.length).toBeGreaterThan(0);
    });
  });

  // ==========================================================================
  // SECTION ORDERING
  // ==========================================================================

  describe("section ordering", () => {
    it("renders sections in correct order", () => {
      const { container } = render(<AppearanceSection />);
      const glassCards = container.querySelectorAll(".bg-card\\/50");

      // First card: Base Theme
      expect(glassCards[0]).toHaveTextContent("Base Theme");

      // Second card: Ambient Mode Selector
      expect(glassCards[1]).toContainElement(
        screen.getByTestId("ambient-mode-selector"),
      );

      // Third card: Theme Selector
      expect(glassCards[2]).toContainElement(
        screen.getByTestId("theme-selector"),
      );

      // Fourth card: Accent Color Picker
      expect(glassCards[3]).toContainElement(
        screen.getByTestId("accent-color-picker"),
      );
    });
  });

  // ==========================================================================
  // KEYBOARD NAVIGATION
  // ==========================================================================

  describe("keyboard navigation", () => {
    it("allows tab navigation through base theme buttons", async () => {
      const user = userEvent.setup();
      render(<AppearanceSection />);

      // Focus on first button
      await user.tab();
      const lightButton = screen.getByText("Light").closest("button");
      expect(lightButton).toHaveFocus();

      // Tab to next button
      await user.tab();
      const darkButton = screen.getByText("Dark").closest("button");
      expect(darkButton).toHaveFocus();

      // Tab to next button
      await user.tab();
      const autoButton = screen.getByText("Auto").closest("button");
      expect(autoButton).toHaveFocus();
    });

    it("allows selecting theme with Enter key", async () => {
      const user = userEvent.setup();
      render(<AppearanceSection />);

      const darkButton = screen.getByText("Dark").closest("button");
      darkButton?.focus();
      await user.keyboard("{Enter}");

      expect(mockSetTheme).toHaveBeenCalledWith("dark");
    });

    it("allows selecting theme with Space key", async () => {
      const user = userEvent.setup();
      render(<AppearanceSection />);

      const darkButton = screen.getByText("Dark").closest("button");
      darkButton?.focus();
      await user.keyboard(" ");

      expect(mockSetTheme).toHaveBeenCalledWith("dark");
    });
  });

  // ==========================================================================
  // ACCESSIBILITY
  // ==========================================================================

  describe("accessibility", () => {
    it("has accessible heading for the section", () => {
      render(<AppearanceSection />);
      const heading = screen.getByRole("heading", { name: "Appearance" });
      expect(heading).toBeInTheDocument();
    });

    it("base theme buttons are focusable", () => {
      render(<AppearanceSection />);

      const lightButton = screen.getByText("Light").closest("button");
      const darkButton = screen.getByText("Dark").closest("button");
      const autoButton = screen.getByText("Auto").closest("button");

      expect(lightButton).not.toHaveAttribute("tabindex", "-1");
      expect(darkButton).not.toHaveAttribute("tabindex", "-1");
      expect(autoButton).not.toHaveAttribute("tabindex", "-1");
    });

    it("icons are decorative (inside buttons with text)", () => {
      render(<AppearanceSection />);

      // Icons are inside buttons that have text labels
      const lightButton = screen.getByText("Light").closest("button");
      const sunIcon = screen.getByTestId("sun-icon");

      expect(lightButton).toContainElement(sunIcon);
    });

    it("section has descriptive text", () => {
      render(<AppearanceSection />);
      expect(
        screen.getByText("Customize how AppMeee looks and feels"),
      ).toBeInTheDocument();
      expect(
        screen.getByText("Light, dark, or match your system"),
      ).toBeInTheDocument();
    });

    it("all interactive elements can receive focus", async () => {
      const user = userEvent.setup();
      render(<AppearanceSection />);

      // Tab through all interactive elements
      await user.tab();
      expect(document.activeElement).not.toBe(document.body);

      await user.tab();
      expect(document.activeElement).not.toBe(document.body);

      await user.tab();
      expect(document.activeElement).not.toBe(document.body);
    });
  });

  // ==========================================================================
  // THEME STATE REFLECTION
  // ==========================================================================

  describe("theme state reflection", () => {
    it("reflects light theme state", () => {
      mockThemeState.theme = "light";
      render(<AppearanceSection />);

      const lightButton = screen.getByText("Light").closest("button");
      expect(lightButton).toHaveClass("text-foreground");
    });

    it("reflects dark theme state", () => {
      mockThemeState.theme = "dark";
      render(<AppearanceSection />);

      const darkButton = screen.getByText("Dark").closest("button");
      expect(darkButton).toHaveClass("text-foreground");
    });

    it("reflects system theme state", () => {
      mockThemeState.theme = "system";
      render(<AppearanceSection />);

      const autoButton = screen.getByText("Auto").closest("button");
      expect(autoButton).toHaveClass("text-foreground");
    });

    it("updates UI when theme changes", () => {
      mockThemeState.theme = "light";
      const { rerender } = render(<AppearanceSection />);

      let lightButton = screen.getByText("Light").closest("button");
      let darkButton = screen.getByText("Dark").closest("button");

      expect(lightButton).toHaveClass("text-foreground");
      expect(darkButton).toHaveClass("text-muted-foreground");

      // Change theme
      mockThemeState.theme = "dark";
      rerender(<AppearanceSection />);

      lightButton = screen.getByText("Light").closest("button");
      darkButton = screen.getByText("Dark").closest("button");

      expect(lightButton).toHaveClass("text-muted-foreground");
      expect(darkButton).toHaveClass("text-foreground");
    });
  });

  // ==========================================================================
  // MULTIPLE INTERACTIONS
  // ==========================================================================

  describe("multiple interactions", () => {
    it("handles rapid theme changes", async () => {
      const user = userEvent.setup();
      render(<AppearanceSection />);

      const lightButton = screen.getByText("Light").closest("button")!;
      const darkButton = screen.getByText("Dark").closest("button")!;
      const autoButton = screen.getByText("Auto").closest("button")!;

      await user.click(lightButton);
      await user.click(darkButton);
      await user.click(autoButton);
      await user.click(darkButton);

      expect(mockSetTheme).toHaveBeenCalledTimes(4);
      expect(mockSetTheme).toHaveBeenNthCalledWith(1, "light");
      expect(mockSetTheme).toHaveBeenNthCalledWith(2, "dark");
      expect(mockSetTheme).toHaveBeenNthCalledWith(3, "system");
      expect(mockSetTheme).toHaveBeenNthCalledWith(4, "dark");
    });

    it("handles clicking the same theme multiple times", async () => {
      const user = userEvent.setup();
      render(<AppearanceSection />);

      const lightButton = screen.getByText("Light").closest("button")!;

      await user.click(lightButton);
      await user.click(lightButton);
      await user.click(lightButton);

      expect(mockSetTheme).toHaveBeenCalledTimes(3);
      expect(mockSetTheme).toHaveBeenCalledWith("light");
    });
  });

  // ==========================================================================
  // VISUAL STRUCTURE
  // ==========================================================================

  describe("visual structure", () => {
    it("renders bubble pill selector for base theme", () => {
      const { container } = render(<AppearanceSection />);
      const pillContainer = container.querySelector(
        ".rounded-xl.bg-muted\\/50",
      );
      expect(pillContainer).toBeInTheDocument();
    });

    it("renders inline-flex container for theme buttons", () => {
      const { container } = render(<AppearanceSection />);
      const inlineFlexContainer = container.querySelector(".inline-flex");
      expect(inlineFlexContainer).toBeInTheDocument();
    });

    it("has proper padding on theme buttons", () => {
      render(<AppearanceSection />);

      const lightButton = screen.getByText("Light").closest("button");
      expect(lightButton).toHaveClass("px-4");
      expect(lightButton).toHaveClass("py-2");
    });

    it("has rounded corners on theme buttons", () => {
      render(<AppearanceSection />);

      const lightButton = screen.getByText("Light").closest("button");
      expect(lightButton).toHaveClass("rounded-lg");
    });

    it("has gap between icon and text", () => {
      render(<AppearanceSection />);

      const lightButton = screen.getByText("Light").closest("button");
      expect(lightButton).toHaveClass("gap-2");
    });
  });

  // ==========================================================================
  // EDGE CASES
  // ==========================================================================

  describe("edge cases", () => {
    it("handles undefined theme gracefully", () => {
      mockThemeState.theme = undefined as unknown as string;
      expect(() => render(<AppearanceSection />)).not.toThrow();
    });

    it("handles null theme gracefully", () => {
      mockThemeState.theme = null as unknown as string;
      expect(() => render(<AppearanceSection />)).not.toThrow();
    });

    it("handles empty string theme", () => {
      mockThemeState.theme = "";
      expect(() => render(<AppearanceSection />)).not.toThrow();
    });

    it("renders correctly when theme is an unexpected value", () => {
      mockThemeState.theme = "custom-theme";
      render(<AppearanceSection />);

      // All buttons should render as unselected
      const lightButton = screen.getByText("Light").closest("button");
      const darkButton = screen.getByText("Dark").closest("button");
      const autoButton = screen.getByText("Auto").closest("button");

      expect(lightButton).toHaveClass("text-muted-foreground");
      expect(darkButton).toHaveClass("text-muted-foreground");
      expect(autoButton).toHaveClass("text-muted-foreground");
    });
  });

  // ==========================================================================
  // RERENDERING
  // ==========================================================================

  describe("rerendering", () => {
    it("updates when theme prop changes", () => {
      mockThemeState.theme = "light";
      const { rerender } = render(<AppearanceSection />);

      expect(screen.getByText("Light").closest("button")).toHaveClass(
        "text-foreground",
      );

      mockThemeState.theme = "dark";
      rerender(<AppearanceSection />);

      expect(screen.getByText("Dark").closest("button")).toHaveClass(
        "text-foreground",
      );
      expect(screen.getByText("Light").closest("button")).toHaveClass(
        "text-muted-foreground",
      );
    });

    it("maintains child components after rerender", () => {
      const { rerender } = render(<AppearanceSection />);

      expect(screen.getByTestId("theme-selector")).toBeInTheDocument();
      expect(screen.getByTestId("accent-color-picker")).toBeInTheDocument();
      expect(screen.getByTestId("ambient-mode-selector")).toBeInTheDocument();

      rerender(<AppearanceSection />);

      expect(screen.getByTestId("theme-selector")).toBeInTheDocument();
      expect(screen.getByTestId("accent-color-picker")).toBeInTheDocument();
      expect(screen.getByTestId("ambient-mode-selector")).toBeInTheDocument();
    });
  });

  // ==========================================================================
  // COMPONENT INTEGRATION
  // ==========================================================================

  describe("component integration", () => {
    it("renders all sub-components", () => {
      render(<AppearanceSection />);

      expect(screen.getByTestId("theme-selector")).toBeInTheDocument();
      expect(screen.getByTestId("accent-color-picker")).toBeInTheDocument();
      expect(screen.getByTestId("ambient-mode-selector")).toBeInTheDocument();
    });

    it("sub-components are wrapped in glass cards", () => {
      const { container } = render(<AppearanceSection />);
      const glassCards = container.querySelectorAll(".bg-card\\/50");

      // One card for base theme, one for each sub-component
      expect(glassCards.length).toBe(4);
    });

    it("each sub-component has relative z-10 wrapper", () => {
      const { container } = render(<AppearanceSection />);
      const zIndexWrappers = container.querySelectorAll(".relative.z-10");
      expect(zIndexWrappers.length).toBeGreaterThan(0);
    });
  });

  // ==========================================================================
  // SNAPSHOT CONSISTENCY
  // ==========================================================================

  describe("snapshot consistency", () => {
    it("renders consistent structure", () => {
      mockThemeState.theme = "light";
      const { container } = render(<AppearanceSection />);

      // Verify key structural elements are present
      expect(container.querySelector(".space-y-6")).toBeInTheDocument();
      expect(container.querySelector(".space-y-4")).toBeInTheDocument();
      expect(container.querySelectorAll(".bg-card\\/50").length).toBe(4);
    });

    it("renders all expected text content", () => {
      render(<AppearanceSection />);

      expect(screen.getByText("Appearance")).toBeInTheDocument();
      expect(
        screen.getByText("Customize how AppMeee looks and feels"),
      ).toBeInTheDocument();
      expect(screen.getByText("Base Theme")).toBeInTheDocument();
      expect(
        screen.getByText("Light, dark, or match your system"),
      ).toBeInTheDocument();
      expect(screen.getByText("Light")).toBeInTheDocument();
      expect(screen.getByText("Dark")).toBeInTheDocument();
      expect(screen.getByText("Auto")).toBeInTheDocument();
    });
  });
});
