import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { Skeleton } from "../skeleton";

describe("Skeleton", () => {
  describe("rendering", () => {
    it("renders with default props", () => {
      render(<Skeleton data-testid="skeleton" />);
      const skeleton = screen.getByTestId("skeleton");
      expect(skeleton).toBeInTheDocument();
      expect(skeleton.tagName).toBe("DIV");
    });

    it("renders as a div element", () => {
      const { container } = render(<Skeleton />);
      const skeleton = container.firstChild;
      expect(skeleton).toBeInstanceOf(HTMLDivElement);
    });

    it("renders with custom className", () => {
      render(<Skeleton className="custom-class" data-testid="skeleton" />);
      const skeleton = screen.getByTestId("skeleton");
      expect(skeleton).toHaveClass("custom-class");
    });

    it("merges custom className with base classes", () => {
      render(<Skeleton className="w-32 h-4" data-testid="skeleton" />);
      const skeleton = screen.getByTestId("skeleton");
      expect(skeleton).toHaveClass("w-32");
      expect(skeleton).toHaveClass("h-4");
      expect(skeleton).toHaveClass("animate-pulse");
      expect(skeleton).toHaveClass("rounded-md");
      expect(skeleton).toHaveClass("bg-muted");
    });

    it("spreads additional props to div element", () => {
      render(
        <Skeleton
          data-testid="skeleton"
          aria-label="Loading content"
          id="my-skeleton"
        />,
      );
      const skeleton = screen.getByTestId("skeleton");
      expect(skeleton).toHaveAttribute("aria-label", "Loading content");
      expect(skeleton).toHaveAttribute("id", "my-skeleton");
    });

    it("renders with role attribute", () => {
      render(<Skeleton role="status" data-testid="skeleton" />);
      const skeleton = screen.getByRole("status");
      expect(skeleton).toBeInTheDocument();
    });

    it("renders multiple skeletons independently", () => {
      render(
        <>
          <Skeleton data-testid="skeleton-1" className="h-4" />
          <Skeleton data-testid="skeleton-2" className="h-8" />
          <Skeleton data-testid="skeleton-3" className="h-12" />
        </>,
      );
      expect(screen.getByTestId("skeleton-1")).toHaveClass("h-4");
      expect(screen.getByTestId("skeleton-2")).toHaveClass("h-8");
      expect(screen.getByTestId("skeleton-3")).toHaveClass("h-12");
    });
  });

  describe("base styles", () => {
    it("has animate-pulse class for animation", () => {
      render(<Skeleton data-testid="skeleton" />);
      expect(screen.getByTestId("skeleton")).toHaveClass("animate-pulse");
    });

    it("has rounded-md class for border radius", () => {
      render(<Skeleton data-testid="skeleton" />);
      expect(screen.getByTestId("skeleton")).toHaveClass("rounded-md");
    });

    it("has bg-muted class for background color", () => {
      render(<Skeleton data-testid="skeleton" />);
      expect(screen.getByTestId("skeleton")).toHaveClass("bg-muted");
    });

    it("has all base classes together", () => {
      render(<Skeleton data-testid="skeleton" />);
      const skeleton = screen.getByTestId("skeleton");
      expect(skeleton).toHaveClass("animate-pulse");
      expect(skeleton).toHaveClass("rounded-md");
      expect(skeleton).toHaveClass("bg-muted");
    });
  });

  describe("custom className overrides", () => {
    it("allows custom background color override (replaces base bg-muted via tailwind-merge)", () => {
      render(<Skeleton className="bg-gray-300" data-testid="skeleton" />);
      const skeleton = screen.getByTestId("skeleton");
      expect(skeleton).toHaveClass("bg-gray-300");
      // tailwind-merge removes conflicting classes, so bg-muted is not present
      expect(skeleton).not.toHaveClass("bg-muted");
    });

    it("allows custom border radius override (replaces base rounded-md via tailwind-merge)", () => {
      render(<Skeleton className="rounded-full" data-testid="skeleton" />);
      const skeleton = screen.getByTestId("skeleton");
      expect(skeleton).toHaveClass("rounded-full");
      // tailwind-merge removes conflicting classes, so rounded-md is not present
      expect(skeleton).not.toHaveClass("rounded-md");
    });

    it("allows disabling animation with custom class", () => {
      render(<Skeleton className="animate-none" data-testid="skeleton" />);
      const skeleton = screen.getByTestId("skeleton");
      expect(skeleton).toHaveClass("animate-none");
    });

    it("allows custom sizing classes", () => {
      render(<Skeleton className="w-full h-10" data-testid="skeleton" />);
      const skeleton = screen.getByTestId("skeleton");
      expect(skeleton).toHaveClass("w-full");
      expect(skeleton).toHaveClass("h-10");
    });

    it("allows custom margin and padding", () => {
      render(<Skeleton className="m-4 p-2" data-testid="skeleton" />);
      const skeleton = screen.getByTestId("skeleton");
      expect(skeleton).toHaveClass("m-4");
      expect(skeleton).toHaveClass("p-2");
    });
  });

  describe("common skeleton patterns", () => {
    it("renders text line skeleton", () => {
      render(
        <Skeleton className="h-4 w-[250px]" data-testid="text-skeleton" />,
      );
      const skeleton = screen.getByTestId("text-skeleton");
      expect(skeleton).toHaveClass("h-4");
      expect(skeleton).toHaveClass("w-[250px]");
    });

    it("renders avatar skeleton", () => {
      render(
        <Skeleton
          className="h-12 w-12 rounded-full"
          data-testid="avatar-skeleton"
        />,
      );
      const skeleton = screen.getByTestId("avatar-skeleton");
      expect(skeleton).toHaveClass("h-12");
      expect(skeleton).toHaveClass("w-12");
      expect(skeleton).toHaveClass("rounded-full");
    });

    it("renders card skeleton", () => {
      render(
        <div className="space-y-3">
          <Skeleton
            className="h-[125px] w-[250px] rounded-xl"
            data-testid="card-image"
          />
          <Skeleton className="h-4 w-[250px]" data-testid="card-title" />
          <Skeleton className="h-4 w-[200px]" data-testid="card-description" />
        </div>,
      );
      expect(screen.getByTestId("card-image")).toHaveClass("h-[125px]");
      expect(screen.getByTestId("card-title")).toHaveClass("h-4");
      expect(screen.getByTestId("card-description")).toHaveClass("w-[200px]");
    });

    it("renders button skeleton", () => {
      render(<Skeleton className="h-10 w-24" data-testid="button-skeleton" />);
      const skeleton = screen.getByTestId("button-skeleton");
      expect(skeleton).toHaveClass("h-10");
      expect(skeleton).toHaveClass("w-24");
    });

    it("renders table row skeleton", () => {
      render(
        <div className="flex gap-4">
          <Skeleton className="h-4 w-20" data-testid="cell-1" />
          <Skeleton className="h-4 w-40" data-testid="cell-2" />
          <Skeleton className="h-4 w-32" data-testid="cell-3" />
        </div>,
      );
      expect(screen.getByTestId("cell-1")).toHaveClass("w-20");
      expect(screen.getByTestId("cell-2")).toHaveClass("w-40");
      expect(screen.getByTestId("cell-3")).toHaveClass("w-32");
    });
  });

  describe("accessibility", () => {
    it("supports aria-label attribute", () => {
      render(<Skeleton aria-label="Loading" data-testid="skeleton" />);
      const skeleton = screen.getByTestId("skeleton");
      expect(skeleton).toHaveAttribute("aria-label", "Loading");
    });

    it("supports aria-busy attribute", () => {
      render(<Skeleton aria-busy="true" data-testid="skeleton" />);
      const skeleton = screen.getByTestId("skeleton");
      expect(skeleton).toHaveAttribute("aria-busy", "true");
    });

    it("supports aria-hidden attribute", () => {
      render(<Skeleton aria-hidden="true" data-testid="skeleton" />);
      const skeleton = screen.getByTestId("skeleton");
      expect(skeleton).toHaveAttribute("aria-hidden", "true");
    });

    it('supports role="progressbar" for loading indication', () => {
      render(<Skeleton role="progressbar" data-testid="skeleton" />);
      expect(screen.getByRole("progressbar")).toBeInTheDocument();
    });

    it("supports aria-describedby attribute", () => {
      render(
        <>
          <Skeleton aria-describedby="loading-desc" data-testid="skeleton" />
          <span id="loading-desc">Content is loading</span>
        </>,
      );
      const skeleton = screen.getByTestId("skeleton");
      expect(skeleton).toHaveAttribute("aria-describedby", "loading-desc");
    });

    it("can be used with live regions", () => {
      render(
        <div aria-live="polite">
          <Skeleton data-testid="skeleton" />
        </div>,
      );
      expect(screen.getByTestId("skeleton")).toBeInTheDocument();
    });
  });

  describe("style prop", () => {
    it("allows inline style prop", () => {
      render(
        <Skeleton
          style={{ width: "100px", height: "20px" }}
          data-testid="skeleton"
        />,
      );
      const skeleton = screen.getByTestId("skeleton");
      expect(skeleton).toHaveStyle({ width: "100px", height: "20px" });
    });

    it("allows custom background via style", () => {
      render(
        <Skeleton
          style={{ backgroundColor: "rgb(200, 200, 200)" }}
          data-testid="skeleton"
        />,
      );
      const skeleton = screen.getByTestId("skeleton");
      expect(skeleton).toHaveStyle({ backgroundColor: "rgb(200, 200, 200)" });
    });

    it("allows animation duration override via style", () => {
      render(
        <Skeleton style={{ animationDuration: "2s" }} data-testid="skeleton" />,
      );
      const skeleton = screen.getByTestId("skeleton");
      expect(skeleton).toHaveStyle({ animationDuration: "2s" });
    });
  });

  describe("event handlers", () => {
    it("supports onClick handler", () => {
      const handleClick = vi.fn();
      render(<Skeleton onClick={handleClick} data-testid="skeleton" />);
      const skeleton = screen.getByTestId("skeleton");
      skeleton.click();
      expect(handleClick).toHaveBeenCalledTimes(1);
    });

    it("supports onMouseEnter handler", () => {
      const handleMouseEnter = vi.fn();
      render(
        <Skeleton onMouseEnter={handleMouseEnter} data-testid="skeleton" />,
      );
      const skeleton = screen.getByTestId("skeleton");
      fireEvent.mouseEnter(skeleton);
      expect(handleMouseEnter).toHaveBeenCalledTimes(1);
    });

    it("supports onMouseLeave handler", () => {
      const handleMouseLeave = vi.fn();
      render(
        <Skeleton onMouseLeave={handleMouseLeave} data-testid="skeleton" />,
      );
      const skeleton = screen.getByTestId("skeleton");
      fireEvent.mouseLeave(skeleton);
      expect(handleMouseLeave).toHaveBeenCalledTimes(1);
    });
  });

  describe("composition patterns", () => {
    it("renders skeleton with children", () => {
      render(
        <Skeleton data-testid="skeleton">
          <span data-testid="child">Hidden content</span>
        </Skeleton>,
      );
      expect(screen.getByTestId("skeleton")).toBeInTheDocument();
      expect(screen.getByTestId("child")).toBeInTheDocument();
    });

    it("renders nested skeletons", () => {
      render(
        <Skeleton className="p-4" data-testid="outer">
          <Skeleton className="h-4 w-full" data-testid="inner" />
        </Skeleton>,
      );
      expect(screen.getByTestId("outer")).toBeInTheDocument();
      expect(screen.getByTestId("inner")).toBeInTheDocument();
    });

    it("renders skeleton list", () => {
      const items = [1, 2, 3, 4, 5];
      render(
        <div>
          {items.map((item) => (
            <Skeleton
              key={item}
              className="h-4 w-full mb-2"
              data-testid={`skeleton-${item}`}
            />
          ))}
        </div>,
      );
      items.forEach((item) => {
        expect(screen.getByTestId(`skeleton-${item}`)).toBeInTheDocument();
      });
    });
  });

  describe("responsive classes", () => {
    it("supports responsive width classes", () => {
      render(
        <Skeleton
          className="w-full md:w-1/2 lg:w-1/3"
          data-testid="skeleton"
        />,
      );
      const skeleton = screen.getByTestId("skeleton");
      expect(skeleton).toHaveClass("w-full");
      expect(skeleton).toHaveClass("md:w-1/2");
      expect(skeleton).toHaveClass("lg:w-1/3");
    });

    it("supports responsive height classes", () => {
      render(<Skeleton className="h-4 sm:h-6 md:h-8" data-testid="skeleton" />);
      const skeleton = screen.getByTestId("skeleton");
      expect(skeleton).toHaveClass("h-4");
      expect(skeleton).toHaveClass("sm:h-6");
      expect(skeleton).toHaveClass("md:h-8");
    });

    it("supports responsive display classes", () => {
      render(<Skeleton className="hidden sm:block" data-testid="skeleton" />);
      const skeleton = screen.getByTestId("skeleton");
      expect(skeleton).toHaveClass("hidden");
      expect(skeleton).toHaveClass("sm:block");
    });
  });

  describe("dark mode support", () => {
    it("supports dark mode background class", () => {
      render(
        <Skeleton
          className="bg-muted dark:bg-muted/50"
          data-testid="skeleton"
        />,
      );
      const skeleton = screen.getByTestId("skeleton");
      expect(skeleton).toHaveClass("dark:bg-muted/50");
    });
  });

  describe("edge cases", () => {
    it("renders with empty className", () => {
      render(<Skeleton className="" data-testid="skeleton" />);
      const skeleton = screen.getByTestId("skeleton");
      expect(skeleton).toHaveClass("animate-pulse");
      expect(skeleton).toHaveClass("rounded-md");
      expect(skeleton).toHaveClass("bg-muted");
    });

    it("renders with undefined className", () => {
      render(<Skeleton className={undefined} data-testid="skeleton" />);
      const skeleton = screen.getByTestId("skeleton");
      expect(skeleton).toHaveClass("animate-pulse");
    });

    it("renders with whitespace-only className", () => {
      render(<Skeleton className="   " data-testid="skeleton" />);
      const skeleton = screen.getByTestId("skeleton");
      expect(skeleton).toHaveClass("animate-pulse");
    });

    it("handles multiple sequential class additions", () => {
      render(
        <Skeleton
          className="h-4 w-full rounded-lg bg-gray-200 animate-none"
          data-testid="skeleton"
        />,
      );
      const skeleton = screen.getByTestId("skeleton");
      expect(skeleton).toHaveClass("h-4");
      expect(skeleton).toHaveClass("w-full");
      expect(skeleton).toHaveClass("rounded-lg");
      expect(skeleton).toHaveClass("bg-gray-200");
      expect(skeleton).toHaveClass("animate-none");
    });
  });
});
