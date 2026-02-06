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
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  CuteShieldIcon,
  CuteCheckIcon,
  CuteAlertIcon,
  CuteLoaderIcon,
  CuteXIcon,
} from "@/components/icons/cute-icons";

// SAS emoji list from Matrix spec
// https://spec.matrix.org/v1.6/client-server-api/#sas-method-emoji
const SAS_EMOJIS: Array<[string, string]> = [
  ["🐶", "Dog"],
  ["🐱", "Cat"],
  ["🦁", "Lion"],
  ["🐴", "Horse"],
  ["🦄", "Unicorn"],
  ["🐷", "Pig"],
  ["🐘", "Elephant"],
  ["🐰", "Rabbit"],
  ["🐼", "Panda"],
  ["🐓", "Rooster"],
  ["🐧", "Penguin"],
  ["🐢", "Turtle"],
  ["🐟", "Fish"],
  ["🐙", "Octopus"],
  ["🦋", "Butterfly"],
  ["🌷", "Flower"],
  ["🌳", "Tree"],
  ["🌵", "Cactus"],
  ["🍄", "Mushroom"],
  ["🌏", "Globe"],
  ["🌙", "Moon"],
  ["☁️", "Cloud"],
  ["🔥", "Fire"],
  ["🍌", "Banana"],
  ["🍎", "Apple"],
  ["🍓", "Strawberry"],
  ["🌽", "Corn"],
  ["🍕", "Pizza"],
  ["🎂", "Cake"],
  ["❤️", "Heart"],
  ["😀", "Smiley"],
  ["🤖", "Robot"],
  ["🎩", "Hat"],
  ["👓", "Glasses"],
  ["🔧", "Spanner"],
  ["🎅", "Santa"],
  ["👍", "Thumbs Up"],
  ["☂️", "Umbrella"],
  ["⌛", "Hourglass"],
  ["⏰", "Clock"],
  ["🎁", "Gift"],
  ["💡", "Light Bulb"],
  ["📕", "Book"],
  ["✏️", "Pencil"],
  ["📎", "Paperclip"],
  ["✂️", "Scissors"],
  ["🔒", "Lock"],
  ["🔑", "Key"],
  ["🔨", "Hammer"],
  ["☎️", "Telephone"],
  ["🏁", "Flag"],
  ["🚂", "Train"],
  ["🚲", "Bicycle"],
  ["✈️", "Aeroplane"],
  ["🚀", "Rocket"],
  ["🏆", "Trophy"],
  ["⚽", "Ball"],
  ["🎸", "Guitar"],
  ["🎺", "Trumpet"],
  ["🔔", "Bell"],
  ["⚓", "Anchor"],
  ["🎧", "Headphones"],
  ["📁", "Folder"],
  ["📌", "Pin"],
];

export type VerificationPhase =
  | "idle"
  | "waiting_accept" // Waiting for other party to accept
  | "show_sas" // Showing SAS emojis/numbers for comparison
  | "waiting_sas" // Waiting for other party to confirm SAS
  | "verified" // Verification successful
  | "cancelled"; // Verification cancelled/failed

export interface VerificationRequest {
  phase: VerificationPhase;
  userId: string;
  deviceId?: string;
  displayName?: string;
  avatarUrl?: string;
  sasEmojis?: number[]; // Emoji indices (0-63)
  sasDecimals?: number[]; // 4-digit numbers for decimal comparison
  isSelfVerification?: boolean;
  onAccept?: () => Promise<void>;
  onReject?: () => Promise<void>;
  onConfirmSas?: () => Promise<void>;
  onRejectSas?: () => Promise<void>;
  onCancel?: () => Promise<void>;
}

interface DeviceVerificationDialogProps {
  open: boolean;
  request: VerificationRequest | null;
  onClose: () => void;
}

