import { describe, it, expect, vi, beforeEach, beforeAll } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SectionEditor } from "../section-editor";
import { toast } from "sonner";

// Mock sonner toast
vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

// Mock lucide-react icons
vi.mock("lucide-react", () => ({
  Plus: ({ className }: { className?: string }) => (
    <svg data-testid="plus-icon" className={className} />
  ),
  Trash2: ({ className }: { className?: string }) => (
    <svg data-testid="trash-icon" className={className} />
  ),
}));

// Radix pointer capture polyfills for jsdom
beforeAll(() => {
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

describe("SectionEditor", () => {
  const defaultProps = {
    open: true,
    onClose: vi.fn(),
    onSave: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("title rendering", () => {
    it('renders with "New Section" title when no initialData', () => {
      render(<SectionEditor {...defaultProps} />);

      expect(screen.getByText("New Section")).toBeInTheDocument();
    });

    it('renders with "Edit Section" title when initialData has an id', () => {
      render(
        <SectionEditor
          {...defaultProps}
          initialData={{
            id: "section-1",
            name: "Priority",
            icon: "star",
            color: "#F59E0B",
            rules: [{ field: "platform", operator: "in", value: [] }],
          }}
        />,
      );

      expect(screen.getByText("Edit Section")).toBeInTheDocument();
    });

    it('renders "New Section" when initialData has no id', () => {
      render(
        <SectionEditor
          {...defaultProps}
          initialData={{
            name: "Draft",
            icon: "inbox",
            color: "#3B82F6",
            rules: [{ field: "platform", operator: "in", value: [] }],
          }}
        />,
      );

      expect(screen.getByText("New Section")).toBeInTheDocument();
    });
  });

  describe("name input", () => {
    it("renders an empty name input by default", () => {
      render(<SectionEditor {...defaultProps} />);

      const nameInput = screen.getByPlaceholderText("Section name");
      expect(nameInput).toBeInTheDocument();
      expect(nameInput).toHaveValue("");
    });

    it("renders with initialData name", () => {
      render(
        <SectionEditor
          {...defaultProps}
          initialData={{
            id: "s1",
            name: "VIP",
            icon: "star",
            color: "#F59E0B",
            rules: [{ field: "platform", operator: "in", value: [] }],
          }}
        />,
      );

      expect(screen.getByDisplayValue("VIP")).toBeInTheDocument();
    });

    it("updates on user input", async () => {
      const user = userEvent.setup();
      render(<SectionEditor {...defaultProps} />);

      const nameInput = screen.getByPlaceholderText("Section name");
      await user.type(nameInput, "My Section");

      expect(nameInput).toHaveValue("My Section");
    });
  });

  describe("save validation", () => {
    it("shows error toast when saving with empty name", async () => {
      const user = userEvent.setup();
      render(<SectionEditor {...defaultProps} />);

      await user.click(screen.getByText("Save"));

      expect(toast.error).toHaveBeenCalledWith("Section name is required");
      expect(defaultProps.onSave).not.toHaveBeenCalled();
    });

    it("shows error toast when saving with whitespace-only name", async () => {
      const user = userEvent.setup();
      render(<SectionEditor {...defaultProps} />);

      const nameInput = screen.getByPlaceholderText("Section name");
      await user.type(nameInput, "   ");
      await user.click(screen.getByText("Save"));

      expect(toast.error).toHaveBeenCalledWith("Section name is required");
      expect(defaultProps.onSave).not.toHaveBeenCalled();
    });

    it("calls onSave with correct data when name is provided", async () => {
      const user = userEvent.setup();
      const onSave = vi.fn();
      render(<SectionEditor {...defaultProps} onSave={onSave} />);

      const nameInput = screen.getByPlaceholderText("Section name");
      await user.type(nameInput, "My Section");
      await user.click(screen.getByText("Save"));

      expect(onSave).toHaveBeenCalledTimes(1);
      expect(onSave).toHaveBeenCalledWith(
        expect.objectContaining({
          name: "My Section",
          icon: "inbox",
          color: "#F59E0B",
          rules: expect.any(Array),
        }),
      );
    });

    it("trims the name before saving", async () => {
      const user = userEvent.setup();
      const onSave = vi.fn();
      render(<SectionEditor {...defaultProps} onSave={onSave} />);

      const nameInput = screen.getByPlaceholderText("Section name");
      await user.type(nameInput, "  Padded Name  ");
      await user.click(screen.getByText("Save"));

      expect(onSave).toHaveBeenCalledWith(
        expect.objectContaining({ name: "Padded Name" }),
      );
    });

    it("preserves the id from initialData on save", async () => {
      const user = userEvent.setup();
      const onSave = vi.fn();
      render(
        <SectionEditor
          {...defaultProps}
          onSave={onSave}
          initialData={{
            id: "existing-id",
            name: "Existing",
            icon: "star",
            color: "#3B82F6",
            rules: [{ field: "platform", operator: "in", value: [] }],
          }}
        />,
      );

      await user.click(screen.getByText("Save"));

      expect(onSave).toHaveBeenCalledWith(
        expect.objectContaining({ id: "existing-id" }),
      );
    });
  });

  describe("cancel behavior", () => {
    it("calls onClose when Cancel is clicked", async () => {
      const user = userEvent.setup();
      const onClose = vi.fn();
      render(<SectionEditor {...defaultProps} onClose={onClose} />);

      await user.click(screen.getByText("Cancel"));

      expect(onClose).toHaveBeenCalledTimes(1);
    });
  });

  describe("rules management", () => {
    it("renders a default rule row", () => {
      render(<SectionEditor {...defaultProps} />);

      expect(screen.getByText("Filter Rules")).toBeInTheDocument();
    });

    it("renders Add Rule button", () => {
      render(<SectionEditor {...defaultProps} />);

      expect(screen.getByText("Add Rule")).toBeInTheDocument();
    });

    it("adds a new rule when Add Rule is clicked", async () => {
      const user = userEvent.setup();
      render(<SectionEditor {...defaultProps} />);

      await user.click(screen.getByText("Add Rule"));

      // After adding a rule, we should have 2 rule rows. Each has a remove button
      // since rules.length > 1. Look for trash icons.
      const trashIcons = screen.getAllByTestId("trash-icon");
      expect(trashIcons.length).toBe(2);
    });

    it("removes a rule when trash button is clicked", async () => {
      const user = userEvent.setup();
      render(<SectionEditor {...defaultProps} />);

      // Add a second rule first
      await user.click(screen.getByText("Add Rule"));
      let trashIcons = screen.getAllByTestId("trash-icon");
      expect(trashIcons.length).toBe(2);

      // Remove one rule
      const removeButton = trashIcons[0].closest("button")!;
      await user.click(removeButton);

      // Should be back to 1 rule with no trash icon (can't remove the last rule)
      trashIcons = screen.queryAllByTestId("trash-icon");
      expect(trashIcons.length).toBe(0);
    });

    it("does not show remove button when there is only one rule", () => {
      render(<SectionEditor {...defaultProps} />);

      const trashIcons = screen.queryAllByTestId("trash-icon");
      expect(trashIcons.length).toBe(0);
    });

    it("shows error toast when saving with zero rules", async () => {
      const user = userEvent.setup();
      render(
        <SectionEditor
          {...defaultProps}
          initialData={{
            name: "Test",
            icon: "inbox",
            color: "#F59E0B",
            rules: [],
          }}
        />,
      );

      // Need to type a name to pass the name check first
      // The initialData already has a name, so just save
      await user.click(screen.getByText("Save"));

      expect(toast.error).toHaveBeenCalledWith(
        "At least one rule is required",
      );
    });
  });

  describe("color picker", () => {
    it("renders color buttons", () => {
      render(<SectionEditor {...defaultProps} />);

      expect(screen.getByText("Color")).toBeInTheDocument();
      // 8 color buttons
      const colorButtons = document.querySelectorAll(
        "button.rounded-full[style]",
      );
      expect(colorButtons.length).toBe(8);
    });

    it("applies ring styling to selected color", () => {
      render(<SectionEditor {...defaultProps} />);

      // Default color is COLORS[0] = "#F59E0B"
      const colorButtons = document.querySelectorAll(
        "button.rounded-full[style]",
      );
      const firstButton = colorButtons[0] as HTMLElement;
      expect(firstButton).toHaveClass("ring-2");
    });
  });

  describe("form labels", () => {
    it("renders Name, Icon, Color, and Filter Rules labels", () => {
      render(<SectionEditor {...defaultProps} />);

      expect(screen.getByText("Name")).toBeInTheDocument();
      expect(screen.getByText("Icon")).toBeInTheDocument();
      expect(screen.getByText("Color")).toBeInTheDocument();
      expect(screen.getByText("Filter Rules")).toBeInTheDocument();
    });
  });

  describe("dialog visibility", () => {
    it("does not render content when open is false", () => {
      render(<SectionEditor {...defaultProps} open={false} />);

      expect(screen.queryByText("New Section")).not.toBeInTheDocument();
    });
  });
});
