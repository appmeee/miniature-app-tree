import { describe, it, expect, vi, beforeAll, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRef } from "react";
import {
  Select,
  SelectGroup,
  SelectValue,
  SelectTrigger,
  SelectContent,
  SelectLabel,
  SelectItem,
  SelectSeparator,
  SelectScrollUpButton,
  SelectScrollDownButton,
} from "../select";

// Override the ResizeObserver mock from vitest.setup.ts with a proper class
// This is needed because @floating-ui/dom requires a proper constructor
class ResizeObserverMock implements ResizeObserver {
  callback: ResizeObserverCallback;
  constructor(callback: ResizeObserverCallback) {
    this.callback = callback;
  }
  observe() {}
  unobserve() {}
  disconnect() {}
}

// Additional mocks for Radix UI Select
beforeAll(() => {
  // Override ResizeObserver with a proper class
  global.ResizeObserver =
    ResizeObserverMock as unknown as typeof ResizeObserver;

  // Mock pointer capture APIs for Radix UI
  if (!Element.prototype.hasPointerCapture) {
    Element.prototype.hasPointerCapture = vi.fn().mockReturnValue(false);
  }
  if (!Element.prototype.setPointerCapture) {
    Element.prototype.setPointerCapture = vi.fn();
  }
  if (!Element.prototype.releasePointerCapture) {
    Element.prototype.releasePointerCapture = vi.fn();
  }
  if (!Element.prototype.scrollIntoView) {
    Element.prototype.scrollIntoView = vi.fn();
  }
});

afterEach(() => {
  cleanup();
});

