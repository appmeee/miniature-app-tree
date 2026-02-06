import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  DeviceVerificationDialog,
  VerificationRequest,
  VerificationPhase,
} from "../device-verification-dialog";

// Mock cute icons
vi.mock("@/components/icons/cute-icons", () => ({
  CuteShieldIcon: ({ className }: { className?: string }) => (
    <span data-testid="shield-icon" className={className} />
  ),
  CuteCheckIcon: ({ className }: { className?: string }) => (
    <span data-testid="check-icon" className={className} />
  ),
  CuteAlertIcon: ({ className }: { className?: string }) => (
    <span data-testid="alert-icon" className={className} />
  ),
  CuteLoaderIcon: ({ className }: { className?: string }) => (
    <span data-testid="loader-icon" className={className} />
  ),
  CuteXIcon: ({ className }: { className?: string }) => (
    <span data-testid="x-icon" className={className} />
  ),
}));

describe("DeviceVerificationDialog", () => {
  const defaultOnClose = vi.fn();

  const createRequest = (
    overrides: Partial<VerificationRequest> = {},
  ): VerificationRequest => ({
    phase: "waiting_accept",
    userId: "@user:example.com",
    displayName: "Test User",
    deviceId: "ABCD1234EFGH",
    ...overrides,
  });

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("rendering", () => {
    it("renders the dialog when open is true and request is provided", () => {
      render(
        <DeviceVerificationDialog
          open={true}
          request={createRequest()}
          onClose={defaultOnClose}
        />,
      );
      expect(screen.getByRole("dialog")).toBeInTheDocument();
    });

    it("does not render when request is null", () => {
      render(
        <DeviceVerificationDialog
          open={true}
          request={null}
          onClose={defaultOnClose}
        />,
      );
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    it("does not render when open is false", () => {
      render(
        <DeviceVerificationDialog
          open={false}
          request={createRequest()}
          onClose={defaultOnClose}
        />,
      );
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    it("does not render when phase is idle", () => {
      render(
        <DeviceVerificationDialog
          open={true}
          request={createRequest({ phase: "idle" })}
          onClose={defaultOnClose}
        />,
      );
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
  });

  describe("dialog open/close states", () => {
    it("opens when open prop changes from false to true", () => {
      const { rerender } = render(
        <DeviceVerificationDialog
          open={false}
          request={createRequest()}
          onClose={defaultOnClose}
        />,
      );
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

      rerender(
        <DeviceVerificationDialog
          open={true}
          request={createRequest()}
          onClose={defaultOnClose}
        />,
      );
      expect(screen.getByRole("dialog")).toBeInTheDocument();
    });

    it("closes when open prop changes from true to false", () => {
      const { rerender } = render(
        <DeviceVerificationDialog
          open={true}
          request={createRequest()}
          onClose={defaultOnClose}
        />,
      );
      expect(screen.getByRole("dialog")).toBeInTheDocument();

      rerender(
        <DeviceVerificationDialog
          open={false}
          request={createRequest()}
          onClose={defaultOnClose}
        />,
      );
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    it("calls onClose when dialog is dismissed via overlay", async () => {
      const user = userEvent.setup();
      render(
        <DeviceVerificationDialog
          open={true}
          request={createRequest()}
          onClose={defaultOnClose}
        />,
      );

      // Press Escape to close
      await user.keyboard("{Escape}");

      await waitFor(() => {
        expect(defaultOnClose).toHaveBeenCalled();
      });
    });
  });

  describe("verification request display - waiting_accept phase", () => {
    it("displays verification request title for incoming request", () => {
      render(
        <DeviceVerificationDialog
          open={true}
          request={createRequest({ isSelfVerification: false })}
          onClose={defaultOnClose}
        />,
      );
      expect(screen.getByText("Verification Request")).toBeInTheDocument();
    });

    it("displays self-verification title for self verification", () => {
      render(
        <DeviceVerificationDialog
          open={true}
          request={createRequest({ isSelfVerification: true })}
          onClose={defaultOnClose}
        />,
      );
      expect(screen.getByText("Verify This Device")).toBeInTheDocument();
    });

    it("displays self-verification description", () => {
      render(
        <DeviceVerificationDialog
          open={true}
          request={createRequest({ isSelfVerification: true })}
          onClose={defaultOnClose}
        />,
      );
      expect(
        screen.getByText("Verify this device to sync your encrypted messages"),
      ).toBeInTheDocument();
    });

    it("displays user display name in description for non-self verification", () => {
      render(
        <DeviceVerificationDialog
          open={true}
          request={createRequest({
            displayName: "Alice",
            isSelfVerification: false,
          })}
          onClose={defaultOnClose}
        />,
      );
      expect(screen.getByText("Alice wants to verify")).toBeInTheDocument();
    });

    it("displays userId when displayName is not provided", () => {
      render(
        <DeviceVerificationDialog
          open={true}
          request={createRequest({
            displayName: undefined,
            userId: "@bob:matrix.org",
          })}
          onClose={defaultOnClose}
        />,
      );
      expect(
        screen.getByText("@bob:matrix.org wants to verify"),
      ).toBeInTheDocument();
    });

    it("displays avatar with user initials", () => {
      render(
        <DeviceVerificationDialog
          open={true}
          request={createRequest({ displayName: "Alice" })}
          onClose={defaultOnClose}
        />,
      );
      expect(screen.getByText("A")).toBeInTheDocument();
    });

    it("displays truncated device ID", () => {
      render(
        <DeviceVerificationDialog
          open={true}
          request={createRequest({ deviceId: "ABCDEFGHIJKLMNOP" })}
          onClose={defaultOnClose}
        />,
      );
      expect(screen.getByText("Device: ABCDEFGH...")).toBeInTheDocument();
    });

    it("does not display device ID when not provided", () => {
      render(
        <DeviceVerificationDialog
          open={true}
          request={createRequest({ deviceId: undefined })}
          onClose={defaultOnClose}
        />,
      );
      expect(screen.queryByText(/Device:/)).not.toBeInTheDocument();
    });

    it("renders avatar component when avatarUrl is provided", () => {
      render(
        <DeviceVerificationDialog
          open={true}
          request={createRequest({
            avatarUrl: "https://example.com/avatar.jpg",
          })}
          onClose={defaultOnClose}
        />,
      );
      // Avatar component with AvatarImage is rendered - the fallback shows initially
      // since Radix Avatar loads images asynchronously
      const avatar = screen.getByText("T"); // T from "Test User"
      expect(avatar).toBeInTheDocument();
    });
  });

  describe("accept/reject buttons - incoming request", () => {
    const requestWithHandlers = (overrides?: Partial<VerificationRequest>) =>
      createRequest({
        onAccept: vi.fn().mockResolvedValue(undefined),
        onReject: vi.fn().mockResolvedValue(undefined),
        ...overrides,
      });

    it("displays Verify button for incoming request", () => {
      render(
        <DeviceVerificationDialog
          open={true}
          request={requestWithHandlers()}
          onClose={defaultOnClose}
        />,
      );
      expect(
        screen.getByRole("button", { name: /Verify/i }),
      ).toBeInTheDocument();
    });

    it("displays Decline button for incoming request", () => {
      render(
        <DeviceVerificationDialog
          open={true}
          request={requestWithHandlers()}
          onClose={defaultOnClose}
        />,
      );
      expect(
        screen.getByRole("button", { name: /Decline/i }),
      ).toBeInTheDocument();
    });

    it("calls onAccept when Verify button is clicked", async () => {
      const onAccept = vi.fn().mockResolvedValue(undefined);
      const user = userEvent.setup();

      render(
        <DeviceVerificationDialog
          open={true}
          request={requestWithHandlers({ onAccept })}
          onClose={defaultOnClose}
        />,
      );

      await user.click(screen.getByRole("button", { name: /Verify/i }));

      await waitFor(() => {
        expect(onAccept).toHaveBeenCalled();
      });
    });

    it("calls onReject when Decline button is clicked", async () => {
      const onReject = vi.fn().mockResolvedValue(undefined);
      const user = userEvent.setup();

      render(
        <DeviceVerificationDialog
          open={true}
          request={requestWithHandlers({ onReject })}
          onClose={defaultOnClose}
        />,
      );

      await user.click(screen.getByRole("button", { name: /Decline/i }));

      await waitFor(() => {
        expect(onReject).toHaveBeenCalled();
      });
    });

    it("calls onClose after rejecting", async () => {
      const onReject = vi.fn().mockResolvedValue(undefined);
      const user = userEvent.setup();

      render(
        <DeviceVerificationDialog
          open={true}
          request={requestWithHandlers({ onReject })}
          onClose={defaultOnClose}
        />,
      );

      await user.click(screen.getByRole("button", { name: /Decline/i }));

      await waitFor(() => {
        expect(defaultOnClose).toHaveBeenCalled();
      });
    });

    it("disables buttons during loading", async () => {
      const onAccept = vi.fn((): Promise<void> => new Promise(() => {})); // Never resolves
      const user = userEvent.setup();

      render(
        <DeviceVerificationDialog
          open={true}
          request={requestWithHandlers({ onAccept })}
          onClose={defaultOnClose}
        />,
      );

      await user.click(screen.getByRole("button", { name: /Verify/i }));

      await waitFor(() => {
        expect(screen.getByRole("button", { name: /Verify/i })).toBeDisabled();
        expect(screen.getByRole("button", { name: /Decline/i })).toBeDisabled();
      });
    });

    it("shows loader icon during accept loading", async () => {
      const onAccept = vi.fn((): Promise<void> => new Promise(() => {})); // Never resolves
      const user = userEvent.setup();

      render(
        <DeviceVerificationDialog
          open={true}
          request={requestWithHandlers({ onAccept })}
          onClose={defaultOnClose}
        />,
      );

      await user.click(screen.getByRole("button", { name: /Verify/i }));

      await waitFor(() => {
        const verifyButton = screen.getByRole("button", { name: /Verify/i });
        expect(
          within(verifyButton).getByTestId("loader-icon"),
        ).toBeInTheDocument();
      });
    });
  });

  describe("outgoing request - waiting for accept", () => {
    it("displays waiting message for outgoing request", () => {
      render(
        <DeviceVerificationDialog
          open={true}
          request={createRequest({ onAccept: undefined })}
          onClose={defaultOnClose}
        />,
      );
      expect(
        screen.getByText("Waiting for other device to accept..."),
      ).toBeInTheDocument();
    });

    it("displays Cancel button for outgoing request", () => {
      render(
        <DeviceVerificationDialog
          open={true}
          request={createRequest({ onAccept: undefined })}
          onClose={defaultOnClose}
        />,
      );
      expect(
        screen.getByRole("button", { name: /Cancel/i }),
      ).toBeInTheDocument();
    });

    it("calls onCancel and onClose when Cancel is clicked", async () => {
      const onCancel = vi.fn().mockResolvedValue(undefined);
      const user = userEvent.setup();

      render(
        <DeviceVerificationDialog
          open={true}
          request={createRequest({ onAccept: undefined, onCancel })}
          onClose={defaultOnClose}
        />,
      );

      await user.click(screen.getByRole("button", { name: /Cancel/i }));

      await waitFor(() => {
        expect(onCancel).toHaveBeenCalled();
        expect(defaultOnClose).toHaveBeenCalled();
      });
    });

    it("shows loader icon while waiting", () => {
      render(
        <DeviceVerificationDialog
          open={true}
          request={createRequest({ onAccept: undefined })}
          onClose={defaultOnClose}
        />,
      );
      expect(screen.getByTestId("loader-icon")).toBeInTheDocument();
    });
  });

  describe("emoji verification - show_sas phase", () => {
    const sasRequest = (overrides?: Partial<VerificationRequest>) =>
      createRequest({
        phase: "show_sas",
        sasEmojis: [0, 1, 2, 3, 4, 5, 6], // Dog, Cat, Lion, Horse, Unicorn, Pig, Elephant
        onConfirmSas: vi.fn().mockResolvedValue(undefined),
        onRejectSas: vi.fn().mockResolvedValue(undefined),
        ...overrides,
      });

    it("displays compare security codes title", () => {
      render(
        <DeviceVerificationDialog
          open={true}
          request={sasRequest()}
          onClose={defaultOnClose}
        />,
      );
      expect(screen.getByText("Compare Security Codes")).toBeInTheDocument();
    });

    it("displays emoji description when emojis are provided", () => {
      render(
        <DeviceVerificationDialog
          open={true}
          request={sasRequest()}
          onClose={defaultOnClose}
        />,
      );
      expect(
        screen.getByText(
          /Confirm that the following emojis match on both devices/,
        ),
      ).toBeInTheDocument();
    });

    it("displays all SAS emojis", () => {
      render(
        <DeviceVerificationDialog
          open={true}
          request={sasRequest()}
          onClose={defaultOnClose}
        />,
      );
      // Check for emoji labels
      expect(screen.getByText("Dog")).toBeInTheDocument();
      expect(screen.getByText("Cat")).toBeInTheDocument();
      expect(screen.getByText("Lion")).toBeInTheDocument();
      expect(screen.getByText("Horse")).toBeInTheDocument();
      expect(screen.getByText("Unicorn")).toBeInTheDocument();
      expect(screen.getByText("Pig")).toBeInTheDocument();
      expect(screen.getByText("Elephant")).toBeInTheDocument();
    });

    it("displays They match button", () => {
      render(
        <DeviceVerificationDialog
          open={true}
          request={sasRequest()}
          onClose={defaultOnClose}
        />,
      );
      expect(
        screen.getByRole("button", { name: /They match/i }),
      ).toBeInTheDocument();
    });

    it("displays They don't match button", () => {
      render(
        <DeviceVerificationDialog
          open={true}
          request={sasRequest()}
          onClose={defaultOnClose}
        />,
      );
      expect(
        screen.getByRole("button", { name: /They don't match/i }),
      ).toBeInTheDocument();
    });

    it("calls onConfirmSas when They match is clicked", async () => {
      const onConfirmSas = vi.fn().mockResolvedValue(undefined);
      const user = userEvent.setup();

      render(
        <DeviceVerificationDialog
          open={true}
          request={sasRequest({ onConfirmSas })}
          onClose={defaultOnClose}
        />,
      );

      await user.click(screen.getByRole("button", { name: /They match/i }));

      await waitFor(() => {
        expect(onConfirmSas).toHaveBeenCalled();
      });
    });

    it("calls onRejectSas when They don't match is clicked", async () => {
      const onRejectSas = vi.fn().mockResolvedValue(undefined);
      const user = userEvent.setup();

      render(
        <DeviceVerificationDialog
          open={true}
          request={sasRequest({ onRejectSas })}
          onClose={defaultOnClose}
        />,
      );

      await user.click(
        screen.getByRole("button", { name: /They don't match/i }),
      );

      await waitFor(() => {
        expect(onRejectSas).toHaveBeenCalled();
      });
    });

    it("calls onClose after rejecting SAS", async () => {
      const onRejectSas = vi.fn().mockResolvedValue(undefined);
      const user = userEvent.setup();

      render(
        <DeviceVerificationDialog
          open={true}
          request={sasRequest({ onRejectSas })}
          onClose={defaultOnClose}
        />,
      );

      await user.click(
        screen.getByRole("button", { name: /They don't match/i }),
      );

      await waitFor(() => {
        expect(defaultOnClose).toHaveBeenCalled();
      });
    });

    it("handles unknown emoji index gracefully", () => {
      render(
        <DeviceVerificationDialog
          open={true}
          request={sasRequest({ sasEmojis: [999] })} // Invalid index
          onClose={defaultOnClose}
        />,
      );
      expect(screen.getByText("Unknown")).toBeInTheDocument();
    });
  });

  describe("decimal verification - show_sas phase", () => {
    const decimalRequest = (overrides?: Partial<VerificationRequest>) =>
      createRequest({
        phase: "show_sas",
        sasEmojis: undefined,
        sasDecimals: [1234, 5678, 9012],
        onConfirmSas: vi.fn().mockResolvedValue(undefined),
        onRejectSas: vi.fn().mockResolvedValue(undefined),
        ...overrides,
      });

    it("displays number description when decimals are provided", () => {
      render(
        <DeviceVerificationDialog
          open={true}
          request={decimalRequest()}
          onClose={defaultOnClose}
        />,
      );
      expect(
        screen.getByText(
          /Confirm that the following numbers match on both devices/,
        ),
      ).toBeInTheDocument();
    });

    it("displays all SAS decimal numbers", () => {
      render(
        <DeviceVerificationDialog
          open={true}
          request={decimalRequest()}
          onClose={defaultOnClose}
        />,
      );
      expect(screen.getByText("1234")).toBeInTheDocument();
      expect(screen.getByText("5678")).toBeInTheDocument();
      expect(screen.getByText("9012")).toBeInTheDocument();
    });

    it("pads decimal numbers to 4 digits", () => {
      render(
        <DeviceVerificationDialog
          open={true}
          request={decimalRequest({ sasDecimals: [1, 23, 456] })}
          onClose={defaultOnClose}
        />,
      );
      expect(screen.getByText("0001")).toBeInTheDocument();
      expect(screen.getByText("0023")).toBeInTheDocument();
      expect(screen.getByText("0456")).toBeInTheDocument();
    });
  });

  describe("waiting for codes - show_sas phase without data", () => {
    it("displays waiting message when neither emojis nor decimals are provided", () => {
      render(
        <DeviceVerificationDialog
          open={true}
          request={createRequest({
            phase: "show_sas",
            sasEmojis: undefined,
            sasDecimals: undefined,
          })}
          onClose={defaultOnClose}
        />,
      );
      expect(
        screen.getByText("Waiting for security codes..."),
      ).toBeInTheDocument();
    });

    it("displays waiting message when emojis array is empty", () => {
      render(
        <DeviceVerificationDialog
          open={true}
          request={createRequest({
            phase: "show_sas",
            sasEmojis: [],
            sasDecimals: undefined,
          })}
          onClose={defaultOnClose}
        />,
      );
      expect(
        screen.getByText("Waiting for security codes..."),
      ).toBeInTheDocument();
    });
  });

  describe("verification progress - waiting_sas phase", () => {
    it("displays waiting for confirmation title", () => {
      render(
        <DeviceVerificationDialog
          open={true}
          request={createRequest({ phase: "waiting_sas" })}
          onClose={defaultOnClose}
        />,
      );
      expect(screen.getByText("Waiting for Confirmation")).toBeInTheDocument();
    });

    it("displays waiting description", () => {
      render(
        <DeviceVerificationDialog
          open={true}
          request={createRequest({ phase: "waiting_sas" })}
          onClose={defaultOnClose}
        />,
      );
      expect(
        screen.getByText(
          "Waiting for the other device to confirm the security codes match...",
        ),
      ).toBeInTheDocument();
    });

    it("displays please confirm message", () => {
      render(
        <DeviceVerificationDialog
          open={true}
          request={createRequest({ phase: "waiting_sas" })}
          onClose={defaultOnClose}
        />,
      );
      expect(
        screen.getByText("Please confirm on your other device"),
      ).toBeInTheDocument();
    });

    it("displays loader icon", () => {
      render(
        <DeviceVerificationDialog
          open={true}
          request={createRequest({ phase: "waiting_sas" })}
          onClose={defaultOnClose}
        />,
      );
      expect(screen.getByTestId("loader-icon")).toBeInTheDocument();
    });

    it("displays Cancel button", () => {
      render(
        <DeviceVerificationDialog
          open={true}
          request={createRequest({ phase: "waiting_sas" })}
          onClose={defaultOnClose}
        />,
      );
      expect(
        screen.getByRole("button", { name: /Cancel/i }),
      ).toBeInTheDocument();
    });

    it("calls onCancel and onClose when Cancel is clicked", async () => {
      const onCancel = vi.fn().mockResolvedValue(undefined);
      const user = userEvent.setup();

      render(
        <DeviceVerificationDialog
          open={true}
          request={createRequest({ phase: "waiting_sas", onCancel })}
          onClose={defaultOnClose}
        />,
      );

      await user.click(screen.getByRole("button", { name: /Cancel/i }));

      await waitFor(() => {
        expect(onCancel).toHaveBeenCalled();
        expect(defaultOnClose).toHaveBeenCalled();
      });
    });
  });

  describe("success state - verified phase", () => {
    it("displays Verified! title", () => {
      render(
        <DeviceVerificationDialog
          open={true}
          request={createRequest({ phase: "verified" })}
          onClose={defaultOnClose}
        />,
      );
      expect(screen.getByText("Verified!")).toBeInTheDocument();
    });

    it("displays self-verification success message", () => {
      render(
        <DeviceVerificationDialog
          open={true}
          request={createRequest({
            phase: "verified",
            isSelfVerification: true,
          })}
          onClose={defaultOnClose}
        />,
      );
      expect(
        screen.getByText(
          "This device is now verified. Your encrypted messages will sync.",
        ),
      ).toBeInTheDocument();
    });

    it("displays user verification success message", () => {
      render(
        <DeviceVerificationDialog
          open={true}
          request={createRequest({
            phase: "verified",
            displayName: "Alice",
            isSelfVerification: false,
          })}
          onClose={defaultOnClose}
        />,
      );
      expect(
        screen.getByText("Alice's device is now verified."),
      ).toBeInTheDocument();
    });

    it("displays check icon", () => {
      render(
        <DeviceVerificationDialog
          open={true}
          request={createRequest({ phase: "verified" })}
          onClose={defaultOnClose}
        />,
      );
      expect(screen.getByTestId("check-icon")).toBeInTheDocument();
    });

    it("displays Done button", () => {
      render(
        <DeviceVerificationDialog
          open={true}
          request={createRequest({ phase: "verified" })}
          onClose={defaultOnClose}
        />,
      );
      expect(screen.getByRole("button", { name: /Done/i })).toBeInTheDocument();
    });

    it("calls onClose when Done is clicked", async () => {
      const user = userEvent.setup();

      render(
        <DeviceVerificationDialog
          open={true}
          request={createRequest({ phase: "verified" })}
          onClose={defaultOnClose}
        />,
      );

      await user.click(screen.getByRole("button", { name: /Done/i }));

      expect(defaultOnClose).toHaveBeenCalled();
    });
  });

  describe("error state - cancelled phase", () => {
    it("displays Verification Cancelled title", () => {
      render(
        <DeviceVerificationDialog
          open={true}
          request={createRequest({ phase: "cancelled" })}
          onClose={defaultOnClose}
        />,
      );
      expect(screen.getByText("Verification Cancelled")).toBeInTheDocument();
    });

    it("displays default cancellation message when no error", () => {
      render(
        <DeviceVerificationDialog
          open={true}
          request={createRequest({ phase: "cancelled" })}
          onClose={defaultOnClose}
        />,
      );
      expect(
        screen.getByText("The verification was cancelled or failed."),
      ).toBeInTheDocument();
    });

    it("displays alert icon", () => {
      render(
        <DeviceVerificationDialog
          open={true}
          request={createRequest({ phase: "cancelled" })}
          onClose={defaultOnClose}
        />,
      );
      expect(screen.getByTestId("alert-icon")).toBeInTheDocument();
    });

    it("displays Close button", () => {
      render(
        <DeviceVerificationDialog
          open={true}
          request={createRequest({ phase: "cancelled" })}
          onClose={defaultOnClose}
        />,
      );
      // There are two Close elements - the footer button and the sr-only text in the X close button
      const closeButtons = screen.getAllByRole("button", { name: /Close/i });
      expect(closeButtons.length).toBeGreaterThanOrEqual(1);
    });

    it("calls onClose when Close is clicked", async () => {
      const user = userEvent.setup();

      render(
        <DeviceVerificationDialog
          open={true}
          request={createRequest({ phase: "cancelled" })}
          onClose={defaultOnClose}
        />,
      );

      // Get the footer Close button (the main one, not the X button with sr-only text)
      const closeButtons = screen.getAllByRole("button", { name: /Close/i });
      // Click the first one (footer button)
      await user.click(closeButtons[0]);

      expect(defaultOnClose).toHaveBeenCalled();
    });
  });

  describe("error handling", () => {
    it("displays error message when accept fails", async () => {
      const onAccept = vi.fn().mockRejectedValue(new Error("Network error"));
      const user = userEvent.setup();

      render(
        <DeviceVerificationDialog
          open={true}
          request={createRequest({ onAccept, onReject: vi.fn() })}
          onClose={defaultOnClose}
        />,
      );

      await user.click(screen.getByRole("button", { name: /Verify/i }));

      await waitFor(() => {
        expect(screen.getByText("Network error")).toBeInTheDocument();
      });
    });

    it("displays generic error message when accept fails without message", async () => {
      const onAccept = vi.fn().mockRejectedValue("Unknown error");
      const user = userEvent.setup();

      render(
        <DeviceVerificationDialog
          open={true}
          request={createRequest({ onAccept, onReject: vi.fn() })}
          onClose={defaultOnClose}
        />,
      );

      await user.click(screen.getByRole("button", { name: /Verify/i }));

      await waitFor(() => {
        expect(
          screen.getByText("Failed to accept verification"),
        ).toBeInTheDocument();
      });
    });

    it("displays error message when reject fails", async () => {
      const onReject = vi.fn().mockRejectedValue(new Error("Rejection failed"));
      const user = userEvent.setup();

      render(
        <DeviceVerificationDialog
          open={true}
          request={createRequest({ onAccept: vi.fn(), onReject })}
          onClose={defaultOnClose}
        />,
      );

      await user.click(screen.getByRole("button", { name: /Decline/i }));

      await waitFor(() => {
        expect(screen.getByText("Rejection failed")).toBeInTheDocument();
      });
    });

    it("displays error message when SAS confirm fails", async () => {
      const onConfirmSas = vi
        .fn()
        .mockRejectedValue(new Error("SAS confirm failed"));
      const user = userEvent.setup();

      render(
        <DeviceVerificationDialog
          open={true}
          request={createRequest({
            phase: "show_sas",
            sasEmojis: [0, 1, 2],
            onConfirmSas,
            onRejectSas: vi.fn(),
          })}
          onClose={defaultOnClose}
        />,
      );

      await user.click(screen.getByRole("button", { name: /They match/i }));

      await waitFor(() => {
        expect(screen.getByText("SAS confirm failed")).toBeInTheDocument();
      });
    });

    it("displays error message when SAS reject fails", async () => {
      const onRejectSas = vi
        .fn()
        .mockRejectedValue(new Error("SAS reject failed"));
      const user = userEvent.setup();

      render(
        <DeviceVerificationDialog
          open={true}
          request={createRequest({
            phase: "show_sas",
            sasEmojis: [0, 1, 2],
            onConfirmSas: vi.fn(),
            onRejectSas,
          })}
          onClose={defaultOnClose}
        />,
      );

      await user.click(
        screen.getByRole("button", { name: /They don't match/i }),
      );

      await waitFor(() => {
        expect(screen.getByText("SAS reject failed")).toBeInTheDocument();
      });
    });

    it("displays alert icon with error message", async () => {
      const onAccept = vi.fn().mockRejectedValue(new Error("Network error"));
      const user = userEvent.setup();

      render(
        <DeviceVerificationDialog
          open={true}
          request={createRequest({ onAccept, onReject: vi.fn() })}
          onClose={defaultOnClose}
        />,
      );

      await user.click(screen.getByRole("button", { name: /Verify/i }));

      await waitFor(() => {
        const errorContainer = screen.getByText("Network error").closest("div");
        expect(
          within(errorContainer!).getByTestId("alert-icon"),
        ).toBeInTheDocument();
      });
    });

    it("clears error when dialog reopens", async () => {
      const onAccept = vi.fn().mockRejectedValue(new Error("Network error"));
      const user = userEvent.setup();

      const { rerender } = render(
        <DeviceVerificationDialog
          open={true}
          request={createRequest({ onAccept, onReject: vi.fn() })}
          onClose={defaultOnClose}
        />,
      );

      await user.click(screen.getByRole("button", { name: /Verify/i }));

      await waitFor(() => {
        expect(screen.getByText("Network error")).toBeInTheDocument();
      });

      // Close and reopen
      rerender(
        <DeviceVerificationDialog
          open={false}
          request={createRequest({ onAccept, onReject: vi.fn() })}
          onClose={defaultOnClose}
        />,
      );

      rerender(
        <DeviceVerificationDialog
          open={true}
          request={createRequest({
            onAccept: vi.fn().mockResolvedValue(undefined),
            onReject: vi.fn(),
          })}
          onClose={defaultOnClose}
        />,
      );

      expect(screen.queryByText("Network error")).not.toBeInTheDocument();
    });
  });

  describe("timeout handling", () => {
    it("handles cancel errors silently", async () => {
      const onCancel = vi.fn().mockRejectedValue(new Error("Cancel timeout"));
      const user = userEvent.setup();

      render(
        <DeviceVerificationDialog
          open={true}
          request={createRequest({ phase: "waiting_sas", onCancel })}
          onClose={defaultOnClose}
        />,
      );

      await user.click(screen.getByRole("button", { name: /Cancel/i }));

      // Should still close even if cancel throws
      await waitFor(() => {
        expect(defaultOnClose).toHaveBeenCalled();
      });

      // Should not display error for cancel failures
      expect(screen.queryByText("Cancel timeout")).not.toBeInTheDocument();
    });

    it("still calls onClose when onCancel is not provided", async () => {
      const user = userEvent.setup();

      render(
        <DeviceVerificationDialog
          open={true}
          request={createRequest({ phase: "waiting_sas", onCancel: undefined })}
          onClose={defaultOnClose}
        />,
      );

      await user.click(screen.getByRole("button", { name: /Cancel/i }));

      await waitFor(() => {
        expect(defaultOnClose).toHaveBeenCalled();
      });
    });
  });

  describe("accessibility", () => {
    it('has role="dialog" on the modal', () => {
      render(
        <DeviceVerificationDialog
          open={true}
          request={createRequest()}
          onClose={defaultOnClose}
        />,
      );
      expect(screen.getByRole("dialog")).toBeInTheDocument();
    });

    it("dialog has accessible title", () => {
      render(
        <DeviceVerificationDialog
          open={true}
          request={createRequest()}
          onClose={defaultOnClose}
        />,
      );
      const dialog = screen.getByRole("dialog");
      expect(dialog).toHaveAttribute("aria-labelledby");
    });

    it("dialog has accessible description", () => {
      render(
        <DeviceVerificationDialog
          open={true}
          request={createRequest()}
          onClose={defaultOnClose}
        />,
      );
      const dialog = screen.getByRole("dialog");
      expect(dialog).toHaveAttribute("aria-describedby");
    });

    it("buttons are focusable", async () => {
      const user = userEvent.setup();

      render(
        <DeviceVerificationDialog
          open={true}
          request={createRequest({ onAccept: vi.fn(), onReject: vi.fn() })}
          onClose={defaultOnClose}
        />,
      );

      const verifyButton = screen.getByRole("button", { name: /Verify/i });
      const declineButton = screen.getByRole("button", { name: /Decline/i });

      await user.tab();
      // One of the buttons should have focus
      expect(
        document.activeElement === verifyButton ||
          document.activeElement === declineButton,
      ).toBe(true);
    });

    it("emoji items have accessible names", () => {
      render(
        <DeviceVerificationDialog
          open={true}
          request={createRequest({
            phase: "show_sas",
            sasEmojis: [0], // Dog
            onConfirmSas: vi.fn(),
            onRejectSas: vi.fn(),
          })}
          onClose={defaultOnClose}
        />,
      );
      expect(screen.getByText("Dog")).toBeInTheDocument();
    });

    it("can be closed with Escape key", async () => {
      const user = userEvent.setup();

      render(
        <DeviceVerificationDialog
          open={true}
          request={createRequest()}
          onClose={defaultOnClose}
        />,
      );

      await user.keyboard("{Escape}");

      await waitFor(() => {
        expect(defaultOnClose).toHaveBeenCalled();
      });
    });

    it("avatar fallback shows user initial as accessible text", () => {
      render(
        <DeviceVerificationDialog
          open={true}
          request={createRequest({
            displayName: "Alice",
            avatarUrl: "https://example.com/avatar.jpg",
          })}
          onClose={defaultOnClose}
        />,
      );
      // Avatar fallback shows the user initial which serves as accessible text
      expect(screen.getByText("A")).toBeInTheDocument();
    });
  });

  describe("phase transitions", () => {
    it("updates content when phase changes from waiting_accept to show_sas", () => {
      const { rerender } = render(
        <DeviceVerificationDialog
          open={true}
          request={createRequest({ phase: "waiting_accept" })}
          onClose={defaultOnClose}
        />,
      );

      expect(screen.getByText("Verification Request")).toBeInTheDocument();

      rerender(
        <DeviceVerificationDialog
          open={true}
          request={createRequest({
            phase: "show_sas",
            sasEmojis: [0, 1, 2],
            onConfirmSas: vi.fn(),
            onRejectSas: vi.fn(),
          })}
          onClose={defaultOnClose}
        />,
      );

      expect(screen.getByText("Compare Security Codes")).toBeInTheDocument();
    });

    it("updates content when phase changes from show_sas to verified", () => {
      const { rerender } = render(
        <DeviceVerificationDialog
          open={true}
          request={createRequest({
            phase: "show_sas",
            sasEmojis: [0, 1, 2],
            onConfirmSas: vi.fn(),
            onRejectSas: vi.fn(),
          })}
          onClose={defaultOnClose}
        />,
      );

      expect(screen.getByText("Compare Security Codes")).toBeInTheDocument();

      rerender(
        <DeviceVerificationDialog
          open={true}
          request={createRequest({ phase: "verified" })}
          onClose={defaultOnClose}
        />,
      );

      expect(screen.getByText("Verified!")).toBeInTheDocument();
    });

    it("updates content when phase changes to cancelled", () => {
      const { rerender } = render(
        <DeviceVerificationDialog
          open={true}
          request={createRequest({ phase: "show_sas", sasEmojis: [0, 1, 2] })}
          onClose={defaultOnClose}
        />,
      );

      rerender(
        <DeviceVerificationDialog
          open={true}
          request={createRequest({ phase: "cancelled" })}
          onClose={defaultOnClose}
        />,
      );

      expect(screen.getByText("Verification Cancelled")).toBeInTheDocument();
    });
  });

  describe("edge cases", () => {
    it("handles rapid button clicks gracefully", async () => {
      const onAccept = vi.fn(
        (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 100)),
      );
      const user = userEvent.setup();

      render(
        <DeviceVerificationDialog
          open={true}
          request={createRequest({
            onAccept,
            onReject: vi.fn().mockResolvedValue(undefined),
          })}
          onClose={defaultOnClose}
        />,
      );

      // Rapid clicks
      const verifyButton = screen.getByRole("button", { name: /Verify/i });
      await user.click(verifyButton);
      await user.click(verifyButton);
      await user.click(verifyButton);

      // Should only be called once since button is disabled during loading
      await waitFor(() => {
        expect(onAccept).toHaveBeenCalledTimes(1);
      });
    });

    it("handles missing callback handlers gracefully", () => {
      render(
        <DeviceVerificationDialog
          open={true}
          request={createRequest({
            onAccept: undefined,
            onReject: undefined,
          })}
          onClose={defaultOnClose}
        />,
      );

      // Should show waiting state for outgoing request
      expect(
        screen.getByText("Waiting for other device to accept..."),
      ).toBeInTheDocument();
    });

    it("handles empty user data gracefully", () => {
      render(
        <DeviceVerificationDialog
          open={true}
          request={createRequest({
            userId: "",
            displayName: undefined,
            deviceId: undefined,
            avatarUrl: undefined,
          })}
          onClose={defaultOnClose}
        />,
      );

      // Should not crash and should render something
      expect(screen.getByRole("dialog")).toBeInTheDocument();
    });

    it("handles very long display names", () => {
      const longName = "A".repeat(100);

      render(
        <DeviceVerificationDialog
          open={true}
          request={createRequest({ displayName: longName })}
          onClose={defaultOnClose}
        />,
      );

      expect(screen.getByText(longName)).toBeInTheDocument();
    });

    it("handles special characters in display names", () => {
      render(
        <DeviceVerificationDialog
          open={true}
          request={createRequest({
            displayName: '<script>alert("xss")</script>',
          })}
          onClose={defaultOnClose}
        />,
      );

      // Should render as text, not execute
      expect(
        screen.getByText('<script>alert("xss")</script>'),
      ).toBeInTheDocument();
    });
  });

  describe("all verification phases", () => {
    const phases: VerificationPhase[] = [
      "idle",
      "waiting_accept",
      "show_sas",
      "waiting_sas",
      "verified",
      "cancelled",
    ];

    it.each(phases)("handles %s phase without crashing", (phase) => {
      const request =
        phase === "show_sas"
          ? createRequest({ phase, sasEmojis: [0, 1, 2] })
          : createRequest({ phase });

      // Should not throw
      expect(() =>
        render(
          <DeviceVerificationDialog
            open={true}
            request={request}
            onClose={defaultOnClose}
          />,
        ),
      ).not.toThrow();
    });
  });
});
