import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { PositioningSection } from "../positioning-section";

// Mock framer-motion to avoid animation issues in tests
vi.mock("framer-motion", () => ({
  motion: {
    div: ({
      children,
      initial,
      whileInView,
      viewport,
      ...props
    }: React.HTMLAttributes<HTMLDivElement> & {
      initial?: unknown;
      whileInView?: unknown;
      viewport?: unknown;
    }) => (
      <div
        data-testid="motion-div"
        data-initial={JSON.stringify(initial)}
        data-while-in-view={JSON.stringify(whileInView)}
        data-viewport={JSON.stringify(viewport)}
        {...props}
      >
        {children}
      </div>
    ),
    p: ({
      children,
      initial,
      whileInView,
      viewport,
      ...props
    }: React.HTMLAttributes<HTMLParagraphElement> & {
      initial?: unknown;
      whileInView?: unknown;
      viewport?: unknown;
    }) => (
      <p
        data-testid="motion-p"
        data-initial={JSON.stringify(initial)}
        data-while-in-view={JSON.stringify(whileInView)}
        data-viewport={JSON.stringify(viewport)}
        {...props}
      >
        {children}
      </p>
    ),
  },
  AnimatePresence: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
}));

describe("PositioningSection", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe("rendering", () => {
    it("renders without crashing", () => {
      render(<PositioningSection />);
      const section = document.querySelector("section");
      expect(section).toBeInTheDocument();
    });

    it("renders as a section element", () => {
      render(<PositioningSection />);
      const section = document.querySelector("section");
      expect(section).toBeInTheDocument();
      expect(section?.tagName).toBe("SECTION");
    });

    it("renders with correct base padding (py-16)", () => {
      render(<PositioningSection />);
      const section = document.querySelector("section");
      expect(section).toHaveClass("py-16");
    });

    it("renders with horizontal padding (px-4)", () => {
      render(<PositioningSection />);
      const section = document.querySelector("section");
      expect(section).toHaveClass("px-4");
    });

    it("renders with light mode background color", () => {
      render(<PositioningSection />);
      const section = document.querySelector("section");
      expect(section).toHaveClass("bg-slate-50");
    });

    it("renders with dark mode background color", () => {
      render(<PositioningSection />);
      const section = document.querySelector("section");
      expect(section).toHaveClass("dark:bg-slate-900/50");
    });

    it("renders with relative positioning", () => {
      render(<PositioningSection />);
      const section = document.querySelector("section");
      expect(section).toHaveClass("relative");
    });

    it("renders with overflow hidden", () => {
      render(<PositioningSection />);
      const section = document.querySelector("section");
      expect(section).toHaveClass("overflow-hidden");
    });

    it("renders with transition-colors class", () => {
      render(<PositioningSection />);
      const section = document.querySelector("section");
      expect(section).toHaveClass("transition-colors");
    });

    it("renders with duration-300 for transitions", () => {
      render(<PositioningSection />);
      const section = document.querySelector("section");
      expect(section).toHaveClass("duration-300");
    });
  });

  describe("content container", () => {
    it("renders a content container with max-w-4xl", () => {
      render(<PositioningSection />);
      const container = document.querySelector(".max-w-4xl");
      expect(container).toBeInTheDocument();
    });

    it("content container is centered with mx-auto", () => {
      render(<PositioningSection />);
      const container = document.querySelector(".max-w-4xl");
      expect(container).toHaveClass("mx-auto");
    });

    it("content container has text-center alignment", () => {
      render(<PositioningSection />);
      const container = document.querySelector(".max-w-4xl");
      expect(container).toHaveClass("text-center");
    });
  });

  describe("headline text", () => {
    it("renders the positioning statement text", () => {
      render(<PositioningSection />);
      expect(screen.getByText(/Not a dumb inbox\./)).toBeInTheDocument();
    });

    it("renders the second part of the positioning statement", () => {
      render(<PositioningSection />);
      expect(screen.getByText(/Not a reckless agent\./)).toBeInTheDocument();
    });

    it("renders the full positioning statement in one paragraph", () => {
      render(<PositioningSection />);
      const paragraph = screen.getByText(
        /Not a dumb inbox\. Not a reckless agent\./,
      );
      expect(paragraph).toBeInTheDocument();
    });

    it("paragraph uses p element", () => {
      render(<PositioningSection />);
      const paragraph = screen.getByText(
        /Not a dumb inbox\. Not a reckless agent\./,
      );
      expect(paragraph.tagName).toBe("P");
    });

    it("applies text-2xl for base font size", () => {
      render(<PositioningSection />);
      const paragraph = screen.getByText(
        /Not a dumb inbox\. Not a reckless agent\./,
      );
      expect(paragraph).toHaveClass("text-2xl");
    });

    it("applies md:text-3xl for responsive font size", () => {
      render(<PositioningSection />);
      const paragraph = screen.getByText(
        /Not a dumb inbox\. Not a reckless agent\./,
      );
      expect(paragraph).toHaveClass("md:text-3xl");
    });

    it("applies font-bold to the text", () => {
      render(<PositioningSection />);
      const paragraph = screen.getByText(
        /Not a dumb inbox\. Not a reckless agent\./,
      );
      expect(paragraph).toHaveClass("font-bold");
    });

    it("applies text-slate-900 for light mode text color", () => {
      render(<PositioningSection />);
      const paragraph = screen.getByText(
        /Not a dumb inbox\. Not a reckless agent\./,
      );
      expect(paragraph).toHaveClass("text-slate-900");
    });

    it("applies dark:text-white for dark mode text color", () => {
      render(<PositioningSection />);
      const paragraph = screen.getByText(
        /Not a dumb inbox\. Not a reckless agent\./,
      );
      expect(paragraph).toHaveClass("dark:text-white");
    });
  });

  describe("animation configuration", () => {
    it("wraps content in a motion.div", () => {
      render(<PositioningSection />);
      const motionDiv = screen.getByTestId("motion-div");
      expect(motionDiv).toBeInTheDocument();
    });

    it("motion.div has initial opacity of 0", () => {
      render(<PositioningSection />);
      const motionDiv = screen.getByTestId("motion-div");
      const initial = JSON.parse(
        motionDiv.getAttribute("data-initial") || "{}",
      );
      expect(initial.opacity).toBe(0);
    });

    it("motion.div has initial y offset of 20", () => {
      render(<PositioningSection />);
      const motionDiv = screen.getByTestId("motion-div");
      const initial = JSON.parse(
        motionDiv.getAttribute("data-initial") || "{}",
      );
      expect(initial.y).toBe(20);
    });

    it("motion.div animates to opacity 1 when in view", () => {
      render(<PositioningSection />);
      const motionDiv = screen.getByTestId("motion-div");
      const whileInView = JSON.parse(
        motionDiv.getAttribute("data-while-in-view") || "{}",
      );
      expect(whileInView.opacity).toBe(1);
    });

    it("motion.div animates to y 0 when in view", () => {
      render(<PositioningSection />);
      const motionDiv = screen.getByTestId("motion-div");
      const whileInView = JSON.parse(
        motionDiv.getAttribute("data-while-in-view") || "{}",
      );
      expect(whileInView.y).toBe(0);
    });

    it("viewport has once: true for one-time animation", () => {
      render(<PositioningSection />);
      const motionDiv = screen.getByTestId("motion-div");
      const viewport = JSON.parse(
        motionDiv.getAttribute("data-viewport") || "{}",
      );
      expect(viewport.once).toBe(true);
    });
  });

  describe("responsive layout", () => {
    it("text size increases from 2xl to 3xl at md breakpoint", () => {
      render(<PositioningSection />);
      const paragraph = screen.getByText(
        /Not a dumb inbox\. Not a reckless agent\./,
      );
      expect(paragraph).toHaveClass("text-2xl");
      expect(paragraph).toHaveClass("md:text-3xl");
    });

    it("container uses max-w-4xl for consistent width", () => {
      render(<PositioningSection />);
      const container = document.querySelector(".max-w-4xl");
      expect(container).toBeInTheDocument();
    });

    it("section has horizontal padding for mobile", () => {
      render(<PositioningSection />);
      const section = document.querySelector("section");
      expect(section).toHaveClass("px-4");
    });

    it("section has vertical padding for content spacing", () => {
      render(<PositioningSection />);
      const section = document.querySelector("section");
      expect(section).toHaveClass("py-16");
    });
  });

  describe("visual styling", () => {
    it("section has semi-transparent background in dark mode", () => {
      render(<PositioningSection />);
      const section = document.querySelector("section");
      expect(section).toHaveClass("dark:bg-slate-900/50");
    });

    it("background is different from adjacent sections (bg-slate-50)", () => {
      render(<PositioningSection />);
      const section = document.querySelector("section");
      expect(section).toHaveClass("bg-slate-50");
      expect(section).not.toHaveClass("bg-white");
    });

    it("section has transition for smooth theme changes", () => {
      render(<PositioningSection />);
      const section = document.querySelector("section");
      expect(section).toHaveClass("transition-colors");
    });

    it("transition duration is 300ms", () => {
      render(<PositioningSection />);
      const section = document.querySelector("section");
      expect(section).toHaveClass("duration-300");
    });

    it("overflow is hidden for any decorative elements", () => {
      render(<PositioningSection />);
      const section = document.querySelector("section");
      expect(section).toHaveClass("overflow-hidden");
    });
  });

  describe("dark mode support", () => {
    it("has dark mode background class", () => {
      render(<PositioningSection />);
      const section = document.querySelector("section");
      expect(section).toHaveClass("dark:bg-slate-900/50");
    });

    it("has dark mode text color for paragraph", () => {
      render(<PositioningSection />);
      const paragraph = screen.getByText(
        /Not a dumb inbox\. Not a reckless agent\./,
      );
      expect(paragraph).toHaveClass("dark:text-white");
    });

    it("maintains bold font in both themes", () => {
      render(<PositioningSection />);
      const paragraph = screen.getByText(
        /Not a dumb inbox\. Not a reckless agent\./,
      );
      expect(paragraph).toHaveClass("font-bold");
    });

    it("light mode uses slate-900 text", () => {
      render(<PositioningSection />);
      const paragraph = screen.getByText(
        /Not a dumb inbox\. Not a reckless agent\./,
      );
      expect(paragraph).toHaveClass("text-slate-900");
    });
  });

  describe("accessibility", () => {
    it("section element provides semantic structure", () => {
      render(<PositioningSection />);
      const section = document.querySelector("section");
      expect(section).toBeInTheDocument();
    });

    it("text content is readable without styles", () => {
      render(<PositioningSection />);
      const paragraph = screen.getByText(
        /Not a dumb inbox\. Not a reckless agent\./,
      );
      expect(paragraph.textContent).toBe(
        "Not a dumb inbox. Not a reckless agent.",
      );
    });

    it("text uses semantic paragraph element", () => {
      render(<PositioningSection />);
      const paragraph = screen.getByText(
        /Not a dumb inbox\. Not a reckless agent\./,
      );
      expect(paragraph.tagName).toBe("P");
    });

    it("text has sufficient contrast with slate-900 on slate-50", () => {
      render(<PositioningSection />);
      const section = document.querySelector("section");
      const paragraph = screen.getByText(
        /Not a dumb inbox\. Not a reckless agent\./,
      );
      expect(section).toHaveClass("bg-slate-50");
      expect(paragraph).toHaveClass("text-slate-900");
    });

    it("dark mode maintains contrast with white on slate-900", () => {
      render(<PositioningSection />);
      const section = document.querySelector("section");
      const paragraph = screen.getByText(
        /Not a dumb inbox\. Not a reckless agent\./,
      );
      expect(section).toHaveClass("dark:bg-slate-900/50");
      expect(paragraph).toHaveClass("dark:text-white");
    });

    it("centered text alignment aids readability", () => {
      render(<PositioningSection />);
      const container = document.querySelector(".max-w-4xl");
      expect(container).toHaveClass("text-center");
    });

    it("content is contained within max-width for readability", () => {
      render(<PositioningSection />);
      const container = document.querySelector(".max-w-4xl");
      expect(container).toBeInTheDocument();
    });

    it("no interactive elements requiring keyboard navigation", () => {
      render(<PositioningSection />);
      const buttons = screen.queryAllByRole("button");
      const links = screen.queryAllByRole("link");
      expect(buttons).toHaveLength(0);
      expect(links).toHaveLength(0);
    });
  });

  describe("content correctness", () => {
    it("positioning statement addresses inbox concern", () => {
      render(<PositioningSection />);
      expect(screen.getByText(/dumb inbox/)).toBeInTheDocument();
    });

    it("positioning statement addresses agent concern", () => {
      render(<PositioningSection />);
      expect(screen.getByText(/reckless agent/)).toBeInTheDocument();
    });

    it('uses "Not" negation pattern for both statements', () => {
      render(<PositioningSection />);
      const text = screen.getByText(
        /Not a dumb inbox\. Not a reckless agent\./,
      );
      expect(text.textContent).toMatch(/^Not.*Not.*$/);
    });

    it("statements are separated by period and space", () => {
      render(<PositioningSection />);
      const text = screen.getByText(
        /Not a dumb inbox\. Not a reckless agent\./,
      );
      expect(text.textContent).toContain(". ");
    });
  });

  describe("component structure", () => {
    it("section contains exactly one div child (container)", () => {
      render(<PositioningSection />);
      const section = document.querySelector("section");
      const directDivChildren = section?.querySelectorAll(":scope > div");
      expect(directDivChildren?.length).toBe(1);
    });

    it("container contains motion.div wrapper", () => {
      render(<PositioningSection />);
      const container = document.querySelector(".max-w-4xl");
      const motionDiv = container?.querySelector('[data-testid="motion-div"]');
      expect(motionDiv).toBeInTheDocument();
    });

    it("motion.div contains the paragraph", () => {
      render(<PositioningSection />);
      const motionDiv = screen.getByTestId("motion-div");
      const paragraph = motionDiv.querySelector("p");
      expect(paragraph).toBeInTheDocument();
    });

    it("paragraph is the deepest content element", () => {
      render(<PositioningSection />);
      const paragraph = screen.getByText(
        /Not a dumb inbox\. Not a reckless agent\./,
      );
      expect(paragraph.children.length).toBe(0);
    });
  });

  describe("positioning and layout", () => {
    it("section has relative positioning for potential decorations", () => {
      render(<PositioningSection />);
      const section = document.querySelector("section");
      expect(section).toHaveClass("relative");
    });

    it("container is horizontally centered", () => {
      render(<PositioningSection />);
      const container = document.querySelector(".max-w-4xl");
      expect(container).toHaveClass("mx-auto");
    });

    it("text is centered within container", () => {
      render(<PositioningSection />);
      const container = document.querySelector(".max-w-4xl");
      expect(container).toHaveClass("text-center");
    });
  });

  describe("edge cases", () => {
    it("handles multiple renders without issues", () => {
      const { rerender } = render(<PositioningSection />);
      rerender(<PositioningSection />);
      rerender(<PositioningSection />);

      expect(
        screen.getByText(/Not a dumb inbox\. Not a reckless agent\./),
      ).toBeInTheDocument();
    });

    it("cleanup happens correctly on unmount", () => {
      const { unmount } = render(<PositioningSection />);
      unmount();

      expect(
        screen.queryByText(/Not a dumb inbox\. Not a reckless agent\./),
      ).not.toBeInTheDocument();
    });

    it("renders consistently on subsequent mounts", () => {
      const { unmount } = render(<PositioningSection />);
      const firstText = screen.getByText(
        /Not a dumb inbox\. Not a reckless agent\./,
      ).textContent;
      unmount();

      render(<PositioningSection />);
      const secondText = screen.getByText(
        /Not a dumb inbox\. Not a reckless agent\./,
      ).textContent;
      expect(firstText).toBe(secondText);
    });

    it("maintains structure after rerender", () => {
      const { rerender } = render(<PositioningSection />);

      const sectionBefore = document.querySelector("section");
      expect(sectionBefore).toBeInTheDocument();

      rerender(<PositioningSection />);

      const sectionAfter = document.querySelector("section");
      expect(sectionAfter).toBeInTheDocument();
    });
  });

  describe("class list completeness", () => {
    it("section has all expected classes", () => {
      render(<PositioningSection />);
      const section = document.querySelector("section");
      expect(section).toHaveClass("py-16");
      expect(section).toHaveClass("px-4");
      expect(section).toHaveClass("bg-slate-50");
      expect(section).toHaveClass("dark:bg-slate-900/50");
      expect(section).toHaveClass("relative");
      expect(section).toHaveClass("overflow-hidden");
      expect(section).toHaveClass("transition-colors");
      expect(section).toHaveClass("duration-300");
    });

    it("container has all expected classes", () => {
      render(<PositioningSection />);
      const container = document.querySelector(".max-w-4xl");
      expect(container).toHaveClass("max-w-4xl");
      expect(container).toHaveClass("mx-auto");
      expect(container).toHaveClass("text-center");
    });

    it("paragraph has all expected classes", () => {
      render(<PositioningSection />);
      const paragraph = screen.getByText(
        /Not a dumb inbox\. Not a reckless agent\./,
      );
      expect(paragraph).toHaveClass("text-2xl");
      expect(paragraph).toHaveClass("md:text-3xl");
      expect(paragraph).toHaveClass("font-bold");
      expect(paragraph).toHaveClass("text-slate-900");
      expect(paragraph).toHaveClass("dark:text-white");
    });
  });

  describe("semantic HTML", () => {
    it("uses section element for main container", () => {
      render(<PositioningSection />);
      const section = document.querySelector("section");
      expect(section).toBeInTheDocument();
    });

    it("uses div element for layout container", () => {
      render(<PositioningSection />);
      const container = document.querySelector(".max-w-4xl");
      expect(container?.tagName).toBe("DIV");
    });

    it("uses p element for text content", () => {
      render(<PositioningSection />);
      const paragraph = screen.getByText(
        /Not a dumb inbox\. Not a reckless agent\./,
      );
      expect(paragraph.tagName).toBe("P");
    });
  });

  describe("text content validation", () => {
    it("contains exactly the expected text", () => {
      render(<PositioningSection />);
      const paragraph = screen.getByText(
        /Not a dumb inbox\. Not a reckless agent\./,
      );
      expect(paragraph.textContent).toBe(
        "Not a dumb inbox. Not a reckless agent.",
      );
    });

    it("text does not have extra whitespace", () => {
      render(<PositioningSection />);
      const paragraph = screen.getByText(
        /Not a dumb inbox\. Not a reckless agent\./,
      );
      expect(paragraph.textContent).not.toMatch(/\s{2,}/);
    });

    it("text is not empty", () => {
      render(<PositioningSection />);
      const paragraph = screen.getByText(
        /Not a dumb inbox\. Not a reckless agent\./,
      );
      expect(paragraph.textContent?.length).toBeGreaterThan(0);
    });
  });

  describe("integration with framer-motion", () => {
    it("motion wrapper receives correct initial props", () => {
      render(<PositioningSection />);
      const motionDiv = screen.getByTestId("motion-div");
      const initial = JSON.parse(
        motionDiv.getAttribute("data-initial") || "{}",
      );
      expect(initial).toEqual({ opacity: 0, y: 20 });
    });

    it("motion wrapper receives correct whileInView props", () => {
      render(<PositioningSection />);
      const motionDiv = screen.getByTestId("motion-div");
      const whileInView = JSON.parse(
        motionDiv.getAttribute("data-while-in-view") || "{}",
      );
      expect(whileInView).toEqual({ opacity: 1, y: 0 });
    });

    it("motion wrapper receives correct viewport config", () => {
      render(<PositioningSection />);
      const motionDiv = screen.getByTestId("motion-div");
      const viewport = JSON.parse(
        motionDiv.getAttribute("data-viewport") || "{}",
      );
      expect(viewport).toEqual({ once: true });
    });
  });

  describe("component isolation", () => {
    it("does not affect document body classes", () => {
      const originalBodyClass = document.body.className;
      render(<PositioningSection />);
      expect(document.body.className).toBe(originalBodyClass);
    });

    it("does not add global event listeners", () => {
      const addEventListenerSpy = vi.spyOn(window, "addEventListener");
      render(<PositioningSection />);
      expect(addEventListenerSpy).not.toHaveBeenCalled();
    });

    it("does not modify document head", () => {
      const originalHeadHTML = document.head.innerHTML;
      render(<PositioningSection />);
      expect(document.head.innerHTML).toBe(originalHeadHTML);
    });
  });

  describe("typography", () => {
    it("uses bold font weight for emphasis", () => {
      render(<PositioningSection />);
      const paragraph = screen.getByText(
        /Not a dumb inbox\. Not a reckless agent\./,
      );
      expect(paragraph).toHaveClass("font-bold");
    });

    it("has responsive text sizing", () => {
      render(<PositioningSection />);
      const paragraph = screen.getByText(
        /Not a dumb inbox\. Not a reckless agent\./,
      );
      expect(paragraph).toHaveClass("text-2xl");
      expect(paragraph).toHaveClass("md:text-3xl");
    });

    it("text is not italicized", () => {
      render(<PositioningSection />);
      const paragraph = screen.getByText(
        /Not a dumb inbox\. Not a reckless agent\./,
      );
      expect(paragraph).not.toHaveClass("italic");
    });

    it("text is not underlined", () => {
      render(<PositioningSection />);
      const paragraph = screen.getByText(
        /Not a dumb inbox\. Not a reckless agent\./,
      );
      expect(paragraph).not.toHaveClass("underline");
    });
  });

  describe("spacing consistency", () => {
    it("vertical padding is symmetric (py-16)", () => {
      render(<PositioningSection />);
      const section = document.querySelector("section");
      expect(section).toHaveClass("py-16");
    });

    it("horizontal padding is symmetric (px-4)", () => {
      render(<PositioningSection />);
      const section = document.querySelector("section");
      expect(section).toHaveClass("px-4");
    });

    it("max-width container provides consistent content width", () => {
      render(<PositioningSection />);
      const container = document.querySelector(".max-w-4xl");
      expect(container).toBeInTheDocument();
    });
  });
});
