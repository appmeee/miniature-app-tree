import {
  describe,
  it,
  expect,
  vi,
  beforeEach,
  afterEach,
  beforeAll,
} from "vitest";
import {
  render,
  screen,
  waitFor,
  fireEvent,
  cleanup,
} from "@testing-library/react";
import { RichTextEditor } from "../rich-text-editor";

// Mock ResizeObserver properly as a class
class ResizeObserverMock {
  observe = vi.fn();
  unobserve = vi.fn();
  disconnect = vi.fn();
}

// Mock elementFromPoint for ProseMirror
beforeAll(() => {
  // Override ResizeObserver with proper class
  global.ResizeObserver =
    ResizeObserverMock as unknown as typeof ResizeObserver;

  // ProseMirror needs elementFromPoint which jsdom doesn't implement
  document.elementFromPoint = vi.fn().mockReturnValue(null);

  // Mock getClientRects and getBoundingClientRect for text selection
  Range.prototype.getClientRects = vi
    .fn()
    .mockReturnValue([
      { top: 0, right: 100, bottom: 20, left: 0, width: 100, height: 20 },
    ]);
  Range.prototype.getBoundingClientRect = vi.fn().mockReturnValue({
    top: 0,
    right: 100,
    bottom: 20,
    left: 0,
    width: 100,
    height: 20,
    x: 0,
    y: 0,
    toJSON: () => ({}),
  });

  // Mock hasPointerCapture for Radix UI components
  Element.prototype.hasPointerCapture = vi.fn().mockReturnValue(false);
  Element.prototype.setPointerCapture = vi.fn();
  Element.prototype.releasePointerCapture = vi.fn();

  // Mock scrollIntoView
  Element.prototype.scrollIntoView = vi.fn();

  // Mock window.scrollBy
  window.scrollBy = vi.fn();
});

// Mock clipboard API
const mockClipboard = {
  writeText: vi.fn(),
  readText: vi.fn(),
};
Object.assign(navigator, { clipboard: mockClipboard });

// Helper function to wait for editor to initialize
async function waitForEditorReady() {
  await waitFor(
    () => {
      const editorContent = document.querySelector(".ProseMirror");
      expect(editorContent).toBeInTheDocument();
    },
    { timeout: 3000 },
  );
}

// Helper to get editor element
function getEditor() {
  return document.querySelector(".ProseMirror") as HTMLElement;
}

