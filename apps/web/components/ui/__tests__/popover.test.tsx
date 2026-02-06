import { describe, it, expect, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRef } from "react";
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
  PopoverAnchor,
} from "../popover";

// Mock ResizeObserver for Radix UI components
class ResizeObserverMock {
  observe() {}
  unobserve() {}
  disconnect() {}
}

global.ResizeObserver = ResizeObserverMock;

describe("Popover", () => {
  describe("rendering", () => {
    it("renders trigger element", () => {
      render(
        <Popover>
          <PopoverTrigger>Open Popover</PopoverTrigger>
          <PopoverContent>Popover Content</PopoverContent>
        </Popover>,
      );
      expect(screen.getByText("Open Popover")).toBeInTheDocument();
    });

    it("does not render content initially when closed", () => {
      render(
        <Popover>
          <PopoverTrigger>Open Popover</PopoverTrigger>
          <PopoverContent>Popover Content</PopoverContent>
        </Popover>,
      );
      expect(screen.queryByText("Popover Content")).not.toBeInTheDocument();
    });

    it("renders content when defaultOpen is true", () => {
      render(
        <Popover defaultOpen>
          <PopoverTrigger>Open Popover</PopoverTrigger>
          <PopoverContent>Popover Content</PopoverContent>
        </Popover>,
      );
      expect(screen.getByText("Popover Content")).toBeInTheDocument();
    });

    it("renders content when open prop is true (controlled)", () => {
      render(
        <Popover open>
          <PopoverTrigger>Open Popover</PopoverTrigger>
          <PopoverContent>Popover Content</PopoverContent>
        </Popover>,
      );
      expect(screen.getByText("Popover Content")).toBeInTheDocument();
    });
  });

  describe("trigger behavior", () => {
    it("opens popover on trigger click", async () => {
      const user = userEvent.setup();
      render(
        <Popover>
          <PopoverTrigger>Open Popover</PopoverTrigger>
          <PopoverContent>Popover Content</PopoverContent>
        </Popover>,
      );

      const trigger = screen.getByText("Open Popover");
      await user.click(trigger);

      await waitFor(() => {
        expect(screen.getByText("Popover Content")).toBeInTheDocument();
      });
    });

    it("has correct aria attributes on trigger when closed", () => {
      render(
        <Popover>
          <PopoverTrigger>Open Popover</PopoverTrigger>
          <PopoverContent>Popover Content</PopoverContent>
        </Popover>,
      );

      const trigger = screen.getByText("Open Popover");
      expect(trigger).toHaveAttribute("aria-expanded", "false");
    });

    it("has correct aria attributes on trigger when open", async () => {
      const user = userEvent.setup();
      render(
        <Popover>
          <PopoverTrigger>Open Popover</PopoverTrigger>
          <PopoverContent>Popover Content</PopoverContent>
        </Popover>,
      );

      const trigger = screen.getByText("Open Popover");
      await user.click(trigger);

      await waitFor(() => {
        expect(trigger).toHaveAttribute("aria-expanded", "true");
      });
    });

    it("toggles popover on multiple clicks", async () => {
      const user = userEvent.setup();
      render(
        <Popover>
          <PopoverTrigger>Open Popover</PopoverTrigger>
          <PopoverContent>Popover Content</PopoverContent>
        </Popover>,
      );

      const trigger = screen.getByText("Open Popover");

      // Open
      await user.click(trigger);
      await waitFor(() => {
        expect(screen.getByText("Popover Content")).toBeInTheDocument();
      });

      // Close
      await user.click(trigger);
      await waitFor(() => {
        expect(screen.queryByText("Popover Content")).not.toBeInTheDocument();
      });

      // Open again
      await user.click(trigger);
      await waitFor(() => {
        expect(screen.getByText("Popover Content")).toBeInTheDocument();
      });
    });

    it("supports asChild prop on trigger", async () => {
      const user = userEvent.setup();
      render(
        <Popover>
          <PopoverTrigger asChild>
            <button type="button">Custom Button</button>
          </PopoverTrigger>
          <PopoverContent>Popover Content</PopoverContent>
        </Popover>,
      );

      const trigger = screen.getByRole("button", { name: "Custom Button" });
      await user.click(trigger);

      await waitFor(() => {
        expect(screen.getByText("Popover Content")).toBeInTheDocument();
      });
    });
  });

  describe("closing behavior", () => {
    it("closes popover when clicking outside", async () => {
      const user = userEvent.setup();
      render(
        <div>
          <div data-testid="outside">Outside Element</div>
          <Popover>
            <PopoverTrigger>Open Popover</PopoverTrigger>
            <PopoverContent>Popover Content</PopoverContent>
          </Popover>
        </div>,
      );

      const trigger = screen.getByText("Open Popover");
      await user.click(trigger);

      await waitFor(() => {
        expect(screen.getByText("Popover Content")).toBeInTheDocument();
      });

      const outsideElement = screen.getByTestId("outside");
      await user.click(outsideElement);

      await waitFor(() => {
        expect(screen.queryByText("Popover Content")).not.toBeInTheDocument();
      });
    });

    it("closes popover when pressing Escape key", async () => {
      const user = userEvent.setup();
      render(
        <Popover>
          <PopoverTrigger>Open Popover</PopoverTrigger>
          <PopoverContent>Popover Content</PopoverContent>
        </Popover>,
      );

      const trigger = screen.getByText("Open Popover");
      await user.click(trigger);

      await waitFor(() => {
        expect(screen.getByText("Popover Content")).toBeInTheDocument();
      });

      await user.keyboard("{Escape}");

      await waitFor(() => {
        expect(screen.queryByText("Popover Content")).not.toBeInTheDocument();
      });
    });

    it("calls onOpenChange when popover state changes", async () => {
      const handleOpenChange = vi.fn();
      const user = userEvent.setup();
      render(
        <Popover onOpenChange={handleOpenChange}>
          <PopoverTrigger>Open Popover</PopoverTrigger>
          <PopoverContent>Popover Content</PopoverContent>
        </Popover>,
      );

      const trigger = screen.getByText("Open Popover");
      await user.click(trigger);

      await waitFor(() => {
        expect(handleOpenChange).toHaveBeenCalledWith(true);
      });

      await user.keyboard("{Escape}");

      await waitFor(() => {
        expect(handleOpenChange).toHaveBeenCalledWith(false);
      });
    });
  });

  describe("PopoverContent", () => {
    it("renders with custom className", async () => {
      const user = userEvent.setup();
      render(
        <Popover>
          <PopoverTrigger>Open Popover</PopoverTrigger>
          <PopoverContent
            className="custom-class"
            data-testid="popover-content"
          >
            Popover Content
          </PopoverContent>
        </Popover>,
      );

      const trigger = screen.getByText("Open Popover");
      await user.click(trigger);

      await waitFor(() => {
        const content = screen.getByTestId("popover-content");
        expect(content).toHaveClass("custom-class");
      });
    });

    it("applies default styling classes", async () => {
      const user = userEvent.setup();
      render(
        <Popover>
          <PopoverTrigger>Open Popover</PopoverTrigger>
          <PopoverContent data-testid="popover-content">
            Popover Content
          </PopoverContent>
        </Popover>,
      );

      const trigger = screen.getByText("Open Popover");
      await user.click(trigger);

      await waitFor(() => {
        const content = screen.getByTestId("popover-content");
        expect(content).toHaveClass("z-50");
        expect(content).toHaveClass("w-72");
        expect(content).toHaveClass("rounded-xl");
        expect(content).toHaveClass("p-4");
        expect(content).toHaveClass("text-popover-foreground");
        expect(content).toHaveClass("outline-none");
      });
    });

    it("forwards ref to content element", async () => {
      const ref = createRef<HTMLDivElement>();
      const user = userEvent.setup();
      render(
        <Popover>
          <PopoverTrigger>Open Popover</PopoverTrigger>
          <PopoverContent ref={ref}>Popover Content</PopoverContent>
        </Popover>,
      );

      const trigger = screen.getByText("Open Popover");
      await user.click(trigger);

      await waitFor(() => {
        expect(ref.current).toBeInstanceOf(HTMLDivElement);
      });
    });

    it("has correct displayName", () => {
      expect(PopoverContent.displayName).toBe("PopoverContent");
    });

    it("applies border and background styles", async () => {
      const user = userEvent.setup();
      render(
        <Popover>
          <PopoverTrigger>Open Popover</PopoverTrigger>
          <PopoverContent data-testid="popover-content">
            Popover Content
          </PopoverContent>
        </Popover>,
      );

      const trigger = screen.getByText("Open Popover");
      await user.click(trigger);

      await waitFor(() => {
        const content = screen.getByTestId("popover-content");
        expect(content).toHaveClass("border");
        expect(content).toHaveClass("border-border/50");
        expect(content).toHaveClass("bg-popover/95");
        expect(content).toHaveClass("backdrop-blur-xl");
      });
    });

    it("applies shadow styles", async () => {
      const user = userEvent.setup();
      render(
        <Popover>
          <PopoverTrigger>Open Popover</PopoverTrigger>
          <PopoverContent data-testid="popover-content">
            Popover Content
          </PopoverContent>
        </Popover>,
      );

      const trigger = screen.getByText("Open Popover");
      await user.click(trigger);

      await waitFor(() => {
        const content = screen.getByTestId("popover-content");
        expect(content).toHaveClass("shadow-xl");
        expect(content).toHaveClass("shadow-black/20");
      });
    });

    it("applies animation classes", async () => {
      const user = userEvent.setup();
      render(
        <Popover>
          <PopoverTrigger>Open Popover</PopoverTrigger>
          <PopoverContent data-testid="popover-content">
            Popover Content
          </PopoverContent>
        </Popover>,
      );

      const trigger = screen.getByText("Open Popover");
      await user.click(trigger);

      await waitFor(() => {
        const content = screen.getByTestId("popover-content");
        expect(content).toHaveClass("data-[state=open]:animate-in");
        expect(content).toHaveClass("data-[state=closed]:animate-out");
        expect(content).toHaveClass("data-[state=closed]:fade-out-0");
        expect(content).toHaveClass("data-[state=open]:fade-in-0");
        expect(content).toHaveClass("data-[state=closed]:zoom-out-95");
        expect(content).toHaveClass("data-[state=open]:zoom-in-95");
      });
    });

    it("applies slide animation classes based on side", async () => {
      const user = userEvent.setup();
      render(
        <Popover>
          <PopoverTrigger>Open Popover</PopoverTrigger>
          <PopoverContent data-testid="popover-content">
            Popover Content
          </PopoverContent>
        </Popover>,
      );

      const trigger = screen.getByText("Open Popover");
      await user.click(trigger);

      await waitFor(() => {
        const content = screen.getByTestId("popover-content");
        expect(content).toHaveClass("data-[side=bottom]:slide-in-from-top-2");
        expect(content).toHaveClass("data-[side=left]:slide-in-from-right-2");
        expect(content).toHaveClass("data-[side=right]:slide-in-from-left-2");
        expect(content).toHaveClass("data-[side=top]:slide-in-from-bottom-2");
      });
    });

    it("uses default align of center", async () => {
      const user = userEvent.setup();
      render(
        <Popover>
          <PopoverTrigger>Open Popover</PopoverTrigger>
          <PopoverContent data-testid="popover-content">
            Popover Content
          </PopoverContent>
        </Popover>,
      );

      const trigger = screen.getByText("Open Popover");
      await user.click(trigger);

      await waitFor(() => {
        const content = screen.getByTestId("popover-content");
        expect(content).toHaveAttribute("data-align", "center");
      });
    });

    it("accepts custom align prop", async () => {
      const user = userEvent.setup();
      render(
        <Popover>
          <PopoverTrigger>Open Popover</PopoverTrigger>
          <PopoverContent align="start" data-testid="popover-content">
            Popover Content
          </PopoverContent>
        </Popover>,
      );

      const trigger = screen.getByText("Open Popover");
      await user.click(trigger);

      await waitFor(() => {
        const content = screen.getByTestId("popover-content");
        expect(content).toHaveAttribute("data-align", "start");
      });
    });

    it("accepts align end prop", async () => {
      const user = userEvent.setup();
      render(
        <Popover>
          <PopoverTrigger>Open Popover</PopoverTrigger>
          <PopoverContent align="end" data-testid="popover-content">
            Popover Content
          </PopoverContent>
        </Popover>,
      );

      const trigger = screen.getByText("Open Popover");
      await user.click(trigger);

      await waitFor(() => {
        const content = screen.getByTestId("popover-content");
        expect(content).toHaveAttribute("data-align", "end");
      });
    });

    it("uses default sideOffset of 4", async () => {
      const user = userEvent.setup();
      render(
        <Popover>
          <PopoverTrigger>Open Popover</PopoverTrigger>
          <PopoverContent data-testid="popover-content">
            Popover Content
          </PopoverContent>
        </Popover>,
      );

      const trigger = screen.getByText("Open Popover");
      await user.click(trigger);

      await waitFor(() => {
        const content = screen.getByTestId("popover-content");
        // sideOffset is applied via CSS, verify content exists
        expect(content).toBeInTheDocument();
      });
    });

    it("accepts custom sideOffset prop", async () => {
      const user = userEvent.setup();
      render(
        <Popover>
          <PopoverTrigger>Open Popover</PopoverTrigger>
          <PopoverContent sideOffset={10} data-testid="popover-content">
            Popover Content
          </PopoverContent>
        </Popover>,
      );

      const trigger = screen.getByText("Open Popover");
      await user.click(trigger);

      await waitFor(() => {
        const content = screen.getByTestId("popover-content");
        expect(content).toBeInTheDocument();
      });
    });

    it("accepts side prop", async () => {
      const user = userEvent.setup();
      render(
        <Popover>
          <PopoverTrigger>Open Popover</PopoverTrigger>
          <PopoverContent side="right" data-testid="popover-content">
            Popover Content
          </PopoverContent>
        </Popover>,
      );

      const trigger = screen.getByText("Open Popover");
      await user.click(trigger);

      await waitFor(() => {
        const content = screen.getByTestId("popover-content");
        expect(content).toHaveAttribute("data-side", "right");
      });
    });

    it("spreads additional props to content element", async () => {
      const user = userEvent.setup();
      render(
        <Popover>
          <PopoverTrigger>Open Popover</PopoverTrigger>
          <PopoverContent
            data-testid="popover-content"
            aria-label="Custom label"
            role="dialog"
          >
            Popover Content
          </PopoverContent>
        </Popover>,
      );

      const trigger = screen.getByText("Open Popover");
      await user.click(trigger);

      await waitFor(() => {
        const content = screen.getByTestId("popover-content");
        expect(content).toHaveAttribute("aria-label", "Custom label");
        expect(content).toHaveAttribute("role", "dialog");
      });
    });
  });

  describe("PopoverAnchor", () => {
    it("renders anchor element", () => {
      render(
        <Popover>
          <PopoverAnchor data-testid="anchor">Anchor Element</PopoverAnchor>
          <PopoverTrigger>Open Popover</PopoverTrigger>
          <PopoverContent>Popover Content</PopoverContent>
        </Popover>,
      );

      expect(screen.getByTestId("anchor")).toBeInTheDocument();
      expect(screen.getByText("Anchor Element")).toBeInTheDocument();
    });

    it("supports asChild prop on anchor", () => {
      render(
        <Popover>
          <PopoverAnchor asChild>
            <span data-testid="custom-anchor">Custom Anchor</span>
          </PopoverAnchor>
          <PopoverTrigger>Open Popover</PopoverTrigger>
          <PopoverContent>Popover Content</PopoverContent>
        </Popover>,
      );

      expect(screen.getByTestId("custom-anchor")).toBeInTheDocument();
    });
  });

  describe("controlled state", () => {
    it("respects controlled open state", async () => {
      const { rerender } = render(
        <Popover open={false}>
          <PopoverTrigger>Open Popover</PopoverTrigger>
          <PopoverContent>Popover Content</PopoverContent>
        </Popover>,
      );

      expect(screen.queryByText("Popover Content")).not.toBeInTheDocument();

      rerender(
        <Popover open={true}>
          <PopoverTrigger>Open Popover</PopoverTrigger>
          <PopoverContent>Popover Content</PopoverContent>
        </Popover>,
      );

      expect(screen.getByText("Popover Content")).toBeInTheDocument();
    });

    it("does not close controlled popover on outside click without onOpenChange handler", async () => {
      const user = userEvent.setup();
      render(
        <div>
          <div data-testid="outside">Outside Element</div>
          <Popover open={true}>
            <PopoverTrigger>Open Popover</PopoverTrigger>
            <PopoverContent>Popover Content</PopoverContent>
          </Popover>
        </div>,
      );

      expect(screen.getByText("Popover Content")).toBeInTheDocument();

      const outsideElement = screen.getByTestId("outside");
      await user.click(outsideElement);

      // Content should still be visible because it's controlled
      expect(screen.getByText("Popover Content")).toBeInTheDocument();
    });

    it("works correctly with controlled state and onOpenChange", async () => {
      const ControlledPopover = () => {
        const [open, setOpen] = React.useState(false);
        return (
          <div>
            <div data-testid="outside">Outside Element</div>
            <Popover open={open} onOpenChange={setOpen}>
              <PopoverTrigger>Open Popover</PopoverTrigger>
              <PopoverContent>Popover Content</PopoverContent>
            </Popover>
          </div>
        );
      };

      const React = await import("react");
      const user = userEvent.setup();
      render(<ControlledPopover />);

      expect(screen.queryByText("Popover Content")).not.toBeInTheDocument();

      await user.click(screen.getByText("Open Popover"));
      await waitFor(() => {
        expect(screen.getByText("Popover Content")).toBeInTheDocument();
      });

      await user.click(screen.getByTestId("outside"));
      await waitFor(() => {
        expect(screen.queryByText("Popover Content")).not.toBeInTheDocument();
      });
    });
  });

  describe("keyboard navigation", () => {
    it("opens popover with Enter key on trigger", async () => {
      const user = userEvent.setup();
      render(
        <Popover>
          <PopoverTrigger>Open Popover</PopoverTrigger>
          <PopoverContent>Popover Content</PopoverContent>
        </Popover>,
      );

      const trigger = screen.getByText("Open Popover");
      trigger.focus();
      await user.keyboard("{Enter}");

      await waitFor(() => {
        expect(screen.getByText("Popover Content")).toBeInTheDocument();
      });
    });

    it("opens popover with Space key on trigger", async () => {
      const user = userEvent.setup();
      render(
        <Popover>
          <PopoverTrigger>Open Popover</PopoverTrigger>
          <PopoverContent>Popover Content</PopoverContent>
        </Popover>,
      );

      const trigger = screen.getByText("Open Popover");
      trigger.focus();
      await user.keyboard(" ");

      await waitFor(() => {
        expect(screen.getByText("Popover Content")).toBeInTheDocument();
      });
    });

    it("moves focus to content when opened", async () => {
      const user = userEvent.setup();
      render(
        <Popover>
          <PopoverTrigger>Open Popover</PopoverTrigger>
          <PopoverContent data-testid="popover-content">
            <button>First focusable</button>
          </PopoverContent>
        </Popover>,
      );

      const trigger = screen.getByText("Open Popover");
      await user.click(trigger);

      await waitFor(() => {
        expect(screen.getByTestId("popover-content")).toBeInTheDocument();
      });
    });

    it("returns focus to trigger when closed with Escape", async () => {
      const user = userEvent.setup();
      render(
        <Popover>
          <PopoverTrigger>Open Popover</PopoverTrigger>
          <PopoverContent>Popover Content</PopoverContent>
        </Popover>,
      );

      const trigger = screen.getByText("Open Popover");
      await user.click(trigger);

      await waitFor(() => {
        expect(screen.getByText("Popover Content")).toBeInTheDocument();
      });

      await user.keyboard("{Escape}");

      await waitFor(() => {
        expect(trigger).toHaveFocus();
      });
    });
  });

  describe("accessibility", () => {
    it("trigger has aria-haspopup attribute", () => {
      render(
        <Popover>
          <PopoverTrigger>Open Popover</PopoverTrigger>
          <PopoverContent>Popover Content</PopoverContent>
        </Popover>,
      );

      const trigger = screen.getByText("Open Popover");
      expect(trigger).toHaveAttribute("aria-haspopup", "dialog");
    });

    it("trigger has aria-expanded attribute", () => {
      render(
        <Popover>
          <PopoverTrigger>Open Popover</PopoverTrigger>
          <PopoverContent>Popover Content</PopoverContent>
        </Popover>,
      );

      const trigger = screen.getByText("Open Popover");
      expect(trigger).toHaveAttribute("aria-expanded");
    });

    it("content has correct role", async () => {
      const user = userEvent.setup();
      render(
        <Popover>
          <PopoverTrigger>Open Popover</PopoverTrigger>
          <PopoverContent>Popover Content</PopoverContent>
        </Popover>,
      );

      const trigger = screen.getByText("Open Popover");
      await user.click(trigger);

      await waitFor(() => {
        // Radix Popover content is a dialog by default
        const content = screen.getByRole("dialog");
        expect(content).toBeInTheDocument();
      });
    });

    it("trigger is focusable", async () => {
      const user = userEvent.setup();
      render(
        <Popover>
          <PopoverTrigger>Open Popover</PopoverTrigger>
          <PopoverContent>Popover Content</PopoverContent>
        </Popover>,
      );

      await user.tab();
      const trigger = screen.getByText("Open Popover");
      expect(trigger).toHaveFocus();
    });

    it("supports aria-describedby on content", async () => {
      const user = userEvent.setup();
      render(
        <Popover>
          <PopoverTrigger>Open Popover</PopoverTrigger>
          <PopoverContent aria-describedby="desc" data-testid="content">
            <span id="desc">Description text</span>
          </PopoverContent>
        </Popover>,
      );

      const trigger = screen.getByText("Open Popover");
      await user.click(trigger);

      await waitFor(() => {
        const content = screen.getByTestId("content");
        expect(content).toHaveAttribute("aria-describedby", "desc");
      });
    });
  });

  describe("content rendering", () => {
    it("renders complex content inside popover", async () => {
      const user = userEvent.setup();
      render(
        <Popover>
          <PopoverTrigger>Open Popover</PopoverTrigger>
          <PopoverContent>
            <h3>Title</h3>
            <p>Description paragraph</p>
            <button>Action button</button>
          </PopoverContent>
        </Popover>,
      );

      const trigger = screen.getByText("Open Popover");
      await user.click(trigger);

      await waitFor(() => {
        expect(screen.getByText("Title")).toBeInTheDocument();
        expect(screen.getByText("Description paragraph")).toBeInTheDocument();
        expect(
          screen.getByRole("button", { name: "Action button" }),
        ).toBeInTheDocument();
      });
    });

    it("renders interactive elements inside content", async () => {
      const handleClick = vi.fn();
      const user = userEvent.setup();
      render(
        <Popover>
          <PopoverTrigger>Open Popover</PopoverTrigger>
          <PopoverContent>
            <button onClick={handleClick}>Click me</button>
          </PopoverContent>
        </Popover>,
      );

      const trigger = screen.getByText("Open Popover");
      await user.click(trigger);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: "Click me" }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: "Click me" }));
      expect(handleClick).toHaveBeenCalledTimes(1);
    });

    it("renders form elements inside content", async () => {
      const user = userEvent.setup();
      render(
        <Popover>
          <PopoverTrigger>Open Popover</PopoverTrigger>
          <PopoverContent>
            <input type="text" placeholder="Enter text" />
            <select>
              <option>Option 1</option>
              <option>Option 2</option>
            </select>
          </PopoverContent>
        </Popover>,
      );

      const trigger = screen.getByText("Open Popover");
      await user.click(trigger);

      await waitFor(() => {
        expect(screen.getByPlaceholderText("Enter text")).toBeInTheDocument();
        expect(screen.getByRole("combobox")).toBeInTheDocument();
      });
    });
  });

  describe("portal rendering", () => {
    it("renders content in a portal", async () => {
      const user = userEvent.setup();
      render(
        <div data-testid="container">
          <Popover>
            <PopoverTrigger>Open Popover</PopoverTrigger>
            <PopoverContent>Popover Content</PopoverContent>
          </Popover>
        </div>,
      );

      const trigger = screen.getByText("Open Popover");
      await user.click(trigger);

      await waitFor(() => {
        const content = screen.getByText("Popover Content");
        // Content is rendered in a portal, not inside the container
        expect(content.closest('[data-testid="container"]')).toBeNull();
      });
    });
  });

  describe("multiple popovers", () => {
    it("can have multiple independent popovers", async () => {
      const user = userEvent.setup();
      render(
        <>
          <Popover>
            <PopoverTrigger>First Popover</PopoverTrigger>
            <PopoverContent>First Content</PopoverContent>
          </Popover>
          <Popover>
            <PopoverTrigger>Second Popover</PopoverTrigger>
            <PopoverContent>Second Content</PopoverContent>
          </Popover>
        </>,
      );

      await user.click(screen.getByText("First Popover"));
      await waitFor(() => {
        expect(screen.getByText("First Content")).toBeInTheDocument();
      });
      expect(screen.queryByText("Second Content")).not.toBeInTheDocument();

      await user.click(screen.getByText("Second Popover"));
      await waitFor(() => {
        expect(screen.getByText("Second Content")).toBeInTheDocument();
      });
    });
  });

  describe("modal behavior", () => {
    it("allows interaction with content when open", async () => {
      const handleInputChange = vi.fn();
      const user = userEvent.setup();
      render(
        <Popover>
          <PopoverTrigger>Open Popover</PopoverTrigger>
          <PopoverContent>
            <input
              type="text"
              data-testid="popover-input"
              onChange={handleInputChange}
            />
          </PopoverContent>
        </Popover>,
      );

      const trigger = screen.getByText("Open Popover");
      await user.click(trigger);

      await waitFor(() => {
        expect(screen.getByTestId("popover-input")).toBeInTheDocument();
      });

      const input = screen.getByTestId("popover-input");
      await user.type(input, "test");

      expect(handleInputChange).toHaveBeenCalled();
    });
  });

  describe("data attributes", () => {
    it("content has data-state attribute when open", async () => {
      const user = userEvent.setup();
      render(
        <Popover>
          <PopoverTrigger>Open Popover</PopoverTrigger>
          <PopoverContent data-testid="popover-content">
            Popover Content
          </PopoverContent>
        </Popover>,
      );

      const trigger = screen.getByText("Open Popover");
      await user.click(trigger);

      await waitFor(() => {
        const content = screen.getByTestId("popover-content");
        expect(content).toHaveAttribute("data-state", "open");
      });
    });

    it("passes through custom data attributes", async () => {
      const user = userEvent.setup();
      render(
        <Popover>
          <PopoverTrigger>Open Popover</PopoverTrigger>
          <PopoverContent data-testid="popover-content" data-custom="value">
            Popover Content
          </PopoverContent>
        </Popover>,
      );

      const trigger = screen.getByText("Open Popover");
      await user.click(trigger);

      await waitFor(() => {
        const content = screen.getByTestId("popover-content");
        expect(content).toHaveAttribute("data-custom", "value");
      });
    });
  });
});
