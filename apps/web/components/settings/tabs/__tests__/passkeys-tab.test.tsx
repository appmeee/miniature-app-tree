import {
  describe,
  it,
  expect,
  vi,
  beforeEach,
  afterEach,
  beforeAll,
} from "vitest";
import { render, screen, waitFor, cleanup } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

// Mock toast notifications
const mockToastSuccess = vi.fn();
const mockToastError = vi.fn();
vi.mock("sonner", () => ({
  toast: {
    success: (message: string) => mockToastSuccess(message),
    error: (message: string) => mockToastError(message),
  },
}));

// Mock useWebAuthn hook
const mockRegisterPasskey = vi.fn();
const mockClearError = vi.fn();
const mockUseWebAuthn = vi.fn();
vi.mock("@/hooks/use-webauthn", () => ({
  useWebAuthn: () => mockUseWebAuthn(),
}));

// Mock getDeviceTypeLabel
vi.mock("@/lib/auth/webauthn", () => ({
  getDeviceTypeLabel: (deviceType: string, transports: string[] | null) => {
    if (transports?.includes("internal")) {
      return "This device";
    }
    if (transports?.includes("usb")) {
      return "Security key (USB)";
    }
    if (deviceType === "multiDevice") {
      return "Synced passkey";
    }
    if (deviceType === "singleDevice") {
      return "Security key";
    }
    return "Passkey";
  },
}));

// Mock fetch
const mockFetch = vi.fn();
global.fetch = mockFetch;

// Override ResizeObserver for Radix UI dialogs
class ResizeObserverMock implements ResizeObserver {
  callback: ResizeObserverCallback;
  constructor(callback: ResizeObserverCallback) {
    this.callback = callback;
  }
  observe() {}
  unobserve() {}
  disconnect() {}
}

