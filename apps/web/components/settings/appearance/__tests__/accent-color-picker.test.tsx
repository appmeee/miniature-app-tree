import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AccentColorPicker } from "../accent-color-picker";
import { accentColorPresets } from "@/lib/themes/premium-themes";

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
      title,
      ...props
    }: React.ComponentProps<"button">) => (
      <button
        onClick={onClick}
        disabled={disabled}
        className={className}
        title={title}
        {...props}
      >
        {children}
      </button>
    ),
    div: ({ children, className, ...props }: React.ComponentProps<"div">) => (
      <div className={className} {...props}>
        {children}
      </div>
    ),
  },
  AnimatePresence: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
}));

// Mock the premium theme context
const mockSetAccentColor = vi.fn();
const mockPremiumThemeContext = {
  accentColor: null as string | null,
  setAccentColor: mockSetAccentColor,
  isPremium: true,
};

vi.mock("@/contexts/premium-theme-context", () => ({
  usePremiumTheme: () => mockPremiumThemeContext,
}));

// Mock cn utility
vi.mock("@/lib/utils", () => ({
  cn: (...classes: (string | boolean | undefined)[]) =>
    classes.filter(Boolean).join(" "),
}));

// Mock the cute icons
vi.mock("@/components/icons/cute-icons", () => ({
  CuteCheckIcon: ({ className }: { className?: string }) => (
    <span data-testid="check-icon" className={className}>
      check
    </span>
  ),
  CuteLockIcon: ({ className }: { className?: string }) => (
    <span data-testid="lock-icon" className={className}>
      lock
    </span>
  ),
}));

// ============================================================================
// TEST HELPERS
// ============================================================================

function resetMockContext() {
  mockPremiumThemeContext.accentColor = null;
  mockPremiumThemeContext.isPremium = true;
  mockSetAccentColor.mockClear();
}

// ============================================================================
// TESTS
// ============================================================================

