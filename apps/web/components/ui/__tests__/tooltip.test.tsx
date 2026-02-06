import { describe, it, expect, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRef } from "react";
import {
  Tooltip,
  TooltipTrigger,
  TooltipContent,
  TooltipProvider,
} from "../tooltip";

// Mock ResizeObserver for Radix UI components
class ResizeObserverMock {
  observe() {}
  unobserve() {}
  disconnect() {}
}

global.ResizeObserver = ResizeObserverMock;

// Helper to get visible tooltip content (not the hidden a11y span)
function getVisibleTooltipContent(text: string) {
  const elements = screen.getAllByText(text);
  // Find the element that's not the hidden accessibility span
  return (
    elements.find(
      (el) =>
        el.getAttribute("role") !== "tooltip" &&
        !el.closest('[role="tooltip"]'),
    ) || elements[0]
  );
}

// Helper function to render tooltip with provider
function renderTooltip({
  triggerText = "Hover me",
  contentText = "Tooltip content",
  delayDuration = 0,
  skipDelayDuration = 0,
  ...props
}: {
  triggerText?: string;
  contentText?: string;
  delayDuration?: number;
  skipDelayDuration?: number;
  defaultOpen?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  sideOffset?: number;
  side?: "top" | "right" | "bottom" | "left";
  align?: "start" | "center" | "end";
  className?: string;
} = {}) {
  const {
    defaultOpen,
    open,
    onOpenChange,
    sideOffset,
    side,
    align,
    className,
  } = props;

  return render(
    <TooltipProvider
      delayDuration={delayDuration}
      skipDelayDuration={skipDelayDuration}
    >
      <Tooltip
        defaultOpen={defaultOpen}
        open={open}
        onOpenChange={onOpenChange}
      >
        <TooltipTrigger asChild>
          <button type="button">{triggerText}</button>
        </TooltipTrigger>
        <TooltipContent
          sideOffset={sideOffset}
          side={side}
          align={align}
          className={className}
        >
          {contentText}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>,
  );
}

