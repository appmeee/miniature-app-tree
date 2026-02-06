import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRef } from "react";
import { Label } from "../label";

describe("Label", () => {
  describe("rendering", () => {
    it("renders a label element", () => {
      render(<Label>Test Label</Label>);
      const label = screen.getByText("Test Label");
      expect(label).toBeInTheDocument();
      expect(label.tagName).toBe("LABEL");
    });

    it("renders children correctly", () => {
      render(<Label>Username</Label>);
      expect(screen.getByText("Username")).toBeInTheDocument();
    });

    it("renders with complex children", () => {
      render(
        <Label>
          <span>Required</span>
          <span className="text-red-500">*</span>
        </Label>,
      );
      expect(screen.getByText("Required")).toBeInTheDocument();
      expect(screen.getByText("*")).toBeInTheDocument();
    });

    it("renders empty label when no children provided", () => {
      render(<Label data-testid="empty-label" />);
      const label = screen.getByTestId("empty-label");
      expect(label).toBeInTheDocument();
      expect(label.textContent).toBe("");
    });

    it("applies default styling classes", () => {
      render(<Label data-testid="styled-label">Styled</Label>);
      const label = screen.getByTestId("styled-label");
      expect(label).toHaveClass("text-sm");
      expect(label).toHaveClass("font-medium");
      expect(label).toHaveClass("leading-none");
    });

    it("applies peer-disabled styling classes", () => {
      render(<Label data-testid="peer-label">Peer Styled</Label>);
      const label = screen.getByTestId("peer-label");
      expect(label).toHaveClass("peer-disabled:cursor-not-allowed");
      expect(label).toHaveClass("peer-disabled:opacity-70");
    });

    it("merges custom className with default classes", () => {
      render(
        <Label className="custom-class text-lg" data-testid="custom-label">
          Custom
        </Label>,
      );
      const label = screen.getByTestId("custom-label");
      expect(label).toHaveClass("custom-class");
      expect(label).toHaveClass("text-lg");
      expect(label).toHaveClass("font-medium");
    });

    it("has correct displayName from Radix primitive", () => {
      expect(Label.displayName).toBe("Label");
    });
  });

  describe("htmlFor association", () => {
    it("associates with input via htmlFor attribute", () => {
      render(
        <>
          <Label htmlFor="username-input">Username</Label>
          <input id="username-input" type="text" />
        </>,
      );
      const label = screen.getByText("Username");
      expect(label).toHaveAttribute("for", "username-input");
    });

    it("clicking label focuses associated input", async () => {
      const user = userEvent.setup();
      render(
        <>
          <Label htmlFor="focus-input">Click me</Label>
          <input id="focus-input" type="text" />
        </>,
      );

      const label = screen.getByText("Click me");
      await user.click(label);

      const input = screen.getByRole("textbox");
      expect(input).toHaveFocus();
    });

    it("clicking label toggles associated checkbox", async () => {
      const user = userEvent.setup();
      render(
        <>
          <Label htmlFor="toggle-checkbox">Toggle me</Label>
          <input id="toggle-checkbox" type="checkbox" />
        </>,
      );

      const checkbox = screen.getByRole("checkbox");
      expect(checkbox).not.toBeChecked();

      await user.click(screen.getByText("Toggle me"));
      expect(checkbox).toBeChecked();

      await user.click(screen.getByText("Toggle me"));
      expect(checkbox).not.toBeChecked();
    });

    it("clicking label selects associated radio button", async () => {
      const user = userEvent.setup();
      render(
        <>
          <Label htmlFor="radio-option">Option A</Label>
          <input id="radio-option" type="radio" name="options" />
        </>,
      );

      const radio = screen.getByRole("radio");
      expect(radio).not.toBeChecked();

      await user.click(screen.getByText("Option A"));
      expect(radio).toBeChecked();
    });

    it("works with getByLabelText query", () => {
      render(
        <>
          <Label htmlFor="labeled-input">Email Address</Label>
          <input id="labeled-input" type="email" />
        </>,
      );
      const input = screen.getByLabelText("Email Address");
      expect(input).toBeInTheDocument();
      expect(input).toHaveAttribute("type", "email");
    });

    it("associates with select element", async () => {
      const user = userEvent.setup();
      render(
        <>
          <Label htmlFor="country-select">Country</Label>
          <select id="country-select">
            <option value="us">United States</option>
            <option value="uk">United Kingdom</option>
          </select>
        </>,
      );

      await user.click(screen.getByText("Country"));
      const select = screen.getByRole("combobox");
      expect(select).toHaveFocus();
    });

    it("associates with textarea element", async () => {
      const user = userEvent.setup();
      render(
        <>
          <Label htmlFor="message-textarea">Message</Label>
          <textarea id="message-textarea" />
        </>,
      );

      await user.click(screen.getByText("Message"));
      const textarea = screen.getByRole("textbox");
      expect(textarea).toHaveFocus();
    });
  });

  describe("ref forwarding", () => {
    it("forwards ref to label element", () => {
      const ref = createRef<HTMLLabelElement>();
      render(<Label ref={ref}>Ref Label</Label>);

      expect(ref.current).toBeInstanceOf(HTMLLabelElement);
    });

    it("allows programmatic access to label properties via ref", () => {
      const ref = createRef<HTMLLabelElement>();
      render(
        <Label ref={ref} htmlFor="test-input">
          Test
        </Label>,
      );

      expect(ref.current?.htmlFor).toBe("test-input");
    });

    it("allows adding tabIndex for programmatic focus via ref", () => {
      const ref = createRef<HTMLLabelElement>();
      render(
        <Label ref={ref} tabIndex={-1}>
          Focusable Label
        </Label>,
      );

      ref.current?.focus();

      expect(ref.current).toHaveFocus();
    });
  });

  describe("HTML attributes", () => {
    it("passes through id attribute", () => {
      render(<Label id="label-id">ID Label</Label>);
      const label = screen.getByText("ID Label");
      expect(label).toHaveAttribute("id", "label-id");
    });

    it("passes through data-testid attribute", () => {
      render(<Label data-testid="test-label">Test</Label>);
      const label = screen.getByTestId("test-label");
      expect(label).toBeInTheDocument();
    });

    it("passes through aria-label attribute", () => {
      render(<Label aria-label="accessible label" data-testid="aria-label" />);
      const label = screen.getByTestId("aria-label");
      expect(label).toHaveAttribute("aria-label", "accessible label");
    });

    it("passes through aria-describedby attribute", () => {
      render(
        <>
          <Label aria-describedby="description">Label</Label>
          <span id="description">Additional info</span>
        </>,
      );
      const label = screen.getByText("Label");
      expect(label).toHaveAttribute("aria-describedby", "description");
    });

    it("passes through title attribute", () => {
      render(<Label title="Tooltip text">Titled Label</Label>);
      const label = screen.getByText("Titled Label");
      expect(label).toHaveAttribute("title", "Tooltip text");
    });

    it("passes through custom data attributes", () => {
      render(<Label data-custom="value">Custom Data</Label>);
      const label = screen.getByText("Custom Data");
      expect(label).toHaveAttribute("data-custom", "value");
    });
  });

  describe("event handlers", () => {
    it("calls onClick when clicked", async () => {
      const handleClick = vi.fn();
      const user = userEvent.setup();
      render(<Label onClick={handleClick}>Clickable</Label>);

      await user.click(screen.getByText("Clickable"));

      expect(handleClick).toHaveBeenCalledTimes(1);
    });

    it("calls onMouseEnter when hovered", async () => {
      const handleMouseEnter = vi.fn();
      const user = userEvent.setup();
      render(<Label onMouseEnter={handleMouseEnter}>Hoverable</Label>);

      await user.hover(screen.getByText("Hoverable"));

      expect(handleMouseEnter).toHaveBeenCalledTimes(1);
    });

    it("calls onMouseLeave when mouse leaves", async () => {
      const handleMouseLeave = vi.fn();
      const user = userEvent.setup();
      render(<Label onMouseLeave={handleMouseLeave}>Hoverable</Label>);

      const label = screen.getByText("Hoverable");
      await user.hover(label);
      await user.unhover(label);

      expect(handleMouseLeave).toHaveBeenCalledTimes(1);
    });
  });

  describe("accessibility", () => {
    it("is accessible by role", () => {
      render(<Label>Accessible Label</Label>);
      // Labels don't have a specific role, but they should be visible
      const label = screen.getByText("Accessible Label");
      expect(label).toBeVisible();
    });

    it("supports required indicator pattern", () => {
      render(
        <>
          <Label htmlFor="required-field">
            Name <span aria-hidden="true">*</span>
          </Label>
          <input id="required-field" required aria-required="true" />
        </>,
      );
      const input = screen.getByLabelText(/Name/);
      expect(input).toBeRequired();
    });

    it("supports error state association", () => {
      render(
        <>
          <Label htmlFor="error-input" id="error-label">
            Email
          </Label>
          <input
            id="error-input"
            aria-invalid="true"
            aria-describedby="error-message"
          />
          <span id="error-message">Invalid email format</span>
        </>,
      );
      const input = screen.getByLabelText("Email");
      expect(input).toHaveAttribute("aria-invalid", "true");
    });

    it("is keyboard accessible", async () => {
      const user = userEvent.setup();
      render(
        <>
          <button>Before</button>
          <Label htmlFor="kb-input" data-testid="kb-label">
            Keyboard Label
          </Label>
          <input id="kb-input" />
        </>,
      );

      // Labels are typically not in the tab order, but clicking them should work
      await user.click(screen.getByTestId("kb-label"));
      expect(screen.getByRole("textbox")).toHaveFocus();
    });
  });

  describe("peer styling integration", () => {
    it("renders with peer-disabled classes for Tailwind peer pattern", () => {
      render(
        <div>
          <input id="peer-input" className="peer" disabled />
          <Label
            htmlFor="peer-input"
            className="peer-disabled:text-gray-400"
            data-testid="peer-label"
          >
            Disabled Input Label
          </Label>
        </div>,
      );
      const label = screen.getByTestId("peer-label");
      // The default peer-disabled classes from the component
      expect(label).toHaveClass("peer-disabled:cursor-not-allowed");
      expect(label).toHaveClass("peer-disabled:opacity-70");
      // The custom peer-disabled class we added
      expect(label).toHaveClass("peer-disabled:text-gray-400");
    });
  });

  describe("form integration", () => {
    it("works within a form context", () => {
      render(
        <form>
          <Label htmlFor="form-input">Form Field</Label>
          <input id="form-input" name="field" />
        </form>,
      );
      const input = screen.getByLabelText("Form Field");
      expect(input).toHaveAttribute("name", "field");
    });

    it("works with multiple label-input pairs", () => {
      render(
        <form>
          <div>
            <Label htmlFor="first-name">First Name</Label>
            <input id="first-name" />
          </div>
          <div>
            <Label htmlFor="last-name">Last Name</Label>
            <input id="last-name" />
          </div>
        </form>,
      );
      expect(screen.getByLabelText("First Name")).toBeInTheDocument();
      expect(screen.getByLabelText("Last Name")).toBeInTheDocument();
    });

    it("properly associates with nested input", async () => {
      const user = userEvent.setup();
      render(
        <Label>
          Nested Input
          <input type="text" />
        </Label>,
      );

      const label = screen.getByText("Nested Input");
      await user.click(label);

      const input = screen.getByRole("textbox");
      expect(input).toHaveFocus();
    });
  });

  describe("className variants", () => {
    it("allows overriding default text size", () => {
      render(
        <Label className="text-lg" data-testid="large-label">
          Large Label
        </Label>,
      );
      const label = screen.getByTestId("large-label");
      expect(label).toHaveClass("text-lg");
    });

    it("allows overriding default font weight", () => {
      render(
        <Label className="font-bold" data-testid="bold-label">
          Bold Label
        </Label>,
      );
      const label = screen.getByTestId("bold-label");
      expect(label).toHaveClass("font-bold");
    });

    it("allows adding color classes", () => {
      render(
        <Label className="text-red-500" data-testid="red-label">
          Red Label
        </Label>,
      );
      const label = screen.getByTestId("red-label");
      expect(label).toHaveClass("text-red-500");
    });

    it("allows adding margin and padding", () => {
      render(
        <Label className="mb-2 px-4" data-testid="spaced-label">
          Spaced Label
        </Label>,
      );
      const label = screen.getByTestId("spaced-label");
      expect(label).toHaveClass("mb-2");
      expect(label).toHaveClass("px-4");
    });
  });
});
