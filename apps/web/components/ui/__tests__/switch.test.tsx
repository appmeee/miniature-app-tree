import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, act } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRef } from "react";
import { Switch } from "../switch";

// Mock ResizeObserver for Radix UI components
class ResizeObserverMock {
  observe() {}
  unobserve() {}
  disconnect() {}
}

global.ResizeObserver = ResizeObserverMock;

describe("Switch", () => {
  describe("rendering", () => {
    it("renders a switch element", () => {
      render(<Switch />);
      const switchElement = screen.getByRole("switch");
      expect(switchElement).toBeInTheDocument();
    });

    it("renders with custom className", () => {
      render(<Switch className="custom-class" />);
      const switchElement = screen.getByRole("switch");
      expect(switchElement).toHaveClass("custom-class");
    });

    it("forwards ref correctly", () => {
      const ref = createRef<HTMLButtonElement>();
      render(<Switch ref={ref} />);
      expect(ref.current).toBeInstanceOf(HTMLButtonElement);
    });

    it("spreads additional props to switch element", () => {
      render(<Switch data-testid="test-switch" aria-label="Toggle feature" />);
      const switchElement = screen.getByTestId("test-switch");
      expect(switchElement).toHaveAttribute("aria-label", "Toggle feature");
    });

    it("has correct displayName", () => {
      expect(Switch.displayName).toBe("Switch");
    });

    it("renders with default styling classes", () => {
      render(<Switch data-testid="styled-switch" />);
      const switchElement = screen.getByTestId("styled-switch");
      expect(switchElement).toHaveClass("peer");
      expect(switchElement).toHaveClass("inline-flex");
      expect(switchElement).toHaveClass("h-5");
      expect(switchElement).toHaveClass("w-9");
      expect(switchElement).toHaveClass("shrink-0");
      expect(switchElement).toHaveClass("cursor-pointer");
      expect(switchElement).toHaveClass("items-center");
      expect(switchElement).toHaveClass("rounded-full");
      expect(switchElement).toHaveClass("border-2");
      expect(switchElement).toHaveClass("border-transparent");
      expect(switchElement).toHaveClass("transition-colors");
    });
  });

  describe("toggle states", () => {
    it("renders in unchecked state by default", () => {
      render(<Switch />);
      const switchElement = screen.getByRole("switch");
      expect(switchElement).toHaveAttribute("data-state", "unchecked");
      expect(switchElement).toHaveAttribute("aria-checked", "false");
    });

    it("renders in checked state when checked is true", () => {
      render(<Switch checked={true} />);
      const switchElement = screen.getByRole("switch");
      expect(switchElement).toHaveAttribute("data-state", "checked");
      expect(switchElement).toHaveAttribute("aria-checked", "true");
    });

    it("renders in unchecked state when checked is false", () => {
      render(<Switch checked={false} />);
      const switchElement = screen.getByRole("switch");
      expect(switchElement).toHaveAttribute("data-state", "unchecked");
      expect(switchElement).toHaveAttribute("aria-checked", "false");
    });

    it("renders in checked state when defaultChecked is true", () => {
      render(<Switch defaultChecked={true} />);
      const switchElement = screen.getByRole("switch");
      expect(switchElement).toHaveAttribute("data-state", "checked");
      expect(switchElement).toHaveAttribute("aria-checked", "true");
    });

    it("toggles from unchecked to checked on click", async () => {
      const user = userEvent.setup();
      render(<Switch />);
      const switchElement = screen.getByRole("switch");

      expect(switchElement).toHaveAttribute("data-state", "unchecked");
      await user.click(switchElement);
      expect(switchElement).toHaveAttribute("data-state", "checked");
    });

    it("toggles from checked to unchecked on click", async () => {
      const user = userEvent.setup();
      render(<Switch defaultChecked />);
      const switchElement = screen.getByRole("switch");

      expect(switchElement).toHaveAttribute("data-state", "checked");
      await user.click(switchElement);
      expect(switchElement).toHaveAttribute("data-state", "unchecked");
    });

    it("calls onCheckedChange when toggled", async () => {
      const handleCheckedChange = vi.fn();
      const user = userEvent.setup();
      render(<Switch onCheckedChange={handleCheckedChange} />);
      const switchElement = screen.getByRole("switch");

      await user.click(switchElement);
      expect(handleCheckedChange).toHaveBeenCalledTimes(1);
      expect(handleCheckedChange).toHaveBeenCalledWith(true);
    });

    it("calls onCheckedChange with false when toggling off", async () => {
      const handleCheckedChange = vi.fn();
      const user = userEvent.setup();
      render(<Switch defaultChecked onCheckedChange={handleCheckedChange} />);
      const switchElement = screen.getByRole("switch");

      await user.click(switchElement);
      expect(handleCheckedChange).toHaveBeenCalledWith(false);
    });

    it("handles multiple toggles correctly", async () => {
      const handleCheckedChange = vi.fn();
      const user = userEvent.setup();
      render(<Switch onCheckedChange={handleCheckedChange} />);
      const switchElement = screen.getByRole("switch");

      await user.click(switchElement);
      expect(handleCheckedChange).toHaveBeenLastCalledWith(true);

      await user.click(switchElement);
      expect(handleCheckedChange).toHaveBeenLastCalledWith(false);

      await user.click(switchElement);
      expect(handleCheckedChange).toHaveBeenLastCalledWith(true);

      expect(handleCheckedChange).toHaveBeenCalledTimes(3);
    });

    it("supports controlled state", () => {
      const handleCheckedChange = vi.fn();
      const { rerender } = render(
        <Switch checked={false} onCheckedChange={handleCheckedChange} />,
      );
      const switchElement = screen.getByRole("switch");

      expect(switchElement).toHaveAttribute("aria-checked", "false");

      rerender(<Switch checked={true} onCheckedChange={handleCheckedChange} />);
      expect(switchElement).toHaveAttribute("aria-checked", "true");
    });
  });

  describe("checked/unchecked styling", () => {
    it("applies checked background style when checked", () => {
      render(<Switch checked={true} data-testid="checked-switch" />);
      const switchElement = screen.getByTestId("checked-switch");
      expect(switchElement).toHaveClass("data-[state=checked]:bg-primary");
    });

    it("applies unchecked background style when unchecked", () => {
      render(<Switch checked={false} data-testid="unchecked-switch" />);
      const switchElement = screen.getByTestId("unchecked-switch");
      expect(switchElement).toHaveClass("data-[state=unchecked]:bg-input");
    });
  });

  describe("disabled state", () => {
    it("renders as disabled when disabled prop is true", () => {
      render(<Switch disabled />);
      const switchElement = screen.getByRole("switch");
      expect(switchElement).toBeDisabled();
    });

    it("applies disabled styling", () => {
      render(<Switch disabled data-testid="disabled-switch" />);
      const switchElement = screen.getByTestId("disabled-switch");
      expect(switchElement).toHaveClass("disabled:cursor-not-allowed");
      expect(switchElement).toHaveClass("disabled:opacity-50");
    });

    it("does not toggle when disabled", async () => {
      const handleCheckedChange = vi.fn();
      const user = userEvent.setup();
      render(<Switch disabled onCheckedChange={handleCheckedChange} />);
      const switchElement = screen.getByRole("switch");

      await user.click(switchElement);
      expect(handleCheckedChange).not.toHaveBeenCalled();
      expect(switchElement).toHaveAttribute("data-state", "unchecked");
    });

    it("does not toggle with keyboard when disabled", async () => {
      const handleCheckedChange = vi.fn();
      const user = userEvent.setup();
      render(<Switch disabled onCheckedChange={handleCheckedChange} />);
      const switchElement = screen.getByRole("switch");

      fireEvent.focus(switchElement);
      await user.keyboard(" ");

      expect(handleCheckedChange).not.toHaveBeenCalled();
    });

    it("renders as enabled when disabled is false", () => {
      render(<Switch disabled={false} />);
      const switchElement = screen.getByRole("switch");
      expect(switchElement).not.toBeDisabled();
    });

    it("can be disabled when checked", () => {
      render(<Switch disabled checked />);
      const switchElement = screen.getByRole("switch");
      expect(switchElement).toBeDisabled();
      expect(switchElement).toHaveAttribute("aria-checked", "true");
    });
  });

  describe("keyboard interaction", () => {
    it("toggles on Space key press", async () => {
      const handleCheckedChange = vi.fn();
      const user = userEvent.setup();
      render(<Switch onCheckedChange={handleCheckedChange} />);
      const switchElement = screen.getByRole("switch");

      switchElement.focus();
      await user.keyboard(" ");

      expect(handleCheckedChange).toHaveBeenCalledWith(true);
    });

    it("toggles on Enter key press", async () => {
      const handleCheckedChange = vi.fn();
      const user = userEvent.setup();
      render(<Switch onCheckedChange={handleCheckedChange} />);
      const switchElement = screen.getByRole("switch");

      switchElement.focus();
      await user.keyboard("{Enter}");

      expect(handleCheckedChange).toHaveBeenCalledWith(true);
    });

    it("can toggle off with keyboard", async () => {
      const handleCheckedChange = vi.fn();
      const user = userEvent.setup();
      render(<Switch defaultChecked onCheckedChange={handleCheckedChange} />);
      const switchElement = screen.getByRole("switch");

      switchElement.focus();
      await user.keyboard(" ");

      expect(handleCheckedChange).toHaveBeenCalledWith(false);
    });

    it("is focusable via keyboard tab", async () => {
      const user = userEvent.setup();
      render(
        <>
          <button>First</button>
          <Switch data-testid="tab-switch" />
        </>,
      );

      await user.tab();
      await user.tab();

      const switchElement = screen.getByTestId("tab-switch");
      expect(switchElement).toHaveFocus();
    });

    it("does not toggle on other keys", async () => {
      const handleCheckedChange = vi.fn();
      const user = userEvent.setup();
      render(<Switch onCheckedChange={handleCheckedChange} />);
      const switchElement = screen.getByRole("switch");

      switchElement.focus();
      await user.keyboard("a");

      expect(handleCheckedChange).not.toHaveBeenCalled();
    });
  });

  describe("accessibility", () => {
    it('has role="switch"', () => {
      render(<Switch />);
      const switchElement = screen.getByRole("switch");
      expect(switchElement).toBeInTheDocument();
    });

    it("has correct aria-checked attribute when unchecked", () => {
      render(<Switch />);
      const switchElement = screen.getByRole("switch");
      expect(switchElement).toHaveAttribute("aria-checked", "false");
    });

    it("has correct aria-checked attribute when checked", () => {
      render(<Switch checked />);
      const switchElement = screen.getByRole("switch");
      expect(switchElement).toHaveAttribute("aria-checked", "true");
    });

    it("supports aria-label", () => {
      render(<Switch aria-label="Enable notifications" />);
      const switchElement = screen.getByRole("switch", {
        name: "Enable notifications",
      });
      expect(switchElement).toBeInTheDocument();
    });

    it("supports aria-labelledby", () => {
      render(
        <>
          <span id="switch-label">Dark mode</span>
          <Switch aria-labelledby="switch-label" />
        </>,
      );
      const switchElement = screen.getByRole("switch");
      expect(switchElement).toHaveAttribute("aria-labelledby", "switch-label");
    });

    it("supports aria-describedby", () => {
      render(
        <>
          <Switch aria-describedby="switch-desc" />
          <span id="switch-desc">Toggle to enable this feature</span>
        </>,
      );
      const switchElement = screen.getByRole("switch");
      expect(switchElement).toHaveAttribute("aria-describedby", "switch-desc");
    });

    it("has correct focus styles", () => {
      render(<Switch data-testid="focus-switch" />);
      const switchElement = screen.getByTestId("focus-switch");
      expect(switchElement).toHaveClass("focus-visible:outline-none");
      expect(switchElement).toHaveClass("focus-visible:ring-2");
      expect(switchElement).toHaveClass("focus-visible:ring-ring");
      expect(switchElement).toHaveClass("focus-visible:ring-offset-2");
      expect(switchElement).toHaveClass("focus-visible:ring-offset-background");
    });

    it("is focusable when enabled", async () => {
      const user = userEvent.setup();
      render(<Switch />);
      const switchElement = screen.getByRole("switch");

      await user.tab();

      expect(switchElement).toHaveFocus();
    });

    it("accepts required prop without error", () => {
      // Radix UI Switch accepts required prop for form semantics
      expect(() => render(<Switch required />)).not.toThrow();
      const switchElement = screen.getByRole("switch");
      expect(switchElement).toBeInTheDocument();
    });

    it("accepts name prop without error", () => {
      // Radix UI Switch accepts name prop for form integration
      expect(() => render(<Switch name="notifications" />)).not.toThrow();
      const switchElement = screen.getByRole("switch");
      expect(switchElement).toBeInTheDocument();
    });

    it("accepts value prop without error", () => {
      // Radix UI Switch accepts value prop for form integration
      expect(() => render(<Switch value="enabled" />)).not.toThrow();
      const switchElement = screen.getByRole("switch");
      expect(switchElement).toBeInTheDocument();
    });
  });

  describe("thumb element", () => {
    it("renders with thumb child element", () => {
      render(<Switch data-testid="thumb-switch" />);
      const switchElement = screen.getByTestId("thumb-switch");
      const thumb = switchElement.querySelector("[data-state]");
      expect(thumb).toBeInTheDocument();
    });

    it("thumb has correct base styles", () => {
      render(<Switch data-testid="thumb-switch" />);
      const switchElement = screen.getByTestId("thumb-switch");
      const thumb = switchElement.querySelector("span");
      expect(thumb).toHaveClass("pointer-events-none");
      expect(thumb).toHaveClass("block");
      expect(thumb).toHaveClass("h-4");
      expect(thumb).toHaveClass("w-4");
      expect(thumb).toHaveClass("rounded-full");
      expect(thumb).toHaveClass("bg-background");
      expect(thumb).toHaveClass("shadow-lg");
      expect(thumb).toHaveClass("ring-0");
      expect(thumb).toHaveClass("transition-transform");
    });

    it("thumb translates when checked", () => {
      render(<Switch checked data-testid="checked-thumb-switch" />);
      const switchElement = screen.getByTestId("checked-thumb-switch");
      const thumb = switchElement.querySelector("span");
      expect(thumb).toHaveClass("data-[state=checked]:translate-x-4");
    });

    it("thumb does not translate when unchecked", () => {
      render(<Switch data-testid="unchecked-thumb-switch" />);
      const switchElement = screen.getByTestId("unchecked-thumb-switch");
      const thumb = switchElement.querySelector("span");
      expect(thumb).toHaveClass("data-[state=unchecked]:translate-x-0");
    });
  });

  describe("ref access", () => {
    it("allows programmatic focus via ref", () => {
      const ref = createRef<HTMLButtonElement>();
      render(<Switch ref={ref} />);

      ref.current?.focus();

      expect(ref.current).toHaveFocus();
    });

    it("allows programmatic click via ref", async () => {
      const handleCheckedChange = vi.fn();
      const ref = createRef<HTMLButtonElement>();
      render(<Switch ref={ref} onCheckedChange={handleCheckedChange} />);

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
      render(<Switch onFocus={handleFocus} />);

      await user.tab();

      expect(handleFocus).toHaveBeenCalledTimes(1);
    });

    it("calls onBlur when blurred", async () => {
      const handleBlur = vi.fn();
      const user = userEvent.setup();
      render(<Switch onBlur={handleBlur} />);
      const switchElement = screen.getByRole("switch");

      await user.click(switchElement);
      await user.tab();

      expect(handleBlur).toHaveBeenCalledTimes(1);
    });

    it("calls onKeyDown on key press", async () => {
      const handleKeyDown = vi.fn();
      const user = userEvent.setup();
      render(<Switch onKeyDown={handleKeyDown} />);
      const switchElement = screen.getByRole("switch");

      switchElement.focus();
      await user.keyboard(" ");

      expect(handleKeyDown).toHaveBeenCalled();
    });
  });

  describe("form integration", () => {
    it("works within a form", () => {
      render(
        <form data-testid="test-form">
          <Switch name="toggle" />
        </form>,
      );

      const form = screen.getByTestId("test-form");
      const switchElement = screen.getByRole("switch");

      expect(form).toContainElement(switchElement);
    });

    it("can have an id for label association", () => {
      render(
        <>
          <label htmlFor="my-switch">Toggle switch</label>
          <Switch id="my-switch" />
        </>,
      );

      const switchElement = screen.getByRole("switch");
      expect(switchElement).toHaveAttribute("id", "my-switch");
    });
  });

  describe("className merging", () => {
    it("merges custom className with default classes", () => {
      render(<Switch className="my-custom-class another-class" />);
      const switchElement = screen.getByRole("switch");

      expect(switchElement).toHaveClass("my-custom-class");
      expect(switchElement).toHaveClass("another-class");
      expect(switchElement).toHaveClass("peer");
      expect(switchElement).toHaveClass("inline-flex");
    });

    it("allows overriding default styles with custom className", () => {
      render(<Switch className="h-8 w-16" />);
      const switchElement = screen.getByRole("switch");

      expect(switchElement).toHaveClass("h-8");
      expect(switchElement).toHaveClass("w-16");
    });
  });

  describe("data attributes", () => {
    it("passes through data-testid attribute", () => {
      render(<Switch data-testid="custom-switch" />);
      const switchElement = screen.getByTestId("custom-switch");
      expect(switchElement).toBeInTheDocument();
    });

    it("passes through custom data attributes", () => {
      render(<Switch data-custom="value" data-testid="data-switch" />);
      const switchElement = screen.getByTestId("data-switch");
      expect(switchElement).toHaveAttribute("data-custom", "value");
    });

    it("has data-state attribute reflecting current state", () => {
      const { rerender } = render(<Switch checked={false} />);
      const switchElement = screen.getByRole("switch");

      expect(switchElement).toHaveAttribute("data-state", "unchecked");

      rerender(<Switch checked={true} />);
      expect(switchElement).toHaveAttribute("data-state", "checked");
    });
  });
});
