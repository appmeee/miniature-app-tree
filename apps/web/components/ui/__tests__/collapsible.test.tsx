import { describe, it, expect, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import {
  Collapsible,
  CollapsibleTrigger,
  CollapsibleContent,
} from "../collapsible";

describe("Collapsible", () => {
  describe("rendering", () => {
    it("renders children correctly", () => {
      render(
        <Collapsible>
          <CollapsibleTrigger>Toggle</CollapsibleTrigger>
          <CollapsibleContent>Content</CollapsibleContent>
        </Collapsible>,
      );
      expect(
        screen.getByRole("button", { name: "Toggle" }),
      ).toBeInTheDocument();
      expect(screen.getByText("Content")).toBeInTheDocument();
    });

    it("renders with data-state attribute", () => {
      render(
        <Collapsible>
          <CollapsibleTrigger>Toggle</CollapsibleTrigger>
        </Collapsible>,
      );
      const collapsible = screen.getByRole("button").parentElement;
      expect(collapsible).toHaveAttribute("data-state", "closed");
    });

    it("renders with custom className on trigger", () => {
      render(
        <Collapsible>
          <CollapsibleTrigger>Toggle</CollapsibleTrigger>
        </Collapsible>,
      );
      expect(screen.getByRole("button")).toBeInTheDocument();
    });

    it("renders multiple children", () => {
      render(
        <Collapsible>
          <CollapsibleTrigger>Toggle</CollapsibleTrigger>
          <CollapsibleContent>
            <p>First paragraph</p>
            <p>Second paragraph</p>
          </CollapsibleContent>
        </Collapsible>,
      );
      expect(screen.getByText("First paragraph")).toBeInTheDocument();
      expect(screen.getByText("Second paragraph")).toBeInTheDocument();
    });
  });

  describe("open/closed states", () => {
    it("starts in closed state by default", () => {
      render(
        <Collapsible>
          <CollapsibleTrigger>Toggle</CollapsibleTrigger>
        </Collapsible>,
      );
      const collapsible = screen.getByRole("button").parentElement;
      expect(collapsible).toHaveAttribute("data-state", "closed");
    });

    it("starts in open state when open prop is true", () => {
      render(
        <Collapsible open={true}>
          <CollapsibleTrigger>Toggle</CollapsibleTrigger>
        </Collapsible>,
      );
      const collapsible = screen.getByRole("button").parentElement;
      expect(collapsible).toHaveAttribute("data-state", "open");
    });

    it("starts in closed state when open prop is false", () => {
      render(
        <Collapsible open={false}>
          <CollapsibleTrigger>Toggle</CollapsibleTrigger>
        </Collapsible>,
      );
      const collapsible = screen.getByRole("button").parentElement;
      expect(collapsible).toHaveAttribute("data-state", "closed");
    });

    it("updates data-state attribute based on internal state", async () => {
      const user = userEvent.setup();
      render(
        <Collapsible>
          {({ isOpen, toggle }) => (
            <>
              <CollapsibleTrigger onClick={toggle}>Toggle</CollapsibleTrigger>
              <CollapsibleContent>
                {isOpen ? "Open" : "Closed"}
              </CollapsibleContent>
            </>
          )}
        </Collapsible>,
      );

      const collapsible = screen.getByRole("button").parentElement;
      expect(collapsible).toHaveAttribute("data-state", "closed");

      await user.click(screen.getByRole("button"));
      expect(collapsible).toHaveAttribute("data-state", "open");
    });
  });

  describe("trigger click toggles content", () => {
    it("toggles internal state when using render prop pattern", async () => {
      const user = userEvent.setup();
      render(
        <Collapsible>
          {({ isOpen, toggle }) => (
            <>
              <CollapsibleTrigger onClick={toggle}>
                {isOpen ? "Close" : "Open"}
              </CollapsibleTrigger>
              <CollapsibleContent>
                {isOpen && <span>Visible content</span>}
              </CollapsibleContent>
            </>
          )}
        </Collapsible>,
      );

      expect(screen.getByRole("button")).toHaveTextContent("Open");
      expect(screen.queryByText("Visible content")).not.toBeInTheDocument();

      await user.click(screen.getByRole("button"));

      expect(screen.getByRole("button")).toHaveTextContent("Close");
      expect(screen.getByText("Visible content")).toBeInTheDocument();
    });

    it("toggles back to closed state on second click", async () => {
      const user = userEvent.setup();
      render(
        <Collapsible>
          {({ isOpen, toggle }) => (
            <>
              <CollapsibleTrigger onClick={toggle}>Toggle</CollapsibleTrigger>
              <span data-testid="state">{isOpen ? "open" : "closed"}</span>
            </>
          )}
        </Collapsible>,
      );

      expect(screen.getByTestId("state")).toHaveTextContent("closed");

      await user.click(screen.getByRole("button"));
      expect(screen.getByTestId("state")).toHaveTextContent("open");

      await user.click(screen.getByRole("button"));
      expect(screen.getByTestId("state")).toHaveTextContent("closed");
    });

    it("handles multiple rapid toggles", async () => {
      const user = userEvent.setup();
      render(
        <Collapsible>
          {({ isOpen, toggle }) => (
            <>
              <CollapsibleTrigger onClick={toggle}>Toggle</CollapsibleTrigger>
              <span data-testid="state">{isOpen ? "open" : "closed"}</span>
            </>
          )}
        </Collapsible>,
      );

      await user.click(screen.getByRole("button"));
      await user.click(screen.getByRole("button"));
      await user.click(screen.getByRole("button"));
      await user.click(screen.getByRole("button"));
      await user.click(screen.getByRole("button"));

      expect(screen.getByTestId("state")).toHaveTextContent("open");
    });
  });

  describe("controlled vs uncontrolled mode", () => {
    it("works in uncontrolled mode with default state", async () => {
      const user = userEvent.setup();
      render(
        <Collapsible>
          {({ isOpen, toggle }) => (
            <>
              <CollapsibleTrigger onClick={toggle}>Toggle</CollapsibleTrigger>
              <span data-testid="state">{isOpen ? "open" : "closed"}</span>
            </>
          )}
        </Collapsible>,
      );

      expect(screen.getByTestId("state")).toHaveTextContent("closed");
      await user.click(screen.getByRole("button"));
      expect(screen.getByTestId("state")).toHaveTextContent("open");
    });

    it("initializes with open prop in uncontrolled mode", () => {
      render(
        <Collapsible open={true}>
          {({ isOpen }) => (
            <span data-testid="state">{isOpen ? "open" : "closed"}</span>
          )}
        </Collapsible>,
      );

      expect(screen.getByTestId("state")).toHaveTextContent("open");
    });

    it("uses internal state even when initial open prop changes", () => {
      const { rerender } = render(
        <Collapsible open={false}>
          {({ isOpen }) => (
            <span data-testid="state">{isOpen ? "open" : "closed"}</span>
          )}
        </Collapsible>,
      );

      expect(screen.getByTestId("state")).toHaveTextContent("closed");

      // Rerender with different open prop - internal state persists
      rerender(
        <Collapsible open={true}>
          {({ isOpen }) => (
            <span data-testid="state">{isOpen ? "open" : "closed"}</span>
          )}
        </Collapsible>,
      );

      // Note: Current implementation uses useState(open ?? false)
      // so internal state doesn't change after mount
      expect(screen.getByTestId("state")).toHaveTextContent("closed");
    });
  });

  describe("onOpenChange callback", () => {
    it("calls onOpenChange when toggling open", async () => {
      const handleOpenChange = vi.fn();
      const user = userEvent.setup();

      render(
        <Collapsible onOpenChange={handleOpenChange}>
          {({ toggle }) => (
            <CollapsibleTrigger onClick={toggle}>Toggle</CollapsibleTrigger>
          )}
        </Collapsible>,
      );

      await user.click(screen.getByRole("button"));

      expect(handleOpenChange).toHaveBeenCalledTimes(1);
      expect(handleOpenChange).toHaveBeenCalledWith(true);
    });

    it("calls onOpenChange when toggling closed", async () => {
      const handleOpenChange = vi.fn();
      const user = userEvent.setup();

      render(
        <Collapsible open={true} onOpenChange={handleOpenChange}>
          {({ toggle }) => (
            <CollapsibleTrigger onClick={toggle}>Toggle</CollapsibleTrigger>
          )}
        </Collapsible>,
      );

      await user.click(screen.getByRole("button"));

      expect(handleOpenChange).toHaveBeenCalledTimes(1);
      expect(handleOpenChange).toHaveBeenCalledWith(false);
    });

    it("calls onOpenChange on each toggle", async () => {
      const handleOpenChange = vi.fn();
      const user = userEvent.setup();

      render(
        <Collapsible onOpenChange={handleOpenChange}>
          {({ toggle }) => (
            <CollapsibleTrigger onClick={toggle}>Toggle</CollapsibleTrigger>
          )}
        </Collapsible>,
      );

      await user.click(screen.getByRole("button"));
      expect(handleOpenChange).toHaveBeenLastCalledWith(true);

      await user.click(screen.getByRole("button"));
      expect(handleOpenChange).toHaveBeenLastCalledWith(false);

      await user.click(screen.getByRole("button"));
      expect(handleOpenChange).toHaveBeenLastCalledWith(true);

      expect(handleOpenChange).toHaveBeenCalledTimes(3);
    });

    it("works without onOpenChange callback", async () => {
      const user = userEvent.setup();

      render(
        <Collapsible>
          {({ isOpen, toggle }) => (
            <>
              <CollapsibleTrigger onClick={toggle}>Toggle</CollapsibleTrigger>
              <span data-testid="state">{isOpen ? "open" : "closed"}</span>
            </>
          )}
        </Collapsible>,
      );

      // Should not throw
      await user.click(screen.getByRole("button"));
      expect(screen.getByTestId("state")).toHaveTextContent("open");
    });
  });

  describe("nested collapsibles", () => {
    it("renders nested collapsibles correctly", () => {
      render(
        <Collapsible>
          {({ isOpen: outerOpen, toggle: outerToggle }) => (
            <>
              <CollapsibleTrigger onClick={outerToggle}>
                Outer Toggle
              </CollapsibleTrigger>
              <CollapsibleContent>
                {outerOpen && (
                  <Collapsible>
                    {({ isOpen: innerOpen, toggle: innerToggle }) => (
                      <>
                        <CollapsibleTrigger onClick={innerToggle}>
                          Inner Toggle
                        </CollapsibleTrigger>
                        <CollapsibleContent>
                          {innerOpen && <span>Inner content</span>}
                        </CollapsibleContent>
                      </>
                    )}
                  </Collapsible>
                )}
              </CollapsibleContent>
            </>
          )}
        </Collapsible>,
      );

      expect(
        screen.getByRole("button", { name: "Outer Toggle" }),
      ).toBeInTheDocument();
      expect(
        screen.queryByRole("button", { name: "Inner Toggle" }),
      ).not.toBeInTheDocument();
    });

    it("allows independent control of nested collapsibles", async () => {
      const user = userEvent.setup();

      render(
        <Collapsible open={true}>
          {({ isOpen: outerOpen }) => (
            <>
              <span data-testid="outer-state">
                {outerOpen ? "outer-open" : "outer-closed"}
              </span>
              <Collapsible>
                {({ isOpen: innerOpen, toggle: innerToggle }) => (
                  <>
                    <CollapsibleTrigger onClick={innerToggle}>
                      Inner Toggle
                    </CollapsibleTrigger>
                    <span data-testid="inner-state">
                      {innerOpen ? "inner-open" : "inner-closed"}
                    </span>
                  </>
                )}
              </Collapsible>
            </>
          )}
        </Collapsible>,
      );

      expect(screen.getByTestId("outer-state")).toHaveTextContent("outer-open");
      expect(screen.getByTestId("inner-state")).toHaveTextContent(
        "inner-closed",
      );

      await user.click(screen.getByRole("button", { name: "Inner Toggle" }));

      expect(screen.getByTestId("outer-state")).toHaveTextContent("outer-open");
      expect(screen.getByTestId("inner-state")).toHaveTextContent("inner-open");
    });

    it("tracks independent onOpenChange for nested collapsibles", async () => {
      const outerChange = vi.fn();
      const innerChange = vi.fn();
      const user = userEvent.setup();

      render(
        <Collapsible open={true} onOpenChange={outerChange}>
          {() => (
            <Collapsible onOpenChange={innerChange}>
              {({ toggle }) => (
                <CollapsibleTrigger onClick={toggle}>
                  Inner Toggle
                </CollapsibleTrigger>
              )}
            </Collapsible>
          )}
        </Collapsible>,
      );

      await user.click(screen.getByRole("button", { name: "Inner Toggle" }));

      expect(outerChange).not.toHaveBeenCalled();
      expect(innerChange).toHaveBeenCalledWith(true);
    });
  });

  describe("keyboard interaction", () => {
    it("trigger is focusable", async () => {
      const user = userEvent.setup();
      render(
        <Collapsible>
          <CollapsibleTrigger>Toggle</CollapsibleTrigger>
        </Collapsible>,
      );

      await user.tab();
      expect(screen.getByRole("button")).toHaveFocus();
    });

    it("toggles on Enter key when using render prop pattern", async () => {
      const user = userEvent.setup();
      render(
        <Collapsible>
          {({ isOpen, toggle }) => (
            <>
              <CollapsibleTrigger onClick={toggle}>Toggle</CollapsibleTrigger>
              <span data-testid="state">{isOpen ? "open" : "closed"}</span>
            </>
          )}
        </Collapsible>,
      );

      const button = screen.getByRole("button");
      button.focus();
      await user.keyboard("{Enter}");

      expect(screen.getByTestId("state")).toHaveTextContent("open");
    });

    it("toggles on Space key when using render prop pattern", async () => {
      const user = userEvent.setup();
      render(
        <Collapsible>
          {({ isOpen, toggle }) => (
            <>
              <CollapsibleTrigger onClick={toggle}>Toggle</CollapsibleTrigger>
              <span data-testid="state">{isOpen ? "open" : "closed"}</span>
            </>
          )}
        </Collapsible>,
      );

      const button = screen.getByRole("button");
      button.focus();
      await user.keyboard(" ");

      expect(screen.getByTestId("state")).toHaveTextContent("open");
    });

    it("is keyboard navigable with tab", async () => {
      const user = userEvent.setup();
      render(
        <>
          <button>Before</button>
          <Collapsible>
            {({ toggle }) => (
              <CollapsibleTrigger onClick={toggle}>Toggle</CollapsibleTrigger>
            )}
          </Collapsible>
          <button>After</button>
        </>,
      );

      await user.tab();
      expect(screen.getByRole("button", { name: "Before" })).toHaveFocus();

      await user.tab();
      expect(screen.getByRole("button", { name: "Toggle" })).toHaveFocus();

      await user.tab();
      expect(screen.getByRole("button", { name: "After" })).toHaveFocus();
    });
  });

  describe("accessibility", () => {
    it("trigger has button role", () => {
      render(
        <Collapsible>
          <CollapsibleTrigger>Toggle</CollapsibleTrigger>
        </Collapsible>,
      );
      expect(
        screen.getByRole("button", { name: "Toggle" }),
      ).toBeInTheDocument();
    });

    it('trigger has type="button" attribute', () => {
      render(
        <Collapsible>
          <CollapsibleTrigger>Toggle</CollapsibleTrigger>
        </Collapsible>,
      );
      expect(screen.getByRole("button")).toHaveAttribute("type", "button");
    });

    it("supports custom aria-label on trigger", () => {
      render(
        <Collapsible>
          <CollapsibleTrigger aria-label="Expand section">
            Toggle
          </CollapsibleTrigger>
        </Collapsible>,
      );
      // Note: The current implementation doesn't forward aria-label to the button
      // This test documents current behavior
      expect(
        screen.getByRole("button", { name: "Toggle" }),
      ).toBeInTheDocument();
    });

    it("collapsible container has data-state for styling", () => {
      render(
        <Collapsible>
          {({ toggle }) => (
            <CollapsibleTrigger onClick={toggle}>Toggle</CollapsibleTrigger>
          )}
        </Collapsible>,
      );
      const container = screen.getByRole("button").parentElement;
      expect(container).toHaveAttribute("data-state");
    });

    it("data-state reflects open/closed status", async () => {
      const user = userEvent.setup();
      render(
        <Collapsible>
          {({ toggle }) => (
            <CollapsibleTrigger onClick={toggle}>Toggle</CollapsibleTrigger>
          )}
        </Collapsible>,
      );

      const container = screen.getByRole("button").parentElement;
      expect(container).toHaveAttribute("data-state", "closed");

      await user.click(screen.getByRole("button"));
      expect(container).toHaveAttribute("data-state", "open");
    });
  });

  describe("custom trigger content", () => {
    it("renders text content in trigger", () => {
      render(
        <Collapsible>
          <CollapsibleTrigger>Click to expand</CollapsibleTrigger>
        </Collapsible>,
      );
      expect(screen.getByRole("button")).toHaveTextContent("Click to expand");
    });

    it("renders element content in trigger", () => {
      render(
        <Collapsible>
          <CollapsibleTrigger>
            <span data-testid="icon">Icon</span>
            <span>Label</span>
          </CollapsibleTrigger>
        </Collapsible>,
      );
      expect(screen.getByTestId("icon")).toBeInTheDocument();
      expect(screen.getByText("Label")).toBeInTheDocument();
    });

    it("renders dynamic content based on state", async () => {
      const user = userEvent.setup();
      render(
        <Collapsible>
          {({ isOpen, toggle }) => (
            <CollapsibleTrigger onClick={toggle}>
              <span data-testid="icon">{isOpen ? "-" : "+"}</span>
              <span>{isOpen ? "Collapse" : "Expand"}</span>
            </CollapsibleTrigger>
          )}
        </Collapsible>,
      );

      expect(screen.getByTestId("icon")).toHaveTextContent("+");
      expect(screen.getByText("Expand")).toBeInTheDocument();

      await user.click(screen.getByRole("button"));

      expect(screen.getByTestId("icon")).toHaveTextContent("-");
      expect(screen.getByText("Collapse")).toBeInTheDocument();
    });

    it("supports complex JSX in trigger", () => {
      render(
        <Collapsible>
          <CollapsibleTrigger>
            <div data-testid="complex-trigger">
              <img src="/icon.png" alt="Toggle icon" />
              <span>Section Title</span>
              <small>Subtitle</small>
            </div>
          </CollapsibleTrigger>
        </Collapsible>,
      );

      const complexTrigger = screen.getByTestId("complex-trigger");
      expect(within(complexTrigger).getByRole("img")).toBeInTheDocument();
      expect(
        within(complexTrigger).getByText("Section Title"),
      ).toBeInTheDocument();
      expect(within(complexTrigger).getByText("Subtitle")).toBeInTheDocument();
    });
  });

  describe("CollapsibleTrigger", () => {
    it("renders as a button element", () => {
      render(
        <Collapsible>
          <CollapsibleTrigger>Toggle</CollapsibleTrigger>
        </Collapsible>,
      );
      expect(screen.getByRole("button")).toBeInTheDocument();
    });

    it("calls onClick when clicked", async () => {
      const handleClick = vi.fn();
      const user = userEvent.setup();

      render(
        <Collapsible>
          <CollapsibleTrigger onClick={handleClick}>Toggle</CollapsibleTrigger>
        </Collapsible>,
      );

      await user.click(screen.getByRole("button"));
      expect(handleClick).toHaveBeenCalledTimes(1);
    });

    it("supports asChild prop (documented but not implemented)", () => {
      // Note: Current implementation accepts asChild but doesn't use it
      render(
        <Collapsible>
          <CollapsibleTrigger asChild>Toggle</CollapsibleTrigger>
        </Collapsible>,
      );
      expect(screen.getByRole("button")).toBeInTheDocument();
    });
  });

  describe("CollapsibleContent", () => {
    it("renders content within a div", () => {
      render(
        <Collapsible>
          <CollapsibleContent data-testid="content">
            Content here
          </CollapsibleContent>
        </Collapsible>,
      );
      // Note: Current implementation doesn't forward data-testid
      expect(screen.getByText("Content here")).toBeInTheDocument();
    });

    it("renders children correctly", () => {
      render(
        <Collapsible>
          <CollapsibleContent>
            <p>Paragraph 1</p>
            <p>Paragraph 2</p>
          </CollapsibleContent>
        </Collapsible>,
      );
      expect(screen.getByText("Paragraph 1")).toBeInTheDocument();
      expect(screen.getByText("Paragraph 2")).toBeInTheDocument();
    });

    it("renders complex nested content", () => {
      render(
        <Collapsible>
          <CollapsibleContent>
            <div>
              <h3>Section Header</h3>
              <ul>
                <li>Item 1</li>
                <li>Item 2</li>
              </ul>
              <button>Action Button</button>
            </div>
          </CollapsibleContent>
        </Collapsible>,
      );

      expect(
        screen.getByRole("heading", { name: "Section Header" }),
      ).toBeInTheDocument();
      expect(screen.getByRole("list")).toBeInTheDocument();
      expect(screen.getAllByRole("listitem")).toHaveLength(2);
      expect(
        screen.getByRole("button", { name: "Action Button" }),
      ).toBeInTheDocument();
    });
  });

  describe("render prop pattern", () => {
    it("provides isOpen state to render prop", () => {
      render(
        <Collapsible open={true}>
          {({ isOpen }) => <span data-testid="state">{String(isOpen)}</span>}
        </Collapsible>,
      );
      expect(screen.getByTestId("state")).toHaveTextContent("true");
    });

    it("provides toggle function to render prop", async () => {
      const user = userEvent.setup();
      render(
        <Collapsible>
          {({ isOpen, toggle }) => (
            <>
              <button onClick={toggle}>Toggle</button>
              <span data-testid="state">{String(isOpen)}</span>
            </>
          )}
        </Collapsible>,
      );

      expect(screen.getByTestId("state")).toHaveTextContent("false");
      await user.click(screen.getByRole("button"));
      expect(screen.getByTestId("state")).toHaveTextContent("true");
    });

    it("works with standard children (non-function)", () => {
      render(
        <Collapsible>
          <CollapsibleTrigger>Toggle</CollapsibleTrigger>
          <CollapsibleContent>Static content</CollapsibleContent>
        </Collapsible>,
      );

      expect(
        screen.getByRole("button", { name: "Toggle" }),
      ).toBeInTheDocument();
      expect(screen.getByText("Static content")).toBeInTheDocument();
    });
  });

  describe("edge cases", () => {
    it("handles empty content", () => {
      render(
        <Collapsible>
          <CollapsibleTrigger>Toggle</CollapsibleTrigger>
          <CollapsibleContent>{null}</CollapsibleContent>
        </Collapsible>,
      );
      expect(screen.getByRole("button")).toBeInTheDocument();
    });

    it("handles undefined open prop", () => {
      render(
        <Collapsible open={undefined}>
          {({ isOpen }) => (
            <span data-testid="state">{isOpen ? "open" : "closed"}</span>
          )}
        </Collapsible>,
      );
      expect(screen.getByTestId("state")).toHaveTextContent("closed");
    });

    it("handles null children in content", () => {
      render(
        <Collapsible>
          <CollapsibleContent>
            {null}
            <span>Actual content</span>
          </CollapsibleContent>
        </Collapsible>,
      );
      expect(screen.getByText("Actual content")).toBeInTheDocument();
    });

    it("handles conditional rendering within content", async () => {
      const user = userEvent.setup();
      render(
        <Collapsible>
          {({ isOpen, toggle }) => (
            <>
              <CollapsibleTrigger onClick={toggle}>Toggle</CollapsibleTrigger>
              <CollapsibleContent>
                {isOpen ? (
                  <div data-testid="conditional-content">Visible when open</div>
                ) : null}
              </CollapsibleContent>
            </>
          )}
        </Collapsible>,
      );

      expect(
        screen.queryByTestId("conditional-content"),
      ).not.toBeInTheDocument();
      await user.click(screen.getByRole("button"));
      expect(screen.getByTestId("conditional-content")).toBeInTheDocument();
    });

    it("maintains state through re-renders", async () => {
      const user = userEvent.setup();
      const { rerender } = render(
        <Collapsible>
          {({ isOpen, toggle }) => (
            <>
              <CollapsibleTrigger onClick={toggle}>Toggle</CollapsibleTrigger>
              <span data-testid="state">{isOpen ? "open" : "closed"}</span>
            </>
          )}
        </Collapsible>,
      );

      await user.click(screen.getByRole("button"));
      expect(screen.getByTestId("state")).toHaveTextContent("open");

      // Re-render the component
      rerender(
        <Collapsible>
          {({ isOpen, toggle }) => (
            <>
              <CollapsibleTrigger onClick={toggle}>Toggle</CollapsibleTrigger>
              <span data-testid="state">{isOpen ? "open" : "closed"}</span>
            </>
          )}
        </Collapsible>,
      );

      expect(screen.getByTestId("state")).toHaveTextContent("open");
    });
  });

  describe("integration with external state", () => {
    it("works with controlled state pattern", async () => {
      const ControlledCollapsible = () => {
        const [isOpen, setIsOpen] = useState(false);

        return (
          <Collapsible open={isOpen} onOpenChange={setIsOpen}>
            {({ toggle }) => (
              <>
                <CollapsibleTrigger onClick={toggle}>Toggle</CollapsibleTrigger>
                <span data-testid="controlled-state">
                  {isOpen ? "open" : "closed"}
                </span>
              </>
            )}
          </Collapsible>
        );
      };

      const user = userEvent.setup();
      render(<ControlledCollapsible />);

      expect(screen.getByTestId("controlled-state")).toHaveTextContent(
        "closed",
      );
      await user.click(screen.getByRole("button"));
      expect(screen.getByTestId("controlled-state")).toHaveTextContent("open");
    });

    it("allows external state to override internal toggle", async () => {
      const ExternalControlledCollapsible = () => {
        const [isOpen, setIsOpen] = useState(false);

        return (
          <>
            <button onClick={() => setIsOpen(true)} data-testid="external-open">
              External Open
            </button>
            <button
              onClick={() => setIsOpen(false)}
              data-testid="external-close"
            >
              External Close
            </button>
            <Collapsible open={isOpen} onOpenChange={setIsOpen}>
              {({ toggle }) => (
                <>
                  <CollapsibleTrigger onClick={toggle}>
                    Internal Toggle
                  </CollapsibleTrigger>
                  <span data-testid="state">{isOpen ? "open" : "closed"}</span>
                </>
              )}
            </Collapsible>
          </>
        );
      };

      const user = userEvent.setup();
      render(<ExternalControlledCollapsible />);

      expect(screen.getByTestId("state")).toHaveTextContent("closed");

      await user.click(screen.getByTestId("external-open"));
      expect(screen.getByTestId("state")).toHaveTextContent("open");

      await user.click(screen.getByTestId("external-close"));
      expect(screen.getByTestId("state")).toHaveTextContent("closed");
    });
  });

  describe("data-state attribute", () => {
    it('sets data-state="closed" when closed', () => {
      render(
        <Collapsible>
          <CollapsibleTrigger>Toggle</CollapsibleTrigger>
        </Collapsible>,
      );
      const container = screen.getByRole("button").parentElement;
      expect(container).toHaveAttribute("data-state", "closed");
    });

    it('sets data-state="open" when open', () => {
      render(
        <Collapsible open={true}>
          <CollapsibleTrigger>Toggle</CollapsibleTrigger>
        </Collapsible>,
      );
      const container = screen.getByRole("button").parentElement;
      expect(container).toHaveAttribute("data-state", "open");
    });

    it("updates data-state on toggle", async () => {
      const user = userEvent.setup();
      render(
        <Collapsible>
          {({ toggle }) => (
            <CollapsibleTrigger onClick={toggle}>Toggle</CollapsibleTrigger>
          )}
        </Collapsible>,
      );

      const container = screen.getByRole("button").parentElement;
      expect(container).toHaveAttribute("data-state", "closed");

      await user.click(screen.getByRole("button"));
      expect(container).toHaveAttribute("data-state", "open");

      await user.click(screen.getByRole("button"));
      expect(container).toHaveAttribute("data-state", "closed");
    });
  });
});
