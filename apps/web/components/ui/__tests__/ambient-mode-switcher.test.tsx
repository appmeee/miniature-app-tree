import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AmbientModeSwitcher } from "../ambient-mode-switcher";
import { TooltipProvider } from "../tooltip";
import type { AmbientMode } from "@/contexts/ambient-mode-context";
import type { ReactNode } from "react";

// Mock ResizeObserver for Radix UI components
class ResizeObserverMock {
  observe() {}
  unobserve() {}
  disconnect() {}
}

global.ResizeObserver = ResizeObserverMock;

// Mock localStorage
const localStorageMock = (() => {
  let store: Record<string, string> = {};
  return {
    getItem: vi.fn((key: string) => store[key] || null),
    setItem: vi.fn((key: string, value: string) => {
      store[key] = value;
    }),
    removeItem: vi.fn((key: string) => {
      delete store[key];
    }),
    clear: vi.fn(() => {
      store = {};
    }),
    get store() {
      return store;
    },
  };
})();

Object.defineProperty(window, "localStorage", { value: localStorageMock });

// Mock the cute icons
vi.mock("@/components/icons/cute-icons", () => ({
  CuteSparklesIcon: ({ className }: { className?: string }) => (
    <svg data-testid="sparkles-icon" className={className} />
  ),
  CuteTargetIcon: ({ className }: { className?: string }) => (
    <svg data-testid="target-icon" className={className} />
  ),
  CuteWavesIcon: ({ className }: { className?: string }) => (
    <svg data-testid="waves-icon" className={className} />
  ),
  CuteMoonIcon: ({ className }: { className?: string }) => (
    <svg data-testid="moon-icon" className={className} />
  ),
}));

// Mock the ambient mode context
const mockSetMode = vi.fn();
const mockCycleMode = vi.fn();
let mockMode: AmbientMode = "flow";

vi.mock("@/contexts/ambient-mode-context", () => ({
  useAmbientMode: () => ({
    mode: mockMode,
    setMode: mockSetMode,
    cycleMode: mockCycleMode,
  }),
}));

// Wrapper component with required providers
function TestWrapper({ children }: { children: ReactNode }) {
  return <TooltipProvider delayDuration={0}>{children}</TooltipProvider>;
}

// Helper to render the component
function renderAmbientModeSwitcher(props: { className?: string } = {}) {
  return render(
    <TestWrapper>
      <AmbientModeSwitcher {...props} />
    </TestWrapper>,
  );
}

