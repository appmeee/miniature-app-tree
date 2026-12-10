import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRef } from "react";
import { Textarea } from "../textarea";

describe("Textarea", () => {
  describe("rendering", () => {
    it("renders a textarea element", () => {
      render(<Textarea />);
      const textarea = screen.getByRole("textbox");
      expect(textarea).toBeInTheDocument();
      expect(textarea.tagName).toBe("TEXTAREA");
    });

    it("renders with placeholder text", () => {
      render(<Textarea placeholder="Enter your message" />);
      const textarea = screen.getByPlaceholderText("Enter your message");
      expect(textarea).toBeInTheDocument();
    });

    it("renders with default value", () => {
      render(<Textarea defaultValue="default text" />);
      const textarea = screen.getByRole("textbox");
      expect(textarea).toHaveValue("default text");
    });

    it("renders with controlled value", () => {
      render(<Textarea value="controlled value" onChange={() => {}} />);
      const textarea = screen.getByRole("textbox");
      expect(textarea).toHaveValue("controlled value");
    });

    it("applies default styling classes", () => {
      render(<Textarea data-testid="styled-textarea" />);
      const textarea = screen.getByTestId("styled-textarea");
      expect(textarea).toHaveClass("flex");
      expect(textarea).toHaveClass("min-h-[80px]");
      expect(textarea).toHaveClass("w-full");
      expect(textarea).toHaveClass("rounded-md");
      expect(textarea).toHaveClass("border");
      expect(textarea).toHaveClass("px-3");
      expect(textarea).toHaveClass("py-2");
      expect(textarea).toHaveClass("text-sm");
    });

    it("merges custom className with default classes", () => {
      render(
        <Textarea className="custom-class" data-testid="custom-textarea" />,
      );
      const textarea = screen.getByTestId("custom-textarea");
      expect(textarea).toHaveClass("custom-class");
      expect(textarea).toHaveClass("flex");
      expect(textarea).toHaveClass("rounded-md");
    });

    it("has correct displayName", () => {
      expect(Textarea.displayName).toBe("Textarea");
    });

    it("renders with multiline content", () => {
      const multilineText = "Line 1\nLine 2\nLine 3";
      render(<Textarea defaultValue={multilineText} />);
      const textarea = screen.getByRole("textbox");
      expect(textarea).toHaveValue(multilineText);
    });
  });

  describe("value changes", () => {
    it("calls onChange when value changes", async () => {
      const handleChange = vi.fn();
      render(<Textarea onChange={handleChange} />);
      const textarea = screen.getByRole("textbox");

      fireEvent.change(textarea, { target: { value: "new value" } });

      expect(handleChange).toHaveBeenCalledTimes(1);
    });

    it("updates value on user input with userEvent", async () => {
      const user = userEvent.setup();
      const handleChange = vi.fn();
      render(<Textarea onChange={handleChange} />);
      const textarea = screen.getByRole("textbox");

      await user.type(textarea, "hello");

      expect(handleChange).toHaveBeenCalledTimes(5); // once per character
    });

    it("handles controlled input value updates", () => {
      const { rerender } = render(
        <Textarea value="initial" onChange={() => {}} />,
      );
      const textarea = screen.getByRole("textbox");
      expect(textarea).toHaveValue("initial");

      rerender(<Textarea value="updated" onChange={() => {}} />);
      expect(textarea).toHaveValue("updated");
    });

    it("maintains uncontrolled input state", async () => {
      const user = userEvent.setup();
      render(<Textarea defaultValue="start" />);
      const textarea = screen.getByRole("textbox");

      expect(textarea).toHaveValue("start");

      await user.clear(textarea);
      await user.type(textarea, "end");

      expect(textarea).toHaveValue("end");
    });

    it("handles multiline input", async () => {
      const user = userEvent.setup();
      render(<Textarea />);
      const textarea = screen.getByRole("textbox");

      await user.type(textarea, "Line 1{Enter}Line 2");

      expect(textarea).toHaveValue("Line 1\nLine 2");
    });

    it("handles paste events", async () => {
      const user = userEvent.setup();
      const handleChange = vi.fn();
      render(<Textarea onChange={handleChange} />);
      const textarea = screen.getByRole("textbox");

      await user.click(textarea);
      await user.paste("pasted content");

      expect(textarea).toHaveValue("pasted content");
    });
  });

  describe("disabled state", () => {
    it("renders as disabled when disabled prop is true", () => {
      render(<Textarea disabled />);
      const textarea = screen.getByRole("textbox");
      expect(textarea).toBeDisabled();
    });

    it("applies disabled styling classes", () => {
      render(<Textarea disabled data-testid="disabled-textarea" />);
      const textarea = screen.getByTestId("disabled-textarea");
      expect(textarea).toHaveClass("disabled:cursor-not-allowed");
      expect(textarea).toHaveClass("disabled:opacity-50");
    });

    it("does not allow typing when disabled", async () => {
      const user = userEvent.setup();
      const handleChange = vi.fn();
      render(<Textarea disabled onChange={handleChange} />);
      const textarea = screen.getByRole("textbox");

      await user.type(textarea, "new value");

      expect(handleChange).not.toHaveBeenCalled();
      expect(textarea).toHaveValue("");
    });

    it("cannot be focused when disabled", async () => {
      const user = userEvent.setup();
      render(<Textarea disabled data-testid="disabled-textarea" />);
      const textarea = screen.getByTestId("disabled-textarea");

      await user.click(textarea);

      expect(textarea).not.toHaveFocus();
    });

    it("renders as enabled when disabled is false", () => {
      render(<Textarea disabled={false} />);
      const textarea = screen.getByRole("textbox");
      expect(textarea).not.toBeDisabled();
    });

    it("preserves value when disabled", () => {
      render(<Textarea disabled defaultValue="preserved value" />);
      const textarea = screen.getByRole("textbox");
      expect(textarea).toHaveValue("preserved value");
    });
  });

  describe("read-only state", () => {
    it("renders as read-only when readOnly prop is true", () => {
      render(<Textarea readOnly />);
      const textarea = screen.getByRole("textbox");
      expect(textarea).toHaveAttribute("readonly");
    });

    it("preserves value when read-only", async () => {
      const user = userEvent.setup();
      render(<Textarea readOnly defaultValue="fixed value" />);
      const textarea = screen.getByRole("textbox");

      await user.type(textarea, "additional text");

      expect(textarea).toHaveValue("fixed value");
    });

    it("can be focused when read-only", async () => {
      const user = userEvent.setup();
      render(<Textarea readOnly data-testid="readonly-textarea" />);
      const textarea = screen.getByTestId("readonly-textarea");

      await user.click(textarea);

      expect(textarea).toHaveFocus();
    });
  });

  describe("ref forwarding", () => {
    it("forwards ref to textarea element", () => {
      const ref = createRef<HTMLTextAreaElement>();
      render(<Textarea ref={ref} />);

      expect(ref.current).toBeInstanceOf(HTMLTextAreaElement);
    });

    it("allows programmatic focus via ref", () => {
      const ref = createRef<HTMLTextAreaElement>();
      render(<Textarea ref={ref} />);

      ref.current?.focus();

      expect(ref.current).toHaveFocus();
    });

    it("allows programmatic value access via ref", () => {
      const ref = createRef<HTMLTextAreaElement>();
      render(<Textarea ref={ref} defaultValue="test value" />);

      expect(ref.current?.value).toBe("test value");
    });

    it("allows programmatic value setting via ref", () => {
      const ref = createRef<HTMLTextAreaElement>();
      render(<Textarea ref={ref} />);

      if (ref.current) {
        ref.current.value = "programmatic value";
      }

      expect(ref.current?.value).toBe("programmatic value");
    });

    it("allows programmatic selection via ref", () => {
      const ref = createRef<HTMLTextAreaElement>();
      render(<Textarea ref={ref} defaultValue="select me" />);

      ref.current?.focus();
      ref.current?.select();

      expect(ref.current?.selectionStart).toBe(0);
      expect(ref.current?.selectionEnd).toBe(9);
    });
  });

  describe("event handlers", () => {
    it("calls onFocus when focused", async () => {
      const handleFocus = vi.fn();
      const user = userEvent.setup();
      render(<Textarea onFocus={handleFocus} />);
      const textarea = screen.getByRole("textbox");

      await user.click(textarea);

      expect(handleFocus).toHaveBeenCalledTimes(1);
    });

    it("calls onBlur when blurred", async () => {
      const handleBlur = vi.fn();
      const user = userEvent.setup();
      render(<Textarea onBlur={handleBlur} />);
      const textarea = screen.getByRole("textbox");

      await user.click(textarea);
      await user.tab();

      expect(handleBlur).toHaveBeenCalledTimes(1);
    });

    it("calls onKeyDown on key press", async () => {
      const handleKeyDown = vi.fn();
      const user = userEvent.setup();
      render(<Textarea onKeyDown={handleKeyDown} />);
      const textarea = screen.getByRole("textbox");

      await user.click(textarea);
      await user.keyboard("{Enter}");

      expect(handleKeyDown).toHaveBeenCalled();
    });

    it("calls onKeyUp on key release", async () => {
      const handleKeyUp = vi.fn();
      const user = userEvent.setup();
      render(<Textarea onKeyUp={handleKeyUp} />);
      const textarea = screen.getByRole("textbox");

      await user.click(textarea);
      await user.keyboard("a");

      expect(handleKeyUp).toHaveBeenCalled();
    });

    it("calls onInput on input events", async () => {
      const handleInput = vi.fn();
      const user = userEvent.setup();
      render(<Textarea onInput={handleInput} />);
      const textarea = screen.getByRole("textbox");

      await user.type(textarea, "x");

      expect(handleInput).toHaveBeenCalled();
    });
  });

  describe("HTML attributes", () => {
    it("passes through id attribute", () => {
      render(<Textarea id="my-textarea" />);
      const textarea = screen.getByRole("textbox");
      expect(textarea).toHaveAttribute("id", "my-textarea");
    });

    it("passes through name attribute", () => {
      render(<Textarea name="message" />);
      const textarea = screen.getByRole("textbox");
      expect(textarea).toHaveAttribute("name", "message");
    });

    it("passes through required attribute", () => {
      render(<Textarea required />);
      const textarea = screen.getByRole("textbox");
      expect(textarea).toBeRequired();
    });

    it("passes through aria-label attribute", () => {
      render(<Textarea aria-label="Message input" />);
      const textarea = screen.getByLabelText("Message input");
      expect(textarea).toBeInTheDocument();
    });

    it("passes through aria-describedby attribute", () => {
      render(
        <>
          <Textarea aria-describedby="helper-text" />
          <span id="helper-text">Enter your message</span>
        </>,
      );
      const textarea = screen.getByRole("textbox");
      expect(textarea).toHaveAttribute("aria-describedby", "helper-text");
    });

    it("passes through maxLength attribute", () => {
      render(<Textarea maxLength={500} />);
      const textarea = screen.getByRole("textbox");
      expect(textarea).toHaveAttribute("maxLength", "500");
    });

    it("passes through minLength attribute", () => {
      render(<Textarea minLength={10} />);
      const textarea = screen.getByRole("textbox");
      expect(textarea).toHaveAttribute("minLength", "10");
    });

    it("passes through rows attribute", () => {
      render(<Textarea rows={5} />);
      const textarea = screen.getByRole("textbox");
      expect(textarea).toHaveAttribute("rows", "5");
    });

    it("passes through cols attribute", () => {
      render(<Textarea cols={50} />);
      const textarea = screen.getByRole("textbox");
      expect(textarea).toHaveAttribute("cols", "50");
    });

    it("passes through autoComplete attribute", () => {
      render(<Textarea autoComplete="off" />);
      const textarea = screen.getByRole("textbox");
      expect(textarea).toHaveAttribute("autoComplete", "off");
    });

    it("passes through autoFocus attribute", () => {
      render(<Textarea autoFocus />);
      const textarea = screen.getByRole("textbox");
      expect(textarea).toHaveFocus();
    });

    it("passes through data-testid attribute", () => {
      render(<Textarea data-testid="test-textarea" />);
      const textarea = screen.getByTestId("test-textarea");
      expect(textarea).toBeInTheDocument();
    });

    it("passes through wrap attribute", () => {
      render(<Textarea wrap="hard" data-testid="wrap-textarea" />);
      const textarea = screen.getByTestId("wrap-textarea");
      expect(textarea).toHaveAttribute("wrap", "hard");
    });

    it("passes through spellCheck attribute", () => {
      render(<Textarea spellCheck={false} data-testid="spell-textarea" />);
      const textarea = screen.getByTestId("spell-textarea");
      expect(textarea).toHaveAttribute("spellcheck", "false");
    });
  });

  describe("focus styling", () => {
    it("has focus-visible ring styles", () => {
      render(<Textarea data-testid="focus-textarea" />);
      const textarea = screen.getByTestId("focus-textarea");
      expect(textarea).toHaveClass("focus-visible:outline-none");
      expect(textarea).toHaveClass("focus-visible:ring-2");
      expect(textarea).toHaveClass("focus-visible:ring-ring");
      expect(textarea).toHaveClass("focus-visible:ring-offset-2");
      expect(textarea).toHaveClass("focus-visible:ring-offset-background");
    });
  });

  describe("placeholder styling", () => {
    it("has placeholder color style", () => {
      render(
        <Textarea
          placeholder="Placeholder text"
          data-testid="placeholder-textarea"
        />,
      );
      const textarea = screen.getByTestId("placeholder-textarea");
      expect(textarea).toHaveClass("placeholder:text-muted-foreground");
    });
  });

  describe("accessibility", () => {
    it("can be associated with a label via htmlFor", () => {
      render(
        <>
          <label htmlFor="labeled-textarea">Label</label>
          <Textarea id="labeled-textarea" />
        </>,
      );
      const textarea = screen.getByLabelText("Label");
      expect(textarea).toBeInTheDocument();
    });

    it("supports aria-invalid for error states", () => {
      render(<Textarea aria-invalid="true" />);
      const textarea = screen.getByRole("textbox");
      expect(textarea).toHaveAttribute("aria-invalid", "true");
    });

    it("is focusable via keyboard", async () => {
      const user = userEvent.setup();
      render(
        <>
          <button>First</button>
          <Textarea data-testid="keyboard-textarea" />
        </>,
      );

      await user.tab();
      await user.tab();

      const textarea = screen.getByTestId("keyboard-textarea");
      expect(textarea).toHaveFocus();
    });

    it("supports aria-required", () => {
      render(<Textarea aria-required="true" />);
      const textarea = screen.getByRole("textbox");
      expect(textarea).toHaveAttribute("aria-required", "true");
    });

    it("supports aria-readonly", () => {
      render(<Textarea aria-readonly="true" />);
      const textarea = screen.getByRole("textbox");
      expect(textarea).toHaveAttribute("aria-readonly", "true");
    });
  });

  describe("textarea-specific features", () => {
    it("respects maxLength by preventing further input", async () => {
      const user = userEvent.setup();
      render(<Textarea maxLength={5} />);
      const textarea = screen.getByRole("textbox");

      await user.type(textarea, "abcdefgh");

      expect(textarea).toHaveValue("abcde");
    });

    it("handles line breaks correctly", async () => {
      const user = userEvent.setup();
      render(<Textarea />);
      const textarea = screen.getByRole("textbox");

      await user.type(textarea, "a{Enter}b{Enter}c");

      expect(textarea).toHaveValue("a\nb\nc");
    });

    it("supports resize via CSS class override", () => {
      render(
        <Textarea className="resize-none" data-testid="no-resize-textarea" />,
      );
      const textarea = screen.getByTestId("no-resize-textarea");
      expect(textarea).toHaveClass("resize-none");
    });

    it("supports resize-y via CSS class override", () => {
      render(<Textarea className="resize-y" data-testid="resize-y-textarea" />);
      const textarea = screen.getByTestId("resize-y-textarea");
      expect(textarea).toHaveClass("resize-y");
    });
  });

  describe("form integration", () => {
    it("works within a form element", () => {
      render(
        <form data-testid="form">
          <Textarea name="message" defaultValue="form value" />
        </form>,
      );
      const textarea = screen.getByRole("textbox");
      expect(textarea).toHaveValue("form value");
    });

    it("is included in FormData", () => {
      const form = document.createElement("form");
      const { container } = render(
        <Textarea name="message" defaultValue="test message" />,
        { container: document.body.appendChild(form) },
      );
      const formData = new FormData(container as HTMLFormElement);
      expect(formData.get("message")).toBe("test message");
    });

    it("supports form attribute for external form", () => {
      render(<Textarea form="external-form" data-testid="external-textarea" />);
      const textarea = screen.getByTestId("external-textarea");
      expect(textarea).toHaveAttribute("form", "external-form");
    });
  });

  describe("edge cases", () => {
    it("handles empty string value", () => {
      render(<Textarea value="" onChange={() => {}} />);
      const textarea = screen.getByRole("textbox");
      expect(textarea).toHaveValue("");
    });

    it("handles whitespace-only value", () => {
      render(<Textarea defaultValue="   " />);
      const textarea = screen.getByRole("textbox");
      expect(textarea).toHaveValue("   ");
    });

    it("handles special characters", () => {
      const specialChars = '<script>alert("xss")</script>';
      render(<Textarea defaultValue={specialChars} />);
      const textarea = screen.getByRole("textbox");
      expect(textarea).toHaveValue(specialChars);
    });

    it("handles unicode characters", () => {
      const unicode = "Hello \u{1F600} World \u{1F389}";
      render(<Textarea defaultValue={unicode} />);
      const textarea = screen.getByRole("textbox");
      expect(textarea).toHaveValue(unicode);
    });

    it("handles very long text", () => {
      const longText = "a".repeat(10000);
      render(<Textarea defaultValue={longText} />);
      const textarea = screen.getByRole("textbox");
      expect(textarea).toHaveValue(longText);
    });

    it("handles rapid value changes", async () => {
      const handleChange = vi.fn();
      const { rerender } = render(
        <Textarea value="1" onChange={handleChange} />,
      );

      for (let i = 2; i <= 10; i++) {
        rerender(<Textarea value={String(i)} onChange={handleChange} />);
      }

      const textarea = screen.getByRole("textbox");
      expect(textarea).toHaveValue("10");
    });
  });
});
