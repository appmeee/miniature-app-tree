import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRef } from "react";
import { Input } from "../input";

describe("Input", () => {
  describe("rendering", () => {
    it("renders an input element", () => {
      render(<Input />);
      const input = screen.getByRole("textbox");
      expect(input).toBeInTheDocument();
      expect(input.tagName).toBe("INPUT");
    });

    it("renders with type attribute when explicitly provided", () => {
      render(<Input type="text" />);
      const input = screen.getByRole("textbox");
      expect(input).toHaveAttribute("type", "text");
    });

    it("defaults to textbox role when no type specified", () => {
      render(<Input />);
      const input = screen.getByRole("textbox");
      expect(input).toBeInTheDocument();
    });

    it("renders with placeholder text", () => {
      render(<Input placeholder="Enter your name" />);
      const input = screen.getByPlaceholderText("Enter your name");
      expect(input).toBeInTheDocument();
    });

    it("renders with default value", () => {
      render(<Input defaultValue="default text" />);
      const input = screen.getByRole("textbox");
      expect(input).toHaveValue("default text");
    });

    it("renders with controlled value", () => {
      render(<Input value="controlled value" onChange={() => {}} />);
      const input = screen.getByRole("textbox");
      expect(input).toHaveValue("controlled value");
    });

    it("applies default styling classes", () => {
      render(<Input data-testid="styled-input" />);
      const input = screen.getByTestId("styled-input");
      expect(input).toHaveClass("flex");
      expect(input).toHaveClass("h-10");
      expect(input).toHaveClass("w-full");
      expect(input).toHaveClass("rounded-md");
      expect(input).toHaveClass("border");
      expect(input).toHaveClass("px-3");
      expect(input).toHaveClass("py-2");
      expect(input).toHaveClass("text-sm");
    });

    it("merges custom className with default classes", () => {
      render(<Input className="custom-class" data-testid="custom-input" />);
      const input = screen.getByTestId("custom-input");
      expect(input).toHaveClass("custom-class");
      expect(input).toHaveClass("flex");
      expect(input).toHaveClass("rounded-md");
    });

    it("has correct displayName", () => {
      expect(Input.displayName).toBe("Input");
    });
  });

  describe("input types", () => {
    it("renders as text type", () => {
      render(<Input type="text" />);
      const input = screen.getByRole("textbox");
      expect(input).toHaveAttribute("type", "text");
    });

    it("renders as email type", () => {
      render(<Input type="email" data-testid="email-input" />);
      const input = screen.getByTestId("email-input");
      expect(input).toHaveAttribute("type", "email");
    });

    it("renders as password type", () => {
      render(<Input type="password" data-testid="password-input" />);
      const input = screen.getByTestId("password-input");
      expect(input).toHaveAttribute("type", "password");
    });

    it("renders as number type", () => {
      render(<Input type="number" role="spinbutton" />);
      const input = screen.getByRole("spinbutton");
      expect(input).toHaveAttribute("type", "number");
    });

    it("renders as search type", () => {
      render(<Input type="search" />);
      const input = screen.getByRole("searchbox");
      expect(input).toHaveAttribute("type", "search");
    });

    it("renders as tel type", () => {
      render(<Input type="tel" data-testid="tel-input" />);
      const input = screen.getByTestId("tel-input");
      expect(input).toHaveAttribute("type", "tel");
    });

    it("renders as url type", () => {
      render(<Input type="url" data-testid="url-input" />);
      const input = screen.getByTestId("url-input");
      expect(input).toHaveAttribute("type", "url");
    });

    it("renders as file type with file-specific styles", () => {
      render(<Input type="file" data-testid="file-input" />);
      const input = screen.getByTestId("file-input");
      expect(input).toHaveAttribute("type", "file");
      expect(input).toHaveClass("file:border-0");
      expect(input).toHaveClass("file:bg-transparent");
    });
  });

  describe("value changes", () => {
    it("calls onChange when value changes", async () => {
      const handleChange = vi.fn();
      render(<Input onChange={handleChange} />);
      const input = screen.getByRole("textbox");

      fireEvent.change(input, { target: { value: "new value" } });

      expect(handleChange).toHaveBeenCalledTimes(1);
    });

    it("updates value on user input with userEvent", async () => {
      const user = userEvent.setup();
      const handleChange = vi.fn();
      render(<Input onChange={handleChange} />);
      const input = screen.getByRole("textbox");

      await user.type(input, "hello");

      expect(handleChange).toHaveBeenCalledTimes(5); // once per character
    });

    it("handles controlled input value updates", () => {
      const { rerender } = render(
        <Input value="initial" onChange={() => {}} />,
      );
      const input = screen.getByRole("textbox");
      expect(input).toHaveValue("initial");

      rerender(<Input value="updated" onChange={() => {}} />);
      expect(input).toHaveValue("updated");
    });

    it("maintains uncontrolled input state", async () => {
      const user = userEvent.setup();
      render(<Input defaultValue="start" />);
      const input = screen.getByRole("textbox");

      expect(input).toHaveValue("start");

      await user.clear(input);
      await user.type(input, "end");

      expect(input).toHaveValue("end");
    });
  });

  describe("disabled state", () => {
    it("renders as disabled when disabled prop is true", () => {
      render(<Input disabled />);
      const input = screen.getByRole("textbox");
      expect(input).toBeDisabled();
    });

    it("applies disabled styling classes", () => {
      render(<Input disabled data-testid="disabled-input" />);
      const input = screen.getByTestId("disabled-input");
      expect(input).toHaveClass("disabled:cursor-not-allowed");
      expect(input).toHaveClass("disabled:opacity-50");
    });

    it("does not allow typing when disabled", async () => {
      const user = userEvent.setup();
      const handleChange = vi.fn();
      render(<Input disabled onChange={handleChange} />);
      const input = screen.getByRole("textbox");

      await user.type(input, "new value");

      expect(handleChange).not.toHaveBeenCalled();
      expect(input).toHaveValue("");
    });

    it("cannot be focused when disabled", async () => {
      const user = userEvent.setup();
      render(<Input disabled data-testid="disabled-input" />);
      const input = screen.getByTestId("disabled-input");

      await user.click(input);

      expect(input).not.toHaveFocus();
    });

    it("renders as enabled when disabled is false", () => {
      render(<Input disabled={false} />);
      const input = screen.getByRole("textbox");
      expect(input).not.toBeDisabled();
    });
  });

  describe("read-only state", () => {
    it("renders as read-only when readOnly prop is true", () => {
      render(<Input readOnly />);
      const input = screen.getByRole("textbox");
      expect(input).toHaveAttribute("readonly");
    });

    it("preserves value when read-only", async () => {
      const user = userEvent.setup();
      render(<Input readOnly defaultValue="fixed value" />);
      const input = screen.getByRole("textbox");

      await user.type(input, "additional text");

      expect(input).toHaveValue("fixed value");
    });
  });

  describe("ref forwarding", () => {
    it("forwards ref to input element", () => {
      const ref = createRef<HTMLInputElement>();
      render(<Input ref={ref} />);

      expect(ref.current).toBeInstanceOf(HTMLInputElement);
    });

    it("allows programmatic focus via ref", () => {
      const ref = createRef<HTMLInputElement>();
      render(<Input ref={ref} />);

      ref.current?.focus();

      expect(ref.current).toHaveFocus();
    });

    it("allows programmatic value access via ref", () => {
      const ref = createRef<HTMLInputElement>();
      render(<Input ref={ref} defaultValue="test value" />);

      expect(ref.current?.value).toBe("test value");
    });

    it("allows programmatic value setting via ref", () => {
      const ref = createRef<HTMLInputElement>();
      render(<Input ref={ref} />);

      if (ref.current) {
        ref.current.value = "programmatic value";
      }

      expect(ref.current?.value).toBe("programmatic value");
    });
  });

  describe("event handlers", () => {
    it("calls onFocus when focused", async () => {
      const handleFocus = vi.fn();
      const user = userEvent.setup();
      render(<Input onFocus={handleFocus} />);
      const input = screen.getByRole("textbox");

      await user.click(input);

      expect(handleFocus).toHaveBeenCalledTimes(1);
    });

    it("calls onBlur when blurred", async () => {
      const handleBlur = vi.fn();
      const user = userEvent.setup();
      render(<Input onBlur={handleBlur} />);
      const input = screen.getByRole("textbox");

      await user.click(input);
      await user.tab();

      expect(handleBlur).toHaveBeenCalledTimes(1);
    });

    it("calls onKeyDown on key press", async () => {
      const handleKeyDown = vi.fn();
      const user = userEvent.setup();
      render(<Input onKeyDown={handleKeyDown} />);
      const input = screen.getByRole("textbox");

      await user.click(input);
      await user.keyboard("{Enter}");

      expect(handleKeyDown).toHaveBeenCalled();
    });

    it("calls onKeyUp on key release", async () => {
      const handleKeyUp = vi.fn();
      const user = userEvent.setup();
      render(<Input onKeyUp={handleKeyUp} />);
      const input = screen.getByRole("textbox");

      await user.click(input);
      await user.keyboard("a");

      expect(handleKeyUp).toHaveBeenCalled();
    });
  });

  describe("HTML attributes", () => {
    it("passes through id attribute", () => {
      render(<Input id="my-input" />);
      const input = screen.getByRole("textbox");
      expect(input).toHaveAttribute("id", "my-input");
    });

    it("passes through name attribute", () => {
      render(<Input name="username" />);
      const input = screen.getByRole("textbox");
      expect(input).toHaveAttribute("name", "username");
    });

    it("passes through required attribute", () => {
      render(<Input required />);
      const input = screen.getByRole("textbox");
      expect(input).toBeRequired();
    });

    it("passes through aria-label attribute", () => {
      render(<Input aria-label="Search input" />);
      const input = screen.getByLabelText("Search input");
      expect(input).toBeInTheDocument();
    });

    it("passes through aria-describedby attribute", () => {
      render(
        <>
          <Input aria-describedby="helper-text" />
          <span id="helper-text">Enter your email</span>
        </>,
      );
      const input = screen.getByRole("textbox");
      expect(input).toHaveAttribute("aria-describedby", "helper-text");
    });

    it("passes through maxLength attribute", () => {
      render(<Input maxLength={10} />);
      const input = screen.getByRole("textbox");
      expect(input).toHaveAttribute("maxLength", "10");
    });

    it("passes through minLength attribute", () => {
      render(<Input minLength={5} />);
      const input = screen.getByRole("textbox");
      expect(input).toHaveAttribute("minLength", "5");
    });

    it("passes through pattern attribute", () => {
      render(<Input pattern="[A-Za-z]+" />);
      const input = screen.getByRole("textbox");
      expect(input).toHaveAttribute("pattern", "[A-Za-z]+");
    });

    it("passes through autoComplete attribute", () => {
      render(<Input autoComplete="email" />);
      const input = screen.getByRole("textbox");
      expect(input).toHaveAttribute("autoComplete", "email");
    });

    it("passes through autoFocus attribute", () => {
      render(<Input autoFocus />);
      const input = screen.getByRole("textbox");
      expect(input).toHaveFocus();
    });

    it("passes through data-testid attribute", () => {
      render(<Input data-testid="test-input" />);
      const input = screen.getByTestId("test-input");
      expect(input).toBeInTheDocument();
    });
  });

  describe("focus styling", () => {
    it("has focus-visible ring styles", () => {
      render(<Input data-testid="focus-input" />);
      const input = screen.getByTestId("focus-input");
      expect(input).toHaveClass("focus-visible:outline-none");
      expect(input).toHaveClass("focus-visible:ring-2");
      expect(input).toHaveClass("focus-visible:ring-ring");
      expect(input).toHaveClass("focus-visible:ring-offset-2");
      expect(input).toHaveClass("focus-visible:ring-offset-background");
    });
  });

  describe("placeholder styling", () => {
    it("has placeholder color style", () => {
      render(
        <Input
          placeholder="Placeholder text"
          data-testid="placeholder-input"
        />,
      );
      const input = screen.getByTestId("placeholder-input");
      expect(input).toHaveClass("placeholder:text-muted-foreground");
    });
  });

  describe("accessibility", () => {
    it("can be associated with a label via htmlFor", () => {
      render(
        <>
          <label htmlFor="labeled-input">Label</label>
          <Input id="labeled-input" />
        </>,
      );
      const input = screen.getByLabelText("Label");
      expect(input).toBeInTheDocument();
    });

    it("supports aria-invalid for error states", () => {
      render(<Input aria-invalid="true" />);
      const input = screen.getByRole("textbox");
      expect(input).toHaveAttribute("aria-invalid", "true");
    });

    it("is focusable via keyboard", async () => {
      const user = userEvent.setup();
      render(
        <>
          <button>First</button>
          <Input data-testid="keyboard-input" />
        </>,
      );

      await user.tab();
      await user.tab();

      const input = screen.getByTestId("keyboard-input");
      expect(input).toHaveFocus();
    });
  });

  describe("number input specifics", () => {
    it("accepts min and max attributes for number type", () => {
      render(<Input type="number" min={0} max={100} role="spinbutton" />);
      const input = screen.getByRole("spinbutton");
      expect(input).toHaveAttribute("min", "0");
      expect(input).toHaveAttribute("max", "100");
    });

    it("accepts step attribute for number type", () => {
      render(<Input type="number" step={0.5} role="spinbutton" />);
      const input = screen.getByRole("spinbutton");
      expect(input).toHaveAttribute("step", "0.5");
    });
  });
});
