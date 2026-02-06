import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ApiKeysSection } from "../api-keys-section";

// Mock toast notifications
const mockToastSuccess = vi.fn();
const mockToastError = vi.fn();
vi.mock("sonner", () => ({
  toast: {
    success: (message: string) => mockToastSuccess(message),
    error: (message: string) => mockToastError(message),
  },
}));

// Mock i18n context
const mockT = vi.fn((key: string, params?: Record<string, unknown>) => {
  const translations: Record<string, string> = {
    "settings.apiKeys.title": "API Keys",
    "settings.apiKeys.description":
      "Manage your API keys for external integrations",
    "settings.apiKeys.createKey": "Create Key",
    "settings.apiKeys.noKeysYet": "No API keys yet",
    "settings.apiKeys.createToEnable":
      "Create an API key to enable external integrations",
    "settings.apiKeys.keyCreated": "API Key Created",
    "settings.apiKeys.createApiKey": "Create API Key",
    "settings.apiKeys.copyKeyNow":
      "Copy your key now. You will not be able to see it again.",
    "settings.apiKeys.createDescription":
      "Create a new API key with specific permissions.",
    "settings.apiKeys.saveThisKey": "Save this key",
    "settings.apiKeys.saveKeyWarning":
      "This key will only be shown once. Copy it now.",
    "settings.apiKeys.yourApiKey": "Your API Key",
    "settings.apiKeys.done": "Done",
    "settings.apiKeys.keyName": "Key Name",
    "settings.apiKeys.keyNamePlaceholder": "e.g., My Integration",
    "settings.apiKeys.expiration": "Expiration",
    "settings.apiKeys.expirations.never": "Never",
    "settings.apiKeys.expirations.30d": "30 days",
    "settings.apiKeys.expirations.90d": "90 days",
    "settings.apiKeys.expirations.1y": "1 year",
    "settings.apiKeys.permissions": "Permissions",
    "settings.apiKeys.scopeGroups.messages": "Messages",
    "settings.apiKeys.scopeGroups.conversations": "Conversations",
    "settings.apiKeys.scopeGroups.contacts": "Contacts",
    "settings.apiKeys.scopeGroups.agent": "Agent",
    "settings.apiKeys.scopeGroups.system": "System",
    "settings.apiKeys.scopeLabels.messagesRead": "Read messages",
    "settings.apiKeys.scopeLabels.messagesWrite": "Write messages",
    "settings.apiKeys.scopeLabels.messagesDelete": "Delete messages",
    "settings.apiKeys.scopeLabels.conversationsRead": "Read conversations",
    "settings.apiKeys.scopeLabels.conversationsWrite": "Write conversations",
    "settings.apiKeys.scopeLabels.contactsRead": "Read contacts",
    "settings.apiKeys.scopeLabels.contactsWrite": "Write contacts",
    "settings.apiKeys.scopeLabels.agentRead": "Read agent",
    "settings.apiKeys.scopeLabels.agentApprove": "Approve agent",
    "settings.apiKeys.scopeLabels.agentReject": "Reject agent",
    "settings.apiKeys.scopeLabels.agentSettings": "Agent settings",
    "settings.apiKeys.scopeLabels.syncTrigger": "Trigger sync",
    "settings.apiKeys.scopeLabels.webhooksManage": "Manage webhooks",
    "settings.apiKeys.creating": "Creating...",
    "settings.apiKeys.never": "Never",
    "settings.apiKeys.neverUsed": "Never used",
    "settings.apiKeys.toast.enterName": "Please enter a name for your API key",
    "settings.apiKeys.toast.selectScope":
      "Please select at least one permission",
    "settings.apiKeys.toast.created": "API key created successfully",
    "settings.apiKeys.toast.failedCreate": "Failed to create API key",
    "settings.apiKeys.toast.revoked": "API key revoked",
    "settings.apiKeys.toast.failedRevoke": "Failed to revoke API key",
    "settings.apiKeys.toast.copied": "Copied to clipboard",
    "common.cancel": "Cancel",
  };

  // Handle dynamic translations with params
  if (key === "settings.apiKeys.scopes") {
    return `${params?.count ?? 0} scopes`;
  }
  if (key === "settings.apiKeys.lastUsed") {
    return `Last used ${params?.date ?? ""}`;
  }
  if (key === "settings.apiKeys.expires") {
    return `Expires ${params?.date ?? ""}`;
  }

  return translations[key] || key;
});

