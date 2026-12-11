"use client";

import { useState, useCallback, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PasswordToggle } from "@/components/auth/auth-field";
import {
  classifyRestoreInput,
  withPlainSpacesOnly,
  type RestoreInputKind,
} from "./recovery-key-format";
import {
  CuteShieldIcon,
  CuteKeyIcon,
  CuteDownloadIcon,
  CuteCopyIcon,
  CuteCheckIcon,
  CuteAlertIcon,
  CuteLoaderIcon,
} from "@/components/icons/cute-icons";

export type SecuritySetupPhase =
  | "idle"
  | "choose_method" // Choose between passphrase or generate key
  | "enter_passphrase" // Enter a passphrase for new setup
  | "confirm_passphrase" // Confirm the passphrase
  | "show_recovery_key" // Show the generated recovery key
  | "save_key_passphrase" // Enter passphrase to protect key on server
  | "enter_recovery" // Enter existing recovery key/passphrase
  | "restoring" // Restoring keys from backup
  | "complete" // Setup complete
  | "error"; // Error state

interface SecuritySetupDialogProps {
  open: boolean;
  phase: SecuritySetupPhase;
  onPhaseChange: (phase: SecuritySetupPhase) => void;
  onCreateWithPassphrase: (
    passphrase: string,
  ) => Promise<{ recoveryKey: string } | null>;
  onCreateWithGeneratedKey: () => Promise<{ recoveryKey: string } | null>;
  onRestoreWithRecoveryKey: (recoveryKey: string) => Promise<boolean>;
  onRestoreWithPassphrase: (passphrase: string) => Promise<boolean>;
  onSkip: () => void;
  onComplete: () => void;
  isExistingBackup: boolean; // True if there's an existing backup to restore from
  error?: string | null;
}

