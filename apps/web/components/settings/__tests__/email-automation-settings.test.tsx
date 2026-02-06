import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { EmailAutomationSettings } from "../email-automation-settings";

// Mock framer-motion to avoid animation issues in tests
vi.mock("framer-motion", () => ({
  motion: {
    div: ({ children, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
      <div {...props}>{children}</div>
    ),
  },
  AnimatePresence: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
}));

// Mock toast notifications
const mockToastSuccess = vi.fn();
const mockToastError = vi.fn();
vi.mock("sonner", () => ({
  toast: {
    success: (message: string) => mockToastSuccess(message),
    error: (message: string) => mockToastError(message),
  },
}));

// Mock i18n
const mockT = vi.fn((key: string) => {
  const translations: Record<string, string> = {
    // Email Automation
    "settings.emailAutomation.title": "Email Automation",
    "settings.emailAutomation.description":
      "Configure email automation settings",
    "settings.emailAutomation.tabs.autoBcc": "Auto BCC",
    "settings.emailAutomation.tabs.autoLabels": "Auto Labels",
    "settings.emailAutomation.tabs.autoReminders": "Auto Reminders",
    "settings.emailAutomation.tabs.autoDrafts": "Auto Drafts",
    // Auto BCC
    "settings.autoBcc.enableAutoBcc": "Enable Auto BCC",
    "settings.autoBcc.fullDescription":
      "Automatically BCC specified addresses on outgoing emails",
    "settings.autoBcc.crmEmailAddress": "CRM Email Address",
    "settings.autoBcc.crmEmailPlaceholder": "crm@company.com",
    "settings.autoBcc.allOutgoingBcc":
      "All outgoing emails will be BCC'd to this address",
    "settings.autoBcc.excludeDomains": "Exclude Domains",
    "settings.autoBcc.excludeDomainsPlaceholder": "example.com",
    "settings.autoBcc.excludeEmails": "Exclude Email Addresses",
    "settings.autoBcc.excludeEmailsPlaceholder": "user@example.com",
    "settings.autoBcc.toast.validDomain": "Please enter a valid domain",
    "settings.autoBcc.toast.domainAdded": "Domain already added",
    "settings.autoBcc.toast.emailAdded": "Email already added",
    // Auto Labels
    "settings.autoLabels.enableAutoLabels": "Enable Auto Labels",
    "settings.autoLabels.fullDescription":
      "Automatically categorize emails with AI-powered labels",
    "settings.autoLabels.builtInLabels": "Built-in Labels",
    "settings.autoLabels.customAiLabels": "Custom AI Labels",
    "settings.autoLabels.addLabel": "Add Label",
    "settings.autoLabels.labelNamePlaceholder": "Label name",
    "settings.autoLabels.aiPromptPlaceholder": "AI prompt for label detection",
    "settings.autoLabels.toast.fillAllFields": "Please fill in all fields",
    "settings.autoLabels.labels.marketing": "Marketing",
    "settings.autoLabels.labels.marketingDesc":
      "Promotional and marketing emails",
    "settings.autoLabels.labels.news": "News",
    "settings.autoLabels.labels.newsDesc": "Newsletters and updates",
    "settings.autoLabels.labels.pitch": "Pitch",
    "settings.autoLabels.labels.pitchDesc": "Sales pitches and cold outreach",
    "settings.autoLabels.labels.social": "Social",
    "settings.autoLabels.labels.socialDesc": "Social media notifications",
    // Auto Reminders
    "settings.autoReminders.enableAutoReminders": "Enable Auto Reminders",
    "settings.autoReminders.fullDescription":
      "Get reminded to follow up on unanswered emails",
    "settings.autoReminders.defaultReminderTime": "Default Reminder Time",
    "settings.autoReminders.daysAfterSending": "days after sending",
    "settings.autoReminders.reminderExplanation":
      "You will be reminded if no reply is received",
    "settings.autoReminders.proTip": "Pro tip:",
    "settings.autoReminders.proTipText":
      "Set shorter reminders for urgent emails",
    // Auto Drafts
    "settings.autoDrafts.enableAutoDrafts": "Enable Auto Drafts",
    "settings.autoDrafts.description":
      "AI-powered draft generation for quick replies",
    "settings.autoDrafts.writingStyle": "Writing Style",
    "settings.autoDrafts.styles.professional": "Professional",
    "settings.autoDrafts.styles.casual": "Casual",
    "settings.autoDrafts.styles.formal": "Formal",
    "settings.autoDrafts.emailSignature": "Email Signature",
    "settings.autoDrafts.loadingSignatures": "Loading signatures...",
    "settings.autoDrafts.noSignaturesYet": "No signatures yet",
    "settings.autoDrafts.noSignaturesDescription":
      "Create a signature to use with auto drafts",
    "settings.autoDrafts.noSignature": "No Signature",
    "settings.autoDrafts.howItWorks": "How it works:",
    "settings.autoDrafts.howItWorksText":
      "AI generates draft replies based on email context",
    "settings.signatures.preview": "Preview",
    "settings.signatures.default": "Default",
    // Common
    "common.cancel": "Cancel",
    "settings.toast.settingsSaved": "Settings saved",
    "settings.toast.failedToSave": "Failed to save settings",
  };
  return translations[key] || key;
});

vi.mock("@/lib/i18n", () => ({
  useTranslation: () => ({ t: mockT }),
}));

// Mock cute icons
vi.mock("@/components/icons/cute-icons", () => ({
  CuteSettingsIcon: ({ className }: { className?: string }) => (
    <span data-testid="settings-icon" className={className}>
      Settings
    </span>
  ),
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
  CuteSparklesIcon: ({ className }: { className?: string }) => (
    <span data-testid="sparkles-icon" className={className}>
      Sparkles
    </span>
  ),
}));

// Default mock preferences
const defaultPreferences = {
  id: "pref-1",
  userId: "user-1",
  createdAt: "2024-01-01",
  updatedAt: "2024-01-01",
  theme: "dark" as const,
  ambientMode: "flow" as const,
  highContrast: false,
  soundEnabled: true,
  autoSync: true,
  syncInterval: 5,
  language: "en",
  timezone: "America/Los_Angeles",
  notificationPreferences: null,
  privacySettings: null,
  // Auto BCC
  autoBccEnabled: false,
  autoBccEmail: null,
  autoBccExcludeDomains: [],
  autoBccExcludeEmails: [],
  // Auto Labels
  autoLabelsEnabled: true,
  autoLabelMarketing: true,
  autoLabelNews: true,
  autoLabelPitch: true,
  autoLabelSocial: true,
  customLabels: null,
  // Auto Reminders
  autoRemindersEnabled: true,
  defaultReminderDays: 3,
  // Auto Drafts
  autoDraftsEnabled: false,
  autoDraftStyle: "professional" as const,
  autoDraftSignature: null,
  autoDraftSignatureId: null,
  signatureStyle: "minimal" as const,
};

// Mock usePreferences hook
const mockUpdatePreferences = vi.fn();
const mockUsePreferences = vi.fn();
vi.mock("@/hooks/use-preferences", () => ({
  usePreferences: () => mockUsePreferences(),
}));

// Mock useSignatures hook
const mockUseSignatures = vi.fn();
vi.mock("@/hooks/use-signatures", () => ({
  useSignatures: () => mockUseSignatures(),
}));

describe("EmailAutomationSettings", () => {
  const defaultProps = {
    isOpen: true,
    onClose: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mockUpdatePreferences.mockResolvedValue(defaultPreferences);
    mockUsePreferences.mockReturnValue({
      preferences: defaultPreferences,
      isLoading: false,
      isSaving: false,
      updatePreferences: mockUpdatePreferences,
    });
    mockUseSignatures.mockReturnValue({
      signatures: [],
      isLoading: false,
      isSaving: false,
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // COMPONENT RENDERING
  // ═══════════════════════════════════════════════════════════════════════════

  describe("component rendering", () => {
    it("renders the dialog when isOpen is true", () => {
      render(<EmailAutomationSettings {...defaultProps} />);
      expect(screen.getByRole("dialog")).toBeInTheDocument();
    });

    it("does not render the dialog when isOpen is false", () => {
      render(<EmailAutomationSettings {...defaultProps} isOpen={false} />);
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    it("renders the dialog title", () => {
      render(<EmailAutomationSettings {...defaultProps} />);
      expect(screen.getByText("Email Automation")).toBeInTheDocument();
    });

    it("renders the settings icon in header", () => {
      render(<EmailAutomationSettings {...defaultProps} />);
      expect(screen.getByTestId("settings-icon")).toBeInTheDocument();
    });

    it("renders all four tab buttons", () => {
      render(<EmailAutomationSettings {...defaultProps} />);
      expect(screen.getByText("Auto BCC")).toBeInTheDocument();
      expect(screen.getByText("Auto Labels")).toBeInTheDocument();
      expect(screen.getByText("Auto Reminders")).toBeInTheDocument();
      expect(screen.getByText("Auto Drafts")).toBeInTheDocument();
    });

    it("renders tab icons", () => {
      render(<EmailAutomationSettings {...defaultProps} />);
      expect(screen.getByTestId("mail-icon")).toBeInTheDocument();
      expect(screen.getByTestId("tag-icon")).toBeInTheDocument();
      expect(screen.getByTestId("bell-icon")).toBeInTheDocument();
      expect(screen.getByTestId("edit-icon")).toBeInTheDocument();
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // LOADING STATES
  // ═══════════════════════════════════════════════════════════════════════════

  describe("loading states", () => {
    it("shows loading spinner when preferences are loading", () => {
      mockUsePreferences.mockReturnValue({
        preferences: null,
        isLoading: true,
        isSaving: false,
        updatePreferences: mockUpdatePreferences,
      });

      render(<EmailAutomationSettings {...defaultProps} />);
      expect(screen.getByTestId("loader-icon")).toBeInTheDocument();
    });

    it("hides loading spinner when preferences are loaded", () => {
      render(<EmailAutomationSettings {...defaultProps} />);
      // Main content should not show loading - the content is displayed
      expect(screen.getByText("Enable Auto BCC")).toBeInTheDocument();
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // TAB NAVIGATION
  // ═══════════════════════════════════════════════════════════════════════════

  describe("tab navigation", () => {
    it("defaults to Auto BCC tab", () => {
      render(<EmailAutomationSettings {...defaultProps} />);
      expect(screen.getByText("Enable Auto BCC")).toBeInTheDocument();
    });

    it("switches to Auto Labels tab when clicked", async () => {
      const user = userEvent.setup();
      render(<EmailAutomationSettings {...defaultProps} />);

      await user.click(screen.getByText("Auto Labels"));

      expect(screen.getByText("Enable Auto Labels")).toBeInTheDocument();
    });

    it("switches to Auto Reminders tab when clicked", async () => {
      const user = userEvent.setup();
      render(<EmailAutomationSettings {...defaultProps} />);

      await user.click(screen.getByText("Auto Reminders"));

      expect(screen.getByText("Enable Auto Reminders")).toBeInTheDocument();
    });

    it("switches to Auto Drafts tab when clicked", async () => {
      const user = userEvent.setup();
      render(<EmailAutomationSettings {...defaultProps} />);

      await user.click(screen.getByText("Auto Drafts"));

      expect(screen.getByText("Enable Auto Drafts")).toBeInTheDocument();
    });

    it("highlights active tab", async () => {
      const user = userEvent.setup();
      render(<EmailAutomationSettings {...defaultProps} />);

      const autoLabelsTab = screen.getByText("Auto Labels").closest("button");
      await user.click(autoLabelsTab!);

      // The active tab should have different styling
      expect(autoLabelsTab).toHaveClass("bg-muted/50");
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // AUTO BCC SETTINGS
  // ═══════════════════════════════════════════════════════════════════════════

  describe("Auto BCC settings", () => {
    it("renders Auto BCC toggle", () => {
      render(<EmailAutomationSettings {...defaultProps} />);
      expect(screen.getByText("Enable Auto BCC")).toBeInTheDocument();
    });

    it("renders Auto BCC description", () => {
      render(<EmailAutomationSettings {...defaultProps} />);
      expect(
        screen.getByText(
          "Automatically BCC specified addresses on outgoing emails",
        ),
      ).toBeInTheDocument();
    });

    it("toggles Auto BCC enabled state", async () => {
      const user = userEvent.setup();
      render(<EmailAutomationSettings {...defaultProps} />);

      // Find the toggle button for Auto BCC
      const toggleButtons = screen.getAllByRole("button");
      const autoBccToggle = toggleButtons.find(
        (btn) =>
          btn.className.includes("rounded-full") &&
          btn.className.includes("w-11"),
      );

      if (autoBccToggle) {
        await user.click(autoBccToggle);
      }

      await waitFor(() => {
        expect(mockUpdatePreferences).toHaveBeenCalledWith({
          autoBccEnabled: true,
        });
      });
    });

    it("shows CRM email field when Auto BCC is enabled", () => {
      mockUsePreferences.mockReturnValue({
        preferences: { ...defaultPreferences, autoBccEnabled: true },
        isLoading: false,
        isSaving: false,
        updatePreferences: mockUpdatePreferences,
      });

      render(<EmailAutomationSettings {...defaultProps} />);

      expect(screen.getByText("CRM Email Address")).toBeInTheDocument();
      expect(
        screen.getByPlaceholderText("crm@company.com"),
      ).toBeInTheDocument();
    });

    it("updates CRM email when changed", async () => {
      const user = userEvent.setup();
      mockUsePreferences.mockReturnValue({
        preferences: { ...defaultPreferences, autoBccEnabled: true },
        isLoading: false,
        isSaving: false,
        updatePreferences: mockUpdatePreferences,
      });

      render(<EmailAutomationSettings {...defaultProps} />);

      const emailInput = screen.getByPlaceholderText("crm@company.com");
      await user.type(emailInput, "test@company.com");

      await waitFor(() => {
        expect(mockUpdatePreferences).toHaveBeenCalled();
      });
    });

    it("shows exclude domains section when Auto BCC is enabled", () => {
      mockUsePreferences.mockReturnValue({
        preferences: { ...defaultPreferences, autoBccEnabled: true },
        isLoading: false,
        isSaving: false,
        updatePreferences: mockUpdatePreferences,
      });

      render(<EmailAutomationSettings {...defaultProps} />);

      expect(screen.getByText("Exclude Domains")).toBeInTheDocument();
    });

    it("adds domain to exclude list", async () => {
      const user = userEvent.setup();
      mockUsePreferences.mockReturnValue({
        preferences: { ...defaultPreferences, autoBccEnabled: true },
        isLoading: false,
        isSaving: false,
        updatePreferences: mockUpdatePreferences,
      });

      render(<EmailAutomationSettings {...defaultProps} />);

      const domainInput = screen.getByPlaceholderText("example.com");
      await user.type(domainInput, "test.com{Enter}");

      await waitFor(() => {
        expect(mockUpdatePreferences).toHaveBeenCalledWith({
          autoBccExcludeDomains: ["test.com"],
        });
      });
    });

    it("shows error for invalid domain", async () => {
      const user = userEvent.setup();
      mockUsePreferences.mockReturnValue({
        preferences: { ...defaultPreferences, autoBccEnabled: true },
        isLoading: false,
        isSaving: false,
        updatePreferences: mockUpdatePreferences,
      });

      render(<EmailAutomationSettings {...defaultProps} />);

      const domainInput = screen.getByPlaceholderText("example.com");
      await user.type(domainInput, "invalid{Enter}");

      expect(mockToastError).toHaveBeenCalledWith(
        "Please enter a valid domain",
      );
    });

    it("shows error for duplicate domain", async () => {
      const user = userEvent.setup();
      mockUsePreferences.mockReturnValue({
        preferences: {
          ...defaultPreferences,
          autoBccEnabled: true,
          autoBccExcludeDomains: ["test.com"],
        },
        isLoading: false,
        isSaving: false,
        updatePreferences: mockUpdatePreferences,
      });

      render(<EmailAutomationSettings {...defaultProps} />);

      const domainInput = screen.getByPlaceholderText("example.com");
      await user.type(domainInput, "test.com{Enter}");

      expect(mockToastError).toHaveBeenCalledWith("Domain already added");
    });

    it("removes domain from exclude list", async () => {
      const user = userEvent.setup();
      mockUsePreferences.mockReturnValue({
        preferences: {
          ...defaultPreferences,
          autoBccEnabled: true,
          autoBccExcludeDomains: ["test.com"],
        },
        isLoading: false,
        isSaving: false,
        updatePreferences: mockUpdatePreferences,
      });

      render(<EmailAutomationSettings {...defaultProps} />);

      expect(screen.getByText("@test.com")).toBeInTheDocument();

      // Find the remove button near the domain badge
      const domainBadge = screen.getByText("@test.com").closest("span");
      const removeButton = domainBadge?.querySelector("button");
      if (removeButton) {
        await user.click(removeButton);
      }

      await waitFor(() => {
        expect(mockUpdatePreferences).toHaveBeenCalledWith({
          autoBccExcludeDomains: [],
        });
      });
    });

    it("shows exclude emails section when Auto BCC is enabled", () => {
      mockUsePreferences.mockReturnValue({
        preferences: { ...defaultPreferences, autoBccEnabled: true },
        isLoading: false,
        isSaving: false,
        updatePreferences: mockUpdatePreferences,
      });

      render(<EmailAutomationSettings {...defaultProps} />);

      expect(screen.getByText("Exclude Email Addresses")).toBeInTheDocument();
    });

    it("adds email to exclude list", async () => {
      const user = userEvent.setup();
      mockUsePreferences.mockReturnValue({
        preferences: { ...defaultPreferences, autoBccEnabled: true },
        isLoading: false,
        isSaving: false,
        updatePreferences: mockUpdatePreferences,
      });

      render(<EmailAutomationSettings {...defaultProps} />);

      const emailInput = screen.getByPlaceholderText("user@example.com");
      await user.type(emailInput, "skip@test.com{Enter}");

      await waitFor(() => {
        expect(mockUpdatePreferences).toHaveBeenCalledWith({
          autoBccExcludeEmails: ["skip@test.com"],
        });
      });
    });

    it("shows error for duplicate email", async () => {
      const user = userEvent.setup();
      mockUsePreferences.mockReturnValue({
        preferences: {
          ...defaultPreferences,
          autoBccEnabled: true,
          autoBccExcludeEmails: ["skip@test.com"],
        },
        isLoading: false,
        isSaving: false,
        updatePreferences: mockUpdatePreferences,
      });

      render(<EmailAutomationSettings {...defaultProps} />);

      const emailInput = screen.getByPlaceholderText("user@example.com");
      await user.type(emailInput, "skip@test.com{Enter}");

      expect(mockToastError).toHaveBeenCalledWith("Email already added");
    });

    it("removes email from exclude list", async () => {
      const user = userEvent.setup();
      mockUsePreferences.mockReturnValue({
        preferences: {
          ...defaultPreferences,
          autoBccEnabled: true,
          autoBccExcludeEmails: ["skip@test.com"],
        },
        isLoading: false,
        isSaving: false,
        updatePreferences: mockUpdatePreferences,
      });

      render(<EmailAutomationSettings {...defaultProps} />);

      expect(screen.getByText("skip@test.com")).toBeInTheDocument();

      const emailBadge = screen.getByText("skip@test.com").closest("span");
      const removeButton = emailBadge?.querySelector("button");
      if (removeButton) {
        await user.click(removeButton);
      }

      await waitFor(() => {
        expect(mockUpdatePreferences).toHaveBeenCalledWith({
          autoBccExcludeEmails: [],
        });
      });
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // AUTO LABEL SETTINGS
  // ═══════════════════════════════════════════════════════════════════════════

  describe("Auto Label settings", () => {
    beforeEach(async () => {
      const user = userEvent.setup();
      render(<EmailAutomationSettings {...defaultProps} />);
      await user.click(screen.getByText("Auto Labels"));
    });

    afterEach(() => {
      vi.clearAllMocks();
    });

    it("renders Auto Labels toggle", () => {
      expect(screen.getByText("Enable Auto Labels")).toBeInTheDocument();
    });

    it("renders Auto Labels description", () => {
      expect(
        screen.getByText(
          "Automatically categorize emails with AI-powered labels",
        ),
      ).toBeInTheDocument();
    });

    it("shows built-in labels section", () => {
      expect(screen.getByText("Built-in Labels")).toBeInTheDocument();
    });

    it("renders all built-in label toggles", () => {
      expect(screen.getByText("Marketing")).toBeInTheDocument();
      expect(screen.getByText("News")).toBeInTheDocument();
      expect(screen.getByText("Pitch")).toBeInTheDocument();
      expect(screen.getByText("Social")).toBeInTheDocument();
    });

    it("shows custom AI labels section", () => {
      expect(screen.getByText("Custom AI Labels")).toBeInTheDocument();
    });

    it("shows Add Label button", () => {
      expect(
        screen.getByRole("button", { name: /Add Label/i }),
      ).toBeInTheDocument();
    });
  });

  describe("Auto Label settings - toggle interactions", () => {
    it("toggles Auto Labels enabled state", async () => {
      const user = userEvent.setup();
      render(<EmailAutomationSettings {...defaultProps} />);
      await user.click(screen.getByText("Auto Labels"));

      // Find the main toggle for auto labels
      const toggleButtons = screen.getAllByRole("button");
      const mainToggle = toggleButtons.find(
        (btn) =>
          btn.className.includes("rounded-full") &&
          btn.className.includes("w-11"),
      );

      if (mainToggle) {
        await user.click(mainToggle);
      }

      await waitFor(() => {
        expect(mockUpdatePreferences).toHaveBeenCalledWith({
          autoLabelsEnabled: false,
        });
      });
    });

    it("toggles individual built-in label", async () => {
      const user = userEvent.setup();
      render(<EmailAutomationSettings {...defaultProps} />);
      await user.click(screen.getByText("Auto Labels"));

      // Get all toggle buttons within the built-in labels section
      const toggleButtons = screen
        .getAllByRole("button")
        .filter(
          (btn) =>
            btn.className.includes("rounded-full") &&
            btn.className.includes("w-11"),
        );

      // Click the second toggle (first built-in label - Marketing)
      if (toggleButtons[1]) {
        await user.click(toggleButtons[1]);
      }

      await waitFor(() => {
        expect(mockUpdatePreferences).toHaveBeenCalledWith({
          autoLabelMarketing: false,
        });
      });
    });
  });

  describe("Auto Label settings - custom labels", () => {
    it("shows add custom label form when clicking Add Label", async () => {
      const user = userEvent.setup();
      render(<EmailAutomationSettings {...defaultProps} />);
      await user.click(screen.getByText("Auto Labels"));

      await user.click(screen.getByRole("button", { name: /Add Label/i }));

      expect(screen.getByPlaceholderText("Label name")).toBeInTheDocument();
      expect(
        screen.getByPlaceholderText("AI prompt for label detection"),
      ).toBeInTheDocument();
    });

    it("displays color picker buttons in add label form", async () => {
      const user = userEvent.setup();
      render(<EmailAutomationSettings {...defaultProps} />);
      await user.click(screen.getByText("Auto Labels"));

      await user.click(screen.getByRole("button", { name: /Add Label/i }));

      // Should have 10 color picker buttons
      const colorButtons = screen
        .getAllByRole("button")
        .filter(
          (btn) =>
            btn.className.includes("rounded-full") &&
            btn.className.includes("w-6"),
        );
      expect(colorButtons.length).toBe(10);
    });

    it("shows Cancel and Add Label buttons in form", async () => {
      const user = userEvent.setup();
      render(<EmailAutomationSettings {...defaultProps} />);
      await user.click(screen.getByText("Auto Labels"));

      await user.click(screen.getByRole("button", { name: /Add Label/i }));

      expect(
        screen.getByRole("button", { name: "Cancel" }),
      ).toBeInTheDocument();
      // There should now be two "Add Label" buttons - one in the form
      const addLabelButtons = screen.getAllByRole("button", {
        name: /Add Label/i,
      });
      expect(addLabelButtons.length).toBe(2);
    });

    it("closes add label form when clicking Cancel", async () => {
      const user = userEvent.setup();
      render(<EmailAutomationSettings {...defaultProps} />);
      await user.click(screen.getByText("Auto Labels"));

      await user.click(screen.getByRole("button", { name: /Add Label/i }));
      await user.click(screen.getByRole("button", { name: "Cancel" }));

      expect(
        screen.queryByPlaceholderText("Label name"),
      ).not.toBeInTheDocument();
    });

    it("shows error when adding label without name", async () => {
      const user = userEvent.setup();
      render(<EmailAutomationSettings {...defaultProps} />);
      await user.click(screen.getByText("Auto Labels"));

      await user.click(screen.getByRole("button", { name: /Add Label/i }));

      // Type only prompt, not name
      const promptInput = screen.getByPlaceholderText(
        "AI prompt for label detection",
      );
      await user.type(promptInput, "Test prompt");

      // Find the Add Label button in the form (second one)
      const addLabelButtons = screen.getAllByRole("button", {
        name: /Add Label/i,
      });
      await user.click(addLabelButtons[1]);

      expect(mockToastError).toHaveBeenCalledWith("Please fill in all fields");
    });

    it("adds custom label with valid data", async () => {
      const user = userEvent.setup();
      render(<EmailAutomationSettings {...defaultProps} />);
      await user.click(screen.getByText("Auto Labels"));

      await user.click(screen.getByRole("button", { name: /Add Label/i }));

      const nameInput = screen.getByPlaceholderText("Label name");
      const promptInput = screen.getByPlaceholderText(
        "AI prompt for label detection",
      );

      await user.type(nameInput, "Important");
      await user.type(promptInput, "Emails marked as important");

      const addLabelButtons = screen.getAllByRole("button", {
        name: /Add Label/i,
      });
      await user.click(addLabelButtons[1]);

      await waitFor(() => {
        expect(mockUpdatePreferences).toHaveBeenCalledWith({
          customLabels: [
            {
              name: "Important",
              prompt: "Emails marked as important",
              color: "#ef4444",
            },
          ],
        });
      });
    });

    it("displays existing custom labels", async () => {
      const user = userEvent.setup();
      mockUsePreferences.mockReturnValue({
        preferences: {
          ...defaultPreferences,
          customLabels: [
            { name: "Custom1", prompt: "Prompt 1", color: "#ef4444" },
            { name: "Custom2", prompt: "Prompt 2", color: "#22c55e" },
          ],
        },
        isLoading: false,
        isSaving: false,
        updatePreferences: mockUpdatePreferences,
      });

      render(<EmailAutomationSettings isOpen={true} onClose={vi.fn()} />);
      // Need to click Auto Labels tab
      await user.click(screen.getByText("Auto Labels"));

      expect(screen.getByText("Custom1")).toBeInTheDocument();
      expect(screen.getByText("Custom2")).toBeInTheDocument();
    });

    it("removes custom label when clicking delete", async () => {
      const user = userEvent.setup();
      mockUsePreferences.mockReturnValue({
        preferences: {
          ...defaultPreferences,
          customLabels: [
            { name: "ToDelete", prompt: "Prompt", color: "#ef4444" },
          ],
        },
        isLoading: false,
        isSaving: false,
        updatePreferences: mockUpdatePreferences,
      });

      render(<EmailAutomationSettings isOpen={true} onClose={vi.fn()} />);
      await user.click(screen.getByText("Auto Labels"));

      const trashIcon = screen.getByTestId("trash-icon");
      const deleteButton = trashIcon.closest("button");
      if (deleteButton) {
        await user.click(deleteButton);
      }

      await waitFor(() => {
        expect(mockUpdatePreferences).toHaveBeenCalledWith({
          customLabels: [],
        });
      });
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // AUTO REMINDERS SETTINGS
  // ═══════════════════════════════════════════════════════════════════════════

  describe("Auto Reminders settings", () => {
    it("renders Auto Reminders tab content", async () => {
      const user = userEvent.setup();
      render(<EmailAutomationSettings {...defaultProps} />);
      await user.click(screen.getByText("Auto Reminders"));

      expect(screen.getByText("Enable Auto Reminders")).toBeInTheDocument();
      expect(
        screen.getByText("Get reminded to follow up on unanswered emails"),
      ).toBeInTheDocument();
    });

    it("shows default reminder time setting", async () => {
      const user = userEvent.setup();
      render(<EmailAutomationSettings {...defaultProps} />);
      await user.click(screen.getByText("Auto Reminders"));

      expect(screen.getByText("Default Reminder Time")).toBeInTheDocument();
      expect(screen.getByText("days after sending")).toBeInTheDocument();
    });

    it("displays current reminder days value", async () => {
      const user = userEvent.setup();
      render(<EmailAutomationSettings {...defaultProps} />);
      await user.click(screen.getByText("Auto Reminders"));

      const numberInput = screen.getByRole("spinbutton");
      expect(numberInput).toHaveValue(3);
    });

    it("updates reminder days when changed", async () => {
      const user = userEvent.setup();
      render(<EmailAutomationSettings {...defaultProps} />);
      await user.click(screen.getByText("Auto Reminders"));

      const numberInput = screen.getByRole("spinbutton");
      await user.clear(numberInput);
      await user.type(numberInput, "5");

      await waitFor(() => {
        expect(mockUpdatePreferences).toHaveBeenCalled();
        const calls = mockUpdatePreferences.mock.calls;
        const lastCall = calls[calls.length - 1];
        expect(lastCall[0]).toHaveProperty("defaultReminderDays");
      });
    });

    it("shows pro tip info box", async () => {
      const user = userEvent.setup();
      render(<EmailAutomationSettings {...defaultProps} />);
      await user.click(screen.getByText("Auto Reminders"));

      expect(screen.getByText("Pro tip:")).toBeInTheDocument();
      expect(
        screen.getByText("Set shorter reminders for urgent emails"),
      ).toBeInTheDocument();
    });

    it("toggles Auto Reminders enabled state", async () => {
      const user = userEvent.setup();
      render(<EmailAutomationSettings {...defaultProps} />);
      await user.click(screen.getByText("Auto Reminders"));

      const toggleButtons = screen
        .getAllByRole("button")
        .filter(
          (btn) =>
            btn.className.includes("rounded-full") &&
            btn.className.includes("w-11"),
        );

      if (toggleButtons[0]) {
        await user.click(toggleButtons[0]);
      }

      await waitFor(() => {
        expect(mockUpdatePreferences).toHaveBeenCalledWith({
          autoRemindersEnabled: false,
        });
      });
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // AUTO DRAFTS SETTINGS
  // ═══════════════════════════════════════════════════════════════════════════

  describe("Auto Drafts settings", () => {
    it("renders Auto Drafts tab content", async () => {
      const user = userEvent.setup();
      render(<EmailAutomationSettings {...defaultProps} />);
      await user.click(screen.getByText("Auto Drafts"));

      expect(screen.getByText("Enable Auto Drafts")).toBeInTheDocument();
      expect(
        screen.getByText("AI-powered draft generation for quick replies"),
      ).toBeInTheDocument();
    });

    it("toggles Auto Drafts enabled state", async () => {
      const user = userEvent.setup();
      render(<EmailAutomationSettings {...defaultProps} />);
      await user.click(screen.getByText("Auto Drafts"));

      const toggleButtons = screen
        .getAllByRole("button")
        .filter(
          (btn) =>
            btn.className.includes("rounded-full") &&
            btn.className.includes("w-11"),
        );

      if (toggleButtons[0]) {
        await user.click(toggleButtons[0]);
      }

      await waitFor(() => {
        expect(mockUpdatePreferences).toHaveBeenCalledWith({
          autoDraftsEnabled: true,
        });
      });
    });

    it("shows writing style options when enabled", async () => {
      const user = userEvent.setup();
      mockUsePreferences.mockReturnValue({
        preferences: { ...defaultPreferences, autoDraftsEnabled: true },
        isLoading: false,
        isSaving: false,
        updatePreferences: mockUpdatePreferences,
      });

      render(<EmailAutomationSettings isOpen={true} onClose={vi.fn()} />);
      await user.click(screen.getByText("Auto Drafts"));

      expect(screen.getByText("Writing Style")).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Professional" }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Casual" }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Formal" }),
      ).toBeInTheDocument();
    });

    it("selects writing style when clicked", async () => {
      const user = userEvent.setup();
      mockUsePreferences.mockReturnValue({
        preferences: { ...defaultPreferences, autoDraftsEnabled: true },
        isLoading: false,
        isSaving: false,
        updatePreferences: mockUpdatePreferences,
      });

      render(<EmailAutomationSettings isOpen={true} onClose={vi.fn()} />);
      await user.click(screen.getByText("Auto Drafts"));

      await user.click(screen.getByRole("button", { name: "Casual" }));

      await waitFor(() => {
        expect(mockUpdatePreferences).toHaveBeenCalledWith({
          autoDraftStyle: "casual",
        });
      });
    });

    it("shows email signature section when enabled", async () => {
      const user = userEvent.setup();
      mockUsePreferences.mockReturnValue({
        preferences: { ...defaultPreferences, autoDraftsEnabled: true },
        isLoading: false,
        isSaving: false,
        updatePreferences: mockUpdatePreferences,
      });

      render(<EmailAutomationSettings isOpen={true} onClose={vi.fn()} />);
      await user.click(screen.getByText("Auto Drafts"));

      expect(screen.getByText("Email Signature")).toBeInTheDocument();
    });

    it("shows loading state for signatures", async () => {
      const user = userEvent.setup();
      mockUsePreferences.mockReturnValue({
        preferences: { ...defaultPreferences, autoDraftsEnabled: true },
        isLoading: false,
        isSaving: false,
        updatePreferences: mockUpdatePreferences,
      });
      mockUseSignatures.mockReturnValue({
        signatures: [],
        isLoading: true,
        isSaving: false,
      });

      render(<EmailAutomationSettings isOpen={true} onClose={vi.fn()} />);
      await user.click(screen.getByText("Auto Drafts"));

      expect(screen.getByText("Loading signatures...")).toBeInTheDocument();
    });

    it("shows no signatures message when none exist", async () => {
      const user = userEvent.setup();
      mockUsePreferences.mockReturnValue({
        preferences: { ...defaultPreferences, autoDraftsEnabled: true },
        isLoading: false,
        isSaving: false,
        updatePreferences: mockUpdatePreferences,
      });
      mockUseSignatures.mockReturnValue({
        signatures: [],
        isLoading: false,
        isSaving: false,
      });

      render(<EmailAutomationSettings isOpen={true} onClose={vi.fn()} />);
      await user.click(screen.getByText("Auto Drafts"));

      expect(screen.getByText("No signatures yet")).toBeInTheDocument();
      expect(
        screen.getByText("Create a signature to use with auto drafts"),
      ).toBeInTheDocument();
    });

    it("displays available signatures", async () => {
      const user = userEvent.setup();
      mockUsePreferences.mockReturnValue({
        preferences: { ...defaultPreferences, autoDraftsEnabled: true },
        isLoading: false,
        isSaving: false,
        updatePreferences: mockUpdatePreferences,
      });
      mockUseSignatures.mockReturnValue({
        signatures: [
          {
            id: "sig-1",
            name: "Work Signature",
            content: "Best regards,\nJohn",
            isDefault: true,
            channelId: null,
            createdAt: "",
            updatedAt: "",
          },
          {
            id: "sig-2",
            name: "Personal",
            content: "Cheers!",
            isDefault: false,
            channelId: null,
            createdAt: "",
            updatedAt: "",
          },
        ],
        isLoading: false,
        isSaving: false,
      });

      render(<EmailAutomationSettings isOpen={true} onClose={vi.fn()} />);
      await user.click(screen.getByText("Auto Drafts"));

      expect(
        screen.getByRole("button", { name: "No Signature" }),
      ).toBeInTheDocument();
      expect(screen.getByText("Work Signature")).toBeInTheDocument();
      expect(screen.getByText("Personal")).toBeInTheDocument();
    });

    it("shows default badge on default signature", async () => {
      const user = userEvent.setup();
      mockUsePreferences.mockReturnValue({
        preferences: { ...defaultPreferences, autoDraftsEnabled: true },
        isLoading: false,
        isSaving: false,
        updatePreferences: mockUpdatePreferences,
      });
      mockUseSignatures.mockReturnValue({
        signatures: [
          {
            id: "sig-1",
            name: "Work Signature",
            content: "Best regards",
            isDefault: true,
            channelId: null,
            createdAt: "",
            updatedAt: "",
          },
        ],
        isLoading: false,
        isSaving: false,
      });

      render(<EmailAutomationSettings isOpen={true} onClose={vi.fn()} />);
      await user.click(screen.getByText("Auto Drafts"));

      expect(screen.getByText("Default")).toBeInTheDocument();
    });

    it("selects signature and updates preferences", async () => {
      const user = userEvent.setup();
      mockUsePreferences.mockReturnValue({
        preferences: { ...defaultPreferences, autoDraftsEnabled: true },
        isLoading: false,
        isSaving: false,
        updatePreferences: mockUpdatePreferences,
      });
      mockUseSignatures.mockReturnValue({
        signatures: [
          {
            id: "sig-1",
            name: "Work Signature",
            content: "Best regards",
            isDefault: false,
            channelId: null,
            createdAt: "",
            updatedAt: "",
          },
        ],
        isLoading: false,
        isSaving: false,
      });

      render(<EmailAutomationSettings isOpen={true} onClose={vi.fn()} />);
      await user.click(screen.getByText("Auto Drafts"));

      await user.click(screen.getByText("Work Signature"));

      await waitFor(() => {
        expect(mockUpdatePreferences).toHaveBeenCalledWith({
          autoDraftSignatureId: "sig-1",
        });
      });
    });

    it("shows signature preview when selected", async () => {
      const user = userEvent.setup();
      mockUsePreferences.mockReturnValue({
        preferences: {
          ...defaultPreferences,
          autoDraftsEnabled: true,
          autoDraftSignatureId: "sig-1",
        },
        isLoading: false,
        isSaving: false,
        updatePreferences: mockUpdatePreferences,
      });
      mockUseSignatures.mockReturnValue({
        signatures: [
          {
            id: "sig-1",
            name: "Work Signature",
            content: "Best regards,\nJohn Doe",
            isDefault: false,
            channelId: null,
            createdAt: "",
            updatedAt: "",
          },
        ],
        isLoading: false,
        isSaving: false,
      });

      render(<EmailAutomationSettings isOpen={true} onClose={vi.fn()} />);
      await user.click(screen.getByText("Auto Drafts"));

      expect(screen.getByText("Preview")).toBeInTheDocument();
      // The content has newline so we check for partial text
      expect(screen.getByText(/Best regards,/)).toBeInTheDocument();
      expect(screen.getByText(/John Doe/)).toBeInTheDocument();
    });

    it("shows how it works info box", async () => {
      const user = userEvent.setup();
      mockUsePreferences.mockReturnValue({
        preferences: { ...defaultPreferences, autoDraftsEnabled: true },
        isLoading: false,
        isSaving: false,
        updatePreferences: mockUpdatePreferences,
      });

      render(<EmailAutomationSettings isOpen={true} onClose={vi.fn()} />);
      await user.click(screen.getByText("Auto Drafts"));

      expect(screen.getByText("How it works:")).toBeInTheDocument();
      expect(
        screen.getByText("AI generates draft replies based on email context"),
      ).toBeInTheDocument();
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // SAVE / CANCEL CHANGES
  // ═══════════════════════════════════════════════════════════════════════════

  describe("save/cancel changes", () => {
    it("shows success toast when settings are saved", async () => {
      const user = userEvent.setup();
      mockUsePreferences.mockReturnValue({
        preferences: { ...defaultPreferences, autoBccEnabled: true },
        isLoading: false,
        isSaving: false,
        updatePreferences: mockUpdatePreferences,
      });

      render(<EmailAutomationSettings {...defaultProps} />);

      const emailInput = screen.getByPlaceholderText("crm@company.com");
      await user.type(emailInput, "new@test.com");

      await waitFor(() => {
        expect(mockToastSuccess).toHaveBeenCalledWith("Settings saved");
      });
    });

    it("shows error toast when save fails", async () => {
      const user = userEvent.setup();
      mockUpdatePreferences.mockRejectedValue(new Error("Failed"));
      mockUsePreferences.mockReturnValue({
        preferences: { ...defaultPreferences, autoBccEnabled: true },
        isLoading: false,
        isSaving: false,
        updatePreferences: mockUpdatePreferences,
      });

      render(<EmailAutomationSettings {...defaultProps} />);

      const emailInput = screen.getByPlaceholderText("crm@company.com");
      await user.type(emailInput, "new@test.com");

      await waitFor(() => {
        expect(mockToastError).toHaveBeenCalledWith("Failed to save settings");
      });
    });

    it("calls onClose when dialog is closed", async () => {
      const user = userEvent.setup();
      const onClose = vi.fn();
      render(<EmailAutomationSettings isOpen={true} onClose={onClose} />);

      // Find and click the close button (X button in dialog header)
      const closeButton = screen.getByRole("button", { name: /close/i });
      await user.click(closeButton);

      expect(onClose).toHaveBeenCalled();
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // SAVING STATE
  // ═══════════════════════════════════════════════════════════════════════════

  describe("saving state", () => {
    it("disables toggle when saving", () => {
      mockUsePreferences.mockReturnValue({
        preferences: defaultPreferences,
        isLoading: false,
        isSaving: true,
        updatePreferences: mockUpdatePreferences,
      });

      render(<EmailAutomationSettings {...defaultProps} />);

      const toggleButtons = screen
        .getAllByRole("button")
        .filter(
          (btn) =>
            btn.className.includes("rounded-full") &&
            btn.className.includes("w-11"),
        );

      // Toggle should be disabled
      if (toggleButtons[0]) {
        expect(toggleButtons[0]).toBeDisabled();
      }
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // ERROR HANDLING
  // ═══════════════════════════════════════════════════════════════════════════

  describe("error handling", () => {
    it("handles preference update errors gracefully", async () => {
      const user = userEvent.setup();
      mockUpdatePreferences.mockRejectedValue(new Error("Network error"));
      mockUsePreferences.mockReturnValue({
        preferences: defaultPreferences,
        isLoading: false,
        isSaving: false,
        updatePreferences: mockUpdatePreferences,
      });

      render(<EmailAutomationSettings {...defaultProps} />);

      const toggleButtons = screen
        .getAllByRole("button")
        .filter(
          (btn) =>
            btn.className.includes("rounded-full") &&
            btn.className.includes("w-11"),
        );

      if (toggleButtons[0]) {
        await user.click(toggleButtons[0]);
      }

      await waitFor(() => {
        expect(mockToastError).toHaveBeenCalledWith("Failed to save settings");
      });
    });

    it("handles null preferences gracefully", () => {
      mockUsePreferences.mockReturnValue({
        preferences: null,
        isLoading: false,
        isSaving: false,
        updatePreferences: mockUpdatePreferences,
      });

      // Should not crash with null preferences - renders without error
      render(<EmailAutomationSettings {...defaultProps} />);
      expect(screen.getByRole("dialog")).toBeInTheDocument();
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // ACCESSIBILITY
  // ═══════════════════════════════════════════════════════════════════════════

  describe("accessibility", () => {
    it("has accessible dialog structure", () => {
      render(<EmailAutomationSettings {...defaultProps} />);

      const dialog = screen.getByRole("dialog");
      expect(dialog).toBeInTheDocument();
    });

    it("has accessible dialog title", () => {
      render(<EmailAutomationSettings {...defaultProps} />);

      const title = screen.getByText("Email Automation");
      expect(title).toBeInTheDocument();
    });

    it("has screen reader only description", () => {
      render(<EmailAutomationSettings {...defaultProps} />);

      const description = screen.getByText(
        "Configure email automation settings",
      );
      expect(description).toHaveClass("sr-only");
    });

    it("tab buttons are keyboard accessible", async () => {
      const user = userEvent.setup();
      render(<EmailAutomationSettings {...defaultProps} />);

      const autoBccTab = screen.getByText("Auto BCC").closest("button");
      autoBccTab?.focus();

      await user.keyboard("{Tab}");

      // Next tab should be focused
      const autoLabelsTab = screen.getByText("Auto Labels").closest("button");
      expect(autoLabelsTab).toHaveFocus();
    });

    it("closes dialog with Escape key", async () => {
      const user = userEvent.setup();
      const onClose = vi.fn();
      render(<EmailAutomationSettings isOpen={true} onClose={onClose} />);

      await user.keyboard("{Escape}");

      await waitFor(() => {
        expect(onClose).toHaveBeenCalled();
      });
    });

    it("input fields have proper labels", () => {
      mockUsePreferences.mockReturnValue({
        preferences: { ...defaultPreferences, autoBccEnabled: true },
        isLoading: false,
        isSaving: false,
        updatePreferences: mockUpdatePreferences,
      });

      render(<EmailAutomationSettings {...defaultProps} />);

      // Labels are present (using text content, not actual label elements due to component structure)
      expect(screen.getByText("CRM Email Address")).toBeInTheDocument();
      expect(screen.getByText("Exclude Domains")).toBeInTheDocument();
      expect(screen.getByText("Exclude Email Addresses")).toBeInTheDocument();
    });

    it('toggle buttons have type="button"', () => {
      render(<EmailAutomationSettings {...defaultProps} />);

      const toggleButtons = screen
        .getAllByRole("button")
        .filter(
          (btn) =>
            btn.className.includes("rounded-full") &&
            btn.className.includes("w-11"),
        );

      toggleButtons.forEach((btn) => {
        expect(btn).toHaveAttribute("type", "button");
      });
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // EDGE CASES
  // ═══════════════════════════════════════════════════════════════════════════

  describe("edge cases", () => {
    it("handles rapid tab switching", async () => {
      const user = userEvent.setup();
      render(<EmailAutomationSettings {...defaultProps} />);

      await user.click(screen.getByText("Auto Labels"));
      await user.click(screen.getByText("Auto Reminders"));
      await user.click(screen.getByText("Auto Drafts"));
      await user.click(screen.getByText("Auto BCC"));

      expect(screen.getByText("Enable Auto BCC")).toBeInTheDocument();
    });

    it("handles dialog open/close rapidly", () => {
      const { rerender } = render(
        <EmailAutomationSettings isOpen={true} onClose={vi.fn()} />,
      );

      rerender(<EmailAutomationSettings isOpen={false} onClose={vi.fn()} />);
      rerender(<EmailAutomationSettings isOpen={true} onClose={vi.fn()} />);
      rerender(<EmailAutomationSettings isOpen={false} onClose={vi.fn()} />);
      rerender(<EmailAutomationSettings isOpen={true} onClose={vi.fn()} />);

      expect(screen.getByRole("dialog")).toBeInTheDocument();
    });

    it("handles empty customLabels array", () => {
      mockUsePreferences.mockReturnValue({
        preferences: { ...defaultPreferences, customLabels: [] },
        isLoading: false,
        isSaving: false,
        updatePreferences: mockUpdatePreferences,
      });

      expect(() =>
        render(<EmailAutomationSettings {...defaultProps} />),
      ).not.toThrow();
    });

    it("handles undefined optional fields", () => {
      mockUsePreferences.mockReturnValue({
        preferences: {
          ...defaultPreferences,
          autoBccEmail: undefined,
          autoBccExcludeDomains: undefined,
          autoBccExcludeEmails: undefined,
          customLabels: undefined,
        },
        isLoading: false,
        isSaving: false,
        updatePreferences: mockUpdatePreferences,
      });

      expect(() =>
        render(<EmailAutomationSettings {...defaultProps} />),
      ).not.toThrow();
    });

    it("strips @ from domain input", async () => {
      const user = userEvent.setup();
      mockUsePreferences.mockReturnValue({
        preferences: { ...defaultPreferences, autoBccEnabled: true },
        isLoading: false,
        isSaving: false,
        updatePreferences: mockUpdatePreferences,
      });

      render(<EmailAutomationSettings {...defaultProps} />);

      const domainInput = screen.getByPlaceholderText("example.com");
      await user.type(domainInput, "@test.com{Enter}");

      await waitFor(() => {
        expect(mockUpdatePreferences).toHaveBeenCalledWith({
          autoBccExcludeDomains: ["test.com"],
        });
      });
    });

    it("converts email to lowercase", async () => {
      const user = userEvent.setup();
      mockUsePreferences.mockReturnValue({
        preferences: { ...defaultPreferences, autoBccEnabled: true },
        isLoading: false,
        isSaving: false,
        updatePreferences: mockUpdatePreferences,
      });

      render(<EmailAutomationSettings {...defaultProps} />);

      const emailInput = screen.getByPlaceholderText("user@example.com");
      await user.type(emailInput, "TEST@EXAMPLE.COM{Enter}");

      await waitFor(() => {
        expect(mockUpdatePreferences).toHaveBeenCalledWith({
          autoBccExcludeEmails: ["test@example.com"],
        });
      });
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // TRANSLATION INTEGRATION
  // ═══════════════════════════════════════════════════════════════════════════

  describe("translation integration", () => {
    it("uses translation for title", () => {
      render(<EmailAutomationSettings {...defaultProps} />);
      expect(mockT).toHaveBeenCalledWith("settings.emailAutomation.title");
    });

    it("uses translation for tab labels", () => {
      render(<EmailAutomationSettings {...defaultProps} />);
      expect(mockT).toHaveBeenCalledWith(
        "settings.emailAutomation.tabs.autoBcc",
      );
      expect(mockT).toHaveBeenCalledWith(
        "settings.emailAutomation.tabs.autoLabels",
      );
      expect(mockT).toHaveBeenCalledWith(
        "settings.emailAutomation.tabs.autoReminders",
      );
      expect(mockT).toHaveBeenCalledWith(
        "settings.emailAutomation.tabs.autoDrafts",
      );
    });

    it("uses translation for Auto BCC content", () => {
      render(<EmailAutomationSettings {...defaultProps} />);
      expect(mockT).toHaveBeenCalledWith("settings.autoBcc.enableAutoBcc");
      expect(mockT).toHaveBeenCalledWith("settings.autoBcc.fullDescription");
    });
  });
});
