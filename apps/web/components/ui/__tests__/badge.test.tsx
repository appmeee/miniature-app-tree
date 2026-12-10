import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { Badge, badgeVariants } from "../badge";

describe("Badge", () => {
  describe("rendering", () => {
    it("renders with default props", () => {
      render(<Badge>Test Badge</Badge>);
      const badge = screen.getByText("Test Badge");
      expect(badge).toBeInTheDocument();
      expect(badge.tagName).toBe("DIV");
    });

    it("renders children correctly", () => {
      render(<Badge>Badge Content</Badge>);
      expect(screen.getByText("Badge Content")).toBeInTheDocument();
    });

    it("renders with custom className", () => {
      render(<Badge className="custom-class">Badge</Badge>);
      const badge = screen.getByText("Badge");
      expect(badge).toHaveClass("custom-class");
    });

    it("merges custom className with variant classes", () => {
      render(<Badge className="my-custom-class">Badge</Badge>);
      const badge = screen.getByText("Badge");
      expect(badge).toHaveClass("my-custom-class");
      expect(badge).toHaveClass("inline-flex");
      expect(badge).toHaveClass("rounded-full");
    });

    it("spreads additional props to div element", () => {
      render(
        <Badge data-testid="test-badge" aria-label="Custom label">
          Badge
        </Badge>,
      );
      const badge = screen.getByTestId("test-badge");
      expect(badge).toHaveAttribute("aria-label", "Custom label");
    });

    it("renders with id attribute", () => {
      render(<Badge id="my-badge">Badge</Badge>);
      const badge = screen.getByText("Badge");
      expect(badge).toHaveAttribute("id", "my-badge");
    });

    it("renders with role attribute", () => {
      render(<Badge role="status">Badge</Badge>);
      const badge = screen.getByRole("status");
      expect(badge).toBeInTheDocument();
    });
  });

  describe("variants", () => {
    it("renders default variant with correct styles", () => {
      render(<Badge variant="default">Default</Badge>);
      const badge = screen.getByText("Default");
      expect(badge).toHaveClass("border-transparent");
      expect(badge).toHaveClass("bg-primary");
      expect(badge).toHaveClass("text-primary-foreground");
    });

    it("renders secondary variant with correct styles", () => {
      render(<Badge variant="secondary">Secondary</Badge>);
      const badge = screen.getByText("Secondary");
      expect(badge).toHaveClass("border-transparent");
      expect(badge).toHaveClass("bg-secondary");
      expect(badge).toHaveClass("text-secondary-foreground");
    });

    it("renders destructive variant with correct styles", () => {
      render(<Badge variant="destructive">Destructive</Badge>);
      const badge = screen.getByText("Destructive");
      expect(badge).toHaveClass("border-transparent");
      expect(badge).toHaveClass("bg-destructive");
      expect(badge).toHaveClass("text-destructive-foreground");
    });

    it("renders outline variant with correct styles", () => {
      render(<Badge variant="outline">Outline</Badge>);
      const badge = screen.getByText("Outline");
      expect(badge).toHaveClass("text-foreground");
      expect(badge).not.toHaveClass("border-transparent");
    });

    it("uses default variant when variant prop is not specified", () => {
      render(<Badge>Badge</Badge>);
      const badge = screen.getByText("Badge");
      expect(badge).toHaveClass("bg-primary");
      expect(badge).toHaveClass("text-primary-foreground");
    });

    it("uses default variant when variant is undefined", () => {
      render(<Badge variant={undefined}>Badge</Badge>);
      const badge = screen.getByText("Badge");
      expect(badge).toHaveClass("bg-primary");
    });
  });

  describe("base styles", () => {
    it("has inline-flex display", () => {
      render(<Badge>Badge</Badge>);
      expect(screen.getByText("Badge")).toHaveClass("inline-flex");
    });

    it("has centered content", () => {
      render(<Badge>Badge</Badge>);
      expect(screen.getByText("Badge")).toHaveClass("items-center");
    });

    it("has rounded-full for pill shape", () => {
      render(<Badge>Badge</Badge>);
      expect(screen.getByText("Badge")).toHaveClass("rounded-full");
    });

    it("has border class", () => {
      render(<Badge>Badge</Badge>);
      expect(screen.getByText("Badge")).toHaveClass("border");
    });

    it("has correct padding", () => {
      render(<Badge>Badge</Badge>);
      const badge = screen.getByText("Badge");
      expect(badge).toHaveClass("px-2.5");
      expect(badge).toHaveClass("py-0.5");
    });

    it("has text-xs font size", () => {
      render(<Badge>Badge</Badge>);
      expect(screen.getByText("Badge")).toHaveClass("text-xs");
    });

    it("has font-semibold weight", () => {
      render(<Badge>Badge</Badge>);
      expect(screen.getByText("Badge")).toHaveClass("font-semibold");
    });

    it("has transition-colors for smooth animations", () => {
      render(<Badge>Badge</Badge>);
      expect(screen.getByText("Badge")).toHaveClass("transition-colors");
    });
  });

  describe("focus styles", () => {
    it("has focus-visible:outline-none", () => {
      render(<Badge>Badge</Badge>);
      expect(screen.getByText("Badge")).toHaveClass(
        "focus-visible:outline-none",
      );
    });

    it("has focus-visible:ring-2 for focus indicator", () => {
      render(<Badge>Badge</Badge>);
      expect(screen.getByText("Badge")).toHaveClass("focus-visible:ring-2");
    });

    it("has focus-visible:ring-ring color", () => {
      render(<Badge>Badge</Badge>);
      expect(screen.getByText("Badge")).toHaveClass("focus-visible:ring-ring");
    });

    it("has focus-visible:ring-offset-2", () => {
      render(<Badge>Badge</Badge>);
      expect(screen.getByText("Badge")).toHaveClass(
        "focus-visible:ring-offset-2",
      );
    });

    it("has focus-visible:ring-offset-background", () => {
      render(<Badge>Badge</Badge>);
      expect(screen.getByText("Badge")).toHaveClass(
        "focus-visible:ring-offset-background",
      );
    });
  });

  describe("hover styles", () => {
    it("default variant has hover:bg-primary/80", () => {
      render(<Badge variant="default">Default</Badge>);
      expect(screen.getByText("Default")).toHaveClass("hover:bg-primary/80");
    });

    it("secondary variant has hover:bg-secondary/80", () => {
      render(<Badge variant="secondary">Secondary</Badge>);
      expect(screen.getByText("Secondary")).toHaveClass(
        "hover:bg-secondary/80",
      );
    });

    it("destructive variant has hover:bg-destructive/80", () => {
      render(<Badge variant="destructive">Destructive</Badge>);
      expect(screen.getByText("Destructive")).toHaveClass(
        "hover:bg-destructive/80",
      );
    });

    it("outline variant does not have hover background change", () => {
      render(<Badge variant="outline">Outline</Badge>);
      const badge = screen.getByText("Outline");
      expect(badge).not.toHaveClass("hover:bg-primary/80");
      expect(badge).not.toHaveClass("hover:bg-secondary/80");
      expect(badge).not.toHaveClass("hover:bg-destructive/80");
    });
  });

  describe("badgeVariants utility", () => {
    it("generates correct class string for default variant", () => {
      const classes = badgeVariants({ variant: "default" });
      expect(classes).toContain("bg-primary");
      expect(classes).toContain("text-primary-foreground");
      expect(classes).toContain("border-transparent");
    });

    it("generates correct class string for secondary variant", () => {
      const classes = badgeVariants({ variant: "secondary" });
      expect(classes).toContain("bg-secondary");
      expect(classes).toContain("text-secondary-foreground");
    });

    it("generates correct class string for destructive variant", () => {
      const classes = badgeVariants({ variant: "destructive" });
      expect(classes).toContain("bg-destructive");
      expect(classes).toContain("text-destructive-foreground");
    });

    it("generates correct class string for outline variant", () => {
      const classes = badgeVariants({ variant: "outline" });
      expect(classes).toContain("text-foreground");
      expect(classes).not.toContain("border-transparent");
    });

    it("merges custom className with variant classes", () => {
      const classes = badgeVariants({
        variant: "default",
        className: "custom-class",
      });
      expect(classes).toContain("custom-class");
      expect(classes).toContain("bg-primary");
    });

    it("uses default variant when not specified", () => {
      const classes = badgeVariants({});
      expect(classes).toContain("bg-primary");
      expect(classes).toContain("text-primary-foreground");
    });

    it("includes all base classes", () => {
      const classes = badgeVariants({});
      expect(classes).toContain("inline-flex");
      expect(classes).toContain("items-center");
      expect(classes).toContain("rounded-full");
      expect(classes).toContain("border");
      expect(classes).toContain("px-2.5");
      expect(classes).toContain("py-0.5");
      expect(classes).toContain("text-xs");
      expect(classes).toContain("font-semibold");
      expect(classes).toContain("transition-colors");
    });
  });

  describe("variant with custom className", () => {
    it("renders default variant with custom className", () => {
      render(
        <Badge variant="default" className="extra-padding">
          Badge
        </Badge>,
      );
      const badge = screen.getByText("Badge");
      expect(badge).toHaveClass("bg-primary");
      expect(badge).toHaveClass("extra-padding");
    });

    it("renders secondary variant with custom className", () => {
      render(
        <Badge variant="secondary" className="ml-2">
          Badge
        </Badge>,
      );
      const badge = screen.getByText("Badge");
      expect(badge).toHaveClass("bg-secondary");
      expect(badge).toHaveClass("ml-2");
    });

    it("renders destructive variant with custom className", () => {
      render(
        <Badge variant="destructive" className="uppercase">
          Badge
        </Badge>,
      );
      const badge = screen.getByText("Badge");
      expect(badge).toHaveClass("bg-destructive");
      expect(badge).toHaveClass("uppercase");
    });

    it("renders outline variant with custom className", () => {
      render(
        <Badge variant="outline" className="shadow-sm">
          Badge
        </Badge>,
      );
      const badge = screen.getByText("Badge");
      expect(badge).toHaveClass("text-foreground");
      expect(badge).toHaveClass("shadow-sm");
    });
  });

  describe("accessibility", () => {
    it("supports aria-label attribute", () => {
      render(<Badge aria-label="Status badge">Active</Badge>);
      const badge = screen.getByText("Active");
      expect(badge).toHaveAttribute("aria-label", "Status badge");
    });

    it("supports aria-describedby attribute", () => {
      render(
        <>
          <Badge aria-describedby="badge-desc">Status</Badge>
          <span id="badge-desc">This indicates the current status</span>
        </>,
      );
      const badge = screen.getByText("Status");
      expect(badge).toHaveAttribute("aria-describedby", "badge-desc");
    });

    it("supports aria-hidden attribute", () => {
      render(<Badge aria-hidden="true">Decorative</Badge>);
      const badge = screen.getByText("Decorative");
      expect(badge).toHaveAttribute("aria-hidden", "true");
    });

    it('can be used with role="status"', () => {
      render(<Badge role="status">Processing</Badge>);
      expect(screen.getByRole("status")).toBeInTheDocument();
    });

    it("supports tabIndex for focusability", () => {
      render(<Badge tabIndex={0}>Focusable</Badge>);
      const badge = screen.getByText("Focusable");
      expect(badge).toHaveAttribute("tabindex", "0");
    });
  });

  describe("content variations", () => {
    it("renders with text content", () => {
      render(<Badge>Simple Text</Badge>);
      expect(screen.getByText("Simple Text")).toBeInTheDocument();
    });

    it("renders with numeric content", () => {
      render(<Badge>42</Badge>);
      expect(screen.getByText("42")).toBeInTheDocument();
    });

    it("renders with JSX content", () => {
      render(
        <Badge>
          <span data-testid="inner-span">Complex Content</span>
        </Badge>,
      );
      expect(screen.getByTestId("inner-span")).toBeInTheDocument();
    });

    it("renders with multiple children", () => {
      render(
        <Badge>
          <span>Icon</span>
          <span>Label</span>
        </Badge>,
      );
      expect(screen.getByText("Icon")).toBeInTheDocument();
      expect(screen.getByText("Label")).toBeInTheDocument();
    });

    it("renders empty badge", () => {
      const { container } = render(<Badge data-testid="empty-badge" />);
      const badge = container.querySelector('[data-testid="empty-badge"]');
      expect(badge).toBeInTheDocument();
    });
  });

  describe("style overrides", () => {
    it("allows style prop to be passed", () => {
      render(<Badge style={{ marginTop: "10px" }}>Styled</Badge>);
      const badge = screen.getByText("Styled");
      expect(badge).toHaveAttribute("style", "margin-top: 10px;");
    });

    it("custom className can override base styles via Tailwind merge", () => {
      render(<Badge className="rounded-none">Square Badge</Badge>);
      const badge = screen.getByText("Square Badge");
      // Tailwind merge removes conflicting rounded-full when rounded-none is applied
      expect(badge).toHaveClass("rounded-none");
      // The base rounded-full is merged away by cn utility
      expect(badge).not.toHaveClass("rounded-full");
    });
  });

  describe("event handlers", () => {
    it("supports onClick handler", () => {
      const handleClick = vi.fn();
      render(<Badge onClick={handleClick}>Clickable</Badge>);
      const badge = screen.getByText("Clickable");
      fireEvent.click(badge);
      expect(handleClick).toHaveBeenCalledTimes(1);
    });

    it("supports onMouseEnter handler", () => {
      const handleMouseEnter = vi.fn();
      render(<Badge onMouseEnter={handleMouseEnter}>Hoverable</Badge>);
      const badge = screen.getByText("Hoverable");
      fireEvent.mouseEnter(badge);
      expect(handleMouseEnter).toHaveBeenCalledTimes(1);
    });

    it("supports onMouseLeave handler", () => {
      const handleMouseLeave = vi.fn();
      render(<Badge onMouseLeave={handleMouseLeave}>Hoverable</Badge>);
      const badge = screen.getByText("Hoverable");
      fireEvent.mouseLeave(badge);
      expect(handleMouseLeave).toHaveBeenCalledTimes(1);
    });
  });

  describe("all variants snapshot", () => {
    it.each([
      ["default", "bg-primary", "text-primary-foreground"],
      ["secondary", "bg-secondary", "text-secondary-foreground"],
      ["destructive", "bg-destructive", "text-destructive-foreground"],
      ["outline", "text-foreground", null],
    ] as const)(
      "variant %s has correct classes",
      (variant, bgClass, textClass) => {
        render(
          <Badge variant={variant} data-testid={`badge-${variant}`}>
            {variant}
          </Badge>,
        );
        const badge = screen.getByTestId(`badge-${variant}`);
        expect(badge).toHaveClass(bgClass);
        if (textClass) {
          expect(badge).toHaveClass(textClass);
        }
      },
    );
  });
});
