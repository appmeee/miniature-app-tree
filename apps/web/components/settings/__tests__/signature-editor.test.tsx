import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SignatureEditor } from "../signature-editor";
import type { EmailSignature } from "@/hooks/use-signatures";
import { toast } from "sonner";

// Mock framer-motion to avoid animation issues in tests
vi.mock("framer-motion", () => ({
  motion: {
    div: ({
      children,
      initial,
      animate,
      exit,
      layout,
      ...props
    }: React.HTMLAttributes<HTMLDivElement> & {
      initial?: unknown;
      animate?: unknown;
      exit?: unknown;
      layout?: unknown;
    }) => <div {...props}>{children}</div>,
  },
  AnimatePresence: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
}));

// Mock sonner toast
vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

// Mock the i18n hook
vi.mock("@/lib/i18n", () => ({
  useTranslation: () => ({
    t: (key: string, params?: Record<string, unknown>) => {
      const translations: Record<string, string> = {
        "settings.signatures.title": "Email Signatures",
        "settings.signatures.newSignature": "New Signature",
        "settings.signatures.description": "Create and manage email signatures",
        "settings.signatures.noSignaturesYet": "No signatures yet",
        "settings.signatures.createFirstSignature":
          "Create your first signature",
        "settings.signatures.editSignature": "Edit Signature",
        "settings.signatures.createSignature": "Create Signature",
        "settings.signatures.updateDescription":
          "Update your signature details",
        "settings.signatures.createDescription": "Create a new email signature",
        "settings.signatures.signatureName": "Signature Name",
        "settings.signatures.signatureNamePlaceholder": "e.g., Work, Personal",
        "settings.signatures.applyToChannel": "Apply to Channel",
        "settings.signatures.allChannelsGlobal": "All Channels (Global)",
        "settings.signatures.channelOverrideNote":
          "Channel-specific signatures override the global default",
        "settings.signatures.signatureContent": "Signature Content",
        "settings.signatures.preview": "Preview",
        "settings.signatures.enterHtmlPlaceholder": "Enter your signature...",
        "settings.signatures.richTextSupported":
          "Rich text formatting is supported",
        "settings.signatures.setDefault": "Set as Default",
        "settings.signatures.defaultForChannel":
          "This will be the default for the selected channel",
        "settings.signatures.defaultForAll":
          "This will be the global default signature",
        "settings.signatures.saving": "Saving...",
        "settings.signatures.update": "Update",
        "settings.signatures.create": "Create",
        "settings.signatures.default": "Default",
        "settings.signatures.setAsDefault": "Set as Default",
        "settings.signatures.channel": `Channel: ${params?.name || ""}`,
        "settings.signatures.toast.enterName": "Please enter a name",
        "settings.signatures.toast.enterContent": "Please enter content",
        "settings.signatures.toast.created": "Signature created",
        "settings.signatures.toast.updated": "Signature updated",
        "settings.signatures.toast.deleted": "Signature deleted",
        "settings.signatures.toast.defaultUpdated": "Default signature updated",
        "common.cancel": "Cancel",
        "common.edit": "Edit",
      };
      return translations[key] || key;
    },
  }),
}));

// Mock signatures hook state
const mockHookState = {
  signatures: [] as EmailSignature[],
  isLoading: false,
  isSaving: false,
  createSignature: vi.fn(),
  updateSignature: vi.fn(),
  deleteSignature: vi.fn(),
  refetch: vi.fn(),
};

vi.mock("@/hooks/use-signatures", () => ({
  useSignatures: () => mockHookState,
}));

// Mock DOMPurify
vi.mock("dompurify", () => ({
  default: {
    sanitize: (html: string) => {
      // Simple sanitization mock - removes script tags
      return html.replace(
        /<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi,
        "",
      );
    },
  },
}));