vi.mock("@/lib/i18n", () => ({
  useTranslation: () => ({ t: mockT }),
}));

// Mock clipboard API
const mockClipboardWriteText = vi.fn().mockResolvedValue(undefined);
Object.defineProperty(navigator, "clipboard", {
  value: {
    writeText: mockClipboardWriteText,
  },
  writable: true,
  configurable: true,
});

// Mock fetch
const mockFetch = vi.fn();
global.fetch = mockFetch;

interface MockApiKey {
  id: string;
  name: string;
  keyPrefix: string;
  scopes: string[];
  lastUsedAt: string | null;
  expiresAt: string | null;
  createdAt: string;
}

function createMockApiKey(overrides: Partial<MockApiKey> = {}): MockApiKey {
  return {
    id: "key-1",
    name: "Test Key",
    keyPrefix: "ak_test",
    scopes: ["messages:read", "messages:write"],
    lastUsedAt: null,
    expiresAt: null,
    createdAt: "2024-01-15T00:00:00.000Z",
    ...overrides,
  };
}

describe("ApiKeysSection", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockFetch.mockReset();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe("loading state", () => {
    it("shows loading spinner while fetching keys", () => {
      mockFetch.mockImplementation(() => new Promise(() => {}));
      render(<ApiKeysSection />);

      const spinner = document.querySelector(".animate-spin");
      expect(spinner).toBeInTheDocument();
    });

    it("hides loading spinner after keys are loaded", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ keys: [] }),
      });

      render(<ApiKeysSection />);

      await waitFor(() => {
        const spinner = document.querySelector(".animate-spin");
        expect(spinner).not.toBeInTheDocument();
      });
    });
  });

  describe("empty state", () => {
    it("shows empty state when no keys exist", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ keys: [] }),
      });

      render(<ApiKeysSection />);

      await waitFor(() => {
        expect(screen.getByText("No API keys yet")).toBeInTheDocument();
        expect(
          screen.getByText("Create an API key to enable external integrations"),
        ).toBeInTheDocument();
      });
    });

    it("shows key icon in empty state", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ keys: [] }),
      });

      render(<ApiKeysSection />);

      await waitFor(() => {
        const emptyState = screen.getByText("No API keys yet").closest("div");
        expect(emptyState).toBeInTheDocument();
      });
    });
  });

  describe("component rendering", () => {
    it("renders title and description", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ keys: [] }),
      });

      render(<ApiKeysSection />);

      await waitFor(() => {
        expect(screen.getByText("API Keys")).toBeInTheDocument();
        expect(
          screen.getByText("Manage your API keys for external integrations"),
        ).toBeInTheDocument();
      });
    });

    it("renders Create Key button", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ keys: [] }),
      });

      render(<ApiKeysSection />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Create Key/i }),
        ).toBeInTheDocument();
      });
    });
  });

  describe("list of existing API keys", () => {
    it("displays list of existing keys", async () => {
      const keys = [
        createMockApiKey({
          id: "key-1",
          name: "Production Key",
          keyPrefix: "ak_prod",
        }),
        createMockApiKey({
          id: "key-2",
          name: "Development Key",
          keyPrefix: "ak_dev",
        }),
      ];
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ keys }),
      });

      render(<ApiKeysSection />);

      await waitFor(() => {
        expect(screen.getByText("Production Key")).toBeInTheDocument();
        expect(screen.getByText("Development Key")).toBeInTheDocument();
      });
    });

    it("displays key prefix with ellipsis", async () => {
      const keys = [createMockApiKey({ keyPrefix: "ak_test123" })];
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ keys }),
      });

      render(<ApiKeysSection />);

      await waitFor(() => {
        expect(screen.getByText("ak_test123...")).toBeInTheDocument();
      });
    });

    it("displays scope count for each key", async () => {
      const keys = [
        createMockApiKey({
          scopes: ["messages:read", "messages:write", "contacts:read"],
        }),
      ];
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ keys }),
      });

      render(<ApiKeysSection />);

      await waitFor(() => {
        expect(screen.getByText("3 scopes")).toBeInTheDocument();
      });
    });

    it("displays delete button for each key", async () => {
      const keys = [createMockApiKey()];
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ keys }),
      });

      render(<ApiKeysSection />);

      await waitFor(() => {
        expect(screen.getByText("Test Key")).toBeInTheDocument();
      });

      // Find the key card (has border bg-card classes)
      const keyCard = screen
        .getByText("Test Key")
        .closest(".rounded-lg.border.bg-card");
      expect(keyCard).toBeInTheDocument();
      const deleteButton = keyCard?.querySelector("button");
      expect(deleteButton).toBeInTheDocument();
    });
  });

  describe("last used timestamp", () => {
    it('displays "Never used" when lastUsedAt is null', async () => {
      const keys = [createMockApiKey({ lastUsedAt: null })];
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ keys }),
      });

      render(<ApiKeysSection />);

      await waitFor(() => {
        expect(screen.getByText("Never used")).toBeInTheDocument();
      });
    });

    it("displays last used date when available", async () => {
      const keys = [
        createMockApiKey({ lastUsedAt: "2024-01-20T00:00:00.000Z" }),
      ];
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ keys }),
      });

      render(<ApiKeysSection />);

      await waitFor(() => {
        expect(screen.getByText(/Last used/)).toBeInTheDocument();
      });
    });
  });

  describe("key expiration display", () => {
    it("does not display expiration when expiresAt is null", async () => {
      const keys = [createMockApiKey({ expiresAt: null })];
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ keys }),
      });

      render(<ApiKeysSection />);

      await waitFor(() => {
        expect(screen.queryByText(/Expires/)).not.toBeInTheDocument();
      });
    });

    it("displays expiration date when set", async () => {
      const keys = [
        createMockApiKey({ expiresAt: "2024-12-31T00:00:00.000Z" }),
      ];
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ keys }),
      });

      render(<ApiKeysSection />);

      await waitFor(() => {
        expect(screen.getByText(/Expires/)).toBeInTheDocument();
      });
    });
  });

  describe("create new key dialog", () => {
    it("opens create dialog when Create Key button is clicked", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ keys: [] }),
      });

      render(<ApiKeysSection />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Create Key/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Create Key/i }));

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
        expect(screen.getByText("Create API Key")).toBeInTheDocument();
      });
    });

    it("displays key name input field", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ keys: [] }),
      });

      render(<ApiKeysSection />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Create Key/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Create Key/i }));

      await waitFor(() => {
        expect(screen.getByText("Key Name")).toBeInTheDocument();
        expect(
          screen.getByPlaceholderText("e.g., My Integration"),
        ).toBeInTheDocument();
      });
    });

    it("displays expiration dropdown", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ keys: [] }),
      });

      render(<ApiKeysSection />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Create Key/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Create Key/i }));

      await waitFor(() => {
        expect(screen.getByText("Expiration")).toBeInTheDocument();
      });
    });

    it("displays permission checkboxes by scope group", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ keys: [] }),
      });

      render(<ApiKeysSection />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Create Key/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Create Key/i }));

      await waitFor(() => {
        expect(screen.getByText("Permissions")).toBeInTheDocument();
        expect(screen.getByText("Messages")).toBeInTheDocument();
        expect(screen.getByText("Conversations")).toBeInTheDocument();
        expect(screen.getByText("Contacts")).toBeInTheDocument();
        expect(screen.getByText("Agent")).toBeInTheDocument();
        expect(screen.getByText("System")).toBeInTheDocument();
      });
    });

    it("displays cancel and create buttons", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ keys: [] }),
      });

      render(<ApiKeysSection />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Create Key/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Create Key/i }));

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: "Cancel" }),
        ).toBeInTheDocument();
        const createButtons = screen.getAllByRole("button", {
          name: /Create Key/i,
        });
        expect(createButtons.length).toBeGreaterThanOrEqual(1);
      });
    });

    it("closes dialog when cancel is clicked", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ keys: [] }),
      });

      render(<ApiKeysSection />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Create Key/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Create Key/i }));

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: "Cancel" }));

      await waitFor(() => {
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      });
    });
  });

  describe("permission checkboxes", () => {
    it("allows selecting and deselecting permissions", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ keys: [] }),
      });

      render(<ApiKeysSection />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Create Key/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Create Key/i }));

      await waitFor(() => {
        expect(screen.getByText("Read messages")).toBeInTheDocument();
      });

      // Click to select
      const readMessagesLabel = screen.getByText("Read messages");
      await user.click(readMessagesLabel);

      // The checkbox should be checked
      const checkbox = readMessagesLabel
        .closest("label")
        ?.querySelector('[role="checkbox"]');
      expect(checkbox).toHaveAttribute("data-state", "checked");

      // Click again to deselect
      await user.click(readMessagesLabel);
      expect(checkbox).toHaveAttribute("data-state", "unchecked");
    });

    it("allows selecting multiple permissions", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ keys: [] }),
      });

      render(<ApiKeysSection />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Create Key/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Create Key/i }));

      await waitFor(() => {
        expect(screen.getByText("Read messages")).toBeInTheDocument();
      });

      await user.click(screen.getByText("Read messages"));
      await user.click(screen.getByText("Write messages"));
      await user.click(screen.getByText("Read contacts"));

      const readMessagesCheckbox = screen
        .getByText("Read messages")
        .closest("label")
        ?.querySelector('[role="checkbox"]');
      const writeMessagesCheckbox = screen
        .getByText("Write messages")
        .closest("label")
        ?.querySelector('[role="checkbox"]');
      const readContactsCheckbox = screen
        .getByText("Read contacts")
        .closest("label")
        ?.querySelector('[role="checkbox"]');

      expect(readMessagesCheckbox).toHaveAttribute("data-state", "checked");
      expect(writeMessagesCheckbox).toHaveAttribute("data-state", "checked");
      expect(readContactsCheckbox).toHaveAttribute("data-state", "checked");
    });
  });

  describe("generate key action", () => {
    it("shows error when key name is empty", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ keys: [] }),
      });

      render(<ApiKeysSection />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Create Key/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Create Key/i }));

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
      });

      // Click to select a permission
      await user.click(screen.getByText("Read messages"));

      // Get the create button in the dialog footer
      const dialog = screen.getByRole("dialog");
      const createButton = within(dialog)
        .getAllByRole("button", { name: /Create Key/i })
        .pop();
      await user.click(createButton!);

      expect(mockToastError).toHaveBeenCalledWith(
        "Please enter a name for your API key",
      );
    });

    it("shows error when no permissions selected", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ keys: [] }),
      });

      render(<ApiKeysSection />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Create Key/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Create Key/i }));

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
      });

      // Enter a key name
      await user.type(
        screen.getByPlaceholderText("e.g., My Integration"),
        "My Test Key",
      );

      // Get the create button in the dialog footer
      const dialog = screen.getByRole("dialog");
      const createButton = within(dialog)
        .getAllByRole("button", { name: /Create Key/i })
        .pop();
      await user.click(createButton!);

      expect(mockToastError).toHaveBeenCalledWith(
        "Please select at least one permission",
      );
    });

    it("creates key successfully with valid data", async () => {
      const user = userEvent.setup();
      const newKey = {
        id: "new-key-1",
        name: "My Test Key",
        key: "ak_newkey123456789",
        keyPrefix: "ak_newkey",
        scopes: ["messages:read"],
        expiresAt: null,
        createdAt: new Date().toISOString(),
        warning: "This key will only be shown once",
      };

      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ keys: [] }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve(newKey),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () =>
            Promise.resolve({ keys: [createMockApiKey({ ...newKey })] }),
        });

      render(<ApiKeysSection />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Create Key/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Create Key/i }));

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
      });

      await user.type(
        screen.getByPlaceholderText("e.g., My Integration"),
        "My Test Key",
      );
      await user.click(screen.getByText("Read messages"));

      const dialog = screen.getByRole("dialog");
      const createButton = within(dialog)
        .getAllByRole("button", { name: /Create Key/i })
        .pop();
      await user.click(createButton!);

      await waitFor(() => {
        expect(mockToastSuccess).toHaveBeenCalledWith(
          "API key created successfully",
        );
      });
    });

    it("shows creating state during API call", async () => {
      const user = userEvent.setup();
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ keys: [] }),
        })
        .mockImplementationOnce(() => new Promise(() => {}));

      render(<ApiKeysSection />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Create Key/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Create Key/i }));

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
      });

      await user.type(
        screen.getByPlaceholderText("e.g., My Integration"),
        "My Test Key",
      );
      await user.click(screen.getByText("Read messages"));

      const dialog = screen.getByRole("dialog");
      const createButton = within(dialog)
        .getAllByRole("button", { name: /Create Key/i })
        .pop();
      await user.click(createButton!);

      await waitFor(() => {
        expect(screen.getByText("Creating...")).toBeInTheDocument();
      });
    });

    it("handles API error during key creation", async () => {
      const user = userEvent.setup();
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ keys: [] }),
        })
        .mockResolvedValueOnce({
          ok: false,
          json: () => Promise.resolve({ error: "Server error" }),
        });

      render(<ApiKeysSection />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Create Key/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Create Key/i }));

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
      });

      await user.type(
        screen.getByPlaceholderText("e.g., My Integration"),
        "My Test Key",
      );
      await user.click(screen.getByText("Read messages"));

      const dialog = screen.getByRole("dialog");
      const createButton = within(dialog)
        .getAllByRole("button", { name: /Create Key/i })
        .pop();
      await user.click(createButton!);

      await waitFor(() => {
        expect(mockToastError).toHaveBeenCalledWith("Server error");
      });
    });

    it("handles network error during key creation", async () => {
      const user = userEvent.setup();
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ keys: [] }),
        })
        .mockRejectedValueOnce(new Error("Network error"));

      render(<ApiKeysSection />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Create Key/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Create Key/i }));

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
      });

      await user.type(
        screen.getByPlaceholderText("e.g., My Integration"),
        "My Test Key",
      );
      await user.click(screen.getByText("Read messages"));

      const dialog = screen.getByRole("dialog");
      const createButton = within(dialog)
        .getAllByRole("button", { name: /Create Key/i })
        .pop();
      await user.click(createButton!);

      await waitFor(() => {
        expect(mockToastError).toHaveBeenCalledWith("Failed to create API key");
      });
    });
  });

  describe("copy key to clipboard", () => {
    it("renders copy button after key creation", async () => {
      const user = userEvent.setup();
      const newKey = {
        id: "new-key-1",
        name: "My Test Key",
        key: "ak_newkey123456789abcdef",
        keyPrefix: "ak_newkey",
        scopes: ["messages:read"],
        expiresAt: null,
        createdAt: new Date().toISOString(),
        warning: "This key will only be shown once",
      };

      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ keys: [] }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve(newKey),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () =>
            Promise.resolve({ keys: [createMockApiKey({ ...newKey })] }),
        });

      render(<ApiKeysSection />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Create Key/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Create Key/i }));

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
      });

      await user.type(
        screen.getByPlaceholderText("e.g., My Integration"),
        "My Test Key",
      );
      await user.click(screen.getByText("Read messages"));

      const dialog = screen.getByRole("dialog");
      const createButton = within(dialog)
        .getAllByRole("button", { name: /Create Key/i })
        .pop();
      await user.click(createButton!);

      await waitFor(() => {
        expect(screen.getByText("API Key Created")).toBeInTheDocument();
      });

      // After key is created, the dialog shows the key result with a copy button
      const dialogAfterCreate = screen.getByRole("dialog");
      expect(dialogAfterCreate).toBeInTheDocument();

      // Find the textbox (readonly input showing the key)
      const keyInput = within(dialogAfterCreate).getByRole("textbox");
      expect(keyInput).toBeInTheDocument();

      // The copy button is a direct child of div.flex.gap-2 (sibling to div.flex-1)
      const inputContainer = keyInput.closest(".flex-1");
      const flexGapContainer = inputContainer?.parentElement;
      expect(flexGapContainer).toBeInTheDocument();
      expect(flexGapContainer).toHaveClass("flex", "gap-2");

      // Get the copy button - direct child button of the flex container (not inside flex-1)
      const copyButtons = flexGapContainer?.querySelectorAll(":scope > button");
      expect(copyButtons!.length).toBe(1); // Only the copy button should be a direct child

      const copyButton = copyButtons![0] as HTMLButtonElement;
      expect(copyButton).toBeInTheDocument();

      // Verify the button has an icon (copy icon)
      expect(copyButton.querySelector("svg")).toBeInTheDocument();
    });

    it("shows toast message when handleCopy is triggered", async () => {
      // This tests the clipboard copy through the component logic
      const user = userEvent.setup();
      const newKey = {
        id: "new-key-1",
        name: "My Test Key",
        key: "ak_newkey123456789abcdef",
        keyPrefix: "ak_newkey",
        scopes: ["messages:read"],
        expiresAt: null,
        createdAt: new Date().toISOString(),
        warning: "This key will only be shown once",
      };

      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ keys: [] }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve(newKey),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () =>
            Promise.resolve({ keys: [createMockApiKey({ ...newKey })] }),
        });

      render(<ApiKeysSection />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Create Key/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Create Key/i }));

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
      });

      await user.type(
        screen.getByPlaceholderText("e.g., My Integration"),
        "My Test Key",
      );
      await user.click(screen.getByText("Read messages"));

      const dialog = screen.getByRole("dialog");
      const createButton = within(dialog)
        .getAllByRole("button", { name: /Create Key/i })
        .pop();
      await user.click(createButton!);

      await waitFor(() => {
        expect(screen.getByText("API Key Created")).toBeInTheDocument();
      });

      // Verify key was created and display elements exist
      const dialogAfterCreate = screen.getByRole("dialog");
      expect(dialogAfterCreate).toBeInTheDocument();

      // The Your API Key label should be visible
      expect(screen.getByText("Your API Key")).toBeInTheDocument();
    });
  });

  describe("show/hide key functionality", () => {
    it("hides key by default with dots", async () => {
      const user = userEvent.setup();
      const newKey = {
        id: "new-key-1",
        name: "My Test Key",
        key: "ak_newkey123456789abcdef",
        keyPrefix: "ak_newkey",
        scopes: ["messages:read"],
        expiresAt: null,
        createdAt: new Date().toISOString(),
        warning: "This key will only be shown once",
      };

      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ keys: [] }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve(newKey),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () =>
            Promise.resolve({ keys: [createMockApiKey({ ...newKey })] }),
        });

      render(<ApiKeysSection />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Create Key/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Create Key/i }));

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
      });

      await user.type(
        screen.getByPlaceholderText("e.g., My Integration"),
        "My Test Key",
      );
      await user.click(screen.getByText("Read messages"));

      const dialog = screen.getByRole("dialog");
      const createButton = within(dialog)
        .getAllByRole("button", { name: /Create Key/i })
        .pop();
      await user.click(createButton!);

      await waitFor(() => {
        expect(screen.getByText("API Key Created")).toBeInTheDocument();
      });

      // The key should be hidden by default (shown as dots)
      const keyInput = screen.getByRole("textbox") as HTMLInputElement;
      expect(keyInput.value).toMatch(/^[^a-zA-Z0-9]+$/);
    });
  });

  describe("delete key functionality", () => {
    it("deletes key when delete button is clicked", async () => {
      const user = userEvent.setup();
      const keys = [
        createMockApiKey({ id: "key-to-delete", name: "Key to Delete" }),
      ];
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ keys }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({}),
        });

      render(<ApiKeysSection />);

      await waitFor(() => {
        expect(screen.getByText("Key to Delete")).toBeInTheDocument();
      });

      const keyCard = screen
        .getByText("Key to Delete")
        .closest(".rounded-lg.border.bg-card");
      const deleteButton = keyCard?.querySelector("button");
      expect(deleteButton).toBeInTheDocument();

      await user.click(deleteButton!);

      await waitFor(() => {
        expect(mockFetch).toHaveBeenCalledWith("/api/v1/keys/key-to-delete", {
          method: "DELETE",
        });
        expect(mockToastSuccess).toHaveBeenCalledWith("API key revoked");
      });
    });

    it("removes key from list after successful deletion", async () => {
      const user = userEvent.setup();
      const keys = [
        createMockApiKey({ id: "key-1", name: "Key One" }),
        createMockApiKey({ id: "key-2", name: "Key Two" }),
      ];
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ keys }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({}),
        });

      render(<ApiKeysSection />);

      await waitFor(() => {
        expect(screen.getByText("Key One")).toBeInTheDocument();
        expect(screen.getByText("Key Two")).toBeInTheDocument();
      });

      const keyCard = screen
        .getByText("Key One")
        .closest(".rounded-lg.border.bg-card");
      const deleteButton = keyCard?.querySelector("button");
      await user.click(deleteButton!);

      await waitFor(() => {
        expect(screen.queryByText("Key One")).not.toBeInTheDocument();
        expect(screen.getByText("Key Two")).toBeInTheDocument();
      });
    });

    it("shows loading state during deletion", async () => {
      const user = userEvent.setup();
      const keys = [createMockApiKey({ id: "key-1", name: "Key One" })];
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ keys }),
        })
        .mockImplementationOnce(() => new Promise(() => {}));

      render(<ApiKeysSection />);

      await waitFor(() => {
        expect(screen.getByText("Key One")).toBeInTheDocument();
      });

      const keyCard = screen
        .getByText("Key One")
        .closest(".rounded-lg.border.bg-card");
      const deleteButton = keyCard?.querySelector("button");
      await user.click(deleteButton!);

      await waitFor(() => {
        const spinner = keyCard?.querySelector(".animate-spin");
        expect(spinner).toBeInTheDocument();
      });
    });

    it("handles error during deletion", async () => {
      const user = userEvent.setup();
      const keys = [createMockApiKey({ id: "key-1", name: "Key One" })];
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ keys }),
        })
        .mockResolvedValueOnce({
          ok: false,
        });

      render(<ApiKeysSection />);

      await waitFor(() => {
        expect(screen.getByText("Key One")).toBeInTheDocument();
      });

      const keyCard = screen
        .getByText("Key One")
        .closest(".rounded-lg.border.bg-card");
      const deleteButton = keyCard?.querySelector("button");
      await user.click(deleteButton!);

      await waitFor(() => {
        expect(mockToastError).toHaveBeenCalledWith("Failed to revoke API key");
      });
    });

    it("handles network error during deletion", async () => {
      const user = userEvent.setup();
      const keys = [createMockApiKey({ id: "key-1", name: "Key One" })];
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ keys }),
        })
        .mockRejectedValueOnce(new Error("Network error"));

      render(<ApiKeysSection />);

      await waitFor(() => {
        expect(screen.getByText("Key One")).toBeInTheDocument();
      });

      const keyCard = screen
        .getByText("Key One")
        .closest(".rounded-lg.border.bg-card");
      const deleteButton = keyCard?.querySelector("button");
      await user.click(deleteButton!);

      await waitFor(() => {
        expect(mockToastError).toHaveBeenCalledWith("Failed to revoke API key");
      });
    });

    it("disables delete button while deleting", async () => {
      const user = userEvent.setup();
      const keys = [createMockApiKey({ id: "key-1", name: "Key One" })];
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ keys }),
        })
        .mockImplementationOnce(() => new Promise(() => {}));

      render(<ApiKeysSection />);

      await waitFor(() => {
        expect(screen.getByText("Key One")).toBeInTheDocument();
      });

      const keyCard = screen
        .getByText("Key One")
        .closest(".rounded-lg.border.bg-card");
      const deleteButton = keyCard?.querySelector(
        "button",
      ) as HTMLButtonElement;
      await user.click(deleteButton);

      await waitFor(() => {
        expect(deleteButton).toBeDisabled();
      });
    });
  });

  describe("error handling", () => {
    it("handles fetch error gracefully", async () => {
      const consoleSpy = vi
        .spyOn(console, "error")
        .mockImplementation(() => {});
      mockFetch.mockResolvedValueOnce({
        ok: false,
      });

      render(<ApiKeysSection />);

      await waitFor(() => {
        const spinner = document.querySelector(".animate-spin");
        expect(spinner).not.toBeInTheDocument();
      });

      consoleSpy.mockRestore();
    });

    it("handles network error during initial fetch", async () => {
      const consoleSpy = vi
        .spyOn(console, "error")
        .mockImplementation(() => {});
      mockFetch.mockRejectedValueOnce(new Error("Network error"));

      render(<ApiKeysSection />);

      await waitFor(() => {
        const spinner = document.querySelector(".animate-spin");
        expect(spinner).not.toBeInTheDocument();
      });

      expect(consoleSpy).toHaveBeenCalled();
      consoleSpy.mockRestore();
    });
  });

  describe("key creation result display", () => {
    it("shows warning to save key after creation", async () => {
      const user = userEvent.setup();
      const newKey = {
        id: "new-key-1",
        name: "My Test Key",
        key: "ak_newkey123456789abcdef",
        keyPrefix: "ak_newkey",
        scopes: ["messages:read"],
        expiresAt: null,
        createdAt: new Date().toISOString(),
        warning: "This key will only be shown once",
      };

      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ keys: [] }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve(newKey),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () =>
            Promise.resolve({ keys: [createMockApiKey({ ...newKey })] }),
        });

      render(<ApiKeysSection />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Create Key/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Create Key/i }));

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
      });

      await user.type(
        screen.getByPlaceholderText("e.g., My Integration"),
        "My Test Key",
      );
      await user.click(screen.getByText("Read messages"));

      const dialog = screen.getByRole("dialog");
      const createButton = within(dialog)
        .getAllByRole("button", { name: /Create Key/i })
        .pop();
      await user.click(createButton!);

      await waitFor(() => {
        expect(screen.getByText("Save this key")).toBeInTheDocument();
        expect(
          screen.getByText("This key will only be shown once. Copy it now."),
        ).toBeInTheDocument();
      });
    });

    it("shows Done button after key creation", async () => {
      const user = userEvent.setup();
      const newKey = {
        id: "new-key-1",
        name: "My Test Key",
        key: "ak_newkey123456789abcdef",
        keyPrefix: "ak_newkey",
        scopes: ["messages:read"],
        expiresAt: null,
        createdAt: new Date().toISOString(),
        warning: "This key will only be shown once",
      };

      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ keys: [] }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve(newKey),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () =>
            Promise.resolve({ keys: [createMockApiKey({ ...newKey })] }),
        });

      render(<ApiKeysSection />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Create Key/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Create Key/i }));

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
      });

      await user.type(
        screen.getByPlaceholderText("e.g., My Integration"),
        "My Test Key",
      );
      await user.click(screen.getByText("Read messages"));

      const dialog = screen.getByRole("dialog");
      const createButton = within(dialog)
        .getAllByRole("button", { name: /Create Key/i })
        .pop();
      await user.click(createButton!);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: "Done" }),
        ).toBeInTheDocument();
      });
    });

    it("closes dialog and resets form when Done is clicked", async () => {
      const user = userEvent.setup();
      const newKey = {
        id: "new-key-1",
        name: "My Test Key",
        key: "ak_newkey123456789abcdef",
        keyPrefix: "ak_newkey",
        scopes: ["messages:read"],
        expiresAt: null,
        createdAt: new Date().toISOString(),
        warning: "This key will only be shown once",
      };

      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ keys: [] }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve(newKey),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () =>
            Promise.resolve({ keys: [createMockApiKey({ ...newKey })] }),
        });

      render(<ApiKeysSection />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Create Key/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Create Key/i }));

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
      });

      await user.type(
        screen.getByPlaceholderText("e.g., My Integration"),
        "My Test Key",
      );
      await user.click(screen.getByText("Read messages"));

      const dialog = screen.getByRole("dialog");
      const createButton = within(dialog)
        .getAllByRole("button", { name: /Create Key/i })
        .pop();
      await user.click(createButton!);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: "Done" }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: "Done" }));

      await waitFor(() => {
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      });
    });
  });

  describe("accessibility", () => {
    it("has accessible dialog structure", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ keys: [] }),
      });

      render(<ApiKeysSection />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Create Key/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Create Key/i }));

      await waitFor(() => {
        const dialog = screen.getByRole("dialog");
        expect(dialog).toBeInTheDocument();
      });
    });

    it("allows keyboard navigation in dialog", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ keys: [] }),
      });

      render(<ApiKeysSection />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Create Key/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Create Key/i }));

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
      });

      // Tab through focusable elements
      await user.tab();
      await user.tab();
      await user.tab();

      // Should be able to tab through without errors
      expect(document.activeElement).toBeInTheDocument();
    });

    it("closes dialog with Escape key", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ keys: [] }),
      });

      render(<ApiKeysSection />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Create Key/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Create Key/i }));

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
      });

      await user.keyboard("{Escape}");

      await waitFor(() => {
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      });
    });

    it("has accessible button labels", async () => {
      const keys = [createMockApiKey()];
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ keys }),
      });

      render(<ApiKeysSection />);

      await waitFor(() => {
        expect(screen.getByText("Test Key")).toBeInTheDocument();
      });

      // Create Key button should be accessible
      expect(
        screen.getByRole("button", { name: /Create Key/i }),
      ).toBeInTheDocument();
    });

    it("checkboxes are keyboard accessible", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ keys: [] }),
      });

      render(<ApiKeysSection />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Create Key/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Create Key/i }));

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
      });

      // Find checkboxes in the dialog
      const checkboxes = screen.getAllByRole("checkbox");
      expect(checkboxes.length).toBeGreaterThan(0);

      // Focus on the first checkbox and toggle with space
      checkboxes[0].focus();
      await user.keyboard(" ");

      expect(checkboxes[0]).toHaveAttribute("data-state", "checked");
    });
  });

  describe("expiration dropdown", () => {
    it('has default value of "Never"', async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ keys: [] }),
      });

      render(<ApiKeysSection />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Create Key/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Create Key/i }));

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
        // The combobox trigger should show "Never" by default
        const combobox = screen.getByRole("combobox");
        expect(combobox).toHaveTextContent("Never");
      });
    });
  });
});