describe("AmbientModeSwitcher", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorageMock.clear();
    mockMode = "flow";
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe("rendering", () => {
    it("renders the trigger button", () => {
      renderAmbientModeSwitcher();
      const button = screen.getByRole("button");
      expect(button).toBeInTheDocument();
    });

    it("renders the sparkles icon in the trigger button", () => {
      renderAmbientModeSwitcher();
      expect(screen.getByTestId("sparkles-icon")).toBeInTheDocument();
    });

    it("does not render popover content by default", () => {
      renderAmbientModeSwitcher();
      expect(screen.queryByText("Ambient Mode")).not.toBeInTheDocument();
    });

    it("applies custom className to button", () => {
      renderAmbientModeSwitcher({ className: "custom-class" });
      const button = screen.getByRole("button");
      expect(button).toHaveClass("custom-class");
    });

    it("renders button with correct size classes", () => {
      renderAmbientModeSwitcher();
      const button = screen.getByRole("button");
      expect(button).toHaveClass("h-8");
      expect(button).toHaveClass("w-8");
    });

    it("renders button as ghost variant", () => {
      renderAmbientModeSwitcher();
      const button = screen.getByRole("button");
      expect(button).toBeInTheDocument();
    });
  });

  describe("popover behavior", () => {
    it("opens popover when trigger is clicked", async () => {
      const user = userEvent.setup();
      renderAmbientModeSwitcher();

      const button = screen.getByRole("button");
      await user.click(button);

      await waitFor(() => {
        expect(screen.getByText("Ambient Mode")).toBeInTheDocument();
      });
    });

    it("closes popover when clicking outside", async () => {
      const user = userEvent.setup();
      render(
        <TestWrapper>
          <div>
            <div data-testid="outside">Outside</div>
            <AmbientModeSwitcher />
          </div>
        </TestWrapper>,
      );

      const button = screen.getByRole("button");
      await user.click(button);

      await waitFor(() => {
        expect(screen.getByText("Ambient Mode")).toBeInTheDocument();
      });

      await user.click(screen.getByTestId("outside"));

      await waitFor(() => {
        expect(screen.queryByText("Ambient Mode")).not.toBeInTheDocument();
      });
    });

    it("closes popover when pressing Escape", async () => {
      const user = userEvent.setup();
      renderAmbientModeSwitcher();

      const button = screen.getByRole("button");
      await user.click(button);

      await waitFor(() => {
        expect(screen.getByText("Ambient Mode")).toBeInTheDocument();
      });

      await user.keyboard("{Escape}");

      await waitFor(() => {
        expect(screen.queryByText("Ambient Mode")).not.toBeInTheDocument();
      });
    });

    it("toggles popover on multiple clicks", async () => {
      const user = userEvent.setup();
      renderAmbientModeSwitcher();

      const button = screen.getByRole("button");

      // Open
      await user.click(button);
      await waitFor(() => {
        expect(screen.getByText("Ambient Mode")).toBeInTheDocument();
      });

      // Close
      await user.click(button);
      await waitFor(() => {
        expect(screen.queryByText("Ambient Mode")).not.toBeInTheDocument();
      });

      // Open again
      await user.click(button);
      await waitFor(() => {
        expect(screen.getByText("Ambient Mode")).toBeInTheDocument();
      });
    });
  });

  describe("mode options display", () => {
    it("displays all three mode options", async () => {
      const user = userEvent.setup();
      renderAmbientModeSwitcher();

      await user.click(screen.getByRole("button"));

      await waitFor(() => {
        expect(screen.getByText("Focus")).toBeInTheDocument();
        expect(screen.getByText("Flow")).toBeInTheDocument();
        expect(screen.getByText("Zen")).toBeInTheDocument();
      });
    });

    it("displays descriptions for each mode", async () => {
      const user = userEvent.setup();
      renderAmbientModeSwitcher();

      await user.click(screen.getByRole("button"));

      await waitFor(() => {
        expect(
          screen.getByText("Clean and sharp for productivity"),
        ).toBeInTheDocument();
        expect(
          screen.getByText("Relaxed with ambient effects"),
        ).toBeInTheDocument();
        expect(
          screen.getByText("Calm and tranquil atmosphere"),
        ).toBeInTheDocument();
      });
    });

    it("displays icons for each mode", async () => {
      const user = userEvent.setup();
      renderAmbientModeSwitcher();

      await user.click(screen.getByRole("button"));

      await waitFor(() => {
        expect(screen.getByTestId("target-icon")).toBeInTheDocument();
        expect(screen.getByTestId("waves-icon")).toBeInTheDocument();
        expect(screen.getByTestId("moon-icon")).toBeInTheDocument();
      });
    });

    it("displays header with sparkles icon in popover", async () => {
      const user = userEvent.setup();
      renderAmbientModeSwitcher();

      await user.click(screen.getByRole("button"));

      await waitFor(() => {
        const sparklesIcons = screen.getAllByTestId("sparkles-icon");
        // One in trigger, one in header
        expect(sparklesIcons.length).toBeGreaterThanOrEqual(2);
      });
    });
  });

  describe("mode switching functionality", () => {
    it("calls setMode when Focus mode is clicked", async () => {
      const user = userEvent.setup();
      renderAmbientModeSwitcher();

      await user.click(screen.getByRole("button"));

      await waitFor(() => {
        expect(screen.getByText("Focus")).toBeInTheDocument();
      });

      await user.click(screen.getByText("Focus"));

      expect(mockSetMode).toHaveBeenCalledWith("focus");
    });

    it("calls setMode when Flow mode is clicked", async () => {
      const user = userEvent.setup();
      mockMode = "focus";
      renderAmbientModeSwitcher();

      await user.click(screen.getByRole("button"));

      await waitFor(() => {
        expect(screen.getByText("Flow")).toBeInTheDocument();
      });

      await user.click(screen.getByText("Flow"));

      expect(mockSetMode).toHaveBeenCalledWith("flow");
    });

    it("calls setMode when Zen mode is clicked", async () => {
      const user = userEvent.setup();
      renderAmbientModeSwitcher();

      await user.click(screen.getByRole("button"));

      await waitFor(() => {
        expect(screen.getByText("Zen")).toBeInTheDocument();
      });

      await user.click(screen.getByText("Zen"));

      expect(mockSetMode).toHaveBeenCalledWith("zen");
    });

    it("closes popover after mode selection", async () => {
      const user = userEvent.setup();
      renderAmbientModeSwitcher();

      await user.click(screen.getByRole("button"));

      await waitFor(() => {
        expect(screen.getByText("Focus")).toBeInTheDocument();
      });

      await user.click(screen.getByText("Focus"));

      await waitFor(() => {
        expect(screen.queryByText("Ambient Mode")).not.toBeInTheDocument();
      });
    });
  });

  describe("visual states for each mode", () => {
    it("shows gray sparkles icon in focus mode", () => {
      mockMode = "focus";
      renderAmbientModeSwitcher();

      const sparklesIcon = screen.getByTestId("sparkles-icon");
      expect(sparklesIcon).toHaveClass("text-gray-400");
    });

    it("shows teal sparkles icon in flow mode", () => {
      mockMode = "flow";
      renderAmbientModeSwitcher();

      const sparklesIcon = screen.getByTestId("sparkles-icon");
      expect(sparklesIcon).toHaveClass("text-brand-500");
    });

    it("shows purple sparkles icon in zen mode", () => {
      mockMode = "zen";
      renderAmbientModeSwitcher();

      const sparklesIcon = screen.getByTestId("sparkles-icon");
      expect(sparklesIcon).toHaveClass("text-purple-500");
    });

    it("highlights active mode with active styles", async () => {
      const user = userEvent.setup();
      mockMode = "flow";
      renderAmbientModeSwitcher();

      await user.click(screen.getByRole("button"));

      await waitFor(() => {
        const flowButton = screen.getByText("Flow").closest("button");
        expect(flowButton).toHaveClass("bg-accent");
        expect(flowButton).toHaveClass("ring-1");
        expect(flowButton).toHaveClass("ring-primary/20");
      });
    });

    it("shows active indicator dot for current mode", async () => {
      const user = userEvent.setup();
      mockMode = "zen";
      renderAmbientModeSwitcher();

      await user.click(screen.getByRole("button"));

      await waitFor(() => {
        const zenButton = screen.getByText("Zen").closest("button");
        const indicator = zenButton?.querySelector(".rounded-full.bg-primary");
        expect(indicator).toBeInTheDocument();
      });
    });

    it("does not show active indicator for non-active modes", async () => {
      const user = userEvent.setup();
      mockMode = "focus";
      renderAmbientModeSwitcher();

      await user.click(screen.getByRole("button"));

      await waitFor(() => {
        const flowButton = screen.getByText("Flow").closest("button");
        const indicator = flowButton?.querySelector(".rounded-full.bg-primary");
        expect(indicator).not.toBeInTheDocument();
      });
    });
  });

  describe("tooltip behavior", () => {
    it("shows tooltip with current mode on hover", async () => {
      const user = userEvent.setup();
      mockMode = "flow";
      renderAmbientModeSwitcher();

      const button = screen.getByRole("button");
      await user.hover(button);

      await waitFor(() => {
        // Tooltip uses role="tooltip" for accessibility
        const tooltip = screen.getByRole("tooltip");
        expect(tooltip).toHaveTextContent("Ambient Mode: Flow");
      });
    });

    it("shows tooltip for Focus mode", async () => {
      const user = userEvent.setup();
      mockMode = "focus";
      renderAmbientModeSwitcher();

      const button = screen.getByRole("button");
      await user.hover(button);

      await waitFor(() => {
        const tooltip = screen.getByRole("tooltip");
        expect(tooltip).toHaveTextContent("Ambient Mode: Focus");
      });
    });

    it("shows tooltip for Zen mode", async () => {
      const user = userEvent.setup();
      mockMode = "zen";
      renderAmbientModeSwitcher();

      const button = screen.getByRole("button");
      await user.hover(button);

      await waitFor(() => {
        const tooltip = screen.getByRole("tooltip");
        expect(tooltip).toHaveTextContent("Ambient Mode: Zen");
      });
    });
  });

  describe("mode gradients", () => {
    it("applies slate gradient for focus mode option", async () => {
      const user = userEvent.setup();
      renderAmbientModeSwitcher();

      await user.click(screen.getByRole("button"));

      await waitFor(() => {
        const focusButton = screen.getByText("Focus").closest("button");
        const iconContainer = focusButton?.querySelector(".bg-gradient-to-br");
        expect(iconContainer).toHaveClass("from-slate-500");
        expect(iconContainer).toHaveClass("to-gray-500");
      });
    });

    it("applies teal gradient for flow mode option", async () => {
      const user = userEvent.setup();
      renderAmbientModeSwitcher();

      await user.click(screen.getByRole("button"));

      await waitFor(() => {
        const flowButton = screen.getByText("Flow").closest("button");
        const iconContainer = flowButton?.querySelector(".bg-gradient-to-br");
        expect(iconContainer).toHaveClass("from-brand-500");
        expect(iconContainer).toHaveClass("to-cyan-500");
      });
    });

    it("applies purple gradient for zen mode option", async () => {
      const user = userEvent.setup();
      renderAmbientModeSwitcher();

      await user.click(screen.getByRole("button"));

      await waitFor(() => {
        const zenButton = screen.getByText("Zen").closest("button");
        const iconContainer = zenButton?.querySelector(".bg-gradient-to-br");
        expect(iconContainer).toHaveClass("from-purple-500");
        expect(iconContainer).toHaveClass("to-indigo-500");
      });
    });
  });

  describe("keyboard navigation", () => {
    it("opens popover with Enter key", async () => {
      const user = userEvent.setup();
      renderAmbientModeSwitcher();

      const button = screen.getByRole("button");
      button.focus();
      await user.keyboard("{Enter}");

      await waitFor(() => {
        expect(screen.getByText("Ambient Mode")).toBeInTheDocument();
      });
    });

    it("opens popover with Space key", async () => {
      const user = userEvent.setup();
      renderAmbientModeSwitcher();

      const button = screen.getByRole("button");
      button.focus();
      await user.keyboard(" ");

      await waitFor(() => {
        expect(screen.getByText("Ambient Mode")).toBeInTheDocument();
      });
    });

    it("button is focusable via Tab", async () => {
      const user = userEvent.setup();
      renderAmbientModeSwitcher();

      await user.tab();

      expect(screen.getByRole("button")).toHaveFocus();
    });

    it("mode options are clickable via keyboard", async () => {
      const user = userEvent.setup();
      renderAmbientModeSwitcher();

      await user.click(screen.getByRole("button"));

      await waitFor(() => {
        expect(screen.getByText("Zen")).toBeInTheDocument();
      });

      const zenButton = screen.getByText("Zen").closest("button");
      zenButton?.focus();
      await user.keyboard("{Enter}");

      expect(mockSetMode).toHaveBeenCalledWith("zen");
    });
  });

  describe("accessibility", () => {
    it("trigger button has correct aria attributes", () => {
      renderAmbientModeSwitcher();
      const button = screen.getByRole("button");
      expect(button).toHaveAttribute("aria-expanded");
    });

    it("trigger has aria-expanded false when closed", () => {
      renderAmbientModeSwitcher();
      const button = screen.getByRole("button");
      expect(button).toHaveAttribute("aria-expanded", "false");
    });

    it("trigger has aria-expanded true when open", async () => {
      const user = userEvent.setup();
      renderAmbientModeSwitcher();

      const button = screen.getByRole("button");
      await user.click(button);

      await waitFor(() => {
        expect(button).toHaveAttribute("aria-expanded", "true");
      });
    });

    it("mode option buttons are accessible", async () => {
      const user = userEvent.setup();
      renderAmbientModeSwitcher();

      await user.click(screen.getByRole("button"));

      await waitFor(() => {
        const modeButtons = screen
          .getAllByRole("button")
          .filter(
            (btn) =>
              btn.textContent?.includes("Focus") ||
              btn.textContent?.includes("Flow") ||
              btn.textContent?.includes("Zen"),
          );
        expect(modeButtons.length).toBe(3);
      });
    });

    it("popover content is accessible when open", async () => {
      const user = userEvent.setup();
      renderAmbientModeSwitcher();

      await user.click(screen.getByRole("button"));

      await waitFor(() => {
        const dialog = screen.getByRole("dialog");
        expect(dialog).toBeInTheDocument();
      });
    });

    it("mode descriptions are visible and readable", async () => {
      const user = userEvent.setup();
      renderAmbientModeSwitcher();

      await user.click(screen.getByRole("button"));

      await waitFor(() => {
        const descriptions = [
          "Clean and sharp for productivity",
          "Relaxed with ambient effects",
          "Calm and tranquil atmosphere",
        ];
        descriptions.forEach((desc) => {
          expect(screen.getByText(desc)).toBeInTheDocument();
        });
      });
    });
  });

  describe("context integration", () => {
    it("uses mode from context", () => {
      mockMode = "zen";
      renderAmbientModeSwitcher();

      const sparklesIcon = screen.getByTestId("sparkles-icon");
      expect(sparklesIcon).toHaveClass("text-purple-500");
    });

    it("calls setMode from context when switching modes", async () => {
      const user = userEvent.setup();
      renderAmbientModeSwitcher();

      await user.click(screen.getByRole("button"));

      await waitFor(() => {
        expect(screen.getByText("Focus")).toBeInTheDocument();
      });

      await user.click(screen.getByText("Focus"));

      expect(mockSetMode).toHaveBeenCalledWith("focus");
      expect(mockSetMode).toHaveBeenCalledTimes(1);
    });

    it("reflects context mode changes correctly", () => {
      const { rerender } = renderAmbientModeSwitcher();

      mockMode = "focus";
      rerender(
        <TestWrapper>
          <AmbientModeSwitcher />
        </TestWrapper>,
      );

      const sparklesIcon = screen.getByTestId("sparkles-icon");
      expect(sparklesIcon).toHaveClass("text-gray-400");
    });
  });

  describe("mode button styling", () => {
    it("mode buttons have correct base styling", async () => {
      const user = userEvent.setup();
      renderAmbientModeSwitcher();

      await user.click(screen.getByRole("button"));

      await waitFor(() => {
        const focusButton = screen.getByText("Focus").closest("button");
        expect(focusButton).toHaveClass("w-full");
        expect(focusButton).toHaveClass("flex");
        expect(focusButton).toHaveClass("items-center");
        expect(focusButton).toHaveClass("gap-3");
        expect(focusButton).toHaveClass("p-3");
        expect(focusButton).toHaveClass("rounded-lg");
        expect(focusButton).toHaveClass("transition-all");
      });
    });

    it("mode buttons have hover styling class", async () => {
      const user = userEvent.setup();
      renderAmbientModeSwitcher();

      await user.click(screen.getByRole("button"));

      await waitFor(() => {
        const focusButton = screen.getByText("Focus").closest("button");
        expect(focusButton).toHaveClass("hover:bg-accent/50");
      });
    });

    it("icon containers have correct size", async () => {
      const user = userEvent.setup();
      renderAmbientModeSwitcher();

      await user.click(screen.getByRole("button"));

      await waitFor(() => {
        const focusButton = screen.getByText("Focus").closest("button");
        const iconContainer = focusButton?.querySelector(".w-9.h-9");
        expect(iconContainer).toBeInTheDocument();
      });
    });

    it("icon containers have white text color", async () => {
      const user = userEvent.setup();
      renderAmbientModeSwitcher();

      await user.click(screen.getByRole("button"));

      await waitFor(() => {
        const focusButton = screen.getByText("Focus").closest("button");
        const iconContainer = focusButton?.querySelector(".text-white");
        expect(iconContainer).toBeInTheDocument();
      });
    });
  });

  describe("popover content styling", () => {
    it("popover has correct width", async () => {
      const user = userEvent.setup();
      renderAmbientModeSwitcher();

      await user.click(screen.getByRole("button"));

      await waitFor(() => {
        const popover = screen.getByRole("dialog");
        expect(popover).toHaveClass("w-72");
      });
    });

    it("popover has correct padding", async () => {
      const user = userEvent.setup();
      renderAmbientModeSwitcher();

      await user.click(screen.getByRole("button"));

      await waitFor(() => {
        const popover = screen.getByRole("dialog");
        expect(popover).toHaveClass("p-3");
      });
    });

    it("popover is aligned to end", async () => {
      const user = userEvent.setup();
      renderAmbientModeSwitcher();

      await user.click(screen.getByRole("button"));

      await waitFor(() => {
        const popover = screen.getByRole("dialog");
        expect(popover).toHaveAttribute("data-align", "end");
      });
    });

    it("header has border at bottom", async () => {
      const user = userEvent.setup();
      renderAmbientModeSwitcher();

      await user.click(screen.getByRole("button"));

      await waitFor(() => {
        const header = screen.getByText("Ambient Mode").closest(".flex");
        expect(header).toHaveClass("border-b");
        expect(header).toHaveClass("border-border");
      });
    });
  });

  describe("icon sizing", () => {
    it("sparkles icon in trigger has correct size", () => {
      renderAmbientModeSwitcher();
      const sparklesIcon = screen.getByTestId("sparkles-icon");
      expect(sparklesIcon).toHaveClass("h-5");
      expect(sparklesIcon).toHaveClass("w-5");
    });

    it("sparkles icon in header has correct size", async () => {
      const user = userEvent.setup();
      renderAmbientModeSwitcher();

      await user.click(screen.getByRole("button"));

      await waitFor(() => {
        const sparklesIcons = screen.getAllByTestId("sparkles-icon");
        const headerIcon = sparklesIcons[1]; // Second one is in header
        expect(headerIcon).toHaveClass("h-4");
        expect(headerIcon).toHaveClass("w-4");
      });
    });

    it("mode icons have correct size", async () => {
      const user = userEvent.setup();
      renderAmbientModeSwitcher();

      await user.click(screen.getByRole("button"));

      await waitFor(() => {
        const targetIcon = screen.getByTestId("target-icon");
        expect(targetIcon).toHaveClass("h-4");
        expect(targetIcon).toHaveClass("w-4");
      });
    });
  });

  describe("text styling", () => {
    it("mode labels have correct font styling", async () => {
      const user = userEvent.setup();
      renderAmbientModeSwitcher();

      await user.click(screen.getByRole("button"));

      await waitFor(() => {
        const focusLabel = screen.getByText("Focus");
        expect(focusLabel).toHaveClass("font-medium");
        expect(focusLabel).toHaveClass("text-sm");
      });
    });

    it("mode descriptions have correct styling", async () => {
      const user = userEvent.setup();
      renderAmbientModeSwitcher();

      await user.click(screen.getByRole("button"));

      await waitFor(() => {
        const description = screen.getByText(
          "Clean and sharp for productivity",
        );
        expect(description).toHaveClass("text-xs");
        expect(description).toHaveClass("text-muted-foreground");
      });
    });

    it("header text has correct styling", async () => {
      const user = userEvent.setup();
      renderAmbientModeSwitcher();

      await user.click(screen.getByRole("button"));

      await waitFor(() => {
        const headerText = screen.getByText("Ambient Mode");
        expect(headerText).toHaveClass("font-medium");
        expect(headerText).toHaveClass("text-sm");
      });
    });
  });

  describe("multiple mode switches", () => {
    it("handles rapid mode switching", async () => {
      const user = userEvent.setup();
      renderAmbientModeSwitcher();

      await user.click(screen.getByRole("button"));
      await waitFor(() =>
        expect(screen.getByText("Focus")).toBeInTheDocument(),
      );
      await user.click(screen.getByText("Focus"));

      await user.click(screen.getByRole("button"));
      await waitFor(() => expect(screen.getByText("Zen")).toBeInTheDocument());
      await user.click(screen.getByText("Zen"));

      await user.click(screen.getByRole("button"));
      await waitFor(() => expect(screen.getByText("Flow")).toBeInTheDocument());
      await user.click(screen.getByText("Flow"));

      expect(mockSetMode).toHaveBeenCalledTimes(3);
      expect(mockSetMode).toHaveBeenNthCalledWith(1, "focus");
      expect(mockSetMode).toHaveBeenNthCalledWith(2, "zen");
      expect(mockSetMode).toHaveBeenNthCalledWith(3, "flow");
    });

    it("handles switching to already active mode", async () => {
      const user = userEvent.setup();
      mockMode = "flow";
      renderAmbientModeSwitcher();

      await user.click(screen.getByRole("button"));
      await waitFor(() => expect(screen.getByText("Flow")).toBeInTheDocument());
      await user.click(screen.getByText("Flow"));

      expect(mockSetMode).toHaveBeenCalledWith("flow");
    });
  });

  describe("re-rendering behavior", () => {
    it("updates visual state when mode changes", () => {
      mockMode = "focus";
      const { rerender } = renderAmbientModeSwitcher();

      let sparklesIcon = screen.getByTestId("sparkles-icon");
      expect(sparklesIcon).toHaveClass("text-gray-400");

      mockMode = "zen";
      rerender(
        <TestWrapper>
          <AmbientModeSwitcher />
        </TestWrapper>,
      );

      sparklesIcon = screen.getByTestId("sparkles-icon");
      expect(sparklesIcon).toHaveClass("text-purple-500");
    });

    it("maintains popover state after rerender", async () => {
      const user = userEvent.setup();
      const { rerender } = renderAmbientModeSwitcher();

      await user.click(screen.getByRole("button"));
      await waitFor(() =>
        expect(screen.getByText("Ambient Mode")).toBeInTheDocument(),
      );

      // Rerender while popover is open
      rerender(
        <TestWrapper>
          <AmbientModeSwitcher />
        </TestWrapper>,
      );

      // Popover should still be visible
      expect(screen.getByText("Ambient Mode")).toBeInTheDocument();
    });
  });

  describe("error handling", () => {
    it("handles clicks gracefully when setMode is slow", async () => {
      const user = userEvent.setup();
      mockSetMode.mockImplementation(
        () => new Promise((resolve) => setTimeout(resolve, 100)),
      );
      renderAmbientModeSwitcher();

      await user.click(screen.getByRole("button"));
      await waitFor(() =>
        expect(screen.getByText("Focus")).toBeInTheDocument(),
      );
      await user.click(screen.getByText("Focus"));

      expect(mockSetMode).toHaveBeenCalledWith("focus");
    });
  });

  describe("data attributes", () => {
    it("popover has correct data-state when open", async () => {
      const user = userEvent.setup();
      renderAmbientModeSwitcher();

      await user.click(screen.getByRole("button"));

      await waitFor(() => {
        const popover = screen.getByRole("dialog");
        expect(popover).toHaveAttribute("data-state", "open");
      });
    });
  });

  describe("edge cases", () => {
    it("handles component unmount during animation", async () => {
      const user = userEvent.setup();
      const { unmount } = renderAmbientModeSwitcher();

      await user.click(screen.getByRole("button"));
      await waitFor(() =>
        expect(screen.getByText("Ambient Mode")).toBeInTheDocument(),
      );

      // Unmount during open state
      unmount();

      // Should not throw
      expect(screen.queryByText("Ambient Mode")).not.toBeInTheDocument();
    });

    it("handles double-click on trigger", async () => {
      const user = userEvent.setup();
      renderAmbientModeSwitcher();

      const button = screen.getByRole("button");
      await user.dblClick(button);

      // Should toggle twice, ending up closed
      await waitFor(() => {
        expect(screen.queryByText("Ambient Mode")).not.toBeInTheDocument();
      });
    });

    it("handles click on mode button description area", async () => {
      const user = userEvent.setup();
      renderAmbientModeSwitcher();

      await user.click(screen.getByRole("button"));
      await waitFor(() =>
        expect(screen.getByText("Focus")).toBeInTheDocument(),
      );

      // Click on description text instead of label
      await user.click(screen.getByText("Clean and sharp for productivity"));

      expect(mockSetMode).toHaveBeenCalledWith("focus");
    });

    it("handles click on mode icon container", async () => {
      const user = userEvent.setup();
      renderAmbientModeSwitcher();

      await user.click(screen.getByRole("button"));
      await waitFor(() =>
        expect(screen.getByText("Focus")).toBeInTheDocument(),
      );

      // Click on the icon itself
      await user.click(screen.getByTestId("target-icon"));

      expect(mockSetMode).toHaveBeenCalledWith("focus");
    });
  });

  describe("animation classes", () => {
    it("popover has animation classes", async () => {
      const user = userEvent.setup();
      renderAmbientModeSwitcher();

      await user.click(screen.getByRole("button"));

      await waitFor(() => {
        const popover = screen.getByRole("dialog");
        expect(popover).toHaveClass("data-[state=open]:animate-in");
        expect(popover).toHaveClass("data-[state=closed]:animate-out");
      });
    });

    it("popover has fade animation classes", async () => {
      const user = userEvent.setup();
      renderAmbientModeSwitcher();

      await user.click(screen.getByRole("button"));

      await waitFor(() => {
        const popover = screen.getByRole("dialog");
        expect(popover).toHaveClass("data-[state=closed]:fade-out-0");
        expect(popover).toHaveClass("data-[state=open]:fade-in-0");
      });
    });

    it("popover has zoom animation classes", async () => {
      const user = userEvent.setup();
      renderAmbientModeSwitcher();

      await user.click(screen.getByRole("button"));

      await waitFor(() => {
        const popover = screen.getByRole("dialog");
        expect(popover).toHaveClass("data-[state=closed]:zoom-out-95");
        expect(popover).toHaveClass("data-[state=open]:zoom-in-95");
      });
    });
  });

  describe("layout structure", () => {
    it("mode options container has correct spacing", async () => {
      const user = userEvent.setup();
      renderAmbientModeSwitcher();

      await user.click(screen.getByRole("button"));

      await waitFor(() => {
        // Find the container with mode buttons
        const modeContainer = screen.getByText("Focus").closest(".space-y-1");
        expect(modeContainer).toBeInTheDocument();
      });
    });

    it("popover content has correct structure", async () => {
      const user = userEvent.setup();
      renderAmbientModeSwitcher();

      await user.click(screen.getByRole("button"));

      await waitFor(() => {
        const popover = screen.getByRole("dialog");
        const mainContainer = popover.querySelector(".space-y-2");
        expect(mainContainer).toBeInTheDocument();
      });
    });

    it("mode button has text content left-aligned", async () => {
      const user = userEvent.setup();
      renderAmbientModeSwitcher();

      await user.click(screen.getByRole("button"));

      await waitFor(() => {
        const focusButton = screen.getByText("Focus").closest("button");
        const textContainer = focusButton?.querySelector(".text-left");
        expect(textContainer).toBeInTheDocument();
      });
    });

    it("mode button text container is flex-1", async () => {
      const user = userEvent.setup();
      renderAmbientModeSwitcher();

      await user.click(screen.getByRole("button"));

      await waitFor(() => {
        const focusButton = screen.getByText("Focus").closest("button");
        const textContainer = focusButton?.querySelector(".flex-1");
        expect(textContainer).toBeInTheDocument();
      });
    });
  });
});
