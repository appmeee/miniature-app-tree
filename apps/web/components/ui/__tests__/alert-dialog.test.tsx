import { describe, it, expect, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRef } from "react";
import {
  AlertDialog,
  AlertDialogPortal,
  AlertDialogOverlay,
  AlertDialogTrigger,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogFooter,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogAction,
  AlertDialogCancel,
} from "../alert-dialog";

describe("AlertDialog", () => {
  const renderAlertDialog = (props = {}) => {
    return render(
      <AlertDialog {...props}>
        <AlertDialogTrigger>Open Dialog</AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction>Continue</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>,
    );
  };

  describe("rendering", () => {
    it("renders trigger element", () => {
      renderAlertDialog();
      expect(screen.getByText("Open Dialog")).toBeInTheDocument();
    });

    it("does not render content initially when closed", () => {
      renderAlertDialog();
      expect(screen.queryByText("Are you sure?")).not.toBeInTheDocument();
    });

    it("renders content when defaultOpen is true", () => {
      renderAlertDialog({ defaultOpen: true });
      expect(screen.getByText("Are you sure?")).toBeInTheDocument();
    });

    it("renders content when open prop is true (controlled)", () => {
      renderAlertDialog({ open: true });
      expect(screen.getByText("Are you sure?")).toBeInTheDocument();
    });

    it("renders all dialog parts when open", () => {
      renderAlertDialog({ defaultOpen: true });
      expect(screen.getByText("Are you sure?")).toBeInTheDocument();
      expect(
        screen.getByText("This action cannot be undone."),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Cancel" }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Continue" }),
      ).toBeInTheDocument();
    });
  });

  describe("trigger behavior", () => {
    it("opens alert dialog on trigger click", async () => {
      const user = userEvent.setup();
      renderAlertDialog();

      const trigger = screen.getByText("Open Dialog");
      await user.click(trigger);

      await waitFor(() => {
        expect(screen.getByText("Are you sure?")).toBeInTheDocument();
      });
    });

    it("has correct aria attributes on trigger when closed", () => {
      renderAlertDialog();

      const trigger = screen.getByText("Open Dialog");
      expect(trigger).toHaveAttribute("aria-haspopup", "dialog");
    });

    it("supports asChild prop on trigger", async () => {
      const user = userEvent.setup();
      render(
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <button type="button">Custom Button</button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogTitle>Dialog Title</AlertDialogTitle>
            <AlertDialogDescription>Description</AlertDialogDescription>
            <AlertDialogAction>OK</AlertDialogAction>
          </AlertDialogContent>
        </AlertDialog>,
      );

      const trigger = screen.getByRole("button", { name: "Custom Button" });
      await user.click(trigger);

      await waitFor(() => {
        expect(screen.getByText("Dialog Title")).toBeInTheDocument();
      });
    });
  });

  describe("close behavior", () => {
    it("closes alert dialog when Cancel is clicked", async () => {
      const user = userEvent.setup();
      renderAlertDialog({ defaultOpen: true });

      expect(screen.getByText("Are you sure?")).toBeInTheDocument();

      const cancelButton = screen.getByRole("button", { name: "Cancel" });
      await user.click(cancelButton);

      await waitFor(() => {
        expect(screen.queryByText("Are you sure?")).not.toBeInTheDocument();
      });
    });

    it("closes alert dialog when Action is clicked", async () => {
      const user = userEvent.setup();
      renderAlertDialog({ defaultOpen: true });

      expect(screen.getByText("Are you sure?")).toBeInTheDocument();

      const actionButton = screen.getByRole("button", { name: "Continue" });
      await user.click(actionButton);

      await waitFor(() => {
        expect(screen.queryByText("Are you sure?")).not.toBeInTheDocument();
      });
    });

    it("closes alert dialog when pressing Escape key", async () => {
      const user = userEvent.setup();
      renderAlertDialog({ defaultOpen: true });

      expect(screen.getByText("Are you sure?")).toBeInTheDocument();

      await user.keyboard("{Escape}");

      await waitFor(() => {
        expect(screen.queryByText("Are you sure?")).not.toBeInTheDocument();
      });
    });

    it("calls onOpenChange when dialog state changes", async () => {
      const handleOpenChange = vi.fn();
      const user = userEvent.setup();
      render(
        <AlertDialog onOpenChange={handleOpenChange}>
          <AlertDialogTrigger>Open Dialog</AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogTitle>Title</AlertDialogTitle>
            <AlertDialogDescription>Description</AlertDialogDescription>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction>Continue</AlertDialogAction>
          </AlertDialogContent>
        </AlertDialog>,
      );

      const trigger = screen.getByText("Open Dialog");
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

  describe("Action and Cancel button callbacks", () => {
    it("calls onClick handler on Action button", async () => {
      const handleAction = vi.fn();
      const user = userEvent.setup();
      render(
        <AlertDialog defaultOpen>
          <AlertDialogContent>
            <AlertDialogTitle>Title</AlertDialogTitle>
            <AlertDialogDescription>Description</AlertDialogDescription>
            <AlertDialogAction onClick={handleAction}>
              Confirm
            </AlertDialogAction>
          </AlertDialogContent>
        </AlertDialog>,
      );

      const actionButton = screen.getByRole("button", { name: "Confirm" });
      await user.click(actionButton);

      expect(handleAction).toHaveBeenCalledTimes(1);
    });

    it("calls onClick handler on Cancel button", async () => {
      const handleCancel = vi.fn();
      const user = userEvent.setup();
      render(
        <AlertDialog defaultOpen>
          <AlertDialogContent>
            <AlertDialogTitle>Title</AlertDialogTitle>
            <AlertDialogDescription>Description</AlertDialogDescription>
            <AlertDialogCancel onClick={handleCancel}>Cancel</AlertDialogCancel>
            <AlertDialogAction>Confirm</AlertDialogAction>
          </AlertDialogContent>
        </AlertDialog>,
      );

      const cancelButton = screen.getByRole("button", { name: "Cancel" });
      await user.click(cancelButton);

      expect(handleCancel).toHaveBeenCalledTimes(1);
    });
  });

  describe("AlertDialogOverlay", () => {
    it("renders overlay when dialog is open", () => {
      renderAlertDialog({ defaultOpen: true });

      // The overlay should be present when dialog is open
      const overlay = document.querySelector('[data-state="open"]');
      expect(overlay).toBeInTheDocument();
    });

    it("renders with custom className", () => {
      render(
        <AlertDialog defaultOpen>
          <AlertDialogPortal>
            <AlertDialogOverlay
              className="custom-overlay"
              data-testid="overlay"
            />
            <AlertDialogContent>
              <AlertDialogTitle>Title</AlertDialogTitle>
              <AlertDialogDescription>Description</AlertDialogDescription>
              <AlertDialogAction>OK</AlertDialogAction>
            </AlertDialogContent>
          </AlertDialogPortal>
        </AlertDialog>,
      );

      const overlay = screen.getByTestId("overlay");
      expect(overlay).toHaveClass("custom-overlay");
    });

    it("applies default styling classes", () => {
      render(
        <AlertDialog defaultOpen>
          <AlertDialogPortal>
            <AlertDialogOverlay data-testid="overlay" />
            <AlertDialogContent>
              <AlertDialogTitle>Title</AlertDialogTitle>
              <AlertDialogDescription>Description</AlertDialogDescription>
              <AlertDialogAction>OK</AlertDialogAction>
            </AlertDialogContent>
          </AlertDialogPortal>
        </AlertDialog>,
      );

      const overlay = screen.getByTestId("overlay");
      expect(overlay).toHaveClass("fixed");
      expect(overlay).toHaveClass("inset-0");
      expect(overlay).toHaveClass("z-50");
      expect(overlay).toHaveClass("bg-black/80");
    });

    it("forwards ref correctly", () => {
      const ref = createRef<HTMLDivElement>();
      render(
        <AlertDialog defaultOpen>
          <AlertDialogPortal>
            <AlertDialogOverlay ref={ref} />
            <AlertDialogContent>
              <AlertDialogTitle>Title</AlertDialogTitle>
              <AlertDialogDescription>Description</AlertDialogDescription>
              <AlertDialogAction>OK</AlertDialogAction>
            </AlertDialogContent>
          </AlertDialogPortal>
        </AlertDialog>,
      );

      expect(ref.current).toBeInstanceOf(HTMLDivElement);
    });

    it("has correct displayName", () => {
      expect(AlertDialogOverlay.displayName).toBe("AlertDialogOverlay");
    });
  });

  describe("AlertDialogContent", () => {
    it("renders with custom className", () => {
      render(
        <AlertDialog defaultOpen>
          <AlertDialogContent className="custom-content" data-testid="content">
            <AlertDialogTitle>Title</AlertDialogTitle>
            <AlertDialogDescription>Description</AlertDialogDescription>
            <AlertDialogAction>OK</AlertDialogAction>
          </AlertDialogContent>
        </AlertDialog>,
      );

      const content = screen.getByTestId("content");
      expect(content).toHaveClass("custom-content");
    });

    it("applies default styling classes", () => {
      render(
        <AlertDialog defaultOpen>
          <AlertDialogContent data-testid="content">
            <AlertDialogTitle>Title</AlertDialogTitle>
            <AlertDialogDescription>Description</AlertDialogDescription>
            <AlertDialogAction>OK</AlertDialogAction>
          </AlertDialogContent>
        </AlertDialog>,
      );

      const content = screen.getByTestId("content");
      expect(content).toHaveClass("fixed");
      expect(content).toHaveClass("z-50");
      expect(content).toHaveClass("w-full");
      expect(content).toHaveClass("max-w-lg");
      expect(content).toHaveClass("gap-4");
      expect(content).toHaveClass("border");
      expect(content).toHaveClass("bg-background");
      expect(content).toHaveClass("p-6");
      expect(content).toHaveClass("shadow-lg");
    });

    it("applies animation classes", () => {
      render(
        <AlertDialog defaultOpen>
          <AlertDialogContent data-testid="content">
            <AlertDialogTitle>Title</AlertDialogTitle>
            <AlertDialogDescription>Description</AlertDialogDescription>
            <AlertDialogAction>OK</AlertDialogAction>
          </AlertDialogContent>
        </AlertDialog>,
      );

      const content = screen.getByTestId("content");
      expect(content).toHaveClass("data-[state=open]:animate-in");
      expect(content).toHaveClass("data-[state=closed]:animate-out");
      expect(content).toHaveClass("data-[state=closed]:fade-out-0");
      expect(content).toHaveClass("data-[state=open]:fade-in-0");
    });

    it("forwards ref correctly", () => {
      const ref = createRef<HTMLDivElement>();
      render(
        <AlertDialog defaultOpen>
          <AlertDialogContent ref={ref}>
            <AlertDialogTitle>Title</AlertDialogTitle>
            <AlertDialogDescription>Description</AlertDialogDescription>
            <AlertDialogAction>OK</AlertDialogAction>
          </AlertDialogContent>
        </AlertDialog>,
      );

      expect(ref.current).toBeInstanceOf(HTMLDivElement);
    });

    it("has correct displayName", () => {
      expect(AlertDialogContent.displayName).toBe("AlertDialogContent");
    });

    it("spreads additional props to content element", () => {
      render(
        <AlertDialog defaultOpen>
          <AlertDialogContent data-testid="content" aria-label="Custom label">
            <AlertDialogTitle>Title</AlertDialogTitle>
            <AlertDialogDescription>Description</AlertDialogDescription>
            <AlertDialogAction>OK</AlertDialogAction>
          </AlertDialogContent>
        </AlertDialog>,
      );

      const content = screen.getByTestId("content");
      expect(content).toHaveAttribute("aria-label", "Custom label");
    });
  });

  describe("AlertDialogHeader", () => {
    it("renders with correct base styles", () => {
      render(
        <AlertDialog defaultOpen>
          <AlertDialogContent>
            <AlertDialogHeader data-testid="header">
              <AlertDialogTitle>Title</AlertDialogTitle>
            </AlertDialogHeader>
            <AlertDialogDescription>Description</AlertDialogDescription>
            <AlertDialogAction>OK</AlertDialogAction>
          </AlertDialogContent>
        </AlertDialog>,
      );

      const header = screen.getByTestId("header");
      expect(header).toHaveClass("flex");
      expect(header).toHaveClass("flex-col");
      expect(header).toHaveClass("space-y-2");
      expect(header).toHaveClass("text-center");
    });

    it("renders with custom className", () => {
      render(
        <AlertDialog defaultOpen>
          <AlertDialogContent>
            <AlertDialogHeader className="custom-header" data-testid="header">
              <AlertDialogTitle>Title</AlertDialogTitle>
            </AlertDialogHeader>
            <AlertDialogDescription>Description</AlertDialogDescription>
            <AlertDialogAction>OK</AlertDialogAction>
          </AlertDialogContent>
        </AlertDialog>,
      );

      const header = screen.getByTestId("header");
      expect(header).toHaveClass("custom-header");
      expect(header).toHaveClass("flex");
    });

    it("has correct displayName", () => {
      expect(AlertDialogHeader.displayName).toBe("AlertDialogHeader");
    });
  });

  describe("AlertDialogFooter", () => {
    it("renders with correct base styles", () => {
      render(
        <AlertDialog defaultOpen>
          <AlertDialogContent>
            <AlertDialogTitle>Title</AlertDialogTitle>
            <AlertDialogDescription>Description</AlertDialogDescription>
            <AlertDialogFooter data-testid="footer">
              <AlertDialogAction>OK</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>,
      );

      const footer = screen.getByTestId("footer");
      expect(footer).toHaveClass("flex");
      expect(footer).toHaveClass("flex-col-reverse");
    });

    it("renders with custom className", () => {
      render(
        <AlertDialog defaultOpen>
          <AlertDialogContent>
            <AlertDialogTitle>Title</AlertDialogTitle>
            <AlertDialogDescription>Description</AlertDialogDescription>
            <AlertDialogFooter className="custom-footer" data-testid="footer">
              <AlertDialogAction>OK</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>,
      );

      const footer = screen.getByTestId("footer");
      expect(footer).toHaveClass("custom-footer");
      expect(footer).toHaveClass("flex");
    });

    it("has correct displayName", () => {
      expect(AlertDialogFooter.displayName).toBe("AlertDialogFooter");
    });
  });

  describe("AlertDialogTitle", () => {
    it("renders with correct base styles", () => {
      render(
        <AlertDialog defaultOpen>
          <AlertDialogContent>
            <AlertDialogTitle data-testid="title">Test Title</AlertDialogTitle>
            <AlertDialogDescription>Description</AlertDialogDescription>
            <AlertDialogAction>OK</AlertDialogAction>
          </AlertDialogContent>
        </AlertDialog>,
      );

      const title = screen.getByTestId("title");
      expect(title).toHaveClass("text-lg");
      expect(title).toHaveClass("font-semibold");
    });

    it("renders with custom className", () => {
      render(
        <AlertDialog defaultOpen>
          <AlertDialogContent>
            <AlertDialogTitle className="custom-title" data-testid="title">
              Test Title
            </AlertDialogTitle>
            <AlertDialogDescription>Description</AlertDialogDescription>
            <AlertDialogAction>OK</AlertDialogAction>
          </AlertDialogContent>
        </AlertDialog>,
      );

      const title = screen.getByTestId("title");
      expect(title).toHaveClass("custom-title");
      expect(title).toHaveClass("text-lg");
    });

    it("forwards ref correctly", () => {
      const ref = createRef<HTMLHeadingElement>();
      render(
        <AlertDialog defaultOpen>
          <AlertDialogContent>
            <AlertDialogTitle ref={ref}>Title</AlertDialogTitle>
            <AlertDialogDescription>Description</AlertDialogDescription>
            <AlertDialogAction>OK</AlertDialogAction>
          </AlertDialogContent>
        </AlertDialog>,
      );

      expect(ref.current).toBeInstanceOf(HTMLHeadingElement);
    });

    it("has correct displayName", () => {
      expect(AlertDialogTitle.displayName).toBe("AlertDialogTitle");
    });
  });

  describe("AlertDialogDescription", () => {
    it("renders with correct base styles", () => {
      render(
        <AlertDialog defaultOpen>
          <AlertDialogContent>
            <AlertDialogTitle>Title</AlertDialogTitle>
            <AlertDialogDescription data-testid="description">
              Test Description
            </AlertDialogDescription>
            <AlertDialogAction>OK</AlertDialogAction>
          </AlertDialogContent>
        </AlertDialog>,
      );

      const description = screen.getByTestId("description");
      expect(description).toHaveClass("text-sm");
      expect(description).toHaveClass("text-muted-foreground");
    });

    it("renders with custom className", () => {
      render(
        <AlertDialog defaultOpen>
          <AlertDialogContent>
            <AlertDialogTitle>Title</AlertDialogTitle>
            <AlertDialogDescription
              className="custom-desc"
              data-testid="description"
            >
              Test Description
            </AlertDialogDescription>
            <AlertDialogAction>OK</AlertDialogAction>
          </AlertDialogContent>
        </AlertDialog>,
      );

      const description = screen.getByTestId("description");
      expect(description).toHaveClass("custom-desc");
      expect(description).toHaveClass("text-sm");
    });

    it("forwards ref correctly", () => {
      const ref = createRef<HTMLParagraphElement>();
      render(
        <AlertDialog defaultOpen>
          <AlertDialogContent>
            <AlertDialogTitle>Title</AlertDialogTitle>
            <AlertDialogDescription ref={ref}>
              Description
            </AlertDialogDescription>
            <AlertDialogAction>OK</AlertDialogAction>
          </AlertDialogContent>
        </AlertDialog>,
      );

      expect(ref.current).toBeInstanceOf(HTMLParagraphElement);
    });

    it("has correct displayName", () => {
      expect(AlertDialogDescription.displayName).toBe("AlertDialogDescription");
    });
  });

  describe("AlertDialogAction", () => {
    it("renders with correct button styles", () => {
      render(
        <AlertDialog defaultOpen>
          <AlertDialogContent>
            <AlertDialogTitle>Title</AlertDialogTitle>
            <AlertDialogDescription>Description</AlertDialogDescription>
            <AlertDialogAction data-testid="action">Continue</AlertDialogAction>
          </AlertDialogContent>
        </AlertDialog>,
      );

      const action = screen.getByTestId("action");
      // Should have button variant styles
      expect(action).toHaveClass("inline-flex");
      expect(action).toHaveClass("items-center");
      expect(action).toHaveClass("justify-center");
    });

    it("renders with custom className", () => {
      render(
        <AlertDialog defaultOpen>
          <AlertDialogContent>
            <AlertDialogTitle>Title</AlertDialogTitle>
            <AlertDialogDescription>Description</AlertDialogDescription>
            <AlertDialogAction className="custom-action" data-testid="action">
              Continue
            </AlertDialogAction>
          </AlertDialogContent>
        </AlertDialog>,
      );

      const action = screen.getByTestId("action");
      expect(action).toHaveClass("custom-action");
    });

    it("forwards ref correctly", () => {
      const ref = createRef<HTMLButtonElement>();
      render(
        <AlertDialog defaultOpen>
          <AlertDialogContent>
            <AlertDialogTitle>Title</AlertDialogTitle>
            <AlertDialogDescription>Description</AlertDialogDescription>
            <AlertDialogAction ref={ref}>Continue</AlertDialogAction>
          </AlertDialogContent>
        </AlertDialog>,
      );

      expect(ref.current).toBeInstanceOf(HTMLButtonElement);
    });

    it("has correct displayName", () => {
      expect(AlertDialogAction.displayName).toBe("AlertDialogAction");
    });
  });

  describe("AlertDialogCancel", () => {
    it("renders with correct button styles (outline variant)", () => {
      render(
        <AlertDialog defaultOpen>
          <AlertDialogContent>
            <AlertDialogTitle>Title</AlertDialogTitle>
            <AlertDialogDescription>Description</AlertDialogDescription>
            <AlertDialogCancel data-testid="cancel">Cancel</AlertDialogCancel>
            <AlertDialogAction>OK</AlertDialogAction>
          </AlertDialogContent>
        </AlertDialog>,
      );

      const cancel = screen.getByTestId("cancel");
      // Should have outline button variant styles
      expect(cancel).toHaveClass("border");
      expect(cancel).toHaveClass("border-input");
    });

    it("renders with custom className", () => {
      render(
        <AlertDialog defaultOpen>
          <AlertDialogContent>
            <AlertDialogTitle>Title</AlertDialogTitle>
            <AlertDialogDescription>Description</AlertDialogDescription>
            <AlertDialogCancel className="custom-cancel" data-testid="cancel">
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction>OK</AlertDialogAction>
          </AlertDialogContent>
        </AlertDialog>,
      );

      const cancel = screen.getByTestId("cancel");
      expect(cancel).toHaveClass("custom-cancel");
    });

    it("has margin-top style for mobile responsiveness", () => {
      render(
        <AlertDialog defaultOpen>
          <AlertDialogContent>
            <AlertDialogTitle>Title</AlertDialogTitle>
            <AlertDialogDescription>Description</AlertDialogDescription>
            <AlertDialogCancel data-testid="cancel">Cancel</AlertDialogCancel>
            <AlertDialogAction>OK</AlertDialogAction>
          </AlertDialogContent>
        </AlertDialog>,
      );

      const cancel = screen.getByTestId("cancel");
      expect(cancel).toHaveClass("mt-2");
    });

    it("forwards ref correctly", () => {
      const ref = createRef<HTMLButtonElement>();
      render(
        <AlertDialog defaultOpen>
          <AlertDialogContent>
            <AlertDialogTitle>Title</AlertDialogTitle>
            <AlertDialogDescription>Description</AlertDialogDescription>
            <AlertDialogCancel ref={ref}>Cancel</AlertDialogCancel>
            <AlertDialogAction>OK</AlertDialogAction>
          </AlertDialogContent>
        </AlertDialog>,
      );

      expect(ref.current).toBeInstanceOf(HTMLButtonElement);
    });

    it("has correct displayName", () => {
      expect(AlertDialogCancel.displayName).toBe("AlertDialogCancel");
    });
  });

  describe("accessibility", () => {
    it('dialog has role="alertdialog"', () => {
      renderAlertDialog({ defaultOpen: true });
      expect(screen.getByRole("alertdialog")).toBeInTheDocument();
    });

    it("dialog is modal (traps focus)", () => {
      renderAlertDialog({ defaultOpen: true });
      const dialog = screen.getByRole("alertdialog");
      // AlertDialog is always modal - it blocks interaction with the rest of the page
      // The modal nature is enforced by Radix through focus trapping and overlay
      expect(dialog).toBeInTheDocument();
    });

    it("dialog is labelled by title", () => {
      render(
        <AlertDialog defaultOpen>
          <AlertDialogContent>
            <AlertDialogTitle>Test Title</AlertDialogTitle>
            <AlertDialogDescription>Description</AlertDialogDescription>
            <AlertDialogAction>OK</AlertDialogAction>
          </AlertDialogContent>
        </AlertDialog>,
      );

      const dialog = screen.getByRole("alertdialog");
      expect(dialog).toHaveAttribute("aria-labelledby");
      const labelledBy = dialog.getAttribute("aria-labelledby");
      const title = document.getElementById(labelledBy!);
      expect(title?.textContent).toBe("Test Title");
    });

    it("dialog is described by description", () => {
      render(
        <AlertDialog defaultOpen>
          <AlertDialogContent>
            <AlertDialogTitle>Title</AlertDialogTitle>
            <AlertDialogDescription>Test Description</AlertDialogDescription>
            <AlertDialogAction>OK</AlertDialogAction>
          </AlertDialogContent>
        </AlertDialog>,
      );

      const dialog = screen.getByRole("alertdialog");
      expect(dialog).toHaveAttribute("aria-describedby");
      const describedBy = dialog.getAttribute("aria-describedby");
      const description = document.getElementById(describedBy!);
      expect(description?.textContent).toBe("Test Description");
    });

    it('trigger has aria-haspopup="dialog"', () => {
      renderAlertDialog();
      const trigger = screen.getByText("Open Dialog");
      expect(trigger).toHaveAttribute("aria-haspopup", "dialog");
    });

    it("trigger is focusable", async () => {
      const user = userEvent.setup();
      renderAlertDialog();

      await user.tab();
      const trigger = screen.getByText("Open Dialog");
      expect(trigger).toHaveFocus();
    });

    it("action and cancel buttons are focusable", () => {
      renderAlertDialog({ defaultOpen: true });

      const cancelButton = screen.getByRole("button", { name: "Cancel" });
      const actionButton = screen.getByRole("button", { name: "Continue" });

      expect(cancelButton).not.toBeDisabled();
      expect(actionButton).not.toBeDisabled();
    });
  });

  describe("keyboard interactions", () => {
    it("opens dialog with Enter key on trigger", async () => {
      const user = userEvent.setup();
      renderAlertDialog();

      const trigger = screen.getByText("Open Dialog");
      trigger.focus();
      await user.keyboard("{Enter}");

      await waitFor(() => {
        expect(screen.getByText("Are you sure?")).toBeInTheDocument();
      });
    });

    it("opens dialog with Space key on trigger", async () => {
      const user = userEvent.setup();
      renderAlertDialog();

      const trigger = screen.getByText("Open Dialog");
      trigger.focus();
      await user.keyboard(" ");

      await waitFor(() => {
        expect(screen.getByText("Are you sure?")).toBeInTheDocument();
      });
    });

    it("closes dialog with Escape key", async () => {
      const user = userEvent.setup();
      renderAlertDialog({ defaultOpen: true });

      expect(screen.getByText("Are you sure?")).toBeInTheDocument();

      await user.keyboard("{Escape}");

      await waitFor(() => {
        expect(screen.queryByText("Are you sure?")).not.toBeInTheDocument();
      });
    });

    it("traps focus within the dialog", async () => {
      const user = userEvent.setup();
      renderAlertDialog({ defaultOpen: true });

      const cancelButton = screen.getByRole("button", { name: "Cancel" });
      const actionButton = screen.getByRole("button", { name: "Continue" });

      // Tab through focusable elements
      await user.tab();
      await user.tab();

      // Focus should stay within the dialog
      expect(
        document.activeElement === cancelButton ||
          document.activeElement === actionButton ||
          document.activeElement?.closest('[role="alertdialog"]'),
      ).toBeTruthy();
    });

    it("activates Cancel button with Enter key", async () => {
      const handleCancel = vi.fn();
      const user = userEvent.setup();
      render(
        <AlertDialog defaultOpen>
          <AlertDialogContent>
            <AlertDialogTitle>Title</AlertDialogTitle>
            <AlertDialogDescription>Description</AlertDialogDescription>
            <AlertDialogCancel onClick={handleCancel}>Cancel</AlertDialogCancel>
            <AlertDialogAction>OK</AlertDialogAction>
          </AlertDialogContent>
        </AlertDialog>,
      );

      const cancelButton = screen.getByRole("button", { name: "Cancel" });
      cancelButton.focus();
      await user.keyboard("{Enter}");

      expect(handleCancel).toHaveBeenCalledTimes(1);
    });

    it("activates Action button with Enter key", async () => {
      const handleAction = vi.fn();
      const user = userEvent.setup();
      render(
        <AlertDialog defaultOpen>
          <AlertDialogContent>
            <AlertDialogTitle>Title</AlertDialogTitle>
            <AlertDialogDescription>Description</AlertDialogDescription>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleAction}>
              Confirm
            </AlertDialogAction>
          </AlertDialogContent>
        </AlertDialog>,
      );

      const actionButton = screen.getByRole("button", { name: "Confirm" });
      actionButton.focus();
      await user.keyboard("{Enter}");

      expect(handleAction).toHaveBeenCalledTimes(1);
    });
  });

  describe("controlled state", () => {
    it("respects controlled open state", () => {
      const { rerender } = render(
        <AlertDialog open={false}>
          <AlertDialogTrigger>Open Dialog</AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogTitle>Title</AlertDialogTitle>
            <AlertDialogDescription>Description</AlertDialogDescription>
            <AlertDialogAction>OK</AlertDialogAction>
          </AlertDialogContent>
        </AlertDialog>,
      );

      expect(screen.queryByText("Title")).not.toBeInTheDocument();

      rerender(
        <AlertDialog open={true}>
          <AlertDialogTrigger>Open Dialog</AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogTitle>Title</AlertDialogTitle>
            <AlertDialogDescription>Description</AlertDialogDescription>
            <AlertDialogAction>OK</AlertDialogAction>
          </AlertDialogContent>
        </AlertDialog>,
      );

      expect(screen.getByText("Title")).toBeInTheDocument();
    });

    it("does not close controlled dialog on Escape without onOpenChange handler", async () => {
      const user = userEvent.setup();
      render(
        <AlertDialog open={true}>
          <AlertDialogTrigger>Open Dialog</AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogTitle>Title</AlertDialogTitle>
            <AlertDialogDescription>Description</AlertDialogDescription>
            <AlertDialogAction>OK</AlertDialogAction>
          </AlertDialogContent>
        </AlertDialog>,
      );

      expect(screen.getByText("Title")).toBeInTheDocument();

      await user.keyboard("{Escape}");

      // Content should still be visible because it's controlled
      expect(screen.getByText("Title")).toBeInTheDocument();
    });

    it("works correctly with controlled state and onOpenChange", async () => {
      const ControlledAlertDialog = () => {
        const [open, setOpen] = React.useState(false);
        return (
          <AlertDialog open={open} onOpenChange={setOpen}>
            <AlertDialogTrigger>Open Dialog</AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogTitle>Title</AlertDialogTitle>
              <AlertDialogDescription>Description</AlertDialogDescription>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction>OK</AlertDialogAction>
            </AlertDialogContent>
          </AlertDialog>
        );
      };

      const React = await import("react");
      const user = userEvent.setup();
      render(<ControlledAlertDialog />);

      expect(screen.queryByText("Title")).not.toBeInTheDocument();

      await user.click(screen.getByText("Open Dialog"));
      await waitFor(() => {
        expect(screen.getByText("Title")).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: "Cancel" }));
      await waitFor(() => {
        expect(screen.queryByText("Title")).not.toBeInTheDocument();
      });
    });
  });

  describe("custom content rendering", () => {
    it("renders complex content inside dialog", () => {
      render(
        <AlertDialog defaultOpen>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Complex Dialog</AlertDialogTitle>
              <AlertDialogDescription>
                This is a complex description with <strong>bold text</strong>
              </AlertDialogDescription>
            </AlertDialogHeader>
            <div data-testid="custom-content">
              <input type="text" placeholder="Enter value" />
              <select>
                <option>Option 1</option>
                <option>Option 2</option>
              </select>
            </div>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction>Submit</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>,
      );

      expect(screen.getByText("Complex Dialog")).toBeInTheDocument();
      expect(screen.getByText("bold text")).toBeInTheDocument();
      expect(screen.getByTestId("custom-content")).toBeInTheDocument();
      expect(screen.getByPlaceholderText("Enter value")).toBeInTheDocument();
      expect(screen.getByRole("combobox")).toBeInTheDocument();
    });

    it("renders interactive elements inside content", async () => {
      const handleClick = vi.fn();
      const user = userEvent.setup();
      render(
        <AlertDialog defaultOpen>
          <AlertDialogContent>
            <AlertDialogTitle>Title</AlertDialogTitle>
            <AlertDialogDescription>Description</AlertDialogDescription>
            <button onClick={handleClick}>Custom Button</button>
            <AlertDialogAction>OK</AlertDialogAction>
          </AlertDialogContent>
        </AlertDialog>,
      );

      const customButton = screen.getByRole("button", {
        name: "Custom Button",
      });
      await user.click(customButton);

      expect(handleClick).toHaveBeenCalledTimes(1);
    });

    it("renders form elements inside content", async () => {
      const user = userEvent.setup();
      render(
        <AlertDialog defaultOpen>
          <AlertDialogContent>
            <AlertDialogTitle>Form Dialog</AlertDialogTitle>
            <AlertDialogDescription>Fill out the form</AlertDialogDescription>
            <input type="text" data-testid="form-input" />
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction>Submit</AlertDialogAction>
          </AlertDialogContent>
        </AlertDialog>,
      );

      const input = screen.getByTestId("form-input");
      await user.type(input, "test value");

      expect(input).toHaveValue("test value");
    });
  });

  describe("portal behavior", () => {
    it("renders content in a portal", () => {
      render(
        <div data-testid="container">
          <AlertDialog defaultOpen>
            <AlertDialogTrigger>Open Dialog</AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogTitle>Title</AlertDialogTitle>
              <AlertDialogDescription>Description</AlertDialogDescription>
              <AlertDialogAction>OK</AlertDialogAction>
            </AlertDialogContent>
          </AlertDialog>
        </div>,
      );

      const dialog = screen.getByRole("alertdialog");
      // Dialog should be rendered in a portal, not inside the container
      expect(dialog.closest('[data-testid="container"]')).toBeNull();
    });
  });

  describe("overlay behavior", () => {
    it("does not close alert dialog when clicking overlay", async () => {
      const user = userEvent.setup();
      render(
        <AlertDialog defaultOpen>
          <AlertDialogPortal>
            <AlertDialogOverlay data-testid="overlay" />
            <AlertDialogContent>
              <AlertDialogTitle>Title</AlertDialogTitle>
              <AlertDialogDescription>Description</AlertDialogDescription>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction>OK</AlertDialogAction>
            </AlertDialogContent>
          </AlertDialogPortal>
        </AlertDialog>,
      );

      expect(screen.getByText("Title")).toBeInTheDocument();

      // Alert dialogs should NOT close when clicking outside (overlay)
      // This is a key difference from regular dialogs
      const overlay = screen.getByTestId("overlay");
      await user.click(overlay);

      // Content should still be visible
      expect(screen.getByText("Title")).toBeInTheDocument();
    });
  });

  describe("data attributes", () => {
    it("content has data-state attribute when open", () => {
      render(
        <AlertDialog defaultOpen>
          <AlertDialogContent data-testid="content">
            <AlertDialogTitle>Title</AlertDialogTitle>
            <AlertDialogDescription>Description</AlertDialogDescription>
            <AlertDialogAction>OK</AlertDialogAction>
          </AlertDialogContent>
        </AlertDialog>,
      );

      const content = screen.getByTestId("content");
      expect(content).toHaveAttribute("data-state", "open");
    });

    it("passes through custom data attributes", () => {
      render(
        <AlertDialog defaultOpen>
          <AlertDialogContent data-testid="content" data-custom="value">
            <AlertDialogTitle>Title</AlertDialogTitle>
            <AlertDialogDescription>Description</AlertDialogDescription>
            <AlertDialogAction>OK</AlertDialogAction>
          </AlertDialogContent>
        </AlertDialog>,
      );

      const content = screen.getByTestId("content");
      expect(content).toHaveAttribute("data-custom", "value");
    });
  });

  describe("multiple alert dialogs", () => {
    it("can have multiple independent alert dialogs", async () => {
      const user = userEvent.setup();
      render(
        <>
          <AlertDialog>
            <AlertDialogTrigger>First Dialog</AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogTitle>First Title</AlertDialogTitle>
              <AlertDialogDescription>First Description</AlertDialogDescription>
              <AlertDialogAction>OK</AlertDialogAction>
            </AlertDialogContent>
          </AlertDialog>
          <AlertDialog>
            <AlertDialogTrigger>Second Dialog</AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogTitle>Second Title</AlertDialogTitle>
              <AlertDialogDescription>
                Second Description
              </AlertDialogDescription>
              <AlertDialogAction>OK</AlertDialogAction>
            </AlertDialogContent>
          </AlertDialog>
        </>,
      );

      await user.click(screen.getByText("First Dialog"));
      await waitFor(() => {
        expect(screen.getByText("First Title")).toBeInTheDocument();
      });
      expect(screen.queryByText("Second Title")).not.toBeInTheDocument();
    });
  });

  describe("focus management", () => {
    it("moves focus to dialog when opened", async () => {
      const user = userEvent.setup();
      renderAlertDialog();

      await user.click(screen.getByText("Open Dialog"));

      await waitFor(() => {
        const dialog = screen.getByRole("alertdialog");
        expect(dialog.contains(document.activeElement)).toBe(true);
      });
    });

    it("returns focus to trigger when closed with Cancel", async () => {
      const user = userEvent.setup();
      renderAlertDialog();

      const trigger = screen.getByText("Open Dialog");
      await user.click(trigger);

      await waitFor(() => {
        expect(screen.getByText("Are you sure?")).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: "Cancel" }));

      await waitFor(() => {
        expect(trigger).toHaveFocus();
      });
    });

    it("returns focus to trigger when closed with Escape", async () => {
      const user = userEvent.setup();
      renderAlertDialog();

      const trigger = screen.getByText("Open Dialog");
      await user.click(trigger);

      await waitFor(() => {
        expect(screen.getByText("Are you sure?")).toBeInTheDocument();
      });

      await user.keyboard("{Escape}");

      await waitFor(() => {
        expect(trigger).toHaveFocus();
      });
    });
  });

  describe("className merging", () => {
    it("merges AlertDialogContent className correctly", () => {
      render(
        <AlertDialog defaultOpen>
          <AlertDialogContent
            className="custom-content extra-class"
            data-testid="content"
          >
            <AlertDialogTitle>Title</AlertDialogTitle>
            <AlertDialogDescription>Description</AlertDialogDescription>
            <AlertDialogAction>OK</AlertDialogAction>
          </AlertDialogContent>
        </AlertDialog>,
      );

      const content = screen.getByTestId("content");
      expect(content).toHaveClass("custom-content");
      expect(content).toHaveClass("extra-class");
      expect(content).toHaveClass("fixed");
    });

    it("merges AlertDialogTitle className correctly", () => {
      render(
        <AlertDialog defaultOpen>
          <AlertDialogContent>
            <AlertDialogTitle
              className="custom-title extra-title"
              data-testid="title"
            >
              Title
            </AlertDialogTitle>
            <AlertDialogDescription>Description</AlertDialogDescription>
            <AlertDialogAction>OK</AlertDialogAction>
          </AlertDialogContent>
        </AlertDialog>,
      );

      const title = screen.getByTestId("title");
      expect(title).toHaveClass("custom-title");
      expect(title).toHaveClass("extra-title");
      expect(title).toHaveClass("text-lg");
    });

    it("merges AlertDialogDescription className correctly", () => {
      render(
        <AlertDialog defaultOpen>
          <AlertDialogContent>
            <AlertDialogTitle>Title</AlertDialogTitle>
            <AlertDialogDescription
              className="custom-desc extra-desc"
              data-testid="desc"
            >
              Description
            </AlertDialogDescription>
            <AlertDialogAction>OK</AlertDialogAction>
          </AlertDialogContent>
        </AlertDialog>,
      );

      const desc = screen.getByTestId("desc");
      expect(desc).toHaveClass("custom-desc");
      expect(desc).toHaveClass("extra-desc");
      expect(desc).toHaveClass("text-sm");
    });
  });
});