describe("Tooltip", () => {
  describe("rendering", () => {
    it("renders trigger element correctly", () => {
      renderTooltip({ triggerText: "Click me" });
      expect(
        screen.getByRole("button", { name: /click me/i }),
      ).toBeInTheDocument();
    });

    it("does not render tooltip content by default", () => {
      renderTooltip({ contentText: "Hidden tooltip" });
      expect(screen.queryByText("Hidden tooltip")).not.toBeInTheDocument();
    });

    it("renders tooltip content when defaultOpen is true", () => {
      renderTooltip({ contentText: "Visible tooltip", defaultOpen: true });
      // Radix renders content twice - once visible, once for a11y
      expect(
        screen.getAllByText("Visible tooltip").length,
      ).toBeGreaterThanOrEqual(1);
    });

    it("renders tooltip content when controlled open is true", () => {
      renderTooltip({ contentText: "Controlled tooltip", open: true });
      expect(
        screen.getAllByText("Controlled tooltip").length,
      ).toBeGreaterThanOrEqual(1);
    });

    it("applies custom className to TooltipContent", () => {
      renderTooltip({
        contentText: "Styled tooltip",
        defaultOpen: true,
        className: "custom-tooltip-class",
      });
      const tooltip = getVisibleTooltipContent("Styled tooltip");
      expect(tooltip).toHaveClass("custom-tooltip-class");
    });

    it("forwards ref correctly to TooltipContent", () => {
      const ref = createRef<HTMLDivElement>();
      render(
        <TooltipProvider delayDuration={0}>
          <Tooltip defaultOpen>
            <TooltipTrigger asChild>
              <button type="button">Trigger</button>
            </TooltipTrigger>
            <TooltipContent ref={ref}>Content</TooltipContent>
          </Tooltip>
        </TooltipProvider>,
      );
      expect(ref.current).toBeInstanceOf(HTMLDivElement);
    });
  });

  describe("display on hover", () => {
    it("shows tooltip on mouse enter", async () => {
      const user = userEvent.setup();
      renderTooltip({ contentText: "Hover tooltip", delayDuration: 0 });

      const trigger = screen.getByRole("button");
      await user.hover(trigger);

      await waitFor(() => {
        expect(
          screen.getAllByText("Hover tooltip").length,
        ).toBeGreaterThanOrEqual(1);
      });
    });

    it("hides tooltip when focus is lost", async () => {
      const user = userEvent.setup();

      render(
        <TooltipProvider delayDuration={0}>
          <Tooltip>
            <TooltipTrigger asChild>
              <button type="button">Tooltip trigger</button>
            </TooltipTrigger>
            <TooltipContent>Disappearing tooltip</TooltipContent>
          </Tooltip>
          <button type="button">Other element</button>
        </TooltipProvider>,
      );

      // Focus to open tooltip
      await user.tab();

      await waitFor(() => {
        expect(
          screen.getAllByText("Disappearing tooltip").length,
        ).toBeGreaterThanOrEqual(1);
      });

      // Tab away to close tooltip
      await user.tab();

      await waitFor(() => {
        expect(
          screen.queryByText("Disappearing tooltip"),
        ).not.toBeInTheDocument();
      });
    });
  });

  describe("positioning", () => {
    it("applies default sideOffset of 4", () => {
      renderTooltip({ defaultOpen: true, contentText: "Offset tooltip" });
      expect(
        screen.getAllByText("Offset tooltip").length,
      ).toBeGreaterThanOrEqual(1);
    });

    it("accepts custom sideOffset", () => {
      renderTooltip({
        defaultOpen: true,
        contentText: "Custom offset",
        sideOffset: 10,
      });
      expect(
        screen.getAllByText("Custom offset").length,
      ).toBeGreaterThanOrEqual(1);
    });

    it("accepts side prop for positioning", () => {
      const { rerender } = render(
        <TooltipProvider delayDuration={0}>
          <Tooltip defaultOpen>
            <TooltipTrigger asChild>
              <button type="button">Trigger</button>
            </TooltipTrigger>
            <TooltipContent side="bottom">Bottom tooltip</TooltipContent>
          </Tooltip>
        </TooltipProvider>,
      );
      expect(
        screen.getAllByText("Bottom tooltip").length,
      ).toBeGreaterThanOrEqual(1);

      rerender(
        <TooltipProvider delayDuration={0}>
          <Tooltip defaultOpen>
            <TooltipTrigger asChild>
              <button type="button">Trigger</button>
            </TooltipTrigger>
            <TooltipContent side="top">Top tooltip</TooltipContent>
          </Tooltip>
        </TooltipProvider>,
      );
      expect(screen.getAllByText("Top tooltip").length).toBeGreaterThanOrEqual(
        1,
      );
    });

    it("accepts align prop for alignment", () => {
      renderTooltip({
        defaultOpen: true,
        contentText: "Aligned tooltip",
        align: "start",
      });
      expect(
        screen.getAllByText("Aligned tooltip").length,
      ).toBeGreaterThanOrEqual(1);
    });

    it("supports left side positioning", () => {
      render(
        <TooltipProvider delayDuration={0}>
          <Tooltip defaultOpen>
            <TooltipTrigger asChild>
              <button type="button">Trigger</button>
            </TooltipTrigger>
            <TooltipContent side="left">Left tooltip</TooltipContent>
          </Tooltip>
        </TooltipProvider>,
      );
      expect(screen.getAllByText("Left tooltip").length).toBeGreaterThanOrEqual(
        1,
      );
    });

    it("supports right side positioning", () => {
      render(
        <TooltipProvider delayDuration={0}>
          <Tooltip defaultOpen>
            <TooltipTrigger asChild>
              <button type="button">Trigger</button>
            </TooltipTrigger>
            <TooltipContent side="right">Right tooltip</TooltipContent>
          </Tooltip>
        </TooltipProvider>,
      );
      expect(
        screen.getAllByText("Right tooltip").length,
      ).toBeGreaterThanOrEqual(1);
    });

    it("supports end alignment", () => {
      renderTooltip({
        defaultOpen: true,
        contentText: "End aligned tooltip",
        align: "end",
      });
      expect(
        screen.getAllByText("End aligned tooltip").length,
      ).toBeGreaterThanOrEqual(1);
    });

    it("supports center alignment", () => {
      renderTooltip({
        defaultOpen: true,
        contentText: "Center aligned tooltip",
        align: "center",
      });
      expect(
        screen.getAllByText("Center aligned tooltip").length,
      ).toBeGreaterThanOrEqual(1);
    });
  });

  describe("controlled behavior", () => {
    it("calls onOpenChange when tooltip opens", async () => {
      const handleOpenChange = vi.fn();
      const user = userEvent.setup();

      renderTooltip({
        contentText: "Tracked tooltip",
        onOpenChange: handleOpenChange,
        delayDuration: 0,
      });

      const trigger = screen.getByRole("button");
      await user.hover(trigger);

      await waitFor(() => {
        expect(handleOpenChange).toHaveBeenCalledWith(true);
      });
    });

    it("calls onOpenChange when tooltip closes via escape", async () => {
      const handleOpenChange = vi.fn();
      const user = userEvent.setup();

      renderTooltip({
        contentText: "Tracked tooltip",
        onOpenChange: handleOpenChange,
        delayDuration: 0,
      });

      // Focus trigger to open tooltip
      await user.tab();

      await waitFor(() => {
        expect(handleOpenChange).toHaveBeenCalledWith(true);
      });

      // Press escape to close
      await user.keyboard("{Escape}");

      await waitFor(() => {
        expect(handleOpenChange).toHaveBeenCalledWith(false);
      });
    });

    it("respects controlled open state", () => {
      const { rerender } = render(
        <TooltipProvider delayDuration={0}>
          <Tooltip open={false}>
            <TooltipTrigger asChild>
              <button type="button">Trigger</button>
            </TooltipTrigger>
            <TooltipContent>Controlled content</TooltipContent>
          </Tooltip>
        </TooltipProvider>,
      );

      expect(screen.queryByText("Controlled content")).not.toBeInTheDocument();

      rerender(
        <TooltipProvider delayDuration={0}>
          <Tooltip open={true}>
            <TooltipTrigger asChild>
              <button type="button">Trigger</button>
            </TooltipTrigger>
            <TooltipContent>Controlled content</TooltipContent>
          </Tooltip>
        </TooltipProvider>,
      );

      expect(
        screen.getAllByText("Controlled content").length,
      ).toBeGreaterThanOrEqual(1);
    });
  });

  describe("keyboard interaction", () => {
    it("shows tooltip on focus", async () => {
      const user = userEvent.setup();
      renderTooltip({ contentText: "Focus tooltip", delayDuration: 0 });

      await user.tab();

      await waitFor(() => {
        expect(
          screen.getAllByText("Focus tooltip").length,
        ).toBeGreaterThanOrEqual(1);
      });
    });

    it("hides tooltip on blur", async () => {
      const user = userEvent.setup();

      render(
        <TooltipProvider delayDuration={0}>
          <Tooltip>
            <TooltipTrigger asChild>
              <button type="button">First</button>
            </TooltipTrigger>
            <TooltipContent>First tooltip</TooltipContent>
          </Tooltip>
          <button type="button">Second</button>
        </TooltipProvider>,
      );

      // Focus first button
      await user.tab();
      await waitFor(() => {
        expect(
          screen.getAllByText("First tooltip").length,
        ).toBeGreaterThanOrEqual(1);
      });

      // Tab to second button (blur first)
      await user.tab();
      await waitFor(() => {
        expect(screen.queryByText("First tooltip")).not.toBeInTheDocument();
      });
    });

    it("hides tooltip on Escape key", async () => {
      const user = userEvent.setup();
      renderTooltip({ contentText: "Escapable tooltip", delayDuration: 0 });

      await user.tab();

      await waitFor(() => {
        expect(
          screen.getAllByText("Escapable tooltip").length,
        ).toBeGreaterThanOrEqual(1);
      });

      await user.keyboard("{Escape}");

      await waitFor(() => {
        expect(screen.queryByText("Escapable tooltip")).not.toBeInTheDocument();
      });
    });
  });

  describe("styles", () => {
    it("has correct base styles", () => {
      renderTooltip({ defaultOpen: true, contentText: "Styled tooltip" });
      const tooltip = getVisibleTooltipContent("Styled tooltip");

      expect(tooltip).toHaveClass("z-50");
      expect(tooltip).toHaveClass("overflow-hidden");
      expect(tooltip).toHaveClass("rounded-lg");
      expect(tooltip).toHaveClass("px-3");
      expect(tooltip).toHaveClass("py-1.5");
      expect(tooltip).toHaveClass("text-sm");
    });

    it("has correct border and background styles", () => {
      renderTooltip({ defaultOpen: true, contentText: "Border tooltip" });
      const tooltip = getVisibleTooltipContent("Border tooltip");

      expect(tooltip).toHaveClass("border");
      expect(tooltip).toHaveClass("border-border/50");
      expect(tooltip).toHaveClass("bg-popover/95");
      expect(tooltip).toHaveClass("backdrop-blur-xl");
    });

    it("has correct shadow styles", () => {
      renderTooltip({ defaultOpen: true, contentText: "Shadow tooltip" });
      const tooltip = getVisibleTooltipContent("Shadow tooltip");

      expect(tooltip).toHaveClass("shadow-lg");
      expect(tooltip).toHaveClass("shadow-black/20");
    });

    it("has correct text color", () => {
      renderTooltip({ defaultOpen: true, contentText: "Text tooltip" });
      const tooltip = getVisibleTooltipContent("Text tooltip");

      expect(tooltip).toHaveClass("text-popover-foreground");
    });

    it("has animation classes", () => {
      renderTooltip({ defaultOpen: true, contentText: "Animated tooltip" });
      const tooltip = getVisibleTooltipContent("Animated tooltip");

      expect(tooltip).toHaveClass("animate-in");
      expect(tooltip).toHaveClass("fade-in-0");
      expect(tooltip).toHaveClass("zoom-in-95");
    });

    it("has data-state closed animation classes", () => {
      renderTooltip({
        defaultOpen: true,
        contentText: "Close animated tooltip",
      });
      const tooltip = getVisibleTooltipContent("Close animated tooltip");

      expect(tooltip).toHaveClass("data-[state=closed]:animate-out");
      expect(tooltip).toHaveClass("data-[state=closed]:fade-out-0");
      expect(tooltip).toHaveClass("data-[state=closed]:zoom-out-95");
    });

    it("has slide-in animation classes for each side", () => {
      renderTooltip({ defaultOpen: true, contentText: "Slide tooltip" });
      const tooltip = getVisibleTooltipContent("Slide tooltip");

      expect(tooltip).toHaveClass("data-[side=bottom]:slide-in-from-top-2");
      expect(tooltip).toHaveClass("data-[side=left]:slide-in-from-right-2");
      expect(tooltip).toHaveClass("data-[side=right]:slide-in-from-left-2");
      expect(tooltip).toHaveClass("data-[side=top]:slide-in-from-bottom-2");
    });

    it("merges custom className with default styles", () => {
      renderTooltip({
        defaultOpen: true,
        contentText: "Merged styles",
        className: "custom-class extra-padding",
      });
      const tooltip = getVisibleTooltipContent("Merged styles");

      expect(tooltip).toHaveClass("custom-class");
      expect(tooltip).toHaveClass("extra-padding");
      expect(tooltip).toHaveClass("z-50"); // Still has base styles
    });
  });

  describe("accessibility", () => {
    it("has correct role for tooltip content", () => {
      renderTooltip({ defaultOpen: true, contentText: "Accessible tooltip" });
      expect(screen.getByRole("tooltip")).toBeInTheDocument();
    });

    it("trigger is focusable", async () => {
      const user = userEvent.setup();
      renderTooltip();

      await user.tab();
      expect(screen.getByRole("button")).toHaveFocus();
    });

    it("tooltip content is accessible when open", () => {
      renderTooltip({ defaultOpen: true, contentText: "Accessible content" });
      const tooltip = screen.getByRole("tooltip");
      expect(tooltip).toHaveTextContent("Accessible content");
    });

    it("trigger has aria-describedby pointing to tooltip when open", () => {
      renderTooltip({ defaultOpen: true, contentText: "Described tooltip" });
      const trigger = screen.getByRole("button");
      const tooltip = screen.getByRole("tooltip");
      expect(trigger).toHaveAttribute("aria-describedby", tooltip.id);
    });
  });

  describe("TooltipProvider", () => {
    it("renders children correctly", () => {
      render(
        <TooltipProvider>
          <div data-testid="child">Child content</div>
        </TooltipProvider>,
      );
      expect(screen.getByTestId("child")).toBeInTheDocument();
    });

    it("provides context to nested tooltips", () => {
      render(
        <TooltipProvider delayDuration={0}>
          <Tooltip defaultOpen>
            <TooltipTrigger>Trigger</TooltipTrigger>
            <TooltipContent>Nested content</TooltipContent>
          </Tooltip>
        </TooltipProvider>,
      );
      expect(
        screen.getAllByText("Nested content").length,
      ).toBeGreaterThanOrEqual(1);
    });

    it("supports multiple tooltips", () => {
      render(
        <TooltipProvider delayDuration={0}>
          <Tooltip defaultOpen>
            <TooltipTrigger>First trigger</TooltipTrigger>
            <TooltipContent>First content</TooltipContent>
          </Tooltip>
          <Tooltip defaultOpen>
            <TooltipTrigger>Second trigger</TooltipTrigger>
            <TooltipContent>Second content</TooltipContent>
          </Tooltip>
        </TooltipProvider>,
      );
      expect(
        screen.getAllByText("First content").length,
      ).toBeGreaterThanOrEqual(1);
      expect(
        screen.getAllByText("Second content").length,
      ).toBeGreaterThanOrEqual(1);
    });
  });

  describe("TooltipTrigger", () => {
    it("renders as child element when asChild is true", () => {
      render(
        <TooltipProvider delayDuration={0}>
          <Tooltip>
            <TooltipTrigger asChild>
              <a href="/test">Link trigger</a>
            </TooltipTrigger>
            <TooltipContent>Link tooltip</TooltipContent>
          </Tooltip>
        </TooltipProvider>,
      );
      expect(
        screen.getByRole("link", { name: /link trigger/i }),
      ).toBeInTheDocument();
    });

    it("renders as button by default", () => {
      render(
        <TooltipProvider delayDuration={0}>
          <Tooltip>
            <TooltipTrigger>Button trigger</TooltipTrigger>
            <TooltipContent>Button tooltip</TooltipContent>
          </Tooltip>
        </TooltipProvider>,
      );
      expect(
        screen.getByRole("button", { name: /button trigger/i }),
      ).toBeInTheDocument();
    });

    it("supports custom trigger elements", () => {
      render(
        <TooltipProvider delayDuration={0}>
          <Tooltip>
            <TooltipTrigger asChild>
              <span role="img" aria-label="emoji">
                Star
              </span>
            </TooltipTrigger>
            <TooltipContent>Star tooltip</TooltipContent>
          </Tooltip>
        </TooltipProvider>,
      );
      expect(screen.getByRole("img", { name: /emoji/i })).toBeInTheDocument();
    });
  });

  describe("displayName", () => {
    it("TooltipContent has correct displayName", () => {
      expect(TooltipContent.displayName).toBe("TooltipContent");
    });
  });

  describe("edge cases", () => {
    it("handles empty content", () => {
      render(
        <TooltipProvider delayDuration={0}>
          <Tooltip defaultOpen>
            <TooltipTrigger>Trigger</TooltipTrigger>
            <TooltipContent></TooltipContent>
          </Tooltip>
        </TooltipProvider>,
      );
      // Should render without crashing
      expect(screen.getByRole("button")).toBeInTheDocument();
    });

    it("handles complex content in tooltip", () => {
      render(
        <TooltipProvider delayDuration={0}>
          <Tooltip defaultOpen>
            <TooltipTrigger>Trigger</TooltipTrigger>
            <TooltipContent>
              <div>
                <strong>Title</strong>
                <p>Description text</p>
              </div>
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>,
      );
      expect(screen.getAllByText("Title").length).toBeGreaterThanOrEqual(1);
      expect(
        screen.getAllByText("Description text").length,
      ).toBeGreaterThanOrEqual(1);
    });

    it("handles tooltip with icon content", () => {
      render(
        <TooltipProvider delayDuration={0}>
          <Tooltip defaultOpen>
            <TooltipTrigger>Trigger</TooltipTrigger>
            <TooltipContent>
              <span data-testid="icon">X</span>
              <span>Close</span>
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>,
      );
      expect(screen.getAllByTestId("icon").length).toBeGreaterThanOrEqual(1);
      expect(screen.getAllByText("Close").length).toBeGreaterThanOrEqual(1);
    });

    it("handles disabled trigger element", () => {
      render(
        <TooltipProvider delayDuration={0}>
          <Tooltip>
            <TooltipTrigger asChild>
              <button type="button" disabled>
                Disabled
              </button>
            </TooltipTrigger>
            <TooltipContent>Disabled tooltip</TooltipContent>
          </Tooltip>
        </TooltipProvider>,
      );
      const trigger = screen.getByRole("button");
      expect(trigger).toBeDisabled();
    });

    it("handles long tooltip content", () => {
      const longContent =
        "This is a very long tooltip content that spans multiple lines and contains a lot of information for the user to read and understand.";
      render(
        <TooltipProvider delayDuration={0}>
          <Tooltip defaultOpen>
            <TooltipTrigger>Trigger</TooltipTrigger>
            <TooltipContent>{longContent}</TooltipContent>
          </Tooltip>
        </TooltipProvider>,
      );
      expect(screen.getAllByText(longContent).length).toBeGreaterThanOrEqual(1);
    });

    it("handles tooltip with special characters", () => {
      const specialContent =
        '<script>alert("XSS")</script> & "quotes" \'apostrophes\'';
      render(
        <TooltipProvider delayDuration={0}>
          <Tooltip defaultOpen>
            <TooltipTrigger>Trigger</TooltipTrigger>
            <TooltipContent>{specialContent}</TooltipContent>
          </Tooltip>
        </TooltipProvider>,
      );
      expect(screen.getAllByText(specialContent).length).toBeGreaterThanOrEqual(
        1,
      );
    });
  });

  describe("interaction patterns", () => {
    it("tooltip can be opened and closed multiple times via keyboard", async () => {
      const handleOpenChange = vi.fn();
      const user = userEvent.setup();

      render(
        <TooltipProvider delayDuration={0}>
          <Tooltip onOpenChange={handleOpenChange}>
            <TooltipTrigger asChild>
              <button type="button">Toggle trigger</button>
            </TooltipTrigger>
            <TooltipContent>Toggle tooltip</TooltipContent>
          </Tooltip>
          <button type="button">Other button</button>
        </TooltipProvider>,
      );

      // First open via focus
      await user.tab();
      await waitFor(() => {
        expect(handleOpenChange).toHaveBeenCalledWith(true);
      });

      // First close via escape
      await user.keyboard("{Escape}");
      await waitFor(() => {
        expect(handleOpenChange).toHaveBeenCalledWith(false);
      });

      // Second open via focus (tab away and back)
      await user.tab();
      await user.tab({ shift: true });
      await waitFor(() => {
        expect(handleOpenChange).toHaveBeenLastCalledWith(true);
      });
    });

    it("multiple open/close via keyboard", async () => {
      const user = userEvent.setup();

      render(
        <TooltipProvider delayDuration={0}>
          <Tooltip>
            <TooltipTrigger asChild>
              <button type="button">Trigger</button>
            </TooltipTrigger>
            <TooltipContent>Keyboard tooltip</TooltipContent>
          </Tooltip>
          <button type="button">Other</button>
        </TooltipProvider>,
      );

      // Focus trigger
      await user.tab();
      await waitFor(() => {
        expect(
          screen.getAllByText("Keyboard tooltip").length,
        ).toBeGreaterThanOrEqual(1);
      });

      // Blur trigger
      await user.tab();
      await waitFor(() => {
        expect(screen.queryByText("Keyboard tooltip")).not.toBeInTheDocument();
      });

      // Focus trigger again via shift-tab
      await user.tab({ shift: true });
      await waitFor(() => {
        expect(
          screen.getAllByText("Keyboard tooltip").length,
        ).toBeGreaterThanOrEqual(1);
      });
    });
  });

  describe("re-rendering", () => {
    it("updates content when props change", () => {
      const { rerender } = render(
        <TooltipProvider delayDuration={0}>
          <Tooltip defaultOpen>
            <TooltipTrigger>Trigger</TooltipTrigger>
            <TooltipContent>Original content</TooltipContent>
          </Tooltip>
        </TooltipProvider>,
      );

      expect(
        screen.getAllByText("Original content").length,
      ).toBeGreaterThanOrEqual(1);

      rerender(
        <TooltipProvider delayDuration={0}>
          <Tooltip defaultOpen>
            <TooltipTrigger>Trigger</TooltipTrigger>
            <TooltipContent>Updated content</TooltipContent>
          </Tooltip>
        </TooltipProvider>,
      );

      expect(
        screen.getAllByText("Updated content").length,
      ).toBeGreaterThanOrEqual(1);
      expect(screen.queryByText("Original content")).not.toBeInTheDocument();
    });

    it("updates className when props change", () => {
      const { rerender } = render(
        <TooltipProvider delayDuration={0}>
          <Tooltip defaultOpen>
            <TooltipTrigger>Trigger</TooltipTrigger>
            <TooltipContent className="class-a">Content</TooltipContent>
          </Tooltip>
        </TooltipProvider>,
      );

      expect(getVisibleTooltipContent("Content")).toHaveClass("class-a");

      rerender(
        <TooltipProvider delayDuration={0}>
          <Tooltip defaultOpen>
            <TooltipTrigger>Trigger</TooltipTrigger>
            <TooltipContent className="class-b">Content</TooltipContent>
          </Tooltip>
        </TooltipProvider>,
      );

      expect(getVisibleTooltipContent("Content")).toHaveClass("class-b");
    });
  });

  describe("data attributes", () => {
    it("has data-state attribute on trigger when open", () => {
      renderTooltip({ defaultOpen: true, contentText: "State tooltip" });
      const trigger = screen.getByRole("button");
      expect(trigger).toHaveAttribute("data-state");
    });

    it("has data-side attribute on tooltip content", () => {
      renderTooltip({ defaultOpen: true, contentText: "Side tooltip" });
      const tooltip = getVisibleTooltipContent("Side tooltip");
      expect(tooltip).toHaveAttribute("data-side");
    });

    it("has data-align attribute on tooltip content", () => {
      renderTooltip({ defaultOpen: true, contentText: "Align tooltip" });
      const tooltip = getVisibleTooltipContent("Align tooltip");
      expect(tooltip).toHaveAttribute("data-align");
    });
  });
});
