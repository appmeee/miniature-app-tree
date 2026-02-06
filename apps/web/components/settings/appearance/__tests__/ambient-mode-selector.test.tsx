import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AmbientModeSelector } from "../ambient-mode-selector";
import type { AmbientMode } from "@/contexts/ambient-mode-context";

// ============================================================================
// MOCK SETUP
// ============================================================================

// Mock framer-motion to avoid animation issues in tests
vi.mock("framer-motion", () => ({
  motion: {
    button: ({
      children,
      onClick,
      className,
      whileHover,
      whileTap,
      ...props
    }: React.ComponentProps<"button"> & {
      whileHover?: unknown;
      whileTap?: unknown;
    }) => (
      <button onClick={onClick} className={className} {...props}>
        {children}
      </button>
    ),
    div: ({
      children,
      className,
      layoutId,
      initial,
      animate,
      transition,
      ...props
    }: React.ComponentProps<"div"> & {
      layoutId?: string;
      initial?: unknown;
      animate?: unknown;
      transition?: unknown;
    }) => (
      <div className={className} data-layout-id={layoutId} {...props}>
        {children}
      </div>
    ),
    p: ({
      children,
      className,
      initial,
      animate,
      ...props
    }: React.ComponentProps<"p"> & {
      initial?: unknown;
      animate?: unknown;
    }) => (
      <p className={className} {...props}>
        {children}
      </p>
    ),
  },
  AnimatePresence: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
}));

// Mock the ambient mode context
const mockSetMode = vi.fn();
const mockContextState = {
  mode: "flow" as AmbientMode,
  setMode: mockSetMode,
  cycleMode: vi.fn(),
};

vi.mock("@/contexts/ambient-mode-context", () => ({
  useAmbientMode: () => mockContextState,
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
}));

// Mock cn utility
vi.mock("@/lib/utils", () => ({
  cn: (...classes: (string | boolean | undefined)[]) =>
    classes.filter(Boolean).join(" "),
}));

// ============================================================================
// TEST HELPERS
// ============================================================================

function resetMockContext() {
  mockContextState.mode = "flow";
  mockSetMode.mockClear();
}

// ============================================================================
// TESTS
// ============================================================================

