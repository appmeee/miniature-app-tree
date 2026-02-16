"use client";

import React from "react";
import { TabsContent } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { CuteTrashIcon } from "@/components/icons/cute-icons";
import { CuteRefreshIcon } from "@/components/icons/cute-icons-status";
import { useMatrixCore } from "@/components/providers/matrix/core-provider";
import { useMatrixBridges } from "@/components/providers/matrix/providers/matrix-bridges-provider";
import type { BridgeType } from "@/lib/matrix/client";
import { IntegrationsModal } from "@/components/integrations/integrations-modal";
import { ContactSyncStatus } from "@/components/contacts/contact-sync-status";
import { Separator } from "@/components/ui/separator";
import { availableChannels } from "../constants";

export function ChannelsTab() {
  const { isConnected: matrixConnected } = useMatrixCore();
  const { bridgeStatuses, disconnectBridge, refreshBridgeStatus } =
    useMatrixBridges();
  const [disconnectingBridge, setDisconnectingBridge] = React.useState<
    string | null
  >(null);
  const [refreshingBridge, setRefreshingBridge] = React.useState<string | null>(
    null,
  );
  const [integrationsOpen, setIntegrationsOpen] = React.useState(false);
  const [selectedIntegration, setSelectedIntegration] = React.useState<
    string | undefined
  >();

  // Gmail status (non-Matrix integration)
  const [gmailStatus, setGmailStatus] = React.useState<{
    connected: boolean;
    username?: string;
  } | null>(null);
  // Outlook status (non-Matrix integration)
  const [outlookStatus, setOutlookStatus] = React.useState<{
    connected: boolean;
    username?: string;
  } | null>(null);

  // Fetch Gmail and Outlook status
  React.useEffect(() => {
    fetch("/api/integrations/gmail/status")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data)
          setGmailStatus({
            connected: data.connected,
            username: data.username,
          });
      })
      .catch(() => {});

    fetch("/api/integrations/outlook/status")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data)
          setOutlookStatus({
            connected: data.connected,
            username: data.username,
          });
      })
      .catch(() => {});
  }, []);

  // Handle Gmail disconnect
  const handleGmailDisconnect = async () => {
    setDisconnectingBridge("gmail");
    try {
      const res = await fetch("/api/integrations/gmail/disconnect", {
        method: "POST",
      });
      if (res.ok) {
        setGmailStatus({ connected: false });
      }
    } finally {
      setDisconnectingBridge(null);
    }
  };

  // Handle Outlook disconnect
  const handleOutlookDisconnect = async () => {
    setDisconnectingBridge("outlook");
    try {
      const res = await fetch("/api/integrations/outlook/disconnect", {
        method: "POST",
      });
      if (res.ok) {
        setOutlookStatus({ connected: false });
      }
    } finally {
      setDisconnectingBridge(null);
    }
  };

  return (
    <TabsContent value="channels" className="space-y-6">
      <div>
        <h3 className="text-lg font-medium mb-4">Integrations</h3>
        <div className="space-y-3">
          {availableChannels.map((channel) => {
            const Icon = channel.icon;
            // Get actual connection status
            const isMatrix = channel.id === "matrix";
            const isGmail = channel.id === "gmail";
            const isOutlook = channel.id === "outlook";
            // Check bridgeStatuses for all supported bridge types
            const supportedBridges = [
              "whatsapp",
              "discord",
              "slack",
              "signal",
              "imessage",
              "googlemessages",
              "googlevoice",
              "linkedin",
              "telegram",
              "messenger",
              "instagram",
            ] as const;
            const isSupportedBridge =
              channel.bridgeType &&
              supportedBridges.includes(
                channel.bridgeType as (typeof supportedBridges)[number],
              );
            const bridgeStatus = isSupportedBridge
              ? bridgeStatuses[
                  channel.bridgeType as keyof typeof bridgeStatuses
                ]
              : null;
            // Gmail and Outlook use separate status check (non-Matrix integrations)
            const isConnected = isMatrix
              ? matrixConnected
              : isGmail
                ? (gmailStatus?.connected ?? false)
                : isOutlook
                  ? (outlookStatus?.connected ?? false)
                  : (bridgeStatus?.connected ?? false);
            const connectedUsername = isGmail
              ? gmailStatus?.username
              : isOutlook
                ? outlookStatus?.username
                : bridgeStatus?.username;
            const statusText = isConnected
              ? connectedUsername
                ? `Connected as ${connectedUsername}`
                : "Connected"
              : "Not connected";

            return (
              <div
                key={channel.id}
                className="flex items-center justify-between p-4 rounded-2xl border bg-card hover:bg-accent/50 transition-colors"
              >
                <div className="flex items-center gap-4">
                  <div className="h-12 w-12 rounded-xl bg-muted flex items-center justify-center">
                    <Icon className="h-6 w-6" />
                  </div>
                  <div>
                    <p className="font-medium">{channel.name}</p>
                    <p className="text-sm text-muted-foreground">
                      {channel.description}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  {isConnected ? (
                    <>
                      <div className="flex items-center gap-2">
                        <div className="h-2 w-2 rounded-full bg-green-500" />
                        <span className="text-sm text-muted-foreground">
                          {statusText}
                        </span>
                      </div>
                      {(isSupportedBridge || isGmail || isOutlook) && (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="rounded-xl h-9 w-9 hover:bg-destructive/10 hover:text-destructive"
                          disabled={disconnectingBridge === channel.id}
                          onClick={async () => {
                            if (isGmail) {
                              await handleGmailDisconnect();
                            } else if (isOutlook) {
                              await handleOutlookDisconnect();
                            } else {
                              setDisconnectingBridge(channel.id);
                              try {
                                await disconnectBridge(
                                  channel.bridgeType as BridgeType,
                                );
                              } finally {
                                setDisconnectingBridge(null);
                              }
                            }
                          }}
                        >
                          {disconnectingBridge === channel.id ? (
                            <div className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                          ) : (
                            <CuteTrashIcon className="h-4 w-4 text-muted-foreground" />
                          )}
                        </Button>
                      )}
                    </>
                  ) : (
                    <div className="flex items-center gap-2">
                      {/* Refresh button for Matrix bridges to sync actual connection status */}
                      {isSupportedBridge && matrixConnected && (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="rounded-xl h-9 w-9"
                          disabled={refreshingBridge === channel.id}
                          title="Check connection status"
                          onClick={async () => {
                            setRefreshingBridge(channel.id);
                            try {
                              await refreshBridgeStatus(
                                channel.bridgeType as BridgeType,
                              );
                            } finally {
                              setRefreshingBridge(null);
                            }
                          }}
                        >
                          {refreshingBridge === channel.id ? (
                            <div className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                          ) : (
                            <CuteRefreshIcon className="h-4 w-4 text-muted-foreground" />
                          )}
                        </Button>
                      )}
                      <Button
                        variant="outline"
                        size="sm"
                        className="rounded-xl"
                        onClick={() => {
                          setSelectedIntegration(channel.id);
                          setIntegrationsOpen(true);
                        }}
                      >
                        Connect
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <Separator className="my-6" />

      {/* Contact Sync Section */}
      <div>
        <h3 className="text-lg font-medium mb-4">Contact Sync</h3>
        <p className="text-sm text-muted-foreground mb-4">
          Keep your contacts synchronized across all connected platforms.
        </p>
        <ContactSyncStatus />
      </div>

      {/* Integrations Modal for connecting channels */}
      <IntegrationsModal
        open={integrationsOpen}
        onOpenChange={(open) => {
          setIntegrationsOpen(open);
          if (!open) setSelectedIntegration(undefined);
        }}
        initialPlatform={selectedIntegration}
      />
    </TabsContent>
  );
}