export function SecuritySetupDialog({
  open,
  phase,
  onPhaseChange,
  onCreateWithPassphrase,
  onCreateWithGeneratedKey,
  onRestoreWithRecoveryKey,
  onRestoreWithPassphrase,
  onSkip,
  onComplete,
  isExistingBackup,
  error,
}: SecuritySetupDialogProps) {
  const [passphrase, setPassphrase] = useState("");
  const [passphraseConfirm, setPassphraseConfirm] = useState("");
  const [recoveryKeyInput, setRecoveryKeyInput] = useState("");
  const [generatedRecoveryKey, setGeneratedRecoveryKey] = useState<
    string | null
  >(null);
  const [copied, setCopied] = useState(false);
  const [downloaded, setDownloaded] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);
  const [keySaved, setKeySaved] = useState(false);
  const [confirmingClose, setConfirmingClose] = useState(false);
  const [recoveryInputVisible, setRecoveryInputVisible] = useState(false);
  const [mistypedKeyWarning, setMistypedKeyWarning] = useState(false);
  const [loading, setLoading] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  // Reset state when dialog opens
  useEffect(() => {
    if (open) {
      setPassphrase("");
      setPassphraseConfirm("");
      setRecoveryKeyInput("");
      setGeneratedRecoveryKey(null);
      setCopied(false);
      setDownloaded(false);
      setCopyFailed(false);
      setKeySaved(false);
      setConfirmingClose(false);
      setRecoveryInputVisible(false);
      setMistypedKeyWarning(false);
      setLoading(false);
      setLocalError(null);
    }
  }, [open]);

  const handleCreateWithPassphrase = useCallback(async () => {
    if (passphrase !== passphraseConfirm) {
      setLocalError("Passphrases do not match");
      return;
    }
    if (passphrase.length < 8) {
      setLocalError("Passphrase must be at least 8 characters");
      return;
    }

    setLoading(true);
    setLocalError(null);
    try {
      const result = await onCreateWithPassphrase(passphrase);
      if (result?.recoveryKey) {
        setGeneratedRecoveryKey(result.recoveryKey);
        onPhaseChange("show_recovery_key");
      }
    } catch (err) {
      setLocalError(
        err instanceof Error ? err.message : "Failed to create security key",
      );
    } finally {
      setLoading(false);
    }
  }, [passphrase, passphraseConfirm, onCreateWithPassphrase, onPhaseChange]);

  const handleCreateWithGeneratedKey = useCallback(async () => {
    setLoading(true);
    setLocalError(null);
    try {
      const result = await onCreateWithGeneratedKey();
      if (result?.recoveryKey) {
        setGeneratedRecoveryKey(result.recoveryKey);
        onPhaseChange("show_recovery_key");
      }
    } catch (err) {
      setLocalError(
        err instanceof Error ? err.message : "Failed to generate security key",
      );
    } finally {
      setLoading(false);
    }
  }, [onCreateWithGeneratedKey, onPhaseChange]);

  const restoreAs = useCallback(
    async (
      input: string,
      inputKind: Exclude<RestoreInputKind, "mistyped-recovery-key">,
    ) => {
      setLoading(true);
      setLocalError(null);
      onPhaseChange("restoring");

      try {
        let success = false;
        let restoreError: string | null = null;
        if (inputKind === "recovery-key") {
          try {
            success = await onRestoreWithRecoveryKey(withPlainSpacesOnly(input));
            if (!success) restoreError = "Restore returned false (check console)";
          } catch (innerErr) {
            restoreError = innerErr instanceof Error ? innerErr.message : String(innerErr);
            success = false;
          }
        } else {
          try {
            success = await onRestoreWithPassphrase(input);
            if (!success) restoreError = "Passphrase restore returned false";
          } catch (innerErr) {
            restoreError = innerErr instanceof Error ? innerErr.message : String(innerErr);
            success = false;
          }
        }

        if (success) {
          onPhaseChange("complete");
        } else {
          setLocalError(restoreError || "Invalid recovery key or passphrase");
          onPhaseChange("enter_recovery");
        }
      } catch (err) {
        setLocalError(err instanceof Error ? err.message : "Failed to restore");
        onPhaseChange("enter_recovery");
      } finally {
        setLoading(false);
      }
    },
    [onRestoreWithRecoveryKey, onRestoreWithPassphrase, onPhaseChange],
  );

  const handleRestore = useCallback(async () => {
    const input = recoveryKeyInput.trim();
    if (!input) {
      setLocalError("Please enter your recovery key or passphrase");
      return;
    }

    const inputKind = classifyRestoreInput(input);
    if (inputKind === "mistyped-recovery-key") {
      setLocalError(null);
      setMistypedKeyWarning(true);
      return;
    }

    await restoreAs(input, inputKind);
  }, [recoveryKeyInput, restoreAs]);

  const handleRestoreAsPassphrase = useCallback(async () => {
    const input = recoveryKeyInput.trim();
    if (!input) return;
    setMistypedKeyWarning(false);
    await restoreAs(input, "passphrase");
  }, [recoveryKeyInput, restoreAs]);

  const handleCopyKey = useCallback(async () => {
    if (!generatedRecoveryKey) return;
    try {
      await navigator.clipboard.writeText(generatedRecoveryKey);
    } catch {
      setCopyFailed(true);
      return;
    }
    setCopyFailed(false);
    setKeySaved(true);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }, [generatedRecoveryKey]);

  const handleDownloadKey = useCallback(() => {
    if (generatedRecoveryKey) {
      const blob = new Blob([generatedRecoveryKey], {
        type: "text/plain;charset=utf-8",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "appmeee-recovery-key.txt";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setDownloaded(true);
      setKeySaved(true);
    }
  }, [generatedRecoveryKey]);

  const handleContinueAfterKey = useCallback(() => {
    onPhaseChange("complete");
    onComplete();
  }, [onPhaseChange, onComplete]);

  const handleOpenChange = useCallback(
    (nextOpen: boolean) => {
      if (nextOpen || loading) return;
      switch (phase) {
        case "restoring":
          return;
        case "complete":
          onComplete();
          return;
        case "show_recovery_key":
          if (keySaved) {
            handleContinueAfterKey();
            return;
          }
          setConfirmingClose(true);
          return;
        default:
          onSkip();
      }
    },
    [phase, loading, keySaved, onSkip, onComplete, handleContinueAfterKey],
  );

  const displayError = localError || error;

  // Render different content based on phase
  const renderContent = () => {
    switch (phase) {
      case "choose_method":
        return (
          <>
            <DialogHeader>
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
                <CuteShieldIcon className="h-6 w-6 text-primary" />
              </div>
              <DialogTitle className="text-center">
                Secure Your Messages
              </DialogTitle>
              <DialogDescription className="text-center">
                {isExistingBackup
                  ? "We found an existing message backup. Enter your recovery key or passphrase to restore your message history."
                  : "Set up a recovery key to protect your encrypted messages. You'll need this to access your messages on new devices."}
              </DialogDescription>
            </DialogHeader>

            {displayError && (
              <div className="flex items-center gap-2 rounded-md bg-destructive/10 p-3 text-sm text-destructive">
                <CuteAlertIcon className="h-4 w-4" />
                {displayError}
              </div>
            )}

            <div className="space-y-3">
              {isExistingBackup ? (
                <>
                  <Button
                    className="w-full justify-start gap-3 h-auto py-4"
                    variant="outline"
                    onClick={() => onPhaseChange("enter_recovery")}
                  >
                    <CuteKeyIcon className="h-5 w-5" />
                    <div className="text-left">
                      <div className="font-medium">Enter Recovery Key</div>
                      <div className="text-xs text-muted-foreground">
                        Restore your message history
                      </div>
                    </div>
                  </Button>
                  <div className="relative">
                    <div className="absolute inset-0 flex items-center">
                      <span className="w-full border-t" />
                    </div>
                    <div className="relative flex justify-center text-xs uppercase">
                      <span className="bg-background px-2 text-muted-foreground">
                        Lost your key?
                      </span>
                    </div>
                  </div>
                  <Button
                    className="w-full justify-start gap-3 h-auto py-4"
                    variant="outline"
                    onClick={handleCreateWithGeneratedKey}
                    disabled={loading}
                  >
                    <CuteShieldIcon className="h-5 w-5 text-amber-500" />
                    <div className="text-left">
                      <div className="font-medium">Reset & Create New Key</div>
                      <div className="text-xs text-muted-foreground">
                        Start fresh (old messages won't be recoverable)
                      </div>
                    </div>
                    {loading && (
                      <CuteLoaderIcon className="ml-auto h-4 w-4 animate-spin" />
                    )}
                  </Button>
                </>
              ) : (
                <>
                  <Button
                    className="w-full justify-start gap-3 h-auto py-4"
                    variant="outline"
                    onClick={() => onPhaseChange("enter_passphrase")}
                    disabled={loading}
                  >
                    <CuteShieldIcon className="h-5 w-5" />
                    <div className="text-left">
                      <div className="font-medium">Create a Passphrase</div>
                      <div className="text-xs text-muted-foreground">
                        Protects your messages and syncs across all devices
                      </div>
                    </div>
                  </Button>
                  <div className="relative">
                    <div className="absolute inset-0 flex items-center">
                      <span className="w-full border-t" />
                    </div>
                    <div className="relative flex justify-center text-xs uppercase">
                      <span className="bg-background px-2 text-muted-foreground">
                        Or
                      </span>
                    </div>
                  </div>
                  <Button
                    className="w-full justify-start gap-3 h-auto py-4"
                    variant="outline"
                    onClick={handleCreateWithGeneratedKey}
                    disabled={loading}
                  >
                    <CuteKeyIcon className="h-5 w-5" />
                    <div className="text-left">
                      <div className="font-medium">Generate Recovery Key</div>
                      <div className="text-xs text-muted-foreground">
                        Auto-generate a secure key (no passphrase needed)
                      </div>
                    </div>
                    {loading && (
                      <CuteLoaderIcon className="ml-auto h-4 w-4 animate-spin" />
                    )}
                  </Button>
                  <p className="text-xs text-muted-foreground text-center">
                    Your passphrase encrypts your messages. You'll need it to
                    access your messages on new devices.
                  </p>
                </>
              )}
            </div>

            {/* Skip option removed - security setup is required for multi-device sync */}
          </>
        );

      case "enter_passphrase":
        return (
          <>
            <DialogHeader>
              <DialogTitle>Create a Passphrase</DialogTitle>
              <DialogDescription>
                Choose a strong passphrase that you'll remember. You'll need it
                to access your messages on new devices.
              </DialogDescription>
            </DialogHeader>

            {displayError && (
              <div className="flex items-center gap-2 rounded-md bg-destructive/10 p-3 text-sm text-destructive">
                <CuteAlertIcon className="h-4 w-4" />
                {displayError}
              </div>
            )}

            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="passphrase">Passphrase</Label>
                <Input
                  id="passphrase"
                  type="password"
                  placeholder="Enter a strong passphrase"
                  value={passphrase}
                  onChange={(e) => setPassphrase(e.target.value)}
                  autoFocus
                  autoComplete="new-password"
                  autoCapitalize="off"
                  autoCorrect="off"
                  spellCheck={false}
                  className="h-12 text-base"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="passphrase-confirm">Confirm Passphrase</Label>
                <Input
                  id="passphrase-confirm"
                  type="password"
                  placeholder="Confirm your passphrase"
                  value={passphraseConfirm}
                  onChange={(e) => setPassphraseConfirm(e.target.value)}
                  autoComplete="new-password"
                  autoCapitalize="off"
                  autoCorrect="off"
                  spellCheck={false}
                  className="h-12 text-base"
                />
              </div>
            </div>

            <DialogFooter>
              <Button
                variant="ghost"
                onClick={() => onPhaseChange("choose_method")}
              >
                Back
              </Button>
              <Button
                onClick={handleCreateWithPassphrase}
                disabled={
                  loading || !passphrase || passphrase !== passphraseConfirm
                }
              >
                {loading ? (
                  <CuteLoaderIcon className="mr-2 h-4 w-4 animate-spin" />
                ) : null}
                Continue
              </Button>
            </DialogFooter>
          </>
        );

      case "enter_recovery":
        return (
          <>
            <DialogHeader>
              <DialogTitle>Enter Recovery Key</DialogTitle>
              <DialogDescription>
                Enter your recovery key or passphrase to restore access to your
                encrypted messages.
              </DialogDescription>
            </DialogHeader>

            {displayError && (
              <div className="flex items-center gap-2 rounded-md bg-destructive/10 p-3 text-sm text-destructive">
                <CuteAlertIcon className="h-4 w-4" />
                {displayError}
              </div>
            )}

            {mistypedKeyWarning && (
              <div className="flex items-center gap-2 rounded-md bg-destructive/10 p-3 text-sm text-destructive">
                <CuteAlertIcon className="h-4 w-4" />
                That looks like a recovery key with a typo. Check it and try
                again.
              </div>
            )}

            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="recovery-key">Recovery Key or Passphrase</Label>
                <div className="relative">
                  <Input
                    id="recovery-key"
                    type={recoveryInputVisible ? "text" : "password"}
                    placeholder="Enter your recovery key or passphrase"
                    value={recoveryKeyInput}
                    onChange={(e) => {
                      setRecoveryKeyInput(e.target.value);
                      setMistypedKeyWarning(false);
                    }}
                    autoFocus
                    autoComplete="off"
                    autoCapitalize="off"
                    autoCorrect="off"
                    spellCheck={false}
                    className="font-mono h-12 pr-11 text-base"
                  />
                  <PasswordToggle
                    visible={recoveryInputVisible}
                    onToggle={() => setRecoveryInputVisible((v) => !v)}
                    showLabel="Show recovery key or passphrase"
                    hideLabel="Hide recovery key or passphrase"
                  />
                </div>
              </div>
            </div>

            <DialogFooter>
              <Button
                variant="ghost"
                onClick={() => onPhaseChange("choose_method")}
              >
                Back
              </Button>
              {mistypedKeyWarning && (
                <Button
                  variant="outline"
                  onClick={handleRestoreAsPassphrase}
                  disabled={loading}
                >
                  Use it as a passphrase
                </Button>
              )}
              <Button
                onClick={handleRestore}
                disabled={loading || !recoveryKeyInput.trim()}
              >
                {loading ? (
                  <CuteLoaderIcon className="mr-2 h-4 w-4 animate-spin" />
                ) : null}
                Restore
              </Button>
            </DialogFooter>
          </>
        );

      case "show_recovery_key":
        return (
          <>
            <DialogHeader>
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-green-500/10">
                <CuteKeyIcon className="h-6 w-6 text-green-500" />
              </div>
              <DialogTitle className="text-center">
                Save Your Recovery Key
              </DialogTitle>
              <DialogDescription className="text-center">
                Store this key somewhere safe. You'll need it to recover your
                encrypted messages if you lose access to this device.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4">
              <div className="rounded-lg border bg-muted/50 p-4">
                <code className="block break-all text-sm font-mono">
                  {generatedRecoveryKey}
                </code>
              </div>

              <div className="flex gap-2">
                <Button
                  variant="outline"
                  className="flex-1"
                  onClick={handleCopyKey}
                >
                  {copied ? (
                    <CuteCheckIcon className="mr-2 h-4 w-4" />
                  ) : (
                    <CuteCopyIcon className="mr-2 h-4 w-4" />
                  )}
                  {copied ? "Copied!" : "Copy"}
                </Button>
                <Button
                  variant="outline"
                  className="flex-1"
                  onClick={handleDownloadKey}
                >
                  {downloaded ? (
                    <CuteCheckIcon className="mr-2 h-4 w-4" />
                  ) : (
                    <CuteDownloadIcon className="mr-2 h-4 w-4" />
                  )}
                  {downloaded ? "Saved!" : "Download"}
                </Button>
              </div>

              {copyFailed && (
                <p role="alert" className="text-sm text-destructive">
                  Could not copy the key. Download it or copy it by hand.
                </p>
              )}
            </div>

            {confirmingClose && (
              <div className="flex items-center gap-2 rounded-md bg-destructive/10 p-3 text-sm text-destructive">
                <CuteAlertIcon className="h-4 w-4 shrink-0" />
                If you close now you will lose this recovery key and cannot get
                it back.
              </div>
            )}

            <DialogFooter>
              {confirmingClose ? (
                <>
                  <Button
                    variant="outline"
                    onClick={handleContinueAfterKey}
                  >
                    Close without saving
                  </Button>
                  <Button onClick={() => setConfirmingClose(false)}>
                    Keep my key
                  </Button>
                </>
              ) : (
                <Button
                  onClick={handleContinueAfterKey}
                  disabled={!keySaved}
                  className="w-full"
                >
                  I've saved my recovery key
                </Button>
              )}
            </DialogFooter>
          </>
        );

      case "restoring":
        return (
          <>
            <DialogHeader>
              <DialogTitle className="text-center">
                Restoring Your Messages
              </DialogTitle>
              <DialogDescription className="text-center">
                Please wait while we restore your encrypted message history...
              </DialogDescription>
            </DialogHeader>
            <div className="flex justify-center py-8">
              <CuteLoaderIcon className="h-8 w-8 animate-spin text-primary" />
            </div>
          </>
        );

      case "complete":
        return (
          <>
            <DialogHeader>
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-green-500/10">
                <CuteCheckIcon className="h-6 w-6 text-green-500" />
              </div>
              <DialogTitle className="text-center">All Set!</DialogTitle>
              <DialogDescription className="text-center">
                Your encryption is set up and your messages are secure.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button onClick={onComplete} className="w-full">
                Continue
              </Button>
            </DialogFooter>
          </>
        );

      case "error":
        return (
          <>
            <DialogHeader>
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10">
                <CuteAlertIcon className="h-6 w-6 text-destructive" />
              </div>
              <DialogTitle className="text-center">
                Something Went Wrong
              </DialogTitle>
              <DialogDescription className="text-center">
                {displayError ||
                  "An error occurred while setting up encryption."}
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="ghost" onClick={onSkip}>
                Skip for now
              </Button>
              <Button onClick={() => onPhaseChange("choose_method")}>
                Try Again
              </Button>
            </DialogFooter>
          </>
        );

      default:
        return null;
    }
  };

  return (
    <Dialog open={open && phase !== "idle"} onOpenChange={handleOpenChange}>
      <DialogContent
        className="w-[calc(100%-2rem)] max-w-md mx-4 sm:mx-auto"
        onPointerDownOutside={(e) => e.preventDefault()}
      >
        {renderContent()}
      </DialogContent>
    </Dialog>
  );
}
