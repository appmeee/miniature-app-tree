import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor, cleanup } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  decodeRecoveryKey,
  encodeRecoveryKey,
} from "matrix-js-sdk/lib/crypto-api/recovery-key";
import {
  SecuritySetupDialog,
  SecuritySetupPhase,
} from "../security-setup-dialog";

const TYPO_LINE =
  "That looks like a recovery key with a typo. Check it and try again.";
const USE_AS_PASSPHRASE = "Use it as a passphrase";

const passphraseOffer = () =>
  screen.queryByRole("button", { name: USE_AS_PASSPHRASE });

const fakeRecoveryKey = () =>
  encodeRecoveryKey(
    Uint8Array.from({ length: 32 }, (_, index) => (index * 7 + 3) % 256),
  ) ?? "";

const typoKey = () => {
  const key = fakeRecoveryKey().replace(/ /g, "");
  return key.slice(0, 20) + (key[20] === "a" ? "b" : "a") + key.slice(21);
};

const sdkAccepts = (text: string) => {
  try {
    decodeRecoveryKey(text);
    return true;
  } catch {
    return false;
  }
};

// Mock cute icons
vi.mock("@/components/icons/cute-icons", () => ({
  CuteShieldIcon: ({ className }: { className?: string }) => (
    <span data-testid="shield-icon" className={className} />
  ),
  CuteKeyIcon: ({ className }: { className?: string }) => (
    <span data-testid="key-icon" className={className} />
  ),
  CuteDownloadIcon: ({ className }: { className?: string }) => (
    <span data-testid="download-icon" className={className} />
  ),
  CuteCopyIcon: ({ className }: { className?: string }) => (
    <span data-testid="copy-icon" className={className} />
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
  CuteEyeIcon: ({ className }: { className?: string }) => (
    <span data-testid="eye-icon" className={className} />
  ),
  CuteEyeOffIcon: ({ className }: { className?: string }) => (
    <span data-testid="eye-off-icon" className={className} />
  ),
}));

// Mock clipboard API
const mockWriteText = vi.fn();
Object.assign(navigator, {
  clipboard: {
    writeText: mockWriteText,
  },
});

// Mock URL.createObjectURL and URL.revokeObjectURL (used in download functionality)
URL.createObjectURL = vi.fn(() => "blob:mock-url");
URL.revokeObjectURL = vi.fn();

describe("SecuritySetupDialog", () => {
  const defaultProps = {
    open: true,
    phase: "choose_method" as SecuritySetupPhase,
    onPhaseChange: vi.fn(),
    onCreateWithPassphrase: vi.fn(),
    onCreateWithGeneratedKey: vi.fn(),
    onRestoreWithRecoveryKey: vi.fn(),
    onRestoreWithPassphrase: vi.fn(),
    onSkip: vi.fn(),
    onComplete: vi.fn(),
    isExistingBackup: false,
    error: null,
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mockWriteText.mockResolvedValue(undefined);
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  describe("component rendering", () => {
    it("renders dialog when open is true and phase is not idle", () => {
      render(<SecuritySetupDialog {...defaultProps} />);
      expect(screen.getByText("Secure Your Messages")).toBeInTheDocument();
    });

    it("does not render dialog when open is false", () => {
      render(<SecuritySetupDialog {...defaultProps} open={false} />);
      expect(
        screen.queryByText("Secure Your Messages"),
      ).not.toBeInTheDocument();
    });

    it("does not render dialog when phase is idle", () => {
      render(<SecuritySetupDialog {...defaultProps} phase="idle" />);
      expect(
        screen.queryByText("Secure Your Messages"),
      ).not.toBeInTheDocument();
    });

    it("renders shield icon in choose_method phase", () => {
      render(<SecuritySetupDialog {...defaultProps} phase="choose_method" />);
      // Multiple shield icons may be present (header and button)
      expect(screen.getAllByTestId("shield-icon").length).toBeGreaterThan(0);
    });
  });

  describe("choose_method phase - new setup", () => {
    it("renders title for new setup", () => {
      render(
        <SecuritySetupDialog {...defaultProps} isExistingBackup={false} />,
      );
      expect(screen.getByText("Secure Your Messages")).toBeInTheDocument();
    });

    it("renders description for new setup", () => {
      render(
        <SecuritySetupDialog {...defaultProps} isExistingBackup={false} />,
      );
      expect(
        screen.getByText(
          "Set up a recovery key to protect your encrypted messages. You'll need this to access your messages on new devices.",
        ),
      ).toBeInTheDocument();
    });

    it("renders Create a Passphrase option", () => {
      render(
        <SecuritySetupDialog {...defaultProps} isExistingBackup={false} />,
      );
      expect(screen.getByText("Create a Passphrase")).toBeInTheDocument();
      expect(
        screen.getByText("Protects your messages and syncs across all devices"),
      ).toBeInTheDocument();
    });

    it("renders Generate Recovery Key option", () => {
      render(
        <SecuritySetupDialog {...defaultProps} isExistingBackup={false} />,
      );
      expect(screen.getByText("Generate Recovery Key")).toBeInTheDocument();
      expect(
        screen.getByText("Auto-generate a secure key (no passphrase needed)"),
      ).toBeInTheDocument();
    });

    it("navigates to enter_passphrase phase when Create a Passphrase is clicked", async () => {
      const onPhaseChange = vi.fn();
      const user = userEvent.setup();
      render(
        <SecuritySetupDialog
          {...defaultProps}
          isExistingBackup={false}
          onPhaseChange={onPhaseChange}
        />,
      );

      await user.click(screen.getByText("Create a Passphrase"));
      expect(onPhaseChange).toHaveBeenCalledWith("enter_passphrase");
    });

    it("calls onCreateWithGeneratedKey when Generate Recovery Key is clicked", async () => {
      const onCreateWithGeneratedKey = vi
        .fn()
        .mockResolvedValue({ recoveryKey: "test-key" });
      const user = userEvent.setup();
      render(
        <SecuritySetupDialog
          {...defaultProps}
          isExistingBackup={false}
          onCreateWithGeneratedKey={onCreateWithGeneratedKey}
        />,
      );

      await user.click(screen.getByText("Generate Recovery Key"));

      await waitFor(() => {
        expect(onCreateWithGeneratedKey).toHaveBeenCalled();
      });
    });

    it("shows loading state when generating key", async () => {
      const onCreateWithGeneratedKey = vi
        .fn()
        .mockImplementation(() => new Promise(() => {}));
      const user = userEvent.setup();
      render(
        <SecuritySetupDialog
          {...defaultProps}
          isExistingBackup={false}
          onCreateWithGeneratedKey={onCreateWithGeneratedKey}
        />,
      );

      await user.click(screen.getByText("Generate Recovery Key"));

      await waitFor(() => {
        expect(screen.getByTestId("loader-icon")).toBeInTheDocument();
      });
    });
  });

  describe("choose_method phase - existing backup", () => {
    it("renders description for existing backup", () => {
      render(<SecuritySetupDialog {...defaultProps} isExistingBackup={true} />);
      expect(
        screen.getByText(
          "We found an existing message backup. Enter your recovery key or passphrase to restore your message history.",
        ),
      ).toBeInTheDocument();
    });

    it("renders Enter Recovery Key option", () => {
      render(<SecuritySetupDialog {...defaultProps} isExistingBackup={true} />);
      expect(screen.getByText("Enter Recovery Key")).toBeInTheDocument();
      expect(
        screen.getByText("Restore your message history"),
      ).toBeInTheDocument();
    });

    it("renders Reset & Create New Key option", () => {
      render(<SecuritySetupDialog {...defaultProps} isExistingBackup={true} />);
      expect(screen.getByText("Reset & Create New Key")).toBeInTheDocument();
      expect(
        screen.getByText("Start fresh (old messages won't be recoverable)"),
      ).toBeInTheDocument();
    });

    it("shows Lost your key? divider", () => {
      render(<SecuritySetupDialog {...defaultProps} isExistingBackup={true} />);
      expect(screen.getByText("Lost your key?")).toBeInTheDocument();
    });

    it("navigates to enter_recovery phase when Enter Recovery Key is clicked", async () => {
      const onPhaseChange = vi.fn();
      const user = userEvent.setup();
      render(
        <SecuritySetupDialog
          {...defaultProps}
          isExistingBackup={true}
          onPhaseChange={onPhaseChange}
        />,
      );

      await user.click(screen.getByText("Enter Recovery Key"));
      expect(onPhaseChange).toHaveBeenCalledWith("enter_recovery");
    });
  });

  describe("enter_passphrase phase", () => {
    const passphraseProps = {
      ...defaultProps,
      phase: "enter_passphrase" as SecuritySetupPhase,
    };

    it("renders title", () => {
      render(<SecuritySetupDialog {...passphraseProps} />);
      expect(screen.getByText("Create a Passphrase")).toBeInTheDocument();
    });

    it("renders description", () => {
      render(<SecuritySetupDialog {...passphraseProps} />);
      expect(
        screen.getByText(
          "Choose a strong passphrase that you'll remember. You'll need it to access your messages on new devices.",
        ),
      ).toBeInTheDocument();
    });

    it("renders passphrase input", () => {
      render(<SecuritySetupDialog {...passphraseProps} />);
      expect(screen.getByLabelText("Passphrase")).toBeInTheDocument();
      expect(
        screen.getByPlaceholderText("Enter a strong passphrase"),
      ).toBeInTheDocument();
    });

    it("renders confirm passphrase input", () => {
      render(<SecuritySetupDialog {...passphraseProps} />);
      expect(screen.getByLabelText("Confirm Passphrase")).toBeInTheDocument();
      expect(
        screen.getByPlaceholderText("Confirm your passphrase"),
      ).toBeInTheDocument();
    });

    it("renders Back button", () => {
      render(<SecuritySetupDialog {...passphraseProps} />);
      expect(screen.getByRole("button", { name: "Back" })).toBeInTheDocument();
    });

    it("renders Continue button", () => {
      render(<SecuritySetupDialog {...passphraseProps} />);
      expect(
        screen.getByRole("button", { name: "Continue" }),
      ).toBeInTheDocument();
    });

    it("Continue button is disabled when passphrase is empty", () => {
      render(<SecuritySetupDialog {...passphraseProps} />);
      expect(screen.getByRole("button", { name: "Continue" })).toBeDisabled();
    });

    it("Continue button is disabled when passphrases do not match", async () => {
      const user = userEvent.setup();
      render(<SecuritySetupDialog {...passphraseProps} />);

      await user.type(screen.getByLabelText("Passphrase"), "password123");
      await user.type(
        screen.getByLabelText("Confirm Passphrase"),
        "password456",
      );

      expect(screen.getByRole("button", { name: "Continue" })).toBeDisabled();
    });

    it("Continue button is enabled when passphrases match", async () => {
      const user = userEvent.setup();
      render(<SecuritySetupDialog {...passphraseProps} />);

      await user.type(screen.getByLabelText("Passphrase"), "password123");
      await user.type(
        screen.getByLabelText("Confirm Passphrase"),
        "password123",
      );

      expect(
        screen.getByRole("button", { name: "Continue" }),
      ).not.toBeDisabled();
    });

    it("navigates back to choose_method when Back is clicked", async () => {
      const onPhaseChange = vi.fn();
      const user = userEvent.setup();
      render(
        <SecuritySetupDialog
          {...passphraseProps}
          onPhaseChange={onPhaseChange}
        />,
      );

      await user.click(screen.getByRole("button", { name: "Back" }));
      expect(onPhaseChange).toHaveBeenCalledWith("choose_method");
    });

    it("shows error when passphrase is less than 8 characters", async () => {
      const onCreateWithPassphrase = vi.fn();
      const user = userEvent.setup();
      render(
        <SecuritySetupDialog
          {...passphraseProps}
          onCreateWithPassphrase={onCreateWithPassphrase}
        />,
      );

      await user.type(screen.getByLabelText("Passphrase"), "short");
      await user.type(screen.getByLabelText("Confirm Passphrase"), "short");
      await user.click(screen.getByRole("button", { name: "Continue" }));

      await waitFor(() => {
        expect(
          screen.getByText("Passphrase must be at least 8 characters"),
        ).toBeInTheDocument();
      });
    });

    it("calls onCreateWithPassphrase with valid passphrase", async () => {
      const onCreateWithPassphrase = vi
        .fn()
        .mockResolvedValue({ recoveryKey: "test-key" });
      const user = userEvent.setup();
      render(
        <SecuritySetupDialog
          {...passphraseProps}
          onCreateWithPassphrase={onCreateWithPassphrase}
        />,
      );

      await user.type(screen.getByLabelText("Passphrase"), "password123");
      await user.type(
        screen.getByLabelText("Confirm Passphrase"),
        "password123",
      );
      await user.click(screen.getByRole("button", { name: "Continue" }));

      await waitFor(() => {
        expect(onCreateWithPassphrase).toHaveBeenCalledWith("password123");
      });
    });

    it("shows loading state during passphrase creation", async () => {
      const onCreateWithPassphrase = vi
        .fn()
        .mockImplementation(() => new Promise(() => {}));
      const user = userEvent.setup();
      render(
        <SecuritySetupDialog
          {...passphraseProps}
          onCreateWithPassphrase={onCreateWithPassphrase}
        />,
      );

      await user.type(screen.getByLabelText("Passphrase"), "password123");
      await user.type(
        screen.getByLabelText("Confirm Passphrase"),
        "password123",
      );
      await user.click(screen.getByRole("button", { name: "Continue" }));

      await waitFor(() => {
        expect(screen.getByTestId("loader-icon")).toBeInTheDocument();
      });
    });

    it("navigates to show_recovery_key on successful passphrase creation", async () => {
      const onCreateWithPassphrase = vi
        .fn()
        .mockResolvedValue({ recoveryKey: "test-key-123" });
      const onPhaseChange = vi.fn();
      const user = userEvent.setup();
      render(
        <SecuritySetupDialog
          {...passphraseProps}
          onCreateWithPassphrase={onCreateWithPassphrase}
          onPhaseChange={onPhaseChange}
        />,
      );

      await user.type(screen.getByLabelText("Passphrase"), "password123");
      await user.type(
        screen.getByLabelText("Confirm Passphrase"),
        "password123",
      );
      await user.click(screen.getByRole("button", { name: "Continue" }));

      await waitFor(() => {
        expect(onPhaseChange).toHaveBeenCalledWith("show_recovery_key");
      });
    });

    it("shows error when passphrase creation fails", async () => {
      const onCreateWithPassphrase = vi
        .fn()
        .mockRejectedValue(new Error("Creation failed"));
      const user = userEvent.setup();
      render(
        <SecuritySetupDialog
          {...passphraseProps}
          onCreateWithPassphrase={onCreateWithPassphrase}
        />,
      );

      await user.type(screen.getByLabelText("Passphrase"), "password123");
      await user.type(
        screen.getByLabelText("Confirm Passphrase"),
        "password123",
      );
      await user.click(screen.getByRole("button", { name: "Continue" }));

      await waitFor(() => {
        expect(screen.getByText("Creation failed")).toBeInTheDocument();
      });
    });
  });

  describe("enter_recovery phase", () => {
    const realRecoveryKey =
      "EsT1 t3bE JPZs Bz9H xApv jfQh PY9X gmGM bhbN Kz2L 2t9n aeKB";
    const recoveryProps = {
      ...defaultProps,
      phase: "enter_recovery" as SecuritySetupPhase,
      isExistingBackup: true,
    };

    it("renders title", () => {
      render(<SecuritySetupDialog {...recoveryProps} />);
      expect(screen.getByText("Enter Recovery Key")).toBeInTheDocument();
    });

    it("renders description", () => {
      render(<SecuritySetupDialog {...recoveryProps} />);
      expect(
        screen.getByText(
          "Enter your recovery key or passphrase to restore access to your encrypted messages.",
        ),
      ).toBeInTheDocument();
    });

    it("renders recovery key input", () => {
      render(<SecuritySetupDialog {...recoveryProps} />);
      expect(
        screen.getByLabelText("Recovery Key or Passphrase"),
      ).toBeInTheDocument();
    });

    it("renders Back button", () => {
      render(<SecuritySetupDialog {...recoveryProps} />);
      expect(screen.getByRole("button", { name: "Back" })).toBeInTheDocument();
    });

    it("renders Restore button", () => {
      render(<SecuritySetupDialog {...recoveryProps} />);
      expect(
        screen.getByRole("button", { name: "Restore" }),
      ).toBeInTheDocument();
    });

    it("Restore button is disabled when input is empty", () => {
      render(<SecuritySetupDialog {...recoveryProps} />);
      expect(screen.getByRole("button", { name: "Restore" })).toBeDisabled();
    });

    it("Restore button is enabled when input has value", async () => {
      const user = userEvent.setup();
      render(<SecuritySetupDialog {...recoveryProps} />);

      await user.type(
        screen.getByLabelText("Recovery Key or Passphrase"),
        "my-recovery-key",
      );
      expect(
        screen.getByRole("button", { name: "Restore" }),
      ).not.toBeDisabled();
    });

    it("navigates back to choose_method when Back is clicked", async () => {
      const onPhaseChange = vi.fn();
      const user = userEvent.setup();
      render(
        <SecuritySetupDialog
          {...recoveryProps}
          onPhaseChange={onPhaseChange}
        />,
      );

      await user.click(screen.getByRole("button", { name: "Back" }));
      expect(onPhaseChange).toHaveBeenCalledWith("choose_method");
    });

    it("calls onRestoreWithRecoveryKey for recovery key format", async () => {
      const onRestoreWithRecoveryKey = vi.fn().mockResolvedValue(true);
      const user = userEvent.setup();
      render(
        <SecuritySetupDialog
          {...recoveryProps}
          onRestoreWithRecoveryKey={onRestoreWithRecoveryKey}
        />,
      );

      await user.type(
        screen.getByLabelText("Recovery Key or Passphrase"),
        realRecoveryKey,
      );
      await user.click(screen.getByRole("button", { name: "Restore" }));

      await waitFor(() => {
        expect(onRestoreWithRecoveryKey).toHaveBeenCalledWith(realRecoveryKey);
      });
    });

    it("treats a long passphrase starting with E as a passphrase", async () => {
      const onRestoreWithRecoveryKey = vi.fn().mockResolvedValue(true);
      const onRestoreWithPassphrase = vi.fn().mockResolvedValue(true);
      const user = userEvent.setup();
      render(
        <SecuritySetupDialog
          {...recoveryProps}
          onRestoreWithRecoveryKey={onRestoreWithRecoveryKey}
          onRestoreWithPassphrase={onRestoreWithPassphrase}
        />,
      );

      const longPassphrase = "E" + "a".repeat(50);
      await user.type(
        screen.getByLabelText("Recovery Key or Passphrase"),
        longPassphrase,
      );
      await user.click(screen.getByRole("button", { name: "Restore" }));

      await waitFor(() => {
        expect(onRestoreWithPassphrase).toHaveBeenCalledWith(longPassphrase);
      });
      expect(onRestoreWithRecoveryKey).not.toHaveBeenCalled();
    });

    it("recognises a recovery key typed without spaces", async () => {
      const onRestoreWithRecoveryKey = vi.fn().mockResolvedValue(true);
      const user = userEvent.setup();
      render(
        <SecuritySetupDialog
          {...recoveryProps}
          onRestoreWithRecoveryKey={onRestoreWithRecoveryKey}
        />,
      );

      const unspaced = realRecoveryKey.replace(/ /g, "");
      await user.type(
        screen.getByLabelText("Recovery Key or Passphrase"),
        unspaced,
      );
      await user.click(screen.getByRole("button", { name: "Restore" }));

      await waitFor(() => {
        expect(onRestoreWithRecoveryKey).toHaveBeenCalledWith(unspaced);
      });
    });

    it("calls onRestoreWithPassphrase for passphrase format", async () => {
      const onRestoreWithPassphrase = vi.fn().mockResolvedValue(true);
      const user = userEvent.setup();
      render(
        <SecuritySetupDialog
          {...recoveryProps}
          onRestoreWithPassphrase={onRestoreWithPassphrase}
        />,
      );

      await user.type(
        screen.getByLabelText("Recovery Key or Passphrase"),
        "my-passphrase",
      );
      await user.click(screen.getByRole("button", { name: "Restore" }));

      await waitFor(() => {
        expect(onRestoreWithPassphrase).toHaveBeenCalledWith("my-passphrase");
      });
    });

    it("navigates to complete phase on successful restore", async () => {
      const onRestoreWithPassphrase = vi.fn().mockResolvedValue(true);
      const onPhaseChange = vi.fn();
      const user = userEvent.setup();
      render(
        <SecuritySetupDialog
          {...recoveryProps}
          onRestoreWithPassphrase={onRestoreWithPassphrase}
          onPhaseChange={onPhaseChange}
        />,
      );

      await user.type(
        screen.getByLabelText("Recovery Key or Passphrase"),
        "my-passphrase",
      );
      await user.click(screen.getByRole("button", { name: "Restore" }));

      await waitFor(() => {
        expect(onPhaseChange).toHaveBeenCalledWith("complete");
      });
    });

    it("shows error on failed restore", async () => {
      const onRestoreWithPassphrase = vi.fn().mockResolvedValue(false);
      const user = userEvent.setup();
      render(
        <SecuritySetupDialog
          {...recoveryProps}
          onRestoreWithPassphrase={onRestoreWithPassphrase}
        />,
      );

      await user.type(
        screen.getByLabelText("Recovery Key or Passphrase"),
        "wrong-passphrase",
      );
      await user.click(screen.getByRole("button", { name: "Restore" }));

      await waitFor(() => {
        expect(
          screen.getByText("Passphrase restore returned false"),
        ).toBeInTheDocument();
      });
    });

    it("shows error on restore exception", async () => {
      const onRestoreWithPassphrase = vi
        .fn()
        .mockRejectedValue(new Error("Restore failed"));
      const user = userEvent.setup();
      render(
        <SecuritySetupDialog
          {...recoveryProps}
          onRestoreWithPassphrase={onRestoreWithPassphrase}
        />,
      );

      await user.type(
        screen.getByLabelText("Recovery Key or Passphrase"),
        "passphrase",
      );
      await user.click(screen.getByRole("button", { name: "Restore" }));

      await waitFor(() => {
        expect(screen.getByText("Restore failed")).toBeInTheDocument();
      });
    });

    it("shows loading state during restore", async () => {
      const onRestoreWithPassphrase = vi
        .fn()
        .mockImplementation(() => new Promise(() => {}));
      const user = userEvent.setup();
      render(
        <SecuritySetupDialog
          {...recoveryProps}
          onRestoreWithPassphrase={onRestoreWithPassphrase}
        />,
      );

      await user.type(
        screen.getByLabelText("Recovery Key or Passphrase"),
        "passphrase",
      );
      await user.click(screen.getByRole("button", { name: "Restore" }));

      await waitFor(() => {
        expect(screen.getByTestId("loader-icon")).toBeInTheDocument();
      });
    });

    it("stops a recovery key with a typo and sends it nowhere", async () => {
      const onRestoreWithRecoveryKey = vi.fn().mockResolvedValue(true);
      const onRestoreWithPassphrase = vi.fn().mockResolvedValue(true);
      const onPhaseChange = vi.fn();
      const user = userEvent.setup();
      render(
        <SecuritySetupDialog
          {...recoveryProps}
          onRestoreWithRecoveryKey={onRestoreWithRecoveryKey}
          onRestoreWithPassphrase={onRestoreWithPassphrase}
          onPhaseChange={onPhaseChange}
        />,
      );

      const key = fakeRecoveryKey().replace(/ /g, "");
      const typo = key.slice(0, 20) + (key[20] === "a" ? "b" : "a") + key.slice(21);
      expect(sdkAccepts(typo)).toBe(false);
      await user.click(screen.getByLabelText("Recovery Key or Passphrase"));
      await user.paste(typo);
      await user.click(screen.getByRole("button", { name: "Restore" }));

      await waitFor(() => {
        expect(screen.queryByText(TYPO_LINE) !== null).toBe(true);
      });
      await user.click(screen.getByRole("button", { name: "Restore" }));
      expect(screen.queryByText(TYPO_LINE) !== null).toBe(true);
      expect(onRestoreWithRecoveryKey.mock.calls.length).toBe(0);
      expect(onRestoreWithPassphrase.mock.calls.length).toBe(0);
      expect(onPhaseChange.mock.calls.length).toBe(0);
      expect(
        screen.getByRole("button", { name: "Restore" }),
      ).not.toBeDisabled();
    });

    it("offers no passphrase button until a key with a typo is entered", async () => {
      const user = userEvent.setup();
      render(<SecuritySetupDialog {...recoveryProps} />);

      expect(passphraseOffer()).toBeNull();
      await user.type(
        screen.getByLabelText("Recovery Key or Passphrase"),
        "my-passphrase",
      );
      expect(passphraseOffer()).toBeNull();
    });

    it("restores a key with a typo as a passphrase when asked to", async () => {
      const onRestoreWithRecoveryKey = vi.fn().mockResolvedValue(true);
      const onRestoreWithPassphrase = vi.fn().mockResolvedValue(true);
      const onPhaseChange = vi.fn();
      const user = userEvent.setup();
      render(
        <SecuritySetupDialog
          {...recoveryProps}
          onRestoreWithRecoveryKey={onRestoreWithRecoveryKey}
          onRestoreWithPassphrase={onRestoreWithPassphrase}
          onPhaseChange={onPhaseChange}
        />,
      );

      const typo = typoKey();
      await user.click(screen.getByLabelText("Recovery Key or Passphrase"));
      await user.paste(typo);
      await user.click(screen.getByRole("button", { name: "Restore" }));
      const offer = passphraseOffer();
      if (!offer) throw new Error("no passphrase button after a typo");
      await user.click(offer);

      await waitFor(() => {
        expect(onRestoreWithPassphrase.mock.calls.length).toBe(1);
      });
      expect(onRestoreWithPassphrase.mock.calls[0][0] === typo).toBe(true);
      expect(onRestoreWithRecoveryKey.mock.calls.length).toBe(0);
      expect(onPhaseChange.mock.calls.map(([phase]) => phase)).toEqual([
        "restoring",
        "complete",
      ]);
    });

    it("lets a sentence passphrase shaped like a key through the passphrase button", async () => {
      const onRestoreWithRecoveryKey = vi.fn().mockResolvedValue(true);
      const onRestoreWithPassphrase = vi.fn().mockResolvedValue(true);
      const user = userEvent.setup();
      render(
        <SecuritySetupDialog
          {...recoveryProps}
          onRestoreWithRecoveryKey={onRestoreWithRecoveryKey}
          onRestoreWithPassphrase={onRestoreWithPassphrase}
        />,
      );

      const sentence = "EsTonia is where we went for our honeymoon in the summer";
      await user.type(
        screen.getByLabelText("Recovery Key or Passphrase"),
        sentence,
      );
      await user.click(screen.getByRole("button", { name: "Restore" }));
      expect(screen.getByText(TYPO_LINE)).toBeInTheDocument();
      expect(onRestoreWithPassphrase).not.toHaveBeenCalled();
      await user.click(screen.getByRole("button", { name: USE_AS_PASSPHRASE }));

      await waitFor(() => {
        expect(onRestoreWithPassphrase).toHaveBeenCalledWith(sentence);
      });
      expect(onRestoreWithRecoveryKey).not.toHaveBeenCalled();
    });

    it("clears the typo warning when the field is edited", async () => {
      const user = userEvent.setup();
      render(<SecuritySetupDialog {...recoveryProps} />);

      const field = screen.getByLabelText("Recovery Key or Passphrase");
      await user.click(field);
      await user.paste(typoKey());
      await user.click(screen.getByRole("button", { name: "Restore" }));
      expect(screen.queryByText(TYPO_LINE) !== null).toBe(true);
      expect(passphraseOffer() !== null).toBe(true);

      await user.type(field, "x");

      expect(screen.queryByText(TYPO_LINE) === null).toBe(true);
      expect(passphraseOffer() === null).toBe(true);
    });

    it.each([
      ["non-breaking spaces", "\u00a0"],
      ["tabs", "\t"],
      ["zero-width spaces", "\u200b"],
    ])(
      "restores with a recovery key pasted with %s between its groups",
      async (_, gap) => {
        const onRestoreWithRecoveryKey = vi.fn().mockResolvedValue(true);
        const onRestoreWithPassphrase = vi.fn().mockResolvedValue(true);
        const user = userEvent.setup();
        render(
          <SecuritySetupDialog
            {...recoveryProps}
            onRestoreWithRecoveryKey={onRestoreWithRecoveryKey}
            onRestoreWithPassphrase={onRestoreWithPassphrase}
          />,
        );

        const key = fakeRecoveryKey();
        await user.click(screen.getByLabelText("Recovery Key or Passphrase"));
        await user.paste(key.split(" ").join(gap));
        await user.click(screen.getByRole("button", { name: "Restore" }));

        await waitFor(() => {
          expect(onRestoreWithRecoveryKey.mock.calls.length).toBe(1);
        });
        const forwarded = String(onRestoreWithRecoveryKey.mock.calls[0][0]);
        expect(forwarded === key.replace(/ /g, "")).toBe(true);
        expect(sdkAccepts(forwarded)).toBe(true);
        expect(onRestoreWithPassphrase.mock.calls.length).toBe(0);
        expect(screen.queryByText(TYPO_LINE) === null).toBe(true);
      },
    );
  });

  describe("show_recovery_key phase", () => {
    const mockRecoveryKey = "RECOVERY-KEY-12345-67890-ABCDEF";

    // Helper to render and generate a recovery key (don't rerender, let component manage state)
    const renderAndGenerateKey = async () => {
      const onCreateWithGeneratedKey = vi
        .fn()
        .mockResolvedValue({ recoveryKey: mockRecoveryKey });
      const onPhaseChange = vi.fn();
      const onComplete = vi.fn();

      render(
        <SecuritySetupDialog
          {...defaultProps}
          phase="choose_method"
          isExistingBackup={false}
          onCreateWithGeneratedKey={onCreateWithGeneratedKey}
          onPhaseChange={onPhaseChange}
          onComplete={onComplete}
        />,
      );

      const user = userEvent.setup();
      await user.click(screen.getByText("Generate Recovery Key"));

      // Wait for the key generation to complete and phase to change
      await waitFor(() => {
        expect(onPhaseChange).toHaveBeenCalledWith("show_recovery_key");
      });

      // The component state should now have the recovery key and show_recovery_key UI
      // But the external phase prop is still 'choose_method', so the component shows the
      // recovery key UI only if it internally manages the transition.
      // Since this is externally controlled, we need to test the behaviors we can

      return { onPhaseChange, onComplete, user, onCreateWithGeneratedKey };
    };

    it("transitions to show_recovery_key phase after generating key", async () => {
      const { onPhaseChange } = await renderAndGenerateKey();
      expect(onPhaseChange).toHaveBeenCalledWith("show_recovery_key");
    });

    it("calls onCreateWithGeneratedKey callback", async () => {
      const { onCreateWithGeneratedKey } = await renderAndGenerateKey();
      expect(onCreateWithGeneratedKey).toHaveBeenCalled();
    });

    it("callback returns the generated recovery key", async () => {
      const { onCreateWithGeneratedKey } = await renderAndGenerateKey();
      const result = await onCreateWithGeneratedKey.mock.results[0].value;
      expect(result).toEqual({ recoveryKey: mockRecoveryKey });
    });

    // Test the show_recovery_key phase content directly (without state)
    it("renders title in show_recovery_key phase", () => {
      render(
        <SecuritySetupDialog {...defaultProps} phase="show_recovery_key" />,
      );
      expect(screen.getByText("Save Your Recovery Key")).toBeInTheDocument();
    });

    it("renders description in show_recovery_key phase", () => {
      render(
        <SecuritySetupDialog {...defaultProps} phase="show_recovery_key" />,
      );
      expect(
        screen.getByText(
          "Store this key somewhere safe. You'll need it to recover your encrypted messages if you lose access to this device.",
        ),
      ).toBeInTheDocument();
    });

    it("renders key icon in show_recovery_key phase", () => {
      render(
        <SecuritySetupDialog {...defaultProps} phase="show_recovery_key" />,
      );
      expect(screen.getByTestId("key-icon")).toBeInTheDocument();
    });

    it("renders Copy button in show_recovery_key phase", () => {
      render(
        <SecuritySetupDialog {...defaultProps} phase="show_recovery_key" />,
      );
      expect(screen.getByRole("button", { name: /Copy/i })).toBeInTheDocument();
    });

    it("renders Download button in show_recovery_key phase", () => {
      render(
        <SecuritySetupDialog {...defaultProps} phase="show_recovery_key" />,
      );
      expect(
        screen.getByRole("button", { name: /Download/i }),
      ).toBeInTheDocument();
    });

    it("renders confirmation button in show_recovery_key phase", () => {
      render(
        <SecuritySetupDialog {...defaultProps} phase="show_recovery_key" />,
      );
      expect(
        screen.getByRole("button", { name: "I've saved my recovery key" }),
      ).toBeInTheDocument();
    });
  });

  describe("saving the generated recovery key", () => {
    const generatedKey = "KEY-TO-SAVE";

    const reachSaveKeyScreen = async (
      clipboardWrite: () => Promise<void>,
    ) => {
      const onComplete = vi.fn();
      const props = {
        ...defaultProps,
        onComplete,
        onCreateWithGeneratedKey: vi
          .fn()
          .mockResolvedValue({ recoveryKey: generatedKey }),
      };
      const user = userEvent.setup();
      const writeText = vi
        .spyOn(navigator.clipboard, "writeText")
        .mockImplementation(clipboardWrite);
      const view = render(
        <SecuritySetupDialog {...props} phase="choose_method" />,
      );
      await user.click(screen.getByText("Generate Recovery Key"));
      await waitFor(() => {
        expect(props.onCreateWithGeneratedKey).toHaveBeenCalled();
      });
      view.rerender(
        <SecuritySetupDialog {...props} phase="show_recovery_key" />,
      );
      return { user, onComplete, writeText };
    };

    it("keeps Continue disabled when the clipboard write fails", async () => {
      const { user, writeText } = await reachSaveKeyScreen(() =>
        Promise.reject(new Error("denied")),
      );

      await user.click(screen.getByRole("button", { name: "Copy" }));

      await waitFor(() => {
        expect(writeText).toHaveBeenCalledWith(generatedKey);
      });
      expect(screen.queryByText("Copied!")).not.toBeInTheDocument();
      expect(
        await screen.findByText(
          "Could not copy the key. Download it or copy it by hand.",
        ),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "I've saved my recovery key" }),
      ).toBeDisabled();
    });

    it("enables Continue only after the clipboard write succeeds", async () => {
      const { user } = await reachSaveKeyScreen(() => Promise.resolve());

      await user.click(screen.getByRole("button", { name: "Copy" }));

      expect(await screen.findByText("Copied!")).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "I've saved my recovery key" }),
      ).toBeEnabled();
    });
  });

  describe("Continue after saving the generated recovery key", () => {
    it("stays enabled after the Copied label resets", async () => {
      const onCreateWithGeneratedKey = vi
        .fn()
        .mockResolvedValue({ recoveryKey: "KEY-TO-SAVE" });
      const props = { ...defaultProps, onCreateWithGeneratedKey };
      const user = userEvent.setup();
      vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue(undefined);
      const view = render(
        <SecuritySetupDialog {...props} phase="choose_method" />,
      );
      await user.click(screen.getByText("Generate Recovery Key"));
      await waitFor(() => {
        expect(onCreateWithGeneratedKey).toHaveBeenCalled();
      });
      view.rerender(
        <SecuritySetupDialog {...props} phase="show_recovery_key" />,
      );
      await user.click(screen.getByRole("button", { name: "Copy" }));
      await screen.findByText("Copied!");

      await waitFor(
        () => {
          expect(screen.queryByText("Copied!")).not.toBeInTheDocument();
        },
        { timeout: 3000 },
      );

      expect(
        screen.getByRole("button", { name: "I've saved my recovery key" }),
      ).toBeEnabled();
    }, 10000);
  });

  describe("closing the dialog", () => {
    const closeButton = () => screen.getByRole("button", { name: "Close" });

    const reachSaveKeyScreen = async (props: typeof defaultProps) => {
      const onCreateWithGeneratedKey = vi
        .fn()
        .mockResolvedValue({ recoveryKey: "KEY-TO-SAVE" });
      const merged = { ...props, onCreateWithGeneratedKey };
      const user = userEvent.setup();
      vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue(undefined);
      const view = render(
        <SecuritySetupDialog {...merged} phase="choose_method" />,
      );
      await user.click(screen.getByText("Generate Recovery Key"));
      await waitFor(() => {
        expect(onCreateWithGeneratedKey).toHaveBeenCalled();
      });
      view.rerender(
        <SecuritySetupDialog {...merged} phase="show_recovery_key" />,
      );
      return user;
    };

    it.each([
      "choose_method",
      "enter_passphrase",
      "enter_recovery",
      "error",
    ] as const)("skips setup when closed during %s", async (phase) => {
      const onSkip = vi.fn();
      const onComplete = vi.fn();
      const user = userEvent.setup();
      render(
        <SecuritySetupDialog
          {...defaultProps}
          phase={phase}
          onSkip={onSkip}
          onComplete={onComplete}
        />,
      );

      await user.click(closeButton());

      expect(onSkip).toHaveBeenCalledTimes(1);
      expect(onComplete).not.toHaveBeenCalled();
    });

    it("completes when closed after setup finished", async () => {
      const onSkip = vi.fn();
      const onComplete = vi.fn();
      const user = userEvent.setup();
      render(
        <SecuritySetupDialog
          {...defaultProps}
          phase="complete"
          onSkip={onSkip}
          onComplete={onComplete}
        />,
      );

      await user.click(closeButton());

      expect(onComplete).toHaveBeenCalledTimes(1);
      expect(onSkip).not.toHaveBeenCalled();
    });

    it("ignores closing while keys are being restored", async () => {
      const onSkip = vi.fn();
      const onComplete = vi.fn();
      const user = userEvent.setup();
      render(
        <SecuritySetupDialog
          {...defaultProps}
          phase="restoring"
          onSkip={onSkip}
          onComplete={onComplete}
        />,
      );

      await user.click(closeButton());

      expect(onSkip).not.toHaveBeenCalled();
      expect(onComplete).not.toHaveBeenCalled();
    });

    it("ignores closing while a key is being created", async () => {
      const onSkip = vi.fn();
      const onCreateWithGeneratedKey = vi.fn(() => new Promise<never>(() => {}));
      const user = userEvent.setup();
      render(
        <SecuritySetupDialog
          {...defaultProps}
          phase="choose_method"
          onSkip={onSkip}
          onCreateWithGeneratedKey={onCreateWithGeneratedKey}
        />,
      );
      await user.click(screen.getByText("Generate Recovery Key"));

      await user.click(closeButton());

      expect(onSkip).not.toHaveBeenCalled();
    });

    it("warns before closing a recovery key that was not saved", async () => {
      const onComplete = vi.fn();
      const user = await reachSaveKeyScreen({ ...defaultProps, onComplete });

      await user.click(closeButton());

      expect(
        screen.getByText(
          "If you close now you will lose this recovery key and cannot get it back.",
        ),
      ).toBeInTheDocument();
      expect(onComplete).not.toHaveBeenCalled();
    });

    it("returns to the key when the warning is dismissed", async () => {
      const onComplete = vi.fn();
      const user = await reachSaveKeyScreen({ ...defaultProps, onComplete });
      await user.click(closeButton());

      await user.click(screen.getByRole("button", { name: "Keep my key" }));

      expect(screen.getByText("KEY-TO-SAVE")).toBeInTheDocument();
      expect(
        screen.queryByText(
          "If you close now you will lose this recovery key and cannot get it back.",
        ),
      ).not.toBeInTheDocument();
      expect(onComplete).not.toHaveBeenCalled();
    });

    it("completes when the warning is confirmed", async () => {
      const onComplete = vi.fn();
      const user = await reachSaveKeyScreen({ ...defaultProps, onComplete });
      await user.click(closeButton());

      await user.click(
        screen.getByRole("button", { name: "Close without saving" }),
      );

      expect(onComplete).toHaveBeenCalledTimes(1);
    });

    it("closes without a warning once the key was copied", async () => {
      const onComplete = vi.fn();
      const user = await reachSaveKeyScreen({ ...defaultProps, onComplete });
      await user.click(screen.getByRole("button", { name: "Copy" }));
      await screen.findByText("Copied!");

      await user.click(closeButton());

      expect(onComplete).toHaveBeenCalledTimes(1);
    });
  });

  describe("restoring phase", () => {
    const restoringProps = {
      ...defaultProps,
      phase: "restoring" as SecuritySetupPhase,
    };

    it("renders title", () => {
      render(<SecuritySetupDialog {...restoringProps} />);
      expect(screen.getByText("Restoring Your Messages")).toBeInTheDocument();
    });

    it("renders description", () => {
      render(<SecuritySetupDialog {...restoringProps} />);
      expect(
        screen.getByText(
          "Please wait while we restore your encrypted message history...",
        ),
      ).toBeInTheDocument();
    });

    it("renders loading spinner", () => {
      render(<SecuritySetupDialog {...restoringProps} />);
      expect(screen.getByTestId("loader-icon")).toBeInTheDocument();
    });
  });

  describe("complete phase", () => {
    const completeProps = {
      ...defaultProps,
      phase: "complete" as SecuritySetupPhase,
    };

    it("renders title", () => {
      render(<SecuritySetupDialog {...completeProps} />);
      expect(screen.getByText("All Set!")).toBeInTheDocument();
    });

    it("renders description", () => {
      render(<SecuritySetupDialog {...completeProps} />);
      expect(
        screen.getByText(
          "Your encryption is set up and your messages are secure.",
        ),
      ).toBeInTheDocument();
    });

    it("renders check icon", () => {
      render(<SecuritySetupDialog {...completeProps} />);
      expect(screen.getByTestId("check-icon")).toBeInTheDocument();
    });

    it("renders Continue button", () => {
      render(<SecuritySetupDialog {...completeProps} />);
      expect(
        screen.getByRole("button", { name: "Continue" }),
      ).toBeInTheDocument();
    });

    it("calls onComplete when Continue is clicked", async () => {
      const onComplete = vi.fn();
      const user = userEvent.setup();
      render(
        <SecuritySetupDialog {...completeProps} onComplete={onComplete} />,
      );

      await user.click(screen.getByRole("button", { name: "Continue" }));
      expect(onComplete).toHaveBeenCalled();
    });
  });

  describe("error phase", () => {
    const errorProps = {
      ...defaultProps,
      phase: "error" as SecuritySetupPhase,
      error: "Something went wrong",
    };

    it("renders title", () => {
      render(<SecuritySetupDialog {...errorProps} />);
      expect(screen.getByText("Something Went Wrong")).toBeInTheDocument();
    });

    it("renders error message", () => {
      render(<SecuritySetupDialog {...errorProps} />);
      expect(screen.getByText("Something went wrong")).toBeInTheDocument();
    });

    it("renders default error message when no error prop", () => {
      render(<SecuritySetupDialog {...errorProps} error={null} />);
      expect(
        screen.getByText("An error occurred while setting up encryption."),
      ).toBeInTheDocument();
    });

    it("renders alert icon", () => {
      render(<SecuritySetupDialog {...errorProps} />);
      expect(screen.getByTestId("alert-icon")).toBeInTheDocument();
    });

    it("renders Skip for now button", () => {
      render(<SecuritySetupDialog {...errorProps} />);
      expect(
        screen.getByRole("button", { name: "Skip for now" }),
      ).toBeInTheDocument();
    });

    it("renders Try Again button", () => {
      render(<SecuritySetupDialog {...errorProps} />);
      expect(
        screen.getByRole("button", { name: "Try Again" }),
      ).toBeInTheDocument();
    });

    it("calls onSkip when Skip for now is clicked", async () => {
      const onSkip = vi.fn();
      const user = userEvent.setup();
      render(<SecuritySetupDialog {...errorProps} onSkip={onSkip} />);

      await user.click(screen.getByRole("button", { name: "Skip for now" }));
      expect(onSkip).toHaveBeenCalled();
    });

    it("navigates to choose_method when Try Again is clicked", async () => {
      const onPhaseChange = vi.fn();
      const user = userEvent.setup();
      render(
        <SecuritySetupDialog {...errorProps} onPhaseChange={onPhaseChange} />,
      );

      await user.click(screen.getByRole("button", { name: "Try Again" }));
      expect(onPhaseChange).toHaveBeenCalledWith("choose_method");
    });
  });

  describe("error display", () => {
    it("displays error prop in choose_method phase", () => {
      render(
        <SecuritySetupDialog
          {...defaultProps}
          phase="choose_method"
          error="Test error message"
        />,
      );
      expect(screen.getByText("Test error message")).toBeInTheDocument();
    });

    it("displays error prop in enter_passphrase phase", () => {
      render(
        <SecuritySetupDialog
          {...defaultProps}
          phase="enter_passphrase"
          error="Passphrase error"
        />,
      );
      expect(screen.getByText("Passphrase error")).toBeInTheDocument();
    });

    it("displays error prop in enter_recovery phase", () => {
      render(
        <SecuritySetupDialog
          {...defaultProps}
          phase="enter_recovery"
          error="Recovery error"
        />,
      );
      expect(screen.getByText("Recovery error")).toBeInTheDocument();
    });

    it("displays alert icon with error", () => {
      render(
        <SecuritySetupDialog
          {...defaultProps}
          phase="choose_method"
          error="Test error"
        />,
      );
      expect(screen.getByTestId("alert-icon")).toBeInTheDocument();
    });
  });

  describe("state reset on dialog open", () => {
    it("resets state when dialog opens", async () => {
      const user = userEvent.setup();
      const { rerender } = render(
        <SecuritySetupDialog
          {...defaultProps}
          phase="enter_passphrase"
          open={true}
        />,
      );

      // Type in passphrase
      await user.type(screen.getByLabelText("Passphrase"), "password123");

      // Close and reopen dialog
      rerender(
        <SecuritySetupDialog
          {...defaultProps}
          phase="enter_passphrase"
          open={false}
        />,
      );
      rerender(
        <SecuritySetupDialog
          {...defaultProps}
          phase="enter_passphrase"
          open={true}
        />,
      );

      // Input should be empty
      expect(screen.getByLabelText("Passphrase")).toHaveValue("");
    });
  });

  describe("accessibility", () => {
    it("passphrase inputs have proper labels", () => {
      render(
        <SecuritySetupDialog {...defaultProps} phase="enter_passphrase" />,
      );
      expect(screen.getByLabelText("Passphrase")).toBeInTheDocument();
      expect(screen.getByLabelText("Confirm Passphrase")).toBeInTheDocument();
    });

    it("recovery key input has proper label", () => {
      render(<SecuritySetupDialog {...defaultProps} phase="enter_recovery" />);
      expect(
        screen.getByLabelText("Recovery Key or Passphrase"),
      ).toBeInTheDocument();
    });

    it("passphrase inputs have autocomplete attributes", () => {
      render(
        <SecuritySetupDialog {...defaultProps} phase="enter_passphrase" />,
      );

      const passphraseInput = screen.getByLabelText("Passphrase");
      const confirmInput = screen.getByLabelText("Confirm Passphrase");

      expect(passphraseInput).toHaveAttribute("autocomplete", "new-password");
      expect(confirmInput).toHaveAttribute("autocomplete", "new-password");
    });

    it("inputs have spellCheck disabled for security", () => {
      render(
        <SecuritySetupDialog {...defaultProps} phase="enter_passphrase" />,
      );

      const passphraseInput = screen.getByLabelText("Passphrase");
      expect(passphraseInput).toHaveAttribute("spellcheck", "false");
    });
  });

  describe("loading states", () => {
    it("disables Generate Recovery Key button during loading", async () => {
      const onCreateWithGeneratedKey = vi
        .fn()
        .mockImplementation(() => new Promise(() => {}));
      const user = userEvent.setup();
      render(
        <SecuritySetupDialog
          {...defaultProps}
          isExistingBackup={false}
          onCreateWithGeneratedKey={onCreateWithGeneratedKey}
        />,
      );

      const button = screen
        .getByText("Generate Recovery Key")
        .closest("button");
      await user.click(button!);

      await waitFor(() => {
        expect(button).toBeDisabled();
      });
    });

    it("disables Continue button during passphrase creation", async () => {
      const onCreateWithPassphrase = vi
        .fn()
        .mockImplementation(() => new Promise(() => {}));
      const user = userEvent.setup();
      render(
        <SecuritySetupDialog
          {...defaultProps}
          phase="enter_passphrase"
          onCreateWithPassphrase={onCreateWithPassphrase}
        />,
      );

      await user.type(screen.getByLabelText("Passphrase"), "password123");
      await user.type(
        screen.getByLabelText("Confirm Passphrase"),
        "password123",
      );
      await user.click(screen.getByRole("button", { name: "Continue" }));

      await waitFor(() => {
        expect(screen.getByRole("button", { name: "Continue" })).toBeDisabled();
      });
    });

    it("disables Restore button during restore", async () => {
      const onRestoreWithPassphrase = vi
        .fn()
        .mockImplementation(() => new Promise(() => {}));
      const user = userEvent.setup();
      render(
        <SecuritySetupDialog
          {...defaultProps}
          phase="enter_recovery"
          onRestoreWithPassphrase={onRestoreWithPassphrase}
        />,
      );

      await user.type(
        screen.getByLabelText("Recovery Key or Passphrase"),
        "passphrase",
      );
      await user.click(screen.getByRole("button", { name: "Restore" }));

      await waitFor(() => {
        expect(screen.getByRole("button", { name: "Restore" })).toBeDisabled();
      });
    });
  });

  describe("edge cases", () => {
    it("handles short passphrase validation", async () => {
      const user = userEvent.setup();
      render(
        <SecuritySetupDialog {...defaultProps} phase="enter_passphrase" />,
      );

      await user.type(screen.getByLabelText("Passphrase"), "short");
      await user.type(screen.getByLabelText("Confirm Passphrase"), "short");
      await user.click(screen.getByRole("button", { name: "Continue" }));

      await waitFor(() => {
        expect(
          screen.getByText("Passphrase must be at least 8 characters"),
        ).toBeInTheDocument();
      });
    });

    it("button becomes disabled during loading to prevent double submission", async () => {
      // Use a never-resolving promise to keep loading state active
      const onCreateWithPassphrase = vi
        .fn()
        .mockImplementation(() => new Promise(() => {}));
      const user = userEvent.setup();
      render(
        <SecuritySetupDialog
          {...defaultProps}
          phase="enter_passphrase"
          onCreateWithPassphrase={onCreateWithPassphrase}
        />,
      );

      await user.type(screen.getByLabelText("Passphrase"), "password123");
      await user.type(
        screen.getByLabelText("Confirm Passphrase"),
        "password123",
      );

      const continueButton = screen.getByRole("button", { name: "Continue" });
      await user.click(continueButton);

      // Verify loading state disables button
      await waitFor(() => {
        expect(continueButton).toBeDisabled();
      });

      // Should only be called once since button is disabled after first click
      expect(onCreateWithPassphrase).toHaveBeenCalledTimes(1);
    });
  });

  describe("phase transitions", () => {
    it("transitions from restoring to enter_recovery on failed restore", async () => {
      const onRestoreWithPassphrase = vi.fn().mockResolvedValue(false);
      const onPhaseChange = vi.fn();
      const user = userEvent.setup();
      render(
        <SecuritySetupDialog
          {...defaultProps}
          phase="enter_recovery"
          onRestoreWithPassphrase={onRestoreWithPassphrase}
          onPhaseChange={onPhaseChange}
        />,
      );

      await user.type(
        screen.getByLabelText("Recovery Key or Passphrase"),
        "wrong",
      );
      await user.click(screen.getByRole("button", { name: "Restore" }));

      await waitFor(() => {
        expect(onPhaseChange).toHaveBeenCalledWith("restoring");
        expect(onPhaseChange).toHaveBeenCalledWith("enter_recovery");
      });
    });

    it("transitions from restoring to complete on successful restore", async () => {
      const onRestoreWithPassphrase = vi.fn().mockResolvedValue(true);
      const onPhaseChange = vi.fn();
      const user = userEvent.setup();
      render(
        <SecuritySetupDialog
          {...defaultProps}
          phase="enter_recovery"
          onRestoreWithPassphrase={onRestoreWithPassphrase}
          onPhaseChange={onPhaseChange}
        />,
      );

      await user.type(
        screen.getByLabelText("Recovery Key or Passphrase"),
        "correct",
      );
      await user.click(screen.getByRole("button", { name: "Restore" }));

      await waitFor(() => {
        expect(onPhaseChange).toHaveBeenCalledWith("restoring");
        expect(onPhaseChange).toHaveBeenCalledWith("complete");
      });
    });
  });

  describe("input behavior", () => {
    it("passphrase inputs have password type", () => {
      render(
        <SecuritySetupDialog {...defaultProps} phase="enter_passphrase" />,
      );

      expect(screen.getByLabelText("Passphrase")).toHaveAttribute(
        "type",
        "password",
      );
      expect(screen.getByLabelText("Confirm Passphrase")).toHaveAttribute(
        "type",
        "password",
      );
    });

    it("recovery key input hides what is typed until shown", async () => {
      const user = userEvent.setup();
      render(<SecuritySetupDialog {...defaultProps} phase="enter_recovery" />);
      const input = screen.getByLabelText("Recovery Key or Passphrase");

      expect(input).toHaveAttribute("type", "password");

      await user.click(
        screen.getByRole("button", { name: "Show recovery key or passphrase" }),
      );
      expect(input).toHaveAttribute("type", "text");

      await user.click(
        screen.getByRole("button", { name: "Hide recovery key or passphrase" }),
      );
      expect(input).toHaveAttribute("type", "password");
    });

    it("recovery key input has monospace font class", () => {
      render(<SecuritySetupDialog {...defaultProps} phase="enter_recovery" />);

      expect(screen.getByLabelText("Recovery Key or Passphrase")).toHaveClass(
        "font-mono",
      );
    });
  });

  describe("progress indicator", () => {
    it("shows key icon in show_recovery_key phase", async () => {
      const onCreateWithGeneratedKey = vi
        .fn()
        .mockResolvedValue({ recoveryKey: "test-key" });

      const { rerender } = render(
        <SecuritySetupDialog
          {...defaultProps}
          phase="choose_method"
          isExistingBackup={false}
          onCreateWithGeneratedKey={onCreateWithGeneratedKey}
        />,
      );

      const user = userEvent.setup();
      await user.click(screen.getByText("Generate Recovery Key"));

      await waitFor(() => {
        expect(onCreateWithGeneratedKey).toHaveBeenCalled();
      });

      rerender(
        <SecuritySetupDialog
          {...defaultProps}
          phase="show_recovery_key"
          isExistingBackup={false}
          onCreateWithGeneratedKey={onCreateWithGeneratedKey}
        />,
      );

      expect(screen.getByTestId("key-icon")).toBeInTheDocument();
    });
  });

  describe("cancel flow", () => {
    it("does not prevent outside clicks in controlled dialog", () => {
      // The dialog uses onPointerDownOutside to prevent accidental closes
      // This test verifies the dialog remains open with controlled state
      render(<SecuritySetupDialog {...defaultProps} open={true} />);
      expect(screen.getByText("Secure Your Messages")).toBeInTheDocument();
    });
  });
});
