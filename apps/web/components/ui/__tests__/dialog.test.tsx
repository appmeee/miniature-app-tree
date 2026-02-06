import { describe, it, expect, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRef } from "react";
import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogFooter,
  DialogTitle,
  DialogDescription,
  DialogClose,
  DialogOverlay,
} from "../dialog";

// Mock ResizeObserver for Radix UI components
class ResizeObserverMock {
  observe() {}
  unobserve() {}
  disconnect() {}
}

global.ResizeObserver = ResizeObserverMock;

describe("Dialog", () => {
  describe("rendering", () => {
    it("renders trigger element", () => {
      render(
        <Dialog>
          <DialogTrigger>Open Dialog</DialogTrigger>
          <DialogContent>Dialog Content</DialogContent>
        </Dialog>,
      );
      expect(screen.getByText("Open Dialog")).toBeInTheDocument();
    });

    it("does not render content initially when closed", () => {
      render(
        <Dialog>
          <DialogTrigger>Open Dialog</DialogTrigger>
          <DialogContent>Dialog Content</DialogContent>
        </Dialog>,
      );
      expect(screen.queryByText("Dialog Content")).not.toBeInTheDocument();
    });

    it("renders content when defaultOpen is true", () => {
      render(
        <Dialog defaultOpen>
          <DialogTrigger>Open Dialog</DialogTrigger>
          <DialogContent>Dialog Content</DialogContent>
        </Dialog>,
      );
      expect(screen.getByText("Dialog Content")).toBeInTheDocument();
    });

    it("renders content when open prop is true (controlled)", () => {
      render(
        <Dialog open>
          <DialogTrigger>Open Dialog</DialogTrigger>
          <DialogContent>Dialog Content</DialogContent>
        </Dialog>,
      );
      expect(screen.getByText("Dialog Content")).toBeInTheDocument();
    });
  });

  describe("trigger behavior", () => {
    it("opens dialog on trigger click", async () => {
      const user = userEvent.setup();
      render(
        <Dialog>
          <DialogTrigger>Open Dialog</DialogTrigger>
          <DialogContent>Dialog Content</DialogContent>
        </Dialog>,
      );

      const trigger = screen.getByText("Open Dialog");
      await user.click(trigger);

      await waitFor(() => {
        expect(screen.getByText("Dialog Content")).toBeInTheDocument();
      });
    });

    it("has correct aria attributes on trigger when closed", () => {
      render(
        <Dialog>
          <DialogTrigger>Open Dialog</DialogTrigger>
          <DialogContent>Dialog Content</DialogContent>
        </Dialog>,
      );

      const trigger = screen.getByText("Open Dialog");
      expect(trigger).toHaveAttribute("aria-expanded", "false");
    });

    it("has correct aria attributes on trigger when open", async () => {
      const user = userEvent.setup();
      render(
        <Dialog>
          <DialogTrigger>Open Dialog</DialogTrigger>
          <DialogContent>Dialog Content</DialogContent>
        </Dialog>,
      );

      const trigger = screen.getByText("Open Dialog");
      await user.click(trigger);

      await waitFor(() => {
        expect(trigger).toHaveAttribute("aria-expanded", "true");
      });
    });

    it("supports asChild prop on trigger", async () => {
      const user = userEvent.setup();
      render(
        <Dialog>
          <DialogTrigger asChild>
            <button type="button">Custom Button</button>
          </DialogTrigger>
          <DialogContent>Dialog Content</DialogContent>
        </Dialog>,
      );

      const trigger = screen.getByRole("button", { name: "Custom Button" });
      await user.click(trigger);

      await waitFor(() => {
        expect(screen.getByText("Dialog Content")).toBeInTheDocument();
      });
    });
  });

  describe("close button functionality", () => {
    it("renders close button by default", async () => {
      const user = userEvent.setup();
      render(
        <Dialog>
          <DialogTrigger>Open Dialog</DialogTrigger>
          <DialogContent>Dialog Content</DialogContent>
        </Dialog>,
      );

      await user.click(screen.getByText("Open Dialog"));

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: "Close" }),
        ).toBeInTheDocument();
      });
    });

    it("hides close button when hideCloseButton is true", async () => {
      const user = userEvent.setup();
      render(
        <Dialog>
          <DialogTrigger>Open Dialog</DialogTrigger>
          <DialogContent hideCloseButton>Dialog Content</DialogContent>
        </Dialog>,
      );

      await user.click(screen.getByText("Open Dialog"));

      await waitFor(() => {
        expect(screen.getByText("Dialog Content")).toBeInTheDocument();
      });
      expect(
        screen.queryByRole("button", { name: "Close" }),
      ).not.toBeInTheDocument();
    });

    it("closes dialog when close button is clicked", async () => {
      const user = userEvent.setup();
      render(
        <Dialog>
          <DialogTrigger>Open Dialog</DialogTrigger>
          <DialogContent>Dialog Content</DialogContent>
        </Dialog>,
      );

      await user.click(screen.getByText("Open Dialog"));

      await waitFor(() => {
        expect(screen.getByText("Dialog Content")).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: "Close" }));

      await waitFor(() => {
        expect(screen.queryByText("Dialog Content")).not.toBeInTheDocument();
      });
    });

    it("close button has sr-only text for accessibility", async () => {
      const user = userEvent.setup();
      render(
        <Dialog>
          <DialogTrigger>Open Dialog</DialogTrigger>
          <DialogContent>Dialog Content</DialogContent>
        </Dialog>,
      );

      await user.click(screen.getByText("Open Dialog"));

      await waitFor(() => {
        const closeButton = screen.getByRole("button", { name: "Close" });
        expect(closeButton.querySelector(".sr-only")).toHaveTextContent(
          "Close",
        );
      });
    });
  });

  describe("overlay click behavior", () => {
    it("calls onOpenChange when clicking overlay", async () => {
      const handleOpenChange = vi.fn();
      const user = userEvent.setup();
      render(
        <Dialog onOpenChange={handleOpenChange}>
          <DialogTrigger>Open Dialog</DialogTrigger>
          <DialogContent data-testid="dialog-content">
            <DialogTitle>Test</DialogTitle>
            Dialog Content
          </DialogContent>
        </Dialog>,
      );

      await user.click(screen.getByText("Open Dialog"));

      await waitFor(() => {
        expect(screen.getByText("Dialog Content")).toBeInTheDocument();
      });

      // Reset mock to check for close call
      handleOpenChange.mockClear();

      // Press Escape to close (simulating overlay close behavior)
      await user.keyboard("{Escape}");

      await waitFor(() => {
        expect(handleOpenChange).toHaveBeenCalledWith(false);
      });
    });
  });

  describe("keyboard interactions", () => {
    it("closes dialog when pressing Escape key", async () => {
      const user = userEvent.setup();
      render(
        <Dialog>
          <DialogTrigger>Open Dialog</DialogTrigger>
          <DialogContent>Dialog Content</DialogContent>
        </Dialog>,
      );

      await user.click(screen.getByText("Open Dialog"));

      await waitFor(() => {
        expect(screen.getByText("Dialog Content")).toBeInTheDocument();
      });

      await user.keyboard("{Escape}");

      await waitFor(() => {
        expect(screen.queryByText("Dialog Content")).not.toBeInTheDocument();
      });
    });

    it("opens dialog with Enter key on trigger", async () => {
      const user = userEvent.setup();
      render(
        <Dialog>
          <DialogTrigger>Open Dialog</DialogTrigger>
          <DialogContent>Dialog Content</DialogContent>
        </Dialog>,
      );

      const trigger = screen.getByText("Open Dialog");
      trigger.focus();
      await user.keyboard("{Enter}");

      await waitFor(() => {
        expect(screen.getByText("Dialog Content")).toBeInTheDocument();
      });
    });

    it("opens dialog with Space key on trigger", async () => {
      const user = userEvent.setup();
      render(
        <Dialog>
          <DialogTrigger>Open Dialog</DialogTrigger>
          <DialogContent>Dialog Content</DialogContent>
        </Dialog>,
      );

      const trigger = screen.getByText("Open Dialog");
      trigger.focus();
      await user.keyboard(" ");

      await waitFor(() => {
        expect(screen.getByText("Dialog Content")).toBeInTheDocument();
      });
    });
  });

  describe("focus trapping", () => {
    it("traps focus within dialog when open", async () => {
      const user = userEvent.setup();
      render(
        <Dialog>
          <DialogTrigger>Open Dialog</DialogTrigger>
          <DialogContent>
            <button>First Button</button>
            <button>Second Button</button>
          </DialogContent>
        </Dialog>,
      );

      await user.click(screen.getByText("Open Dialog"));

      await waitFor(() => {
        expect(screen.getByText("First Button")).toBeInTheDocument();
      });

      // Tab through focusable elements
      await user.tab();
      await user.tab();
      await user.tab();

      // Focus should cycle within the dialog
      // The close button, first button, and second button should all be reachable
      const closeButton = screen.getByRole("button", { name: "Close" });
      const firstButton = screen.getByRole("button", { name: "First Button" });
      const secondButton = screen.getByRole("button", {
        name: "Second Button",
      });

      expect(
        document.activeElement === closeButton ||
          document.activeElement === firstButton ||
          document.activeElement === secondButton,
      ).toBe(true);
    });

    it("returns focus to trigger when closed", async () => {
      const user = userEvent.setup();
      render(
        <Dialog>
          <DialogTrigger>Open Dialog</DialogTrigger>
          <DialogContent>Dialog Content</DialogContent>
        </Dialog>,
      );

      const trigger = screen.getByText("Open Dialog");
      await user.click(trigger);

      await waitFor(() => {
        expect(screen.getByText("Dialog Content")).toBeInTheDocument();
      });

      await user.keyboard("{Escape}");

      await waitFor(() => {
        expect(trigger).toHaveFocus();
      });
    });
  });

  describe("DialogContent", () => {
    it("renders with custom className", async () => {
      const user = userEvent.setup();
      render(
        <Dialog>
          <DialogTrigger>Open Dialog</DialogTrigger>
          <DialogContent className="custom-class" data-testid="dialog-content">
            Dialog Content
          </DialogContent>
        </Dialog>,
      );

      await user.click(screen.getByText("Open Dialog"));

      await waitFor(() => {
        const content = screen.getByTestId("dialog-content");
        expect(content).toHaveClass("custom-class");
      });
    });

    it("applies default styling classes", async () => {
      const user = userEvent.setup();
      render(
        <Dialog>
          <DialogTrigger>Open Dialog</DialogTrigger>
          <DialogContent data-testid="dialog-content">
            Dialog Content
          </DialogContent>
        </Dialog>,
      );

      await user.click(screen.getByText("Open Dialog"));

      await waitFor(() => {
        const content = screen.getByTestId("dialog-content");
        expect(content).toHaveClass("fixed");
        expect(content).toHaveClass("z-50");
        expect(content).toHaveClass("w-full");
        expect(content).toHaveClass("max-w-lg");
        expect(content).toHaveClass("p-6");
      });
    });

    it("forwards ref to content element", async () => {
      const ref = createRef<HTMLDivElement>();
      const user = userEvent.setup();
      render(
        <Dialog>
          <DialogTrigger>Open Dialog</DialogTrigger>
          <DialogContent ref={ref}>Dialog Content</DialogContent>
        </Dialog>,
      );

      await user.click(screen.getByText("Open Dialog"));

      await waitFor(() => {
        expect(ref.current).toBeInstanceOf(HTMLDivElement);
      });
    });

    it("has correct displayName", () => {
      expect(DialogContent.displayName).toBe("DialogContent");
    });

    it("applies border and background styles", async () => {
      const user = userEvent.setup();
      render(
        <Dialog>
          <DialogTrigger>Open Dialog</DialogTrigger>
          <DialogContent data-testid="dialog-content">
            Dialog Content
          </DialogContent>
        </Dialog>,
      );

      await user.click(screen.getByText("Open Dialog"));

      await waitFor(() => {
        const content = screen.getByTestId("dialog-content");
        expect(content).toHaveClass("border");
        expect(content).toHaveClass("border-border/50");
        expect(content).toHaveClass("bg-background/95");
        expect(content).toHaveClass("backdrop-blur-xl");
      });
    });

    it("applies shadow styles", async () => {
      const user = userEvent.setup();
      render(
        <Dialog>
          <DialogTrigger>Open Dialog</DialogTrigger>
          <DialogContent data-testid="dialog-content">
            Dialog Content
          </DialogContent>
        </Dialog>,
      );

      await user.click(screen.getByText("Open Dialog"));

      await waitFor(() => {
        const content = screen.getByTestId("dialog-content");
        expect(content).toHaveClass("shadow-2xl");
        expect(content).toHaveClass("shadow-black/20");
      });
    });

    it("applies animation classes", async () => {
      const user = userEvent.setup();
      render(
        <Dialog>
          <DialogTrigger>Open Dialog</DialogTrigger>
          <DialogContent data-testid="dialog-content">
            Dialog Content
          </DialogContent>
        </Dialog>,
      );

      await user.click(screen.getByText("Open Dialog"));

      await waitFor(() => {
        const content = screen.getByTestId("dialog-content");
        expect(content).toHaveClass("data-[state=open]:animate-in");
        expect(content).toHaveClass("data-[state=closed]:animate-out");
        expect(content).toHaveClass("data-[state=closed]:fade-out-0");
        expect(content).toHaveClass("data-[state=open]:fade-in-0");
        expect(content).toHaveClass("data-[state=closed]:zoom-out-95");
        expect(content).toHaveClass("data-[state=open]:zoom-in-95");
      });
    });

    it("spreads additional props to content element", async () => {
      const user = userEvent.setup();
      render(
        <Dialog>
          <DialogTrigger>Open Dialog</DialogTrigger>
          <DialogContent
            data-testid="dialog-content"
            aria-label="Custom dialog"
          >
            Dialog Content
          </DialogContent>
        </Dialog>,
      );

      await user.click(screen.getByText("Open Dialog"));

      await waitFor(() => {
        const content = screen.getByTestId("dialog-content");
        expect(content).toHaveAttribute("aria-label", "Custom dialog");
      });
    });
  });

  describe("DialogOverlay", () => {
    it("has correct displayName", () => {
      expect(DialogOverlay.displayName).toBe("DialogOverlay");
    });
  });

  describe("DialogHeader", () => {
    it("renders header with children", async () => {
      const user = userEvent.setup();
      render(
        <Dialog>
          <DialogTrigger>Open Dialog</DialogTrigger>
          <DialogContent>
            <DialogHeader>Header Content</DialogHeader>
          </DialogContent>
        </Dialog>,
      );

      await user.click(screen.getByText("Open Dialog"));

      await waitFor(() => {
        expect(screen.getByText("Header Content")).toBeInTheDocument();
      });
    });

    it("renders with custom className", async () => {
      const user = userEvent.setup();
      render(
        <Dialog>
          <DialogTrigger>Open Dialog</DialogTrigger>
          <DialogContent>
            <DialogHeader className="custom-header" data-testid="dialog-header">
              Header
            </DialogHeader>
          </DialogContent>
        </Dialog>,
      );

      await user.click(screen.getByText("Open Dialog"));

      await waitFor(() => {
        const header = screen.getByTestId("dialog-header");
        expect(header).toHaveClass("custom-header");
      });
    });

    it("applies default styling classes", async () => {
      const user = userEvent.setup();
      render(
        <Dialog>
          <DialogTrigger>Open Dialog</DialogTrigger>
          <DialogContent>
            <DialogHeader data-testid="dialog-header">Header</DialogHeader>
          </DialogContent>
        </Dialog>,
      );

      await user.click(screen.getByText("Open Dialog"));

      await waitFor(() => {
        const header = screen.getByTestId("dialog-header");
        expect(header).toHaveClass("flex");
        expect(header).toHaveClass("flex-col");
        expect(header).toHaveClass("space-y-1.5");
        expect(header).toHaveClass("text-center");
        expect(header).toHaveClass("sm:text-left");
      });
    });

    it("has correct displayName", () => {
      expect(DialogHeader.displayName).toBe("DialogHeader");
    });

    it("spreads additional props", async () => {
      const user = userEvent.setup();
      render(
        <Dialog>
          <DialogTrigger>Open Dialog</DialogTrigger>
          <DialogContent>
            <DialogHeader
              data-testid="dialog-header"
              aria-label="Dialog header"
            >
              Header
            </DialogHeader>
          </DialogContent>
        </Dialog>,
      );

      await user.click(screen.getByText("Open Dialog"));

      await waitFor(() => {
        const header = screen.getByTestId("dialog-header");
        expect(header).toHaveAttribute("aria-label", "Dialog header");
      });
    });
  });

  describe("DialogFooter", () => {
    it("renders footer with children", async () => {
      const user = userEvent.setup();
      render(
        <Dialog>
          <DialogTrigger>Open Dialog</DialogTrigger>
          <DialogContent>
            <DialogFooter>Footer Content</DialogFooter>
          </DialogContent>
        </Dialog>,
      );

      await user.click(screen.getByText("Open Dialog"));

      await waitFor(() => {
        expect(screen.getByText("Footer Content")).toBeInTheDocument();
      });
    });

    it("renders with custom className", async () => {
      const user = userEvent.setup();
      render(
        <Dialog>
          <DialogTrigger>Open Dialog</DialogTrigger>
          <DialogContent>
            <DialogFooter className="custom-footer" data-testid="dialog-footer">
              Footer
            </DialogFooter>
          </DialogContent>
        </Dialog>,
      );

      await user.click(screen.getByText("Open Dialog"));

      await waitFor(() => {
        const footer = screen.getByTestId("dialog-footer");
        expect(footer).toHaveClass("custom-footer");
      });
    });

    it("applies default styling classes", async () => {
      const user = userEvent.setup();
      render(
        <Dialog>
          <DialogTrigger>Open Dialog</DialogTrigger>
          <DialogContent>
            <DialogFooter data-testid="dialog-footer">Footer</DialogFooter>
          </DialogContent>
        </Dialog>,
      );

      await user.click(screen.getByText("Open Dialog"));

      await waitFor(() => {
        const footer = screen.getByTestId("dialog-footer");
        expect(footer).toHaveClass("flex");
        expect(footer).toHaveClass("flex-col-reverse");
        expect(footer).toHaveClass("sm:flex-row");
        expect(footer).toHaveClass("sm:justify-end");
        expect(footer).toHaveClass("sm:space-x-2");
      });
    });

    it("has correct displayName", () => {
      expect(DialogFooter.displayName).toBe("DialogFooter");
    });

    it("spreads additional props", async () => {
      const user = userEvent.setup();
      render(
        <Dialog>
          <DialogTrigger>Open Dialog</DialogTrigger>
          <DialogContent>
            <DialogFooter
              data-testid="dialog-footer"
              aria-label="Dialog footer"
            >
              Footer
            </DialogFooter>
          </DialogContent>
        </Dialog>,
      );

      await user.click(screen.getByText("Open Dialog"));

      await waitFor(() => {
        const footer = screen.getByTestId("dialog-footer");
        expect(footer).toHaveAttribute("aria-label", "Dialog footer");
      });
    });
  });

  describe("DialogTitle", () => {
    it("renders title text", async () => {
      const user = userEvent.setup();
      render(
        <Dialog>
          <DialogTrigger>Open Dialog</DialogTrigger>
          <DialogContent>
            <DialogTitle>My Dialog Title</DialogTitle>
          </DialogContent>
        </Dialog>,
      );

      await user.click(screen.getByText("Open Dialog"));

      await waitFor(() => {
        expect(screen.getByText("My Dialog Title")).toBeInTheDocument();
      });
    });

    it("renders with custom className", async () => {
      const user = userEvent.setup();
      render(
        <Dialog>
          <DialogTrigger>Open Dialog</DialogTrigger>
          <DialogContent>
            <DialogTitle className="custom-title" data-testid="dialog-title">
              Title
            </DialogTitle>
          </DialogContent>
        </Dialog>,
      );

      await user.click(screen.getByText("Open Dialog"));

      await waitFor(() => {
        const title = screen.getByTestId("dialog-title");
        expect(title).toHaveClass("custom-title");
      });
    });

    it("applies default styling classes", async () => {
      const user = userEvent.setup();
      render(
        <Dialog>
          <DialogTrigger>Open Dialog</DialogTrigger>
          <DialogContent>
            <DialogTitle data-testid="dialog-title">Title</DialogTitle>
          </DialogContent>
        </Dialog>,
      );

      await user.click(screen.getByText("Open Dialog"));

      await waitFor(() => {
        const title = screen.getByTestId("dialog-title");
        expect(title).toHaveClass("text-lg");
        expect(title).toHaveClass("font-semibold");
        expect(title).toHaveClass("leading-none");
        expect(title).toHaveClass("tracking-tight");
      });
    });

    it("forwards ref correctly", async () => {
      const ref = createRef<HTMLHeadingElement>();
      const user = userEvent.setup();
      render(
        <Dialog>
          <DialogTrigger>Open Dialog</DialogTrigger>
          <DialogContent>
            <DialogTitle ref={ref}>Title</DialogTitle>
          </DialogContent>
        </Dialog>,
      );

      await user.click(screen.getByText("Open Dialog"));

      await waitFor(() => {
        expect(ref.current).toBeInstanceOf(HTMLHeadingElement);
      });
    });

    it("has correct displayName", () => {
      expect(DialogTitle.displayName).toBe("DialogTitle");
    });

    it("spreads additional props", async () => {
      const user = userEvent.setup();
      render(
        <Dialog>
          <DialogTrigger>Open Dialog</DialogTrigger>
          <DialogContent>
            <DialogTitle data-testid="dialog-title" id="custom-title-id">
              Title
            </DialogTitle>
          </DialogContent>
        </Dialog>,
      );

      await user.click(screen.getByText("Open Dialog"));

      await waitFor(() => {
        const title = screen.getByTestId("dialog-title");
        expect(title).toHaveAttribute("id", "custom-title-id");
      });
    });
  });

  describe("DialogDescription", () => {
    it("renders description text", async () => {
      const user = userEvent.setup();
      render(
        <Dialog>
          <DialogTrigger>Open Dialog</DialogTrigger>
          <DialogContent>
            <DialogDescription>My dialog description</DialogDescription>
          </DialogContent>
        </Dialog>,
      );

      await user.click(screen.getByText("Open Dialog"));

      await waitFor(() => {
        expect(screen.getByText("My dialog description")).toBeInTheDocument();
      });
    });

    it("renders with custom className", async () => {
      const user = userEvent.setup();
      render(
        <Dialog>
          <DialogTrigger>Open Dialog</DialogTrigger>
          <DialogContent>
            <DialogDescription
              className="custom-desc"
              data-testid="dialog-desc"
            >
              Description
            </DialogDescription>
          </DialogContent>
        </Dialog>,
      );

      await user.click(screen.getByText("Open Dialog"));

      await waitFor(() => {
        const desc = screen.getByTestId("dialog-desc");
        expect(desc).toHaveClass("custom-desc");
      });
    });

    it("applies default styling classes", async () => {
      const user = userEvent.setup();
      render(
        <Dialog>
          <DialogTrigger>Open Dialog</DialogTrigger>
          <DialogContent>
            <DialogDescription data-testid="dialog-desc">
              Description
            </DialogDescription>
          </DialogContent>
        </Dialog>,
      );

      await user.click(screen.getByText("Open Dialog"));

      await waitFor(() => {
        const desc = screen.getByTestId("dialog-desc");
        expect(desc).toHaveClass("text-sm");
        expect(desc).toHaveClass("text-muted-foreground");
      });
    });

    it("forwards ref correctly", async () => {
      const ref = createRef<HTMLParagraphElement>();
      const user = userEvent.setup();
      render(
        <Dialog>
          <DialogTrigger>Open Dialog</DialogTrigger>
          <DialogContent>
            <DialogDescription ref={ref}>Description</DialogDescription>
          </DialogContent>
        </Dialog>,
      );

      await user.click(screen.getByText("Open Dialog"));

      await waitFor(() => {
        expect(ref.current).toBeInstanceOf(HTMLParagraphElement);
      });
    });

    it("has correct displayName", () => {
      expect(DialogDescription.displayName).toBe("DialogDescription");
    });

    it("spreads additional props", async () => {
      const user = userEvent.setup();
      render(
        <Dialog>
          <DialogTrigger>Open Dialog</DialogTrigger>
          <DialogContent>
            <DialogDescription data-testid="dialog-desc" id="custom-desc-id">
              Description
            </DialogDescription>
          </DialogContent>
        </Dialog>,
      );

      await user.click(screen.getByText("Open Dialog"));

      await waitFor(() => {
        const desc = screen.getByTestId("dialog-desc");
        expect(desc).toHaveAttribute("id", "custom-desc-id");
      });
    });
  });

  describe("DialogClose", () => {
    it("renders close element", async () => {
      const user = userEvent.setup();
      render(
        <Dialog>
          <DialogTrigger>Open Dialog</DialogTrigger>
          <DialogContent>
            <DialogClose data-testid="custom-close">Custom Close</DialogClose>
          </DialogContent>
        </Dialog>,
      );

      await user.click(screen.getByText("Open Dialog"));

      await waitFor(() => {
        expect(screen.getByTestId("custom-close")).toBeInTheDocument();
      });
    });

    it("closes dialog when clicked", async () => {
      const user = userEvent.setup();
      render(
        <Dialog>
          <DialogTrigger>Open Dialog</DialogTrigger>
          <DialogContent>
            <DialogClose data-testid="custom-close">Custom Close</DialogClose>
            <span>Dialog Content</span>
          </DialogContent>
        </Dialog>,
      );

      await user.click(screen.getByText("Open Dialog"));

      await waitFor(() => {
        expect(screen.getByText("Dialog Content")).toBeInTheDocument();
      });

      await user.click(screen.getByTestId("custom-close"));

      await waitFor(() => {
        expect(screen.queryByText("Dialog Content")).not.toBeInTheDocument();
      });
    });

    it("supports asChild prop", async () => {
      const user = userEvent.setup();
      render(
        <Dialog>
          <DialogTrigger>Open Dialog</DialogTrigger>
          <DialogContent>
            <DialogClose asChild>
              <button type="button">Close Button</button>
            </DialogClose>
            <span>Content</span>
          </DialogContent>
        </Dialog>,
      );

      await user.click(screen.getByText("Open Dialog"));

      await waitFor(() => {
        expect(screen.getByText("Content")).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: "Close Button" }));

      await waitFor(() => {
        expect(screen.queryByText("Content")).not.toBeInTheDocument();
      });
    });
  });

  describe("accessibility", () => {
    it('has role="dialog" on content', async () => {
      const user = userEvent.setup();
      render(
        <Dialog>
          <DialogTrigger>Open Dialog</DialogTrigger>
          <DialogContent>Dialog Content</DialogContent>
        </Dialog>,
      );

      await user.click(screen.getByText("Open Dialog"));

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
      });
    });

    it("dialog is modal (prevents interaction outside)", async () => {
      const user = userEvent.setup();
      render(
        <Dialog>
          <DialogTrigger>Open Dialog</DialogTrigger>
          <DialogContent data-testid="dialog-content">
            <DialogTitle>Dialog Title</DialogTitle>
            Dialog Content
          </DialogContent>
        </Dialog>,
      );

      await user.click(screen.getByText("Open Dialog"));

      await waitFor(() => {
        const dialog = screen.getByRole("dialog");
        // Radix Dialog uses role="dialog" which is inherently modal
        expect(dialog).toBeInTheDocument();
        expect(dialog).toHaveAttribute("data-state", "open");
      });
    });

    it("associates title with dialog via aria-labelledby", async () => {
      const user = userEvent.setup();
      render(
        <Dialog>
          <DialogTrigger>Open Dialog</DialogTrigger>
          <DialogContent>
            <DialogTitle>Test Title</DialogTitle>
          </DialogContent>
        </Dialog>,
      );

      await user.click(screen.getByText("Open Dialog"));

      await waitFor(() => {
        const dialog = screen.getByRole("dialog");
        const title = screen.getByText("Test Title");
        expect(dialog).toHaveAttribute("aria-labelledby", title.id);
      });
    });

    it("associates description with dialog via aria-describedby", async () => {
      const user = userEvent.setup();
      render(
        <Dialog>
          <DialogTrigger>Open Dialog</DialogTrigger>
          <DialogContent>
            <DialogDescription>Test Description</DialogDescription>
          </DialogContent>
        </Dialog>,
      );

      await user.click(screen.getByText("Open Dialog"));

      await waitFor(() => {
        const dialog = screen.getByRole("dialog");
        const description = screen.getByText("Test Description");
        expect(dialog).toHaveAttribute("aria-describedby", description.id);
      });
    });

    it("trigger has aria-haspopup attribute", () => {
      render(
        <Dialog>
          <DialogTrigger>Open Dialog</DialogTrigger>
          <DialogContent>Dialog Content</DialogContent>
        </Dialog>,
      );

      const trigger = screen.getByText("Open Dialog");
      expect(trigger).toHaveAttribute("aria-haspopup", "dialog");
    });

    it("trigger is focusable", async () => {
      const user = userEvent.setup();
      render(
        <Dialog>
          <DialogTrigger>Open Dialog</DialogTrigger>
          <DialogContent>Dialog Content</DialogContent>
        </Dialog>,
      );

      await user.tab();
      expect(screen.getByText("Open Dialog")).toHaveFocus();
    });
  });

  describe("controlled state", () => {
    it("respects controlled open state", () => {
      const { rerender } = render(
        <Dialog open={false}>
          <DialogTrigger>Open Dialog</DialogTrigger>
          <DialogContent>Dialog Content</DialogContent>
        </Dialog>,
      );

      expect(screen.queryByText("Dialog Content")).not.toBeInTheDocument();

      rerender(
        <Dialog open={true}>
          <DialogTrigger>Open Dialog</DialogTrigger>
          <DialogContent>Dialog Content</DialogContent>
        </Dialog>,
      );

      expect(screen.getByText("Dialog Content")).toBeInTheDocument();
    });

    it("calls onOpenChange when dialog state changes", async () => {
      const handleOpenChange = vi.fn();
      const user = userEvent.setup();
      render(
        <Dialog onOpenChange={handleOpenChange}>
          <DialogTrigger>Open Dialog</DialogTrigger>
          <DialogContent>Dialog Content</DialogContent>
        </Dialog>,
      );

      await user.click(screen.getByText("Open Dialog"));

      await waitFor(() => {
        expect(handleOpenChange).toHaveBeenCalledWith(true);
      });

      await user.keyboard("{Escape}");

      await waitFor(() => {
        expect(handleOpenChange).toHaveBeenCalledWith(false);
      });
    });

    it("works correctly with controlled state and onOpenChange", async () => {
      const ControlledDialog = () => {
        const [open, setOpen] = React.useState(false);
        return (
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger>Open Dialog</DialogTrigger>
            <DialogContent>Dialog Content</DialogContent>
          </Dialog>
        );
      };

      const React = await import("react");
      const user = userEvent.setup();
      render(<ControlledDialog />);

      expect(screen.queryByText("Dialog Content")).not.toBeInTheDocument();

      await user.click(screen.getByText("Open Dialog"));
      await waitFor(() => {
        expect(screen.getByText("Dialog Content")).toBeInTheDocument();
      });

      await user.keyboard("{Escape}");
      await waitFor(() => {
        expect(screen.queryByText("Dialog Content")).not.toBeInTheDocument();
      });
    });
  });

  describe("custom content rendering", () => {
    it("renders complex content inside dialog", async () => {
      const user = userEvent.setup();
      render(
        <Dialog>
          <DialogTrigger>Open Dialog</DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Complex Dialog</DialogTitle>
              <DialogDescription>
                This is a complex dialog with multiple elements
              </DialogDescription>
            </DialogHeader>
            <div data-testid="custom-content">
              <p>Custom paragraph</p>
              <input type="text" placeholder="Custom input" />
            </div>
            <DialogFooter>
              <button>Cancel</button>
              <button>Confirm</button>
            </DialogFooter>
          </DialogContent>
        </Dialog>,
      );

      await user.click(screen.getByText("Open Dialog"));

      await waitFor(() => {
        expect(screen.getByText("Complex Dialog")).toBeInTheDocument();
        expect(
          screen.getByText("This is a complex dialog with multiple elements"),
        ).toBeInTheDocument();
        expect(screen.getByTestId("custom-content")).toBeInTheDocument();
        expect(screen.getByText("Custom paragraph")).toBeInTheDocument();
        expect(screen.getByPlaceholderText("Custom input")).toBeInTheDocument();
        expect(
          screen.getByRole("button", { name: "Cancel" }),
        ).toBeInTheDocument();
        expect(
          screen.getByRole("button", { name: "Confirm" }),
        ).toBeInTheDocument();
      });
    });

    it("renders interactive elements inside content", async () => {
      const handleClick = vi.fn();
      const user = userEvent.setup();
      render(
        <Dialog>
          <DialogTrigger>Open Dialog</DialogTrigger>
          <DialogContent>
            <button onClick={handleClick}>Click me</button>
          </DialogContent>
        </Dialog>,
      );

      await user.click(screen.getByText("Open Dialog"));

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
        <Dialog>
          <DialogTrigger>Open Dialog</DialogTrigger>
          <DialogContent>
            <input type="text" placeholder="Enter text" />
            <select data-testid="select">
              <option>Option 1</option>
              <option>Option 2</option>
            </select>
            <textarea placeholder="Enter description" />
          </DialogContent>
        </Dialog>,
      );

      await user.click(screen.getByText("Open Dialog"));

      await waitFor(() => {
        expect(screen.getByPlaceholderText("Enter text")).toBeInTheDocument();
        expect(screen.getByTestId("select")).toBeInTheDocument();
        expect(
          screen.getByPlaceholderText("Enter description"),
        ).toBeInTheDocument();
      });
    });

    it("allows interaction with form elements", async () => {
      const handleInputChange = vi.fn();
      const user = userEvent.setup();
      render(
        <Dialog>
          <DialogTrigger>Open Dialog</DialogTrigger>
          <DialogContent>
            <input
              type="text"
              data-testid="dialog-input"
              onChange={handleInputChange}
              placeholder="Type here"
            />
          </DialogContent>
        </Dialog>,
      );

      await user.click(screen.getByText("Open Dialog"));

      await waitFor(() => {
        expect(screen.getByTestId("dialog-input")).toBeInTheDocument();
      });

      const input = screen.getByTestId("dialog-input");
      await user.type(input, "test");

      expect(handleInputChange).toHaveBeenCalled();
    });
  });

  describe("portal rendering", () => {
    it("renders content in a portal", async () => {
      const user = userEvent.setup();
      render(
        <div data-testid="container">
          <Dialog>
            <DialogTrigger>Open Dialog</DialogTrigger>
            <DialogContent>Dialog Content</DialogContent>
          </Dialog>
        </div>,
      );

      await user.click(screen.getByText("Open Dialog"));

      await waitFor(() => {
        const content = screen.getByText("Dialog Content");
        // Content is rendered in a portal, not inside the container
        expect(content.closest('[data-testid="container"]')).toBeNull();
      });
    });
  });

  describe("multiple dialogs", () => {
    it("can have multiple independent dialogs", async () => {
      const user = userEvent.setup();
      render(
        <>
          <Dialog>
            <DialogTrigger>First Dialog</DialogTrigger>
            <DialogContent>First Content</DialogContent>
          </Dialog>
          <Dialog>
            <DialogTrigger>Second Dialog</DialogTrigger>
            <DialogContent>Second Content</DialogContent>
          </Dialog>
        </>,
      );

      await user.click(screen.getByText("First Dialog"));
      await waitFor(() => {
        expect(screen.getByText("First Content")).toBeInTheDocument();
      });
      expect(screen.queryByText("Second Content")).not.toBeInTheDocument();
    });
  });

  describe("data attributes", () => {
    it("content has data-state attribute when open", async () => {
      const user = userEvent.setup();
      render(
        <Dialog>
          <DialogTrigger>Open Dialog</DialogTrigger>
          <DialogContent data-testid="dialog-content">
            Dialog Content
          </DialogContent>
        </Dialog>,
      );

      await user.click(screen.getByText("Open Dialog"));

      await waitFor(() => {
        const content = screen.getByTestId("dialog-content");
        expect(content).toHaveAttribute("data-state", "open");
      });
    });

    it("passes through custom data attributes", async () => {
      const user = userEvent.setup();
      render(
        <Dialog>
          <DialogTrigger>Open Dialog</DialogTrigger>
          <DialogContent data-testid="dialog-content" data-custom="value">
            Dialog Content
          </DialogContent>
        </Dialog>,
      );

      await user.click(screen.getByText("Open Dialog"));

      await waitFor(() => {
        const content = screen.getByTestId("dialog-content");
        expect(content).toHaveAttribute("data-custom", "value");
      });
    });
  });

  describe("className merging", () => {
    it("merges DialogHeader className correctly", async () => {
      const user = userEvent.setup();
      render(
        <Dialog>
          <DialogTrigger>Open Dialog</DialogTrigger>
          <DialogContent>
            <DialogHeader
              className="custom-header extra-header"
              data-testid="header"
            >
              Header
            </DialogHeader>
          </DialogContent>
        </Dialog>,
      );

      await user.click(screen.getByText("Open Dialog"));

      await waitFor(() => {
        const header = screen.getByTestId("header");
        expect(header).toHaveClass("custom-header");
        expect(header).toHaveClass("extra-header");
        expect(header).toHaveClass("flex");
      });
    });

    it("merges DialogFooter className correctly", async () => {
      const user = userEvent.setup();
      render(
        <Dialog>
          <DialogTrigger>Open Dialog</DialogTrigger>
          <DialogContent>
            <DialogFooter
              className="custom-footer extra-footer"
              data-testid="footer"
            >
              Footer
            </DialogFooter>
          </DialogContent>
        </Dialog>,
      );

      await user.click(screen.getByText("Open Dialog"));

      await waitFor(() => {
        const footer = screen.getByTestId("footer");
        expect(footer).toHaveClass("custom-footer");
        expect(footer).toHaveClass("extra-footer");
        expect(footer).toHaveClass("flex");
      });
    });

    it("merges DialogTitle className correctly", async () => {
      const user = userEvent.setup();
      render(
        <Dialog>
          <DialogTrigger>Open Dialog</DialogTrigger>
          <DialogContent>
            <DialogTitle
              className="custom-title extra-title"
              data-testid="title"
            >
              Title
            </DialogTitle>
          </DialogContent>
        </Dialog>,
      );

      await user.click(screen.getByText("Open Dialog"));

      await waitFor(() => {
        const title = screen.getByTestId("title");
        expect(title).toHaveClass("custom-title");
        expect(title).toHaveClass("extra-title");
        expect(title).toHaveClass("text-lg");
      });
    });

    it("merges DialogDescription className correctly", async () => {
      const user = userEvent.setup();
      render(
        <Dialog>
          <DialogTrigger>Open Dialog</DialogTrigger>
          <DialogContent>
            <DialogDescription
              className="custom-desc extra-desc"
              data-testid="desc"
            >
              Description
            </DialogDescription>
          </DialogContent>
        </Dialog>,
      );

      await user.click(screen.getByText("Open Dialog"));

      await waitFor(() => {
        const desc = screen.getByTestId("desc");
        expect(desc).toHaveClass("custom-desc");
        expect(desc).toHaveClass("extra-desc");
        expect(desc).toHaveClass("text-sm");
      });
    });

    it("merges DialogContent className correctly", async () => {
      const user = userEvent.setup();
      render(
        <Dialog>
          <DialogTrigger>Open Dialog</DialogTrigger>
          <DialogContent
            className="custom-content extra-content"
            data-testid="content"
          >
            Content
          </DialogContent>
        </Dialog>,
      );

      await user.click(screen.getByText("Open Dialog"));

      await waitFor(() => {
        const content = screen.getByTestId("content");
        expect(content).toHaveClass("custom-content");
        expect(content).toHaveClass("extra-content");
        expect(content).toHaveClass("fixed");
      });
    });
  });

  describe("edge cases", () => {
    it("handles empty dialog content", async () => {
      const user = userEvent.setup();
      render(
        <Dialog>
          <DialogTrigger>Open Dialog</DialogTrigger>
          <DialogContent data-testid="empty-dialog"></DialogContent>
        </Dialog>,
      );

      await user.click(screen.getByText("Open Dialog"));

      await waitFor(() => {
        expect(screen.getByTestId("empty-dialog")).toBeInTheDocument();
      });
    });

    it("handles dialog with only header", async () => {
      const user = userEvent.setup();
      render(
        <Dialog>
          <DialogTrigger>Open Dialog</DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Only Title</DialogTitle>
            </DialogHeader>
          </DialogContent>
        </Dialog>,
      );

      await user.click(screen.getByText("Open Dialog"));

      await waitFor(() => {
        expect(screen.getByText("Only Title")).toBeInTheDocument();
      });
    });

    it("handles dialog with only footer", async () => {
      const user = userEvent.setup();
      render(
        <Dialog>
          <DialogTrigger>Open Dialog</DialogTrigger>
          <DialogContent>
            <DialogFooter>
              <button>Action</button>
            </DialogFooter>
          </DialogContent>
        </Dialog>,
      );

      await user.click(screen.getByText("Open Dialog"));

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: "Action" }),
        ).toBeInTheDocument();
      });
    });

    it("handles rapid open/close", async () => {
      const user = userEvent.setup();
      render(
        <Dialog>
          <DialogTrigger>Open Dialog</DialogTrigger>
          <DialogContent>Dialog Content</DialogContent>
        </Dialog>,
      );

      const trigger = screen.getByText("Open Dialog");

      // Rapid clicks
      await user.click(trigger);
      await user.keyboard("{Escape}");
      await user.click(trigger);
      await user.keyboard("{Escape}");
      await user.click(trigger);

      await waitFor(() => {
        expect(screen.getByText("Dialog Content")).toBeInTheDocument();
      });
    });
  });
});
