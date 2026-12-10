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
import { availableChannels } from "../constants";
import { SettingsRow } from "../settings-row";
import { SettingsSection } from "../settings-section";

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
  const [gmailStatus, setGmailStatus] = React.useState<{
    connected: boolean;
    username?: string;
  } | null>(null);
  const [outlookStatus, setOutlookStatus] = React.useState<{
    connected: boolean;
    username?: string;
  } | null>(null);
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
    <TabsContent value="channels" className="space-y-8">
      <SettingsSection title="Integrations">
        {availableChannels.map((channel) => {
          const Icon = channel.icon;
          const isMatrix = channel.id === "matrix";
          const isGmail = channel.id === "gmail";
          const isOutlook = channel.id === "outlook";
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
            ? bridgeStatuses[channel.bridgeType as keyof typeof bridgeStatuses]
            : null;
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
            <SettingsRow
              key={channel.id}
              label={
                <span className="flex items-center gap-2">
                  <Icon className="h-5 w-5 shrink-0" />
                  {channel.name}
                </span>
              }
              description={channel.description}
            >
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
                      className="hover:bg-destructive/10 hover:text-destructive"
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
                <>
                  {isSupportedBridge && matrixConnected && (
                    <Button
                      variant="ghost"
                      size="icon"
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
                    onClick={() => {
                      setSelectedIntegration(channel.id);
                      setIntegrationsOpen(true);
                    }}
                  >
                    Connect
                  </Button>
                </>
              )}
            </SettingsRow>
          );
        })}
      </SettingsSection>

      <SettingsSection
        title="Contact Sync"
        description="Keep your contacts synchronized across all connected platforms."
      >
        <ContactSyncStatus />
      </SettingsSection>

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
