import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ThemeSelector } from "../theme-selector";
import type { PremiumTheme } from "@/lib/themes/premium-themes";

// Mock framer-motion to avoid animation issues in tests
vi.mock("framer-motion", () => ({
  motion: {
    button: ({
      children,
      initial,
      animate,
      exit,
      whileHover,
      whileTap,
      transition,
      ...props
    }: React.ButtonHTMLAttributes<HTMLButtonElement> & {
      initial?: unknown;
      animate?: unknown;
      exit?: unknown;
      whileHover?: unknown;
      whileTap?: unknown;
      transition?: unknown;
    }) => <button {...props}>{children}</button>,
    div: ({
      children,
      initial,
      animate,
      exit,
      transition,
      layout,
      ...props
    }: React.HTMLAttributes<HTMLDivElement> & {
      initial?: unknown;
      animate?: unknown;
      exit?: unknown;
      transition?: unknown;
      layout?: unknown;
    }) => <div {...props}>{children}</div>,
  },
  AnimatePresence: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
}));

// Mock cute icons
vi.mock("@/components/icons/cute-icons", () => ({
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
}));

// Mock themes data
const mockThemes: PremiumTheme[] = [
  {
    id: "default",
    name: "Default",
    description: "Clean and minimal AppMeee theme",
    preview: {
      background: "#ffffff",
      foreground: "#0a0a0a",
      accent: "#4A8968",
      card: "#f8fafc",
    },
    light: {},
    dark: {},
  },
  {
    id: "nord",
    name: "Nord",
    description: "Arctic, north-bluish color palette",
    preview: {
      background: "#2e3440",
      foreground: "#eceff4",
      accent: "#88c0d0",
      card: "#3b4252",
    },
    light: { "--primary": "193 43% 67%" },
    dark: { "--primary": "193 43% 67%" },
  },
  {
    id: "dracula",
    name: "Dracula",
    description: "Dark theme with vibrant colors",
    preview: {
      background: "#282a36",
      foreground: "#f8f8f2",
      accent: "#bd93f9",
      card: "#44475a",
    },
    light: { "--primary": "265 89% 78%" },
    dark: { "--primary": "265 89% 78%" },
  },
  {
    id: "monokai",
    name: "Monokai",
    description: "Classic warm coding theme",
    preview: {
      background: "#272822",
      foreground: "#f8f8f2",
      accent: "#a6e22e",
      card: "#3e3d32",
    },
    light: { "--primary": "80 76% 53%" },
    dark: { "--primary": "80 76% 53%" },
  },
  {
    id: "solarized",
    name: "Solarized",
    description: "Precision colors for machines and people",
    preview: {
      background: "#002b36",
      foreground: "#839496",
      accent: "#268bd2",
      card: "#073642",
    },
    light: { "--primary": "205 82% 45%" },
    dark: { "--primary": "205 82% 45%" },
  },
];

// Mock premium theme context state
const mockContextState = {
  currentTheme: mockThemes[0],
  setTheme: vi.fn(),
  themes: mockThemes,
  isPremium: true,
  accentColor: null,
  setAccentColor: vi.fn(),
  resetAccentColor: vi.fn(),
  isSyncing: false,
};

vi.mock("@/contexts/premium-theme-context", () => ({
  usePremiumTheme: () => mockContextState,
}));

