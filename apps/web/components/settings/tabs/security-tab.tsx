"use client";

import React from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { TabsContent } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  CuteAlertIcon,
  CuteShieldIcon,
  CuteLoaderIcon,
} from "@/components/icons/cute-icons";
import { SadWaveIcon } from "@/components/icons/sad-wave-icon";
import { useMatrixCore } from "@/components/providers/matrix/core-provider";
import { useDeviceVerification } from "@/components/providers/matrix/hooks";
import { DeviceVerificationDialog } from "@/components/security/device-verification-dialog";
import { ApiKeysSection } from "@/components/settings/api-keys-section";
import { WebhooksSection } from "@/components/settings/webhooks-section";
import { toast } from "sonner";

export function SecurityTab() {
  const {
    isConnected: matrixConnected,
    readReceiptPrivacy,
    setReadReceiptPrivacy,
    hasServerBackup,
    setSecuritySetupPhase,
    isCryptoEnabled,
    client,
  } = useMatrixCore();

  // Device verification hook
  const {
    verificationRequest,
    isVerifying,
    startSelfVerification,
    clearVerification,
  } = useDeviceVerification(client);

  const [showVerificationDialog, setShowVerificationDialog] =
    React.useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = React.useState(false);

  // Auto-show verification dialog when there's an incoming request
  React.useEffect(() => {
    if (verificationRequest && verificationRequest.phase !== "idle") {
      setShowVerificationDialog(true);
    }
  }, [verificationRequest]);
  const [isDeleting, setIsDeleting] = React.useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = React.useState("");

  // Deletion status state
  const [deletionStatus, setDeletionStatus] = React.useState<{
    scheduled: boolean;
    scheduledAt?: string;
    daysRemaining?: number;
  } | null>(null);

  // Fetch deletion status on mount
  React.useEffect(() => {
    fetch("/api/user/delete-account")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) setDeletionStatus(data);
      })
      .catch(() => {});
  }, []);

  // Handle account deletion request (GDPR Right to Erasure with grace period)
  const handleDeleteAccount = async () => {
    if (deleteConfirmText !== "DELETE MY ACCOUNT") return;

    setIsDeleting(true);
    try {
      const res = await fetch("/api/user/delete-account", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmation: "DELETE MY ACCOUNT" }),
      });
      const data = await res.json();
      if (res.ok) {
        toast.success(data.message || "Account scheduled for deletion");
        setDeletionStatus({
          scheduled: true,
          scheduledAt: data.scheduledAt,
          daysRemaining: data.gracePeriodDays,
        });
      } else {
        toast.error(data.error || "Failed to schedule deletion");
      }
    } catch {
      toast.error("Failed to schedule deletion. Please try again.");
    } finally {
      setIsDeleting(false);
      setShowDeleteConfirm(false);
      setDeleteConfirmText("");
    }
  };

  // Cancel scheduled deletion
  const handleCancelDeletion = async () => {
    setIsDeleting(true);
    try {
      const res = await fetch("/api/user/delete-account", { method: "DELETE" });
      const data = await res.json();
      if (res.ok) {
        toast.success(data.message || "Deletion cancelled");
        setDeletionStatus({ scheduled: false });
      } else {
        toast.error(data.error || "Failed to cancel deletion");
      }
    } catch {
      toast.error("Failed to cancel deletion. Please try again.");
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <>
      <TabsContent value="security" className="space-y-6">
        {/* Message Encryption Section */}
        <div>
          <h3 className="text-lg font-medium mb-4">Message Encryption</h3>
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium">End-to-End Encryption</p>
                <p className="text-sm text-muted-foreground">
                  {isCryptoEnabled
                    ? "Your messages are encrypted"
                    : "Encryption not available"}
                </p>
              </div>
              <Badge variant={isCryptoEnabled ? "default" : "secondary"}>
                {isCryptoEnabled ? "Active" : "Inactive"}
              </Badge>
            </div>

            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium">Recovery Key</p>
                <p className="text-sm text-muted-foreground">
                  {hasServerBackup
                    ? "Recovery key saved - you can restore on new devices"
                    : "Set up a recovery key to access messages on other devices"}
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setSecuritySetupPhase("choose_method")}
                disabled={!matrixConnected}
              >
                {hasServerBackup ? "Manage" : "Set Up"}
              </Button>
            </div>

            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium">Device Verification</p>
                <p className="text-sm text-muted-foreground">
                  Verify this device to sync encrypted messages securely
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setShowVerificationDialog(true);
                  startSelfVerification();
                }}
                disabled={!matrixConnected || !isCryptoEnabled || isVerifying}
              >
                {isVerifying ? (
                  <>
                    <CuteLoaderIcon className="h-4 w-4 mr-2 animate-spin" />
                    Verifying...
                  </>
                ) : (
                  <>
                    <CuteShieldIcon className="h-4 w-4 mr-2" />
                    Verify Device
                  </>
                )}
              </Button>
            </div>
          </div>
        </div>

        <Separator />

        <div>
          <h3 className="text-lg font-medium mb-4">Account Security</h3>
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium">Two-Factor Authentication</p>
                <p className="text-sm text-muted-foreground">
                  Add an extra layer of security
                </p>
              </div>
              <Button variant="outline" size="sm">
                Enable
              </Button>
            </div>

            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium">Session Management</p>
                <p className="text-sm text-muted-foreground">
                  View and manage active sessions
                </p>
              </div>
              <Button variant="outline" size="sm">
                View Sessions
              </Button>
            </div>
          </div>
        </div>

        <Separator />

        {/* API Keys Section */}
        <ApiKeysSection />

        <Separator />

        {/* Webhooks Section */}
        <WebhooksSection />

        <Separator />

        <div>
          <h3 className="text-lg font-medium mb-4">Privacy</h3>
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium">Private Read Receipts</p>
                <p className="text-sm text-muted-foreground">
                  Hide when you&apos;ve read messages from other users
                </p>
              </div>
              <Switch
                checked={readReceiptPrivacy}
                onCheckedChange={setReadReceiptPrivacy}
              />
            </div>

            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium">Data Collection</p>
                <p className="text-sm text-muted-foreground">
                  Allow anonymous usage statistics
                </p>
              </div>
              <Switch defaultChecked />
            </div>

            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium">Message History</p>
                <p className="text-sm text-muted-foreground">
                  Days to keep message history
                </p>
              </div>
              <Select value="30">
                <SelectTrigger className="w-40">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="7">7 days</SelectItem>
                  <SelectItem value="30">30 days</SelectItem>
                  <SelectItem value="90">90 days</SelectItem>
                  <SelectItem value="365">1 year</SelectItem>
                  <SelectItem value="forever">Forever</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        <Separator />

        {/* Danger Zone */}
        <div>
          <h3 className="text-lg font-medium mb-4 text-destructive flex items-center gap-2">
            <CuteAlertIcon className="w-5 h-5" />
            Danger Zone
          </h3>
          <div className="rounded-lg border border-destructive/50 p-4">
            {deletionStatus?.scheduled ? (
              <div className="space-y-4">
                <div className="flex items-start gap-3 p-3 bg-destructive/10 rounded-lg">
                  <SadWaveIcon className="w-10 h-10 text-destructive shrink-0 mt-1" />
                  <div>
                    <p className="font-medium text-destructive">
                      Account scheduled for deletion
                    </p>
                    <p className="text-sm text-muted-foreground mt-1">
                      Your account will be permanently deleted in{" "}
                      <span className="font-semibold">
                        {deletionStatus.daysRemaining} days
                      </span>
                      {deletionStatus.scheduledAt && (
                        <>
                          {" "}
                          on{" "}
                          {new Date(
                            deletionStatus.scheduledAt,
                          ).toLocaleDateString()}
                        </>
                      )}
                    </p>
                    <p className="text-sm text-muted-foreground mt-2">
                      Changed your mind? You can cancel this request below.
                    </p>
                  </div>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleCancelDeletion}
                  disabled={isDeleting}
                  className="w-full"
                >
                  {isDeleting ? "Cancelling..." : "Cancel Deletion"}
                </Button>
              </div>
            ) : (
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium">Delete Account</p>
                  <p className="text-sm text-muted-foreground">
                    Schedule your account for deletion (15-day grace period)
                  </p>
                </div>
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => setShowDeleteConfirm(true)}
                >
                  <SadWaveIcon className="w-4 h-4 mr-2" />
                  Goodbye...
                </Button>
              </div>
            )}
          </div>
        </div>
      </TabsContent>

      {/* Delete Account Confirmation Dialog */}
      <Dialog open={showDeleteConfirm} onOpenChange={setShowDeleteConfirm}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-3">
              <SadWaveIcon className="w-8 h-8 text-destructive" />
              <span>We&apos;re sad to see you go</span>
            </DialogTitle>
            <DialogDescription className="pt-2">
              Your account will be scheduled for deletion with a{" "}
              <strong>15-day grace period</strong>. During this time, you can
              change your mind and cancel the deletion.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="bg-muted/50 p-4 rounded-lg space-y-2 text-sm">
              <p className="font-medium">What will be deleted:</p>
              <ul className="list-disc list-inside text-muted-foreground space-y-1">
                <li>All your messages and conversations</li>
                <li>Connected integrations and channels</li>
                <li>Contacts and smart replies</li>
                <li>API keys and webhooks</li>
                <li>Your account and profile</li>
              </ul>
            </div>

            <div className="space-y-2">
              <p className="text-sm font-medium">
                Type{" "}
                <code className="bg-muted px-1.5 py-0.5 rounded text-destructive">
                  DELETE MY ACCOUNT
                </code>{" "}
                to confirm:
              </p>
              <Input
                value={deleteConfirmText}
                onChange={(e) => setDeleteConfirmText(e.target.value)}
                placeholder="DELETE MY ACCOUNT"
                className="font-mono"
              />
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              onClick={() => {
                setShowDeleteConfirm(false);
                setDeleteConfirmText("");
              }}
            >
              Keep My Account
            </Button>
            <Button
              variant="destructive"
              onClick={handleDeleteAccount}
              disabled={deleteConfirmText !== "DELETE MY ACCOUNT" || isDeleting}
            >
              {isDeleting ? "Scheduling..." : "Schedule Deletion"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Device Verification Dialog */}
      <DeviceVerificationDialog
        open={showVerificationDialog || !!verificationRequest}
        request={verificationRequest}
        onClose={() => {
          setShowVerificationDialog(false);
          clearVerification();
        }}
      />
    </>
  );
}
