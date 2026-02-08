import {
  describe,
  it,
  expect,
  vi,
  beforeEach,
  afterEach,
  beforeAll,
} from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AutomationTab } from "../automation-tab";
import { Tabs } from "@/components/ui/tabs";
import type { UserPreferences, CustomLabel } from "@/hooks/use-preferences";
import { toast } from "sonner";

// ResizeObserver polyfill for Radix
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

// Radix pointer capture polyfills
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

// Mock framer-motion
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
    <span data-testid="mail-icon" className={className}>Mail</span>
  ),
  CuteTagIcon: ({ className }: { className?: string }) => (
    <span data-testid="tag-icon" className={className}>Tag</span>
  ),
  CuteBellIcon: ({ className }: { className?: string }) => (
    <span data-testid="bell-icon" className={className}>Bell</span>
  ),
  CuteEditIcon: ({ className }: { className?: string }) => (
    <span data-testid="edit-icon" className={className}>Edit</span>
  ),
  CuteSparklesIcon: ({ className }: { className?: string }) => (
    <span data-testid="sparkles-icon" className={className}>Sparkles</span>
  ),
  CutePlusIcon: ({ className }: { className?: string }) => (
    <span data-testid="plus-icon" className={className}>Plus</span>
  ),
  CuteXIcon: ({ className }: { className?: string }) => (
    <span data-testid="x-icon" className={className}>X</span>
  ),
  CutePencilIcon: ({ className }: { className?: string }) => (
    <span data-testid="pencil-icon" className={className}>Pencil</span>
  ),
  CuteLoaderIcon: ({ className }: { className?: string }) => (
    <span data-testid="loader-icon" className={className}>Loading</span>
  ),
  CuteTrashIcon: ({ className }: { className?: string }) => (
    <span data-testid="trash-icon" className={className}>Trash</span>
  ),
  CuteCheckIcon: ({ className }: { className?: string }) => (
    <span data-testid="check-icon" className={className}>Check</span>
  ),
  CuteMessageIcon: ({ className }: { className?: string }) => (
    <span data-testid="message-icon" className={className}>Message</span>
  ),
}));

// Mock AutoBccRules and SignatureEditor components
vi.mock("../../auto-bcc-rules", () => ({
  AutoBccRules: () => <div data-testid="auto-bcc-rules">Auto-BCC Rules</div>,
}));

