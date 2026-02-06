import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRef } from "react";
import { ScrollArea, ScrollBar } from "../scroll-area";

// Mock ResizeObserver as a proper class
class MockResizeObserver {
  callback: ResizeObserverCallback;
  constructor(callback: ResizeObserverCallback) {
    this.callback = callback;
  }
  observe = vi.fn();
  unobserve = vi.fn();
  disconnect = vi.fn();
}

// Store original ResizeObserver
const originalResizeObserver = global.ResizeObserver;

beforeEach(() => {
  global.ResizeObserver =
    MockResizeObserver as unknown as typeof ResizeObserver;
});

afterEach(() => {
  global.ResizeObserver = originalResizeObserver;
});

// Helper to create content that overflows
const OverflowContent = ({
  height = 1000,
  width = 200,
}: {
  height?: number;
  width?: number;
}) => (
  <div style={{ height, width }} data-testid="overflow-content">
    {Array.from({ length: 50 }, (_, i) => (
      <div key={i} style={{ padding: "10px" }}>
        Content item {i + 1}
      </div>
    ))}
  </div>
);

// Helper to create horizontal overflow content
const HorizontalOverflowContent = () => (
  <div
    style={{ display: "flex", width: "2000px" }}
    data-testid="horizontal-overflow-content"
  >
    {Array.from({ length: 20 }, (_, i) => (
      <div key={i} style={{ minWidth: "100px", padding: "10px" }}>
        Item {i + 1}
      </div>
    ))}
  </div>
);