describe("AccentColorPicker", () => {
  beforeEach(() => {
    resetMockContext();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  // ==========================================================================
  // RENDERING TESTS
  // ==========================================================================

  describe("rendering", () => {
    it("renders the component with title and description", () => {
      render(<AccentColorPicker />);

      expect(screen.getByText("Accent Color")).toBeInTheDocument();
      expect(
        screen.getByText("Personalize buttons and highlights"),
      ).toBeInTheDocument();
    });

    it("renders all preset color options", () => {
      render(<AccentColorPicker />);

      // Each preset should be rendered as a button with the color name as title
      accentColorPresets.forEach((preset) => {
        const button = screen.getByTitle(preset.name);
        expect(button).toBeInTheDocument();
      });
    });

    it("renders the correct number of preset color swatches", () => {
      render(<AccentColorPicker />);

      const colorButtons = screen.getAllByTitle(
        /^(Jade|Blue|Purple|Pink|Red|Orange|Yellow|Green|Teal|Cyan|Indigo)$/,
      );
      expect(colorButtons).toHaveLength(accentColorPresets.length);
    });

    it("renders custom color picker button when premium", () => {
      render(<AccentColorPicker />);

      const customColorButton = screen.getByTitle("Custom color");
      expect(customColorButton).toBeInTheDocument();
    });

    it("does not render custom color picker button when not premium", () => {
      mockPremiumThemeContext.isPremium = false;

      render(<AccentColorPicker />);

      expect(screen.queryByTitle("Custom color")).not.toBeInTheDocument();
    });

    it("renders without reset button when no accent color is set", () => {
      render(<AccentColorPicker />);

      expect(screen.queryByText("Reset")).not.toBeInTheDocument();
    });

    it("renders reset button when accent color is set", () => {
      mockPremiumThemeContext.accentColor = "150 30% 41%";

      render(<AccentColorPicker />);

      expect(screen.getByText("Reset")).toBeInTheDocument();
    });
  });

  // ==========================================================================
  // PRESET COLOR OPTIONS
  // ==========================================================================

  describe("preset color options", () => {
    it("renders all preset colors with correct hex background colors", () => {
      render(<AccentColorPicker />);

      accentColorPresets.forEach((preset) => {
        const button = screen.getByTitle(preset.name);
        const colorSwatch = button.querySelector("div[style]");
        expect(colorSwatch).toHaveStyle({ backgroundColor: preset.hex });
      });
    });

    it("renders each preset with its name as title attribute", () => {
      render(<AccentColorPicker />);

      expect(screen.getByTitle("Jade")).toBeInTheDocument();
      expect(screen.getByTitle("Blue")).toBeInTheDocument();
      expect(screen.getByTitle("Purple")).toBeInTheDocument();
      expect(screen.getByTitle("Pink")).toBeInTheDocument();
      expect(screen.getByTitle("Red")).toBeInTheDocument();
      expect(screen.getByTitle("Orange")).toBeInTheDocument();
      expect(screen.getByTitle("Yellow")).toBeInTheDocument();
      expect(screen.getByTitle("Green")).toBeInTheDocument();
      expect(screen.getByTitle("Cyan")).toBeInTheDocument();
      expect(screen.getByTitle("Indigo")).toBeInTheDocument();
    });
  });

  // ==========================================================================
  // COLOR SELECTION ONCLICK
  // ==========================================================================

  describe("color selection onClick", () => {
    it("calls setAccentColor when a preset color is clicked", async () => {
      const user = userEvent.setup();
      render(<AccentColorPicker />);

      const tealButton = screen.getByTitle("Jade");
      await user.click(tealButton);

      expect(mockSetAccentColor).toHaveBeenCalledTimes(1);
      expect(mockSetAccentColor).toHaveBeenCalledWith("150 30% 41%");
    });

    it("calls setAccentColor with correct value for each preset", async () => {
      const user = userEvent.setup();
      render(<AccentColorPicker />);

      const blueButton = screen.getByTitle("Blue");
      await user.click(blueButton);

      expect(mockSetAccentColor).toHaveBeenCalledWith("217 91% 60%");
    });

    it("does not call setAccentColor when not premium", async () => {
      mockPremiumThemeContext.isPremium = false;
      const user = userEvent.setup();
      render(<AccentColorPicker />);

      const tealButton = screen.getByTitle("Jade");
      await user.click(tealButton);

      expect(mockSetAccentColor).not.toHaveBeenCalled();
    });

    it("handles multiple color selections correctly", async () => {
      const user = userEvent.setup();
      render(<AccentColorPicker />);

      await user.click(screen.getByTitle("Jade"));
      await user.click(screen.getByTitle("Blue"));
      await user.click(screen.getByTitle("Purple"));

      expect(mockSetAccentColor).toHaveBeenCalledTimes(3);
      expect(mockSetAccentColor).toHaveBeenNthCalledWith(1, "150 30% 41%");
      expect(mockSetAccentColor).toHaveBeenNthCalledWith(2, "217 91% 60%");
      expect(mockSetAccentColor).toHaveBeenNthCalledWith(3, "262 83% 58%");
    });
  });

  // ==========================================================================
  // ACTIVE COLOR INDICATION
  // ==========================================================================

  describe("active color indication", () => {
    it("shows checkmark on selected preset color", () => {
      mockPremiumThemeContext.accentColor = "150 30% 41%"; // Jade

      render(<AccentColorPicker />);

      // The selected button should have a checkmark icon inside
      const tealButton = screen.getByTitle("Jade");
      const checkIcon = tealButton.querySelector('[data-testid="check-icon"]');
      expect(checkIcon).toBeInTheDocument();
    });

    it("does not show checkmark on unselected preset colors", () => {
      mockPremiumThemeContext.accentColor = "150 30% 41%"; // Jade

      render(<AccentColorPicker />);

      // Blue should not have a checkmark
      const blueButton = screen.getByTitle("Blue");
      const checkIcon = blueButton.querySelector('[data-testid="check-icon"]');
      expect(checkIcon).not.toBeInTheDocument();
    });

    it("shows active color indicator with HSL value when color is set", () => {
      mockPremiumThemeContext.accentColor = "217 91% 60%"; // Blue

      render(<AccentColorPicker />);

      // The HSL value should be displayed
      expect(screen.getByText("217 91% 60%")).toBeInTheDocument();
    });

    it("does not show active color indicator when no color is set", () => {
      mockPremiumThemeContext.accentColor = null;

      render(<AccentColorPicker />);

      // No preset HSL value should be visible as text
      accentColorPresets.forEach((preset) => {
        expect(screen.queryByText(preset.value)).not.toBeInTheDocument();
      });
    });

    it("shows color preview dot with the selected color", () => {
      mockPremiumThemeContext.accentColor = "150 30% 41%";

      render(<AccentColorPicker />);

      // There should be a preview dot with the accent color as background
      const hslText = screen.getByText("150 30% 41%");
      const container = hslText.parentElement;
      const colorDot = container?.querySelector("div[style]");
      expect(colorDot).toHaveStyle({ backgroundColor: "hsl(150 30% 41%)" });
    });
  });

  // ==========================================================================
  // CUSTOM COLOR INPUT (HEX/RGB)
  // ==========================================================================

  describe("custom color input", () => {
    it("renders hidden color input inside custom color button", () => {
      render(<AccentColorPicker />);

      const customColorButton = screen.getByTitle("Custom color");
      const colorInput = customColorButton.querySelector('input[type="color"]');
      expect(colorInput).toBeInTheDocument();
    });

    it("color input has default value of #4A8968 (jade)", () => {
      render(<AccentColorPicker />);

      const customColorButton = screen.getByTitle("Custom color");
      const colorInput = customColorButton.querySelector(
        'input[type="color"]',
      ) as HTMLInputElement;
      expect(colorInput.value).toBe("#4a8968");
    });

    it("calls setAccentColor with HSL value when custom color is changed", async () => {
      render(<AccentColorPicker />);

      const customColorButton = screen.getByTitle("Custom color");
      const colorInput = customColorButton.querySelector(
        'input[type="color"]',
      ) as HTMLInputElement;

      // Change the color to red (#ff0000)
      fireEvent.change(colorInput, { target: { value: "#ff0000" } });

      expect(mockSetAccentColor).toHaveBeenCalled();
      // #ff0000 converts to HSL: 0 100% 50%
      expect(mockSetAccentColor).toHaveBeenCalledWith("0 100% 50%");
    });

    it("converts various hex colors to correct HSL values", async () => {
      render(<AccentColorPicker />);

      const customColorButton = screen.getByTitle("Custom color");
      const colorInput = customColorButton.querySelector(
        'input[type="color"]',
      ) as HTMLInputElement;

      // Test pure green #00ff00 -> 120 100% 50%
      fireEvent.change(colorInput, { target: { value: "#00ff00" } });
      expect(mockSetAccentColor).toHaveBeenLastCalledWith("120 100% 50%");

      // Test pure blue #0000ff -> 240 100% 50%
      fireEvent.change(colorInput, { target: { value: "#0000ff" } });
      expect(mockSetAccentColor).toHaveBeenLastCalledWith("240 100% 50%");
    });

    it("handles gray colors correctly (zero saturation)", async () => {
      render(<AccentColorPicker />);

      const customColorButton = screen.getByTitle("Custom color");
      const colorInput = customColorButton.querySelector(
        'input[type="color"]',
      ) as HTMLInputElement;

      // Test gray #808080 -> 0 0% 50% (hue is 0 when saturation is 0)
      fireEvent.change(colorInput, { target: { value: "#808080" } });
      expect(mockSetAccentColor).toHaveBeenLastCalledWith("0 0% 50%");
    });

    it("handles white and black colors", async () => {
      render(<AccentColorPicker />);

      const customColorButton = screen.getByTitle("Custom color");
      const colorInput = customColorButton.querySelector(
        'input[type="color"]',
      ) as HTMLInputElement;

      // Test white #ffffff -> 0 0% 100%
      fireEvent.change(colorInput, { target: { value: "#ffffff" } });
      expect(mockSetAccentColor).toHaveBeenLastCalledWith("0 0% 100%");

      // Test black #000000 -> 0 0% 0%
      fireEvent.change(colorInput, { target: { value: "#000000" } });
      expect(mockSetAccentColor).toHaveBeenLastCalledWith("0 0% 0%");
    });
  });

  // ==========================================================================
  // COLOR PICKER/WHEEL INTERACTION
  // ==========================================================================

  describe("color picker interaction", () => {
    it("clicking custom color button triggers color input click", async () => {
      const user = userEvent.setup();
      render(<AccentColorPicker />);

      const customColorButton = screen.getByTitle("Custom color");
      const colorInput = customColorButton.querySelector(
        'input[type="color"]',
      ) as HTMLInputElement;
      const clickSpy = vi.spyOn(colorInput, "click");

      // The button click should trigger the input's click
      await user.click(customColorButton);

      // The input is inside the button, so clicking the button area should work
      expect(clickSpy).toHaveBeenCalled();
    });

    it("color input is visually hidden but clickable", () => {
      render(<AccentColorPicker />);

      const customColorButton = screen.getByTitle("Custom color");
      const colorInput = customColorButton.querySelector('input[type="color"]');

      expect(colorInput).toHaveClass("opacity-0");
      expect(colorInput).toHaveClass("cursor-pointer");
    });

    it("custom color button shows rainbow gradient", () => {
      render(<AccentColorPicker />);

      const customColorButton = screen.getByTitle("Custom color");
      const gradientDiv = customColorButton.querySelector(
        'div[style*="conic-gradient"]',
      );

      expect(gradientDiv).toBeInTheDocument();
    });
  });

  // ==========================================================================
  // ONCHANGE CALLBACK
  // ==========================================================================

  describe("onChange callback", () => {
    it("setAccentColor is called with HSL string format", async () => {
      const user = userEvent.setup();
      render(<AccentColorPicker />);

      await user.click(screen.getByTitle("Purple"));

      // Should be called with HSL format (space-separated)
      expect(mockSetAccentColor).toHaveBeenCalledWith("262 83% 58%");
    });

    it("setAccentColor callback receives correct preset values", async () => {
      const user = userEvent.setup();
      render(<AccentColorPicker />);

      // Test all presets
      for (const preset of accentColorPresets) {
        mockSetAccentColor.mockClear();
        await user.click(screen.getByTitle(preset.name));
        expect(mockSetAccentColor).toHaveBeenCalledWith(preset.value);
      }
    });
  });

  // ==========================================================================
  // RESET TO DEFAULT
  // ==========================================================================

  describe("reset to default", () => {
    it("renders reset button when accent color is set", () => {
      mockPremiumThemeContext.accentColor = "150 30% 41%";

      render(<AccentColorPicker />);

      expect(screen.getByText("Reset")).toBeInTheDocument();
    });

    it("does not render reset button when no accent color is set", () => {
      mockPremiumThemeContext.accentColor = null;

      render(<AccentColorPicker />);

      expect(screen.queryByText("Reset")).not.toBeInTheDocument();
    });

    it("calls setAccentColor with null when reset is clicked", async () => {
      mockPremiumThemeContext.accentColor = "150 30% 41%";
      const user = userEvent.setup();

      render(<AccentColorPicker />);

      const resetButton = screen.getByText("Reset");
      await user.click(resetButton);

      expect(mockSetAccentColor).toHaveBeenCalledWith(null);
    });

    it("reset button has correct styling classes", () => {
      mockPremiumThemeContext.accentColor = "150 30% 41%";

      render(<AccentColorPicker />);

      const resetButton = screen.getByText("Reset");
      expect(resetButton).toHaveClass("text-[10px]");
      expect(resetButton).toHaveClass("text-muted-foreground");
    });
  });

  // ==========================================================================
  // PREMIUM FEATURE GATE
  // ==========================================================================

  describe("premium feature gate", () => {
    it("shows Pro badge when user is not premium", () => {
      mockPremiumThemeContext.isPremium = false;

      render(<AccentColorPicker />);

      expect(screen.getByText("Pro")).toBeInTheDocument();
    });

    it("does not show Pro badge when user is premium", () => {
      mockPremiumThemeContext.isPremium = true;

      render(<AccentColorPicker />);

      expect(screen.queryByText("Pro")).not.toBeInTheDocument();
    });

    it("disables preset color buttons when not premium", () => {
      mockPremiumThemeContext.isPremium = false;

      render(<AccentColorPicker />);

      const tealButton = screen.getByTitle("Jade");
      expect(tealButton).toBeDisabled();
    });

    it("enables preset color buttons when premium", () => {
      mockPremiumThemeContext.isPremium = true;

      render(<AccentColorPicker />);

      const tealButton = screen.getByTitle("Jade");
      expect(tealButton).not.toBeDisabled();
    });

    it("shows lock icon on preset colors when not premium", () => {
      mockPremiumThemeContext.isPremium = false;

      render(<AccentColorPicker />);

      // Lock icons should be present in non-premium mode
      const lockIcons = screen.getAllByTestId("lock-icon");
      expect(lockIcons.length).toBe(accentColorPresets.length);
    });

    it("does not show lock icon on preset colors when premium", () => {
      mockPremiumThemeContext.isPremium = true;

      render(<AccentColorPicker />);

      expect(screen.queryByTestId("lock-icon")).not.toBeInTheDocument();
    });

    it("applies opacity and cursor-not-allowed styles when not premium", () => {
      mockPremiumThemeContext.isPremium = false;

      render(<AccentColorPicker />);

      const tealButton = screen.getByTitle("Jade");
      expect(tealButton).toHaveClass("opacity-60");
      expect(tealButton).toHaveClass("cursor-not-allowed");
    });

    it("does not apply disabled styles when premium", () => {
      mockPremiumThemeContext.isPremium = true;

      render(<AccentColorPicker />);

      const tealButton = screen.getByTitle("Jade");
      expect(tealButton).not.toHaveClass("cursor-not-allowed");
    });

    it("hides custom color picker when not premium", () => {
      mockPremiumThemeContext.isPremium = false;

      render(<AccentColorPicker />);

      expect(screen.queryByTitle("Custom color")).not.toBeInTheDocument();
    });
  });

  // ==========================================================================
  // ACCESSIBILITY
  // ==========================================================================

  describe("accessibility", () => {
    it("color buttons have accessible names via title attribute", () => {
      render(<AccentColorPicker />);

      accentColorPresets.forEach((preset) => {
        const button = screen.getByTitle(preset.name);
        expect(button).toBeInTheDocument();
      });
    });

    it("custom color button has accessible name", () => {
      render(<AccentColorPicker />);

      const customButton = screen.getByTitle("Custom color");
      expect(customButton).toBeInTheDocument();
    });

    it("all color buttons are keyboard accessible", async () => {
      const user = userEvent.setup();
      render(<AccentColorPicker />);

      // Tab to first color button
      await user.tab();
      expect(screen.getByTitle("Jade")).toHaveFocus();

      // Tab through colors
      await user.tab();
      expect(screen.getByTitle("Blue")).toHaveFocus();
    });

    it("color buttons can be activated with Enter key", async () => {
      const user = userEvent.setup();
      render(<AccentColorPicker />);

      const tealButton = screen.getByTitle("Jade");
      tealButton.focus();
      await user.keyboard("{Enter}");

      expect(mockSetAccentColor).toHaveBeenCalledWith("150 30% 41%");
    });

    it("color buttons can be activated with Space key", async () => {
      const user = userEvent.setup();
      render(<AccentColorPicker />);

      const blueButton = screen.getByTitle("Blue");
      blueButton.focus();
      await user.keyboard(" ");

      expect(mockSetAccentColor).toHaveBeenCalledWith("217 91% 60%");
    });

    it("disabled buttons are not focusable", () => {
      mockPremiumThemeContext.isPremium = false;
      render(<AccentColorPicker />);

      // When buttons are disabled, they should not receive focus via tab
      const tealButton = screen.getByTitle("Jade");
      expect(tealButton).toBeDisabled();
    });

    it("displays descriptive text for the feature", () => {
      render(<AccentColorPicker />);

      expect(
        screen.getByText("Personalize buttons and highlights"),
      ).toBeInTheDocument();
    });

    it("has appropriate text size for readability", () => {
      render(<AccentColorPicker />);

      const title = screen.getByText("Accent Color");
      expect(title).toHaveClass("text-sm");
      expect(title).toHaveClass("font-medium");
    });
  });

  // ==========================================================================
  // COLOR CONTRAST VALIDATION
  // ==========================================================================

  describe("color contrast validation", () => {
    it("uses dark checkmark icon on light colors (Yellow)", () => {
      // Yellow (#eab308) is a light color, should use dark checkmark
      mockPremiumThemeContext.accentColor = "48 96% 53%"; // Yellow

      render(<AccentColorPicker />);

      const yellowButton = screen.getByTitle("Yellow");
      const checkIcon = yellowButton.querySelector(
        '[data-testid="check-icon"]',
      );
      expect(checkIcon).toHaveClass("text-gray-800");
    });

    it("uses light checkmark icon on dark colors (Blue)", () => {
      // Blue (#3b82f6) is a darker color, should use white checkmark
      mockPremiumThemeContext.accentColor = "217 91% 60%"; // Blue

      render(<AccentColorPicker />);

      const blueButton = screen.getByTitle("Blue");
      const checkIcon = blueButton.querySelector('[data-testid="check-icon"]');
      expect(checkIcon).toHaveClass("text-white");
    });

    it("uses light checkmark icon on Purple", () => {
      mockPremiumThemeContext.accentColor = "262 83% 58%"; // Purple

      render(<AccentColorPicker />);

      const purpleButton = screen.getByTitle("Purple");
      const checkIcon = purpleButton.querySelector(
        '[data-testid="check-icon"]',
      );
      expect(checkIcon).toHaveClass("text-white");
    });

    it("uses appropriate contrast checkmark on Cyan based on luminance", () => {
      mockPremiumThemeContext.accentColor = "186 94% 41%"; // Cyan

      render(<AccentColorPicker />);

      const cyanButton = screen.getByTitle("Cyan");
      const checkIcon = cyanButton.querySelector('[data-testid="check-icon"]');
      // Cyan (#06b6d4) has RGB values (6, 182, 212)
      // Luminance = (0.299*6 + 0.587*182 + 0.114*212) / 255 = 0.52
      // Since luminance > 0.5, it's considered a light color
      expect(checkIcon).toHaveClass("text-gray-800");
    });

    it("Pro badge has appropriate contrast colors", () => {
      mockPremiumThemeContext.isPremium = false;

      render(<AccentColorPicker />);

      const proBadge = screen.getByText("Pro");
      expect(proBadge).toHaveClass("text-amber-600");
      expect(proBadge).toHaveClass("bg-amber-100");
    });
  });

  // ==========================================================================
  // EDGE CASES
  // ==========================================================================

  describe("edge cases", () => {
    it("handles rapid color selection without errors", async () => {
      const user = userEvent.setup();
      render(<AccentColorPicker />);

      // Rapid clicks on different colors
      await user.click(screen.getByTitle("Jade"));
      await user.click(screen.getByTitle("Blue"));
      await user.click(screen.getByTitle("Purple"));
      await user.click(screen.getByTitle("Pink"));
      await user.click(screen.getByTitle("Red"));

      expect(mockSetAccentColor).toHaveBeenCalledTimes(5);
    });

    it("handles clicking the same color multiple times", async () => {
      const user = userEvent.setup();
      render(<AccentColorPicker />);

      await user.click(screen.getByTitle("Jade"));
      await user.click(screen.getByTitle("Jade"));
      await user.click(screen.getByTitle("Jade"));

      expect(mockSetAccentColor).toHaveBeenCalledTimes(3);
      expect(mockSetAccentColor).toHaveBeenCalledWith("150 30% 41%");
    });

    it("handles toggling premium status", async () => {
      const { rerender } = render(<AccentColorPicker />);

      // Initially premium
      expect(screen.queryByText("Pro")).not.toBeInTheDocument();
      expect(screen.getByTitle("Custom color")).toBeInTheDocument();

      // Change to non-premium
      mockPremiumThemeContext.isPremium = false;
      rerender(<AccentColorPicker />);

      expect(screen.getByText("Pro")).toBeInTheDocument();
      expect(screen.queryByTitle("Custom color")).not.toBeInTheDocument();
    });

    it("updates UI when accent color changes externally", () => {
      const { rerender } = render(<AccentColorPicker />);

      // Initially no color selected
      expect(screen.queryByText("Reset")).not.toBeInTheDocument();

      // External update to accent color
      mockPremiumThemeContext.accentColor = "150 30% 41%";
      rerender(<AccentColorPicker />);

      expect(screen.getByText("Reset")).toBeInTheDocument();
      expect(screen.getByText("150 30% 41%")).toBeInTheDocument();
    });

    it("handles color input with unusual values", async () => {
      render(<AccentColorPicker />);

      const customColorButton = screen.getByTitle("Custom color");
      const colorInput = customColorButton.querySelector(
        'input[type="color"]',
      ) as HTMLInputElement;

      // Test edge case colors
      fireEvent.change(colorInput, { target: { value: "#123456" } });
      expect(mockSetAccentColor).toHaveBeenCalled();
    });
  });

  // ==========================================================================
  // STATE MANAGEMENT
  // ==========================================================================

  describe("state management", () => {
    it("reflects accentColor from context", () => {
      mockPremiumThemeContext.accentColor = "262 83% 58%"; // Purple

      render(<AccentColorPicker />);

      // Should show the HSL value and have checkmark on purple
      expect(screen.getByText("262 83% 58%")).toBeInTheDocument();
    });

    it("correctly identifies selected color from context", () => {
      mockPremiumThemeContext.accentColor = "330 81% 60%"; // Pink

      render(<AccentColorPicker />);

      const pinkButton = screen.getByTitle("Pink");
      const checkIcon = pinkButton.querySelector('[data-testid="check-icon"]');
      expect(checkIcon).toBeInTheDocument();
    });

    it("handles null accentColor correctly", () => {
      mockPremiumThemeContext.accentColor = null;

      render(<AccentColorPicker />);

      // No checkmarks should be visible
      expect(screen.queryByTestId("check-icon")).not.toBeInTheDocument();
      // No reset button
      expect(screen.queryByText("Reset")).not.toBeInTheDocument();
    });

    it("maintains custom color input state independently", async () => {
      render(<AccentColorPicker />);

      const customColorButton = screen.getByTitle("Custom color");
      const colorInput = customColorButton.querySelector(
        'input[type="color"]',
      ) as HTMLInputElement;

      // Change custom color
      fireEvent.change(colorInput, { target: { value: "#ff5733" } });

      // The input should update its value
      expect(colorInput.value).toBe("#ff5733");
    });
  });
});