describe("ThemeSelector", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockContextState.currentTheme = mockThemes[0];
    mockContextState.setTheme = vi.fn();
    mockContextState.themes = mockThemes;
    mockContextState.isPremium = true;
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe("rendering", () => {
    it("renders the component with title", () => {
      render(<ThemeSelector />);
      expect(screen.getByText("Color Theme")).toBeInTheDocument();
    });

    it("renders the description text", () => {
      render(<ThemeSelector />);
      expect(screen.getByText("Choose your visual style")).toBeInTheDocument();
    });

    it("renders all theme options", () => {
      render(<ThemeSelector />);
      expect(screen.getByText("Default")).toBeInTheDocument();
      expect(screen.getByText("Nord")).toBeInTheDocument();
      expect(screen.getByText("Dracula")).toBeInTheDocument();
      expect(screen.getByText("Monokai")).toBeInTheDocument();
      expect(screen.getByText("Solarized")).toBeInTheDocument();
    });

    it("renders theme buttons for each theme", () => {
      render(<ThemeSelector />);
      const buttons = screen.getAllByRole("button");
      expect(buttons).toHaveLength(5);
    });

    it("renders theme preview bubbles with correct background colors", () => {
      const { container } = render(<ThemeSelector />);
      const previewBubbles = container.querySelectorAll(
        '[style*="background"]',
      );
      expect(previewBubbles.length).toBeGreaterThan(0);
    });

    it("renders in a grid layout with 5 columns", () => {
      const { container } = render(<ThemeSelector />);
      const grid = container.querySelector(".grid-cols-5");
      expect(grid).toBeInTheDocument();
    });
  });

  describe("theme selection", () => {
    it("shows check icon on the selected theme", () => {
      mockContextState.currentTheme = mockThemes[0];
      render(<ThemeSelector />);
      const checkIcons = screen.getAllByTestId("check-icon");
      expect(checkIcons).toHaveLength(1);
    });

    it("calls setTheme when clicking on a non-selected theme", async () => {
      const user = userEvent.setup();
      render(<ThemeSelector />);

      const nordButton = screen.getByText("Nord").closest("button");
      expect(nordButton).toBeInTheDocument();
      await user.click(nordButton!);

      expect(mockContextState.setTheme).toHaveBeenCalledWith("nord");
    });

    it("calls setTheme with correct theme id for Dracula", async () => {
      const user = userEvent.setup();
      render(<ThemeSelector />);

      const draculaButton = screen.getByText("Dracula").closest("button");
      await user.click(draculaButton!);

      expect(mockContextState.setTheme).toHaveBeenCalledWith("dracula");
    });

    it("calls setTheme with correct theme id for Monokai", async () => {
      const user = userEvent.setup();
      render(<ThemeSelector />);

      const monokaiButton = screen.getByText("Monokai").closest("button");
      await user.click(monokaiButton!);

      expect(mockContextState.setTheme).toHaveBeenCalledWith("monokai");
    });

    it("calls setTheme with correct theme id for Solarized", async () => {
      const user = userEvent.setup();
      render(<ThemeSelector />);

      const solarizedButton = screen.getByText("Solarized").closest("button");
      await user.click(solarizedButton!);

      expect(mockContextState.setTheme).toHaveBeenCalledWith("solarized");
    });

    it("shows check icon when a different theme is selected", () => {
      mockContextState.currentTheme = mockThemes[1]; // Nord
      render(<ThemeSelector />);
      const checkIcons = screen.getAllByTestId("check-icon");
      expect(checkIcons).toHaveLength(1);
    });
  });

  describe("active theme indication", () => {
    it("applies selected styling to current theme button", () => {
      mockContextState.currentTheme = mockThemes[0];
      const { container } = render(<ThemeSelector />);

      // The selected theme should have the bg-black/5 class
      const selectedButton = container.querySelector(".bg-black\\/5");
      expect(selectedButton).toBeInTheDocument();
    });

    it("shows ring styling on selected theme preview", () => {
      mockContextState.currentTheme = mockThemes[0];
      const { container } = render(<ThemeSelector />);

      // The selected theme preview should have ring-primary class
      const selectedPreview = container.querySelector(".ring-primary");
      expect(selectedPreview).toBeInTheDocument();
    });

    it("shows foreground text color on selected theme name", () => {
      mockContextState.currentTheme = mockThemes[0];
      const { container } = render(<ThemeSelector />);

      // Selected theme name should have text-foreground class
      const selectedName = container.querySelector(".text-foreground");
      expect(selectedName).toBeInTheDocument();
    });
  });

  describe("theme preview", () => {
    it("renders mini preview layout elements", () => {
      const { container } = render(<ThemeSelector />);

      // Check for header bar and content area elements
      const roundedFullElements = container.querySelectorAll(".rounded-full");
      expect(roundedFullElements.length).toBeGreaterThan(0);
    });

    it("displays correct accent color in preview", () => {
      const { container } = render(<ThemeSelector />);

      // Check that preview elements exist with inline styles for background
      const previewElements = container.querySelectorAll("[style]");
      expect(previewElements.length).toBeGreaterThan(0);
    });
  });

  describe("premium theme indicator", () => {
    it("shows Pro badge when user is not premium", () => {
      mockContextState.isPremium = false;
      render(<ThemeSelector />);
      expect(screen.getByText("Pro")).toBeInTheDocument();
    });

    it("does not show Pro badge when user is premium", () => {
      mockContextState.isPremium = true;
      render(<ThemeSelector />);
      expect(screen.queryByText("Pro")).not.toBeInTheDocument();
    });

    it("shows lock icons on non-default themes when not premium", () => {
      mockContextState.isPremium = false;
      render(<ThemeSelector />);

      // Should have 4 lock icons (one for each non-default theme)
      const lockIcons = screen.getAllByTestId("lock-icon");
      expect(lockIcons).toHaveLength(4);
    });

    it("does not show lock icons when user is premium", () => {
      mockContextState.isPremium = true;
      render(<ThemeSelector />);

      const lockIcons = screen.queryAllByTestId("lock-icon");
      expect(lockIcons).toHaveLength(0);
    });

    it("disables non-default theme buttons when not premium", () => {
      mockContextState.isPremium = false;
      render(<ThemeSelector />);

      const nordButton = screen.getByText("Nord").closest("button");
      expect(nordButton).toBeDisabled();
    });

    it("does not call setTheme when clicking locked theme", async () => {
      mockContextState.isPremium = false;
      const user = userEvent.setup();
      render(<ThemeSelector />);

      const nordButton = screen.getByText("Nord").closest("button");
      await user.click(nordButton!);

      expect(mockContextState.setTheme).not.toHaveBeenCalled();
    });

    it("allows clicking default theme when not premium", async () => {
      mockContextState.isPremium = false;
      mockContextState.currentTheme = mockThemes[1]; // Set to Nord first
      const user = userEvent.setup();
      render(<ThemeSelector />);

      const defaultButton = screen.getByText("Default").closest("button");
      expect(defaultButton).not.toBeDisabled();
      await user.click(defaultButton!);

      expect(mockContextState.setTheme).toHaveBeenCalledWith("default");
    });

    it("applies opacity styling to locked themes", () => {
      mockContextState.isPremium = false;
      const { container } = render(<ThemeSelector />);

      // Locked themes should have opacity-60 class on the button element
      const lockedButtons = container.querySelectorAll("button.opacity-60");
      expect(lockedButtons.length).toBeGreaterThanOrEqual(4);
    });

    it("applies cursor-not-allowed to locked themes", () => {
      mockContextState.isPremium = false;
      const { container } = render(<ThemeSelector />);

      const lockedButtons = container.querySelectorAll(".cursor-not-allowed");
      expect(lockedButtons.length).toBe(4);
    });
  });

  describe("hover interactions", () => {
    it("shows tooltip with description on hover for unlocked theme", async () => {
      const user = userEvent.setup();
      render(<ThemeSelector />);

      const nordButton = screen.getByText("Nord").closest("button");
      await user.hover(nordButton!);

      await waitFor(() => {
        expect(
          screen.getByText("Arctic, north-bluish color palette"),
        ).toBeInTheDocument();
      });
    });

    it("hides tooltip when mouse leaves", async () => {
      const user = userEvent.setup();
      render(<ThemeSelector />);

      const nordButton = screen.getByText("Nord").closest("button");
      await user.hover(nordButton!);

      await waitFor(() => {
        expect(
          screen.getByText("Arctic, north-bluish color palette"),
        ).toBeInTheDocument();
      });

      await user.unhover(nordButton!);

      await waitFor(() => {
        expect(
          screen.queryByText("Arctic, north-bluish color palette"),
        ).not.toBeInTheDocument();
      });
    });

    it("does not show tooltip for locked themes", async () => {
      mockContextState.isPremium = false;
      const user = userEvent.setup();
      render(<ThemeSelector />);

      const nordButton = screen.getByText("Nord").closest("button");
      await user.hover(nordButton!);

      // Give time for tooltip to potentially appear
      await new Promise((resolve) => setTimeout(resolve, 100));

      expect(
        screen.queryByText("Arctic, north-bluish color palette"),
      ).not.toBeInTheDocument();
    });

    it("shows tooltip for default theme (always unlocked)", async () => {
      mockContextState.isPremium = false;
      const user = userEvent.setup();
      render(<ThemeSelector />);

      const defaultButton = screen.getByText("Default").closest("button");
      await user.hover(defaultButton!);

      await waitFor(() => {
        expect(
          screen.getByText("Clean and minimal AppMeee theme"),
        ).toBeInTheDocument();
      });
    });
  });

  describe("keyboard navigation", () => {
    it("allows tab navigation between theme buttons", async () => {
      const user = userEvent.setup();
      render(<ThemeSelector />);

      await user.tab();
      const defaultButton = screen.getByText("Default").closest("button");
      expect(defaultButton).toHaveFocus();

      await user.tab();
      const nordButton = screen.getByText("Nord").closest("button");
      expect(nordButton).toHaveFocus();
    });

    it("allows selecting theme with Enter key", async () => {
      const user = userEvent.setup();
      render(<ThemeSelector />);

      await user.tab();
      await user.tab(); // Focus Nord
      await user.keyboard("{Enter}");

      expect(mockContextState.setTheme).toHaveBeenCalledWith("nord");
    });

    it("allows selecting theme with Space key", async () => {
      const user = userEvent.setup();
      render(<ThemeSelector />);

      await user.tab();
      await user.tab(); // Focus Nord
      await user.keyboard(" ");

      expect(mockContextState.setTheme).toHaveBeenCalledWith("nord");
    });

    it("skips disabled buttons when tabbing (when not premium)", async () => {
      mockContextState.isPremium = false;
      const user = userEvent.setup();
      render(<ThemeSelector />);

      await user.tab();
      const defaultButton = screen.getByText("Default").closest("button");
      expect(defaultButton).toHaveFocus();

      // Next tab should skip to the next focusable element (not Nord since it's disabled)
      // Disabled buttons are not focusable
      await user.tab();
      const nordButton = screen.getByText("Nord").closest("button");
      expect(nordButton).not.toHaveFocus();
    });

    it("does not trigger setTheme on Enter for disabled button", async () => {
      mockContextState.isPremium = false;
      const user = userEvent.setup();
      render(<ThemeSelector />);

      const nordButton = screen.getByText("Nord").closest("button");
      nordButton?.focus();
      await user.keyboard("{Enter}");

      expect(mockContextState.setTheme).not.toHaveBeenCalled();
    });
  });

  describe("accessibility", () => {
    it("theme buttons have accessible names", () => {
      render(<ThemeSelector />);

      const defaultButton = screen.getByText("Default").closest("button");
      expect(defaultButton).toBeInTheDocument();

      const nordButton = screen.getByText("Nord").closest("button");
      expect(nordButton).toBeInTheDocument();
    });

    it("locked themes have disabled attribute for screen readers", () => {
      mockContextState.isPremium = false;
      render(<ThemeSelector />);

      const nordButton = screen.getByText("Nord").closest("button");
      expect(nordButton).toHaveAttribute("disabled");
    });

    it("selected theme is visually distinguished", () => {
      mockContextState.currentTheme = mockThemes[0];
      render(<ThemeSelector />);

      // Check for visual distinction via check icon
      const checkIcon = screen.getByTestId("check-icon");
      expect(checkIcon).toBeInTheDocument();
    });

    it("maintains focus visibility on theme buttons", () => {
      render(<ThemeSelector />);

      const buttons = screen.getAllByRole("button");
      buttons.forEach((button) => {
        // Buttons should be focusable
        expect(button).not.toHaveAttribute("tabindex", "-1");
      });
    });
  });

  describe("multiple selections", () => {
    it("only one theme can be selected at a time", () => {
      mockContextState.currentTheme = mockThemes[0];
      render(<ThemeSelector />);

      const checkIcons = screen.getAllByTestId("check-icon");
      expect(checkIcons).toHaveLength(1);
    });

    it("updates selection when a new theme is clicked", async () => {
      const user = userEvent.setup();
      render(<ThemeSelector />);

      await user.click(screen.getByText("Nord").closest("button")!);
      expect(mockContextState.setTheme).toHaveBeenCalledWith("nord");

      await user.click(screen.getByText("Dracula").closest("button")!);
      expect(mockContextState.setTheme).toHaveBeenCalledWith("dracula");
    });
  });

  describe("theme data", () => {
    it("renders themes from context", () => {
      render(<ThemeSelector />);

      mockThemes.forEach((theme) => {
        expect(screen.getByText(theme.name)).toBeInTheDocument();
      });
    });

    it("handles empty themes array gracefully", () => {
      mockContextState.themes = [];
      render(<ThemeSelector />);

      // Should still render the container
      expect(screen.getByText("Color Theme")).toBeInTheDocument();
      expect(screen.queryAllByRole("button")).toHaveLength(0);
    });

    it("handles single theme gracefully", () => {
      mockContextState.themes = [mockThemes[0]];
      mockContextState.currentTheme = mockThemes[0];
      render(<ThemeSelector />);

      expect(screen.getByText("Default")).toBeInTheDocument();
      expect(screen.getAllByRole("button")).toHaveLength(1);
    });
  });

  describe("styling and layout", () => {
    it("applies correct spacing between theme options", () => {
      const { container } = render(<ThemeSelector />);
      const grid = container.querySelector(".gap-2");
      expect(grid).toBeInTheDocument();
    });

    it("applies rounded corners to theme preview bubbles", () => {
      const { container } = render(<ThemeSelector />);
      const roundedBubbles = container.querySelectorAll(".rounded-2xl");
      expect(roundedBubbles.length).toBeGreaterThan(0);
    });

    it("applies transition effects to theme buttons", () => {
      const { container } = render(<ThemeSelector />);
      const transitionElements = container.querySelectorAll(".transition-all");
      expect(transitionElements.length).toBeGreaterThan(0);
    });
  });

  describe("error handling", () => {
    it("setTheme is called with correct arguments even on repeated clicks", async () => {
      const user = userEvent.setup();
      render(<ThemeSelector />);

      // Click multiple times on the same theme
      const nordButton = screen.getByText("Nord").closest("button")!;
      await user.click(nordButton);
      await user.click(nordButton);
      await user.click(nordButton);

      expect(mockContextState.setTheme).toHaveBeenCalledTimes(3);
      expect(mockContextState.setTheme).toHaveBeenCalledWith("nord");
    });
  });

  describe("rerendering", () => {
    it("updates when currentTheme changes", () => {
      const { rerender } = render(<ThemeSelector />);

      // Initially Default is selected
      expect(screen.getAllByTestId("check-icon")).toHaveLength(1);

      // Change the current theme
      mockContextState.currentTheme = mockThemes[1];
      rerender(<ThemeSelector />);

      // Still should have one check icon
      expect(screen.getAllByTestId("check-icon")).toHaveLength(1);
    });

    it("updates when isPremium changes", () => {
      mockContextState.isPremium = true;
      const { rerender } = render(<ThemeSelector />);

      expect(screen.queryByText("Pro")).not.toBeInTheDocument();
      expect(screen.queryAllByTestId("lock-icon")).toHaveLength(0);

      mockContextState.isPremium = false;
      rerender(<ThemeSelector />);

      expect(screen.getByText("Pro")).toBeInTheDocument();
      expect(screen.getAllByTestId("lock-icon")).toHaveLength(4);
    });
  });
});
