"use client";

import React, { useEffect, useState } from "react";
import { useDesktopClient } from "@/lib/desktop/client";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  CuteLoaderIcon,
  CuteMonitorIcon,
  CuteCheckCircleIcon,
  CuteXCircleIcon,
  CuteRefreshIcon,
} from "@/components/icons/cute-icons";

interface DesktopConnectionProps {
  apiKey: string;
  onMessagesReceived?: (messages: any[]) => void;
}

export function DesktopConnection({
  apiKey,
  onMessagesReceived,
}: DesktopConnectionProps) {
  const { connected, messages, refreshMessages, client } =
    useDesktopClient(apiKey);
  const [loading, setLoading] = useState(false);
  const [permissions, setPermissions] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  // Check permissions on mount
  useEffect(() => {
    if (connected && client) {
      checkPermissions();
    }
  }, [connected]);

  // Notify parent about new messages
  useEffect(() => {
    if (messages.length > 0) {
      onMessagesReceived?.(messages);
    }
  }, [messages, onMessagesReceived]);

  const checkPermissions = async () => {
    try {
      const perms = await client?.checkPermissions();
      setPermissions(perms);
    } catch (err) {
      console.error("Failed to check permissions:", err);
    }
  };

  const handleRefreshMessages = async () => {
    setLoading(true);
    setError(null);
    try {
      await refreshMessages(50);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to refresh messages",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="p-4 space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <CuteMonitorIcon className="h-5 w-5" />
          <h3 className="font-semibold">Desktop Connection</h3>
        </div>
        <Badge variant={connected ? "default" : "secondary"} className="gap-1">
          {connected ? (
            <React.Fragment>
              <CuteCheckCircleIcon className="h-3 w-3" />
              Connected
            </React.Fragment>
          ) : (
            <React.Fragment>
              <CuteXCircleIcon className="h-3 w-3" />
              Disconnected
            </React.Fragment>
          )}
        </Badge>
      </div>

      {connected && permissions && (
        <div className="space-y-2">
          <h4 className="text-sm font-medium text-muted-foreground">
            Permissions
          </h4>
          <div className="grid grid-cols-2 gap-2 text-sm">
            <div className="flex items-center gap-2">
              {permissions.hasFullDiskAccess ? (
                <CuteCheckCircleIcon className="h-3 w-3 text-green-500" />
              ) : (
                <CuteXCircleIcon className="h-3 w-3 text-red-500" />
              )}
              <span>Full Disk Access</span>
            </div>
            <div className="flex items-center gap-2">
              {permissions.hasAutomationPermission ? (
                <CuteCheckCircleIcon className="h-3 w-3 text-green-500" />
              ) : (
                <CuteXCircleIcon className="h-3 w-3 text-red-500" />
              )}
              <span>Messages Automation</span>
            </div>
          </div>

          {(!permissions.hasFullDiskAccess ||
            !permissions.hasAutomationPermission) && (
            <Alert className="mt-2">
              <AlertTitle>Permissions Required</AlertTitle>
              <AlertDescription>
                Please grant the required permissions in System Settings to
                access iMessages.
              </AlertDescription>
            </Alert>
          )}
        </div>
      )}

      {error && (
        <Alert variant="destructive">
          <AlertTitle>Error</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {connected && (
        <Button
          onClick={handleRefreshMessages}
          disabled={loading}
          size="sm"
          className="w-full"
        >
          {loading ? (
            <>
              <CuteLoaderIcon className="mr-2 h-4 w-4 animate-spin" />
              Loading messages...
            </>
          ) : (
            <>
              <CuteRefreshIcon className="mr-2 h-4 w-4" />
              Refresh Messages
            </>
          )}
        </Button>
      )}

      {!connected && (
        <Alert>
          <AlertTitle>Desktop App Required</AlertTitle>
          <AlertDescription>
            Please download and run the AppMeee Desktop companion app to sync
            iMessages.
          </AlertDescription>
        </Alert>
      )}
    </Card>
  );
}