export function DeviceVerificationDialog({
  open,
  request,
  onClose,
}: DeviceVerificationDialogProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Reset state when dialog opens/closes
  useEffect(() => {
    if (open) {
      setLoading(false);
      setError(null);
    }
  }, [open]);

  const handleAccept = useCallback(async () => {
    if (!request?.onAccept) return;
    setLoading(true);
    setError(null);
    try {
      await request.onAccept();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to accept verification",
      );
    } finally {
      setLoading(false);
    }
  }, [request]);

  const handleReject = useCallback(async () => {
    if (!request?.onReject) return;
    setLoading(true);
    try {
      await request.onReject();
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to reject verification",
      );
    } finally {
      setLoading(false);
    }
  }, [request, onClose]);

  const handleConfirmSas = useCallback(async () => {
    if (!request?.onConfirmSas) return;
    setLoading(true);
    setError(null);
    try {
      await request.onConfirmSas();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Verification failed");
    } finally {
      setLoading(false);
    }
  }, [request]);

  const handleRejectSas = useCallback(async () => {
    if (!request?.onRejectSas) return;
    setLoading(true);
    try {
      await request.onRejectSas();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to reject");
    } finally {
      setLoading(false);
    }
  }, [request, onClose]);

  const handleCancel = useCallback(async () => {
    if (request?.onCancel) {
      try {
        await request.onCancel();
      } catch {
        // Ignore cancel errors
      }
    }
    onClose();
  }, [request, onClose]);

  if (!request) return null;

  const renderContent = () => {
    switch (request.phase) {
      case "waiting_accept":
        return (
          <>
            <DialogHeader>
              <DialogTitle className="text-center">
                {request.isSelfVerification
                  ? "Verify This Device"
                  : "Verification Request"}
              </DialogTitle>
              <DialogDescription className="text-center">
                {request.isSelfVerification
                  ? "Verify this device to sync your encrypted messages"
                  : `${request.displayName || request.userId} wants to verify`}
              </DialogDescription>
            </DialogHeader>

            <div className="flex flex-col items-center gap-4 py-4">
              <Avatar className="h-16 w-16">
                {request.avatarUrl && (
                  <AvatarImage
                    src={request.avatarUrl}
                    alt={request.displayName || request.userId}
                  />
                )}
                <AvatarFallback className="text-lg">
                  {(request.displayName || request.userId)[0]?.toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <div className="text-center">
                <div className="font-medium">
                  {request.displayName || request.userId}
                </div>
                {request.deviceId && (
                  <div className="text-sm text-muted-foreground">
                    Device: {request.deviceId.slice(0, 8)}...
                  </div>
                )}
              </div>
            </div>

            {error && (
              <div className="flex items-center gap-2 rounded-md bg-destructive/10 p-3 text-sm text-destructive">
                <CuteAlertIcon className="h-4 w-4" />
                {error}
              </div>
            )}

            <DialogFooter className="flex-col gap-2 sm:flex-row">
              {request.onAccept ? (
                // INCOMING request - show Accept/Decline buttons
                <>
                  <Button
                    variant="outline"
                    onClick={handleReject}
                    disabled={loading}
                    className="gap-2"
                  >
                    <CuteXIcon className="h-4 w-4" />
                    Decline
                  </Button>
                  <Button
                    onClick={handleAccept}
                    disabled={loading}
                    className="gap-2"
                  >
                    {loading ? (
                      <CuteLoaderIcon className="h-4 w-4 animate-spin" />
                    ) : (
                      <CuteShieldIcon className="h-4 w-4" />
                    )}
                    Verify
                  </Button>
                </>
              ) : (
                // OUTGOING request - waiting for other device to accept
                <>
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <CuteLoaderIcon className="h-4 w-4 animate-spin" />
                    <span>Waiting for other device to accept...</span>
                  </div>
                  <Button
                    variant="outline"
                    onClick={handleCancel}
                    className="gap-2"
                  >
                    <CuteXIcon className="h-4 w-4" />
                    Cancel
                  </Button>
                </>
              )}
            </DialogFooter>
          </>
        );

      case "show_sas":
        const hasEmojis = request.sasEmojis && request.sasEmojis.length > 0;
        const hasDecimals =
          request.sasDecimals && request.sasDecimals.length > 0;

        return (
          <>
            <DialogHeader>
              <DialogTitle className="text-center">
                Compare Security Codes
              </DialogTitle>
              <DialogDescription className="text-center">
                Confirm that the following {hasEmojis ? "emojis" : "numbers"}{" "}
                match on both devices
              </DialogDescription>
            </DialogHeader>

            <div className="py-6">
              {hasEmojis ? (
                <div className="flex flex-wrap justify-center gap-4">
                  {request.sasEmojis!.map((emojiIndex, i) => {
                    const [emoji, name] = SAS_EMOJIS[emojiIndex] || [
                      "?",
                      "Unknown",
                    ];
                    return (
                      <div key={i} className="flex flex-col items-center gap-1">
                        <span className="text-4xl">{emoji}</span>
                        <span className="text-xs text-muted-foreground">
                          {name}
                        </span>
                      </div>
                    );
                  })}
                </div>
              ) : hasDecimals ? (
                <div className="flex justify-center gap-4">
                  {request.sasDecimals!.map((num, i) => (
                    <span key={i} className="text-3xl font-mono font-bold">
                      {num.toString().padStart(4, "0")}
                    </span>
                  ))}
                </div>
              ) : (
                <div className="text-center text-muted-foreground">
                  Waiting for security codes...
                </div>
              )}
            </div>

            {error && (
              <div className="flex items-center gap-2 rounded-md bg-destructive/10 p-3 text-sm text-destructive">
                <CuteAlertIcon className="h-4 w-4" />
                {error}
              </div>
            )}

            <DialogFooter className="flex-col gap-2 sm:flex-row">
              <Button
                variant="outline"
                onClick={handleRejectSas}
                disabled={loading}
                className="gap-2 text-destructive hover:text-destructive"
              >
                <CuteXIcon className="h-4 w-4" />
                They don't match
              </Button>
              <Button
                onClick={handleConfirmSas}
                disabled={loading}
                className="gap-2"
              >
                {loading ? (
                  <CuteLoaderIcon className="h-4 w-4 animate-spin" />
                ) : (
                  <CuteCheckIcon className="h-4 w-4" />
                )}
                They match
              </Button>
            </DialogFooter>
          </>
        );

      case "waiting_sas":
        return (
          <>
            <DialogHeader>
              <DialogTitle className="text-center">
                Waiting for Confirmation
              </DialogTitle>
              <DialogDescription className="text-center">
                Waiting for the other device to confirm the security codes
                match...
              </DialogDescription>
            </DialogHeader>
            <div className="flex flex-col items-center gap-4 py-8">
              <CuteLoaderIcon className="h-8 w-8 animate-spin text-primary" />
              <p className="text-sm text-muted-foreground">
                Please confirm on your other device
              </p>
            </div>
            <DialogFooter>
              <Button variant="ghost" onClick={handleCancel}>
                Cancel
              </Button>
            </DialogFooter>
          </>
        );

      case "verified":
        return (
          <>
            <DialogHeader>
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-green-500/10">
                <CuteCheckIcon className="h-6 w-6 text-green-500" />
              </div>
              <DialogTitle className="text-center">Verified!</DialogTitle>
              <DialogDescription className="text-center">
                {request.isSelfVerification
                  ? "This device is now verified. Your encrypted messages will sync."
                  : `${request.displayName || request.userId}'s device is now verified.`}
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button onClick={onClose} className="w-full">
                Done
              </Button>
            </DialogFooter>
          </>
        );

      case "cancelled":
        return (
          <>
            <DialogHeader>
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10">
                <CuteAlertIcon className="h-6 w-6 text-destructive" />
              </div>
              <DialogTitle className="text-center">
                Verification Cancelled
              </DialogTitle>
              <DialogDescription className="text-center">
                {error || "The verification was cancelled or failed."}
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="outline" onClick={onClose} className="w-full">
                Close
              </Button>
            </DialogFooter>
          </>
        );

      default:
        return null;
    }
  };

  return (
    <Dialog
      open={open && request.phase !== "idle"}
      onOpenChange={(isOpen) => !isOpen && handleCancel()}
    >
      <DialogContent className="w-[calc(100%-2rem)] max-w-md mx-4 sm:mx-auto">
        {renderContent()}
      </DialogContent>
    </Dialog>
  );
}