vi.mock("../../signature-editor", () => ({
  SignatureEditor: () => (
    <div data-testid="signature-editor">Email Signatures</div>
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

function renderAutomationTab() {
  return render(
    <Tabs defaultValue="automation">
      <AutomationTab />
    </Tabs>,
  );
}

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

describe("Custom Label Uniqueness Validation", () => {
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

  it("rejects a duplicate label name (exact match)", async () => {
    const user = userEvent.setup();
    const existingLabels: CustomLabel[] = [
      { name: "VIP", prompt: "Apply to VIP emails", color: "#ef4444" },
    ];
    mockPreferences = createDefaultPreferences({
      autoLabelsEnabled: true,
      customLabels: existingLabels,
    });
    renderAutomationTab();

    await user.click(screen.getByText("Add"));

    const nameInput = screen.getByPlaceholderText("Label name");
    const promptInput = screen.getByPlaceholderText(
      "AI prompt: e.g., 'Apply to emails about invoices'",
    );

    await user.type(nameInput, "VIP");
    await user.type(promptInput, "Another VIP prompt");
    await user.click(screen.getByText("Add Label"));

    expect(toast.error).toHaveBeenCalledWith(
      "A label with this name already exists",
    );
    expect(mockUpdatePreferences).not.toHaveBeenCalled();
  });

  it("rejects a duplicate label name (case-insensitive)", async () => {
    const user = userEvent.setup();
    const existingLabels: CustomLabel[] = [
      { name: "VIP", prompt: "Apply to VIP emails", color: "#ef4444" },
    ];
    mockPreferences = createDefaultPreferences({
      autoLabelsEnabled: true,
      customLabels: existingLabels,
    });
    renderAutomationTab();

    await user.click(screen.getByText("Add"));

    const nameInput = screen.getByPlaceholderText("Label name");
    const promptInput = screen.getByPlaceholderText(
      "AI prompt: e.g., 'Apply to emails about invoices'",
    );

    await user.type(nameInput, "vip");
    await user.type(promptInput, "Lower case VIP");
    await user.click(screen.getByText("Add Label"));

    expect(toast.error).toHaveBeenCalledWith(
      "A label with this name already exists",
    );
    expect(mockUpdatePreferences).not.toHaveBeenCalled();
  });

  it("rejects a duplicate label name (mixed case)", async () => {
    const user = userEvent.setup();
    const existingLabels: CustomLabel[] = [
      { name: "urgent", prompt: "Apply to urgent emails", color: "#f97316" },
    ];
    mockPreferences = createDefaultPreferences({
      autoLabelsEnabled: true,
      customLabels: existingLabels,
    });
    renderAutomationTab();

    await user.click(screen.getByText("Add"));

    const nameInput = screen.getByPlaceholderText("Label name");
    const promptInput = screen.getByPlaceholderText(
      "AI prompt: e.g., 'Apply to emails about invoices'",
    );

    await user.type(nameInput, "URGENT");
    await user.type(promptInput, "Uppercase urgent");
    await user.click(screen.getByText("Add Label"));

    expect(toast.error).toHaveBeenCalledWith(
      "A label with this name already exists",
    );
    expect(mockUpdatePreferences).not.toHaveBeenCalled();
  });

  it("rejects a duplicate label name with leading/trailing whitespace", async () => {
    const user = userEvent.setup();
    const existingLabels: CustomLabel[] = [
      { name: "Invoice", prompt: "Apply to invoices", color: "#22c55e" },
    ];
    mockPreferences = createDefaultPreferences({
      autoLabelsEnabled: true,
      customLabels: existingLabels,
    });
    renderAutomationTab();

    await user.click(screen.getByText("Add"));

    const nameInput = screen.getByPlaceholderText("Label name");
    const promptInput = screen.getByPlaceholderText(
      "AI prompt: e.g., 'Apply to emails about invoices'",
    );

    // The input value gets trimmed before comparison
    await user.type(nameInput, "  Invoice  ");
    await user.type(promptInput, "Padded invoice");
    await user.click(screen.getByText("Add Label"));

    expect(toast.error).toHaveBeenCalledWith(
      "A label with this name already exists",
    );
    expect(mockUpdatePreferences).not.toHaveBeenCalled();
  });

  it("allows a unique label name to be added", async () => {
    const user = userEvent.setup();
    const existingLabels: CustomLabel[] = [
      { name: "VIP", prompt: "Apply to VIP emails", color: "#ef4444" },
    ];
    mockPreferences = createDefaultPreferences({
      autoLabelsEnabled: true,
      customLabels: existingLabels,
    });
    renderAutomationTab();

    await user.click(screen.getByText("Add"));

    const nameInput = screen.getByPlaceholderText("Label name");
    const promptInput = screen.getByPlaceholderText(
      "AI prompt: e.g., 'Apply to emails about invoices'",
    );

    await user.type(nameInput, "Billing");
    await user.type(promptInput, "Apply to billing emails");
    await user.click(screen.getByText("Add Label"));

    expect(toast.error).not.toHaveBeenCalledWith(
      "A label with this name already exists",
    );
    expect(mockUpdatePreferences).toHaveBeenCalledWith({
      customLabels: [
        { name: "VIP", prompt: "Apply to VIP emails", color: "#ef4444" },
        {
          name: "Billing",
          prompt: "Apply to billing emails",
          color: "#ef4444",
        },
      ],
    });
  });

  it("allows adding label when customLabels is null", async () => {
    const user = userEvent.setup();
    mockPreferences = createDefaultPreferences({
      autoLabelsEnabled: true,
      customLabels: null,
    });
    renderAutomationTab();

    await user.click(screen.getByText("Add"));

    const nameInput = screen.getByPlaceholderText("Label name");
    const promptInput = screen.getByPlaceholderText(
      "AI prompt: e.g., 'Apply to emails about invoices'",
    );

    await user.type(nameInput, "First Label");
    await user.type(promptInput, "First label prompt");
    await user.click(screen.getByText("Add Label"));

    expect(toast.error).not.toHaveBeenCalledWith(
      "A label with this name already exists",
    );
    expect(mockUpdatePreferences).toHaveBeenCalledWith({
      customLabels: [
        {
          name: "First Label",
          prompt: "First label prompt",
          color: "#ef4444",
        },
      ],
    });
  });

  it("allows adding label when customLabels is empty array", async () => {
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

    await user.type(nameInput, "NewLabel");
    await user.type(promptInput, "New label prompt");
    await user.click(screen.getByText("Add Label"));

    expect(toast.error).not.toHaveBeenCalledWith(
      "A label with this name already exists",
    );
    expect(mockUpdatePreferences).toHaveBeenCalledWith({
      customLabels: [
        {
          name: "NewLabel",
          prompt: "New label prompt",
          color: "#ef4444",
        },
      ],
    });
  });

  it("rejects adding when name matches one of multiple existing labels", async () => {
    const user = userEvent.setup();
    const existingLabels: CustomLabel[] = [
      { name: "Alpha", prompt: "Alpha prompt", color: "#ef4444" },
      { name: "Beta", prompt: "Beta prompt", color: "#22c55e" },
      { name: "Gamma", prompt: "Gamma prompt", color: "#3b82f6" },
    ];
    mockPreferences = createDefaultPreferences({
      autoLabelsEnabled: true,
      customLabels: existingLabels,
    });
    renderAutomationTab();

    await user.click(screen.getByText("Add"));

    const nameInput = screen.getByPlaceholderText("Label name");
    const promptInput = screen.getByPlaceholderText(
      "AI prompt: e.g., 'Apply to emails about invoices'",
    );

    await user.type(nameInput, "beta");
    await user.type(promptInput, "Duplicate beta");
    await user.click(screen.getByText("Add Label"));

    expect(toast.error).toHaveBeenCalledWith(
      "A label with this name already exists",
    );
    expect(mockUpdatePreferences).not.toHaveBeenCalled();
  });
});
