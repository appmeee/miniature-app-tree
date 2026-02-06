import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

// Mock toast notifications
const mockToastSuccess = vi.fn();
const mockToastError = vi.fn();
const mockToastWarning = vi.fn();
vi.mock("sonner", () => ({
  toast: {
    success: (message: string) => mockToastSuccess(message),
    error: (message: string, opts?: object) => mockToastError(message, opts),
    warning: (message: string, opts?: object) =>
      mockToastWarning(message, opts),
  },
}));

// Mock Matrix providers
const mockUseMatrixCore = vi.fn();
vi.mock("@/components/providers/matrix/core-provider", () => ({
  useMatrixCore: () => mockUseMatrixCore(),
}));

const mockUseDeviceVerification = vi.fn();
vi.mock("@/components/providers/matrix/hooks", () => ({
  useDeviceVerification: () => mockUseDeviceVerification(),
}));

// Mock child components to simplify tests
vi.mock("@/components/settings/api-keys-section", () => ({
  ApiKeysSection: () => (
    <div data-testid="api-keys-section">API Keys Section</div>
  ),
}));

vi.mock("@/components/settings/webhooks-section", () => ({
  WebhooksSection: () => (
    <div data-testid="webhooks-section">Webhooks Section</div>
  ),
}));

vi.mock("@/components/security/device-verification-dialog", () => ({
  DeviceVerificationDialog: ({
    open,
    onClose,
  }: {
    open: boolean;
    request: unknown;
    onClose: () => void;
  }) =>
    open ? (
      <div data-testid="verification-dialog" role="dialog">
        <span>Device Verification Dialog</span>
        <button onClick={onClose}>Close Verification</button>
      </div>
    ) : null,
}));

// Mock fetch
const mockFetch = vi.fn();
global.fetch = mockFetch;

// Import component after mocks
import { SecurityTab } from "../security-tab";
import { Tabs } from "@/components/ui/tabs";

// Helper to render SecurityTab within Tabs context
function renderSecurityTab() {
  return render(
    <Tabs defaultValue="security">
      <SecurityTab />
    </Tabs>,
  );
}

// Default mock implementations
function setupDefaultMocks() {
  mockUseMatrixCore.mockReturnValue({
    isConnected: true,
    readReceiptPrivacy: false,
    setReadReceiptPrivacy: vi.fn(),
    hasServerBackup: false,
    setSecuritySetupPhase: vi.fn(),
    isCryptoEnabled: true,
    client: {},
  });

  mockUseDeviceVerification.mockReturnValue({
    verificationRequest: null,
    isVerifying: false,
    startSelfVerification: vi.fn(),
    clearVerification: vi.fn(),
  });

  // Mock fetch to return no scheduled deletion
  mockFetch.mockResolvedValue({
    ok: true,
    json: () => Promise.resolve({ scheduled: false }),
  });
}