// Mock RichTextEditor component
vi.mock("@/components/ui/rich-text-editor", () => ({
  RichTextEditor: ({
    value,
    onChange,
    placeholder,
  }: {
    value: string;
    onChange: (html: string) => void;
    placeholder?: string;
  }) => (
    <div data-testid="rich-text-editor">
      <textarea
        data-testid="rich-text-textarea"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label="Signature content"
      />
    </div>
  ),
}));

// Mock cute icons (including all icons used by UI components)
vi.mock("@/components/icons/cute-icons", () => ({
  CuteEditIcon: ({ className }: { className?: string }) => (
    <span data-testid="edit-icon" className={className}>
      Edit
    </span>
  ),
  CutePlusIcon: ({ className }: { className?: string }) => (
    <span data-testid="plus-icon" className={className}>
      Plus
    </span>
  ),
  CuteTrashIcon: ({ className }: { className?: string }) => (
    <span data-testid="trash-icon" className={className}>
      Trash
    </span>
  ),
  CuteCheckIcon: ({ className }: { className?: string }) => (
    <span data-testid="check-icon" className={className}>
      Check
    </span>
  ),
  CuteEyeIcon: ({ className }: { className?: string }) => (
    <span data-testid="eye-icon" className={className}>
      Eye
    </span>
  ),
  CuteStarIcon: ({ className }: { className?: string }) => (
    <span data-testid="star-icon" className={className}>
      Star
    </span>
  ),
  CuteXIcon: ({ className }: { className?: string }) => (
    <span data-testid="close-icon" className={className}>
      X
    </span>
  ),
  CuteChevronDownIcon: ({ className }: { className?: string }) => (
    <span data-testid="chevron-down-icon" className={className}>
      Down
    </span>
  ),
  CuteChevronUpIcon: ({ className }: { className?: string }) => (
    <span data-testid="chevron-up-icon" className={className}>
      Up
    </span>
  ),
}));

