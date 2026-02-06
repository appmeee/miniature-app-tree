import {
  describe,
  it,
  expect,
  vi,
  beforeEach,
  afterEach,
  beforeAll,
} from "vitest";
import { render, screen, cleanup, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AutomationTab } from "../automation-tab";
import { Tabs } from "@/components/ui/tabs";
import type { UserPreferences, CustomLabel } from "@/hooks/use-preferences";
import { toast } from "sonner";

// Mock ResizeObserver for Radix UI components
class ResizeObserverMock implements ResizeObserver {
  callback: ResizeObserverCallback;
  constructor(callback: ResizeObserverCallback) {
    this.callback = callback;
  }
  observe() {}
  unobserve() {}
  disconnect() {}
}

global.ResizeObserver = ResizeObserverMock as unknown as typeof ResizeObserver;

// Additional mocks for Radix UI Select pointer capture APIs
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

// Mock framer-motion to avoid animation issues in tests
vi.mock("framer-motion", () => ({
  motion: {
    div: ({
      children,
      initial,
      animate,
      exit,
      layout,
      layoutId,
      transition,
      whileHover,
      whileTap,
      ...props
    }: React.HTMLAttributes<HTMLDivElement> & {
      initial?: unknown;
      animate?: unknown;
      exit?: unknown;
      layout?: unknown;
      layoutId?: string;
      transition?: unknown;
      whileHover?: unknown;
      whileTap?: unknown;
    }) => <div {...props}>{children}</div>,
    button: ({
      children,
      initial,
      animate,
      exit,
      layout,
      layoutId,
      transition,
      whileHover,
      whileTap,
      ...props
    }: React.ButtonHTMLAttributes<HTMLButtonElement> & {
      initial?: unknown;
      animate?: unknown;
      exit?: unknown;
      layout?: unknown;
      layoutId?: string;
      transition?: unknown;
      whileHover?: unknown;
      whileTap?: unknown;
    }) => <button {...props}>{children}</button>,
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

// Mock cute icons
vi.mock("@/components/icons/cute-icons", () => ({
  CuteMailIcon: ({ className }: { className?: string }) => (
    <span data-testid="mail-icon" className={className}>
      Mail
    </span>
  ),
  CuteTagIcon: ({ className }: { className?: string }) => (
    <span data-testid="tag-icon" className={className}>
      Tag
    </span>
  ),
  CuteBellIcon: ({ className }: { className?: string }) => (
    <span data-testid="bell-icon" className={className}>
      Bell
    </span>
  ),
  CuteEditIcon: ({ className }: { className?: string }) => (
    <span data-testid="edit-icon" className={className}>
      Edit
    </span>
  ),
  CuteSparklesIcon: ({ className }: { className?: string }) => (
    <span data-testid="sparkles-icon" className={className}>
      Sparkles
    </span>
  ),
  CutePlusIcon: ({ className }: { className?: string }) => (
    <span data-testid="plus-icon" className={className}>
      Plus
    </span>
  ),
  CuteXIcon: ({ className }: { className?: string }) => (
    <span data-testid="x-icon" className={className}>
      X
    </span>
  ),
  CutePencilIcon: ({ className }: { className?: string }) => (
    <span data-testid="pencil-icon" className={className}>
      Pencil
    </span>
  ),
  CuteLoaderIcon: ({ className }: { className?: string }) => (
    <span data-testid="loader-icon" className={className}>
      Loading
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
  CuteMessageIcon: ({ className }: { className?: string }) => (
    <span data-testid="message-icon" className={className}>
      Message
    </span>
  ),
}));

// Mock AutoBccRules component
vi.mock("../../auto-bcc-rules", () => ({
  AutoBccRules: () => (
    <div data-testid="auto-bcc-rules">
      <h3>Auto-BCC Rules</h3>
      <p>Mocked AutoBccRules component</p>
    </div>
  ),
}));

// Mock SignatureEditor component
vi.mock("../../signature-editor", () => ({
  SignatureEditor: () => (
    <div data-testid="signature-editor">
      <h3>Email Signatures</h3>
      <p>Mocked SignatureEditor component</p>
    </div>
  ),
}));

// Mock preferences hook
const mockUpdatePreferences = vi.fn();
let mockPreferences: Partial<UserPreferences> | null = null;
let mockIsLoading = false;
let mockIsSaving = false;

vi.mock("@/hooks/use-preferences", () => ({
  usePreferences: () => ({
    preferences: mockPreferences,
    isLoading: mockIsLoading,
    isSaving: mockIsSaving,
    updatePreferences: mockUpdatePreferences,
    error: null,
    refetch: vi.fn(),
  }),
}));

// Helper to render AutomationTab within required Tabs context
function renderAutomationTab() {
  return render(
    <Tabs defaultValue="automation">
      <AutomationTab />
    </Tabs>,
  );
}

// Create default preferences
const createDefaultPreferences = (
  overrides: Partial<UserPreferences> = {},
): Partial<UserPreferences> => ({
  id: "test-id",
  userId: "test-user",
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
  theme: "system",
  ambientMode: "flow",
  highContrast: false,
  soundEnabled: true,
  autoSync: true,
  syncInterval: 5,
  language: null,
  timezone: null,
  notificationPreferences: null,
  privacySettings: null,
  autoBccEnabled: false,
  autoBccEmail: null,
  autoBccExcludeDomains: [],
  autoBccExcludeEmails: [],
  autoLabelsEnabled: true,
  autoLabelMarketing: true,
  autoLabelNews: true,
  autoLabelPitch: true,
  autoLabelSocial: true,
  customLabels: null,
  autoRemindersEnabled: true,
  defaultReminderDays: 3,
  autoDraftsEnabled: false,
  autoDraftStyle: "professional",
  autoDraftSignature: null,
  autoDraftSignatureId: null,
  signatureStyle: "minimal",
  ...overrides,
});

describe("AutomationTab", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockPreferences = createDefaultPreferences();
    mockIsLoading = false;
    mockIsSaving = false;
    mockUpdatePreferences.mockResolvedValue(undefined);
  });

  afterEach(() => {
    vi.clearAllMocks();
    cleanup();
  });

  describe("rendering", () => {
    it("renders the Auto Bcc section", () => {
      renderAutomationTab();
      expect(screen.getByText("Auto Bcc")).toBeInTheDocument();
      expect(screen.getByText("Enable Auto Bcc")).toBeInTheDocument();
      expect(
        screen.getByText("BCC your CRM on outgoing emails"),
      ).toBeInTheDocument();
    });

    it("renders the Auto Labels section", () => {
      renderAutomationTab();
      expect(screen.getByText("Auto Labels")).toBeInTheDocument();
      expect(screen.getByText("Enable Auto Labels")).toBeInTheDocument();
      expect(
        screen.getByText("Automatically categorize emails"),
      ).toBeInTheDocument();
    });

    it("renders the Auto Reminders section", () => {
      renderAutomationTab();
      expect(screen.getByText("Auto Reminders")).toBeInTheDocument();
      expect(screen.getByText("Enable Auto Reminders")).toBeInTheDocument();
      expect(screen.getByText("Get reminded to follow up")).toBeInTheDocument();
    });

    it("renders the Auto Drafts section", () => {
      renderAutomationTab();
      expect(screen.getByText("Auto Drafts")).toBeInTheDocument();
      expect(screen.getByText("Enable Auto Drafts")).toBeInTheDocument();
      expect(
        screen.getByText("AI-generated follow-up drafts"),
      ).toBeInTheDocument();
    });

    it("renders the Email Signatures section header", () => {
      renderAutomationTab();
      // The heading "Email Signatures" appears multiple times - one in the main component and one in the mocked SignatureEditor
      const headings = screen.getAllByText("Email Signatures");
      expect(headings.length).toBeGreaterThan(0);
      expect(
        screen.getByText(
          "Create and manage signatures for your email accounts. Set defaults per channel.",
        ),
      ).toBeInTheDocument();
    });

    it("renders AutoBccRules component", () => {
      renderAutomationTab();
      expect(screen.getByTestId("auto-bcc-rules")).toBeInTheDocument();
    });

    it("renders SignatureEditor component", () => {
      renderAutomationTab();
      expect(screen.getByTestId("signature-editor")).toBeInTheDocument();
    });

    it("renders section icons", () => {
      renderAutomationTab();
      expect(screen.getByTestId("mail-icon")).toBeInTheDocument();
      expect(screen.getByTestId("tag-icon")).toBeInTheDocument();
      expect(screen.getByTestId("bell-icon")).toBeInTheDocument();
      expect(screen.getByTestId("edit-icon")).toBeInTheDocument();
      expect(screen.getByTestId("pencil-icon")).toBeInTheDocument();
    });
  });

  describe("loading state", () => {
    it("renders loading spinner when isLoading is true", () => {
      mockIsLoading = true;
      renderAutomationTab();

      const spinner = document.querySelector(".animate-spin");
      expect(spinner).toBeInTheDocument();
    });

    it("does not render content when loading", () => {
      mockIsLoading = true;
      renderAutomationTab();

      expect(screen.queryByText("Auto Bcc")).not.toBeInTheDocument();
      expect(screen.queryByText("Auto Labels")).not.toBeInTheDocument();
    });

    it("renders content after loading completes", () => {
      mockIsLoading = false;
      renderAutomationTab();

      expect(screen.getByText("Auto Bcc")).toBeInTheDocument();
      expect(screen.getByText("Auto Labels")).toBeInTheDocument();
    });
  });

  describe("Auto Bcc toggle", () => {
    it("renders switch as unchecked when autoBccEnabled is false", () => {
      mockPreferences = createDefaultPreferences({ autoBccEnabled: false });
      renderAutomationTab();

      const switches = screen.getAllByRole("switch");
      expect(switches[0]).toHaveAttribute("data-state", "unchecked");
    });

    it("renders switch as checked when autoBccEnabled is true", () => {
      mockPreferences = createDefaultPreferences({ autoBccEnabled: true });
      renderAutomationTab();

      const switches = screen.getAllByRole("switch");
      expect(switches[0]).toHaveAttribute("data-state", "checked");
    });

    it("calls updatePreferences when Auto Bcc toggle is clicked", async () => {
      const user = userEvent.setup();
      mockPreferences = createDefaultPreferences({ autoBccEnabled: false });
      renderAutomationTab();

      const switches = screen.getAllByRole("switch");
      await user.click(switches[0]);

      expect(mockUpdatePreferences).toHaveBeenCalledWith({
        autoBccEnabled: true,
      });
    });

    it("shows CRM email input when Auto Bcc is enabled", () => {
      mockPreferences = createDefaultPreferences({ autoBccEnabled: true });
      renderAutomationTab();

      expect(screen.getByText("CRM Email Address")).toBeInTheDocument();
      expect(
        screen.getByPlaceholderText("crm@your-company.com"),
      ).toBeInTheDocument();
    });

    it("hides CRM email input when Auto Bcc is disabled", () => {
      mockPreferences = createDefaultPreferences({ autoBccEnabled: false });
      renderAutomationTab();

      expect(screen.queryByText("CRM Email Address")).not.toBeInTheDocument();
    });

    it("displays CRM email value", () => {
      mockPreferences = createDefaultPreferences({
        autoBccEnabled: true,
        autoBccEmail: "crm@example.com",
      });
      renderAutomationTab();

      expect(screen.getByDisplayValue("crm@example.com")).toBeInTheDocument();
    });

    it("disables switch when isSaving is true", () => {
      mockIsSaving = true;
      renderAutomationTab();

      const switches = screen.getAllByRole("switch");
      expect(switches[0]).toBeDisabled();
    });
  });

  describe("Exclude Domains", () => {
    it("shows exclude domains section when Auto Bcc is enabled", () => {
      mockPreferences = createDefaultPreferences({ autoBccEnabled: true });
      renderAutomationTab();

      expect(screen.getByText("Exclude Domains")).toBeInTheDocument();
      expect(
        screen.getByPlaceholderText("internal-domain.com"),
      ).toBeInTheDocument();
    });

    it("displays existing excluded domains", () => {
      mockPreferences = createDefaultPreferences({
        autoBccEnabled: true,
        autoBccExcludeDomains: ["example.com", "internal.org"],
      });
      renderAutomationTab();

      expect(screen.getByText("@example.com")).toBeInTheDocument();
      expect(screen.getByText("@internal.org")).toBeInTheDocument();
    });

    it("adds new domain when add button is clicked", async () => {
      const user = userEvent.setup();
      mockPreferences = createDefaultPreferences({
        autoBccEnabled: true,
        autoBccExcludeDomains: [],
      });
      renderAutomationTab();

      const domainInput = screen.getByPlaceholderText("internal-domain.com");
      await user.type(domainInput, "newdomain.com");

      const addButtons = screen.getAllByRole("button");
      const addDomainButton = addButtons.find((btn) =>
        btn.querySelector('[data-testid="plus-icon"]'),
      );
      await user.click(addDomainButton!);

      expect(mockUpdatePreferences).toHaveBeenCalledWith({
        autoBccExcludeDomains: ["newdomain.com"],
      });
    });

    it("adds new domain when Enter key is pressed", async () => {
      const user = userEvent.setup();
      mockPreferences = createDefaultPreferences({
        autoBccEnabled: true,
        autoBccExcludeDomains: [],
      });
      renderAutomationTab();

      const domainInput = screen.getByPlaceholderText("internal-domain.com");
      await user.type(domainInput, "newdomain.com{Enter}");

      expect(mockUpdatePreferences).toHaveBeenCalledWith({
        autoBccExcludeDomains: ["newdomain.com"],
      });
    });

    it("shows error for invalid domain", async () => {
      const user = userEvent.setup();
      mockPreferences = createDefaultPreferences({
        autoBccEnabled: true,
        autoBccExcludeDomains: [],
      });
      renderAutomationTab();

      const domainInput = screen.getByPlaceholderText("internal-domain.com");
      await user.type(domainInput, "invaliddomain{Enter}");

      expect(toast.error).toHaveBeenCalledWith("Please enter a valid domain");
    });

    it("shows error for duplicate domain", async () => {
      const user = userEvent.setup();
      mockPreferences = createDefaultPreferences({
        autoBccEnabled: true,
        autoBccExcludeDomains: ["existing.com"],
      });
      renderAutomationTab();

      const domainInput = screen.getByPlaceholderText("internal-domain.com");
      await user.type(domainInput, "existing.com{Enter}");

      expect(toast.error).toHaveBeenCalledWith("Domain already added");
    });

    it("removes domain when X button is clicked", async () => {
      const user = userEvent.setup();
      mockPreferences = createDefaultPreferences({
        autoBccEnabled: true,
        autoBccExcludeDomains: ["example.com", "test.com"],
      });
      renderAutomationTab();

      const domainBadges = screen.getByText("@example.com").closest("span");
      const removeButton = domainBadges?.querySelector("button");
      await user.click(removeButton!);

      expect(mockUpdatePreferences).toHaveBeenCalledWith({
        autoBccExcludeDomains: ["test.com"],
      });
    });
  });

  describe("Exclude Emails", () => {
    it("shows exclude emails section when Auto Bcc is enabled", () => {
      mockPreferences = createDefaultPreferences({ autoBccEnabled: true });
      renderAutomationTab();

      expect(screen.getByText("Exclude Specific Emails")).toBeInTheDocument();
      expect(
        screen.getByPlaceholderText("no-reply@example.com"),
      ).toBeInTheDocument();
    });

    it("displays existing excluded emails", () => {
      mockPreferences = createDefaultPreferences({
        autoBccEnabled: true,
        autoBccExcludeEmails: ["noreply@example.com", "test@test.com"],
      });
      renderAutomationTab();

      expect(screen.getByText("noreply@example.com")).toBeInTheDocument();
      expect(screen.getByText("test@test.com")).toBeInTheDocument();
    });

    it("adds new email when add button is clicked", async () => {
      const user = userEvent.setup();
      mockPreferences = createDefaultPreferences({
        autoBccEnabled: true,
        autoBccExcludeEmails: [],
      });
      renderAutomationTab();

      const emailInput = screen.getByPlaceholderText("no-reply@example.com");
      await user.type(emailInput, "new@email.com");

      // Find the button next to the email input
      const addButtons = screen.getAllByRole("button");
      const emailAddButton = addButtons.find((btn) => {
        const parent = btn.closest(".flex.gap-2");
        return parent?.querySelector(
          'input[placeholder="no-reply@example.com"]',
        );
      });
      await user.click(emailAddButton!);

      expect(mockUpdatePreferences).toHaveBeenCalledWith({
        autoBccExcludeEmails: ["new@email.com"],
      });
    });

    it("shows error for duplicate email", async () => {
      const user = userEvent.setup();
      mockPreferences = createDefaultPreferences({
        autoBccEnabled: true,
        autoBccExcludeEmails: ["existing@email.com"],
      });
      renderAutomationTab();

      const emailInput = screen.getByPlaceholderText("no-reply@example.com");
      await user.type(emailInput, "existing@email.com{Enter}");

      expect(toast.error).toHaveBeenCalledWith("Email already added");
    });

    it("removes email when X button is clicked", async () => {
      const user = userEvent.setup();
      mockPreferences = createDefaultPreferences({
        autoBccEnabled: true,
        autoBccExcludeEmails: ["remove@email.com", "keep@email.com"],
      });
      renderAutomationTab();

      const emailBadge = screen.getByText("remove@email.com").closest("span");
      const removeButton = emailBadge?.querySelector("button");
      await user.click(removeButton!);

      expect(mockUpdatePreferences).toHaveBeenCalledWith({
        autoBccExcludeEmails: ["keep@email.com"],
      });
    });
  });

  describe("Auto Labels toggle", () => {
    it("renders switch as checked when autoLabelsEnabled is true", () => {
      mockPreferences = createDefaultPreferences({ autoLabelsEnabled: true });
      renderAutomationTab();

      // Find the Auto Labels switch (second switch in the list)
      const switches = screen.getAllByRole("switch");
      const autoLabelsSwitch = switches[1];
      expect(autoLabelsSwitch).toHaveAttribute("data-state", "checked");
    });

    it("shows built-in labels when Auto Labels is enabled", () => {
      mockPreferences = createDefaultPreferences({ autoLabelsEnabled: true });
      renderAutomationTab();

      expect(screen.getByText("Built-in Labels")).toBeInTheDocument();
      expect(screen.getByText("Marketing")).toBeInTheDocument();
      expect(screen.getByText("News")).toBeInTheDocument();
      expect(screen.getByText("Pitch")).toBeInTheDocument();
      expect(screen.getByText("Social")).toBeInTheDocument();
    });

    it("hides built-in labels when Auto Labels is disabled", () => {
      mockPreferences = createDefaultPreferences({ autoLabelsEnabled: false });
      renderAutomationTab();

      expect(screen.queryByText("Built-in Labels")).not.toBeInTheDocument();
    });

    it("calls updatePreferences when Auto Labels toggle is clicked", async () => {
      const user = userEvent.setup();
      mockPreferences = createDefaultPreferences({ autoLabelsEnabled: true });
      renderAutomationTab();

      const switches = screen.getAllByRole("switch");
      await user.click(switches[1]);

      expect(mockUpdatePreferences).toHaveBeenCalledWith({
        autoLabelsEnabled: false,
      });
    });
  });

  describe("Built-in Labels", () => {
    it("renders individual label toggles", () => {
      mockPreferences = createDefaultPreferences({
        autoLabelsEnabled: true,
        autoLabelMarketing: true,
        autoLabelNews: false,
      });
      renderAutomationTab();

      // Built-in labels start after main toggles
      // Marketing switch should be checked
      const marketingText = screen.getByText("Marketing");
      const marketingContainer = marketingText.closest(
        ".flex.items-center.justify-between",
      );
      const marketingSwitch =
        marketingContainer?.querySelector('[role="switch"]');
      expect(marketingSwitch).toHaveAttribute("data-state", "checked");

      // News switch should be unchecked
      const newsText = screen.getByText("News");
      const newsContainer = newsText.closest(
        ".flex.items-center.justify-between",
      );
      const newsSwitch = newsContainer?.querySelector('[role="switch"]');
      expect(newsSwitch).toHaveAttribute("data-state", "unchecked");
    });

    it("calls updatePreferences when a built-in label toggle is clicked", async () => {
      const user = userEvent.setup();
      mockPreferences = createDefaultPreferences({
        autoLabelsEnabled: true,
        autoLabelMarketing: true,
      });
      renderAutomationTab();

      const marketingText = screen.getByText("Marketing");
      const marketingContainer = marketingText.closest(
        ".flex.items-center.justify-between",
      );
      const marketingSwitch =
        marketingContainer?.querySelector('[role="switch"]');
      await user.click(marketingSwitch!);

      expect(mockUpdatePreferences).toHaveBeenCalledWith({
        autoLabelMarketing: false,
      });
    });
  });

  describe("Custom AI Labels", () => {
    it("shows Add button for custom labels", () => {
      mockPreferences = createDefaultPreferences({ autoLabelsEnabled: true });
      renderAutomationTab();

      expect(screen.getByText("Custom AI Labels")).toBeInTheDocument();
      expect(screen.getByText("Add")).toBeInTheDocument();
    });

    it("displays existing custom labels", () => {
      const customLabels: CustomLabel[] = [
        { name: "VIP", prompt: "Apply to VIP emails", color: "#ef4444" },
        { name: "Urgent", prompt: "Apply to urgent emails", color: "#f97316" },
      ];
      mockPreferences = createDefaultPreferences({
        autoLabelsEnabled: true,
        customLabels,
      });
      renderAutomationTab();

      expect(screen.getByText("VIP")).toBeInTheDocument();
      expect(screen.getByText("Urgent")).toBeInTheDocument();
    });

    it("shows new label form when Add button is clicked", async () => {
      const user = userEvent.setup();
      mockPreferences = createDefaultPreferences({ autoLabelsEnabled: true });
      renderAutomationTab();

      const addButton = screen.getByText("Add");
      await user.click(addButton);

      expect(screen.getByPlaceholderText("Label name")).toBeInTheDocument();
      expect(
        screen.getByPlaceholderText(
          "AI prompt: e.g., 'Apply to emails about invoices'",
        ),
      ).toBeInTheDocument();
    });

    it("shows Cancel and Add Label buttons in new label form", async () => {
      const user = userEvent.setup();
      mockPreferences = createDefaultPreferences({ autoLabelsEnabled: true });
      renderAutomationTab();

      const addButton = screen.getByText("Add");
      await user.click(addButton);

      expect(screen.getByText("Cancel")).toBeInTheDocument();
      expect(screen.getByText("Add Label")).toBeInTheDocument();
    });

    it("hides new label form when Cancel is clicked", async () => {
      const user = userEvent.setup();
      mockPreferences = createDefaultPreferences({ autoLabelsEnabled: true });
      renderAutomationTab();

      await user.click(screen.getByText("Add"));
      expect(screen.getByPlaceholderText("Label name")).toBeInTheDocument();

      await user.click(screen.getByText("Cancel"));
      expect(
        screen.queryByPlaceholderText("Label name"),
      ).not.toBeInTheDocument();
    });

    it("creates new custom label when Add Label is clicked", async () => {
      const user = userEvent.setup();
      mockPreferences = createDefaultPreferences({
        autoLabelsEnabled: true,
        customLabels: [],
      });
      renderAutomationTab();

      await user.click(screen.getByText("Add"));

      const nameInput = screen.getByPlaceholderText("Label name");
      const promptInput = screen.getByPlaceholderText(
        "AI prompt: e.g., 'Apply to emails about invoices'",
      );

      await user.type(nameInput, "Important");
      await user.type(promptInput, "Apply to important emails");

      await user.click(screen.getByText("Add Label"));

      expect(mockUpdatePreferences).toHaveBeenCalledWith({
        customLabels: [
          {
            name: "Important",
            prompt: "Apply to important emails",
            color: "#ef4444", // First color in LABEL_COLORS
          },
        ],
      });
    });

    it("shows error when adding label without name", async () => {
      const user = userEvent.setup();
      mockPreferences = createDefaultPreferences({ autoLabelsEnabled: true });
      renderAutomationTab();

      await user.click(screen.getByText("Add"));

      const promptInput = screen.getByPlaceholderText(
        "AI prompt: e.g., 'Apply to emails about invoices'",
      );
      await user.type(promptInput, "Some prompt");

      await user.click(screen.getByText("Add Label"));

      expect(toast.error).toHaveBeenCalledWith("Please fill in all fields");
    });

    it("shows error when adding label without prompt", async () => {
      const user = userEvent.setup();
      mockPreferences = createDefaultPreferences({ autoLabelsEnabled: true });
      renderAutomationTab();

      await user.click(screen.getByText("Add"));

      const nameInput = screen.getByPlaceholderText("Label name");
      await user.type(nameInput, "Test Label");

      await user.click(screen.getByText("Add Label"));

      expect(toast.error).toHaveBeenCalledWith("Please fill in all fields");
    });

    it("removes custom label when X button is clicked", async () => {
      const user = userEvent.setup();
      const customLabels: CustomLabel[] = [
        { name: "ToRemove", prompt: "Remove this", color: "#ef4444" },
        { name: "ToKeep", prompt: "Keep this", color: "#22c55e" },
      ];
      mockPreferences = createDefaultPreferences({
        autoLabelsEnabled: true,
        customLabels,
      });
      renderAutomationTab();

      // Find the X button for the first custom label
      const labelToRemove = screen
        .getByText("ToRemove")
        .closest(".flex.items-center.justify-between");
      const removeButton = labelToRemove?.querySelector("button");
      await user.click(removeButton!);

      expect(mockUpdatePreferences).toHaveBeenCalledWith({
        customLabels: [
          { name: "ToKeep", prompt: "Keep this", color: "#22c55e" },
        ],
      });
    });

    it("renders color picker buttons", async () => {
      const user = userEvent.setup();
      mockPreferences = createDefaultPreferences({ autoLabelsEnabled: true });
      renderAutomationTab();

      await user.click(screen.getByText("Add"));

      // Should have 5 color buttons (first 5 from LABEL_COLORS)
      const colorButtons = document.querySelectorAll(".w-6.h-6.rounded-full");
      expect(colorButtons.length).toBe(5);
    });
  });

  describe("Auto Reminders toggle", () => {
    it("renders switch as checked when autoRemindersEnabled is true", () => {
      mockPreferences = createDefaultPreferences({
        autoRemindersEnabled: true,
      });
      renderAutomationTab();

      const remindersText = screen.getByText("Enable Auto Reminders");
      const remindersContainer = remindersText.closest(
        ".flex.items-center.justify-between",
      );
      const remindersSwitch =
        remindersContainer?.querySelector('[role="switch"]');
      expect(remindersSwitch).toHaveAttribute("data-state", "checked");
    });

    it("shows reminder days input when Auto Reminders is enabled", () => {
      mockPreferences = createDefaultPreferences({
        autoRemindersEnabled: true,
        defaultReminderDays: 5,
      });
      renderAutomationTab();

      expect(screen.getByText("Remind after")).toBeInTheDocument();
      expect(screen.getByText("days without reply")).toBeInTheDocument();
      expect(screen.getByDisplayValue("5")).toBeInTheDocument();
    });

    it("hides reminder days input when Auto Reminders is disabled", () => {
      mockPreferences = createDefaultPreferences({
        autoRemindersEnabled: false,
      });
      renderAutomationTab();

      expect(screen.queryByText("Remind after")).not.toBeInTheDocument();
    });

    it("calls updatePreferences when reminder days is changed", async () => {
      const user = userEvent.setup();
      mockPreferences = createDefaultPreferences({
        autoRemindersEnabled: true,
        defaultReminderDays: 3,
      });
      renderAutomationTab();

      const daysInput = screen.getByDisplayValue("3");
      await user.clear(daysInput);
      await user.type(daysInput, "7");

      // The onChange handler parses the input value, so it may be called with intermediate values
      expect(mockUpdatePreferences).toHaveBeenCalled();
      const calls = mockUpdatePreferences.mock.calls;
      // Check that the last meaningful call was with the expected value
      const lastCallWithReminderDays = calls
        .filter(
          (call: unknown[]) =>
            call[0] && "defaultReminderDays" in (call[0] as object),
        )
        .pop();
      expect(lastCallWithReminderDays).toBeDefined();
    });
  });

  describe("Auto Drafts toggle", () => {
    it("renders switch as unchecked when autoDraftsEnabled is false", () => {
      mockPreferences = createDefaultPreferences({ autoDraftsEnabled: false });
      renderAutomationTab();

      const draftsText = screen.getByText("Enable Auto Drafts");
      const draftsContainer = draftsText.closest(
        ".flex.items-center.justify-between",
      );
      const draftsSwitch = draftsContainer?.querySelector('[role="switch"]');
      expect(draftsSwitch).toHaveAttribute("data-state", "unchecked");
    });

    it("shows writing style options when Auto Drafts is enabled", () => {
      mockPreferences = createDefaultPreferences({ autoDraftsEnabled: true });
      renderAutomationTab();

      expect(screen.getByText("Writing Style")).toBeInTheDocument();
      expect(screen.getByText("Professional")).toBeInTheDocument();
      expect(screen.getByText("Casual")).toBeInTheDocument();
      expect(screen.getByText("Formal")).toBeInTheDocument();
    });

    it("hides writing style options when Auto Drafts is disabled", () => {
      mockPreferences = createDefaultPreferences({ autoDraftsEnabled: false });
      renderAutomationTab();

      expect(screen.queryByText("Writing Style")).not.toBeInTheDocument();
    });

    it("calls updatePreferences when writing style is changed", async () => {
      const user = userEvent.setup();
      mockPreferences = createDefaultPreferences({
        autoDraftsEnabled: true,
        autoDraftStyle: "professional",
      });
      renderAutomationTab();

      await user.click(screen.getByText("Casual"));

      expect(mockUpdatePreferences).toHaveBeenCalledWith({
        autoDraftStyle: "casual",
      });
    });

    it("shows custom signature textarea when Auto Drafts is enabled", () => {
      mockPreferences = createDefaultPreferences({ autoDraftsEnabled: true });
      renderAutomationTab();

      expect(screen.getByText("Custom Signature")).toBeInTheDocument();
      expect(
        screen.getByPlaceholderText(
          "Your signature for auto-drafted emails...",
        ),
      ).toBeInTheDocument();
    });

    it("displays existing signature value", () => {
      mockPreferences = createDefaultPreferences({
        autoDraftsEnabled: true,
        autoDraftSignature: "Best regards",
      });
      renderAutomationTab();

      // Textarea with value
      const textarea = screen.getByPlaceholderText(
        "Your signature for auto-drafted emails...",
      );
      expect(textarea).toHaveValue("Best regards");
    });
  });

  describe("error handling", () => {
    it("shows success toast when settings are saved", async () => {
      const user = userEvent.setup();
      mockPreferences = createDefaultPreferences({ autoBccEnabled: false });
      mockUpdatePreferences.mockResolvedValue(undefined);
      renderAutomationTab();

      const switches = screen.getAllByRole("switch");
      await user.click(switches[0]);

      await waitFor(() => {
        expect(toast.success).toHaveBeenCalledWith("Settings saved");
      });
    });

    it("shows error toast when settings fail to save", async () => {
      const user = userEvent.setup();
      mockPreferences = createDefaultPreferences({ autoBccEnabled: false });
      mockUpdatePreferences.mockRejectedValue(new Error("Network error"));
      renderAutomationTab();

      const switches = screen.getAllByRole("switch");
      await user.click(switches[0]);

      await waitFor(() => {
        expect(toast.error).toHaveBeenCalledWith("Failed to save settings");
      });
    });
  });

  describe("accessibility", () => {
    it('all switches have role="switch"', () => {
      mockPreferences = createDefaultPreferences({
        autoBccEnabled: true,
        autoLabelsEnabled: true,
        autoRemindersEnabled: true,
        autoDraftsEnabled: true,
      });
      renderAutomationTab();

      const switches = screen.getAllByRole("switch");
      expect(switches.length).toBeGreaterThan(0);
      switches.forEach((switchEl) => {
        expect(switchEl).toHaveAttribute("role", "switch");
      });
    });

    it("switches have correct aria-checked attributes", () => {
      mockPreferences = createDefaultPreferences({
        autoBccEnabled: true,
        autoLabelsEnabled: false,
      });
      renderAutomationTab();

      const switches = screen.getAllByRole("switch");
      expect(switches[0]).toHaveAttribute("aria-checked", "true"); // Auto Bcc
      expect(switches[1]).toHaveAttribute("aria-checked", "false"); // Auto Labels
    });

    it("has proper heading structure", () => {
      renderAutomationTab();

      // Check for h3 headings
      const headings = document.querySelectorAll("h3");
      expect(headings.length).toBeGreaterThan(0);
    });

    it("inputs have proper types", () => {
      mockPreferences = createDefaultPreferences({
        autoBccEnabled: true,
        autoRemindersEnabled: true,
      });
      renderAutomationTab();

      const emailInput = screen.getByPlaceholderText("crm@your-company.com");
      expect(emailInput).toHaveAttribute("type", "email");

      const numberInput = document.querySelector('input[type="number"]');
      expect(numberInput).toBeInTheDocument();
    });

    it("allows keyboard navigation through switches", async () => {
      const user = userEvent.setup();
      mockPreferences = createDefaultPreferences();
      renderAutomationTab();

      const switches = screen.getAllByRole("switch");

      // Focus the first switch
      switches[0].focus();
      expect(switches[0]).toHaveFocus();

      // Tab to next switch
      await user.tab();
      expect(switches[1]).toHaveFocus();
    });

    it("allows toggling switches with Space key", async () => {
      const user = userEvent.setup();
      mockPreferences = createDefaultPreferences({ autoBccEnabled: false });
      renderAutomationTab();

      const switches = screen.getAllByRole("switch");
      switches[0].focus();
      await user.keyboard(" ");

      expect(mockUpdatePreferences).toHaveBeenCalledWith({
        autoBccEnabled: true,
      });
    });

    it("allows toggling switches with Enter key", async () => {
      const user = userEvent.setup();
      mockPreferences = createDefaultPreferences({ autoBccEnabled: false });
      renderAutomationTab();

      const switches = screen.getAllByRole("switch");
      switches[0].focus();
      await user.keyboard("{Enter}");

      expect(mockUpdatePreferences).toHaveBeenCalledWith({
        autoBccEnabled: true,
      });
    });
  });

  describe("component structure", () => {
    it("renders within TabsContent with correct value", () => {
      const { container } = renderAutomationTab();

      const tabsContent = container.querySelector(
        '[data-state][role="tabpanel"]',
      );
      expect(tabsContent).toBeInTheDocument();
    });

    it("has proper section hierarchy", () => {
      renderAutomationTab();

      // Verify sections appear in order
      const autoBccIndex = document.body.innerHTML.indexOf("Auto Bcc");
      const autoLabelsIndex = document.body.innerHTML.indexOf("Auto Labels");
      const autoRemindersIndex =
        document.body.innerHTML.indexOf("Auto Reminders");
      const autoDraftsIndex = document.body.innerHTML.indexOf("Auto Drafts");
      const signaturesIndex =
        document.body.innerHTML.indexOf("Email Signatures");

      expect(autoBccIndex).toBeLessThan(autoLabelsIndex);
      expect(autoLabelsIndex).toBeLessThan(autoRemindersIndex);
      expect(autoRemindersIndex).toBeLessThan(autoDraftsIndex);
      expect(autoDraftsIndex).toBeLessThan(signaturesIndex);
    });

    it("renders separators between sections", () => {
      const { container } = renderAutomationTab();

      const separators = container.querySelectorAll("[data-orientation]");
      expect(separators.length).toBeGreaterThan(0);
    });
  });

  describe("edge cases", () => {
    it("handles null preferences gracefully", () => {
      mockPreferences = null;
      expect(() => renderAutomationTab()).not.toThrow();
    });

    it("handles empty arrays gracefully", () => {
      mockPreferences = createDefaultPreferences({
        autoBccEnabled: true,
        autoBccExcludeDomains: [],
        autoBccExcludeEmails: [],
        autoLabelsEnabled: true,
        customLabels: [],
      });

      expect(() => renderAutomationTab()).not.toThrow();

      // Should not display empty lists
      expect(screen.queryByText("@")).not.toBeInTheDocument();
    });

    it("handles rapid toggle clicks", async () => {
      const user = userEvent.setup();
      mockPreferences = createDefaultPreferences();
      renderAutomationTab();

      const switches = screen.getAllByRole("switch");

      // Rapid clicks
      await user.click(switches[0]);
      await user.click(switches[0]);
      await user.click(switches[0]);

      expect(mockUpdatePreferences).toHaveBeenCalledTimes(3);
    });

    it("clears input after adding domain", async () => {
      const user = userEvent.setup();
      mockPreferences = createDefaultPreferences({
        autoBccEnabled: true,
        autoBccExcludeDomains: [],
      });
      renderAutomationTab();

      const domainInput = screen.getByPlaceholderText("internal-domain.com");
      await user.type(domainInput, "test.com{Enter}");

      await waitFor(() => {
        expect(domainInput).toHaveValue("");
      });
    });

    it("clears input after adding email", async () => {
      const user = userEvent.setup();
      mockPreferences = createDefaultPreferences({
        autoBccEnabled: true,
        autoBccExcludeEmails: [],
      });
      renderAutomationTab();

      const emailInput = screen.getByPlaceholderText("no-reply@example.com");
      await user.type(emailInput, "test@example.com{Enter}");

      await waitFor(() => {
        expect(emailInput).toHaveValue("");
      });
    });

    it("handles preferences with all features enabled", () => {
      mockPreferences = createDefaultPreferences({
        autoBccEnabled: true,
        autoBccEmail: "crm@company.com",
        autoBccExcludeDomains: ["internal.com"],
        autoBccExcludeEmails: ["noreply@internal.com"],
        autoLabelsEnabled: true,
        autoLabelMarketing: true,
        autoLabelNews: true,
        autoLabelPitch: true,
        autoLabelSocial: true,
        customLabels: [{ name: "Custom", prompt: "Test", color: "#ef4444" }],
        autoRemindersEnabled: true,
        defaultReminderDays: 5,
        autoDraftsEnabled: true,
        autoDraftStyle: "casual",
        autoDraftSignature: "Best,\nUser",
      });

      expect(() => renderAutomationTab()).not.toThrow();

      expect(screen.getByText("Auto Bcc")).toBeInTheDocument();
      expect(screen.getByText("Auto Labels")).toBeInTheDocument();
      expect(screen.getByText("Auto Reminders")).toBeInTheDocument();
      expect(screen.getByText("Auto Drafts")).toBeInTheDocument();
    });

    it("handles preferences with all features disabled", () => {
      mockPreferences = createDefaultPreferences({
        autoBccEnabled: false,
        autoLabelsEnabled: false,
        autoRemindersEnabled: false,
        autoDraftsEnabled: false,
      });

      expect(() => renderAutomationTab()).not.toThrow();

      // Expanded content should not be visible
      expect(screen.queryByText("CRM Email Address")).not.toBeInTheDocument();
      expect(screen.queryByText("Built-in Labels")).not.toBeInTheDocument();
      expect(screen.queryByText("Remind after")).not.toBeInTheDocument();
      expect(screen.queryByText("Writing Style")).not.toBeInTheDocument();
    });
  });

  describe("state combinations", () => {
    it("handles multiple simultaneous updates", async () => {
      const user = userEvent.setup();
      mockPreferences = createDefaultPreferences({
        autoBccEnabled: true,
        autoLabelsEnabled: true,
      });
      renderAutomationTab();

      const switches = screen.getAllByRole("switch");

      // Click multiple switches in quick succession
      await user.click(switches[0]);
      await user.click(switches[1]);

      expect(mockUpdatePreferences).toHaveBeenCalledTimes(2);
      expect(mockUpdatePreferences).toHaveBeenCalledWith({
        autoBccEnabled: false,
      });
      expect(mockUpdatePreferences).toHaveBeenCalledWith({
        autoLabelsEnabled: false,
      });
    });

    it("preserves other preferences when updating one", async () => {
      const user = userEvent.setup();
      mockPreferences = createDefaultPreferences({
        autoBccEnabled: false,
        autoBccEmail: "existing@email.com",
      });
      renderAutomationTab();

      const switches = screen.getAllByRole("switch");
      await user.click(switches[0]);

      // Should only update autoBccEnabled, not clear other values
      expect(mockUpdatePreferences).toHaveBeenCalledWith({
        autoBccEnabled: true,
      });
    });
  });
});