describe("SecurityTab", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setupDefaultMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe("component rendering", () => {
    it("renders the Message Encryption section", async () => {
      renderSecurityTab();

      await waitFor(() => {
        expect(screen.getByText("Message Encryption")).toBeInTheDocument();
      });
    });

    it("renders End-to-End Encryption status", async () => {
      renderSecurityTab();

      await waitFor(() => {
        expect(screen.getByText("End-to-End Encryption")).toBeInTheDocument();
        expect(
          screen.getByText("Your messages are encrypted"),
        ).toBeInTheDocument();
      });
    });

    it("shows encryption as inactive when crypto is disabled", async () => {
      mockUseMatrixCore.mockReturnValue({
        ...mockUseMatrixCore(),
        isCryptoEnabled: false,
      });

      renderSecurityTab();

      await waitFor(() => {
        expect(
          screen.getByText("Encryption not available"),
        ).toBeInTheDocument();
        expect(screen.getByText("Inactive")).toBeInTheDocument();
      });
    });

    it("renders Recovery Key section", async () => {
      renderSecurityTab();

      await waitFor(() => {
        expect(screen.getByText("Recovery Key")).toBeInTheDocument();
      });
    });

    it('shows "Set Up" when no server backup exists', async () => {
      mockUseMatrixCore.mockReturnValue({
        ...mockUseMatrixCore(),
        hasServerBackup: false,
      });

      renderSecurityTab();

      await waitFor(() => {
        expect(
          screen.getByText(
            "Set up a recovery key to access messages on other devices",
          ),
        ).toBeInTheDocument();
        expect(
          screen.getByRole("button", { name: /Set Up/i }),
        ).toBeInTheDocument();
      });
    });

    it('shows "Manage" when server backup exists', async () => {
      mockUseMatrixCore.mockReturnValue({
        ...mockUseMatrixCore(),
        hasServerBackup: true,
      });

      renderSecurityTab();

      await waitFor(() => {
        expect(
          screen.getByText(
            "Recovery key saved - you can restore on new devices",
          ),
        ).toBeInTheDocument();
        expect(
          screen.getByRole("button", { name: /Manage/i }),
        ).toBeInTheDocument();
      });
    });

    it("renders Device Verification section", async () => {
      renderSecurityTab();

      await waitFor(() => {
        expect(screen.getByText("Device Verification")).toBeInTheDocument();
        expect(
          screen.getByText(
            "Verify this device to sync encrypted messages securely",
          ),
        ).toBeInTheDocument();
      });
    });

    it("renders Account Security section", async () => {
      renderSecurityTab();

      await waitFor(() => {
        expect(screen.getByText("Account Security")).toBeInTheDocument();
        expect(
          screen.getByText("Two-Factor Authentication"),
        ).toBeInTheDocument();
        expect(screen.getByText("Session Management")).toBeInTheDocument();
      });
    });

    it("renders Privacy section", async () => {
      renderSecurityTab();

      await waitFor(() => {
        expect(screen.getByText("Privacy")).toBeInTheDocument();
        expect(screen.getByText("Private Read Receipts")).toBeInTheDocument();
        expect(screen.getByText("Data Collection")).toBeInTheDocument();
        expect(screen.getByText("Message History")).toBeInTheDocument();
      });
    });

    it("renders Danger Zone section", async () => {
      renderSecurityTab();

      await waitFor(() => {
        expect(screen.getByText("Danger Zone")).toBeInTheDocument();
        expect(screen.getByText("Delete Account")).toBeInTheDocument();
      });
    });

    it("renders API Keys section", async () => {
      renderSecurityTab();

      await waitFor(() => {
        expect(screen.getByTestId("api-keys-section")).toBeInTheDocument();
      });
    });

    it("renders Webhooks section", async () => {
      renderSecurityTab();

      await waitFor(() => {
        expect(screen.getByTestId("webhooks-section")).toBeInTheDocument();
      });
    });
  });

  describe("device verification", () => {
    it("shows Verify Device button", async () => {
      renderSecurityTab();

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Verify Device/i }),
        ).toBeInTheDocument();
      });
    });

    it("disables Verify Device button when not connected", async () => {
      mockUseMatrixCore.mockReturnValue({
        ...mockUseMatrixCore(),
        isConnected: false,
      });

      renderSecurityTab();

      await waitFor(() => {
        const button = screen.getByRole("button", { name: /Verify Device/i });
        expect(button).toBeDisabled();
      });
    });

    it("disables Verify Device button when crypto is disabled", async () => {
      mockUseMatrixCore.mockReturnValue({
        ...mockUseMatrixCore(),
        isCryptoEnabled: false,
      });

      renderSecurityTab();

      await waitFor(() => {
        const button = screen.getByRole("button", { name: /Verify Device/i });
        expect(button).toBeDisabled();
      });
    });

    it("disables Verify Device button when already verifying", async () => {
      mockUseDeviceVerification.mockReturnValue({
        ...mockUseDeviceVerification(),
        isVerifying: true,
      });

      renderSecurityTab();

      await waitFor(() => {
        const button = screen.getByRole("button", { name: /Verifying/i });
        expect(button).toBeDisabled();
      });
    });

    it("calls startSelfVerification when Verify Device is clicked", async () => {
      const user = userEvent.setup();
      const mockStartVerification = vi.fn();
      mockUseDeviceVerification.mockReturnValue({
        ...mockUseDeviceVerification(),
        startSelfVerification: mockStartVerification,
      });

      renderSecurityTab();

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Verify Device/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Verify Device/i }));

      expect(mockStartVerification).toHaveBeenCalled();
    });

    it("shows verification dialog when verification request exists", async () => {
      mockUseDeviceVerification.mockReturnValue({
        ...mockUseDeviceVerification(),
        verificationRequest: {
          phase: "waiting_accept",
          userId: "@user:example.com",
        },
      });

      renderSecurityTab();

      await waitFor(() => {
        expect(screen.getByTestId("verification-dialog")).toBeInTheDocument();
      });
    });

    it("auto-shows verification dialog when incoming request arrives", async () => {
      // Start with no request
      mockUseDeviceVerification.mockReturnValue({
        verificationRequest: null,
        isVerifying: false,
        startSelfVerification: vi.fn(),
        clearVerification: vi.fn(),
      });

      const { rerender } = render(
        <Tabs defaultValue="security">
          <SecurityTab />
        </Tabs>,
      );

      // Simulate incoming verification request
      mockUseDeviceVerification.mockReturnValue({
        verificationRequest: {
          phase: "waiting_accept",
          userId: "@other:example.com",
        },
        isVerifying: false,
        startSelfVerification: vi.fn(),
        clearVerification: vi.fn(),
      });

      rerender(
        <Tabs defaultValue="security">
          <SecurityTab />
        </Tabs>,
      );

      await waitFor(() => {
        expect(screen.getByTestId("verification-dialog")).toBeInTheDocument();
      });
    });
  });

  describe("recovery key setup", () => {
    it("calls setSecuritySetupPhase when Set Up button is clicked", async () => {
      const user = userEvent.setup();
      const mockSetPhase = vi.fn();
      mockUseMatrixCore.mockReturnValue({
        ...mockUseMatrixCore(),
        hasServerBackup: false,
        setSecuritySetupPhase: mockSetPhase,
      });

      renderSecurityTab();

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Set Up/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Set Up/i }));

      expect(mockSetPhase).toHaveBeenCalledWith("choose_method");
    });

    it("disables Set Up button when not connected", async () => {
      mockUseMatrixCore.mockReturnValue({
        ...mockUseMatrixCore(),
        isConnected: false,
        hasServerBackup: false,
      });

      renderSecurityTab();

      await waitFor(() => {
        const button = screen.getByRole("button", { name: /Set Up/i });
        expect(button).toBeDisabled();
      });
    });
  });

  describe("privacy settings", () => {
    it("shows read receipt privacy toggle", async () => {
      renderSecurityTab();

      await waitFor(() => {
        expect(screen.getByText("Private Read Receipts")).toBeInTheDocument();
        expect(
          screen.getByText("Hide when you've read messages from other users"),
        ).toBeInTheDocument();
      });
    });

    it("calls setReadReceiptPrivacy when toggle is changed", async () => {
      const user = userEvent.setup();
      const mockSetPrivacy = vi.fn();
      mockUseMatrixCore.mockReturnValue({
        ...mockUseMatrixCore(),
        readReceiptPrivacy: false,
        setReadReceiptPrivacy: mockSetPrivacy,
      });

      renderSecurityTab();

      await waitFor(() => {
        expect(screen.getByText("Private Read Receipts")).toBeInTheDocument();
      });

      // Find the switch for read receipts
      const switches = screen.getAllByRole("switch");
      const readReceiptSwitch = switches[0];

      await user.click(readReceiptSwitch);

      expect(mockSetPrivacy).toHaveBeenCalled();
    });

    it("shows data collection toggle", async () => {
      renderSecurityTab();

      await waitFor(() => {
        expect(screen.getByText("Data Collection")).toBeInTheDocument();
        expect(
          screen.getByText("Allow anonymous usage statistics"),
        ).toBeInTheDocument();
      });
    });

    it("shows message history dropdown", async () => {
      renderSecurityTab();

      await waitFor(() => {
        expect(screen.getByText("Message History")).toBeInTheDocument();
        expect(
          screen.getByText("Days to keep message history"),
        ).toBeInTheDocument();
      });
    });
  });

  describe("two-factor authentication", () => {
    it("shows 2FA enable button", async () => {
      renderSecurityTab();

      await waitFor(() => {
        expect(
          screen.getByText("Two-Factor Authentication"),
        ).toBeInTheDocument();
        expect(
          screen.getByText("Add an extra layer of security"),
        ).toBeInTheDocument();
        expect(
          screen.getByRole("button", { name: /Enable/i }),
        ).toBeInTheDocument();
      });
    });
  });

  describe("session management", () => {
    it("shows View Sessions button", async () => {
      renderSecurityTab();

      await waitFor(() => {
        expect(screen.getByText("Session Management")).toBeInTheDocument();
        expect(
          screen.getByText("View and manage active sessions"),
        ).toBeInTheDocument();
        expect(
          screen.getByRole("button", { name: /View Sessions/i }),
        ).toBeInTheDocument();
      });
    });
  });

  describe("account deletion", () => {
    it("shows delete account button when no deletion scheduled", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ scheduled: false }),
      });

      renderSecurityTab();

      await waitFor(() => {
        expect(screen.getByText("Delete Account")).toBeInTheDocument();
        expect(
          screen.getByText(
            "Schedule your account for deletion (15-day grace period)",
          ),
        ).toBeInTheDocument();
        expect(
          screen.getByRole("button", { name: /Goodbye/i }),
        ).toBeInTheDocument();
      });
    });

    it("opens delete confirmation dialog when delete button is clicked", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ scheduled: false }),
      });

      renderSecurityTab();

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Goodbye/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Goodbye/i }));

      // Wait for dialog to appear
      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
      });

      // Check dialog content - look within the dialog to avoid duplicates
      const dialog = screen.getByRole("dialog");
      expect(
        within(dialog).getByText(/sad to see you go/i),
      ).toBeInTheDocument();
      expect(
        within(dialog).getByText(/15-day grace period/),
      ).toBeInTheDocument();
    });

    it("shows deletion items list in confirmation dialog", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ scheduled: false }),
      });

      renderSecurityTab();

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Goodbye/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Goodbye/i }));

      await waitFor(() => {
        expect(
          screen.getByText("All your messages and conversations"),
        ).toBeInTheDocument();
        expect(
          screen.getByText("Connected integrations and channels"),
        ).toBeInTheDocument();
        expect(
          screen.getByText("Contacts and smart replies"),
        ).toBeInTheDocument();
        expect(screen.getByText("API keys and webhooks")).toBeInTheDocument();
        expect(
          screen.getByText("Your account and profile"),
        ).toBeInTheDocument();
      });
    });

    it("requires confirmation text before enabling delete button", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ scheduled: false }),
      });

      renderSecurityTab();

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Goodbye/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Goodbye/i }));

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
      });

      const scheduleButton = screen.getByRole("button", {
        name: /Schedule Deletion/i,
      });
      expect(scheduleButton).toBeDisabled();

      const confirmInput = screen.getByPlaceholderText("DELETE MY ACCOUNT");
      await user.type(confirmInput, "DELETE MY ACCOUNT");

      expect(scheduleButton).not.toBeDisabled();
    });

    it("does not enable delete button with wrong confirmation text", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ scheduled: false }),
      });

      renderSecurityTab();

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Goodbye/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Goodbye/i }));

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
      });

      const confirmInput = screen.getByPlaceholderText("DELETE MY ACCOUNT");
      await user.type(confirmInput, "delete my account");

      const scheduleButton = screen.getByRole("button", {
        name: /Schedule Deletion/i,
      });
      expect(scheduleButton).toBeDisabled();
    });

    it("closes dialog when Keep My Account is clicked", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ scheduled: false }),
      });

      renderSecurityTab();

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Goodbye/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Goodbye/i }));

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
      });

      await user.click(
        screen.getByRole("button", { name: /Keep My Account/i }),
      );

      await waitFor(() => {
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      });
    });

    it("schedules deletion successfully", async () => {
      const user = userEvent.setup();
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ scheduled: false }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () =>
            Promise.resolve({
              message: "Account scheduled for deletion",
              scheduledAt: "2024-02-15T00:00:00.000Z",
              gracePeriodDays: 15,
            }),
        });

      renderSecurityTab();

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Goodbye/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Goodbye/i }));

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
      });

      const confirmInput = screen.getByPlaceholderText("DELETE MY ACCOUNT");
      await user.type(confirmInput, "DELETE MY ACCOUNT");

      await user.click(
        screen.getByRole("button", { name: /Schedule Deletion/i }),
      );

      await waitFor(() => {
        expect(mockToastSuccess).toHaveBeenCalledWith(
          "Account scheduled for deletion",
        );
      });
    });

    it("shows error toast on deletion failure", async () => {
      const user = userEvent.setup();
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ scheduled: false }),
        })
        .mockResolvedValueOnce({
          ok: false,
          json: () => Promise.resolve({ error: "Server error" }),
        });

      renderSecurityTab();

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Goodbye/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Goodbye/i }));

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
      });

      const confirmInput = screen.getByPlaceholderText("DELETE MY ACCOUNT");
      await user.type(confirmInput, "DELETE MY ACCOUNT");

      await user.click(
        screen.getByRole("button", { name: /Schedule Deletion/i }),
      );

      await waitFor(() => {
        // The component shows the error from the response or a default message
        expect(mockToastError).toHaveBeenCalled();
      });
    });

    it("shows scheduled deletion status when deletion is pending", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () =>
          Promise.resolve({
            scheduled: true,
            scheduledAt: "2024-02-15T00:00:00.000Z",
            daysRemaining: 10,
          }),
      });

      renderSecurityTab();

      await waitFor(() => {
        expect(
          screen.getByText("Account scheduled for deletion"),
        ).toBeInTheDocument();
        expect(screen.getByText(/10 days/)).toBeInTheDocument();
        expect(
          screen.getByRole("button", { name: /Cancel Deletion/i }),
        ).toBeInTheDocument();
      });
    });

    it("cancels scheduled deletion", async () => {
      const user = userEvent.setup();
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () =>
            Promise.resolve({
              scheduled: true,
              scheduledAt: "2024-02-15T00:00:00.000Z",
              daysRemaining: 10,
            }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ message: "Deletion cancelled" }),
        });

      renderSecurityTab();

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Cancel Deletion/i }),
        ).toBeInTheDocument();
      });

      await user.click(
        screen.getByRole("button", { name: /Cancel Deletion/i }),
      );

      await waitFor(() => {
        expect(mockToastSuccess).toHaveBeenCalledWith("Deletion cancelled");
      });
    });

    it("shows loading state during deletion scheduling", async () => {
      const user = userEvent.setup();
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ scheduled: false }),
        })
        .mockImplementationOnce(() => new Promise(() => {}));

      renderSecurityTab();

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Goodbye/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Goodbye/i }));

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
      });

      const confirmInput = screen.getByPlaceholderText("DELETE MY ACCOUNT");
      await user.type(confirmInput, "DELETE MY ACCOUNT");

      await user.click(
        screen.getByRole("button", { name: /Schedule Deletion/i }),
      );

      await waitFor(() => {
        expect(screen.getByText("Scheduling...")).toBeInTheDocument();
      });
    });

    it("shows loading state during deletion cancellation", async () => {
      const user = userEvent.setup();
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () =>
            Promise.resolve({
              scheduled: true,
              scheduledAt: "2024-02-15T00:00:00.000Z",
              daysRemaining: 10,
            }),
        })
        .mockImplementationOnce(() => new Promise(() => {}));

      renderSecurityTab();

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Cancel Deletion/i }),
        ).toBeInTheDocument();
      });

      await user.click(
        screen.getByRole("button", { name: /Cancel Deletion/i }),
      );

      await waitFor(() => {
        expect(screen.getByText("Cancelling...")).toBeInTheDocument();
      });
    });

    it("handles network error during deletion scheduling", async () => {
      const user = userEvent.setup();
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ scheduled: false }),
        })
        .mockRejectedValueOnce(new Error("Network error"));

      renderSecurityTab();

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Goodbye/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Goodbye/i }));

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
      });

      const confirmInput = screen.getByPlaceholderText("DELETE MY ACCOUNT");
      await user.type(confirmInput, "DELETE MY ACCOUNT");

      await user.click(
        screen.getByRole("button", { name: /Schedule Deletion/i }),
      );

      await waitFor(() => {
        expect(mockToastError).toHaveBeenCalled();
        // Check the error message contains relevant text
        const errorCall = mockToastError.mock.calls[0][0];
        expect(errorCall).toMatch(/failed|error|try again/i);
      });
    });

    it("handles network error during deletion cancellation", async () => {
      const user = userEvent.setup();
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () =>
            Promise.resolve({
              scheduled: true,
              scheduledAt: "2024-02-15T00:00:00.000Z",
              daysRemaining: 10,
            }),
        })
        .mockRejectedValueOnce(new Error("Network error"));

      renderSecurityTab();

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Cancel Deletion/i }),
        ).toBeInTheDocument();
      });

      await user.click(
        screen.getByRole("button", { name: /Cancel Deletion/i }),
      );

      await waitFor(() => {
        expect(mockToastError).toHaveBeenCalled();
        // Check the error message contains relevant text
        const errorCall = mockToastError.mock.calls[0][0];
        expect(errorCall).toMatch(/failed|error|try again/i);
      });
    });
  });

  describe("accessibility", () => {
    it("has accessible heading structure", async () => {
      renderSecurityTab();

      await waitFor(() => {
        const headings = screen.getAllByRole("heading", { level: 3 });
        expect(headings.length).toBeGreaterThan(0);
        expect(
          headings.some((h) => h.textContent === "Message Encryption"),
        ).toBe(true);
        expect(headings.some((h) => h.textContent === "Account Security")).toBe(
          true,
        );
        expect(headings.some((h) => h.textContent === "Privacy")).toBe(true);
      });
    });

    it("has accessible dialog for delete confirmation", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ scheduled: false }),
      });

      renderSecurityTab();

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Goodbye/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Goodbye/i }));

      await waitFor(() => {
        const dialog = screen.getByRole("dialog");
        expect(dialog).toBeInTheDocument();
      });
    });

    it("closes delete dialog with Escape key", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ scheduled: false }),
      });

      renderSecurityTab();

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Goodbye/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Goodbye/i }));

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
      });

      await user.keyboard("{Escape}");

      await waitFor(() => {
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      });
    });

    it("switches have accessible labels", async () => {
      renderSecurityTab();

      await waitFor(() => {
        const switches = screen.getAllByRole("switch");
        expect(switches.length).toBeGreaterThan(0);
      });
    });

    it("buttons have accessible names", async () => {
      renderSecurityTab();

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Verify Device/i }),
        ).toBeInTheDocument();
        expect(
          screen.getByRole("button", { name: /Enable/i }),
        ).toBeInTheDocument();
        expect(
          screen.getByRole("button", { name: /View Sessions/i }),
        ).toBeInTheDocument();
      });
    });

    it("input in delete dialog has proper placeholder", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ scheduled: false }),
      });

      renderSecurityTab();

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Goodbye/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Goodbye/i }));

      await waitFor(() => {
        const input = screen.getByPlaceholderText("DELETE MY ACCOUNT");
        expect(input).toBeInTheDocument();
      });
    });
  });

  describe("error handling", () => {
    it("handles fetch error for deletion status gracefully", async () => {
      mockFetch.mockRejectedValueOnce(new Error("Network error"));

      // Should not throw
      renderSecurityTab();

      await waitFor(() => {
        // Component should still render even if fetch fails
        expect(screen.getByText("Message Encryption")).toBeInTheDocument();
      });
    });

    it("handles non-ok response for deletion status gracefully", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
      });

      renderSecurityTab();

      await waitFor(() => {
        // Component should still render
        expect(screen.getByText("Message Encryption")).toBeInTheDocument();
      });
    });
  });

  describe("loading states", () => {
    it("shows verifying state during device verification", async () => {
      mockUseDeviceVerification.mockReturnValue({
        verificationRequest: null,
        isVerifying: true,
        startSelfVerification: vi.fn(),
        clearVerification: vi.fn(),
      });

      renderSecurityTab();

      await waitFor(() => {
        const button = screen.getByRole("button", { name: /Verifying/i });
        expect(button).toBeInTheDocument();
        expect(button).toBeDisabled();
      });
    });
  });

  describe("state management", () => {
    it("resets delete confirmation text when dialog is closed", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({ scheduled: false }),
      });

      renderSecurityTab();

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Goodbye/i }),
        ).toBeInTheDocument();
      });

      // Open dialog and enter text
      await user.click(screen.getByRole("button", { name: /Goodbye/i }));

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
      });

      const confirmInput = screen.getByPlaceholderText("DELETE MY ACCOUNT");
      await user.type(confirmInput, "DELETE");

      // Close dialog
      await user.click(
        screen.getByRole("button", { name: /Keep My Account/i }),
      );

      await waitFor(() => {
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      });

      // Reopen dialog
      await user.click(screen.getByRole("button", { name: /Goodbye/i }));

      await waitFor(() => {
        const newInput = screen.getByPlaceholderText("DELETE MY ACCOUNT");
        expect(newInput).toHaveValue("");
      });
    });
  });

  describe("integration with child components", () => {
    it("renders ApiKeysSection component", async () => {
      renderSecurityTab();

      await waitFor(() => {
        expect(screen.getByTestId("api-keys-section")).toBeInTheDocument();
      });
    });

    it("renders WebhooksSection component", async () => {
      renderSecurityTab();

      await waitFor(() => {
        expect(screen.getByTestId("webhooks-section")).toBeInTheDocument();
      });
    });
  });

  describe("badge display", () => {
    it("shows Active badge when crypto is enabled", async () => {
      mockUseMatrixCore.mockReturnValue({
        ...mockUseMatrixCore(),
        isCryptoEnabled: true,
      });

      renderSecurityTab();

      await waitFor(() => {
        expect(screen.getByText("Active")).toBeInTheDocument();
      });
    });

    it("shows Inactive badge when crypto is disabled", async () => {
      mockUseMatrixCore.mockReturnValue({
        ...mockUseMatrixCore(),
        isCryptoEnabled: false,
      });

      renderSecurityTab();

      await waitFor(() => {
        expect(screen.getByText("Inactive")).toBeInTheDocument();
      });
    });
  });
});
