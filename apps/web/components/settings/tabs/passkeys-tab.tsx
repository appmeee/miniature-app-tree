"use client";

import React from "react";
import { TabsContent } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Fingerprint,
  Key,
  Trash2,
  Pencil,
  Plus,
  Loader2,
  KeyRound,
} from "lucide-react";
import { useWebAuthn, type AuthenticatorInfo } from "@/hooks/use-webauthn";
import { getDeviceTypeLabel } from "@/lib/auth/webauthn";
import type { AuthenticatorTransportFuture } from "@simplewebauthn/types";
import { toast } from "sonner";

interface Passkey extends AuthenticatorInfo {
  transports: AuthenticatorTransportFuture[] | null;
}

export function PasskeysTab() {
  const {
    registerPasskey,
    isSupported,
    isLoading: isRegistering,
    error,
    clearError,
  } = useWebAuthn();

  const [passkeys, setPasskeys] = React.useState<Passkey[]>([]);
  const [isLoadingPasskeys, setIsLoadingPasskeys] = React.useState(true);
  const [fetchError, setFetchError] = React.useState<string | null>(null);

  // Edit state
  const [editingPasskey, setEditingPasskey] = React.useState<Passkey | null>(
    null,
  );
  const [editName, setEditName] = React.useState("");
  const [isSavingEdit, setIsSavingEdit] = React.useState(false);

  // Delete confirmation state
  const [deletingPasskey, setDeletingPasskey] = React.useState<Passkey | null>(
    null,
  );
  const [isDeleting, setIsDeleting] = React.useState(false);

  // Add passkey dialog state
  const [showAddDialog, setShowAddDialog] = React.useState(false);
  const [newPasskeyName, setNewPasskeyName] = React.useState("");

  // Fetch passkeys on mount
  React.useEffect(() => {
    fetchPasskeys();
  }, []);

  // Show error toast when hook error changes
  React.useEffect(() => {
    if (error) {
      toast.error(error);
      clearError();
    }
  }, [error, clearError]);

  const fetchPasskeys = async () => {
    setIsLoadingPasskeys(true);
    setFetchError(null);

    try {
      const response = await fetch("/api/auth/webauthn/credentials");
      if (!response.ok) {
        throw new Error("Failed to fetch passkeys");
      }
      const data = await response.json();
      setPasskeys(data.credentials);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Failed to load passkeys";
      setFetchError(message);
      toast.error(message);
    } finally {
      setIsLoadingPasskeys(false);
    }
  };

  const handleAddPasskey = async () => {
    const name = newPasskeyName.trim() || undefined;
    const result = await registerPasskey(name);

    if (result) {
      toast.success("Passkey added successfully");
      setShowAddDialog(false);
      setNewPasskeyName("");
      // Refresh the list
      await fetchPasskeys();
    }
  };

  const handleEditPasskey = async () => {
    if (!editingPasskey || !editName.trim()) return;

    setIsSavingEdit(true);
    try {
      const response = await fetch(
        `/api/auth/webauthn/credentials/${editingPasskey.id}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: editName.trim() }),
        },
      );

      if (!response.ok) {
        throw new Error("Failed to rename passkey");
      }

      toast.success("Passkey renamed successfully");
      setEditingPasskey(null);
      setEditName("");
      await fetchPasskeys();
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Failed to rename passkey";
      toast.error(message);
    } finally {
      setIsSavingEdit(false);
    }
  };

  const handleDeletePasskey = async () => {
    if (!deletingPasskey) return;

    setIsDeleting(true);
    try {
      const response = await fetch(
        `/api/auth/webauthn/credentials/${deletingPasskey.id}`,
        {
          method: "DELETE",
        },
      );

      if (!response.ok) {
        throw new Error("Failed to delete passkey");
      }

      toast.success("Passkey deleted successfully");
      setDeletingPasskey(null);
      await fetchPasskeys();
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Failed to delete passkey";
      toast.error(message);
    } finally {
      setIsDeleting(false);
    }
  };

  const getDeviceIcon = (passkey: Passkey) => {
    const transports = passkey.transports;
    // Platform authenticator (built-in biometric)
    if (
      transports?.includes("internal") ||
      passkey.credentialDeviceType === "multiDevice"
    ) {
      return <Fingerprint className="h-5 w-5 text-muted-foreground" />;
    }
    // Security key
    return <Key className="h-5 w-5 text-muted-foreground" />;
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  // Don't render anything if WebAuthn is not supported
  if (!isSupported) {
    return (
      <TabsContent value="passkeys" className="space-y-6">
        <div className="text-center py-12">
          <KeyRound className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
          <h3 className="text-lg font-medium mb-2">Passkeys Not Supported</h3>
          <p className="text-sm text-muted-foreground max-w-sm mx-auto">
            Your browser or device does not support passkeys. Please try a
            modern browser like Chrome, Safari, or Edge.
          </p>
        </div>
      </TabsContent>
    );
  }

  return (
    <>
      <TabsContent value="passkeys" className="space-y-6">
        {/* Header */}
        <div>
          <h3 className="text-lg font-medium mb-1">Passkeys</h3>
          <p className="text-sm text-muted-foreground">
            Passkeys are a more secure and convenient way to sign in. Use your
            fingerprint, face, or security key instead of a password.
          </p>
        </div>

        <Separator />

        {/* Passkeys List */}
        <div className="space-y-4">
          {isLoadingPasskeys ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              <span className="ml-2 text-sm text-muted-foreground">
                Loading passkeys...
              </span>
            </div>
          ) : fetchError ? (
            <div className="text-center py-8">
              <p className="text-sm text-destructive mb-4">{fetchError}</p>
              <Button variant="outline" size="sm" onClick={fetchPasskeys}>
                Try Again
              </Button>
            </div>
          ) : passkeys.length === 0 ? (
            <div className="text-center py-12 border border-dashed rounded-lg">
              <KeyRound className="h-10 w-10 text-muted-foreground mx-auto mb-4" />
              <h4 className="font-medium mb-1">No passkeys yet</h4>
              <p className="text-sm text-muted-foreground mb-4">
                Add a passkey to sign in more securely without a password.
              </p>
              <Button
                onClick={() => setShowAddDialog(true)}
                disabled={isRegistering}
              >
                <Plus className="h-4 w-4 mr-2" />
                Add Your First Passkey
              </Button>
            </div>
          ) : (
            <>
              {passkeys.map((passkey) => (
                <div
                  key={passkey.id}
                  className="flex items-center justify-between p-4 border rounded-lg"
                >
                  <div className="flex items-center gap-4">
                    <div className="p-2 bg-muted rounded-lg">
                      {getDeviceIcon(passkey)}
                    </div>
                    <div>
                      <p className="font-medium">
                        {passkey.name || "Unnamed Passkey"}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {getDeviceTypeLabel(
                          passkey.credentialDeviceType,
                          passkey.transports,
                        )}{" "}
                        &middot; Added {formatDate(passkey.createdAt)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => {
                        setEditingPasskey(passkey);
                        setEditName(passkey.name || "");
                      }}
                      aria-label="Rename passkey"
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setDeletingPasskey(passkey)}
                      aria-label="Delete passkey"
                      className="text-destructive hover:text-destructive hover:bg-destructive/10"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))}

              <Button
                variant="outline"
                onClick={() => setShowAddDialog(true)}
                disabled={isRegistering}
                className="w-full"
              >
                {isRegistering ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Adding Passkey...
                  </>
                ) : (
                  <>
                    <Plus className="h-4 w-4 mr-2" />
                    Add Another Passkey
                  </>
                )}
              </Button>
            </>
          )}
        </div>
      </TabsContent>

      {/* Add Passkey Dialog */}
      <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <KeyRound className="h-5 w-5" />
              Add a Passkey
            </DialogTitle>
            <DialogDescription>
              Give your passkey a name to help you identify it later. This is
              optional.
            </DialogDescription>
          </DialogHeader>

          <div className="py-4">
            <Input
              value={newPasskeyName}
              onChange={(e) => setNewPasskeyName(e.target.value)}
              placeholder="e.g., MacBook Pro, iPhone 15"
              disabled={isRegistering}
            />
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setShowAddDialog(false);
                setNewPasskeyName("");
              }}
              disabled={isRegistering}
            >
              Cancel
            </Button>
            <Button onClick={handleAddPasskey} disabled={isRegistering}>
              {isRegistering ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Adding...
                </>
              ) : (
                "Continue"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Passkey Dialog */}
      <Dialog
        open={!!editingPasskey}
        onOpenChange={(open) => !open && setEditingPasskey(null)}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Rename Passkey</DialogTitle>
            <DialogDescription>
              Enter a new name for this passkey to help you identify it.
            </DialogDescription>
          </DialogHeader>

          <div className="py-4">
            <Input
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              placeholder="Enter passkey name"
              disabled={isSavingEdit}
              autoFocus
            />
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setEditingPasskey(null);
                setEditName("");
              }}
              disabled={isSavingEdit}
            >
              Cancel
            </Button>
            <Button
              onClick={handleEditPasskey}
              disabled={isSavingEdit || !editName.trim()}
            >
              {isSavingEdit ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Saving...
                </>
              ) : (
                "Save"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <AlertDialog
        open={!!deletingPasskey}
        onOpenChange={(open) => !open && setDeletingPasskey(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Passkey</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete &quot;
              {deletingPasskey?.name || "this passkey"}&quot;? You will no
              longer be able to use it to sign in to your account.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeletePasskey}
              disabled={isDeleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {isDeleting ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Deleting...
                </>
              ) : (
                "Delete"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