describe("ScrollArea", () => {
  describe("rendering", () => {
    it("renders with default props", () => {
      render(
        <ScrollArea>
          <div>Content</div>
        </ScrollArea>,
      );
      expect(screen.getByText("Content")).toBeInTheDocument();
    });

    it("renders children correctly", () => {
      render(
        <ScrollArea>
          <div data-testid="child-1">Child 1</div>
          <div data-testid="child-2">Child 2</div>
        </ScrollArea>,
      );
      expect(screen.getByTestId("child-1")).toBeInTheDocument();
      expect(screen.getByTestId("child-2")).toBeInTheDocument();
    });

    it("renders with custom className", () => {
      render(
        <ScrollArea className="custom-scroll-area" data-testid="scroll-area">
          <div>Content</div>
        </ScrollArea>,
      );
      const scrollArea = screen.getByTestId("scroll-area");
      expect(scrollArea).toHaveClass("custom-scroll-area");
    });

    it("forwards ref correctly", () => {
      const ref = createRef<HTMLDivElement>();
      render(
        <ScrollArea ref={ref}>
          <div>Content</div>
        </ScrollArea>,
      );
      expect(ref.current).toBeInstanceOf(HTMLDivElement);
    });

    it("spreads additional props to root element", () => {
      render(
        <ScrollArea data-testid="scroll-area" aria-label="Scrollable content">
          <div>Content</div>
        </ScrollArea>,
      );
      const scrollArea = screen.getByTestId("scroll-area");
      expect(scrollArea).toHaveAttribute("aria-label", "Scrollable content");
    });

    it("has correct base styles", () => {
      render(
        <ScrollArea data-testid="scroll-area">
          <div>Content</div>
        </ScrollArea>,
      );
      const scrollArea = screen.getByTestId("scroll-area");
      expect(scrollArea).toHaveClass("relative");
      expect(scrollArea).toHaveClass("overflow-hidden");
    });
  });

  describe("viewport", () => {
    it("renders viewport with correct styles", () => {
      render(
        <ScrollArea data-testid="scroll-area">
          <div>Content</div>
        </ScrollArea>,
      );
      const scrollArea = screen.getByTestId("scroll-area");
      const viewport = scrollArea.querySelector(
        "[data-radix-scroll-area-viewport]",
      );
      expect(viewport).toBeInTheDocument();
      expect(viewport).toHaveClass("h-full");
      expect(viewport).toHaveClass("w-full");
      expect(viewport).toHaveClass("rounded-[inherit]");
    });

    it("contains children within viewport", () => {
      render(
        <ScrollArea data-testid="scroll-area">
          <div data-testid="content">Content</div>
        </ScrollArea>,
      );
      const scrollArea = screen.getByTestId("scroll-area");
      const viewport = scrollArea.querySelector(
        "[data-radix-scroll-area-viewport]",
      );
      const content = screen.getByTestId("content");
      expect(viewport).toContainElement(content);
    });
  });

  describe("content overflow handling", () => {
    it("handles vertical overflow content", () => {
      render(
        <ScrollArea className="h-48" data-testid="scroll-area">
          <OverflowContent />
        </ScrollArea>,
      );
      const scrollArea = screen.getByTestId("scroll-area");
      const viewport = scrollArea.querySelector(
        "[data-radix-scroll-area-viewport]",
      );
      expect(viewport).toBeInTheDocument();
      expect(screen.getByTestId("overflow-content")).toBeInTheDocument();
    });

    it("handles horizontal overflow content", () => {
      render(
        <ScrollArea className="w-48" data-testid="scroll-area">
          <HorizontalOverflowContent />
        </ScrollArea>,
      );
      expect(
        screen.getByTestId("horizontal-overflow-content"),
      ).toBeInTheDocument();
    });

    it("handles content that fits without scrolling", () => {
      render(
        <ScrollArea className="h-96" data-testid="scroll-area">
          <div style={{ height: "100px" }}>Small content</div>
        </ScrollArea>,
      );
      expect(screen.getByText("Small content")).toBeInTheDocument();
    });

    it("handles empty content", () => {
      render(
        <ScrollArea data-testid="scroll-area">
          <div></div>
        </ScrollArea>,
      );
      const scrollArea = screen.getByTestId("scroll-area");
      expect(scrollArea).toBeInTheDocument();
    });

    it("handles dynamically changing content", () => {
      const { rerender } = render(
        <ScrollArea data-testid="scroll-area">
          <div>Initial content</div>
        </ScrollArea>,
      );
      expect(screen.getByText("Initial content")).toBeInTheDocument();

      rerender(
        <ScrollArea data-testid="scroll-area">
          <div>Updated content</div>
        </ScrollArea>,
      );
      expect(screen.getByText("Updated content")).toBeInTheDocument();
    });
  });

  describe("custom viewport sizing", () => {
    it("respects custom height", () => {
      render(
        <ScrollArea className="h-64" data-testid="scroll-area">
          <OverflowContent />
        </ScrollArea>,
      );
      const scrollArea = screen.getByTestId("scroll-area");
      expect(scrollArea).toHaveClass("h-64");
    });

    it("respects custom width", () => {
      render(
        <ScrollArea className="w-64" data-testid="scroll-area">
          <HorizontalOverflowContent />
        </ScrollArea>,
      );
      const scrollArea = screen.getByTestId("scroll-area");
      expect(scrollArea).toHaveClass("w-64");
    });

    it("respects max-height constraint", () => {
      render(
        <ScrollArea className="max-h-96" data-testid="scroll-area">
          <OverflowContent />
        </ScrollArea>,
      );
      const scrollArea = screen.getByTestId("scroll-area");
      expect(scrollArea).toHaveClass("max-h-96");
    });

    it("respects inline styles", () => {
      render(
        <ScrollArea
          style={{ height: "300px", width: "400px" }}
          data-testid="scroll-area"
        >
          <OverflowContent />
        </ScrollArea>,
      );
      const scrollArea = screen.getByTestId("scroll-area");
      expect(scrollArea).toHaveStyle({ height: "300px", width: "400px" });
    });
  });

  describe("scroll position management", () => {
    it("allows accessing scroll position via ref", () => {
      const ref = createRef<HTMLDivElement>();
      render(
        <ScrollArea ref={ref} data-testid="scroll-area">
          <OverflowContent />
        </ScrollArea>,
      );
      expect(ref.current).not.toBeNull();
    });

    it("viewport can be accessed for programmatic scrolling", () => {
      render(
        <ScrollArea data-testid="scroll-area">
          <OverflowContent />
        </ScrollArea>,
      );
      const scrollArea = screen.getByTestId("scroll-area");
      const viewport = scrollArea.querySelector(
        "[data-radix-scroll-area-viewport]",
      );
      expect(viewport).toBeInTheDocument();
      expect(viewport).toHaveClass("h-full");
      expect(viewport).toHaveClass("w-full");
    });
  });

  describe("accessibility", () => {
    it("has correct role structure", () => {
      render(
        <ScrollArea
          data-testid="scroll-area"
          role="region"
          aria-label="Scrollable content"
        >
          <OverflowContent />
        </ScrollArea>,
      );
      const scrollArea = screen.getByRole("region", {
        name: "Scrollable content",
      });
      expect(scrollArea).toBeInTheDocument();
    });

    it("supports aria-label", () => {
      render(
        <ScrollArea aria-label="Messages list" data-testid="scroll-area">
          <div>Content</div>
        </ScrollArea>,
      );
      expect(screen.getByTestId("scroll-area")).toHaveAttribute(
        "aria-label",
        "Messages list",
      );
    });

    it("supports aria-describedby", () => {
      render(
        <>
          <ScrollArea aria-describedby="description" data-testid="scroll-area">
            <div>Content</div>
          </ScrollArea>
          <span id="description">Scroll to see more content</span>
        </>,
      );
      expect(screen.getByTestId("scroll-area")).toHaveAttribute(
        "aria-describedby",
        "description",
      );
    });

    it("supports aria-labelledby", () => {
      render(
        <>
          <h2 id="heading">Content Section</h2>
          <ScrollArea aria-labelledby="heading" data-testid="scroll-area">
            <div>Content</div>
          </ScrollArea>
        </>,
      );
      expect(screen.getByTestId("scroll-area")).toHaveAttribute(
        "aria-labelledby",
        "heading",
      );
    });

    it("is keyboard navigable within content", async () => {
      const user = userEvent.setup();
      render(
        <ScrollArea data-testid="scroll-area">
          <button>Button 1</button>
          <button>Button 2</button>
          <button>Button 3</button>
        </ScrollArea>,
      );

      await user.tab();
      expect(screen.getByRole("button", { name: "Button 1" })).toHaveFocus();

      await user.tab();
      expect(screen.getByRole("button", { name: "Button 2" })).toHaveFocus();

      await user.tab();
      expect(screen.getByRole("button", { name: "Button 3" })).toHaveFocus();
    });

    it("supports custom tabIndex", () => {
      render(
        <ScrollArea tabIndex={0} data-testid="scroll-area">
          <div>Content</div>
        </ScrollArea>,
      );
      expect(screen.getByTestId("scroll-area")).toHaveAttribute(
        "tabIndex",
        "0",
      );
    });
  });

  describe("displayName", () => {
    it("ScrollArea has correct displayName", () => {
      expect(ScrollArea.displayName).toBe("ScrollArea");
    });

    it("ScrollBar has correct displayName", () => {
      expect(ScrollBar.displayName).toBe("ScrollAreaScrollbar");
    });
  });

  describe("className merging", () => {
    it("merges ScrollArea className correctly", () => {
      render(
        <ScrollArea
          className="custom-class another-class"
          data-testid="scroll-area"
        >
          <div>Content</div>
        </ScrollArea>,
      );
      const scrollArea = screen.getByTestId("scroll-area");
      expect(scrollArea).toHaveClass("custom-class");
      expect(scrollArea).toHaveClass("another-class");
      expect(scrollArea).toHaveClass("relative");
      expect(scrollArea).toHaveClass("overflow-hidden");
    });
  });

  describe("edge cases", () => {
    it("handles null children gracefully", () => {
      render(
        <ScrollArea data-testid="scroll-area">
          {null}
          <div>Actual content</div>
          {undefined}
        </ScrollArea>,
      );
      expect(screen.getByText("Actual content")).toBeInTheDocument();
    });

    it("handles conditional rendering", () => {
      const showContent = true;
      render(
        <ScrollArea data-testid="scroll-area">
          {showContent && <div>Conditional content</div>}
        </ScrollArea>,
      );
      expect(screen.getByText("Conditional content")).toBeInTheDocument();
    });

    it("handles array of children", () => {
      const items = ["Item 1", "Item 2", "Item 3"];
      render(
        <ScrollArea data-testid="scroll-area">
          {items.map((item, index) => (
            <div key={index}>{item}</div>
          ))}
        </ScrollArea>,
      );
      items.forEach((item) => {
        expect(screen.getByText(item)).toBeInTheDocument();
      });
    });

    it("handles nested ScrollAreas", () => {
      render(
        <ScrollArea data-testid="outer-scroll-area" className="h-64">
          <div>Outer content</div>
          <ScrollArea data-testid="inner-scroll-area" className="h-32">
            <div>Inner content</div>
          </ScrollArea>
        </ScrollArea>,
      );
      expect(screen.getByTestId("outer-scroll-area")).toBeInTheDocument();
      expect(screen.getByTestId("inner-scroll-area")).toBeInTheDocument();
      expect(screen.getByText("Outer content")).toBeInTheDocument();
      expect(screen.getByText("Inner content")).toBeInTheDocument();
    });

    it("handles very long content", () => {
      render(
        <ScrollArea className="h-48" data-testid="scroll-area">
          <div style={{ height: "10000px" }}>Very tall content</div>
        </ScrollArea>,
      );
      expect(screen.getByText("Very tall content")).toBeInTheDocument();
    });

    it("handles very wide content", () => {
      render(
        <ScrollArea className="w-48" data-testid="scroll-area">
          <div style={{ width: "10000px", whiteSpace: "nowrap" }}>
            Very wide content
          </div>
        </ScrollArea>,
      );
      expect(screen.getByText("Very wide content")).toBeInTheDocument();
    });
  });

  describe("data attributes", () => {
    it("passes through data-testid to ScrollArea", () => {
      render(
        <ScrollArea data-testid="my-scroll-area">
          <div>Content</div>
        </ScrollArea>,
      );
      expect(screen.getByTestId("my-scroll-area")).toBeInTheDocument();
    });

    it("passes through custom data attributes", () => {
      render(
        <ScrollArea data-custom="value" data-testid="scroll-area">
          <div>Content</div>
        </ScrollArea>,
      );
      expect(screen.getByTestId("scroll-area")).toHaveAttribute(
        "data-custom",
        "value",
      );
    });
  });

  describe("complex content scenarios", () => {
    it("handles form elements within scroll area", () => {
      render(
        <ScrollArea className="h-48" data-testid="scroll-area">
          <form>
            <input type="text" placeholder="Name" />
            <textarea placeholder="Message"></textarea>
            <button type="submit">Submit</button>
          </form>
        </ScrollArea>,
      );
      expect(screen.getByPlaceholderText("Name")).toBeInTheDocument();
      expect(screen.getByPlaceholderText("Message")).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Submit" }),
      ).toBeInTheDocument();
    });

    it("handles interactive elements", async () => {
      const handleClick = vi.fn();
      const user = userEvent.setup();

      render(
        <ScrollArea className="h-48" data-testid="scroll-area">
          <button onClick={handleClick}>Click me</button>
        </ScrollArea>,
      );

      await user.click(screen.getByRole("button", { name: "Click me" }));
      expect(handleClick).toHaveBeenCalledTimes(1);
    });

    it("handles links within scroll area", () => {
      render(
        <ScrollArea className="h-48" data-testid="scroll-area">
          <a href="/page1">Link 1</a>
          <a href="/page2">Link 2</a>
        </ScrollArea>,
      );
      expect(screen.getByRole("link", { name: "Link 1" })).toHaveAttribute(
        "href",
        "/page1",
      );
      expect(screen.getByRole("link", { name: "Link 2" })).toHaveAttribute(
        "href",
        "/page2",
      );
    });

    it("handles images within scroll area", () => {
      render(
        <ScrollArea className="h-48" data-testid="scroll-area">
          <img src="/image1.jpg" alt="Image 1" />
          <img src="/image2.jpg" alt="Image 2" />
        </ScrollArea>,
      );
      expect(screen.getByRole("img", { name: "Image 1" })).toBeInTheDocument();
      expect(screen.getByRole("img", { name: "Image 2" })).toBeInTheDocument();
    });

    it("handles tables within scroll area", () => {
      render(
        <ScrollArea className="h-48" data-testid="scroll-area">
          <table>
            <thead>
              <tr>
                <th>Header 1</th>
                <th>Header 2</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Cell 1</td>
                <td>Cell 2</td>
              </tr>
            </tbody>
          </table>
        </ScrollArea>,
      );
      expect(screen.getByRole("table")).toBeInTheDocument();
      expect(screen.getByText("Header 1")).toBeInTheDocument();
      expect(screen.getByText("Cell 1")).toBeInTheDocument();
    });
  });

  describe("scroll area type prop", () => {
    it('supports type="auto" (default behavior)', () => {
      render(
        <ScrollArea type="auto" data-testid="scroll-area">
          <OverflowContent />
        </ScrollArea>,
      );
      expect(screen.getByTestId("scroll-area")).toBeInTheDocument();
    });

    it('supports type="always"', () => {
      render(
        <ScrollArea type="always" data-testid="scroll-area">
          <OverflowContent />
        </ScrollArea>,
      );
      expect(screen.getByTestId("scroll-area")).toBeInTheDocument();
    });

    it('supports type="scroll"', () => {
      render(
        <ScrollArea type="scroll" data-testid="scroll-area">
          <OverflowContent />
        </ScrollArea>,
      );
      expect(screen.getByTestId("scroll-area")).toBeInTheDocument();
    });

    it('supports type="hover"', () => {
      render(
        <ScrollArea type="hover" data-testid="scroll-area">
          <OverflowContent />
        </ScrollArea>,
      );
      expect(screen.getByTestId("scroll-area")).toBeInTheDocument();
    });
  });

  describe("scrollHideDelay prop", () => {
    it("accepts scrollHideDelay prop", () => {
      render(
        <ScrollArea scrollHideDelay={1000} data-testid="scroll-area">
          <OverflowContent />
        </ScrollArea>,
      );
      expect(screen.getByTestId("scroll-area")).toBeInTheDocument();
    });
  });

  describe("dir prop", () => {
    it("supports ltr direction", () => {
      render(
        <ScrollArea dir="ltr" data-testid="scroll-area">
          <div>Content</div>
        </ScrollArea>,
      );
      expect(screen.getByTestId("scroll-area")).toBeInTheDocument();
    });

    it("supports rtl direction", () => {
      render(
        <ScrollArea dir="rtl" data-testid="scroll-area">
          <div>Content</div>
        </ScrollArea>,
      );
      expect(screen.getByTestId("scroll-area")).toBeInTheDocument();
    });
  });
});

// Note: ScrollBar component tests are limited because Radix UI ScrollArea
// only renders scrollbars when content actually overflows, which jsdom
// cannot accurately simulate. The ScrollBar is always rendered within
// the ScrollArea component, and its styles are tested through the
// ScrollArea's default scrollbar when visible.

describe("ScrollBar component", () => {
  describe("component structure", () => {
    it("has correct displayName", () => {
      expect(ScrollBar.displayName).toBe("ScrollAreaScrollbar");
    });

    it("is a forwardRef component", () => {
      // ScrollBar is a forwardRef component that wraps ScrollAreaPrimitive.ScrollAreaScrollbar
      expect(typeof ScrollBar).toBe("object");
      expect(ScrollBar.$$typeof?.toString()).toBe("Symbol(react.forward_ref)");
    });
  });
});