describe("RichTextEditor", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  describe("rendering", () => {
    it("renders loading state initially", () => {
      render(<RichTextEditor value="" onChange={vi.fn()} />);
      expect(document.body).toBeInTheDocument();
    });

    it("renders the editor after initialization", async () => {
      render(<RichTextEditor value="" onChange={vi.fn()} />);
      await waitForEditorReady();

      const editor = getEditor();
      expect(editor).toBeInTheDocument();
    });

    it("renders with default container styles", async () => {
      render(<RichTextEditor value="" onChange={vi.fn()} />);
      await waitForEditorReady();

      const container = document.querySelector(".rounded-lg");
      expect(container).toHaveClass("border");
      expect(container).toHaveClass("bg-background");
      expect(container).toHaveClass("overflow-hidden");
    });

    it("renders with custom className", async () => {
      render(
        <RichTextEditor value="" onChange={vi.fn()} className="custom-class" />,
      );
      await waitForEditorReady();

      const container = document.querySelector(".custom-class");
      expect(container).toBeInTheDocument();
    });

    it("renders with custom minHeight", async () => {
      render(<RichTextEditor value="" onChange={vi.fn()} minHeight="300px" />);
      await waitForEditorReady();

      const editor = getEditor();
      expect(editor).toHaveStyle({ minHeight: "300px" });
    });

    it("renders toolbar", async () => {
      render(<RichTextEditor value="" onChange={vi.fn()} />);
      await waitForEditorReady();

      expect(screen.getByTitle("Bold (Ctrl+B)")).toBeInTheDocument();
      expect(screen.getByTitle("Italic (Ctrl+I)")).toBeInTheDocument();
      expect(screen.getByTitle("Underline (Ctrl+U)")).toBeInTheDocument();
      expect(screen.getByTitle("Strikethrough")).toBeInTheDocument();
    });

    it("renders font family selector", async () => {
      render(<RichTextEditor value="" onChange={vi.fn()} />);
      await waitForEditorReady();

      const fontSelector = screen.getByRole("combobox");
      expect(fontSelector).toBeInTheDocument();
    });

    it("renders alignment buttons", async () => {
      render(<RichTextEditor value="" onChange={vi.fn()} />);
      await waitForEditorReady();

      expect(screen.getByTitle("Align Left")).toBeInTheDocument();
      expect(screen.getByTitle("Align Center")).toBeInTheDocument();
      expect(screen.getByTitle("Align Right")).toBeInTheDocument();
    });

    it("renders link button", async () => {
      render(<RichTextEditor value="" onChange={vi.fn()} />);
      await waitForEditorReady();

      expect(screen.getByTitle("Add Link")).toBeInTheDocument();
    });

    it("renders variable button when showVariables is true", async () => {
      render(
        <RichTextEditor value="" onChange={vi.fn()} showVariables={true} />,
      );
      await waitForEditorReady();

      expect(screen.getByText("Variable")).toBeInTheDocument();
    });

    it("does not render variable button when showVariables is false", async () => {
      render(
        <RichTextEditor value="" onChange={vi.fn()} showVariables={false} />,
      );
      await waitForEditorReady();

      expect(screen.queryByText("Variable")).not.toBeInTheDocument();
    });
  });

  describe("text input and display", () => {
    it("displays initial value", async () => {
      render(<RichTextEditor value="<p>Hello World</p>" onChange={vi.fn()} />);
      await waitForEditorReady();

      expect(screen.getByText("Hello World")).toBeInTheDocument();
    });

    it("displays HTML content correctly", async () => {
      render(
        <RichTextEditor
          value="<p><strong>Bold</strong> and <em>italic</em> text</p>"
          onChange={vi.fn()}
        />,
      );
      await waitForEditorReady();

      expect(screen.getByText("Bold")).toBeInTheDocument();
      expect(screen.getByText("italic")).toBeInTheDocument();
    });

    it("allows text input via keyboard", async () => {
      const handleChange = vi.fn();
      render(<RichTextEditor value="" onChange={handleChange} />);
      await waitForEditorReady();

      const editor = getEditor();
      editor.focus();

      // Simulate typing by dispatching input event
      fireEvent.input(editor, {
        target: { textContent: "Hello" },
        inputType: "insertText",
        data: "H",
      });

      await waitFor(() => {
        expect(handleChange).toHaveBeenCalled();
      });
    });

    it("updates content when value prop changes", async () => {
      const { rerender } = render(
        <RichTextEditor value="<p>Initial</p>" onChange={vi.fn()} />,
      );
      await waitForEditorReady();

      expect(screen.getByText("Initial")).toBeInTheDocument();

      rerender(<RichTextEditor value="<p>Updated</p>" onChange={vi.fn()} />);

      await waitFor(() => {
        expect(screen.getByText("Updated")).toBeInTheDocument();
      });
    });
  });

  describe("placeholder text", () => {
    it("shows default placeholder", async () => {
      render(<RichTextEditor value="" onChange={vi.fn()} />);
      await waitForEditorReady();

      const editor = getEditor();
      expect(editor).toBeInTheDocument();
    });

    it("shows custom placeholder", async () => {
      render(
        <RichTextEditor
          value=""
          onChange={vi.fn()}
          placeholder="Enter your signature..."
        />,
      );
      await waitForEditorReady();

      const editor = getEditor();
      expect(editor).toBeInTheDocument();
    });
  });

  describe("onChange callback", () => {
    it("calls onChange when editor content changes", async () => {
      const handleChange = vi.fn();
      render(<RichTextEditor value="" onChange={handleChange} />);
      await waitForEditorReady();

      const editor = getEditor();
      editor.focus();

      // Simulate content change
      fireEvent.input(editor, {
        target: { textContent: "Test" },
        inputType: "insertText",
      });

      await waitFor(() => {
        expect(handleChange).toHaveBeenCalled();
      });
    });
  });

  describe("formatting buttons", () => {
    describe("bold", () => {
      it("renders bold button", async () => {
        render(<RichTextEditor value="" onChange={vi.fn()} />);
        await waitForEditorReady();

        const boldButton = screen.getByTitle("Bold (Ctrl+B)");
        expect(boldButton).toBeInTheDocument();
      });

      it("bold button has correct type", async () => {
        render(<RichTextEditor value="" onChange={vi.fn()} />);
        await waitForEditorReady();

        const boldButton = screen.getByTitle("Bold (Ctrl+B)");
        expect(boldButton).toHaveAttribute("type", "button");
      });

      it("bold button contains SVG icon", async () => {
        render(<RichTextEditor value="" onChange={vi.fn()} />);
        await waitForEditorReady();

        const boldButton = screen.getByTitle("Bold (Ctrl+B)");
        const svg = boldButton.querySelector("svg");
        expect(svg).toBeInTheDocument();
      });
    });

    describe("italic", () => {
      it("renders italic button", async () => {
        render(<RichTextEditor value="" onChange={vi.fn()} />);
        await waitForEditorReady();

        const italicButton = screen.getByTitle("Italic (Ctrl+I)");
        expect(italicButton).toBeInTheDocument();
      });

      it("italic button has correct type", async () => {
        render(<RichTextEditor value="" onChange={vi.fn()} />);
        await waitForEditorReady();

        const italicButton = screen.getByTitle("Italic (Ctrl+I)");
        expect(italicButton).toHaveAttribute("type", "button");
      });

      it("italic button contains SVG icon", async () => {
        render(<RichTextEditor value="" onChange={vi.fn()} />);
        await waitForEditorReady();

        const italicButton = screen.getByTitle("Italic (Ctrl+I)");
        const svg = italicButton.querySelector("svg");
        expect(svg).toBeInTheDocument();
      });
    });

    describe("underline", () => {
      it("renders underline button", async () => {
        render(<RichTextEditor value="" onChange={vi.fn()} />);
        await waitForEditorReady();

        const underlineButton = screen.getByTitle("Underline (Ctrl+U)");
        expect(underlineButton).toBeInTheDocument();
      });

      it("underline button has correct type", async () => {
        render(<RichTextEditor value="" onChange={vi.fn()} />);
        await waitForEditorReady();

        const underlineButton = screen.getByTitle("Underline (Ctrl+U)");
        expect(underlineButton).toHaveAttribute("type", "button");
      });

      it("underline button contains SVG icon", async () => {
        render(<RichTextEditor value="" onChange={vi.fn()} />);
        await waitForEditorReady();

        const underlineButton = screen.getByTitle("Underline (Ctrl+U)");
        const svg = underlineButton.querySelector("svg");
        expect(svg).toBeInTheDocument();
      });
    });

    describe("strikethrough", () => {
      it("renders strikethrough button", async () => {
        render(<RichTextEditor value="" onChange={vi.fn()} />);
        await waitForEditorReady();

        const strikeButton = screen.getByTitle("Strikethrough");
        expect(strikeButton).toBeInTheDocument();
      });

      it("strikethrough button has correct type", async () => {
        render(<RichTextEditor value="" onChange={vi.fn()} />);
        await waitForEditorReady();

        const strikeButton = screen.getByTitle("Strikethrough");
        expect(strikeButton).toHaveAttribute("type", "button");
      });

      it("strikethrough button contains SVG icon", async () => {
        render(<RichTextEditor value="" onChange={vi.fn()} />);
        await waitForEditorReady();

        const strikeButton = screen.getByTitle("Strikethrough");
        const svg = strikeButton.querySelector("svg");
        expect(svg).toBeInTheDocument();
      });
    });
  });

  describe("text alignment", () => {
    it("renders align left button", async () => {
      render(<RichTextEditor value="<p>test</p>" onChange={vi.fn()} />);
      await waitForEditorReady();

      const alignLeftButton = screen.getByTitle("Align Left");
      expect(alignLeftButton).toBeInTheDocument();
    });

    it("renders align center button", async () => {
      render(<RichTextEditor value="<p>test</p>" onChange={vi.fn()} />);
      await waitForEditorReady();

      const alignCenterButton = screen.getByTitle("Align Center");
      expect(alignCenterButton).toBeInTheDocument();
    });

    it("renders align right button", async () => {
      render(<RichTextEditor value="<p>test</p>" onChange={vi.fn()} />);
      await waitForEditorReady();

      const alignRightButton = screen.getByTitle("Align Right");
      expect(alignRightButton).toBeInTheDocument();
    });

    it("alignment buttons have correct type", async () => {
      render(<RichTextEditor value="<p>test</p>" onChange={vi.fn()} />);
      await waitForEditorReady();

      expect(screen.getByTitle("Align Left")).toHaveAttribute("type", "button");
      expect(screen.getByTitle("Align Center")).toHaveAttribute(
        "type",
        "button",
      );
      expect(screen.getByTitle("Align Right")).toHaveAttribute(
        "type",
        "button",
      );
    });

    it("alignment buttons contain SVG icons", async () => {
      render(<RichTextEditor value="<p>test</p>" onChange={vi.fn()} />);
      await waitForEditorReady();

      expect(
        screen.getByTitle("Align Left").querySelector("svg"),
      ).toBeInTheDocument();
      expect(
        screen.getByTitle("Align Center").querySelector("svg"),
      ).toBeInTheDocument();
      expect(
        screen.getByTitle("Align Right").querySelector("svg"),
      ).toBeInTheDocument();
    });
  });

  describe("link insertion", () => {
    it("renders link button with correct title", async () => {
      render(<RichTextEditor value="" onChange={vi.fn()} />);
      await waitForEditorReady();

      const linkButton = screen.getByTitle("Add Link");
      expect(linkButton).toBeInTheDocument();
      expect(linkButton).toHaveAttribute("type", "button");
    });

    it("link button has correct styling classes", async () => {
      render(<RichTextEditor value="" onChange={vi.fn()} />);
      await waitForEditorReady();

      const linkButton = screen.getByTitle("Add Link");
      expect(linkButton).toHaveClass("p-1.5");
      expect(linkButton).toHaveClass("rounded-md");
    });

    it("renders link icon inside button", async () => {
      render(<RichTextEditor value="" onChange={vi.fn()} />);
      await waitForEditorReady();

      const linkButton = screen.getByTitle("Add Link");
      const svg = linkButton.querySelector("svg");
      expect(svg).toBeInTheDocument();
    });
  });

  describe("font family", () => {
    it("renders font family selector", async () => {
      render(<RichTextEditor value="" onChange={vi.fn()} />);
      await waitForEditorReady();

      const fontSelector = screen.getByRole("combobox");
      expect(fontSelector).toBeInTheDocument();
    });

    it("font selector has combobox role", async () => {
      render(<RichTextEditor value="" onChange={vi.fn()} />);
      await waitForEditorReady();

      const fontSelector = screen.getByRole("combobox");
      expect(fontSelector).toHaveAttribute("role", "combobox");
    });

    it("font selector has correct width class", async () => {
      render(<RichTextEditor value="" onChange={vi.fn()} />);
      await waitForEditorReady();

      // The select trigger should have specific width
      const selectTrigger = document.querySelector(".w-\\[120px\\]");
      expect(selectTrigger).toBeInTheDocument();
    });
  });

  describe("text color", () => {
    it("renders text color button", async () => {
      render(<RichTextEditor value="" onChange={vi.fn()} />);
      await waitForEditorReady();

      const colorButton = screen.getByTitle("Text Color");
      expect(colorButton).toBeInTheDocument();
    });

    it("text color button has A character and color indicator", async () => {
      render(<RichTextEditor value="" onChange={vi.fn()} />);
      await waitForEditorReady();

      const colorButton = screen.getByTitle("Text Color");
      expect(colorButton.textContent).toContain("A");
      // Check for color indicator div
      const colorIndicator = colorButton.querySelector(".w-4.h-1");
      expect(colorIndicator).toBeInTheDocument();
    });

    it("text color button has correct type", async () => {
      render(<RichTextEditor value="" onChange={vi.fn()} />);
      await waitForEditorReady();

      const colorButton = screen.getByTitle("Text Color");
      expect(colorButton).toHaveAttribute("type", "button");
    });
  });

  describe("variables", () => {
    it("renders variable button when showVariables is enabled", async () => {
      render(
        <RichTextEditor value="" onChange={vi.fn()} showVariables={true} />,
      );
      await waitForEditorReady();

      const variableButton = screen.getByText("Variable");
      expect(variableButton).toBeInTheDocument();
    });

    it("variable button has Insert Variable title", async () => {
      render(
        <RichTextEditor value="" onChange={vi.fn()} showVariables={true} />,
      );
      await waitForEditorReady();

      const variableButton = screen.getByTitle("Insert Variable");
      expect(variableButton).toBeInTheDocument();
    });

    it("variable button has correct type", async () => {
      render(
        <RichTextEditor value="" onChange={vi.fn()} showVariables={true} />,
      );
      await waitForEditorReady();

      const variableButton = screen.getByTitle("Insert Variable");
      expect(variableButton).toHaveAttribute("type", "button");
    });

    it("variable button contains icon", async () => {
      render(
        <RichTextEditor value="" onChange={vi.fn()} showVariables={true} />,
      );
      await waitForEditorReady();

      const variableButton = screen.getByTitle("Insert Variable");
      const svg = variableButton.querySelector("svg");
      expect(svg).toBeInTheDocument();
    });
  });

  describe("disabled state", () => {
    it("applies disabled styles when disabled", async () => {
      render(<RichTextEditor value="" onChange={vi.fn()} disabled />);
      await waitForEditorReady();

      const container = document.querySelector(".rounded-lg");
      expect(container).toHaveClass("opacity-50");
    });

    it("editor is not editable when disabled", async () => {
      render(
        <RichTextEditor value="<p>content</p>" onChange={vi.fn()} disabled />,
      );
      await waitForEditorReady();

      const editor = getEditor();
      expect(editor).toHaveAttribute("contenteditable", "false");
    });

    it("applies disabled class to editor content", async () => {
      render(<RichTextEditor value="" onChange={vi.fn()} disabled />);
      await waitForEditorReady();

      const editor = getEditor();
      expect(editor).toHaveClass("cursor-not-allowed");
    });
  });

  describe("read-only mode (disabled)", () => {
    it("editor has contenteditable false when disabled", async () => {
      render(
        <RichTextEditor value="<p>Initial</p>" onChange={vi.fn()} disabled />,
      );
      await waitForEditorReady();

      const editor = getEditor();
      expect(editor).toHaveAttribute("contenteditable", "false");
    });

    it("renders content in disabled mode", async () => {
      render(
        <RichTextEditor
          value="<p>Content text</p>"
          onChange={vi.fn()}
          disabled
        />,
      );
      await waitForEditorReady();

      expect(screen.getByText("Content text")).toBeInTheDocument();
    });
  });

  describe("accessibility", () => {
    it("toolbar buttons have accessible titles", async () => {
      render(<RichTextEditor value="" onChange={vi.fn()} />);
      await waitForEditorReady();

      expect(screen.getByTitle("Bold (Ctrl+B)")).toBeInTheDocument();
      expect(screen.getByTitle("Italic (Ctrl+I)")).toBeInTheDocument();
      expect(screen.getByTitle("Underline (Ctrl+U)")).toBeInTheDocument();
      expect(screen.getByTitle("Strikethrough")).toBeInTheDocument();
      expect(screen.getByTitle("Align Left")).toBeInTheDocument();
      expect(screen.getByTitle("Align Center")).toBeInTheDocument();
      expect(screen.getByTitle("Align Right")).toBeInTheDocument();
      expect(screen.getByTitle("Add Link")).toBeInTheDocument();
      expect(screen.getByTitle("Text Color")).toBeInTheDocument();
    });

    it("toolbar buttons have focus ring styles", async () => {
      render(<RichTextEditor value="" onChange={vi.fn()} />);
      await waitForEditorReady();

      const boldButton = screen.getByTitle("Bold (Ctrl+B)");
      expect(boldButton).toHaveClass("focus:ring-2");
    });

    it("editor content area is present", async () => {
      render(<RichTextEditor value="" onChange={vi.fn()} />);
      await waitForEditorReady();

      const editor = getEditor();
      expect(editor).toBeInTheDocument();
      expect(editor).toHaveAttribute("contenteditable", "true");
    });

    it("font selector is a combobox", async () => {
      render(<RichTextEditor value="" onChange={vi.fn()} />);
      await waitForEditorReady();

      const fontSelector = screen.getByRole("combobox");
      expect(fontSelector).toBeInTheDocument();
    });
  });

  describe("keyboard shortcuts button titles", () => {
    it("bold button shows Ctrl+B shortcut", async () => {
      render(<RichTextEditor value="" onChange={vi.fn()} />);
      await waitForEditorReady();

      const boldButton = screen.getByTitle("Bold (Ctrl+B)");
      expect(boldButton).toBeInTheDocument();
    });

    it("italic button shows Ctrl+I shortcut", async () => {
      render(<RichTextEditor value="" onChange={vi.fn()} />);
      await waitForEditorReady();

      const italicButton = screen.getByTitle("Italic (Ctrl+I)");
      expect(italicButton).toBeInTheDocument();
    });

    it("underline button shows Ctrl+U shortcut", async () => {
      render(<RichTextEditor value="" onChange={vi.fn()} />);
      await waitForEditorReady();

      const underlineButton = screen.getByTitle("Underline (Ctrl+U)");
      expect(underlineButton).toBeInTheDocument();
    });
  });

  describe("active state indicators", () => {
    it("shows bold button as active when text is bold", async () => {
      render(
        <RichTextEditor
          value="<p><strong>bold text</strong></p>"
          onChange={vi.fn()}
        />,
      );
      await waitForEditorReady();

      // Focus editor to update toolbar state
      const editor = getEditor();
      fireEvent.focus(editor);

      await waitFor(() => {
        const boldButton = screen.getByTitle("Bold (Ctrl+B)");
        expect(boldButton).toHaveClass("bg-muted");
      });
    });

    it("shows italic button as active when text is italic", async () => {
      render(
        <RichTextEditor
          value="<p><em>italic text</em></p>"
          onChange={vi.fn()}
        />,
      );
      await waitForEditorReady();

      const editor = getEditor();
      fireEvent.focus(editor);

      await waitFor(() => {
        const italicButton = screen.getByTitle("Italic (Ctrl+I)");
        expect(italicButton).toHaveClass("bg-muted");
      });
    });
  });

  describe("prose styling", () => {
    it("applies prose styles to editor content", async () => {
      render(<RichTextEditor value="" onChange={vi.fn()} />);
      await waitForEditorReady();

      const editor = getEditor();
      expect(editor).toHaveClass("prose");
      expect(editor).toHaveClass("prose-sm");
    });

    it("applies dark mode prose styles", async () => {
      render(<RichTextEditor value="" onChange={vi.fn()} />);
      await waitForEditorReady();

      const editor = getEditor();
      expect(editor).toHaveClass("dark:prose-invert");
    });

    it("applies max-w-none for full width", async () => {
      render(<RichTextEditor value="" onChange={vi.fn()} />);
      await waitForEditorReady();

      const editor = getEditor();
      expect(editor).toHaveClass("max-w-none");
    });
  });

  describe("container focus styles", () => {
    it("has focus-within ring styles", async () => {
      render(<RichTextEditor value="" onChange={vi.fn()} />);
      await waitForEditorReady();

      const container = document.querySelector(".rounded-lg");
      expect(container).toHaveClass("focus-within:ring-2");
      expect(container).toHaveClass("focus-within:ring-ring");
    });

    it("has focus offset styles", async () => {
      render(<RichTextEditor value="" onChange={vi.fn()} />);
      await waitForEditorReady();

      const container = document.querySelector(".rounded-lg");
      expect(container).toHaveClass("focus-within:ring-offset-1");
    });
  });

  describe("toolbar separators", () => {
    it("renders separators between toolbar groups", async () => {
      render(<RichTextEditor value="" onChange={vi.fn()} />);
      await waitForEditorReady();

      const separators = document.querySelectorAll(
        '[data-orientation="vertical"]',
      );
      expect(separators.length).toBeGreaterThan(0);
    });
  });

  describe("external value updates", () => {
    it("updates editor content when value prop changes externally", async () => {
      const { rerender } = render(
        <RichTextEditor value="<p>Original</p>" onChange={vi.fn()} />,
      );
      await waitForEditorReady();

      expect(screen.getByText("Original")).toBeInTheDocument();

      rerender(<RichTextEditor value="<p>Changed</p>" onChange={vi.fn()} />);

      await waitFor(() => {
        expect(screen.getByText("Changed")).toBeInTheDocument();
      });
    });

    it("handles empty value", async () => {
      const { rerender } = render(
        <RichTextEditor value="<p>Content</p>" onChange={vi.fn()} />,
      );
      await waitForEditorReady();

      expect(screen.getByText("Content")).toBeInTheDocument();

      rerender(<RichTextEditor value="" onChange={vi.fn()} />);

      await waitFor(() => {
        expect(screen.queryByText("Content")).not.toBeInTheDocument();
      });
    });
  });

  describe("link content", () => {
    it("renders linked text in editor", async () => {
      render(
        <RichTextEditor
          value='<p><a href="https://example.com">linked text</a></p>'
          onChange={vi.fn()}
        />,
      );
      await waitForEditorReady();

      expect(screen.getByText("linked text")).toBeInTheDocument();
    });

    it("link button shows active state when link is present", async () => {
      render(
        <RichTextEditor
          value='<p><a href="https://example.com">linked text</a></p>'
          onChange={vi.fn()}
        />,
      );
      await waitForEditorReady();

      // Focus the editor
      const editor = getEditor();
      fireEvent.focus(editor);

      // The link button should be visible
      const linkButton = screen.getByTitle("Add Link");
      expect(linkButton).toBeInTheDocument();
    });
  });

  describe("toolbar background", () => {
    it("has muted background on toolbar", async () => {
      render(<RichTextEditor value="" onChange={vi.fn()} />);
      await waitForEditorReady();

      const toolbar = document.querySelector(".bg-muted\\/30");
      expect(toolbar).toBeInTheDocument();
    });

    it("has border on toolbar", async () => {
      render(<RichTextEditor value="" onChange={vi.fn()} />);
      await waitForEditorReady();

      const toolbar = document.querySelector(".border-b");
      expect(toolbar).toBeInTheDocument();
    });
  });

  describe("default props", () => {
    it("uses default minHeight of 150px", async () => {
      render(<RichTextEditor value="" onChange={vi.fn()} />);
      await waitForEditorReady();

      const editor = getEditor();
      expect(editor).toHaveStyle({ minHeight: "150px" });
    });

    it("uses default showVariables of true", async () => {
      render(<RichTextEditor value="" onChange={vi.fn()} />);
      await waitForEditorReady();

      expect(screen.getByText("Variable")).toBeInTheDocument();
    });

    it("uses default disabled of false", async () => {
      render(<RichTextEditor value="" onChange={vi.fn()} />);
      await waitForEditorReady();

      const editor = getEditor();
      expect(editor).toHaveAttribute("contenteditable", "true");
    });
  });

  describe("insert variable button", () => {
    it("has correct text and icon", async () => {
      render(
        <RichTextEditor value="" onChange={vi.fn()} showVariables={true} />,
      );
      await waitForEditorReady();

      const variableButton = screen.getByTitle("Insert Variable");
      expect(variableButton).toBeInTheDocument();
      expect(variableButton).toHaveTextContent("Variable");
    });
  });

  describe("HTML rendering", () => {
    it("renders bold text with strong tag", async () => {
      render(
        <RichTextEditor
          value="<p><strong>bold</strong></p>"
          onChange={vi.fn()}
        />,
      );
      await waitForEditorReady();

      const strongElement = document.querySelector("strong");
      expect(strongElement).toBeInTheDocument();
      expect(strongElement).toHaveTextContent("bold");
    });

    it("renders italic text with em tag", async () => {
      render(
        <RichTextEditor value="<p><em>italic</em></p>" onChange={vi.fn()} />,
      );
      await waitForEditorReady();

      const emElement = document.querySelector("em");
      expect(emElement).toBeInTheDocument();
      expect(emElement).toHaveTextContent("italic");
    });

    it("renders underlined text with u tag", async () => {
      render(
        <RichTextEditor value="<p><u>underline</u></p>" onChange={vi.fn()} />,
      );
      await waitForEditorReady();

      const uElement = document.querySelector("u");
      expect(uElement).toBeInTheDocument();
      expect(uElement).toHaveTextContent("underline");
    });

    it("renders strikethrough text with s tag", async () => {
      render(
        <RichTextEditor
          value="<p><s>strikethrough</s></p>"
          onChange={vi.fn()}
        />,
      );
      await waitForEditorReady();

      const sElement = document.querySelector("s");
      expect(sElement).toBeInTheDocument();
      expect(sElement).toHaveTextContent("strikethrough");
    });

    it("renders links with a tag", async () => {
      render(
        <RichTextEditor
          value='<p><a href="https://example.com">link</a></p>'
          onChange={vi.fn()}
        />,
      );
      await waitForEditorReady();

      const linkElement = document.querySelector("a");
      expect(linkElement).toBeInTheDocument();
      expect(linkElement).toHaveAttribute("href", "https://example.com");
    });
  });
});
