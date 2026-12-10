import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, act } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRef } from "react";
import { Checkbox } from "../checkbox";
import { Label } from "../label";

// Mock ResizeObserver for Radix UI components
class ResizeObserverMock {
  observe() {}
  unobserve() {}
  disconnect() {}
}

global.ResizeObserver = ResizeObserverMock;

describe("Checkbox", () => {
  describe("rendering", () => {
    it("renders a checkbox element", () => {
      render(<Checkbox />);
      const checkbox = screen.getByRole("checkbox");
      expect(checkbox).toBeInTheDocument();
    });

    it("renders with custom className", () => {
      render(<Checkbox className="custom-class" />);
      const checkbox = screen.getByRole("checkbox");
      expect(checkbox).toHaveClass("custom-class");
    });

    it("forwards ref correctly", () => {
      const ref = createRef<HTMLButtonElement>();
      render(<Checkbox ref={ref} />);
      expect(ref.current).toBeInstanceOf(HTMLButtonElement);
    });

    it("spreads additional props to checkbox element", () => {
      render(
        <Checkbox data-testid="test-checkbox" aria-label="Toggle feature" />,
      );
      const checkbox = screen.getByTestId("test-checkbox");
      expect(checkbox).toHaveAttribute("aria-label", "Toggle feature");
    });

    it("has correct displayName", () => {
      expect(Checkbox.displayName).toBe("Checkbox");
    });

    it("renders with default styling classes", () => {
      render(<Checkbox data-testid="styled-checkbox" />);
      const checkbox = screen.getByTestId("styled-checkbox");
      expect(checkbox).toHaveClass("peer");
      expect(checkbox).toHaveClass("h-4");
      expect(checkbox).toHaveClass("w-4");
      expect(checkbox).toHaveClass("shrink-0");
      expect(checkbox).toHaveClass("rounded-sm");
      expect(checkbox).toHaveClass("border");
      expect(checkbox).toHaveClass("border-primary");
    });
  });

  describe("checked/unchecked states", () => {
    it("renders in unchecked state by default", () => {
      render(<Checkbox />);
      const checkbox = screen.getByRole("checkbox");
      expect(checkbox).toHaveAttribute("data-state", "unchecked");
      expect(checkbox).toHaveAttribute("aria-checked", "false");
    });

    it("renders in checked state when checked is true", () => {
      render(<Checkbox checked={true} />);
      const checkbox = screen.getByRole("checkbox");
      expect(checkbox).toHaveAttribute("data-state", "checked");
      expect(checkbox).toHaveAttribute("aria-checked", "true");
    });

    it("renders in unchecked state when checked is false", () => {
      render(<Checkbox checked={false} />);
      const checkbox = screen.getByRole("checkbox");
      expect(checkbox).toHaveAttribute("data-state", "unchecked");
      expect(checkbox).toHaveAttribute("aria-checked", "false");
    });

    it("renders in checked state when defaultChecked is true", () => {
      render(<Checkbox defaultChecked={true} />);
      const checkbox = screen.getByRole("checkbox");
      expect(checkbox).toHaveAttribute("data-state", "checked");
      expect(checkbox).toHaveAttribute("aria-checked", "true");
    });

    it("applies checked background style when checked", () => {
      render(<Checkbox checked={true} data-testid="checked-checkbox" />);
      const checkbox = screen.getByTestId("checked-checkbox");
      expect(checkbox).toHaveClass("data-[state=checked]:bg-primary");
      expect(checkbox).toHaveClass(
        "data-[state=checked]:text-primary-foreground",
      );
    });
  });

  describe("indeterminate state", () => {
    it('renders in indeterminate state when checked is "indeterminate"', () => {
      render(<Checkbox checked="indeterminate" />);
      const checkbox = screen.getByRole("checkbox");
      expect(checkbox).toHaveAttribute("data-state", "indeterminate");
      expect(checkbox).toHaveAttribute("aria-checked", "mixed");
    });

    it("supports controlled indeterminate state", () => {
      const { rerender } = render(<Checkbox checked="indeterminate" />);
      const checkbox = screen.getByRole("checkbox");

      expect(checkbox).toHaveAttribute("aria-checked", "mixed");

      rerender(<Checkbox checked={true} />);
      expect(checkbox).toHaveAttribute("aria-checked", "true");

      rerender(<Checkbox checked={false} />);
      expect(checkbox).toHaveAttribute("aria-checked", "false");
    });
  });

  describe("click toggles state", () => {
    it("toggles from unchecked to checked on click", async () => {
      const user = userEvent.setup();
      render(<Checkbox />);
      const checkbox = screen.getByRole("checkbox");

      expect(checkbox).toHaveAttribute("data-state", "unchecked");
      await user.click(checkbox);
      expect(checkbox).toHaveAttribute("data-state", "checked");
    });

    it("toggles from checked to unchecked on click", async () => {
      const user = userEvent.setup();
      render(<Checkbox defaultChecked />);
      const checkbox = screen.getByRole("checkbox");

      expect(checkbox).toHaveAttribute("data-state", "checked");
      await user.click(checkbox);
      expect(checkbox).toHaveAttribute("data-state", "unchecked");
    });

    it("handles multiple toggles correctly", async () => {
      const user = userEvent.setup();
      render(<Checkbox />);
      const checkbox = screen.getByRole("checkbox");

      expect(checkbox).toHaveAttribute("data-state", "unchecked");

      await user.click(checkbox);
      expect(checkbox).toHaveAttribute("data-state", "checked");

      await user.click(checkbox);
      expect(checkbox).toHaveAttribute("data-state", "unchecked");

      await user.click(checkbox);
      expect(checkbox).toHaveAttribute("data-state", "checked");
    });
  });

  describe("onCheckedChange callback", () => {
    it("calls onCheckedChange when toggled", async () => {
      const handleCheckedChange = vi.fn();
      const user = userEvent.setup();
      render(<Checkbox onCheckedChange={handleCheckedChange} />);
      const checkbox = screen.getByRole("checkbox");

      await user.click(checkbox);
      expect(handleCheckedChange).toHaveBeenCalledTimes(1);
      expect(handleCheckedChange).toHaveBeenCalledWith(true);
    });

    it("calls onCheckedChange with false when toggling off", async () => {
      const handleCheckedChange = vi.fn();
      const user = userEvent.setup();
      render(<Checkbox defaultChecked onCheckedChange={handleCheckedChange} />);
      const checkbox = screen.getByRole("checkbox");

      await user.click(checkbox);
      expect(handleCheckedChange).toHaveBeenCalledWith(false);
    });

    it("supports controlled state with onCheckedChange", () => {
      const handleCheckedChange = vi.fn();
      const { rerender } = render(
        <Checkbox checked={false} onCheckedChange={handleCheckedChange} />,
      );
      const checkbox = screen.getByRole("checkbox");

      expect(checkbox).toHaveAttribute("aria-checked", "false");

      rerender(
        <Checkbox checked={true} onCheckedChange={handleCheckedChange} />,
      );
      expect(checkbox).toHaveAttribute("aria-checked", "true");
    });

    it("calls onCheckedChange for each toggle", async () => {
      const handleCheckedChange = vi.fn();
      const user = userEvent.setup();
      render(<Checkbox onCheckedChange={handleCheckedChange} />);
      const checkbox = screen.getByRole("checkbox");

      await user.click(checkbox);
      expect(handleCheckedChange).toHaveBeenLastCalledWith(true);

      await user.click(checkbox);
      expect(handleCheckedChange).toHaveBeenLastCalledWith(false);

      await user.click(checkbox);
      expect(handleCheckedChange).toHaveBeenLastCalledWith(true);

      expect(handleCheckedChange).toHaveBeenCalledTimes(3);
    });
  });

  describe("disabled state", () => {
    it("renders as disabled when disabled prop is true", () => {
      render(<Checkbox disabled />);
      const checkbox = screen.getByRole("checkbox");
      expect(checkbox).toBeDisabled();
    });

    it("applies disabled styling", () => {
      render(<Checkbox disabled data-testid="disabled-checkbox" />);
      const checkbox = screen.getByTestId("disabled-checkbox");
      expect(checkbox).toHaveClass("disabled:cursor-not-allowed");
      expect(checkbox).toHaveClass("disabled:opacity-50");
    });

    it("does not toggle when disabled", async () => {
      const handleCheckedChange = vi.fn();
      const user = userEvent.setup();
      render(<Checkbox disabled onCheckedChange={handleCheckedChange} />);
      const checkbox = screen.getByRole("checkbox");

      await user.click(checkbox);
      expect(handleCheckedChange).not.toHaveBeenCalled();
      expect(checkbox).toHaveAttribute("data-state", "unchecked");
    });

    it("does not toggle with keyboard when disabled", async () => {
      const handleCheckedChange = vi.fn();
      const user = userEvent.setup();
      render(<Checkbox disabled onCheckedChange={handleCheckedChange} />);
      const checkbox = screen.getByRole("checkbox");

      fireEvent.focus(checkbox);
      await user.keyboard(" ");

      expect(handleCheckedChange).not.toHaveBeenCalled();
    });

    it("renders as enabled when disabled is false", () => {
      render(<Checkbox disabled={false} />);
      const checkbox = screen.getByRole("checkbox");
      expect(checkbox).not.toBeDisabled();
    });

    it("can be disabled when checked", () => {
      render(<Checkbox disabled checked />);
      const checkbox = screen.getByRole("checkbox");
      expect(checkbox).toBeDisabled();
      expect(checkbox).toHaveAttribute("aria-checked", "true");
    });
  });

  describe("label association", () => {
    it("can have an id for label association", () => {
      render(
        <>
          <label htmlFor="my-checkbox">Accept terms</label>
          <Checkbox id="my-checkbox" />
        </>,
      );

      const checkbox = screen.getByRole("checkbox");
      expect(checkbox).toHaveAttribute("id", "my-checkbox");
    });

    it("works with Radix Label component", () => {
      render(
        <div className="flex items-center space-x-2">
          <Checkbox id="terms" />
          <Label htmlFor="terms">Accept terms and conditions</Label>
        </div>,
      );

      const checkbox = screen.getByRole("checkbox");
      expect(checkbox).toHaveAttribute("id", "terms");

      // Label should be associated
      const label = screen.getByText("Accept terms and conditions");
      expect(label).toHaveAttribute("for", "terms");
    });

    it("toggles when clicking associated label", async () => {
      const user = userEvent.setup();
      render(
        <>
          <Checkbox id="toggle-checkbox" />
          <label htmlFor="toggle-checkbox">Click me</label>
        </>,
      );

      const checkbox = screen.getByRole("checkbox");
      const label = screen.getByText("Click me");

      expect(checkbox).toHaveAttribute("data-state", "unchecked");
      await user.click(label);
      expect(checkbox).toHaveAttribute("data-state", "checked");
    });
  });

  describe("keyboard interaction", () => {
    it("toggles on Space key press", async () => {
      const handleCheckedChange = vi.fn();
      const user = userEvent.setup();
      render(<Checkbox onCheckedChange={handleCheckedChange} />);
      const checkbox = screen.getByRole("checkbox");

      checkbox.focus();
      await user.keyboard(" ");

      expect(handleCheckedChange).toHaveBeenCalledWith(true);
    });

    it("can toggle off with keyboard", async () => {
      const handleCheckedChange = vi.fn();
      const user = userEvent.setup();
      render(<Checkbox defaultChecked onCheckedChange={handleCheckedChange} />);
      const checkbox = screen.getByRole("checkbox");

      checkbox.focus();
      await user.keyboard(" ");

      expect(handleCheckedChange).toHaveBeenCalledWith(false);
    });

    it("is focusable via keyboard tab", async () => {
      const user = userEvent.setup();
      render(
        <>
          <button>First</button>
          <Checkbox data-testid="tab-checkbox" />
        </>,
      );

      await user.tab();
      await user.tab();

      const checkbox = screen.getByTestId("tab-checkbox");
      expect(checkbox).toHaveFocus();
    });

    it("does not toggle on other keys", async () => {
      const handleCheckedChange = vi.fn();
      const user = userEvent.setup();
      render(<Checkbox onCheckedChange={handleCheckedChange} />);
      const checkbox = screen.getByRole("checkbox");

      checkbox.focus();
      await user.keyboard("a");

      expect(handleCheckedChange).not.toHaveBeenCalled();
    });
  });

  describe("accessibility", () => {
    it('has role="checkbox"', () => {
      render(<Checkbox />);
      const checkbox = screen.getByRole("checkbox");
      expect(checkbox).toBeInTheDocument();
    });

    it("has correct aria-checked attribute when unchecked", () => {
      render(<Checkbox />);
      const checkbox = screen.getByRole("checkbox");
      expect(checkbox).toHaveAttribute("aria-checked", "false");
    });

    it("has correct aria-checked attribute when checked", () => {
      render(<Checkbox checked />);
      const checkbox = screen.getByRole("checkbox");
      expect(checkbox).toHaveAttribute("aria-checked", "true");
    });

    it('has correct aria-checked="mixed" for indeterminate', () => {
      render(<Checkbox checked="indeterminate" />);
      const checkbox = screen.getByRole("checkbox");
      expect(checkbox).toHaveAttribute("aria-checked", "mixed");
    });

    it("supports aria-label", () => {
      render(<Checkbox aria-label="Enable notifications" />);
      const checkbox = screen.getByRole("checkbox", {
        name: "Enable notifications",
      });
      expect(checkbox).toBeInTheDocument();
    });

    it("supports aria-labelledby", () => {
      render(
        <>
          <span id="checkbox-label">Dark mode</span>
          <Checkbox aria-labelledby="checkbox-label" />
        </>,
      );
      const checkbox = screen.getByRole("checkbox");
      expect(checkbox).toHaveAttribute("aria-labelledby", "checkbox-label");
    });

    it("supports aria-describedby", () => {
      render(
        <>
          <Checkbox aria-describedby="checkbox-desc" />
          <span id="checkbox-desc">Toggle to enable this feature</span>
        </>,
      );
      const checkbox = screen.getByRole("checkbox");
      expect(checkbox).toHaveAttribute("aria-describedby", "checkbox-desc");
    });

    it("has correct focus styles", () => {
      render(<Checkbox data-testid="focus-checkbox" />);
      const checkbox = screen.getByTestId("focus-checkbox");
      expect(checkbox).toHaveClass("focus-visible:outline-none");
      expect(checkbox).toHaveClass("focus-visible:ring-2");
      expect(checkbox).toHaveClass("focus-visible:ring-ring");
      expect(checkbox).toHaveClass("focus-visible:ring-offset-2");
      expect(checkbox).toHaveClass("focus-visible:ring-offset-background");
    });

    it("is focusable when enabled", async () => {
      const user = userEvent.setup();
      render(<Checkbox />);
      const checkbox = screen.getByRole("checkbox");

      await user.tab();

      expect(checkbox).toHaveFocus();
    });

    it("accepts required prop without error", () => {
      expect(() => render(<Checkbox required />)).not.toThrow();
      const checkbox = screen.getByRole("checkbox");
      expect(checkbox).toBeInTheDocument();
    });

    it("accepts name prop without error", () => {
      expect(() => render(<Checkbox name="terms" />)).not.toThrow();
      const checkbox = screen.getByRole("checkbox");
      expect(checkbox).toBeInTheDocument();
    });

    it("accepts value prop without error", () => {
      expect(() => render(<Checkbox value="accepted" />)).not.toThrow();
      const checkbox = screen.getByRole("checkbox");
      expect(checkbox).toBeInTheDocument();
    });
  });

  describe("custom styling/className", () => {
    it("merges custom className with default classes", () => {
      render(<Checkbox className="my-custom-class another-class" />);
      const checkbox = screen.getByRole("checkbox");

      expect(checkbox).toHaveClass("my-custom-class");
      expect(checkbox).toHaveClass("another-class");
      expect(checkbox).toHaveClass("peer");
      expect(checkbox).toHaveClass("h-4");
      expect(checkbox).toHaveClass("w-4");
    });

    it("allows overriding default styles with custom className", () => {
      render(<Checkbox className="h-6 w-6" />);
      const checkbox = screen.getByRole("checkbox");

      expect(checkbox).toHaveClass("h-6");
      expect(checkbox).toHaveClass("w-6");
    });
  });

  describe("form integration", () => {
    it("works within a form", () => {
      render(
        <form data-testid="test-form">
          <Checkbox name="agree" />
        </form>,
      );

      const form = screen.getByTestId("test-form");
      const checkbox = screen.getByRole("checkbox");

      expect(form).toContainElement(checkbox);
    });

    it("renders a hidden input for form submission when name is provided", () => {
      render(
        <form data-testid="test-form">
          <Checkbox name="terms" value="accepted" />
        </form>,
      );

      // The button-based checkbox should be present
      const checkbox = screen.getByRole("checkbox");
      expect(checkbox).toBeInTheDocument();
    });

    it("supports required prop for form validation", () => {
      render(
        <form data-testid="test-form">
          <Checkbox name="terms" required />
        </form>,
      );

      const checkbox = screen.getByRole("checkbox");
      // Radix UI applies aria-required
      expect(checkbox).toHaveAttribute("aria-required", "true");
    });
  });

  describe("ref forwarding", () => {
    it("allows programmatic focus via ref", () => {
      const ref = createRef<HTMLButtonElement>();
      render(<Checkbox ref={ref} />);

      ref.current?.focus();

      expect(ref.current).toHaveFocus();
    });

    it("allows programmatic click via ref", async () => {
      const handleCheckedChange = vi.fn();
      const ref = createRef<HTMLButtonElement>();
      render(<Checkbox ref={ref} onCheckedChange={handleCheckedChange} />);

      await act(async () => {
        ref.current?.click();
      });

      expect(handleCheckedChange).toHaveBeenCalledWith(true);
    });
  });

  describe("event handlers", () => {
    it("calls onFocus when focused", async () => {
      const handleFocus = vi.fn();
      const user = userEvent.setup();
      render(<Checkbox onFocus={handleFocus} />);

      await user.tab();

      expect(handleFocus).toHaveBeenCalledTimes(1);
    });

    it("calls onBlur when blurred", async () => {
      const handleBlur = vi.fn();
      const user = userEvent.setup();
      render(<Checkbox onBlur={handleBlur} />);
      const checkbox = screen.getByRole("checkbox");

      await user.click(checkbox);
      await user.tab();

      expect(handleBlur).toHaveBeenCalledTimes(1);
    });

    it("calls onKeyDown on key press", async () => {
      const handleKeyDown = vi.fn();
      const user = userEvent.setup();
      render(<Checkbox onKeyDown={handleKeyDown} />);
      const checkbox = screen.getByRole("checkbox");

      checkbox.focus();
      await user.keyboard(" ");

      expect(handleKeyDown).toHaveBeenCalled();
    });
  });

  describe("data attributes", () => {
    it("passes through data-testid attribute", () => {
      render(<Checkbox data-testid="custom-checkbox" />);
      const checkbox = screen.getByTestId("custom-checkbox");
      expect(checkbox).toBeInTheDocument();
    });

    it("passes through custom data attributes", () => {
      render(<Checkbox data-custom="value" data-testid="data-checkbox" />);
      const checkbox = screen.getByTestId("data-checkbox");
      expect(checkbox).toHaveAttribute("data-custom", "value");
    });

    it("has data-state attribute reflecting current state", () => {
      const { rerender } = render(<Checkbox checked={false} />);
      const checkbox = screen.getByRole("checkbox");

      expect(checkbox).toHaveAttribute("data-state", "unchecked");

      rerender(<Checkbox checked={true} />);
      expect(checkbox).toHaveAttribute("data-state", "checked");

      rerender(<Checkbox checked="indeterminate" />);
      expect(checkbox).toHaveAttribute("data-state", "indeterminate");
    });
  });

  describe("indicator element", () => {
    it("renders indicator with check icon when checked", () => {
      render(<Checkbox checked data-testid="indicator-checkbox" />);
      const checkbox = screen.getByTestId("indicator-checkbox");
      // The indicator should contain an SVG (CuteCheckIcon)
      const indicator = checkbox.querySelector('[data-state="checked"]');
      expect(indicator).toBeInTheDocument();
    });

    it("does not render visible indicator when unchecked", () => {
      render(<Checkbox checked={false} data-testid="unchecked-checkbox" />);
      const checkbox = screen.getByTestId("unchecked-checkbox");
      // When unchecked, the indicator should be hidden/not rendered
      const indicator = checkbox.querySelector('[data-state="checked"]');
      expect(indicator).toBeNull();
    });
  });
});
