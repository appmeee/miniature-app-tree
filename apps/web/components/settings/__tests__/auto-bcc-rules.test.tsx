import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AutoBccRules } from "../auto-bcc-rules";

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

// Mock cute icons
vi.mock("@/components/icons/cute-icons", () => ({
  CuteMailIcon: () => <span data-testid="mail-icon">Mail</span>,
  CutePlusIcon: () => <span data-testid="plus-icon">Plus</span>,
  CuteTrashIcon: () => <span data-testid="trash-icon">Trash</span>,
  CuteEditIcon: () => <span data-testid="edit-icon">Edit</span>,
  CuteLoaderIcon: ({ className }: { className?: string }) => (
    <span data-testid="loader-icon" className={className}>
      Loading
    </span>
  ),
  CuteXIcon: () => <span data-testid="x-icon">X</span>,
  CuteCheckIcon: () => <span data-testid="check-icon">Check</span>,
  CuteChevronDownIcon: ({ className }: { className?: string }) => (
    <span data-testid="chevron-down-icon" className={className}>
      ChevronDown
    </span>
  ),
  CuteChevronUpIcon: ({ className }: { className?: string }) => (
    <span data-testid="chevron-up-icon" className={className}>
      ChevronUp
    </span>
  ),
}));

// Mock fetch
const mockFetch = vi.fn();
global.fetch = mockFetch;

// Types for mock rules
interface MockCondition {
  type: "domain" | "keyword" | "label";
  field?: "to" | "cc" | "subject" | "from";
  operator:
    | "contains"
    | "equals"
    | "starts_with"
    | "ends_with"
    | "matches"
    | "not_contains";
  value: string;
}

interface MockRule {
  id: string;
  name: string;
  conditions: MockCondition[];
  bccAddresses: string[];
  enabled: boolean;
  createdAt: Date;
  updatedAt: Date;
}

function createMockRule(overrides: Partial<MockRule> = {}): MockRule {
  return {
    id: "rule-1",
    name: "Test Rule",
    conditions: [],
    bccAddresses: ["archive@example.com"],
    enabled: true,
    createdAt: new Date("2024-01-01"),
    updatedAt: new Date("2024-01-01"),
    ...overrides,
  };
}

