import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SlideOver, BottomSheet } from "../slide-over";

// Mock framer-motion to avoid animation issues in tests
vi.mock("framer-motion", () => ({
  motion: {
    div: ({
      children,
      className,
      onClick,
      initial,
      animate,
      exit,
      transition,
      ...props
    }: React.ComponentProps<"div"> & {
      initial?: unknown;
      animate?: unknown;
      exit?: unknown;
      transition?: unknown;
    }) => (
      <div className={className} onClick={onClick} {...props}>
        {children}
      </div>
    ),
  },
  AnimatePresence: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
}));

describe("SlideOver", () => {
  let originalBodyOverflow: string;

  beforeEach(() => {
    originalBodyOverflow = document.body.style.overflow;
  });

  afterEach(() => {
    document.body.style.overflow = originalBodyOverflow;
  });

  describe("rendering", () => {
    it("does not render content when closed", () => {
      render(
        <SlideOver open={false}>
          <div>Slide Over Content</div>
        </SlideOver>,
      );
      expect(screen.queryByText("Slide Over Content")).not.toBeInTheDocument();
    });

    it("renders content when open", () => {
      render(
        <SlideOver open={true}>
          <div>Slide Over Content</div>
        </SlideOver>,
      );
      expect(screen.getByText("Slide Over Content")).toBeInTheDocument();
    });

    it("renders title when provided", () => {
      render(
        <SlideOver open={true} title="Test Title">
          <div>Content</div>
        </SlideOver>,
      );
      expect(screen.getByText("Test Title")).toBeInTheDocument();
    });

    it("renders description when provided", () => {
      render(
        <SlideOver open={true} title="Title" description="Test Description">
          <div>Content</div>
        </SlideOver>,
      );
      expect(screen.getByText("Test Description")).toBeInTheDocument();
    });

    it("renders title without description", () => {
      render(
        <SlideOver open={true} title="Only Title">
          <div>Content</div>
        </SlideOver>,
      );
      expect(screen.getByText("Only Title")).toBeInTheDocument();
      expect(screen.queryByText("Test Description")).not.toBeInTheDocument();
    });

    it("does not render header when no title or description provided", () => {
      render(
        <SlideOver open={true}>
          <div data-testid="content">Content</div>
        </SlideOver>,
      );
      expect(screen.getByTestId("content")).toBeInTheDocument();
      expect(screen.queryByRole("heading")).not.toBeInTheDocument();
    });

    it("renders children content", () => {
      render(
        <SlideOver open={true}>
          <div data-testid="custom-content">
            <p>Custom paragraph</p>
            <button>Custom button</button>
          </div>
        </SlideOver>,
      );
      expect(screen.getByTestId("custom-content")).toBeInTheDocument();
      expect(screen.getByText("Custom paragraph")).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Custom button" }),
      ).toBeInTheDocument();
    });
  });

  describe("open/close states", () => {
    it("transitions from closed to open", () => {
      const { rerender } = render(
        <SlideOver open={false}>
          <div>Content</div>
        </SlideOver>,
      );
      expect(screen.queryByText("Content")).not.toBeInTheDocument();

      rerender(
        <SlideOver open={true}>
          <div>Content</div>
        </SlideOver>,
      );
      expect(screen.getByText("Content")).toBeInTheDocument();
    });

    it("transitions from open to closed", () => {
      const { rerender } = render(
        <SlideOver open={true}>
          <div>Content</div>
        </SlideOver>,
      );
      expect(screen.getByText("Content")).toBeInTheDocument();

      rerender(
        <SlideOver open={false}>
          <div>Content</div>
        </SlideOver>,
      );
      expect(screen.queryByText("Content")).not.toBeInTheDocument();
    });

    it("defaults to closed when open prop is not provided", () => {
      render(
        <SlideOver>
          <div>Content</div>
        </SlideOver>,
      );
      expect(screen.queryByText("Content")).not.toBeInTheDocument();
    });
  });

  describe("slide direction", () => {
    it("defaults to right side", () => {
      render(
        <SlideOver open={true} data-testid="slide-over">
          <div>Content</div>
        </SlideOver>,
      );
      // When side is 'right', the panel should have 'right-0' class
      const panel = document.querySelector(".right-0");
      expect(panel).toBeInTheDocument();
    });

    it("slides from left when side is left", () => {
      render(
        <SlideOver open={true} side="left">
          <div>Content</div>
        </SlideOver>,
      );
      const panel = document.querySelector(".left-0");
      expect(panel).toBeInTheDocument();
    });

    it("slides from right when side is right", () => {
      render(
        <SlideOver open={true} side="right">
          <div>Content</div>
        </SlideOver>,
      );
      const panel = document.querySelector(".right-0");
      expect(panel).toBeInTheDocument();
    });
  });

  describe("size variants", () => {
    it("applies sm size class", () => {
      render(
        <SlideOver open={true} size="sm">
          <div>Content</div>
        </SlideOver>,
      );
      const panel = document.querySelector(".max-w-sm");
      expect(panel).toBeInTheDocument();
    });

    it("applies md size class (default)", () => {
      render(
        <SlideOver open={true}>
          <div>Content</div>
        </SlideOver>,
      );
      const panel = document.querySelector(".max-w-md");
      expect(panel).toBeInTheDocument();
    });

    it("applies lg size class", () => {
      render(
        <SlideOver open={true} size="lg">
          <div>Content</div>
        </SlideOver>,
      );
      const panel = document.querySelector(".max-w-lg");
      expect(panel).toBeInTheDocument();
    });

    it("applies xl size class", () => {
      render(
        <SlideOver open={true} size="xl">
          <div>Content</div>
        </SlideOver>,
      );
      const panel = document.querySelector(".max-w-xl");
      expect(panel).toBeInTheDocument();
    });

    it("applies full size class", () => {
      render(
        <SlideOver open={true} size="full">
          <div>Content</div>
        </SlideOver>,
      );
      const panel = document.querySelector(".max-w-full");
      expect(panel).toBeInTheDocument();
    });
  });

  describe("close button", () => {
    it("renders close button when title is provided", () => {
      render(
        <SlideOver open={true} title="Title">
          <div>Content</div>
        </SlideOver>,
      );
      expect(screen.getByRole("button", { name: "Close" })).toBeInTheDocument();
    });

    it("calls onClose when close button is clicked", async () => {
      const handleClose = vi.fn();
      const user = userEvent.setup();
      render(
        <SlideOver open={true} title="Title" onClose={handleClose}>
          <div>Content</div>
        </SlideOver>,
      );

      const closeButton = screen.getByRole("button", { name: "Close" });
      await user.click(closeButton);

      expect(handleClose).toHaveBeenCalledTimes(1);
    });

    it("close button has sr-only text for accessibility", () => {
      render(
        <SlideOver open={true} title="Title">
          <div>Content</div>
        </SlideOver>,
      );
      const closeButton = screen.getByRole("button", { name: "Close" });
      expect(closeButton.querySelector(".sr-only")).toHaveTextContent("Close");
    });
  });

  describe("click outside to close", () => {
    it("calls onClose when backdrop is clicked", async () => {
      const handleClose = vi.fn();
      const user = userEvent.setup();
      render(
        <SlideOver open={true} onClose={handleClose}>
          <div>Content</div>
        </SlideOver>,
      );

      // Find the backdrop (it has aria-hidden="true")
      const backdrop = document.querySelector('[aria-hidden="true"]');
      expect(backdrop).toBeInTheDocument();

      await user.click(backdrop!);

      expect(handleClose).toHaveBeenCalledTimes(1);
    });

    it("does not call onClose when clicking inside the panel", async () => {
      const handleClose = vi.fn();
      const user = userEvent.setup();
      render(
        <SlideOver open={true} title="Title" onClose={handleClose}>
          <div data-testid="inner-content">Content</div>
        </SlideOver>,
      );

      const innerContent = screen.getByTestId("inner-content");
      await user.click(innerContent);

      expect(handleClose).not.toHaveBeenCalled();
    });
  });

  describe("escape to close", () => {
    it("calls onClose when Escape key is pressed", async () => {
      const handleClose = vi.fn();
      const user = userEvent.setup();
      render(
        <SlideOver open={true} onClose={handleClose}>
          <div>Content</div>
        </SlideOver>,
      );

      await user.keyboard("{Escape}");

      expect(handleClose).toHaveBeenCalledTimes(1);
    });

    it("does not call onClose when Escape is pressed and panel is closed", async () => {
      const handleClose = vi.fn();
      const user = userEvent.setup();
      render(
        <SlideOver open={false} onClose={handleClose}>
          <div>Content</div>
        </SlideOver>,
      );

      await user.keyboard("{Escape}");

      expect(handleClose).not.toHaveBeenCalled();
    });

    it("does not call onClose when other keys are pressed", async () => {
      const handleClose = vi.fn();
      const user = userEvent.setup();
      render(
        <SlideOver open={true} onClose={handleClose}>
          <div>Content</div>
        </SlideOver>,
      );

      await user.keyboard("{Enter}");
      await user.keyboard("{Tab}");
      await user.keyboard("a");

      expect(handleClose).not.toHaveBeenCalled();
    });
  });

  describe("onClose callback", () => {
    it("handles undefined onClose gracefully", async () => {
      const user = userEvent.setup();
      render(
        <SlideOver open={true} title="Title">
          <div>Content</div>
        </SlideOver>,
      );

      const closeButton = screen.getByRole("button", { name: "Close" });
      // Should not throw
      await user.click(closeButton);
    });

    it("handles undefined onClose when pressing Escape", async () => {
      const user = userEvent.setup();
      render(
        <SlideOver open={true}>
          <div>Content</div>
        </SlideOver>,
      );

      // Should not throw
      await user.keyboard("{Escape}");
    });

    it("handles undefined onClose when clicking backdrop", async () => {
      const user = userEvent.setup();
      render(
        <SlideOver open={true}>
          <div>Content</div>
        </SlideOver>,
      );

      const backdrop = document.querySelector('[aria-hidden="true"]');
      // Should not throw
      await user.click(backdrop!);
    });
  });

  describe("body scroll prevention", () => {
    it("prevents body scroll when open", () => {
      render(
        <SlideOver open={true}>
          <div>Content</div>
        </SlideOver>,
      );
      expect(document.body.style.overflow).toBe("hidden");
    });

    it("restores body scroll when closed", () => {
      const { rerender } = render(
        <SlideOver open={true}>
          <div>Content</div>
        </SlideOver>,
      );
      expect(document.body.style.overflow).toBe("hidden");

      rerender(
        <SlideOver open={false}>
          <div>Content</div>
        </SlideOver>,
      );
      expect(document.body.style.overflow).toBe("");
    });

    it("restores body scroll on unmount", () => {
      const { unmount } = render(
        <SlideOver open={true}>
          <div>Content</div>
        </SlideOver>,
      );
      expect(document.body.style.overflow).toBe("hidden");

      unmount();
      expect(document.body.style.overflow).toBe("");
    });
  });

  describe("title/header rendering", () => {
    it("renders title as h2 element", () => {
      render(
        <SlideOver open={true} title="Test Title">
          <div>Content</div>
        </SlideOver>,
      );
      const title = screen.getByRole("heading", { level: 2 });
      expect(title).toHaveTextContent("Test Title");
    });

    it("applies truncate class to title", () => {
      render(
        <SlideOver open={true} title="Very Long Title That Should Be Truncated">
          <div>Content</div>
        </SlideOver>,
      );
      const title = screen.getByRole("heading", { level: 2 });
      expect(title).toHaveClass("truncate");
    });

    it("renders description with muted foreground styling", () => {
      render(
        <SlideOver open={true} title="Title" description="Test Description">
          <div>Content</div>
        </SlideOver>,
      );
      const description = screen.getByText("Test Description");
      expect(description).toHaveClass("text-muted-foreground");
    });
  });

  describe("custom className", () => {
    it("applies custom className to panel", () => {
      render(
        <SlideOver open={true} className="custom-class">
          <div>Content</div>
        </SlideOver>,
      );
      const panel = document.querySelector(".custom-class");
      expect(panel).toBeInTheDocument();
    });

    it("merges custom className with default classes", () => {
      render(
        <SlideOver open={true} className="custom-class">
          <div>Content</div>
        </SlideOver>,
      );
      const panel = document.querySelector(".custom-class");
      expect(panel).toHaveClass("w-full");
      expect(panel).toHaveClass("flex");
    });
  });

  describe("interactive content", () => {
    it("allows interaction with buttons inside", async () => {
      const handleClick = vi.fn();
      const user = userEvent.setup();
      render(
        <SlideOver open={true}>
          <button onClick={handleClick}>Click me</button>
        </SlideOver>,
      );

      await user.click(screen.getByRole("button", { name: "Click me" }));
      expect(handleClick).toHaveBeenCalledTimes(1);
    });

    it("allows interaction with form inputs", async () => {
      const handleChange = vi.fn();
      const user = userEvent.setup();
      render(
        <SlideOver open={true}>
          <input type="text" onChange={handleChange} placeholder="Enter text" />
        </SlideOver>,
      );

      const input = screen.getByPlaceholderText("Enter text");
      await user.type(input, "test");
      expect(handleChange).toHaveBeenCalled();
    });

    it("renders complex forms inside", () => {
      render(
        <SlideOver open={true} title="Form Panel">
          <form>
            <input type="text" placeholder="Name" />
            <input type="email" placeholder="Email" />
            <select data-testid="select">
              <option>Option 1</option>
              <option>Option 2</option>
            </select>
            <button type="submit">Submit</button>
          </form>
        </SlideOver>,
      );

      expect(screen.getByPlaceholderText("Name")).toBeInTheDocument();
      expect(screen.getByPlaceholderText("Email")).toBeInTheDocument();
      expect(screen.getByTestId("select")).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Submit" }),
      ).toBeInTheDocument();
    });
  });

  describe("styling", () => {
    it("applies fixed positioning", () => {
      render(
        <SlideOver open={true}>
          <div>Content</div>
        </SlideOver>,
      );
      const container = document.querySelector(".fixed.inset-0");
      expect(container).toBeInTheDocument();
    });

    it("applies z-50 for proper stacking", () => {
      render(
        <SlideOver open={true}>
          <div>Content</div>
        </SlideOver>,
      );
      const container = document.querySelector(".z-50");
      expect(container).toBeInTheDocument();
    });

    it("applies backdrop blur to overlay", () => {
      render(
        <SlideOver open={true}>
          <div>Content</div>
        </SlideOver>,
      );
      const backdrop = document.querySelector(".backdrop-blur-sm");
      expect(backdrop).toBeInTheDocument();
    });

    it("applies shadow to panel", () => {
      render(
        <SlideOver open={true}>
          <div>Content</div>
        </SlideOver>,
      );
      const panel = document.querySelector(".shadow-2xl");
      expect(panel).toBeInTheDocument();
    });
  });

  describe("edge cases", () => {
    it("handles empty children", () => {
      render(<SlideOver open={true} title="Empty Panel" />);
      expect(screen.getByText("Empty Panel")).toBeInTheDocument();
    });

    it("handles rapid open/close cycles", async () => {
      const handleClose = vi.fn();
      const { rerender } = render(
        <SlideOver open={true} onClose={handleClose}>
          <div>Content</div>
        </SlideOver>,
      );

      // Rapid state changes
      rerender(
        <SlideOver open={false} onClose={handleClose}>
          <div>Content</div>
        </SlideOver>,
      );
      rerender(
        <SlideOver open={true} onClose={handleClose}>
          <div>Content</div>
        </SlideOver>,
      );
      rerender(
        <SlideOver open={false} onClose={handleClose}>
          <div>Content</div>
        </SlideOver>,
      );

      expect(screen.queryByText("Content")).not.toBeInTheDocument();
    });

    it("handles multiple SlideOvers on the page", () => {
      render(
        <>
          <SlideOver open={true} title="First Panel">
            <div>First Content</div>
          </SlideOver>
          <SlideOver open={true} title="Second Panel">
            <div>Second Content</div>
          </SlideOver>
        </>,
      );

      expect(screen.getByText("First Content")).toBeInTheDocument();
      expect(screen.getByText("Second Content")).toBeInTheDocument();
    });
  });
});