describe("SignatureEditor", () => {
  const mockChannels = [
    { id: "channel-1", name: "Work Email", type: "GMAIL" },
    { id: "channel-2", name: "Personal Email", type: "GMAIL" },
  ];

  const mockSignature: EmailSignature = {
    id: "sig-1",
    name: "Work Signature",
    content: "<p>Best regards,<br/>John Doe</p>",
    isDefault: false,
    channelId: null,
    createdAt: "2024-01-01T00:00:00Z",
    updatedAt: "2024-01-01T00:00:00Z",
  };

  const defaultSignature: EmailSignature = {
    id: "sig-2",
    name: "Default Signature",
    content: "<p>Thanks,<br/>Jane</p>",
    isDefault: true,
    channelId: null,
    createdAt: "2024-01-01T00:00:00Z",
    updatedAt: "2024-01-01T00:00:00Z",
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mockHookState.signatures = [];
    mockHookState.isLoading = false;
    mockHookState.isSaving = false;
    mockHookState.createSignature.mockResolvedValue({ id: "new-sig" });
    mockHookState.updateSignature.mockResolvedValue({ id: "sig-1" });
    mockHookState.deleteSignature.mockResolvedValue(true);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe("rendering", () => {
    it("renders the component with title", () => {
      render(<SignatureEditor channels={mockChannels} />);
      expect(screen.getByText("Email Signatures")).toBeInTheDocument();
    });

    it("renders the description text", () => {
      render(<SignatureEditor channels={mockChannels} />);
      expect(
        screen.getByText("Create and manage email signatures"),
      ).toBeInTheDocument();
    });

    it("renders the new signature button", () => {
      render(<SignatureEditor channels={mockChannels} />);
      expect(
        screen.getByRole("button", { name: /new signature/i }),
      ).toBeInTheDocument();
    });

    it("renders empty state when no signatures exist", () => {
      render(<SignatureEditor channels={mockChannels} />);
      expect(screen.getByText("No signatures yet")).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: /create your first signature/i }),
      ).toBeInTheDocument();
    });

    it("renders loading state when isLoading is true", () => {
      mockHookState.isLoading = true;
      render(<SignatureEditor channels={mockChannels} />);
      expect(document.querySelector(".animate-spin")).toBeInTheDocument();
    });

    it("renders signatures list when signatures exist", () => {
      mockHookState.signatures = [mockSignature];
      render(<SignatureEditor channels={mockChannels} />);
      expect(screen.getByText("Work Signature")).toBeInTheDocument();
    });

    it("renders default badge for default signature", () => {
      mockHookState.signatures = [defaultSignature];
      render(<SignatureEditor channels={mockChannels} />);
      expect(screen.getByText("Default")).toBeInTheDocument();
    });

    it("renders without channels prop", () => {
      render(<SignatureEditor />);
      expect(screen.getByText("Email Signatures")).toBeInTheDocument();
    });

    it("renders channel name for channel-specific signature", () => {
      mockHookState.signatures = [{ ...mockSignature, channelId: "channel-1" }];
      render(<SignatureEditor channels={mockChannels} />);
      expect(screen.getByText("Channel: Work Email")).toBeInTheDocument();
    });
  });

  describe("delete signature", () => {
    it("calls deleteSignature when clicking delete button", async () => {
      const user = userEvent.setup();
      mockHookState.signatures = [mockSignature];
      render(<SignatureEditor channels={mockChannels} />);

      const deleteButton = screen.getByTestId("trash-icon").closest("button");
      expect(deleteButton).toBeInTheDocument();
      await user.click(deleteButton!);

      await waitFor(() => {
        expect(mockHookState.deleteSignature).toHaveBeenCalledWith("sig-1");
      });
    });

    it("shows success toast after deleting signature", async () => {
      const user = userEvent.setup();
      mockHookState.signatures = [mockSignature];
      render(<SignatureEditor channels={mockChannels} />);

      const deleteButton = screen.getByTestId("trash-icon").closest("button");
      await user.click(deleteButton!);

      await waitFor(() => {
        expect(toast.success).toHaveBeenCalledWith("Signature deleted");
      });
    });
  });

  describe("set as default", () => {
    it("calls updateSignature with isDefault true when clicking star button", async () => {
      const user = userEvent.setup();
      mockHookState.signatures = [mockSignature];
      render(<SignatureEditor channels={mockChannels} />);

      // Find the star button (set as default) - it's in the action buttons
      const starButtons = screen.getAllByTestId("star-icon");
      const setDefaultButton = starButtons[0]?.closest("button");
      expect(setDefaultButton).toBeInTheDocument();
      await user.click(setDefaultButton!);

      await waitFor(() => {
        expect(mockHookState.updateSignature).toHaveBeenCalledWith("sig-1", {
          isDefault: true,
        });
      });
    });

    it("does not show set default button for already default signature", () => {
      mockHookState.signatures = [defaultSignature];
      render(<SignatureEditor channels={mockChannels} />);

      // The default signature should not have a set-as-default button
      // It only has the star icon as the signature indicator, not as a button
      const starIcons = screen.getAllByTestId("star-icon");
      // Should only have one star icon (the indicator), not a button
      expect(starIcons.length).toBe(1);
    });

    it("shows success toast after setting default", async () => {
      const user = userEvent.setup();
      mockHookState.signatures = [mockSignature];
      render(<SignatureEditor channels={mockChannels} />);

      const starButtons = screen.getAllByTestId("star-icon");
      const setDefaultButton = starButtons[0]?.closest("button");
      await user.click(setDefaultButton!);

      await waitFor(() => {
        expect(toast.success).toHaveBeenCalledWith("Default signature updated");
      });
    });
  });

  describe("accessibility", () => {
    it("has accessible name for new signature button", () => {
      render(<SignatureEditor channels={mockChannels} />);
      const button = screen.getByRole("button", { name: /new signature/i });
      expect(button).toBeInTheDocument();
    });

    it("signature list items are keyboard accessible", () => {
      mockHookState.signatures = [mockSignature];
      render(<SignatureEditor channels={mockChannels} />);

      const editButtons = screen.getAllByRole("button");
      editButtons.forEach((button) => {
        expect(button).not.toHaveAttribute("tabindex", "-1");
      });
    });
  });

  describe("multiple signatures", () => {
    it("renders multiple signatures in list", () => {
      mockHookState.signatures = [mockSignature, defaultSignature];
      render(<SignatureEditor channels={mockChannels} />);

      expect(screen.getByText("Work Signature")).toBeInTheDocument();
      expect(screen.getByText("Default Signature")).toBeInTheDocument();
    });

    it("only one signature can be default", () => {
      mockHookState.signatures = [mockSignature, defaultSignature];
      render(<SignatureEditor channels={mockChannels} />);

      // Only defaultSignature should have the "Default" badge
      const defaultBadges = screen.getAllByText("Default");
      expect(defaultBadges).toHaveLength(1);
    });
  });

  describe("dialog interactions", () => {
    it("opens create dialog when clicking new signature button", async () => {
      const user = userEvent.setup();
      render(<SignatureEditor channels={mockChannels} />);

      await user.click(screen.getByRole("button", { name: /new signature/i }));

      // Radix UI dialogs render in a portal, so we need to look for the dialog role
      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
      });
    });

    it("opens create dialog when clicking create first signature button", async () => {
      const user = userEvent.setup();
      render(<SignatureEditor channels={mockChannels} />);

      await user.click(
        screen.getByRole("button", { name: /create your first signature/i }),
      );

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
      });
    });

    it("renders signature name input in create dialog", async () => {
      const user = userEvent.setup();
      render(<SignatureEditor channels={mockChannels} />);

      await user.click(screen.getByRole("button", { name: /new signature/i }));

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
      });

      // Look for the input by its label
      expect(screen.getByText("Signature Name")).toBeInTheDocument();
    });

    it("renders channel selector label in create dialog", async () => {
      const user = userEvent.setup();
      render(<SignatureEditor channels={mockChannels} />);

      await user.click(screen.getByRole("button", { name: /new signature/i }));

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
      });

      expect(screen.getByText("Apply to Channel")).toBeInTheDocument();
    });

    it("renders rich text editor in create dialog", async () => {
      const user = userEvent.setup();
      render(<SignatureEditor channels={mockChannels} />);

      await user.click(screen.getByRole("button", { name: /new signature/i }));

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
      });

      expect(screen.getByTestId("rich-text-editor")).toBeInTheDocument();
    });

    it("renders set as default label in create dialog", async () => {
      const user = userEvent.setup();
      render(<SignatureEditor channels={mockChannels} />);

      await user.click(screen.getByRole("button", { name: /new signature/i }));

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
      });

      expect(screen.getByText("Set as Default")).toBeInTheDocument();
    });

    it("renders cancel and create buttons in dialog footer", async () => {
      const user = userEvent.setup();
      render(<SignatureEditor channels={mockChannels} />);

      await user.click(screen.getByRole("button", { name: /new signature/i }));

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
      });

      expect(
        screen.getByRole("button", { name: /cancel/i }),
      ).toBeInTheDocument();
      // The create button contains the icon and text
      expect(
        screen.getByRole("button", { name: /create/i }),
      ).toBeInTheDocument();
    });

    it("closes dialog when clicking cancel", async () => {
      const user = userEvent.setup();
      render(<SignatureEditor channels={mockChannels} />);

      await user.click(screen.getByRole("button", { name: /new signature/i }));

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /cancel/i }));

      await waitFor(() => {
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      });
    });
  });

  describe("form validation", () => {
    it("shows error toast when name is empty on save", async () => {
      const user = userEvent.setup();
      render(<SignatureEditor channels={mockChannels} />);

      await user.click(screen.getByRole("button", { name: /new signature/i }));

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
      });

      // Find the Create button in the dialog
      const createButtons = screen.getAllByRole("button", { name: /create/i });
      const dialogCreateButton = createButtons.find((btn) =>
        btn.closest('[role="dialog"]'),
      );
      expect(dialogCreateButton).toBeInTheDocument();
      await user.click(dialogCreateButton!);

      expect(toast.error).toHaveBeenCalledWith("Please enter a name");
      expect(mockHookState.createSignature).not.toHaveBeenCalled();
    });

    it("shows error toast when content is empty on save", async () => {
      const user = userEvent.setup();
      render(<SignatureEditor channels={mockChannels} />);

      await user.click(screen.getByRole("button", { name: /new signature/i }));

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
      });

      // Fill in the name but leave content empty
      const nameInput = screen.getByPlaceholderText("e.g., Work, Personal");
      await user.type(nameInput, "Test Signature");

      const createButtons = screen.getAllByRole("button", { name: /create/i });
      const dialogCreateButton = createButtons.find((btn) =>
        btn.closest('[role="dialog"]'),
      );
      await user.click(dialogCreateButton!);

      expect(toast.error).toHaveBeenCalledWith("Please enter content");
      expect(mockHookState.createSignature).not.toHaveBeenCalled();
    });
  });

  describe("create signature", () => {
    it("calls createSignature with form data when valid", async () => {
      const user = userEvent.setup();
      render(<SignatureEditor channels={mockChannels} />);

      await user.click(screen.getByRole("button", { name: /new signature/i }));

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
      });

      const nameInput = screen.getByPlaceholderText("e.g., Work, Personal");
      await user.type(nameInput, "My Signature");
      await user.type(
        screen.getByTestId("rich-text-textarea"),
        "<p>Test content</p>",
      );

      const createButtons = screen.getAllByRole("button", { name: /create/i });
      const dialogCreateButton = createButtons.find((btn) =>
        btn.closest('[role="dialog"]'),
      );
      await user.click(dialogCreateButton!);

      await waitFor(() => {
        expect(mockHookState.createSignature).toHaveBeenCalledWith({
          name: "My Signature",
          content: "<p>Test content</p>",
          isDefault: false,
          channelId: null,
        });
      });
    });

    it("shows success toast after creating signature", async () => {
      const user = userEvent.setup();
      render(<SignatureEditor channels={mockChannels} />);

      await user.click(screen.getByRole("button", { name: /new signature/i }));

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
      });

      const nameInput = screen.getByPlaceholderText("e.g., Work, Personal");
      await user.type(nameInput, "My Signature");
      await user.type(
        screen.getByTestId("rich-text-textarea"),
        "<p>Test content</p>",
      );

      const createButtons = screen.getAllByRole("button", { name: /create/i });
      const dialogCreateButton = createButtons.find((btn) =>
        btn.closest('[role="dialog"]'),
      );
      await user.click(dialogCreateButton!);

      await waitFor(() => {
        expect(toast.success).toHaveBeenCalledWith("Signature created");
      });
    });

    it("closes dialog after successful creation", async () => {
      const user = userEvent.setup();
      render(<SignatureEditor channels={mockChannels} />);

      await user.click(screen.getByRole("button", { name: /new signature/i }));

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
      });

      const nameInput = screen.getByPlaceholderText("e.g., Work, Personal");
      await user.type(nameInput, "My Signature");
      await user.type(
        screen.getByTestId("rich-text-textarea"),
        "<p>Test content</p>",
      );

      const createButtons = screen.getAllByRole("button", { name: /create/i });
      const dialogCreateButton = createButtons.find((btn) =>
        btn.closest('[role="dialog"]'),
      );
      await user.click(dialogCreateButton!);

      await waitFor(() => {
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      });
    });

    it("sets isDefault when switch is toggled", async () => {
      const user = userEvent.setup();
      render(<SignatureEditor channels={mockChannels} />);

      await user.click(screen.getByRole("button", { name: /new signature/i }));

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
      });

      const nameInput = screen.getByPlaceholderText("e.g., Work, Personal");
      await user.type(nameInput, "My Signature");
      await user.type(
        screen.getByTestId("rich-text-textarea"),
        "<p>Test content</p>",
      );

      // Toggle the default switch
      const defaultSwitch = screen.getByRole("switch");
      await user.click(defaultSwitch);

      const createButtons = screen.getAllByRole("button", { name: /create/i });
      const dialogCreateButton = createButtons.find((btn) =>
        btn.closest('[role="dialog"]'),
      );
      await user.click(dialogCreateButton!);

      await waitFor(() => {
        expect(mockHookState.createSignature).toHaveBeenCalledWith(
          expect.objectContaining({
            isDefault: true,
          }),
        );
      });
    });
  });

  describe("edit signature", () => {
    it("opens edit dialog when clicking edit button on signature", async () => {
      const user = userEvent.setup();
      mockHookState.signatures = [mockSignature];
      render(<SignatureEditor channels={mockChannels} />);

      // Find all edit icons - the first one is the header icon, the second and third are for the signature item
      const editIcons = screen.getAllByTestId("edit-icon");
      // The edit button is the one inside the action buttons div (has 'h-4 w-4' class)
      const editButtonIcon = editIcons.find((icon) =>
        icon.className?.includes("h-4"),
      );
      const editButton = editButtonIcon?.closest("button");

      expect(editButton).toBeInTheDocument();
      await user.click(editButton!);

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
      });
      expect(screen.getByText("Edit Signature")).toBeInTheDocument();
    });

    it("populates form with existing signature data", async () => {
      const user = userEvent.setup();
      mockHookState.signatures = [mockSignature];
      render(<SignatureEditor channels={mockChannels} />);

      const editIcons = screen.getAllByTestId("edit-icon");
      const editButtonIcon = editIcons.find((icon) =>
        icon.className?.includes("h-4"),
      );
      const editButton = editButtonIcon?.closest("button");
      await user.click(editButton!);

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
      });

      const nameInput = screen.getByPlaceholderText("e.g., Work, Personal");
      expect(nameInput).toHaveValue("Work Signature");
    });

    it("calls updateSignature when editing", async () => {
      const user = userEvent.setup();
      mockHookState.signatures = [mockSignature];
      render(<SignatureEditor channels={mockChannels} />);

      const editIcons = screen.getAllByTestId("edit-icon");
      const editButtonIcon = editIcons.find((icon) =>
        icon.className?.includes("h-4"),
      );
      const editButton = editButtonIcon?.closest("button");
      await user.click(editButton!);

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
      });

      // Clear and update the name
      const nameInput = screen.getByPlaceholderText("e.g., Work, Personal");
      await user.clear(nameInput);
      await user.type(nameInput, "Updated Signature");

      const updateButton = screen.getByRole("button", { name: /update/i });
      await user.click(updateButton);

      await waitFor(() => {
        expect(mockHookState.updateSignature).toHaveBeenCalledWith(
          "sig-1",
          expect.objectContaining({
            name: "Updated Signature",
          }),
        );
      });
    });

    it("shows update button instead of create when editing", async () => {
      const user = userEvent.setup();
      mockHookState.signatures = [mockSignature];
      render(<SignatureEditor channels={mockChannels} />);

      const editIcons = screen.getAllByTestId("edit-icon");
      const editButtonIcon = editIcons.find((icon) =>
        icon.className?.includes("h-4"),
      );
      const editButton = editButtonIcon?.closest("button");
      await user.click(editButton!);

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
      });

      expect(
        screen.getByRole("button", { name: /update/i }),
      ).toBeInTheDocument();
    });
  });

  describe("preview mode", () => {
    it("toggles preview mode when clicking preview button", async () => {
      const user = userEvent.setup();
      render(<SignatureEditor channels={mockChannels} />);

      await user.click(screen.getByRole("button", { name: /new signature/i }));

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
      });

      // Initially should show editor
      expect(screen.getByTestId("rich-text-editor")).toBeInTheDocument();

      // Click preview button
      const previewButton = screen.getByRole("button", { name: /preview/i });
      await user.click(previewButton);

      // Editor should be hidden, preview should be shown
      expect(screen.queryByTestId("rich-text-editor")).not.toBeInTheDocument();
    });

    it("shows edit button when in preview mode", async () => {
      const user = userEvent.setup();
      render(<SignatureEditor channels={mockChannels} />);

      await user.click(screen.getByRole("button", { name: /new signature/i }));

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
      });

      // Click preview button
      const previewButton = screen.getByRole("button", { name: /preview/i });
      await user.click(previewButton);

      // Should now show "Edit" instead of "Preview"
      expect(screen.getByRole("button", { name: /edit/i })).toBeInTheDocument();
    });

    it("returns to edit mode when clicking edit button", async () => {
      const user = userEvent.setup();
      render(<SignatureEditor channels={mockChannels} />);

      await user.click(screen.getByRole("button", { name: /new signature/i }));

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
      });

      // Enter preview mode
      await user.click(screen.getByRole("button", { name: /preview/i }));

      // Return to edit mode
      await user.click(screen.getByRole("button", { name: /edit/i }));

      // Editor should be visible again
      expect(screen.getByTestId("rich-text-editor")).toBeInTheDocument();
    });
  });

  describe("HTML sanitization", () => {
    it("sanitizes HTML content in preview", async () => {
      const user = userEvent.setup();
      render(<SignatureEditor channels={mockChannels} />);

      await user.click(screen.getByRole("button", { name: /new signature/i }));

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
      });

      // Add content with script tag
      await user.type(
        screen.getByTestId("rich-text-textarea"),
        '<p>Hello</p><script>alert("xss")</script>',
      );

      // Switch to preview
      await user.click(screen.getByRole("button", { name: /preview/i }));

      // The preview should not contain the script tag
      const dialog = screen.getByRole("dialog");
      expect(dialog.innerHTML).not.toContain("<script>");
    });
  });

  describe("saving state", () => {
    it("shows saving indicator when isSaving is true", async () => {
      const user = userEvent.setup();
      mockHookState.isSaving = true;
      render(<SignatureEditor channels={mockChannels} />);

      await user.click(screen.getByRole("button", { name: /new signature/i }));

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
      });

      // The save button should show "Saving..."
      expect(screen.getByText("Saving...")).toBeInTheDocument();
    });

    it("disables save button when isSaving is true", async () => {
      const user = userEvent.setup();
      mockHookState.isSaving = true;
      render(<SignatureEditor channels={mockChannels} />);

      await user.click(screen.getByRole("button", { name: /new signature/i }));

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
      });

      const saveButton = screen.getByRole("button", { name: /saving/i });
      expect(saveButton).toBeDisabled();
    });
  });

  describe("error handling", () => {
    it("handles createSignature error gracefully", async () => {
      const user = userEvent.setup();
      mockHookState.createSignature.mockRejectedValueOnce(
        new Error("Network error"),
      );
      render(<SignatureEditor channels={mockChannels} />);

      await user.click(screen.getByRole("button", { name: /new signature/i }));

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
      });

      const nameInput = screen.getByPlaceholderText("e.g., Work, Personal");
      await user.type(nameInput, "Test");
      await user.type(
        screen.getByTestId("rich-text-textarea"),
        "<p>Content</p>",
      );

      const createButtons = screen.getAllByRole("button", { name: /create/i });
      const dialogCreateButton = createButtons.find((btn) =>
        btn.closest('[role="dialog"]'),
      );
      await user.click(dialogCreateButton!);

      // Wait for the async operation to complete
      await waitFor(() => {
        expect(mockHookState.createSignature).toHaveBeenCalled();
      });

      // Dialog should remain open on error (no toast.success called)
      expect(toast.success).not.toHaveBeenCalled();
    });

    it("handles deleteSignature error gracefully", async () => {
      const user = userEvent.setup();
      mockHookState.signatures = [mockSignature];
      mockHookState.deleteSignature.mockRejectedValueOnce(
        new Error("Network error"),
      );
      render(<SignatureEditor channels={mockChannels} />);

      const deleteButton = screen.getByTestId("trash-icon").closest("button");
      await user.click(deleteButton!);

      await waitFor(() => {
        expect(mockHookState.deleteSignature).toHaveBeenCalled();
      });

      expect(toast.success).not.toHaveBeenCalled();
    });
  });

  describe("form reset", () => {
    it("resets form when closing and reopening dialog", async () => {
      const user = userEvent.setup();
      render(<SignatureEditor channels={mockChannels} />);

      // Open dialog and fill in form
      await user.click(screen.getByRole("button", { name: /new signature/i }));

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
      });

      const nameInput = screen.getByPlaceholderText("e.g., Work, Personal");
      await user.type(nameInput, "Test Name");

      // Close dialog
      await user.click(screen.getByRole("button", { name: /cancel/i }));

      await waitFor(() => {
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      });

      // Reopen dialog
      await user.click(screen.getByRole("button", { name: /new signature/i }));

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
      });

      // Form should be empty
      const newNameInput = screen.getByPlaceholderText("e.g., Work, Personal");
      expect(newNameInput).toHaveValue("");
    });

    it("resets form after successful save", async () => {
      const user = userEvent.setup();
      render(<SignatureEditor channels={mockChannels} />);

      // Open dialog and create a signature
      await user.click(screen.getByRole("button", { name: /new signature/i }));

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
      });

      const nameInput = screen.getByPlaceholderText("e.g., Work, Personal");
      await user.type(nameInput, "Test");
      await user.type(
        screen.getByTestId("rich-text-textarea"),
        "<p>Content</p>",
      );

      const createButtons = screen.getAllByRole("button", { name: /create/i });
      const dialogCreateButton = createButtons.find((btn) =>
        btn.closest('[role="dialog"]'),
      );
      await user.click(dialogCreateButton!);

      await waitFor(() => {
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      });

      // Reopen dialog
      await user.click(screen.getByRole("button", { name: /new signature/i }));

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
      });

      // Form should be empty
      const newNameInput = screen.getByPlaceholderText("e.g., Work, Personal");
      expect(newNameInput).toHaveValue("");
    });

    it("resets preview mode when closing dialog", async () => {
      const user = userEvent.setup();
      render(<SignatureEditor channels={mockChannels} />);

      await user.click(screen.getByRole("button", { name: /new signature/i }));

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
      });

      // Enter preview mode
      await user.click(screen.getByRole("button", { name: /preview/i }));
      expect(screen.queryByTestId("rich-text-editor")).not.toBeInTheDocument();

      // Close dialog
      await user.click(screen.getByRole("button", { name: /cancel/i }));

      // Reopen dialog
      await user.click(screen.getByRole("button", { name: /new signature/i }));

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
      });

      // Should be in edit mode, not preview
      expect(screen.getByTestId("rich-text-editor")).toBeInTheDocument();
    });
  });

  describe("channel selector", () => {
    it("shows all channels option in dialog", async () => {
      const user = userEvent.setup();
      render(<SignatureEditor channels={mockChannels} />);

      await user.click(screen.getByRole("button", { name: /new signature/i }));

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
      });

      // The select should show "All Channels (Global)" by default
      expect(screen.getByText("All Channels (Global)")).toBeInTheDocument();
    });
  });

  describe("default signature loading", () => {
    it("loads existing signature data into form when editing", async () => {
      const user = userEvent.setup();
      const signatureWithChannel: EmailSignature = {
        ...mockSignature,
        channelId: "channel-1",
        isDefault: true,
      };
      mockHookState.signatures = [signatureWithChannel];
      render(<SignatureEditor channels={mockChannels} />);

      const editIcons = screen.getAllByTestId("edit-icon");
      const editButtonIcon = editIcons.find((icon) =>
        icon.className?.includes("h-4"),
      );
      const editButton = editButtonIcon?.closest("button");
      await user.click(editButton!);

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
      });

      // Verify all fields are populated
      const nameInput = screen.getByPlaceholderText("e.g., Work, Personal");
      expect(nameInput).toHaveValue("Work Signature");
      expect(screen.getByRole("switch")).toHaveAttribute(
        "data-state",
        "checked",
      );
    });
  });
});