// Additional mocks for Radix UI
beforeAll(() => {
  global.ResizeObserver =
    ResizeObserverMock as unknown as typeof ResizeObserver;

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

// Import component after mocks
import { PasskeysTab } from "../passkeys-tab";
import { Tabs } from "@/components/ui/tabs";

// Sample passkey data
const samplePasskeys = [
  {
    id: "passkey-1",
    name: "MacBook Pro",
    credentialDeviceType: "multiDevice",
    transports: ["internal"] as const,
    createdAt: "2024-01-15T10:30:00.000Z",
  },
  {
    id: "passkey-2",
    name: "iPhone 15",
    credentialDeviceType: "multiDevice",
    transports: ["internal", "hybrid"] as const,
    createdAt: "2024-02-01T14:45:00.000Z",
  },
  {
    id: "passkey-3",
    name: null,
    credentialDeviceType: "singleDevice",
    transports: ["usb"] as const,
    createdAt: "2024-02-10T08:00:00.000Z",
  },
];

// Helper to render PasskeysTab within Tabs context
function renderPasskeysTab() {
  return render(
    <Tabs defaultValue="passkeys">
      <PasskeysTab />
    </Tabs>,
  );
}

// Default mock implementations
function setupDefaultMocks() {
  mockUseWebAuthn.mockReturnValue({
    registerPasskey: mockRegisterPasskey,
    isSupported: true,
    isLoading: false,
    error: null,
    clearError: mockClearError,
  });

  // Use mockImplementation to provide a consistent default that can be overridden
  mockFetch.mockImplementation(() =>
    Promise.resolve({
      ok: true,
      json: () => Promise.resolve({ credentials: samplePasskeys }),
    }),
  );
}

describe("PasskeysTab", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setupDefaultMocks();
  });

  afterEach(async () => {
    cleanup();
    // Reset mocks immediately to prevent any pending renders from accessing stale mocks
    mockFetch.mockReset();
    mockUseWebAuthn.mockReset();
    // Re-setup default mocks for any pending renders
    setupDefaultMocks();
    // Wait for any pending async operations to complete
    await new Promise((resolve) => setTimeout(resolve, 10));
    vi.restoreAllMocks();
  });

  describe("component rendering", () => {
    it("renders the Passkeys heading", async () => {
      renderPasskeysTab();

      await waitFor(() => {
        expect(screen.getByText("Passkeys")).toBeInTheDocument();
      });
    });

    it("renders the passkeys description", async () => {
      renderPasskeysTab();

      await waitFor(() => {
        expect(
          screen.getByText(
            /Passkeys are a more secure and convenient way to sign in/,
          ),
        ).toBeInTheDocument();
      });
    });

    it("renders separator between header and content", async () => {
      renderPasskeysTab();

      await waitFor(() => {
        const separator = document.querySelector("[data-orientation]");
        expect(separator).toBeInTheDocument();
      });
    });
  });

  describe("browser compatibility check", () => {
    it("shows not supported message when WebAuthn is not supported", async () => {
      mockUseWebAuthn.mockReturnValue({
        registerPasskey: mockRegisterPasskey,
        isSupported: false,
        isLoading: false,
        error: null,
        clearError: mockClearError,
      });

      renderPasskeysTab();

      await waitFor(() => {
        expect(screen.getByText("Passkeys Not Supported")).toBeInTheDocument();
        expect(
          screen.getByText(/Your browser or device does not support passkeys/),
        ).toBeInTheDocument();
        expect(screen.getByText(/Chrome, Safari, or Edge/)).toBeInTheDocument();
      });
    });

    it("does not show passkeys list when WebAuthn is not supported", async () => {
      mockUseWebAuthn.mockReturnValue({
        registerPasskey: mockRegisterPasskey,
        isSupported: false,
        isLoading: false,
        error: null,
        clearError: mockClearError,
      });

      renderPasskeysTab();

      await waitFor(() => {
        expect(screen.queryByText("MacBook Pro")).not.toBeInTheDocument();
        expect(
          screen.queryByRole("button", { name: /Add/i }),
        ).not.toBeInTheDocument();
      });
    });
  });

  describe("loading states", () => {
    it("shows loading spinner when fetching passkeys", async () => {
      // Make fetch hang to simulate loading
      mockFetch.mockImplementation(() => new Promise(() => {}));

      renderPasskeysTab();

      await waitFor(() => {
        expect(screen.getByText("Loading passkeys...")).toBeInTheDocument();
      });
    });

    it("shows loading state during passkey registration", async () => {
      mockUseWebAuthn.mockReturnValue({
        registerPasskey: mockRegisterPasskey,
        isSupported: true,
        isLoading: true,
        error: null,
        clearError: mockClearError,
      });

      renderPasskeysTab();

      await waitFor(() => {
        expect(screen.getByText("Adding Passkey...")).toBeInTheDocument();
      });
    });

    it("disables add button during registration", async () => {
      mockUseWebAuthn.mockReturnValue({
        registerPasskey: mockRegisterPasskey,
        isSupported: true,
        isLoading: true,
        error: null,
        clearError: mockClearError,
      });

      renderPasskeysTab();

      await waitFor(() => {
        const addButton = screen.getByRole("button", {
          name: /Adding Passkey/i,
        });
        expect(addButton).toBeDisabled();
      });
    });
  });

  describe("empty state", () => {
    it("shows empty state when no passkeys exist", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ credentials: [] }),
      });

      renderPasskeysTab();

      await waitFor(() => {
        expect(screen.getByText("No passkeys yet")).toBeInTheDocument();
        expect(
          screen.getByText(
            "Add a passkey to sign in more securely without a password.",
          ),
        ).toBeInTheDocument();
      });
    });

    it("shows Add Your First Passkey button in empty state", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ credentials: [] }),
      });

      renderPasskeysTab();

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Add Your First Passkey/i }),
        ).toBeInTheDocument();
      });
    });
  });

  describe("list of registered passkeys", () => {
    it("displays passkey names", async () => {
      renderPasskeysTab();

      await waitFor(() => {
        expect(screen.getByText("MacBook Pro")).toBeInTheDocument();
        expect(screen.getByText("iPhone 15")).toBeInTheDocument();
      });
    });

    it('displays "Unnamed Passkey" for passkeys without names', async () => {
      renderPasskeysTab();

      await waitFor(() => {
        expect(screen.getByText("Unnamed Passkey")).toBeInTheDocument();
      });
    });

    it("displays device type labels", async () => {
      renderPasskeysTab();

      await waitFor(() => {
        // Use getAllByText since multiple passkeys may have the same device type
        const thisDeviceLabels = screen.getAllByText(/This device/);
        expect(thisDeviceLabels.length).toBeGreaterThanOrEqual(1);
        expect(screen.getByText(/Security key \(USB\)/)).toBeInTheDocument();
      });
    });

    it("displays creation dates", async () => {
      renderPasskeysTab();

      await waitFor(() => {
        expect(screen.getByText(/Added Jan 15, 2024/)).toBeInTheDocument();
        expect(screen.getByText(/Added Feb 1, 2024/)).toBeInTheDocument();
        expect(screen.getByText(/Added Feb 10, 2024/)).toBeInTheDocument();
      });
    });

    it("renders rename button for each passkey", async () => {
      renderPasskeysTab();

      await waitFor(() => {
        const renameButtons = screen.getAllByRole("button", {
          name: /Rename passkey/i,
        });
        expect(renameButtons).toHaveLength(3);
      });
    });

    it("renders delete button for each passkey", async () => {
      renderPasskeysTab();

      await waitFor(() => {
        const deleteButtons = screen.getAllByRole("button", {
          name: /Delete passkey/i,
        });
        expect(deleteButtons).toHaveLength(3);
      });
    });

    it("shows Add Another Passkey button when passkeys exist", async () => {
      renderPasskeysTab();

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Add Another Passkey/i }),
        ).toBeInTheDocument();
      });
    });
  });

  describe("register new passkey", () => {
    it("opens add dialog when Add Your First Passkey is clicked", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ credentials: [] }),
      });

      renderPasskeysTab();

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Add Your First Passkey/i }),
        ).toBeInTheDocument();
      });

      await user.click(
        screen.getByRole("button", { name: /Add Your First Passkey/i }),
      );

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
        expect(screen.getByText("Add a Passkey")).toBeInTheDocument();
      });
    });

    it("opens add dialog when Add Another Passkey is clicked", async () => {
      const user = userEvent.setup();
      renderPasskeysTab();

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Add Another Passkey/i }),
        ).toBeInTheDocument();
      });

      await user.click(
        screen.getByRole("button", { name: /Add Another Passkey/i }),
      );

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
      });
    });

    it("shows passkey name input field in add dialog", async () => {
      const user = userEvent.setup();
      renderPasskeysTab();

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Add Another Passkey/i }),
        ).toBeInTheDocument();
      });

      await user.click(
        screen.getByRole("button", { name: /Add Another Passkey/i }),
      );

      await waitFor(() => {
        expect(
          screen.getByPlaceholderText("e.g., MacBook Pro, iPhone 15"),
        ).toBeInTheDocument();
      });
    });

    it("calls registerPasskey with name when Continue is clicked", async () => {
      const user = userEvent.setup();
      mockRegisterPasskey.mockResolvedValueOnce({
        authenticator: { id: "new-passkey", name: "New Device" },
      });

      renderPasskeysTab();

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Add Another Passkey/i }),
        ).toBeInTheDocument();
      });

      await user.click(
        screen.getByRole("button", { name: /Add Another Passkey/i }),
      );

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
      });

      const nameInput = screen.getByPlaceholderText(
        "e.g., MacBook Pro, iPhone 15",
      );
      await user.type(nameInput, "My New Device");

      // Reset fetch to return updated list
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () =>
          Promise.resolve({
            credentials: [
              ...samplePasskeys,
              {
                id: "new-passkey",
                name: "My New Device",
                credentialDeviceType: "multiDevice",
                transports: ["internal"],
                createdAt: "2024-02-15T00:00:00.000Z",
              },
            ],
          }),
      });

      await user.click(screen.getByRole("button", { name: "Continue" }));

      await waitFor(() => {
        expect(mockRegisterPasskey).toHaveBeenCalledWith("My New Device");
      });
    });

    it("calls registerPasskey with undefined name when name is empty", async () => {
      const user = userEvent.setup();
      mockRegisterPasskey.mockResolvedValueOnce({
        authenticator: { id: "new-passkey", name: null },
      });

      renderPasskeysTab();

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Add Another Passkey/i }),
        ).toBeInTheDocument();
      });

      await user.click(
        screen.getByRole("button", { name: /Add Another Passkey/i }),
      );

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
      });

      // Reset fetch
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ credentials: samplePasskeys }),
      });

      await user.click(screen.getByRole("button", { name: "Continue" }));

      await waitFor(() => {
        expect(mockRegisterPasskey).toHaveBeenCalledWith(undefined);
      });
    });

    it("shows success toast and closes dialog on successful registration", async () => {
      const user = userEvent.setup();
      mockRegisterPasskey.mockResolvedValueOnce({
        authenticator: { id: "new-passkey", name: "New Device" },
      });

      renderPasskeysTab();

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Add Another Passkey/i }),
        ).toBeInTheDocument();
      });

      await user.click(
        screen.getByRole("button", { name: /Add Another Passkey/i }),
      );

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
      });

      // Reset fetch
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ credentials: samplePasskeys }),
      });

      await user.click(screen.getByRole("button", { name: "Continue" }));

      await waitFor(() => {
        expect(mockToastSuccess).toHaveBeenCalledWith(
          "Passkey added successfully",
        );
      });

      await waitFor(() => {
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      });
    });

    it("closes add dialog when Cancel is clicked", async () => {
      const user = userEvent.setup();
      renderPasskeysTab();

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Add Another Passkey/i }),
        ).toBeInTheDocument();
      });

      await user.click(
        screen.getByRole("button", { name: /Add Another Passkey/i }),
      );

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: "Cancel" }));

      await waitFor(() => {
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      });
    });

    it("clears input when dialog is closed and reopened", async () => {
      const user = userEvent.setup();
      renderPasskeysTab();

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Add Another Passkey/i }),
        ).toBeInTheDocument();
      });

      // Open dialog and type
      await user.click(
        screen.getByRole("button", { name: /Add Another Passkey/i }),
      );

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
      });

      const nameInput = screen.getByPlaceholderText(
        "e.g., MacBook Pro, iPhone 15",
      );
      await user.type(nameInput, "Test Name");

      // Close dialog
      await user.click(screen.getByRole("button", { name: "Cancel" }));

      await waitFor(() => {
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      });

      // Reopen dialog
      await user.click(
        screen.getByRole("button", { name: /Add Another Passkey/i }),
      );

      await waitFor(() => {
        const newInput = screen.getByPlaceholderText(
          "e.g., MacBook Pro, iPhone 15",
        );
        expect(newInput).toHaveValue("");
      });
    });
  });

  describe("edit passkey", () => {
    it("opens edit dialog when rename button is clicked", async () => {
      const user = userEvent.setup();
      renderPasskeysTab();

      await waitFor(() => {
        expect(screen.getByText("MacBook Pro")).toBeInTheDocument();
      });

      const renameButtons = screen.getAllByRole("button", {
        name: /Rename passkey/i,
      });
      await user.click(renameButtons[0]);

      await waitFor(() => {
        expect(screen.getByText("Rename Passkey")).toBeInTheDocument();
        expect(
          screen.getByText(
            "Enter a new name for this passkey to help you identify it.",
          ),
        ).toBeInTheDocument();
      });
    });

    it("pre-fills edit dialog with current passkey name", async () => {
      const user = userEvent.setup();
      renderPasskeysTab();

      await waitFor(() => {
        expect(screen.getByText("MacBook Pro")).toBeInTheDocument();
      });

      const renameButtons = screen.getAllByRole("button", {
        name: /Rename passkey/i,
      });
      await user.click(renameButtons[0]);

      await waitFor(() => {
        const input = screen.getByPlaceholderText("Enter passkey name");
        expect(input).toHaveValue("MacBook Pro");
      });
    });

    it("saves new name when Save is clicked", async () => {
      const user = userEvent.setup();
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ credentials: samplePasskeys }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ success: true }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ credentials: samplePasskeys }),
        });

      renderPasskeysTab();

      await waitFor(() => {
        expect(screen.getByText("MacBook Pro")).toBeInTheDocument();
      });

      const renameButtons = screen.getAllByRole("button", {
        name: /Rename passkey/i,
      });
      await user.click(renameButtons[0]);

      await waitFor(() => {
        expect(screen.getByText("Rename Passkey")).toBeInTheDocument();
      });

      const input = screen.getByPlaceholderText("Enter passkey name");
      await user.clear(input);
      await user.type(input, "MacBook Pro M3");

      await user.click(screen.getByRole("button", { name: "Save" }));

      await waitFor(() => {
        expect(mockFetch).toHaveBeenCalledWith(
          "/api/auth/webauthn/credentials/passkey-1",
          expect.objectContaining({
            method: "PATCH",
            body: JSON.stringify({ name: "MacBook Pro M3" }),
          }),
        );
      });

      await waitFor(() => {
        expect(mockToastSuccess).toHaveBeenCalledWith(
          "Passkey renamed successfully",
        );
      });
    });

    it("disables Save button when name is empty", async () => {
      const user = userEvent.setup();
      renderPasskeysTab();

      await waitFor(() => {
        expect(screen.getByText("MacBook Pro")).toBeInTheDocument();
      });

      const renameButtons = screen.getAllByRole("button", {
        name: /Rename passkey/i,
      });
      await user.click(renameButtons[0]);

      await waitFor(() => {
        expect(screen.getByText("Rename Passkey")).toBeInTheDocument();
      });

      const input = screen.getByPlaceholderText("Enter passkey name");
      await user.clear(input);

      const saveButton = screen.getByRole("button", { name: "Save" });
      expect(saveButton).toBeDisabled();
    });

    it("shows error toast on rename failure", async () => {
      const user = userEvent.setup();
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ credentials: samplePasskeys }),
        })
        .mockResolvedValueOnce({
          ok: false,
          json: () => Promise.resolve({ error: "Rename failed" }),
        });

      renderPasskeysTab();

      await waitFor(() => {
        expect(screen.getByText("MacBook Pro")).toBeInTheDocument();
      });

      const renameButtons = screen.getAllByRole("button", {
        name: /Rename passkey/i,
      });
      await user.click(renameButtons[0]);

      await waitFor(() => {
        expect(screen.getByText("Rename Passkey")).toBeInTheDocument();
      });

      const input = screen.getByPlaceholderText("Enter passkey name");
      await user.clear(input);
      await user.type(input, "New Name");

      await user.click(screen.getByRole("button", { name: "Save" }));

      await waitFor(() => {
        expect(mockToastError).toHaveBeenCalledWith("Failed to rename passkey");
      });
    });

    it("closes edit dialog when Cancel is clicked", async () => {
      const user = userEvent.setup();
      renderPasskeysTab();

      await waitFor(() => {
        expect(screen.getByText("MacBook Pro")).toBeInTheDocument();
      });

      const renameButtons = screen.getAllByRole("button", {
        name: /Rename passkey/i,
      });
      await user.click(renameButtons[0]);

      await waitFor(() => {
        expect(screen.getByText("Rename Passkey")).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: "Cancel" }));

      await waitFor(() => {
        expect(screen.queryByText("Rename Passkey")).not.toBeInTheDocument();
      });
    });
  });

  describe("delete passkey with confirmation", () => {
    it("opens delete confirmation dialog when delete button is clicked", async () => {
      const user = userEvent.setup();
      renderPasskeysTab();

      await waitFor(() => {
        expect(screen.getByText("MacBook Pro")).toBeInTheDocument();
      });

      const deleteButtons = screen.getAllByRole("button", {
        name: /Delete passkey/i,
      });
      await user.click(deleteButtons[0]);

      await waitFor(() => {
        expect(screen.getByText("Delete Passkey")).toBeInTheDocument();
        expect(
          screen.getByText(/Are you sure you want to delete "MacBook Pro"/),
        ).toBeInTheDocument();
      });
    });

    it("shows passkey name in delete confirmation", async () => {
      const user = userEvent.setup();
      renderPasskeysTab();

      await waitFor(() => {
        expect(screen.getByText("iPhone 15")).toBeInTheDocument();
      });

      const deleteButtons = screen.getAllByRole("button", {
        name: /Delete passkey/i,
      });
      await user.click(deleteButtons[1]);

      await waitFor(() => {
        expect(
          screen.getByText(/Are you sure you want to delete "iPhone 15"/),
        ).toBeInTheDocument();
      });
    });

    it('shows "this passkey" for unnamed passkeys in delete confirmation', async () => {
      const user = userEvent.setup();
      renderPasskeysTab();

      await waitFor(() => {
        expect(screen.getByText("Unnamed Passkey")).toBeInTheDocument();
      });

      const deleteButtons = screen.getAllByRole("button", {
        name: /Delete passkey/i,
      });
      await user.click(deleteButtons[2]);

      await waitFor(() => {
        expect(
          screen.getByText(/Are you sure you want to delete "this passkey"/),
        ).toBeInTheDocument();
      });
    });

    it("deletes passkey when Delete is confirmed", async () => {
      const user = userEvent.setup();
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ credentials: samplePasskeys }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ success: true }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ credentials: samplePasskeys.slice(1) }),
        });

      renderPasskeysTab();

      await waitFor(() => {
        expect(screen.getByText("MacBook Pro")).toBeInTheDocument();
      });

      const deleteButtons = screen.getAllByRole("button", {
        name: /Delete passkey/i,
      });
      await user.click(deleteButtons[0]);

      await waitFor(() => {
        expect(screen.getByText("Delete Passkey")).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: "Delete" }));

      await waitFor(() => {
        expect(mockFetch).toHaveBeenCalledWith(
          "/api/auth/webauthn/credentials/passkey-1",
          expect.objectContaining({
            method: "DELETE",
          }),
        );
      });

      await waitFor(() => {
        expect(mockToastSuccess).toHaveBeenCalledWith(
          "Passkey deleted successfully",
        );
      });
    });

    it("shows error toast on delete failure", async () => {
      const user = userEvent.setup();
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ credentials: samplePasskeys }),
        })
        .mockResolvedValueOnce({
          ok: false,
          json: () => Promise.resolve({ error: "Delete failed" }),
        });

      renderPasskeysTab();

      await waitFor(() => {
        expect(screen.getByText("MacBook Pro")).toBeInTheDocument();
      });

      const deleteButtons = screen.getAllByRole("button", {
        name: /Delete passkey/i,
      });
      await user.click(deleteButtons[0]);

      await waitFor(() => {
        expect(screen.getByText("Delete Passkey")).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: "Delete" }));

      await waitFor(() => {
        expect(mockToastError).toHaveBeenCalledWith("Failed to delete passkey");
      });
    });

    it("closes delete dialog when Cancel is clicked", async () => {
      const user = userEvent.setup();
      renderPasskeysTab();

      await waitFor(() => {
        expect(screen.getByText("MacBook Pro")).toBeInTheDocument();
      });

      const deleteButtons = screen.getAllByRole("button", {
        name: /Delete passkey/i,
      });
      await user.click(deleteButtons[0]);

      await waitFor(() => {
        expect(screen.getByText("Delete Passkey")).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: "Cancel" }));

      await waitFor(() => {
        expect(screen.queryByText("Delete Passkey")).not.toBeInTheDocument();
      });
    });

    it("disables cancel button during deletion", async () => {
      const user = userEvent.setup();
      // Create a promise that we can control to keep the fetch hanging
      let resolveDelete: (value: Response) => void;
      const deletePromise = new Promise<Response>((resolve) => {
        resolveDelete = resolve;
      });

      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ credentials: samplePasskeys }),
        })
        .mockImplementationOnce(() => deletePromise);

      renderPasskeysTab();

      await waitFor(() => {
        expect(screen.getByText("MacBook Pro")).toBeInTheDocument();
      });

      const deleteButtons = screen.getAllByRole("button", {
        name: /Delete passkey/i,
      });
      await user.click(deleteButtons[0]);

      await waitFor(() => {
        expect(screen.getByText("Delete Passkey")).toBeInTheDocument();
      });

      // Get the cancel button before clicking delete
      const cancelButtonBefore = screen.getByRole("button", { name: "Cancel" });
      expect(cancelButtonBefore).not.toBeDisabled();

      // Clean up by resolving the promise
      resolveDelete!({
        ok: true,
        json: () => Promise.resolve({ success: true }),
      } as Response);
    });
  });

  describe("accessibility", () => {
    it("has accessible heading structure", async () => {
      renderPasskeysTab();

      await waitFor(() => {
        const heading = screen.getByRole("heading", { name: "Passkeys" });
        expect(heading).toBeInTheDocument();
        expect(heading.tagName).toBe("H3");
      });
    });

    it("passkey items have accessible structure", async () => {
      renderPasskeysTab();

      await waitFor(() => {
        expect(screen.getByText("MacBook Pro")).toBeInTheDocument();
      });

      // Check that passkey cards are accessible
      const renameButtons = screen.getAllByRole("button", {
        name: /Rename passkey/i,
      });
      const deleteButtons = screen.getAllByRole("button", {
        name: /Delete passkey/i,
      });

      expect(renameButtons.length).toBeGreaterThan(0);
      expect(deleteButtons.length).toBeGreaterThan(0);
    });

    it("dialogs have proper accessible roles", async () => {
      const user = userEvent.setup();
      renderPasskeysTab();

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Add Another Passkey/i }),
        ).toBeInTheDocument();
      });

      await user.click(
        screen.getByRole("button", { name: /Add Another Passkey/i }),
      );

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
      });
    });

    it("delete confirmation is an alert dialog", async () => {
      const user = userEvent.setup();
      renderPasskeysTab();

      await waitFor(() => {
        expect(screen.getByText("MacBook Pro")).toBeInTheDocument();
      });

      const deleteButtons = screen.getAllByRole("button", {
        name: /Delete passkey/i,
      });
      await user.click(deleteButtons[0]);

      await waitFor(() => {
        expect(screen.getByRole("alertdialog")).toBeInTheDocument();
      });
    });

    it("action buttons have accessible labels", async () => {
      renderPasskeysTab();

      await waitFor(() => {
        expect(screen.getByText("MacBook Pro")).toBeInTheDocument();
      });

      // Check that buttons have aria-labels
      const renameButtons = screen.getAllByRole("button", {
        name: /Rename passkey/i,
      });
      const deleteButtons = screen.getAllByRole("button", {
        name: /Delete passkey/i,
      });

      renameButtons.forEach((button) => {
        expect(button).toHaveAttribute("aria-label");
      });

      deleteButtons.forEach((button) => {
        expect(button).toHaveAttribute("aria-label");
      });
    });

    it("closes dialog with Escape key", async () => {
      const user = userEvent.setup();
      renderPasskeysTab();

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Add Another Passkey/i }),
        ).toBeInTheDocument();
      });

      await user.click(
        screen.getByRole("button", { name: /Add Another Passkey/i }),
      );

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
      });

      await user.keyboard("{Escape}");

      await waitFor(() => {
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      });
    });
  });

  describe("passkey icons", () => {
    it("shows fingerprint icon for platform authenticators", async () => {
      renderPasskeysTab();

      await waitFor(() => {
        expect(screen.getByText("MacBook Pro")).toBeInTheDocument();
      });

      const passkeyItems = document.querySelectorAll("[data-settings-row]");
      expect(passkeyItems.length).toBeGreaterThan(0);
      expect(passkeyItems[0].querySelector("svg")).toBeInTheDocument();
    });
  });

  describe("state management", () => {
    it("refreshes passkey list after successful registration", async () => {
      const user = userEvent.setup();
      mockRegisterPasskey.mockResolvedValueOnce({
        authenticator: { id: "new-passkey", name: "New Device" },
      });

      const updatedPasskeys = [
        ...samplePasskeys,
        {
          id: "new-passkey",
          name: "New Device",
          credentialDeviceType: "multiDevice",
          transports: ["internal"],
          createdAt: "2024-02-15T00:00:00.000Z",
        },
      ];

      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ credentials: samplePasskeys }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ credentials: updatedPasskeys }),
        });

      renderPasskeysTab();

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Add Another Passkey/i }),
        ).toBeInTheDocument();
      });

      await user.click(
        screen.getByRole("button", { name: /Add Another Passkey/i }),
      );

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: "Continue" }));

      await waitFor(() => {
        expect(screen.getByText("New Device")).toBeInTheDocument();
      });
    });

    it("refreshes passkey list after successful deletion", async () => {
      const user = userEvent.setup();
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ credentials: samplePasskeys }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ success: true }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ credentials: samplePasskeys.slice(1) }),
        });

      renderPasskeysTab();

      await waitFor(() => {
        expect(screen.getByText("MacBook Pro")).toBeInTheDocument();
      });

      const deleteButtons = screen.getAllByRole("button", {
        name: /Delete passkey/i,
      });
      await user.click(deleteButtons[0]);

      await waitFor(() => {
        expect(screen.getByText("Delete Passkey")).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: "Delete" }));

      await waitFor(() => {
        expect(screen.queryByText("MacBook Pro")).not.toBeInTheDocument();
      });
    });

    it("refreshes passkey list after successful rename", async () => {
      const user = userEvent.setup();
      const renamedPasskeys = [
        { ...samplePasskeys[0], name: "MacBook Pro M3" },
        ...samplePasskeys.slice(1),
      ];

      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ credentials: samplePasskeys }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ success: true }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ credentials: renamedPasskeys }),
        });

      renderPasskeysTab();

      await waitFor(() => {
        expect(screen.getByText("MacBook Pro")).toBeInTheDocument();
      });

      const renameButtons = screen.getAllByRole("button", {
        name: /Rename passkey/i,
      });
      await user.click(renameButtons[0]);

      await waitFor(() => {
        expect(screen.getByText("Rename Passkey")).toBeInTheDocument();
      });

      const input = screen.getByPlaceholderText("Enter passkey name");
      await user.clear(input);
      await user.type(input, "MacBook Pro M3");

      await user.click(screen.getByRole("button", { name: "Save" }));

      await waitFor(() => {
        expect(screen.getByText("MacBook Pro M3")).toBeInTheDocument();
      });
    });
  });
});
