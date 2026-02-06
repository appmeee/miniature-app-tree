import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { createRef } from "react";
import { Separator } from "../separator";

describe("Separator", () => {
  describe("rendering", () => {
    it("renders with default props", () => {
      render(<Separator data-testid="separator" />);
      const separator = screen.getByTestId("separator");
      expect(separator).toBeInTheDocument();
    });

    it("renders as a div element", () => {
      const { container } = render(<Separator />);
      const separator = container.firstChild;
      expect(separator).toBeInstanceOf(HTMLDivElement);
    });

    it("renders with custom className", () => {
      render(<Separator className="custom-class" data-testid="separator" />);
      const separator = screen.getByTestId("separator");
      expect(separator).toHaveClass("custom-class");
    });

    it("merges custom className with base classes", () => {
      render(<Separator className="my-4" data-testid="separator" />);
      const separator = screen.getByTestId("separator");
      expect(separator).toHaveClass("my-4");
      expect(separator).toHaveClass("shrink-0");
      expect(separator).toHaveClass("bg-border");
    });

    it("spreads additional props to separator element", () => {
      render(<Separator data-testid="separator" id="my-separator" />);
      const separator = screen.getByTestId("separator");
      expect(separator).toHaveAttribute("id", "my-separator");
    });

    it("has correct displayName", () => {
      expect(Separator.displayName).toBe("Separator");
    });

    it("renders multiple separators independently", () => {
      render(
        <>
          <Separator data-testid="separator-1" className="my-2" />
          <Separator data-testid="separator-2" className="my-4" />
          <Separator data-testid="separator-3" className="my-6" />
        </>,
      );
      expect(screen.getByTestId("separator-1")).toHaveClass("my-2");
      expect(screen.getByTestId("separator-2")).toHaveClass("my-4");
      expect(screen.getByTestId("separator-3")).toHaveClass("my-6");
    });
  });

  describe("horizontal orientation (default)", () => {
    it("renders with horizontal orientation by default", () => {
      render(<Separator data-testid="separator" />);
      const separator = screen.getByTestId("separator");
      expect(separator).toHaveAttribute("data-orientation", "horizontal");
    });

    it("has horizontal styling classes", () => {
      render(<Separator data-testid="separator" />);
      const separator = screen.getByTestId("separator");
      expect(separator).toHaveClass("h-[1px]");
      expect(separator).toHaveClass("w-full");
    });

    it("renders with explicit horizontal orientation", () => {
      render(<Separator orientation="horizontal" data-testid="separator" />);
      const separator = screen.getByTestId("separator");
      expect(separator).toHaveAttribute("data-orientation", "horizontal");
      expect(separator).toHaveClass("h-[1px]");
      expect(separator).toHaveClass("w-full");
    });
  });

  describe("vertical orientation", () => {
    it("renders with vertical orientation", () => {
      render(<Separator orientation="vertical" data-testid="separator" />);
      const separator = screen.getByTestId("separator");
      expect(separator).toHaveAttribute("data-orientation", "vertical");
    });

    it("has vertical styling classes", () => {
      render(<Separator orientation="vertical" data-testid="separator" />);
      const separator = screen.getByTestId("separator");
      expect(separator).toHaveClass("h-full");
      expect(separator).toHaveClass("w-[1px]");
    });

    it("does not have horizontal classes when vertical", () => {
      render(<Separator orientation="vertical" data-testid="separator" />);
      const separator = screen.getByTestId("separator");
      expect(separator).not.toHaveClass("h-[1px]");
      expect(separator).not.toHaveClass("w-full");
    });
  });

  describe("decorative mode", () => {
    it("is decorative by default", () => {
      render(<Separator data-testid="separator" />);
      const separator = screen.getByTestId("separator");
      // Decorative separators do not have role="separator"
      expect(separator).not.toHaveAttribute("role", "separator");
    });

    it("renders with explicit decorative={true}", () => {
      render(<Separator decorative={true} data-testid="separator" />);
      const separator = screen.getByTestId("separator");
      // Decorative separators do not have role="separator"
      expect(separator).not.toHaveAttribute("role", "separator");
    });

    it('does not have role="separator" when decorative', () => {
      render(<Separator decorative={true} data-testid="separator" />);
      const separator = screen.getByTestId("separator");
      expect(separator).not.toHaveAttribute("role", "separator");
    });
  });

  describe('non-decorative mode (role="separator")', () => {
    it('has role="separator" when not decorative', () => {
      render(<Separator decorative={false} data-testid="separator" />);
      const separator = screen.getByRole("separator");
      expect(separator).toBeInTheDocument();
    });

    it("does not have aria-hidden when not decorative", () => {
      render(<Separator decorative={false} data-testid="separator" />);
      const separator = screen.getByRole("separator");
      expect(separator).not.toHaveAttribute("aria-hidden", "true");
    });

    it("does not have aria-orientation for horizontal separator (default per ARIA spec)", () => {
      render(
        <Separator
          decorative={false}
          orientation="horizontal"
          data-testid="separator"
        />,
      );
      const separator = screen.getByRole("separator");
      // Per ARIA spec, horizontal is the default for separators so aria-orientation is not set
      expect(separator).not.toHaveAttribute("aria-orientation");
    });

    it("has correct aria-orientation for vertical separator", () => {
      render(
        <Separator
          decorative={false}
          orientation="vertical"
          data-testid="separator"
        />,
      );
      const separator = screen.getByRole("separator");
      expect(separator).toHaveAttribute("aria-orientation", "vertical");
    });
  });

  describe("base styles", () => {
    it("has shrink-0 class", () => {
      render(<Separator data-testid="separator" />);
      expect(screen.getByTestId("separator")).toHaveClass("shrink-0");
    });

    it("has bg-border class for background color", () => {
      render(<Separator data-testid="separator" />);
      expect(screen.getByTestId("separator")).toHaveClass("bg-border");
    });

    it("has all base classes together", () => {
      render(<Separator data-testid="separator" />);
      const separator = screen.getByTestId("separator");
      expect(separator).toHaveClass("shrink-0");
      expect(separator).toHaveClass("bg-border");
    });
  });

  describe("custom className overrides", () => {
    it("allows custom background color override", () => {
      render(<Separator className="bg-gray-300" data-testid="separator" />);
      const separator = screen.getByTestId("separator");
      expect(separator).toHaveClass("bg-gray-300");
      // tailwind-merge removes conflicting classes
      expect(separator).not.toHaveClass("bg-border");
    });

    it("allows custom height override for horizontal separator", () => {
      render(<Separator className="h-1" data-testid="separator" />);
      const separator = screen.getByTestId("separator");
      expect(separator).toHaveClass("h-1");
    });

    it("allows custom width override for vertical separator", () => {
      render(
        <Separator
          orientation="vertical"
          className="w-1"
          data-testid="separator"
        />,
      );
      const separator = screen.getByTestId("separator");
      expect(separator).toHaveClass("w-1");
    });

    it("allows custom margin classes", () => {
      render(<Separator className="my-4" data-testid="separator" />);
      const separator = screen.getByTestId("separator");
      expect(separator).toHaveClass("my-4");
    });

    it("allows multiple custom classes", () => {
      render(<Separator className="my-4 bg-red-500" data-testid="separator" />);
      const separator = screen.getByTestId("separator");
      expect(separator).toHaveClass("my-4");
      expect(separator).toHaveClass("bg-red-500");
    });
  });

  describe("different sizes", () => {
    it("renders thin horizontal separator (default)", () => {
      render(<Separator data-testid="separator" />);
      const separator = screen.getByTestId("separator");
      expect(separator).toHaveClass("h-[1px]");
    });

    it("renders thicker horizontal separator with custom class", () => {
      render(<Separator className="h-0.5" data-testid="separator" />);
      const separator = screen.getByTestId("separator");
      expect(separator).toHaveClass("h-0.5");
    });

    it("renders thick horizontal separator with custom class", () => {
      render(<Separator className="h-1" data-testid="separator" />);
      const separator = screen.getByTestId("separator");
      expect(separator).toHaveClass("h-1");
    });

    it("renders thin vertical separator (default)", () => {
      render(<Separator orientation="vertical" data-testid="separator" />);
      const separator = screen.getByTestId("separator");
      expect(separator).toHaveClass("w-[1px]");
    });

    it("renders thicker vertical separator with custom class", () => {
      render(
        <Separator
          orientation="vertical"
          className="w-0.5"
          data-testid="separator"
        />,
      );
      const separator = screen.getByTestId("separator");
      expect(separator).toHaveClass("w-0.5");
    });

    it("renders with partial width", () => {
      render(<Separator className="w-1/2" data-testid="separator" />);
      const separator = screen.getByTestId("separator");
      expect(separator).toHaveClass("w-1/2");
    });

    it("renders with fixed width", () => {
      render(<Separator className="w-40" data-testid="separator" />);
      const separator = screen.getByTestId("separator");
      expect(separator).toHaveClass("w-40");
    });
  });

  describe("color variants", () => {
    it("renders with default border color", () => {
      render(<Separator data-testid="separator" />);
      const separator = screen.getByTestId("separator");
      expect(separator).toHaveClass("bg-border");
    });

    it("renders with muted color", () => {
      render(<Separator className="bg-muted" data-testid="separator" />);
      const separator = screen.getByTestId("separator");
      expect(separator).toHaveClass("bg-muted");
    });

    it("renders with primary color", () => {
      render(<Separator className="bg-primary" data-testid="separator" />);
      const separator = screen.getByTestId("separator");
      expect(separator).toHaveClass("bg-primary");
    });

    it("renders with custom gray color", () => {
      render(<Separator className="bg-gray-200" data-testid="separator" />);
      const separator = screen.getByTestId("separator");
      expect(separator).toHaveClass("bg-gray-200");
    });

    it("renders with opacity modifier", () => {
      render(<Separator className="bg-border/50" data-testid="separator" />);
      const separator = screen.getByTestId("separator");
      expect(separator).toHaveClass("bg-border/50");
    });
  });

  describe("accessibility attributes", () => {
    it("supports aria-label attribute", () => {
      render(
        <Separator
          decorative={false}
          aria-label="Content divider"
          data-testid="separator"
        />,
      );
      const separator = screen.getByTestId("separator");
      expect(separator).toHaveAttribute("aria-label", "Content divider");
    });

    it("supports aria-labelledby attribute", () => {
      render(
        <>
          <span id="separator-label">Section divider</span>
          <Separator
            decorative={false}
            aria-labelledby="separator-label"
            data-testid="separator"
          />
        </>,
      );
      const separator = screen.getByTestId("separator");
      expect(separator).toHaveAttribute("aria-labelledby", "separator-label");
    });

    it("supports custom data attributes", () => {
      render(<Separator data-custom="value" data-testid="separator" />);
      const separator = screen.getByTestId("separator");
      expect(separator).toHaveAttribute("data-custom", "value");
    });

    it("has correct orientation data attribute for horizontal", () => {
      render(<Separator data-testid="separator" />);
      const separator = screen.getByTestId("separator");
      expect(separator).toHaveAttribute("data-orientation", "horizontal");
    });

    it("has correct orientation data attribute for vertical", () => {
      render(<Separator orientation="vertical" data-testid="separator" />);
      const separator = screen.getByTestId("separator");
      expect(separator).toHaveAttribute("data-orientation", "vertical");
    });
  });

  describe("ref forwarding", () => {
    it("forwards ref correctly", () => {
      const ref = createRef<HTMLDivElement>();
      render(<Separator ref={ref} />);
      expect(ref.current).toBeInstanceOf(HTMLDivElement);
    });

    it("allows accessing DOM properties via ref", () => {
      const ref = createRef<HTMLDivElement>();
      render(<Separator ref={ref} data-testid="separator" />);
      expect(ref.current?.tagName).toBe("DIV");
    });

    it("allows accessing className via ref", () => {
      const ref = createRef<HTMLDivElement>();
      render(<Separator ref={ref} className="my-custom-class" />);
      expect(ref.current?.classList.contains("my-custom-class")).toBe(true);
    });

    it("allows accessing data attributes via ref", () => {
      const ref = createRef<HTMLDivElement>();
      render(<Separator ref={ref} />);
      expect(ref.current?.dataset.orientation).toBe("horizontal");
    });
  });

  describe("style prop", () => {
    it("allows inline style prop", () => {
      render(
        <Separator
          style={{ marginTop: "10px", marginBottom: "10px" }}
          data-testid="separator"
        />,
      );
      const separator = screen.getByTestId("separator");
      expect(separator).toHaveStyle({
        marginTop: "10px",
        marginBottom: "10px",
      });
    });

    it("allows custom background via style", () => {
      render(
        <Separator
          style={{ backgroundColor: "rgb(200, 200, 200)" }}
          data-testid="separator"
        />,
      );
      const separator = screen.getByTestId("separator");
      expect(separator).toHaveStyle({ backgroundColor: "rgb(200, 200, 200)" });
    });

    it("allows custom height via style", () => {
      render(<Separator style={{ height: "2px" }} data-testid="separator" />);
      const separator = screen.getByTestId("separator");
      expect(separator).toHaveStyle({ height: "2px" });
    });

    it("allows custom width via style for vertical", () => {
      render(
        <Separator
          orientation="vertical"
          style={{ width: "2px" }}
          data-testid="separator"
        />,
      );
      const separator = screen.getByTestId("separator");
      expect(separator).toHaveStyle({ width: "2px" });
    });
  });

  describe("event handlers", () => {
    it("supports onClick handler", () => {
      const handleClick = vi.fn();
      render(<Separator onClick={handleClick} data-testid="separator" />);
      const separator = screen.getByTestId("separator");
      separator.click();
      expect(handleClick).toHaveBeenCalledTimes(1);
    });

    it("supports onMouseEnter handler", () => {
      const handleMouseEnter = vi.fn();
      render(
        <Separator onMouseEnter={handleMouseEnter} data-testid="separator" />,
      );
      const separator = screen.getByTestId("separator");
      fireEvent.mouseEnter(separator);
      expect(handleMouseEnter).toHaveBeenCalledTimes(1);
    });

    it("supports onMouseLeave handler", () => {
      const handleMouseLeave = vi.fn();
      render(
        <Separator onMouseLeave={handleMouseLeave} data-testid="separator" />,
      );
      const separator = screen.getByTestId("separator");
      fireEvent.mouseLeave(separator);
      expect(handleMouseLeave).toHaveBeenCalledTimes(1);
    });
  });

  describe("composition patterns", () => {
    it("renders in a navigation menu", () => {
      render(
        <nav>
          <a href="#home">Home</a>
          <Separator data-testid="separator" />
          <a href="#about">About</a>
        </nav>,
      );
      expect(screen.getByTestId("separator")).toBeInTheDocument();
    });

    it("renders in a card", () => {
      render(
        <div className="card">
          <div>Header</div>
          <Separator data-testid="separator" />
          <div>Content</div>
        </div>,
      );
      expect(screen.getByTestId("separator")).toBeInTheDocument();
    });

    it("renders multiple separators in a list", () => {
      render(
        <div>
          <div>Item 1</div>
          <Separator data-testid="separator-1" />
          <div>Item 2</div>
          <Separator data-testid="separator-2" />
          <div>Item 3</div>
        </div>,
      );
      expect(screen.getByTestId("separator-1")).toBeInTheDocument();
      expect(screen.getByTestId("separator-2")).toBeInTheDocument();
    });

    it("renders vertical separator in a flex container", () => {
      render(
        <div className="flex">
          <span>Left</span>
          <Separator
            orientation="vertical"
            className="mx-2 h-6"
            data-testid="separator"
          />
          <span>Right</span>
        </div>,
      );
      const separator = screen.getByTestId("separator");
      expect(separator).toHaveAttribute("data-orientation", "vertical");
      expect(separator).toHaveClass("mx-2");
      expect(separator).toHaveClass("h-6");
    });
  });

  describe("responsive classes", () => {
    it("supports responsive margin classes", () => {
      render(
        <Separator className="my-2 md:my-4 lg:my-6" data-testid="separator" />,
      );
      const separator = screen.getByTestId("separator");
      expect(separator).toHaveClass("my-2");
      expect(separator).toHaveClass("md:my-4");
      expect(separator).toHaveClass("lg:my-6");
    });

    it("supports responsive display classes", () => {
      render(<Separator className="hidden sm:block" data-testid="separator" />);
      const separator = screen.getByTestId("separator");
      expect(separator).toHaveClass("hidden");
      expect(separator).toHaveClass("sm:block");
    });

    it("supports responsive background classes", () => {
      render(
        <Separator
          className="bg-border dark:bg-border/50"
          data-testid="separator"
        />,
      );
      const separator = screen.getByTestId("separator");
      expect(separator).toHaveClass("dark:bg-border/50");
    });
  });

  describe("dark mode support", () => {
    it("supports dark mode background class", () => {
      render(
        <Separator
          className="bg-border dark:bg-gray-700"
          data-testid="separator"
        />,
      );
      const separator = screen.getByTestId("separator");
      expect(separator).toHaveClass("dark:bg-gray-700");
    });

    it("supports dark mode with opacity", () => {
      render(
        <Separator
          className="bg-border/50 dark:bg-border/30"
          data-testid="separator"
        />,
      );
      const separator = screen.getByTestId("separator");
      expect(separator).toHaveClass("bg-border/50");
      expect(separator).toHaveClass("dark:bg-border/30");
    });
  });

  describe("edge cases", () => {
    it("renders with empty className", () => {
      render(<Separator className="" data-testid="separator" />);
      const separator = screen.getByTestId("separator");
      expect(separator).toHaveClass("shrink-0");
      expect(separator).toHaveClass("bg-border");
    });

    it("renders with undefined className", () => {
      render(<Separator className={undefined} data-testid="separator" />);
      const separator = screen.getByTestId("separator");
      expect(separator).toHaveClass("shrink-0");
    });

    it("renders with whitespace-only className", () => {
      render(<Separator className="   " data-testid="separator" />);
      const separator = screen.getByTestId("separator");
      expect(separator).toHaveClass("shrink-0");
    });

    it("handles multiple sequential class additions", () => {
      render(
        <Separator
          className="my-4 bg-gray-200 h-1 rounded"
          data-testid="separator"
        />,
      );
      const separator = screen.getByTestId("separator");
      expect(separator).toHaveClass("my-4");
      expect(separator).toHaveClass("bg-gray-200");
      expect(separator).toHaveClass("h-1");
      expect(separator).toHaveClass("rounded");
    });

    it("handles switching orientation via rerender", () => {
      const { rerender } = render(<Separator data-testid="separator" />);
      const separator = screen.getByTestId("separator");

      expect(separator).toHaveAttribute("data-orientation", "horizontal");
      expect(separator).toHaveClass("h-[1px]");
      expect(separator).toHaveClass("w-full");

      rerender(<Separator orientation="vertical" data-testid="separator" />);
      expect(separator).toHaveAttribute("data-orientation", "vertical");
      expect(separator).toHaveClass("h-full");
      expect(separator).toHaveClass("w-[1px]");
    });

    it("handles switching decorative mode via rerender", () => {
      const { rerender } = render(
        <Separator decorative={true} data-testid="separator" />,
      );
      const separator = screen.getByTestId("separator");

      // Decorative separators do not have role="separator"
      expect(separator).not.toHaveAttribute("role", "separator");

      rerender(<Separator decorative={false} data-testid="separator" />);
      expect(separator).toHaveAttribute("role", "separator");
    });
  });

  describe("className merging", () => {
    it("merges custom className with default classes", () => {
      render(
        <Separator
          className="my-custom-class another-class"
          data-testid="separator"
        />,
      );
      const separator = screen.getByTestId("separator");

      expect(separator).toHaveClass("my-custom-class");
      expect(separator).toHaveClass("another-class");
      expect(separator).toHaveClass("shrink-0");
    });

    it("allows overriding default styles with custom className", () => {
      render(<Separator className="h-2 w-1/2" data-testid="separator" />);
      const separator = screen.getByTestId("separator");

      expect(separator).toHaveClass("h-2");
      expect(separator).toHaveClass("w-1/2");
    });
  });

  describe("data attributes", () => {
    it("passes through data-testid attribute", () => {
      render(<Separator data-testid="custom-separator" />);
      const separator = screen.getByTestId("custom-separator");
      expect(separator).toBeInTheDocument();
    });

    it("passes through custom data attributes", () => {
      render(<Separator data-custom="value" data-testid="data-separator" />);
      const separator = screen.getByTestId("data-separator");
      expect(separator).toHaveAttribute("data-custom", "value");
    });

    it("has data-orientation attribute reflecting current orientation", () => {
      const { rerender } = render(
        <Separator orientation="horizontal" data-testid="separator" />,
      );
      const separator = screen.getByTestId("separator");

      expect(separator).toHaveAttribute("data-orientation", "horizontal");

      rerender(<Separator orientation="vertical" data-testid="separator" />);
      expect(separator).toHaveAttribute("data-orientation", "vertical");
    });
  });
});