describe("Select", () => {
  // Helper to render a basic select - using defaultOpen to avoid floating-ui issues
  const renderSelect = (props = {}, triggerProps = {}, contentProps = {}) => {
    return render(
      <Select {...props}>
        <SelectTrigger {...triggerProps}>
          <SelectValue placeholder="Select an option" />
        </SelectTrigger>
        <SelectContent {...contentProps}>
          <SelectItem value="apple">Apple</SelectItem>
          <SelectItem value="banana">Banana</SelectItem>
          <SelectItem value="orange">Orange</SelectItem>
        </SelectContent>
      </Select>,
    );
  };

  describe("rendering", () => {
    it("renders the trigger element", () => {
      renderSelect();
      expect(screen.getByRole("combobox")).toBeInTheDocument();
    });

    it("renders with placeholder text", () => {
      renderSelect();
      const trigger = screen.getByRole("combobox");
      expect(trigger).toHaveTextContent("Select an option");
    });

    it("does not render content when closed", () => {
      renderSelect();
      expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    });

    it("renders content when defaultOpen is true", () => {
      renderSelect({ defaultOpen: true });
      expect(screen.getByRole("listbox")).toBeInTheDocument();
    });

    it("renders content when open prop is true (controlled)", () => {
      renderSelect({ open: true });
      expect(screen.getByRole("listbox")).toBeInTheDocument();
    });

    it("renders all options when open", () => {
      renderSelect({ defaultOpen: true });
      expect(screen.getByRole("option", { name: "Apple" })).toBeInTheDocument();
      expect(
        screen.getByRole("option", { name: "Banana" }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("option", { name: "Orange" }),
      ).toBeInTheDocument();
    });

    it("renders with custom className on trigger", () => {
      renderSelect({}, { className: "custom-trigger" });
      const trigger = screen.getByRole("combobox");
      expect(trigger).toHaveClass("custom-trigger");
    });

    it("renders with custom className on content", () => {
      renderSelect({ defaultOpen: true }, {}, { className: "custom-content" });
      const content = screen.getByRole("listbox");
      expect(content).toHaveClass("custom-content");
    });
  });

  describe("SelectTrigger", () => {
    it("renders with correct base styles", () => {
      renderSelect();
      const trigger = screen.getByRole("combobox");
      expect(trigger).toHaveClass("flex");
      expect(trigger).toHaveClass("h-10");
      expect(trigger).toHaveClass("w-full");
      expect(trigger).toHaveClass("items-center");
      expect(trigger).toHaveClass("justify-between");
      expect(trigger).toHaveClass("rounded-md");
      expect(trigger).toHaveClass("border");
      expect(trigger).toHaveClass("border-input");
      expect(trigger).toHaveClass("bg-background");
      expect(trigger).toHaveClass("px-3");
      expect(trigger).toHaveClass("py-2");
      expect(trigger).toHaveClass("text-sm");
    });

    it("renders with focus styles", () => {
      renderSelect();
      const trigger = screen.getByRole("combobox");
      expect(trigger).toHaveClass("focus-visible:outline-none");
      expect(trigger).toHaveClass("focus-visible:ring-2");
      expect(trigger).toHaveClass("focus-visible:ring-ring");
      expect(trigger).toHaveClass("focus-visible:ring-offset-2");
      expect(trigger).toHaveClass("focus-visible:ring-offset-background");
    });

    it("renders with disabled styles", () => {
      renderSelect();
      const trigger = screen.getByRole("combobox");
      expect(trigger).toHaveClass("disabled:cursor-not-allowed");
      expect(trigger).toHaveClass("disabled:opacity-50");
    });

    it("forwards ref correctly", () => {
      const ref = createRef<HTMLButtonElement>();
      render(
        <Select>
          <SelectTrigger ref={ref}>
            <SelectValue placeholder="Select" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="test">Test</SelectItem>
          </SelectContent>
        </Select>,
      );
      expect(ref.current).toBeInstanceOf(HTMLButtonElement);
    });

    it("has correct displayName", () => {
      expect(SelectTrigger.displayName).toBe("SelectTrigger");
    });

    it("spreads additional props", () => {
      renderSelect(
        {},
        { "data-testid": "select-trigger", "aria-label": "Custom label" },
      );
      const trigger = screen.getByTestId("select-trigger");
      expect(trigger).toHaveAttribute("aria-label", "Custom label");
    });

    it("renders chevron down icon", () => {
      renderSelect();
      const trigger = screen.getByRole("combobox");
      const icon = trigger.querySelector("svg");
      expect(icon).toBeInTheDocument();
    });
  });

  describe("SelectContent", () => {
    it("renders with correct base styles when open", () => {
      render(
        <Select defaultOpen>
          <SelectTrigger>
            <SelectValue placeholder="Select" />
          </SelectTrigger>
          <SelectContent data-testid="select-content">
            <SelectItem value="test">Test</SelectItem>
          </SelectContent>
        </Select>,
      );

      const content = screen.getByTestId("select-content");
      expect(content).toHaveClass("relative");
      expect(content).toHaveClass("z-50");
      expect(content).toHaveClass("max-h-96");
      expect(content).toHaveClass("min-w-[8rem]");
      expect(content).toHaveClass("overflow-hidden");
      expect(content).toHaveClass("rounded-md");
      expect(content).toHaveClass("border");
      expect(content).toHaveClass("bg-popover");
      expect(content).toHaveClass("text-popover-foreground");
      expect(content).toHaveClass("shadow-md");
    });

    it("renders with animation classes", () => {
      render(
        <Select defaultOpen>
          <SelectTrigger>
            <SelectValue placeholder="Select" />
          </SelectTrigger>
          <SelectContent data-testid="select-content">
            <SelectItem value="test">Test</SelectItem>
          </SelectContent>
        </Select>,
      );

      const content = screen.getByTestId("select-content");
      expect(content).toHaveClass("data-[state=open]:animate-in");
      expect(content).toHaveClass("data-[state=closed]:animate-out");
      expect(content).toHaveClass("data-[state=closed]:fade-out-0");
      expect(content).toHaveClass("data-[state=open]:fade-in-0");
      expect(content).toHaveClass("data-[state=closed]:zoom-out-95");
      expect(content).toHaveClass("data-[state=open]:zoom-in-95");
    });

    it("renders with slide animation classes based on side", () => {
      render(
        <Select defaultOpen>
          <SelectTrigger>
            <SelectValue placeholder="Select" />
          </SelectTrigger>
          <SelectContent data-testid="select-content">
            <SelectItem value="test">Test</SelectItem>
          </SelectContent>
        </Select>,
      );

      const content = screen.getByTestId("select-content");
      expect(content).toHaveClass("data-[side=bottom]:slide-in-from-top-2");
      expect(content).toHaveClass("data-[side=left]:slide-in-from-right-2");
      expect(content).toHaveClass("data-[side=right]:slide-in-from-left-2");
      expect(content).toHaveClass("data-[side=top]:slide-in-from-bottom-2");
    });

    it("forwards ref correctly", () => {
      const ref = createRef<HTMLDivElement>();
      render(
        <Select defaultOpen>
          <SelectTrigger>
            <SelectValue placeholder="Select" />
          </SelectTrigger>
          <SelectContent ref={ref}>
            <SelectItem value="test">Test</SelectItem>
          </SelectContent>
        </Select>,
      );

      expect(ref.current).toBeInstanceOf(HTMLDivElement);
    });

    it("has correct displayName", () => {
      expect(SelectContent.displayName).toBe("SelectContent");
    });

    it("renders in a portal", () => {
      render(
        <div data-testid="container">
          <Select defaultOpen>
            <SelectTrigger>
              <SelectValue placeholder="Select" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="test">Test</SelectItem>
            </SelectContent>
          </Select>
        </div>,
      );

      const content = screen.getByRole("listbox");
      // Content is rendered in a portal, not inside the container
      expect(content.closest('[data-testid="container"]')).toBeNull();
    });
  });

  describe("SelectItem", () => {
    it("renders with correct base styles", () => {
      render(
        <Select defaultOpen>
          <SelectTrigger>
            <SelectValue placeholder="Select" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="test" data-testid="select-item">
              Test Item
            </SelectItem>
          </SelectContent>
        </Select>,
      );

      const item = screen.getByTestId("select-item");
      expect(item).toHaveClass("relative");
      expect(item).toHaveClass("flex");
      expect(item).toHaveClass("w-full");
      expect(item).toHaveClass("cursor-default");
      expect(item).toHaveClass("select-none");
      expect(item).toHaveClass("items-center");
      expect(item).toHaveClass("rounded-sm");
      expect(item).toHaveClass("py-1.5");
      expect(item).toHaveClass("pl-8");
      expect(item).toHaveClass("pr-2");
      expect(item).toHaveClass("text-sm");
      expect(item).toHaveClass("outline-none");
    });

    it("renders with focus styles", () => {
      render(
        <Select defaultOpen>
          <SelectTrigger>
            <SelectValue placeholder="Select" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="test" data-testid="select-item">
              Test Item
            </SelectItem>
          </SelectContent>
        </Select>,
      );

      const item = screen.getByTestId("select-item");
      expect(item).toHaveClass("focus:bg-accent");
      expect(item).toHaveClass("focus:text-accent-foreground");
    });

    it("renders with disabled styles", () => {
      render(
        <Select defaultOpen>
          <SelectTrigger>
            <SelectValue placeholder="Select" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="test" data-testid="select-item">
              Test Item
            </SelectItem>
          </SelectContent>
        </Select>,
      );

      const item = screen.getByTestId("select-item");
      expect(item).toHaveClass("data-[disabled]:pointer-events-none");
      expect(item).toHaveClass("data-[disabled]:opacity-50");
    });

    it("forwards ref correctly", () => {
      const ref = createRef<HTMLDivElement>();
      render(
        <Select defaultOpen>
          <SelectTrigger>
            <SelectValue placeholder="Select" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="test" ref={ref}>
              Test Item
            </SelectItem>
          </SelectContent>
        </Select>,
      );

      expect(ref.current).toBeInstanceOf(HTMLDivElement);
    });

    it("has correct displayName", () => {
      expect(SelectItem.displayName).toBe("SelectItem");
    });

    it("renders custom content", () => {
      render(
        <Select defaultOpen>
          <SelectTrigger>
            <SelectValue placeholder="Select" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="custom">
              <span data-testid="custom-content">Custom Content</span>
            </SelectItem>
          </SelectContent>
        </Select>,
      );

      expect(screen.getByTestId("custom-content")).toBeInTheDocument();
    });
  });

  describe("SelectLabel", () => {
    it("renders with correct styles", () => {
      render(
        <Select defaultOpen>
          <SelectTrigger>
            <SelectValue placeholder="Select" />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectLabel data-testid="select-label">Fruits</SelectLabel>
              <SelectItem value="apple">Apple</SelectItem>
            </SelectGroup>
          </SelectContent>
        </Select>,
      );

      const label = screen.getByTestId("select-label");
      expect(label).toHaveClass("py-1.5");
      expect(label).toHaveClass("pl-8");
      expect(label).toHaveClass("pr-2");
      expect(label).toHaveClass("text-sm");
      expect(label).toHaveClass("font-semibold");
    });

    it("forwards ref correctly", () => {
      const ref = createRef<HTMLDivElement>();
      render(
        <Select defaultOpen>
          <SelectTrigger>
            <SelectValue placeholder="Select" />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectLabel ref={ref}>Fruits</SelectLabel>
              <SelectItem value="apple">Apple</SelectItem>
            </SelectGroup>
          </SelectContent>
        </Select>,
      );

      expect(ref.current).toBeInstanceOf(HTMLDivElement);
    });

    it("has correct displayName", () => {
      expect(SelectLabel.displayName).toBe("SelectLabel");
    });
  });

  describe("SelectSeparator", () => {
    it("renders with correct styles", () => {
      render(
        <Select defaultOpen>
          <SelectTrigger>
            <SelectValue placeholder="Select" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="apple">Apple</SelectItem>
            <SelectSeparator data-testid="select-separator" />
            <SelectItem value="banana">Banana</SelectItem>
          </SelectContent>
        </Select>,
      );

      const separator = screen.getByTestId("select-separator");
      expect(separator).toHaveClass("-mx-1");
      expect(separator).toHaveClass("my-1");
      expect(separator).toHaveClass("h-px");
      expect(separator).toHaveClass("bg-muted");
    });

    it("forwards ref correctly", () => {
      const ref = createRef<HTMLDivElement>();
      render(
        <Select defaultOpen>
          <SelectTrigger>
            <SelectValue placeholder="Select" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="apple">Apple</SelectItem>
            <SelectSeparator ref={ref} />
            <SelectItem value="banana">Banana</SelectItem>
          </SelectContent>
        </Select>,
      );

      expect(ref.current).toBeInstanceOf(HTMLDivElement);
    });

    it("has correct displayName", () => {
      expect(SelectSeparator.displayName).toBe("SelectSeparator");
    });
  });

  describe("SelectScrollUpButton", () => {
    it("has correct displayName", () => {
      expect(SelectScrollUpButton.displayName).toBe("SelectScrollUpButton");
    });
  });

  describe("SelectScrollDownButton", () => {
    it("has correct displayName", () => {
      expect(SelectScrollDownButton.displayName).toBe("SelectScrollDownButton");
    });
  });

  describe("aria attributes and state", () => {
    it('trigger has aria-expanded="false" when closed', () => {
      renderSelect();
      const trigger = screen.getByRole("combobox");
      expect(trigger).toHaveAttribute("aria-expanded", "false");
    });

    it('trigger has aria-expanded="true" when open', () => {
      renderSelect({ defaultOpen: true });
      // When open, we need to include hidden elements since focus moves to the content
      const trigger = screen.getByRole("combobox", { hidden: true });
      expect(trigger).toHaveAttribute("aria-expanded", "true");
    });

    it('trigger has data-state="closed" when closed', () => {
      renderSelect();
      const trigger = screen.getByRole("combobox");
      expect(trigger).toHaveAttribute("data-state", "closed");
    });

    it('trigger has data-state="open" when open', () => {
      renderSelect({ defaultOpen: true });
      // When open, we need to query by data-testid since focus moves to the content
      const trigger = screen.getByRole("combobox", { hidden: true });
      expect(trigger).toHaveAttribute("data-state", "open");
    });
  });

  describe("value selection with defaultValue", () => {
    it("displays selected value instead of placeholder", () => {
      render(
        <Select defaultValue="banana">
          <SelectTrigger>
            <SelectValue placeholder="Select an option" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="apple">Apple</SelectItem>
            <SelectItem value="banana">Banana</SelectItem>
            <SelectItem value="orange">Orange</SelectItem>
          </SelectContent>
        </Select>,
      );

      const trigger = screen.getByRole("combobox");
      expect(trigger).toHaveTextContent("Banana");
      expect(trigger).not.toHaveTextContent("Select an option");
    });

    it("shows check indicator for selected item when open", () => {
      render(
        <Select defaultValue="apple" defaultOpen>
          <SelectTrigger>
            <SelectValue placeholder="Select" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="apple" data-testid="apple-item">
              Apple
            </SelectItem>
            <SelectItem value="banana" data-testid="banana-item">
              Banana
            </SelectItem>
          </SelectContent>
        </Select>,
      );

      const appleItem = screen.getByTestId("apple-item");
      expect(appleItem).toHaveAttribute("data-state", "checked");

      const bananaItem = screen.getByTestId("banana-item");
      expect(bananaItem).toHaveAttribute("data-state", "unchecked");
    });

    it('selected option has data-state="checked"', () => {
      render(
        <Select defaultValue="apple" defaultOpen>
          <SelectTrigger>
            <SelectValue placeholder="Select" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="apple" data-testid="apple-option">
              Apple
            </SelectItem>
            <SelectItem value="banana" data-testid="banana-option">
              Banana
            </SelectItem>
          </SelectContent>
        </Select>,
      );

      // Radix UI Select uses data-state="checked" for selected items
      const appleOption = screen.getByTestId("apple-option");
      expect(appleOption).toHaveAttribute("data-state", "checked");

      const bananaOption = screen.getByTestId("banana-option");
      expect(bananaOption).toHaveAttribute("data-state", "unchecked");
    });
  });

  describe("controlled mode", () => {
    it("respects controlled value prop", () => {
      render(
        <Select value="banana">
          <SelectTrigger>
            <SelectValue placeholder="Select" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="apple">Apple</SelectItem>
            <SelectItem value="banana">Banana</SelectItem>
          </SelectContent>
        </Select>,
      );

      const trigger = screen.getByRole("combobox");
      expect(trigger).toHaveTextContent("Banana");
    });

    it("updates when controlled value changes", () => {
      const { rerender } = render(
        <Select value="apple">
          <SelectTrigger>
            <SelectValue placeholder="Select" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="apple">Apple</SelectItem>
            <SelectItem value="banana">Banana</SelectItem>
          </SelectContent>
        </Select>,
      );

      const trigger = screen.getByRole("combobox");
      expect(trigger).toHaveTextContent("Apple");

      rerender(
        <Select value="banana">
          <SelectTrigger>
            <SelectValue placeholder="Select" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="apple">Apple</SelectItem>
            <SelectItem value="banana">Banana</SelectItem>
          </SelectContent>
        </Select>,
      );

      expect(trigger).toHaveTextContent("Banana");
    });

    it("respects controlled open state", () => {
      const { rerender } = render(
        <Select open={false}>
          <SelectTrigger>
            <SelectValue placeholder="Select" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="test">Test</SelectItem>
          </SelectContent>
        </Select>,
      );

      expect(screen.queryByRole("listbox")).not.toBeInTheDocument();

      rerender(
        <Select open={true}>
          <SelectTrigger>
            <SelectValue placeholder="Select" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="test">Test</SelectItem>
          </SelectContent>
        </Select>,
      );

      expect(screen.getByRole("listbox")).toBeInTheDocument();
    });
  });

  describe("disabled state", () => {
    it("renders as disabled when disabled prop is true", () => {
      render(
        <Select disabled>
          <SelectTrigger>
            <SelectValue placeholder="Select" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="test">Test</SelectItem>
          </SelectContent>
        </Select>,
      );

      const trigger = screen.getByRole("combobox");
      expect(trigger).toBeDisabled();
    });

    it("renders disabled items with correct attributes", () => {
      render(
        <Select defaultOpen>
          <SelectTrigger>
            <SelectValue placeholder="Select" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="apple">Apple</SelectItem>
            <SelectItem value="banana" disabled>
              Banana
            </SelectItem>
          </SelectContent>
        </Select>,
      );

      const disabledItem = screen.getByRole("option", { name: "Banana" });
      expect(disabledItem).toHaveAttribute("data-disabled");
      expect(disabledItem).toHaveAttribute("aria-disabled", "true");
    });
  });

  describe("option groups", () => {
    it("renders grouped options with labels", () => {
      render(
        <Select defaultOpen>
          <SelectTrigger>
            <SelectValue placeholder="Select a fruit" />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectLabel>Fruits</SelectLabel>
              <SelectItem value="apple">Apple</SelectItem>
              <SelectItem value="banana">Banana</SelectItem>
            </SelectGroup>
            <SelectGroup>
              <SelectLabel>Vegetables</SelectLabel>
              <SelectItem value="carrot">Carrot</SelectItem>
              <SelectItem value="potato">Potato</SelectItem>
            </SelectGroup>
          </SelectContent>
        </Select>,
      );

      expect(screen.getByText("Fruits")).toBeInTheDocument();
      expect(screen.getByText("Vegetables")).toBeInTheDocument();
      expect(screen.getByRole("option", { name: "Apple" })).toBeInTheDocument();
      expect(
        screen.getByRole("option", { name: "Carrot" }),
      ).toBeInTheDocument();
    });

    it("renders separator between groups", () => {
      render(
        <Select defaultOpen>
          <SelectTrigger>
            <SelectValue placeholder="Select" />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectLabel>Group 1</SelectLabel>
              <SelectItem value="item1">Item 1</SelectItem>
            </SelectGroup>
            <SelectSeparator data-testid="group-separator" />
            <SelectGroup>
              <SelectLabel>Group 2</SelectLabel>
              <SelectItem value="item2">Item 2</SelectItem>
            </SelectGroup>
          </SelectContent>
        </Select>,
      );

      expect(screen.getByTestId("group-separator")).toBeInTheDocument();
    });
  });

  describe("custom option rendering", () => {
    it("renders custom content in options", () => {
      render(
        <Select defaultOpen>
          <SelectTrigger>
            <SelectValue placeholder="Select" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="apple">
              <div className="flex items-center gap-2">
                <span data-testid="icon">Icon</span>
                <span>Apple</span>
              </div>
            </SelectItem>
          </SelectContent>
        </Select>,
      );

      expect(screen.getByTestId("icon")).toHaveTextContent("Icon");
      expect(screen.getByText("Apple")).toBeInTheDocument();
    });

    it("renders complex content with descriptions", () => {
      render(
        <Select defaultOpen>
          <SelectTrigger className="w-[200px]">
            <SelectValue placeholder="Select" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="option1">
              <div>
                <div data-testid="title">Option Title</div>
                <div
                  data-testid="description"
                  className="text-xs text-muted-foreground"
                >
                  Option description
                </div>
              </div>
            </SelectItem>
          </SelectContent>
        </Select>,
      );

      expect(screen.getByTestId("title")).toHaveTextContent("Option Title");
      expect(screen.getByTestId("description")).toHaveTextContent(
        "Option description",
      );
    });
  });

  describe("accessibility", () => {
    it('trigger has role="combobox"', () => {
      renderSelect();
      expect(screen.getByRole("combobox")).toBeInTheDocument();
    });

    it('content has role="listbox" when open', () => {
      renderSelect({ defaultOpen: true });
      expect(screen.getByRole("listbox")).toBeInTheDocument();
    });

    it('options have role="option"', () => {
      renderSelect({ defaultOpen: true });
      const options = screen.getAllByRole("option");
      expect(options).toHaveLength(3);
    });

    it("trigger has aria-expanded attribute", () => {
      renderSelect();
      const trigger = screen.getByRole("combobox");
      expect(trigger).toHaveAttribute("aria-expanded");
    });

    it("supports aria-label on trigger", () => {
      render(
        <Select>
          <SelectTrigger aria-label="Select a fruit">
            <SelectValue placeholder="Select" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="test">Test</SelectItem>
          </SelectContent>
        </Select>,
      );

      expect(
        screen.getByRole("combobox", { name: "Select a fruit" }),
      ).toBeInTheDocument();
    });

    it("supports aria-labelledby on trigger", () => {
      render(
        <>
          <label id="select-label">Fruit selection</label>
          <Select>
            <SelectTrigger aria-labelledby="select-label">
              <SelectValue placeholder="Select" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="test">Test</SelectItem>
            </SelectContent>
          </Select>
        </>,
      );

      const trigger = screen.getByRole("combobox");
      expect(trigger).toHaveAttribute("aria-labelledby", "select-label");
    });

    it("trigger is focusable", async () => {
      const user = userEvent.setup();
      renderSelect();

      await user.tab();

      const trigger = screen.getByRole("combobox");
      expect(trigger).toHaveFocus();
    });
  });

  describe("form integration", () => {
    it("works within a form", () => {
      render(
        <form data-testid="test-form">
          <Select name="fruit">
            <SelectTrigger>
              <SelectValue placeholder="Select" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="apple">Apple</SelectItem>
            </SelectContent>
          </Select>
        </form>,
      );

      const form = screen.getByTestId("test-form");
      const trigger = screen.getByRole("combobox");

      expect(form).toContainElement(trigger);
    });

    it("can be associated with a label", () => {
      render(
        <>
          <label htmlFor="fruit-select">Choose a fruit</label>
          <Select>
            <SelectTrigger id="fruit-select">
              <SelectValue placeholder="Select" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="apple">Apple</SelectItem>
            </SelectContent>
          </Select>
        </>,
      );

      const trigger = screen.getByRole("combobox");
      expect(trigger).toHaveAttribute("id", "fruit-select");
    });

    it("supports name prop for form submission", () => {
      render(
        <Select name="fruit">
          <SelectTrigger>
            <SelectValue placeholder="Select" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="apple">Apple</SelectItem>
          </SelectContent>
        </Select>,
      );

      const trigger = screen.getByRole("combobox");
      expect(trigger).toBeInTheDocument();
    });
  });

  describe("className merging", () => {
    it("merges custom className with default classes on trigger", () => {
      renderSelect({}, { className: "custom-class extra-class" });
      const trigger = screen.getByRole("combobox");

      expect(trigger).toHaveClass("custom-class");
      expect(trigger).toHaveClass("extra-class");
      expect(trigger).toHaveClass("flex");
      expect(trigger).toHaveClass("h-10");
    });

    it("merges custom className with default classes on content", () => {
      render(
        <Select defaultOpen>
          <SelectTrigger>
            <SelectValue placeholder="Select" />
          </SelectTrigger>
          <SelectContent className="custom-content-class" data-testid="content">
            <SelectItem value="test">Test</SelectItem>
          </SelectContent>
        </Select>,
      );

      const content = screen.getByTestId("content");
      expect(content).toHaveClass("custom-content-class");
      expect(content).toHaveClass("z-50");
      expect(content).toHaveClass("rounded-md");
    });

    it("merges custom className with default classes on item", () => {
      render(
        <Select defaultOpen>
          <SelectTrigger>
            <SelectValue placeholder="Select" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem
              value="test"
              className="custom-item-class"
              data-testid="item"
            >
              Test
            </SelectItem>
          </SelectContent>
        </Select>,
      );

      const item = screen.getByTestId("item");
      expect(item).toHaveClass("custom-item-class");
      expect(item).toHaveClass("relative");
      expect(item).toHaveClass("flex");
    });
  });

  describe("data attributes", () => {
    it("passes through data-testid to trigger", () => {
      renderSelect({}, { "data-testid": "my-trigger" });
      expect(screen.getByTestId("my-trigger")).toBeInTheDocument();
    });

    it("passes through custom data attributes to trigger", () => {
      renderSelect({}, { "data-custom": "value" });
      const trigger = screen.getByRole("combobox");
      expect(trigger).toHaveAttribute("data-custom", "value");
    });
  });

  describe("edge cases", () => {
    it("handles single option", () => {
      render(
        <Select defaultOpen>
          <SelectTrigger>
            <SelectValue placeholder="Select" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="only">Only Option</SelectItem>
          </SelectContent>
        </Select>,
      );

      expect(
        screen.getByRole("option", { name: "Only Option" }),
      ).toBeInTheDocument();
    });

    it("handles many options", () => {
      const options = Array.from({ length: 50 }, (_, i) => `Option ${i + 1}`);

      render(
        <Select defaultOpen>
          <SelectTrigger>
            <SelectValue placeholder="Select" />
          </SelectTrigger>
          <SelectContent>
            {options.map((opt) => (
              <SelectItem key={opt} value={opt.toLowerCase().replace(" ", "-")}>
                {opt}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>,
      );

      const allOptions = screen.getAllByRole("option");
      expect(allOptions).toHaveLength(50);
    });

    it("handles empty content gracefully", () => {
      render(
        <Select defaultOpen>
          <SelectTrigger>
            <SelectValue placeholder="Select" />
          </SelectTrigger>
          <SelectContent>{/* Empty content */}</SelectContent>
        </Select>,
      );

      expect(screen.getByRole("listbox")).toBeInTheDocument();
    });

    it("handles dynamic option addition", () => {
      const { rerender } = render(
        <Select defaultOpen>
          <SelectTrigger>
            <SelectValue placeholder="Select" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="apple">Apple</SelectItem>
          </SelectContent>
        </Select>,
      );

      expect(screen.getAllByRole("option")).toHaveLength(1);

      rerender(
        <Select defaultOpen>
          <SelectTrigger>
            <SelectValue placeholder="Select" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="apple">Apple</SelectItem>
            <SelectItem value="banana">Banana</SelectItem>
          </SelectContent>
        </Select>,
      );

      expect(screen.getAllByRole("option")).toHaveLength(2);
    });

    it("handles long option text", () => {
      const longText =
        "This is a very long option text that might need special handling";

      render(
        <Select defaultOpen>
          <SelectTrigger>
            <SelectValue placeholder="Select" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="long">{longText}</SelectItem>
          </SelectContent>
        </Select>,
      );

      expect(
        screen.getByRole("option", { name: longText }),
      ).toBeInTheDocument();
    });
  });

  describe("ref access", () => {
    it("allows programmatic focus via trigger ref", () => {
      const ref = createRef<HTMLButtonElement>();
      render(
        <Select>
          <SelectTrigger ref={ref}>
            <SelectValue placeholder="Select" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="test">Test</SelectItem>
          </SelectContent>
        </Select>,
      );

      ref.current?.focus();

      expect(ref.current).toHaveFocus();
    });
  });

  describe("position variants", () => {
    it('accepts position="popper" (default)', () => {
      render(
        <Select defaultOpen>
          <SelectTrigger>
            <SelectValue placeholder="Select" />
          </SelectTrigger>
          <SelectContent position="popper" data-testid="content">
            <SelectItem value="test">Test</SelectItem>
          </SelectContent>
        </Select>,
      );

      const content = screen.getByTestId("content");
      expect(content).toHaveClass("data-[side=bottom]:translate-y-1");
    });

    it('accepts position="item-aligned"', () => {
      render(
        <Select defaultOpen>
          <SelectTrigger>
            <SelectValue placeholder="Select" />
          </SelectTrigger>
          <SelectContent position="item-aligned" data-testid="content">
            <SelectItem value="test">Test</SelectItem>
          </SelectContent>
        </Select>,
      );

      expect(screen.getByTestId("content")).toBeInTheDocument();
    });
  });
});