describe("AmbientModeSelector", () => {
  beforeEach(() => {
    resetMockContext();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  // ==========================================================================
  // COMPONENT RENDERING
  // ==========================================================================

  describe("component rendering", () => {
    it("renders the component with title", () => {
      render(<AmbientModeSelector />);
      expect(screen.getByText("Workspace Mode")).toBeInTheDocument();
    });

    it("renders the description text", () => {
      render(<AmbientModeSelector />);
      expect(
        screen.getByText("Choose your visual environment"),
      ).toBeInTheDocument();
    });

    it("renders all three mode buttons", () => {
      render(<AmbientModeSelector />);
      const buttons = screen.getAllByRole("button");
      expect(buttons).toHaveLength(3);
    });

    it("renders within a bubble pill container", () => {
      const { container } = render(<AmbientModeSelector />);
      const pillContainer = container.querySelector(".rounded-2xl");
      expect(pillContainer).toBeInTheDocument();
    });

    it("applies backdrop blur to the pill container", () => {
      const { container } = render(<AmbientModeSelector />);
      const pillContainer = container.querySelector(".backdrop-blur-sm");
      expect(pillContainer).toBeInTheDocument();
    });
  });

  // ==========================================================================
  // MODE OPTIONS DISPLAY
  // ==========================================================================

  describe("mode options display", () => {
    it("renders Focus mode option", () => {
      render(<AmbientModeSelector />);
      expect(screen.getByText("Focus")).toBeInTheDocument();
    });

    it("renders Flow mode option", () => {
      render(<AmbientModeSelector />);
      expect(screen.getByText("Flow")).toBeInTheDocument();
    });

    it("renders Zen mode option", () => {
      render(<AmbientModeSelector />);
      expect(screen.getByText("Zen")).toBeInTheDocument();
    });

    it("renders mode names in correct order (Focus, Flow, Zen)", () => {
      render(<AmbientModeSelector />);
      const buttons = screen.getAllByRole("button");

      expect(buttons[0]).toHaveTextContent("Focus");
      expect(buttons[1]).toHaveTextContent("Flow");
      expect(buttons[2]).toHaveTextContent("Zen");
    });

    it("renders mode buttons with minimum width styling", () => {
      const { container } = render(<AmbientModeSelector />);
      const buttonsWithMinWidth =
        container.querySelectorAll(".min-w-\\[72px\\]");
      expect(buttonsWithMinWidth).toHaveLength(3);
    });
  });

  // ==========================================================================
  // CURRENT MODE INDICATION
  // ==========================================================================

  describe("current mode indication", () => {
    it("shows animated background pill on selected mode (Flow)", () => {
      mockContextState.mode = "flow";
      const { container } = render(<AmbientModeSelector />);

      // The selected mode should have the animated background indicator
      const indicator = container.querySelector(
        '[data-layout-id="ambientModeIndicator"]',
      );
      expect(indicator).toBeInTheDocument();
    });

    it("shows animated background pill on Focus when selected", () => {
      mockContextState.mode = "focus";
      const { container } = render(<AmbientModeSelector />);

      const indicator = container.querySelector(
        '[data-layout-id="ambientModeIndicator"]',
      );
      expect(indicator).toBeInTheDocument();
    });

    it("shows animated background pill on Zen when selected", () => {
      mockContextState.mode = "zen";
      const { container } = render(<AmbientModeSelector />);

      const indicator = container.querySelector(
        '[data-layout-id="ambientModeIndicator"]',
      );
      expect(indicator).toBeInTheDocument();
    });

    it("applies text-foreground class to selected mode", () => {
      mockContextState.mode = "flow";
      const { container } = render(<AmbientModeSelector />);

      const selectedButton = container.querySelector("button.text-foreground");
      expect(selectedButton).toBeInTheDocument();
    });

    it("applies text-muted-foreground class to non-selected modes", () => {
      mockContextState.mode = "flow";
      const { container } = render(<AmbientModeSelector />);

      const nonSelectedButtons = container.querySelectorAll(
        "button.text-muted-foreground",
      );
      expect(nonSelectedButtons).toHaveLength(2);
    });

    it("only one mode indicator exists at a time", () => {
      mockContextState.mode = "focus";
      const { container } = render(<AmbientModeSelector />);

      const indicators = container.querySelectorAll(
        '[data-layout-id="ambientModeIndicator"]',
      );
      expect(indicators).toHaveLength(1);
    });
  });

  // ==========================================================================
  // MODE SELECTION CALLBACK
  // ==========================================================================

  describe("mode selection callback", () => {
    it("calls setMode when Focus is clicked", async () => {
      const user = userEvent.setup();
      render(<AmbientModeSelector />);

      const focusButton = screen.getByText("Focus").closest("button")!;
      await user.click(focusButton);

      expect(mockSetMode).toHaveBeenCalledWith("focus");
    });

    it("calls setMode when Flow is clicked", async () => {
      mockContextState.mode = "focus";
      const user = userEvent.setup();
      render(<AmbientModeSelector />);

      const flowButton = screen.getByText("Flow").closest("button")!;
      await user.click(flowButton);

      expect(mockSetMode).toHaveBeenCalledWith("flow");
    });

    it("calls setMode when Zen is clicked", async () => {
      const user = userEvent.setup();
      render(<AmbientModeSelector />);

      const zenButton = screen.getByText("Zen").closest("button")!;
      await user.click(zenButton);

      expect(mockSetMode).toHaveBeenCalledWith("zen");
    });

    it("calls setMode even when clicking already selected mode", async () => {
      mockContextState.mode = "flow";
      const user = userEvent.setup();
      render(<AmbientModeSelector />);

      const flowButton = screen.getByText("Flow").closest("button")!;
      await user.click(flowButton);

      expect(mockSetMode).toHaveBeenCalledWith("flow");
    });

    it("calls setMode with correct argument type", async () => {
      const user = userEvent.setup();
      render(<AmbientModeSelector />);

      await user.click(screen.getByText("Focus").closest("button")!);
      await user.click(screen.getByText("Flow").closest("button")!);
      await user.click(screen.getByText("Zen").closest("button")!);

      expect(mockSetMode).toHaveBeenNthCalledWith(1, "focus");
      expect(mockSetMode).toHaveBeenNthCalledWith(2, "flow");
      expect(mockSetMode).toHaveBeenNthCalledWith(3, "zen");
    });

    it("handles rapid mode switching", async () => {
      const user = userEvent.setup();
      render(<AmbientModeSelector />);

      await user.click(screen.getByText("Focus").closest("button")!);
      await user.click(screen.getByText("Zen").closest("button")!);
      await user.click(screen.getByText("Flow").closest("button")!);
      await user.click(screen.getByText("Focus").closest("button")!);

      expect(mockSetMode).toHaveBeenCalledTimes(4);
    });
  });

  // ==========================================================================
  // MODE PREVIEW/DESCRIPTION
  // ==========================================================================

  describe("mode preview/description", () => {
    it("shows Focus mode description when Focus is selected", () => {
      mockContextState.mode = "focus";
      render(<AmbientModeSelector />);

      expect(screen.getByText("Distraction-free mode")).toBeInTheDocument();
    });

    it("shows Flow mode description when Flow is selected", () => {
      mockContextState.mode = "flow";
      render(<AmbientModeSelector />);

      expect(
        screen.getByText("Balanced with ambient effects"),
      ).toBeInTheDocument();
    });

    it("shows Zen mode description when Zen is selected", () => {
      mockContextState.mode = "zen";
      render(<AmbientModeSelector />);

      expect(screen.getByText("Calm and muted")).toBeInTheDocument();
    });

    it("shows additional info for Focus mode about sidebars", () => {
      mockContextState.mode = "focus";
      render(<AmbientModeSelector />);

      expect(screen.getByText(/Sidebars hidden/)).toBeInTheDocument();
    });

    it("does not show sidebar info for Flow mode", () => {
      mockContextState.mode = "flow";
      render(<AmbientModeSelector />);

      expect(screen.queryByText(/Sidebars hidden/)).not.toBeInTheDocument();
    });

    it("does not show sidebar info for Zen mode", () => {
      mockContextState.mode = "zen";
      render(<AmbientModeSelector />);

      expect(screen.queryByText(/Sidebars hidden/)).not.toBeInTheDocument();
    });

    it("description text has muted foreground styling", () => {
      mockContextState.mode = "flow";
      const { container } = render(<AmbientModeSelector />);

      const description = container.querySelector("p.text-muted-foreground");
      expect(description).toBeInTheDocument();
    });

    it("description uses xs text size", () => {
      mockContextState.mode = "flow";
      const { container } = render(<AmbientModeSelector />);

      const description = container.querySelector("p.text-xs");
      expect(description).toBeInTheDocument();
    });
  });

  // ==========================================================================
  // ICON DISPLAY FOR EACH MODE
  // ==========================================================================

  describe("icon display for each mode", () => {
    it("renders SVG icon for Focus mode", () => {
      render(<AmbientModeSelector />);

      const focusButton = screen.getByText("Focus").closest("button")!;
      const svg = focusButton.querySelector("svg");
      expect(svg).toBeInTheDocument();
    });

    it("renders SVG icon for Flow mode", () => {
      render(<AmbientModeSelector />);

      const flowButton = screen.getByText("Flow").closest("button")!;
      const svg = flowButton.querySelector("svg");
      expect(svg).toBeInTheDocument();
    });

    it("renders SVG icon for Zen mode", () => {
      render(<AmbientModeSelector />);

      const zenButton = screen.getByText("Zen").closest("button")!;
      const svg = zenButton.querySelector("svg");
      expect(svg).toBeInTheDocument();
    });

    it("Focus mode icon has crosshair/target elements", () => {
      render(<AmbientModeSelector />);

      const focusButton = screen.getByText("Focus").closest("button")!;
      const svg = focusButton.querySelector("svg")!;

      // Focus icon has a circle and path elements for crosshair
      expect(svg.querySelector("circle")).toBeInTheDocument();
      expect(svg.querySelector("path")).toBeInTheDocument();
    });

    it("Flow mode icon has wave path elements", () => {
      render(<AmbientModeSelector />);

      const flowButton = screen.getByText("Flow").closest("button")!;
      const svg = flowButton.querySelector("svg")!;

      // Flow icon has multiple path elements for waves
      const paths = svg.querySelectorAll("path");
      expect(paths.length).toBeGreaterThanOrEqual(2);
    });

    it("Zen mode icon has lotus/meditation elements", () => {
      render(<AmbientModeSelector />);

      const zenButton = screen.getByText("Zen").closest("button")!;
      const svg = zenButton.querySelector("svg")!;

      // Zen icon has circle and paths
      expect(svg.querySelector("circle")).toBeInTheDocument();
      expect(svg.querySelectorAll("path").length).toBeGreaterThan(0);
    });

    it("icons have consistent size (w-5 h-5)", () => {
      const { container } = render(<AmbientModeSelector />);

      const icons = container.querySelectorAll("svg.w-5.h-5");
      expect(icons).toHaveLength(3);
    });

    it("selected mode icon uses primary color", () => {
      mockContextState.mode = "focus";
      const { container } = render(<AmbientModeSelector />);

      const primaryIcon = container.querySelector("svg.text-primary");
      expect(primaryIcon).toBeInTheDocument();
    });

    it("non-selected mode icons use muted foreground color", () => {
      mockContextState.mode = "focus";
      const { container } = render(<AmbientModeSelector />);

      const mutedIcons = container.querySelectorAll(
        "svg.text-muted-foreground",
      );
      expect(mutedIcons).toHaveLength(2);
    });
  });

  // ==========================================================================
  // KEYBOARD SHORTCUT DISPLAY
  // ==========================================================================

  describe("keyboard shortcut display", () => {
    it("shows keyboard shortcut hint when Focus mode is selected", () => {
      mockContextState.mode = "focus";
      render(<AmbientModeSelector />);

      const kbd = screen.getByText("F");
      expect(kbd).toBeInTheDocument();
    });

    it("shows command key symbol in shortcut", () => {
      mockContextState.mode = "focus";
      render(<AmbientModeSelector />);

      // The ⌘ symbol for command key
      expect(screen.getByText("⌘")).toBeInTheDocument();
    });

    it("shows shift key symbol in shortcut", () => {
      mockContextState.mode = "focus";
      render(<AmbientModeSelector />);

      // The ⇧ symbol for shift key
      expect(screen.getByText("⇧")).toBeInTheDocument();
    });

    it("does not show keyboard shortcut for Flow mode", () => {
      mockContextState.mode = "flow";
      const { container } = render(<AmbientModeSelector />);

      const kbd = container.querySelector("kbd");
      expect(kbd).not.toBeInTheDocument();
    });

    it("does not show keyboard shortcut for Zen mode", () => {
      mockContextState.mode = "zen";
      const { container } = render(<AmbientModeSelector />);

      const kbd = container.querySelector("kbd");
      expect(kbd).not.toBeInTheDocument();
    });

    it("keyboard shortcut is hidden on small screens", () => {
      mockContextState.mode = "focus";
      const { container } = render(<AmbientModeSelector />);

      const kbd = container.querySelector("kbd");
      expect(kbd).toHaveClass("hidden");
      expect(kbd).toHaveClass("sm:inline-flex");
    });
  });

  // ==========================================================================
  // KEYBOARD NAVIGATION
  // ==========================================================================

  describe("keyboard navigation", () => {
    it("allows tab navigation between mode buttons", async () => {
      const user = userEvent.setup();
      render(<AmbientModeSelector />);

      await user.tab();
      const focusButton = screen.getByText("Focus").closest("button");
      expect(focusButton).toHaveFocus();

      await user.tab();
      const flowButton = screen.getByText("Flow").closest("button");
      expect(flowButton).toHaveFocus();

      await user.tab();
      const zenButton = screen.getByText("Zen").closest("button");
      expect(zenButton).toHaveFocus();
    });

    it("allows selecting mode with Enter key", async () => {
      const user = userEvent.setup();
      render(<AmbientModeSelector />);

      await user.tab();
      await user.keyboard("{Enter}");

      expect(mockSetMode).toHaveBeenCalledWith("focus");
    });

    it("allows selecting mode with Space key", async () => {
      const user = userEvent.setup();
      render(<AmbientModeSelector />);

      await user.tab();
      await user.keyboard(" ");

      expect(mockSetMode).toHaveBeenCalledWith("focus");
    });

    it("can navigate and select different modes", async () => {
      const user = userEvent.setup();
      render(<AmbientModeSelector />);

      await user.tab(); // Focus on Focus
      await user.tab(); // Focus on Flow
      await user.tab(); // Focus on Zen
      await user.keyboard("{Enter}");

      expect(mockSetMode).toHaveBeenCalledWith("zen");
    });

    it("allows reverse tab navigation", async () => {
      const user = userEvent.setup();
      render(<AmbientModeSelector />);

      await user.tab();
      await user.tab();
      await user.tab();

      const zenButton = screen.getByText("Zen").closest("button");
      expect(zenButton).toHaveFocus();

      await user.tab({ shift: true });
      const flowButton = screen.getByText("Flow").closest("button");
      expect(flowButton).toHaveFocus();
    });

    it("buttons maintain focus after selection", async () => {
      const user = userEvent.setup();
      render(<AmbientModeSelector />);

      const focusButton = screen.getByText("Focus").closest("button")!;
      await user.click(focusButton);

      // Button should still be accessible after click
      expect(focusButton).toBeInTheDocument();
    });
  });

  // ==========================================================================
  // ACCESSIBILITY
  // ==========================================================================

  describe("accessibility", () => {
    it("mode buttons have button role", () => {
      render(<AmbientModeSelector />);

      const buttons = screen.getAllByRole("button");
      expect(buttons).toHaveLength(3);
    });

    it("mode buttons have accessible names via text content", () => {
      render(<AmbientModeSelector />);

      expect(screen.getByText("Focus")).toBeInTheDocument();
      expect(screen.getByText("Flow")).toBeInTheDocument();
      expect(screen.getByText("Zen")).toBeInTheDocument();
    });

    it("title and description provide context", () => {
      render(<AmbientModeSelector />);

      expect(screen.getByText("Workspace Mode")).toBeInTheDocument();
      expect(
        screen.getByText("Choose your visual environment"),
      ).toBeInTheDocument();
    });

    it("selected state is visually distinguishable", () => {
      mockContextState.mode = "flow";
      const { container } = render(<AmbientModeSelector />);

      // Selected mode has background indicator and different text color
      const selectedIndicator = container.querySelector(
        '[data-layout-id="ambientModeIndicator"]',
      );
      expect(selectedIndicator).toBeInTheDocument();

      const selectedButton = container.querySelector("button.text-foreground");
      expect(selectedButton).toBeInTheDocument();
    });

    it("icons have transition classes for smooth state changes", () => {
      const { container } = render(<AmbientModeSelector />);

      const transitionIcons = container.querySelectorAll(
        "svg.transition-colors",
      );
      expect(transitionIcons).toHaveLength(3);
    });

    it("component maintains proper heading hierarchy", () => {
      render(<AmbientModeSelector />);

      // Title should be a paragraph with font-medium for semantic clarity
      const title = screen.getByText("Workspace Mode");
      expect(title.tagName).toBe("P");
      expect(title).toHaveClass("font-medium");
    });

    it("description text has appropriate styling for hierarchy", () => {
      render(<AmbientModeSelector />);

      const description = screen.getByText("Choose your visual environment");
      expect(description).toHaveClass("text-xs");
      expect(description).toHaveClass("text-muted-foreground");
    });

    it("all interactive elements are focusable", async () => {
      const user = userEvent.setup();
      render(<AmbientModeSelector />);

      // Tab through all buttons
      await user.tab();
      expect(document.activeElement?.tagName).toBe("BUTTON");

      await user.tab();
      expect(document.activeElement?.tagName).toBe("BUTTON");

      await user.tab();
      expect(document.activeElement?.tagName).toBe("BUTTON");
    });

    it("mode buttons do not have tabindex=-1", () => {
      render(<AmbientModeSelector />);

      const buttons = screen.getAllByRole("button");
      buttons.forEach((button) => {
        expect(button).not.toHaveAttribute("tabindex", "-1");
      });
    });
  });

  // ==========================================================================
  // STYLING AND LAYOUT
  // ==========================================================================

  describe("styling and layout", () => {
    it("has proper spacing between sections", () => {
      const { container } = render(<AmbientModeSelector />);
      const spacedContainer = container.querySelector(".space-y-3");
      expect(spacedContainer).toBeInTheDocument();
    });

    it("title section uses flexbox with space-between", () => {
      const { container } = render(<AmbientModeSelector />);
      const headerRow = container.querySelector(".justify-between");
      expect(headerRow).toBeInTheDocument();
    });

    it("mode buttons are arranged in inline-flex container", () => {
      const { container } = render(<AmbientModeSelector />);
      const pillContainer = container.querySelector(".inline-flex");
      expect(pillContainer).toBeInTheDocument();
    });

    it("pill container has proper padding", () => {
      const { container } = render(<AmbientModeSelector />);
      const pillContainer = container.querySelector(".p-1");
      expect(pillContainer).toBeInTheDocument();
    });

    it("mode buttons have rounded-xl corners", () => {
      const { container } = render(<AmbientModeSelector />);
      const roundedButtons = container.querySelectorAll("button.rounded-xl");
      expect(roundedButtons).toHaveLength(3);
    });

    it("mode buttons have proper padding", () => {
      const { container } = render(<AmbientModeSelector />);
      const paddedButtons = container.querySelectorAll("button.px-4.py-2\\.5");
      expect(paddedButtons).toHaveLength(3);
    });

    it("mode button labels have correct text size", () => {
      const { container } = render(<AmbientModeSelector />);
      const smallLabels = container.querySelectorAll("span.text-\\[11px\\]");
      expect(smallLabels).toHaveLength(3);
    });

    it("indicator background has shadow and border", () => {
      mockContextState.mode = "flow";
      const { container } = render(<AmbientModeSelector />);

      const indicator = container.querySelector(
        '[data-layout-id="ambientModeIndicator"]',
      );
      expect(indicator).toHaveClass("shadow-sm");
      expect(indicator).toHaveClass("border");
    });

    it("buttons have transition-colors class", () => {
      const { container } = render(<AmbientModeSelector />);
      const transitionButtons = container.querySelectorAll(
        "button.transition-colors",
      );
      expect(transitionButtons).toHaveLength(3);
    });
  });

  // ==========================================================================
  // RERENDERING AND STATE UPDATES
  // ==========================================================================

  describe("rerendering and state updates", () => {
    it("updates description when mode changes", () => {
      mockContextState.mode = "flow";
      const { rerender } = render(<AmbientModeSelector />);

      expect(
        screen.getByText("Balanced with ambient effects"),
      ).toBeInTheDocument();

      mockContextState.mode = "focus";
      rerender(<AmbientModeSelector />);

      expect(screen.getByText("Distraction-free mode")).toBeInTheDocument();
    });

    it("moves indicator to new selected mode", () => {
      mockContextState.mode = "flow";
      const { container, rerender } = render(<AmbientModeSelector />);

      let indicator = container.querySelector(
        '[data-layout-id="ambientModeIndicator"]',
      );
      expect(indicator).toBeInTheDocument();

      mockContextState.mode = "zen";
      rerender(<AmbientModeSelector />);

      indicator = container.querySelector(
        '[data-layout-id="ambientModeIndicator"]',
      );
      expect(indicator).toBeInTheDocument();
    });

    it("updates icon colors when selection changes", () => {
      mockContextState.mode = "flow";
      const { container, rerender } = render(<AmbientModeSelector />);

      let primaryIcons = container.querySelectorAll("svg.text-primary");
      expect(primaryIcons).toHaveLength(1);

      mockContextState.mode = "zen";
      rerender(<AmbientModeSelector />);

      primaryIcons = container.querySelectorAll("svg.text-primary");
      expect(primaryIcons).toHaveLength(1);
    });

    it("shows/hides keyboard shortcut based on mode", () => {
      mockContextState.mode = "flow";
      const { container, rerender } = render(<AmbientModeSelector />);

      expect(container.querySelector("kbd")).not.toBeInTheDocument();

      mockContextState.mode = "focus";
      rerender(<AmbientModeSelector />);

      expect(container.querySelector("kbd")).toBeInTheDocument();
    });

    it("shows/hides sidebar hidden text based on mode", () => {
      mockContextState.mode = "flow";
      const { rerender } = render(<AmbientModeSelector />);

      expect(screen.queryByText(/Sidebars hidden/)).not.toBeInTheDocument();

      mockContextState.mode = "focus";
      rerender(<AmbientModeSelector />);

      expect(screen.getByText(/Sidebars hidden/)).toBeInTheDocument();
    });
  });

  // ==========================================================================
  // EDGE CASES
  // ==========================================================================

  describe("edge cases", () => {
    it("handles rapid mode switching without errors", async () => {
      const user = userEvent.setup();
      render(<AmbientModeSelector />);

      const focusButton = screen.getByText("Focus").closest("button")!;
      const flowButton = screen.getByText("Flow").closest("button")!;
      const zenButton = screen.getByText("Zen").closest("button")!;

      await user.click(focusButton);
      await user.click(zenButton);
      await user.click(flowButton);
      await user.click(focusButton);
      await user.click(zenButton);

      expect(mockSetMode).toHaveBeenCalledTimes(5);
    });

    it("handles clicking same button multiple times", async () => {
      const user = userEvent.setup();
      render(<AmbientModeSelector />);

      const focusButton = screen.getByText("Focus").closest("button")!;

      await user.click(focusButton);
      await user.click(focusButton);
      await user.click(focusButton);

      expect(mockSetMode).toHaveBeenCalledTimes(3);
      expect(mockSetMode).toHaveBeenCalledWith("focus");
    });

    it("component remains interactive after rapid interactions", async () => {
      const user = userEvent.setup();
      render(<AmbientModeSelector />);

      // Rapid interactions
      for (let i = 0; i < 10; i++) {
        await user.click(
          screen.getByText(["Focus", "Flow", "Zen"][i % 3]).closest("button")!,
        );
      }

      // Should still work
      mockSetMode.mockClear();
      await user.click(screen.getByText("Zen").closest("button")!);
      expect(mockSetMode).toHaveBeenCalledWith("zen");
    });
  });

  // ==========================================================================
  // INTEGRATION WITH CONTEXT
  // ==========================================================================

  describe("integration with context", () => {
    it("uses mode value from context", () => {
      mockContextState.mode = "zen";
      render(<AmbientModeSelector />);

      // Zen button should have the selected indicator
      const zenButton = screen.getByText("Zen").closest("button")!;
      const indicator = zenButton.querySelector(
        '[data-layout-id="ambientModeIndicator"]',
      );
      expect(indicator).toBeInTheDocument();
    });

    it("calls context setMode function on selection", async () => {
      const user = userEvent.setup();
      render(<AmbientModeSelector />);

      await user.click(screen.getByText("Zen").closest("button")!);

      expect(mockSetMode).toHaveBeenCalledTimes(1);
      expect(mockSetMode).toHaveBeenCalledWith("zen");
    });

    it("displays correct description from ambientModeConfig", () => {
      mockContextState.mode = "flow";
      render(<AmbientModeSelector />);

      // The description should match what's in ambientModeConfig
      expect(
        screen.getByText("Balanced with ambient effects"),
      ).toBeInTheDocument();
    });

    it("displays correct mode names from ambientModeConfig", () => {
      render(<AmbientModeSelector />);

      // Names should match config
      expect(screen.getByText("Focus")).toBeInTheDocument();
      expect(screen.getByText("Flow")).toBeInTheDocument();
      expect(screen.getByText("Zen")).toBeInTheDocument();
    });
  });
});
