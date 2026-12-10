import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRef } from "react";
import { Button, buttonVariants } from "../button";

describe("Button", () => {
  describe("rendering", () => {
    it("renders with default props", () => {
      render(<Button>Click me</Button>);
      const button = screen.getByRole("button", { name: /click me/i });
      expect(button).toBeInTheDocument();
      expect(button.tagName).toBe("BUTTON");
    });

    it("renders children correctly", () => {
      render(<Button>Test Button</Button>);
      expect(screen.getByText("Test Button")).toBeInTheDocument();
    });

    it("renders with custom className", () => {
      render(<Button className="custom-class">Button</Button>);
      const button = screen.getByRole("button");
      expect(button).toHaveClass("custom-class");
    });

    it("forwards ref correctly", () => {
      const ref = createRef<HTMLButtonElement>();
      render(<Button ref={ref}>Button</Button>);
      expect(ref.current).toBeInstanceOf(HTMLButtonElement);
    });

    it("spreads additional props to button element", () => {
      render(
        <Button data-testid="test-button" aria-label="Custom label">
          Button
        </Button>,
      );
      const button = screen.getByTestId("test-button");
      expect(button).toHaveAttribute("aria-label", "Custom label");
    });
  });

  describe("variants", () => {
    it("renders default variant with correct styles", () => {
      render(<Button variant="default">Default</Button>);
      const button = screen.getByRole("button");
      expect(button).toHaveClass("bg-primary");
      expect(button).toHaveClass("text-primary-foreground");
    });

    it("renders destructive variant with correct styles", () => {
      render(<Button variant="destructive">Destructive</Button>);
      const button = screen.getByRole("button");
      expect(button).toHaveClass("bg-destructive");
      expect(button).toHaveClass("text-destructive-foreground");
    });

    it("renders outline variant with correct styles", () => {
      render(<Button variant="outline">Outline</Button>);
      const button = screen.getByRole("button");
      expect(button).toHaveClass("border");
      expect(button).toHaveClass("border-input");
      expect(button).toHaveClass("bg-background");
    });

    it("renders secondary variant with correct styles", () => {
      render(<Button variant="secondary">Secondary</Button>);
      const button = screen.getByRole("button");
      expect(button).toHaveClass("bg-secondary");
      expect(button).toHaveClass("text-secondary-foreground");
    });

    it("renders ghost variant with correct styles", () => {
      render(<Button variant="ghost">Ghost</Button>);
      const button = screen.getByRole("button");
      expect(button).toHaveClass("hover:bg-accent");
      expect(button).toHaveClass("hover:text-accent-foreground");
    });

    it("renders link variant with correct styles", () => {
      render(<Button variant="link">Link</Button>);
      const button = screen.getByRole("button");
      expect(button).toHaveClass("text-primary");
      expect(button).toHaveClass("underline-offset-4");
      expect(button).toHaveClass("hover:underline");
    });

    it("renders brand variant with correct styles", () => {
      render(<Button variant="brand">Brand</Button>);
      const button = screen.getByRole("button");
      expect(button).toHaveClass("bg-brand-500");
      expect(button).toHaveClass("text-white");
      expect(button).toHaveClass("hover:bg-brand-600");
    });

    it("uses default variant when variant prop is not specified", () => {
      render(<Button>Button</Button>);
      const button = screen.getByRole("button");
      expect(button).toHaveClass("bg-primary");
    });
  });

  describe("sizes", () => {
    it("renders default size with correct styles", () => {
      render(<Button size="default">Default Size</Button>);
      const button = screen.getByRole("button");
      expect(button).toHaveClass("h-9");
      expect(button).toHaveClass("touch:min-h-[44px]");
      expect(button).toHaveClass("px-4");
      expect(button).toHaveClass("py-2");
    });

    it("renders sm size with correct styles", () => {
      render(<Button size="sm">Small</Button>);
      const button = screen.getByRole("button");
      expect(button).toHaveClass("h-8");
      expect(button).toHaveClass("touch:min-h-[44px]");
      expect(button).toHaveClass("px-3");
    });

    it("renders lg size with correct styles", () => {
      render(<Button size="lg">Large</Button>);
      const button = screen.getByRole("button");
      expect(button).toHaveClass("h-11");
      expect(button).toHaveClass("touch:min-h-[44px]");
      expect(button).toHaveClass("px-6");
    });

    it("renders xs size with correct styles", () => {
      render(<Button size="xs">Extra Small</Button>);
      const button = screen.getByRole("button");
      expect(button).toHaveClass("h-7");
      expect(button).toHaveClass("px-2");
      expect(button).not.toHaveClass("touch:min-h-[44px]");
      expect(button).not.toHaveClass("min-h-[44px]");
    });

    it("renders icon size with correct styles", () => {
      render(<Button size="icon">Icon</Button>);
      const button = screen.getByRole("button");
      expect(button).toHaveClass("h-9");
      expect(button).toHaveClass("w-9");
      expect(button).toHaveClass("touch:min-h-[44px]");
      expect(button).toHaveClass("touch:min-w-[44px]");
    });

    it("uses default size when size prop is not specified", () => {
      render(<Button>Button</Button>);
      const button = screen.getByRole("button");
      expect(button).toHaveClass("h-9");
      expect(button).toHaveClass("px-4");
    });

    it("keeps xs compact on every pointer", () => {
      const classes = buttonVariants({ size: "xs" }).split(" ");
      expect(classes).not.toContain("touch:min-h-[44px]");
      expect(classes).not.toContain("touch:min-w-[44px]");
    });

    it("gives every other size a 44px minimum on coarse pointers only", () => {
      const sizes = ["default", "sm", "lg", "icon"] as const;
      for (const size of sizes) {
        const classes = buttonVariants({ size }).split(" ");
        expect(classes).toContain("touch:min-h-[44px]");
        expect(classes).toContain("touch:min-w-[44px]");
        expect(classes).not.toContain("min-h-[44px]");
        expect(classes).not.toContain("min-w-[44px]");
      }
    });
  });

  describe("disabled state", () => {
    it("renders disabled button with correct attributes", () => {
      render(<Button disabled>Disabled</Button>);
      const button = screen.getByRole("button");
      expect(button).toBeDisabled();
    });

    it("applies disabled styles", () => {
      render(<Button disabled>Disabled</Button>);
      const button = screen.getByRole("button");
      expect(button).toHaveClass("disabled:pointer-events-none");
      expect(button).toHaveClass("disabled:opacity-50");
    });

    it("does not trigger click events when disabled", async () => {
      const handleClick = vi.fn();
      render(
        <Button disabled onClick={handleClick}>
          Disabled
        </Button>,
      );
      const button = screen.getByRole("button");
      fireEvent.click(button);
      expect(handleClick).not.toHaveBeenCalled();
    });
  });

  describe("click handling", () => {
    it("calls onClick handler when clicked", async () => {
      const handleClick = vi.fn();
      const user = userEvent.setup();
      render(<Button onClick={handleClick}>Click me</Button>);
      const button = screen.getByRole("button");
      await user.click(button);
      expect(handleClick).toHaveBeenCalledTimes(1);
    });

    it("receives event object in onClick handler", async () => {
      const handleClick = vi.fn();
      const user = userEvent.setup();
      render(<Button onClick={handleClick}>Click me</Button>);
      await user.click(screen.getByRole("button"));
      expect(handleClick).toHaveBeenCalledWith(
        expect.objectContaining({
          type: "click",
        }),
      );
    });

    it("handles multiple clicks correctly", async () => {
      const handleClick = vi.fn();
      const user = userEvent.setup();
      render(<Button onClick={handleClick}>Click me</Button>);
      const button = screen.getByRole("button");
      await user.click(button);
      await user.click(button);
      await user.click(button);
      expect(handleClick).toHaveBeenCalledTimes(3);
    });
  });

  describe("asChild prop", () => {
    it("renders as Slot component when asChild is true", () => {
      render(
        <Button asChild>
          <a href="/test">Link Button</a>
        </Button>,
      );
      const link = screen.getByRole("link", { name: /link button/i });
      expect(link).toBeInTheDocument();
      expect(link).toHaveAttribute("href", "/test");
    });

    it("passes styles to child component when asChild is true", () => {
      render(
        <Button asChild variant="destructive" size="lg">
          <a href="/test">Styled Link</a>
        </Button>,
      );
      const link = screen.getByRole("link");
      expect(link).toHaveClass("bg-destructive");
      expect(link).toHaveClass("h-11");
      expect(link).toHaveClass("px-6");
    });

    it("renders as button element when asChild is false (default)", () => {
      render(<Button>Regular Button</Button>);
      expect(screen.getByRole("button")).toBeInTheDocument();
    });
  });

  describe("button types", () => {
    it('renders with type="button" when specified', () => {
      render(<Button type="button">Button</Button>);
      expect(screen.getByRole("button")).toHaveAttribute("type", "button");
    });

    it('renders with type="submit" when specified', () => {
      render(<Button type="submit">Submit</Button>);
      expect(screen.getByRole("button")).toHaveAttribute("type", "submit");
    });

    it('renders with type="reset" when specified', () => {
      render(<Button type="reset">Reset</Button>);
      expect(screen.getByRole("button")).toHaveAttribute("type", "reset");
    });
  });

  describe("accessibility", () => {
    it("has correct focus styles", () => {
      render(<Button>Focusable</Button>);
      const button = screen.getByRole("button");
      expect(button).toHaveClass("focus-visible:outline-none");
      expect(button).toHaveClass("focus-visible:ring-2");
      expect(button).toHaveClass("focus-visible:ring-ring");
      expect(button).toHaveClass("focus-visible:ring-offset-2");
      expect(button).toHaveClass("focus-visible:ring-offset-background");
    });

    it("uses the same focus style for every variant", () => {
      render(
        <>
          <Button variant="default">Default</Button>
          <Button variant="outline">Outline</Button>
        </>,
      );
      for (const button of screen.getAllByRole("button")) {
        expect(button).toHaveClass("focus-visible:ring-ring");
        expect(button).not.toHaveClass("focus-visible:ring-offset-4");
        expect(button).not.toHaveClass("focus-visible:scale-[1.02]");
        expect(button).not.toHaveClass("focus-visible:ring-primary/50");
        expect(button).not.toHaveClass("focus-visible:ring-foreground/30");
      }
    });

    it("is focusable when enabled", async () => {
      const user = userEvent.setup();
      render(<Button>Focusable</Button>);
      const button = screen.getByRole("button");
      await user.tab();
      expect(button).toHaveFocus();
    });

    it("supports aria attributes", () => {
      render(
        <Button aria-pressed="true" aria-expanded="false">
          Toggle
        </Button>,
      );
      const button = screen.getByRole("button");
      expect(button).toHaveAttribute("aria-pressed", "true");
      expect(button).toHaveAttribute("aria-expanded", "false");
    });

    it("supports aria-describedby", () => {
      render(
        <>
          <Button aria-describedby="description">Action</Button>
          <span id="description">This button performs an action</span>
        </>,
      );
      const button = screen.getByRole("button");
      expect(button).toHaveAttribute("aria-describedby", "description");
    });
  });

  describe("buttonVariants utility", () => {
    it("generates correct class string for default variant", () => {
      const classes = buttonVariants({ variant: "default", size: "default" });
      expect(classes).toContain("bg-primary");
      expect(classes).toContain("h-9");
    });

    it("generates correct class string for destructive variant", () => {
      const classes = buttonVariants({ variant: "destructive" });
      expect(classes).toContain("bg-destructive");
    });

    it("generates correct class string for outline variant", () => {
      const classes = buttonVariants({ variant: "outline" });
      expect(classes).toContain("border");
      expect(classes).toContain("bg-background");
    });

    it("generates correct class string for all sizes", () => {
      expect(buttonVariants({ size: "default" })).toContain("h-9");
      expect(buttonVariants({ size: "sm" })).toContain("px-3");
      expect(buttonVariants({ size: "xs" })).toContain("h-7");
      expect(buttonVariants({ size: "lg" })).toContain("h-11");
      expect(buttonVariants({ size: "icon" })).toContain("w-9");
    });

    it("merges custom className with variant classes", () => {
      const classes = buttonVariants({
        variant: "default",
        className: "custom-class",
      });
      expect(classes).toContain("custom-class");
      expect(classes).toContain("bg-primary");
    });

    it("uses default variant and size when not specified", () => {
      const classes = buttonVariants({});
      expect(classes).toContain("bg-primary");
      expect(classes).toContain("h-9");
    });
  });

  describe("combined variant and size", () => {
    it("renders destructive variant with lg size", () => {
      render(
        <Button variant="destructive" size="lg">
          Delete
        </Button>,
      );
      const button = screen.getByRole("button");
      expect(button).toHaveClass("bg-destructive");
      expect(button).toHaveClass("h-11");
      expect(button).toHaveClass("px-6");
    });

    it("renders outline variant with sm size", () => {
      render(
        <Button variant="outline" size="sm">
          Cancel
        </Button>,
      );
      const button = screen.getByRole("button");
      expect(button).toHaveClass("border");
      expect(button).toHaveClass("px-3");
    });

    it("renders ghost variant with icon size", () => {
      render(
        <Button variant="ghost" size="icon">
          X
        </Button>,
      );
      const button = screen.getByRole("button");
      expect(button).toHaveClass("hover:bg-accent");
      expect(button).toHaveClass("w-9");
    });
  });

  describe("displayName", () => {
    it("has correct displayName for debugging", () => {
      expect(Button.displayName).toBe("Button");
    });
  });

  describe("base styles", () => {
    it("has inline-flex display", () => {
      render(<Button>Button</Button>);
      expect(screen.getByRole("button")).toHaveClass("inline-flex");
    });

    it("has centered content", () => {
      render(<Button>Button</Button>);
      const button = screen.getByRole("button");
      expect(button).toHaveClass("items-center");
      expect(button).toHaveClass("justify-center");
    });

    it("has whitespace-nowrap", () => {
      render(<Button>Button</Button>);
      expect(screen.getByRole("button")).toHaveClass("whitespace-nowrap");
    });

    it("has rounded corners", () => {
      render(<Button>Button</Button>);
      expect(screen.getByRole("button")).toHaveClass("rounded-md");
    });

    it("has text-sm font-medium", () => {
      render(<Button>Button</Button>);
      const button = screen.getByRole("button");
      expect(button).toHaveClass("text-sm");
      expect(button).toHaveClass("font-medium");
    });

    it("has transition-all for animations", () => {
      render(<Button>Button</Button>);
      expect(screen.getByRole("button")).toHaveClass("transition-all");
    });
  });

  describe("keyboard interaction", () => {
    it("triggers click on Enter key", async () => {
      const handleClick = vi.fn();
      const user = userEvent.setup();
      render(<Button onClick={handleClick}>Press Enter</Button>);
      const button = screen.getByRole("button");
      button.focus();
      await user.keyboard("{Enter}");
      expect(handleClick).toHaveBeenCalledTimes(1);
    });

    it("triggers click on Space key", async () => {
      const handleClick = vi.fn();
      const user = userEvent.setup();
      render(<Button onClick={handleClick}>Press Space</Button>);
      const button = screen.getByRole("button");
      button.focus();
      await user.keyboard(" ");
      expect(handleClick).toHaveBeenCalledTimes(1);
    });

    it("does not trigger click on other keys", async () => {
      const handleClick = vi.fn();
      const user = userEvent.setup();
      render(<Button onClick={handleClick}>Other Keys</Button>);
      const button = screen.getByRole("button");
      button.focus();
      await user.keyboard("a");
      expect(handleClick).not.toHaveBeenCalled();
    });
  });
});