describe("AutoBccRules", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockFetch.mockReset();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // LOADING STATES
  // ═══════════════════════════════════════════════════════════════════════════

  describe("loading states", () => {
    it("shows loading spinner while fetching rules", () => {
      mockFetch.mockImplementation(() => new Promise(() => {}));
      render(<AutoBccRules />);

      expect(screen.getByTestId("loader-icon")).toBeInTheDocument();
    });

    it("hides loading spinner after rules are loaded", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ rules: [] }),
      });

      render(<AutoBccRules />);

      await waitFor(() => {
        expect(screen.queryByTestId("loader-icon")).not.toBeInTheDocument();
      });
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // COMPONENT RENDERING
  // ═══════════════════════════════════════════════════════════════════════════

  describe("component rendering", () => {
    it("renders title and description", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ rules: [] }),
      });

      render(<AutoBccRules />);

      await waitFor(() => {
        expect(screen.getByText("Auto-BCC Rules")).toBeInTheDocument();
        expect(
          screen.getByText(/Automatically BCC outgoing emails/),
        ).toBeInTheDocument();
      });
    });

    it("renders Add Rule button", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ rules: [] }),
      });

      render(<AutoBccRules />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Add Rule/i }),
        ).toBeInTheDocument();
      });
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // EMPTY STATE
  // ═══════════════════════════════════════════════════════════════════════════

  describe("empty state", () => {
    it("shows empty state when no rules exist", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ rules: [] }),
      });

      render(<AutoBccRules />);

      await waitFor(() => {
        expect(screen.getByText("No Auto-BCC Rules")).toBeInTheDocument();
        expect(
          screen.getByText(/Create rules to automatically BCC/),
        ).toBeInTheDocument();
      });
    });

    it("shows create first rule button in empty state", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ rules: [] }),
      });

      render(<AutoBccRules />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Create Your First Rule/i }),
        ).toBeInTheDocument();
      });
    });

    it("shows mail icon in empty state", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ rules: [] }),
      });

      render(<AutoBccRules />);

      await waitFor(() => {
        const emptyStateIcons = screen.getAllByTestId("mail-icon");
        expect(emptyStateIcons.length).toBeGreaterThan(0);
      });
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // LIST OF EXISTING RULES
  // ═══════════════════════════════════════════════════════════════════════════

  describe("list of existing rules", () => {
    it("displays list of existing rules", async () => {
      const rules = [
        createMockRule({ id: "rule-1", name: "CRM Integration" }),
        createMockRule({ id: "rule-2", name: "Compliance Copy" }),
      ];
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ rules }),
      });

      render(<AutoBccRules />);

      await waitFor(() => {
        expect(screen.getByText("CRM Integration")).toBeInTheDocument();
        expect(screen.getByText("Compliance Copy")).toBeInTheDocument();
      });
    });

    it("displays BCC addresses for each rule", async () => {
      const rules = [
        createMockRule({
          id: "rule-1",
          name: "Test Rule",
          bccAddresses: ["crm@example.com", "archive@example.com"],
        }),
      ];
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ rules }),
      });

      render(<AutoBccRules />);

      await waitFor(() => {
        expect(
          screen.getByText("BCC to: crm@example.com, archive@example.com"),
        ).toBeInTheDocument();
      });
    });

    it("displays conditions for rules with conditions", async () => {
      const rules = [
        createMockRule({
          id: "rule-1",
          name: "Domain Rule",
          conditions: [
            { type: "domain", operator: "contains", value: "example.com" },
          ],
        }),
      ];
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ rules }),
      });

      render(<AutoBccRules />);

      await waitFor(() => {
        expect(screen.getByText("Conditions:")).toBeInTheDocument();
        expect(
          screen.getByText(/Domain Match.*contains.*example.com/i),
        ).toBeInTheDocument();
      });
    });

    it('displays "Applies to all outgoing emails" when no conditions', async () => {
      const rules = [
        createMockRule({
          id: "rule-1",
          name: "All Emails Rule",
          conditions: [],
        }),
      ];
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ rules }),
      });

      render(<AutoBccRules />);

      await waitFor(() => {
        expect(
          screen.getByText("Applies to all outgoing emails"),
        ).toBeInTheDocument();
      });
    });

    it("displays edit and delete buttons for each rule", async () => {
      const rules = [createMockRule()];
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ rules }),
      });

      render(<AutoBccRules />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Edit/i }),
        ).toBeInTheDocument();
        expect(
          screen.getByRole("button", { name: /Delete/i }),
        ).toBeInTheDocument();
      });
    });

    it("displays enabled/disabled switch for each rule", async () => {
      const rules = [createMockRule()];
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ rules }),
      });

      render(<AutoBccRules />);

      await waitFor(() => {
        const switches = screen.getAllByRole("switch");
        expect(switches.length).toBeGreaterThan(0);
      });
    });

    it("shows reduced opacity for disabled rules", async () => {
      const rules = [
        createMockRule({ id: "rule-1", name: "Disabled Rule", enabled: false }),
      ];
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ rules }),
      });

      render(<AutoBccRules />);

      await waitFor(() => {
        expect(screen.getByText("Disabled Rule")).toBeInTheDocument();
        // The card should have opacity-60 class when disabled
        const ruleCard = screen
          .getByText("Disabled Rule")
          .closest(".transition-opacity");
        expect(ruleCard).toHaveClass("opacity-60");
      });
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // CREATE NEW RULE FORM
  // ═══════════════════════════════════════════════════════════════════════════

  describe("create new rule form", () => {
    it("opens create dialog when clicking Add Rule button", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ rules: [] }),
      });

      render(<AutoBccRules />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Add Rule/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Add Rule/i }));

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
        expect(screen.getByText("Create Auto-BCC Rule")).toBeInTheDocument();
      });
    });

    it("opens create dialog from empty state button", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ rules: [] }),
      });

      render(<AutoBccRules />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Create Your First Rule/i }),
        ).toBeInTheDocument();
      });

      await user.click(
        screen.getByRole("button", { name: /Create Your First Rule/i }),
      );

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
      });
    });

    it("displays rule name input field", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ rules: [] }),
      });

      render(<AutoBccRules />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Add Rule/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Add Rule/i }));

      await waitFor(() => {
        expect(screen.getByText("Rule Name")).toBeInTheDocument();
        expect(
          screen.getByPlaceholderText("e.g., CRM Integration"),
        ).toBeInTheDocument();
      });
    });

    it("displays BCC addresses section", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ rules: [] }),
      });

      render(<AutoBccRules />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Add Rule/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Add Rule/i }));

      await waitFor(() => {
        expect(screen.getByText("BCC Addresses")).toBeInTheDocument();
        expect(
          screen.getByPlaceholderText("email@example.com"),
        ).toBeInTheDocument();
      });
    });

    it("displays conditions section with Add Condition button", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ rules: [] }),
      });

      render(<AutoBccRules />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Add Rule/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Add Rule/i }));

      await waitFor(() => {
        expect(screen.getByText("Conditions (Optional)")).toBeInTheDocument();
        expect(
          screen.getByRole("button", { name: /Add Condition/i }),
        ).toBeInTheDocument();
      });
    });

    it("displays enable rule toggle", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ rules: [] }),
      });

      render(<AutoBccRules />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Add Rule/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Add Rule/i }));

      await waitFor(() => {
        expect(screen.getByText("Enable Rule")).toBeInTheDocument();
        expect(screen.getByRole("switch")).toBeInTheDocument();
      });
    });

    it("displays cancel and create buttons in dialog footer", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ rules: [] }),
      });

      render(<AutoBccRules />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Add Rule/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Add Rule/i }));

      await waitFor(() => {
        const dialog = screen.getByRole("dialog");
        expect(
          within(dialog).getByRole("button", { name: /Cancel/i }),
        ).toBeInTheDocument();
        expect(
          within(dialog).getByRole("button", { name: /Create Rule/i }),
        ).toBeInTheDocument();
      });
    });

    it("closes dialog when clicking cancel", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ rules: [] }),
      });

      render(<AutoBccRules />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Add Rule/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Add Rule/i }));

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Cancel/i }));

      await waitFor(() => {
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      });
    });

    it("shows message when no conditions are added", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ rules: [] }),
      });

      render(<AutoBccRules />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Add Rule/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Add Rule/i }));

      await waitFor(() => {
        expect(
          screen.getByText(
            "No conditions means this rule will apply to all outgoing emails.",
          ),
        ).toBeInTheDocument();
      });
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // EMAIL ADDRESS INPUT VALIDATION
  // ═══════════════════════════════════════════════════════════════════════════

  describe("email address input validation", () => {
    it("adds valid email address to list", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ rules: [] }),
      });

      render(<AutoBccRules />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Add Rule/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Add Rule/i }));

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
      });

      // Use Enter key to add email which works reliably
      const emailInput = screen.getByPlaceholderText("email@example.com");
      await user.type(emailInput, "test@example.com{Enter}");

      await waitFor(() => {
        expect(screen.getByText("test@example.com")).toBeInTheDocument();
      });
    });

    it("shows error for invalid email address", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ rules: [] }),
      });

      render(<AutoBccRules />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Add Rule/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Add Rule/i }));

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
      });

      // Use Enter key to try adding invalid email
      const emailInput = screen.getByPlaceholderText("email@example.com");
      await user.type(emailInput, "invalid-email{Enter}");

      expect(mockToastError).toHaveBeenCalledWith(
        "Please enter a valid email address",
      );
    });

    it("shows error for duplicate email address", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ rules: [] }),
      });

      render(<AutoBccRules />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Add Rule/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Add Rule/i }));

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
      });

      const emailInput = screen.getByPlaceholderText("email@example.com");

      // Add first email using Enter
      await user.type(emailInput, "test@example.com{Enter}");

      await waitFor(() => {
        expect(screen.getByText("test@example.com")).toBeInTheDocument();
      });

      // Try to add same email again using Enter
      await user.type(emailInput, "test@example.com{Enter}");

      expect(mockToastError).toHaveBeenCalledWith("Email already added");
    });

    it("allows adding email by pressing Enter", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ rules: [] }),
      });

      render(<AutoBccRules />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Add Rule/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Add Rule/i }));

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
      });

      const emailInput = screen.getByPlaceholderText("email@example.com");
      await user.type(emailInput, "enter@example.com{Enter}");

      await waitFor(() => {
        expect(screen.getByText("enter@example.com")).toBeInTheDocument();
      });
    });

    it("allows removing email from list", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ rules: [] }),
      });

      render(<AutoBccRules />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Add Rule/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Add Rule/i }));

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
      });

      // Add an email first
      const emailInput = screen.getByPlaceholderText("email@example.com");
      await user.type(emailInput, "remove@example.com{Enter}");

      await waitFor(() => {
        expect(screen.getByText("remove@example.com")).toBeInTheDocument();
      });

      // Find the remove button in the badge
      const emailBadge = screen.getByText("remove@example.com").closest("div");
      const removeButton = emailBadge?.querySelector("button");
      if (removeButton) {
        await user.click(removeButton);
      }

      await waitFor(() => {
        expect(
          screen.queryByText("remove@example.com"),
        ).not.toBeInTheDocument();
      });
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // CONDITION CONFIGURATION
  // ═══════════════════════════════════════════════════════════════════════════

  describe("condition configuration", () => {
    it("adds new condition when clicking Add Condition", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ rules: [] }),
      });

      render(<AutoBccRules />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Add Rule/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Add Rule/i }));

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Add Condition/i }));

      await waitFor(() => {
        // Should have condition input for value
        expect(
          screen.getByPlaceholderText("e.g., example.com"),
        ).toBeInTheDocument();
      });
    });

    it("displays condition value input with placeholder", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ rules: [] }),
      });

      render(<AutoBccRules />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Add Rule/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Add Rule/i }));

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Add Condition/i }));

      await waitFor(() => {
        // Default type is 'domain' so placeholder should be for domain
        expect(
          screen.getByPlaceholderText("e.g., example.com"),
        ).toBeInTheDocument();
      });
    });

    it("allows entering condition value", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ rules: [] }),
      });

      render(<AutoBccRules />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Add Rule/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Add Rule/i }));

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Add Condition/i }));

      await waitFor(() => {
        expect(
          screen.getByPlaceholderText("e.g., example.com"),
        ).toBeInTheDocument();
      });

      // Type in the condition value input
      const valueInput = screen.getByPlaceholderText("e.g., example.com");
      await user.type(valueInput, "acme.com");

      expect(valueInput).toHaveValue("acme.com");
    });

    it("displays condition selectors after adding condition", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ rules: [] }),
      });

      render(<AutoBccRules />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Add Rule/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Add Rule/i }));

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Add Condition/i }));

      await waitFor(() => {
        // The condition builder should have selects for type and operator
        const comboboxes = screen.getAllByRole("combobox");
        // At least 2 comboboxes: type and operator (domain type doesn't have field)
        expect(comboboxes.length).toBeGreaterThanOrEqual(2);
      });
    });

    it("allows removing a condition", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ rules: [] }),
      });

      render(<AutoBccRules />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Add Rule/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Add Rule/i }));

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Add Condition/i }));

      await waitFor(() => {
        expect(
          screen.getByPlaceholderText("e.g., example.com"),
        ).toBeInTheDocument();
      });

      // Find and click the remove condition button (X icon in the condition builder)
      const dialog = screen.getByRole("dialog");
      const xIcons = within(dialog).getAllByTestId("x-icon");
      // The first x-icon in the dialog that has a button parent is the remove condition button
      const removeButton = xIcons[0]?.closest("button");
      if (removeButton) {
        await user.click(removeButton);
      }

      await waitFor(() => {
        // Should show the no conditions message again
        expect(
          screen.getByText(
            "No conditions means this rule will apply to all outgoing emails.",
          ),
        ).toBeInTheDocument();
      });
    });

    it("shows AND logic message when multiple conditions exist", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ rules: [] }),
      });

      render(<AutoBccRules />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Add Rule/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Add Rule/i }));

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
      });

      // Add two conditions
      await user.click(screen.getByRole("button", { name: /Add Condition/i }));
      await user.click(screen.getByRole("button", { name: /Add Condition/i }));

      await waitFor(() => {
        expect(
          screen.getByText("All conditions must match (AND logic)"),
        ).toBeInTheDocument();
      });
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // ENABLE/DISABLE RULE TOGGLE
  // ═══════════════════════════════════════════════════════════════════════════

  describe("enable/disable rule toggle", () => {
    it("toggles rule enabled state when clicking switch", async () => {
      const user = userEvent.setup();
      const rules = [
        createMockRule({ id: "rule-1", name: "Test Rule", enabled: true }),
      ];
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ rules }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({}),
        });

      render(<AutoBccRules />);

      await waitFor(() => {
        expect(screen.getByText("Test Rule")).toBeInTheDocument();
      });

      const toggleSwitch = screen.getAllByRole("switch")[0];
      await user.click(toggleSwitch);

      await waitFor(() => {
        expect(mockFetch).toHaveBeenCalledWith(
          "/api/settings/auto-bcc/rule-1",
          expect.objectContaining({
            method: "PATCH",
            body: JSON.stringify({ enabled: false }),
          }),
        );
      });
    });

    it("shows success toast when toggling rule", async () => {
      const user = userEvent.setup();
      const rules = [
        createMockRule({ id: "rule-1", name: "Test Rule", enabled: true }),
      ];
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ rules }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({}),
        });

      render(<AutoBccRules />);

      await waitFor(() => {
        expect(screen.getByText("Test Rule")).toBeInTheDocument();
      });

      const toggleSwitch = screen.getAllByRole("switch")[0];
      await user.click(toggleSwitch);

      await waitFor(() => {
        expect(mockToastSuccess).toHaveBeenCalledWith("Rule disabled");
      });
    });

    it("shows error toast when toggle fails", async () => {
      const user = userEvent.setup();
      const rules = [
        createMockRule({ id: "rule-1", name: "Test Rule", enabled: true }),
      ];
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ rules }),
        })
        .mockResolvedValueOnce({
          ok: false,
          json: () => Promise.resolve({ error: "Failed" }),
        });

      render(<AutoBccRules />);

      await waitFor(() => {
        expect(screen.getByText("Test Rule")).toBeInTheDocument();
      });

      const toggleSwitch = screen.getAllByRole("switch")[0];
      await user.click(toggleSwitch);

      await waitFor(() => {
        expect(mockToastError).toHaveBeenCalledWith("Failed to update rule");
      });
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // EDIT RULE
  // ═══════════════════════════════════════════════════════════════════════════

  describe("edit rule", () => {
    it("opens edit dialog when clicking edit button", async () => {
      const user = userEvent.setup();
      const rules = [createMockRule({ id: "rule-1", name: "Test Rule" })];
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ rules }),
      });

      render(<AutoBccRules />);

      await waitFor(() => {
        expect(screen.getByText("Test Rule")).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Edit/i }));

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
        expect(screen.getByText("Edit Rule")).toBeInTheDocument();
      });
    });

    it("populates form with existing rule data", async () => {
      const user = userEvent.setup();
      const rules = [
        createMockRule({
          id: "rule-1",
          name: "Existing Rule",
          bccAddresses: ["existing@example.com"],
          enabled: false,
        }),
      ];
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ rules }),
      });

      render(<AutoBccRules />);

      await waitFor(() => {
        expect(screen.getByText("Existing Rule")).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Edit/i }));

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
      });

      // Check form is populated
      expect(screen.getByPlaceholderText("e.g., CRM Integration")).toHaveValue(
        "Existing Rule",
      );
      expect(screen.getByText("existing@example.com")).toBeInTheDocument();
    });

    it("shows Update Rule button instead of Create Rule when editing", async () => {
      const user = userEvent.setup();
      const rules = [createMockRule({ id: "rule-1", name: "Test Rule" })];
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ rules }),
      });

      render(<AutoBccRules />);

      await waitFor(() => {
        expect(screen.getByText("Test Rule")).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Edit/i }));

      await waitFor(() => {
        const dialog = screen.getByRole("dialog");
        expect(
          within(dialog).getByRole("button", { name: /Update Rule/i }),
        ).toBeInTheDocument();
        expect(
          within(dialog).queryByRole("button", { name: /Create Rule/i }),
        ).not.toBeInTheDocument();
      });
    });

    it("calls update API when saving edited rule", async () => {
      const user = userEvent.setup();
      const rules = [
        createMockRule({
          id: "rule-1",
          name: "Original Name",
          bccAddresses: ["test@example.com"],
        }),
      ];
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ rules }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({}),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ rules }),
        });

      render(<AutoBccRules />);

      await waitFor(() => {
        expect(screen.getByText("Original Name")).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Edit/i }));

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
      });

      // Update the name
      const nameInput = screen.getByPlaceholderText("e.g., CRM Integration");
      await user.clear(nameInput);
      await user.type(nameInput, "Updated Name");

      const dialog = screen.getByRole("dialog");
      await user.click(
        within(dialog).getByRole("button", { name: /Update Rule/i }),
      );

      await waitFor(() => {
        expect(mockFetch).toHaveBeenCalledWith(
          "/api/settings/auto-bcc/rule-1",
          expect.objectContaining({
            method: "PATCH",
          }),
        );
      });
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // DELETE RULE WITH CONFIRMATION
  // ═══════════════════════════════════════════════════════════════════════════

  describe("delete rule with confirmation", () => {
    it("opens delete confirmation dialog when clicking delete", async () => {
      const user = userEvent.setup();
      const rules = [createMockRule({ id: "rule-1", name: "Test Rule" })];
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ rules }),
      });

      render(<AutoBccRules />);

      await waitFor(() => {
        expect(screen.getByText("Test Rule")).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Delete/i }));

      await waitFor(() => {
        expect(screen.getByText("Delete Rule")).toBeInTheDocument();
        expect(
          screen.getByText(/Are you sure you want to delete this rule/),
        ).toBeInTheDocument();
      });
    });

    it("shows cancel button in delete confirmation", async () => {
      const user = userEvent.setup();
      const rules = [createMockRule({ id: "rule-1", name: "Test Rule" })];
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ rules }),
      });

      render(<AutoBccRules />);

      await waitFor(() => {
        expect(screen.getByText("Test Rule")).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Delete/i }));

      await waitFor(() => {
        const dialogs = screen.getAllByRole("dialog");
        const deleteDialog = dialogs[dialogs.length - 1];
        expect(
          within(deleteDialog).getByRole("button", { name: /Cancel/i }),
        ).toBeInTheDocument();
      });
    });

    it("closes delete confirmation when clicking cancel", async () => {
      const user = userEvent.setup();
      const rules = [createMockRule({ id: "rule-1", name: "Test Rule" })];
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ rules }),
      });

      render(<AutoBccRules />);

      await waitFor(() => {
        expect(screen.getByText("Test Rule")).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Delete/i }));

      await waitFor(() => {
        expect(screen.getByText("Delete Rule")).toBeInTheDocument();
      });

      const dialogs = screen.getAllByRole("dialog");
      const deleteDialog = dialogs[dialogs.length - 1];
      await user.click(
        within(deleteDialog).getByRole("button", { name: /Cancel/i }),
      );

      await waitFor(() => {
        expect(
          screen.queryByText(/Are you sure you want to delete/),
        ).not.toBeInTheDocument();
      });
    });

    it("deletes rule when confirming deletion", async () => {
      const user = userEvent.setup();
      const rules = [createMockRule({ id: "rule-1", name: "Test Rule" })];
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ rules }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({}),
        });

      render(<AutoBccRules />);

      await waitFor(() => {
        expect(screen.getByText("Test Rule")).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Delete/i }));

      await waitFor(() => {
        expect(screen.getByText("Delete Rule")).toBeInTheDocument();
      });

      // Find the Delete button in the confirmation dialog (it's destructive variant)
      const dialogs = screen.getAllByRole("dialog");
      const deleteDialog = dialogs[dialogs.length - 1];
      const deleteButton = within(deleteDialog)
        .getAllByRole("button")
        .find(
          (btn) =>
            btn.textContent === "Delete" ||
            btn.textContent?.includes("Deleting"),
        );

      if (deleteButton) {
        await user.click(deleteButton);
      }

      await waitFor(() => {
        expect(mockFetch).toHaveBeenCalledWith(
          "/api/settings/auto-bcc/rule-1",
          expect.objectContaining({
            method: "DELETE",
          }),
        );
      });
    });

    it("shows success toast after deletion", async () => {
      const user = userEvent.setup();
      const rules = [createMockRule({ id: "rule-1", name: "Test Rule" })];
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ rules }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({}),
        });

      render(<AutoBccRules />);

      await waitFor(() => {
        expect(screen.getByText("Test Rule")).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Delete/i }));

      await waitFor(() => {
        expect(screen.getByText("Delete Rule")).toBeInTheDocument();
      });

      const dialogs = screen.getAllByRole("dialog");
      const deleteDialog = dialogs[dialogs.length - 1];
      const deleteButton = within(deleteDialog)
        .getAllByRole("button")
        .find((btn) => btn.textContent === "Delete");

      if (deleteButton) {
        await user.click(deleteButton);
      }

      await waitFor(() => {
        expect(mockToastSuccess).toHaveBeenCalledWith("Rule deleted");
      });
    });

    it("shows error toast when deletion fails", async () => {
      const user = userEvent.setup();
      const rules = [createMockRule({ id: "rule-1", name: "Test Rule" })];
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ rules }),
        })
        .mockResolvedValueOnce({
          ok: false,
          json: () => Promise.resolve({ error: "Failed" }),
        });

      render(<AutoBccRules />);

      await waitFor(() => {
        expect(screen.getByText("Test Rule")).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Delete/i }));

      await waitFor(() => {
        expect(screen.getByText("Delete Rule")).toBeInTheDocument();
      });

      const dialogs = screen.getAllByRole("dialog");
      const deleteDialog = dialogs[dialogs.length - 1];
      const deleteButton = within(deleteDialog)
        .getAllByRole("button")
        .find((btn) => btn.textContent === "Delete");

      if (deleteButton) {
        await user.click(deleteButton);
      }

      await waitFor(() => {
        expect(mockToastError).toHaveBeenCalledWith("Failed to delete rule");
      });
    });

    it("removes rule from list after successful deletion", async () => {
      const user = userEvent.setup();
      const rules = [
        createMockRule({ id: "rule-1", name: "Rule One" }),
        createMockRule({ id: "rule-2", name: "Rule Two" }),
      ];
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ rules }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({}),
        });

      render(<AutoBccRules />);

      await waitFor(() => {
        expect(screen.getByText("Rule One")).toBeInTheDocument();
        expect(screen.getByText("Rule Two")).toBeInTheDocument();
      });

      // Delete the first rule
      const deleteButtons = screen.getAllByRole("button", { name: /Delete/i });
      await user.click(deleteButtons[0]);

      await waitFor(() => {
        expect(screen.getByText("Delete Rule")).toBeInTheDocument();
      });

      const dialogs = screen.getAllByRole("dialog");
      const deleteDialog = dialogs[dialogs.length - 1];
      const confirmDeleteButton = within(deleteDialog)
        .getAllByRole("button")
        .find((btn) => btn.textContent === "Delete");

      if (confirmDeleteButton) {
        await user.click(confirmDeleteButton);
      }

      await waitFor(() => {
        expect(screen.queryByText("Rule One")).not.toBeInTheDocument();
        expect(screen.getByText("Rule Two")).toBeInTheDocument();
      });
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // FORM VALIDATION
  // ═══════════════════════════════════════════════════════════════════════════

  describe("form validation", () => {
    it("shows error when rule name is empty", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ rules: [] }),
      });

      render(<AutoBccRules />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Add Rule/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Add Rule/i }));

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
      });

      // Add an email but no name
      const emailInput = screen.getByPlaceholderText("email@example.com");
      await user.type(emailInput, "test@example.com{Enter}");

      const dialog = screen.getByRole("dialog");
      await user.click(
        within(dialog).getByRole("button", { name: /Create Rule/i }),
      );

      expect(mockToastError).toHaveBeenCalledWith("Please enter a rule name");
    });

    it("shows error when no BCC email addresses", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ rules: [] }),
      });

      render(<AutoBccRules />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Add Rule/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Add Rule/i }));

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
      });

      // Add name but no email
      const nameInput = screen.getByPlaceholderText("e.g., CRM Integration");
      await user.type(nameInput, "My Rule");

      const dialog = screen.getByRole("dialog");
      await user.click(
        within(dialog).getByRole("button", { name: /Create Rule/i }),
      );

      expect(mockToastError).toHaveBeenCalledWith(
        "Please add at least one BCC email address",
      );
    });

    it("shows error when condition value is empty", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ rules: [] }),
      });

      render(<AutoBccRules />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Add Rule/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Add Rule/i }));

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
      });

      // Fill in name and email
      const nameInput = screen.getByPlaceholderText("e.g., CRM Integration");
      await user.type(nameInput, "My Rule");

      const emailInput = screen.getByPlaceholderText("email@example.com");
      await user.type(emailInput, "test@example.com{Enter}");

      await waitFor(() => {
        expect(screen.getByText("test@example.com")).toBeInTheDocument();
      });

      // Add a condition but leave value empty
      await user.click(screen.getByRole("button", { name: /Add Condition/i }));

      await waitFor(() => {
        expect(
          screen.getByPlaceholderText("e.g., example.com"),
        ).toBeInTheDocument();
      });

      const dialog = screen.getByRole("dialog");
      await user.click(
        within(dialog).getByRole("button", { name: /Create Rule/i }),
      );

      expect(mockToastError).toHaveBeenCalledWith(
        "Please fill in all condition values",
      );
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // CREATE RULE SUCCESS
  // ═══════════════════════════════════════════════════════════════════════════

  describe("create rule success", () => {
    it("creates rule successfully with valid data", async () => {
      const user = userEvent.setup();
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ rules: [] }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ id: "new-rule" }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () =>
            Promise.resolve({
              rules: [createMockRule({ id: "new-rule", name: "New Rule" })],
            }),
        });

      render(<AutoBccRules />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Add Rule/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Add Rule/i }));

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
      });

      const nameInput = screen.getByPlaceholderText("e.g., CRM Integration");
      await user.type(nameInput, "New Rule");

      const emailInput = screen.getByPlaceholderText("email@example.com");
      await user.type(emailInput, "crm@example.com{Enter}");

      const dialog = screen.getByRole("dialog");
      await user.click(
        within(dialog).getByRole("button", { name: /Create Rule/i }),
      );

      await waitFor(() => {
        expect(mockFetch).toHaveBeenCalledWith(
          "/api/settings/auto-bcc",
          expect.objectContaining({
            method: "POST",
          }),
        );
      });
    });

    it("shows success toast after creating rule", async () => {
      const user = userEvent.setup();
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ rules: [] }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ id: "new-rule" }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () =>
            Promise.resolve({
              rules: [createMockRule({ id: "new-rule", name: "New Rule" })],
            }),
        });

      render(<AutoBccRules />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Add Rule/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Add Rule/i }));

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
      });

      const nameInput = screen.getByPlaceholderText("e.g., CRM Integration");
      await user.type(nameInput, "New Rule");

      const emailInput = screen.getByPlaceholderText("email@example.com");
      await user.type(emailInput, "crm@example.com{Enter}");

      const dialog = screen.getByRole("dialog");
      await user.click(
        within(dialog).getByRole("button", { name: /Create Rule/i }),
      );

      await waitFor(() => {
        expect(mockToastSuccess).toHaveBeenCalledWith("Rule created");
      });
    });

    it("closes dialog after successful creation", async () => {
      const user = userEvent.setup();
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ rules: [] }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ id: "new-rule" }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () =>
            Promise.resolve({
              rules: [createMockRule({ id: "new-rule", name: "New Rule" })],
            }),
        });

      render(<AutoBccRules />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Add Rule/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Add Rule/i }));

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
      });

      const nameInput = screen.getByPlaceholderText("e.g., CRM Integration");
      await user.type(nameInput, "New Rule");

      const emailInput = screen.getByPlaceholderText("email@example.com");
      await user.type(emailInput, "crm@example.com{Enter}");

      const dialog = screen.getByRole("dialog");
      await user.click(
        within(dialog).getByRole("button", { name: /Create Rule/i }),
      );

      await waitFor(() => {
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      });
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // SAVING STATE
  // ═══════════════════════════════════════════════════════════════════════════

  describe("saving state", () => {
    it("shows saving indicator while creating rule", async () => {
      const user = userEvent.setup();
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ rules: [] }),
        })
        .mockImplementationOnce(() => new Promise(() => {}));

      render(<AutoBccRules />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Add Rule/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Add Rule/i }));

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
      });

      const nameInput = screen.getByPlaceholderText("e.g., CRM Integration");
      await user.type(nameInput, "New Rule");

      const emailInput = screen.getByPlaceholderText("email@example.com");
      await user.type(emailInput, "crm@example.com{Enter}");

      const dialog = screen.getByRole("dialog");
      await user.click(
        within(dialog).getByRole("button", { name: /Create Rule/i }),
      );

      await waitFor(() => {
        expect(screen.getByText("Saving...")).toBeInTheDocument();
      });
    });

    it("disables buttons while saving", async () => {
      const user = userEvent.setup();
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ rules: [] }),
        })
        .mockImplementationOnce(() => new Promise(() => {}));

      render(<AutoBccRules />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Add Rule/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Add Rule/i }));

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
      });

      const nameInput = screen.getByPlaceholderText("e.g., CRM Integration");
      await user.type(nameInput, "New Rule");

      const emailInput = screen.getByPlaceholderText("email@example.com");
      await user.type(emailInput, "crm@example.com{Enter}");

      const dialog = screen.getByRole("dialog");
      await user.click(
        within(dialog).getByRole("button", { name: /Create Rule/i }),
      );

      await waitFor(() => {
        const cancelButton = within(dialog).getByRole("button", {
          name: /Cancel/i,
        });
        expect(cancelButton).toBeDisabled();
      });
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // ERROR HANDLING
  // ═══════════════════════════════════════════════════════════════════════════

  describe("error handling", () => {
    it("shows error toast when fetch fails", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        json: () => Promise.resolve({ error: "Server error" }),
      });

      render(<AutoBccRules />);

      await waitFor(() => {
        expect(mockToastError).toHaveBeenCalledWith("Failed to load rules");
      });
    });

    it("handles network error during fetch", async () => {
      const consoleSpy = vi
        .spyOn(console, "error")
        .mockImplementation(() => {});
      mockFetch.mockRejectedValueOnce(new Error("Network error"));

      render(<AutoBccRules />);

      await waitFor(() => {
        expect(mockToastError).toHaveBeenCalledWith("Failed to load rules");
      });

      consoleSpy.mockRestore();
    });

    it("shows error toast when create fails", async () => {
      const user = userEvent.setup();
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ rules: [] }),
        })
        .mockResolvedValueOnce({
          ok: false,
          json: () => Promise.resolve({ error: "Validation error" }),
        });

      render(<AutoBccRules />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Add Rule/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Add Rule/i }));

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
      });

      const nameInput = screen.getByPlaceholderText("e.g., CRM Integration");
      await user.type(nameInput, "New Rule");

      const emailInput = screen.getByPlaceholderText("email@example.com");
      await user.type(emailInput, "crm@example.com{Enter}");

      const dialog = screen.getByRole("dialog");
      await user.click(
        within(dialog).getByRole("button", { name: /Create Rule/i }),
      );

      await waitFor(() => {
        expect(mockToastError).toHaveBeenCalledWith("Validation error");
      });
    });

    it("shows generic error message when no error in response", async () => {
      const user = userEvent.setup();
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ rules: [] }),
        })
        .mockResolvedValueOnce({
          ok: false,
          json: () => Promise.resolve({}),
        });

      render(<AutoBccRules />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Add Rule/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Add Rule/i }));

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
      });

      const nameInput = screen.getByPlaceholderText("e.g., CRM Integration");
      await user.type(nameInput, "New Rule");

      const emailInput = screen.getByPlaceholderText("email@example.com");
      await user.type(emailInput, "crm@example.com{Enter}");

      const dialog = screen.getByRole("dialog");
      await user.click(
        within(dialog).getByRole("button", { name: /Create Rule/i }),
      );

      await waitFor(() => {
        expect(mockToastError).toHaveBeenCalledWith("Failed to save rule");
      });
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // FORM RESET
  // ═══════════════════════════════════════════════════════════════════════════

  describe("form reset", () => {
    it("resets form when closing and reopening dialog", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ rules: [] }),
      });

      render(<AutoBccRules />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Add Rule/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Add Rule/i }));

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
      });

      // Fill in form
      const nameInput = screen.getByPlaceholderText("e.g., CRM Integration");
      await user.type(nameInput, "Test Name");

      // Close dialog
      await user.click(screen.getByRole("button", { name: /Cancel/i }));

      await waitFor(() => {
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      });

      // Reopen dialog
      await user.click(screen.getByRole("button", { name: /Add Rule/i }));

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
      });

      // Form should be empty
      expect(screen.getByPlaceholderText("e.g., CRM Integration")).toHaveValue(
        "",
      );
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // MULTIPLE RULES
  // ═══════════════════════════════════════════════════════════════════════════

  describe("multiple rules", () => {
    it("renders multiple rules in a grid", async () => {
      const rules = [
        createMockRule({ id: "rule-1", name: "Rule One" }),
        createMockRule({ id: "rule-2", name: "Rule Two" }),
        createMockRule({ id: "rule-3", name: "Rule Three" }),
      ];
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ rules }),
      });

      render(<AutoBccRules />);

      await waitFor(() => {
        expect(screen.getByText("Rule One")).toBeInTheDocument();
        expect(screen.getByText("Rule Two")).toBeInTheDocument();
        expect(screen.getByText("Rule Three")).toBeInTheDocument();
      });
    });

    it("each rule has independent toggle switch", async () => {
      const rules = [
        createMockRule({ id: "rule-1", name: "Rule One", enabled: true }),
        createMockRule({ id: "rule-2", name: "Rule Two", enabled: false }),
      ];
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ rules }),
      });

      render(<AutoBccRules />);

      await waitFor(() => {
        const switches = screen.getAllByRole("switch");
        expect(switches.length).toBe(2);
        expect(switches[0]).toHaveAttribute("data-state", "checked");
        expect(switches[1]).toHaveAttribute("data-state", "unchecked");
      });
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // ACCESSIBILITY
  // ═══════════════════════════════════════════════════════════════════════════

  describe("accessibility", () => {
    it("has accessible dialog structure", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ rules: [] }),
      });

      render(<AutoBccRules />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Add Rule/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Add Rule/i }));

      await waitFor(() => {
        const dialog = screen.getByRole("dialog");
        expect(dialog).toBeInTheDocument();
      });
    });

    it("closes dialog with Escape key", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ rules: [] }),
      });

      render(<AutoBccRules />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Add Rule/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Add Rule/i }));

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
      });

      await user.keyboard("{Escape}");

      await waitFor(() => {
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      });
    });

    it("has accessible button labels", async () => {
      const rules = [createMockRule()];
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ rules }),
      });

      render(<AutoBccRules />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Add Rule/i }),
        ).toBeInTheDocument();
        expect(
          screen.getByRole("button", { name: /Edit/i }),
        ).toBeInTheDocument();
        expect(
          screen.getByRole("button", { name: /Delete/i }),
        ).toBeInTheDocument();
      });
    });

    it("switch has correct checked state", async () => {
      const rules = [createMockRule({ id: "rule-1", enabled: true })];
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ rules }),
      });

      render(<AutoBccRules />);

      await waitFor(() => {
        const toggleSwitch = screen.getAllByRole("switch")[0];
        expect(toggleSwitch).toHaveAttribute("data-state", "checked");
      });
    });
  });
});