describe("BottomSheet", () => {
  let originalBodyOverflow: string;

  beforeEach(() => {
    originalBodyOverflow = document.body.style.overflow;
  });

  afterEach(() => {
    document.body.style.overflow = originalBodyOverflow;
  });

  describe("rendering", () => {
    it("does not render content when closed", () => {
      render(
        <BottomSheet open={false}>
          <div>Bottom Sheet Content</div>
        </BottomSheet>,
      );
      expect(
        screen.queryByText("Bottom Sheet Content"),
      ).not.toBeInTheDocument();
    });

    it("renders content when open", () => {
      render(
        <BottomSheet open={true}>
          <div>Bottom Sheet Content</div>
        </BottomSheet>,
      );
      expect(screen.getByText("Bottom Sheet Content")).toBeInTheDocument();
    });

    it("renders title when provided", () => {
      render(
        <BottomSheet open={true} title="Sheet Title">
          <div>Content</div>
        </BottomSheet>,
      );
      expect(screen.getByText("Sheet Title")).toBeInTheDocument();
    });

    it("renders close button when title is provided", () => {
      render(
        <BottomSheet open={true} title="Title">
          <div>Content</div>
        </BottomSheet>,
      );
      expect(screen.getByRole("button")).toBeInTheDocument();
    });

    it("does not render title section when no title provided", () => {
      render(
        <BottomSheet open={true}>
          <div data-testid="content">Content</div>
        </BottomSheet>,
      );
      expect(screen.getByTestId("content")).toBeInTheDocument();
      expect(screen.queryByRole("heading")).not.toBeInTheDocument();
    });

    it("renders drag handle", () => {
      render(
        <BottomSheet open={true}>
          <div>Content</div>
        </BottomSheet>,
      );
      // The drag handle is a div with w-10 h-1 classes
      const handle = document.querySelector(".w-10.h-1");
      expect(handle).toBeInTheDocument();
    });
  });

  describe("open/close states", () => {
    it("transitions from closed to open", () => {
      const { rerender } = render(
        <BottomSheet open={false}>
          <div>Content</div>
        </BottomSheet>,
      );
      expect(screen.queryByText("Content")).not.toBeInTheDocument();

      rerender(
        <BottomSheet open={true}>
          <div>Content</div>
        </BottomSheet>,
      );
      expect(screen.getByText("Content")).toBeInTheDocument();
    });

    it("transitions from open to closed", () => {
      const { rerender } = render(
        <BottomSheet open={true}>
          <div>Content</div>
        </BottomSheet>,
      );
      expect(screen.getByText("Content")).toBeInTheDocument();

      rerender(
        <BottomSheet open={false}>
          <div>Content</div>
        </BottomSheet>,
      );
      expect(screen.queryByText("Content")).not.toBeInTheDocument();
    });
  });

  describe("close button", () => {
    it("calls onClose when close button is clicked", async () => {
      const handleClose = vi.fn();
      const user = userEvent.setup();
      render(
        <BottomSheet open={true} title="Title" onClose={handleClose}>
          <div>Content</div>
        </BottomSheet>,
      );

      const closeButton = screen.getByRole("button");
      await user.click(closeButton);

      expect(handleClose).toHaveBeenCalledTimes(1);
    });
  });

  describe("click outside to close", () => {
    it("calls onClose when backdrop is clicked", async () => {
      const handleClose = vi.fn();
      const user = userEvent.setup();
      render(
        <BottomSheet open={true} onClose={handleClose}>
          <div>Content</div>
        </BottomSheet>,
      );

      // Find the backdrop (the first motion.div without specific content)
      const container = document.querySelector(".fixed.inset-0.z-50");
      const backdrop = container?.querySelector(
        ".absolute.inset-0.bg-black\\/50",
      );
      expect(backdrop).toBeInTheDocument();

      await user.click(backdrop!);

      expect(handleClose).toHaveBeenCalledTimes(1);
    });
  });

  describe("escape to close", () => {
    it("calls onClose when Escape key is pressed", async () => {
      const handleClose = vi.fn();
      const user = userEvent.setup();
      render(
        <BottomSheet open={true} onClose={handleClose}>
          <div>Content</div>
        </BottomSheet>,
      );

      await user.keyboard("{Escape}");

      expect(handleClose).toHaveBeenCalledTimes(1);
    });

    it("does not call onClose when Escape is pressed and sheet is closed", async () => {
      const handleClose = vi.fn();
      const user = userEvent.setup();
      render(
        <BottomSheet open={false} onClose={handleClose}>
          <div>Content</div>
        </BottomSheet>,
      );

      await user.keyboard("{Escape}");

      expect(handleClose).not.toHaveBeenCalled();
    });
  });

  describe("custom className", () => {
    it("applies custom className to sheet", () => {
      render(
        <BottomSheet open={true} className="custom-sheet-class">
          <div>Content</div>
        </BottomSheet>,
      );
      const sheet = document.querySelector(".custom-sheet-class");
      expect(sheet).toBeInTheDocument();
    });
  });

  describe("styling", () => {
    it("applies rounded top corners", () => {
      render(
        <BottomSheet open={true}>
          <div>Content</div>
        </BottomSheet>,
      );
      const sheet = document.querySelector(".rounded-t-2xl");
      expect(sheet).toBeInTheDocument();
    });

    it("applies max height constraint", () => {
      render(
        <BottomSheet open={true}>
          <div>Content</div>
        </BottomSheet>,
      );
      const sheet = document.querySelector(".max-h-\\[85vh\\]");
      expect(sheet).toBeInTheDocument();
    });

    it("is hidden on large screens (lg:hidden)", () => {
      render(
        <BottomSheet open={true}>
          <div>Content</div>
        </BottomSheet>,
      );
      const container = document.querySelector(".lg\\:hidden");
      expect(container).toBeInTheDocument();
    });

    it("positions at bottom of screen", () => {
      render(
        <BottomSheet open={true}>
          <div>Content</div>
        </BottomSheet>,
      );
      const sheet = document.querySelector(".bottom-0.inset-x-0");
      expect(sheet).toBeInTheDocument();
    });
  });

  describe("interactive content", () => {
    it("allows interaction with buttons inside", async () => {
      const handleClick = vi.fn();
      const user = userEvent.setup();
      render(
        <BottomSheet open={true}>
          <button onClick={handleClick}>Action Button</button>
        </BottomSheet>,
      );

      await user.click(screen.getByRole("button", { name: "Action Button" }));
      expect(handleClick).toHaveBeenCalledTimes(1);
    });

    it("renders list content", () => {
      render(
        <BottomSheet open={true} title="Options">
          <ul>
            <li>Option 1</li>
            <li>Option 2</li>
            <li>Option 3</li>
          </ul>
        </BottomSheet>,
      );

      expect(screen.getByText("Option 1")).toBeInTheDocument();
      expect(screen.getByText("Option 2")).toBeInTheDocument();
      expect(screen.getByText("Option 3")).toBeInTheDocument();
    });
  });

  describe("edge cases", () => {
    it("handles undefined onClose gracefully", async () => {
      const user = userEvent.setup();
      render(
        <BottomSheet open={true} title="Title">
          <div>Content</div>
        </BottomSheet>,
      );

      const closeButton = screen.getByRole("button");
      // Should not throw
      await user.click(closeButton);
    });

    it("handles empty children", () => {
      render(<BottomSheet open={true} title="Empty Sheet" />);
      expect(screen.getByText("Empty Sheet")).toBeInTheDocument();
    });
  });
});
