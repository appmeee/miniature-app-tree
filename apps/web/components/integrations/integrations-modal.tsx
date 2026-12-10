"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import {
  GmailIcon,
  SlackIcon,
  DiscordIcon,
  WhatsAppIcon,
  IMessageIcon,
  OutlookIcon,
  TeamsIcon,
  GoogleMessagesIcon,
  GoogleVoiceIcon,
  LinkedInIcon,
  SignalIcon,
  TelegramIcon,
  FacebookMessengerIcon,
  InstagramIcon,
} from "@/components/icons/channel-icons";
import {
  CuteCheckCircleIcon,
  CuteXCircleIcon,
  CuteLoaderIcon,
  CuteArrowLeftIcon,
  CuteExternalLinkIcon,
  CuteCloudIcon,
  CuteMonitorIcon,
  CuteAlertIcon,
  CuteRefreshIcon,
} from "@/components/icons/cute-icons";
import { cn } from "@/lib/utils";
import { useMatrixCore } from "@/components/providers/matrix/core-provider";
import { useMatrixBridges } from "@/components/providers/matrix/providers/matrix-bridges-provider";
import type { BridgeType } from "@/lib/matrix/client";
import { toast } from "sonner";
import { DiscordLogin } from "@/components/integrations/discord-login";
import { SlackLogin } from "@/components/integrations/slack-login";
import { WhatsAppLogin } from "@/components/integrations/whatsapp-login";
import { IMessageLogin } from "@/components/integrations/imessage-login";
import { LinkedInLogin } from "@/components/integrations/linkedin-login";
import { SignalLogin } from "@/components/integrations/signal-login";
import { GoogleMessagesLogin } from "@/components/integrations/google-messages-login";
import { GoogleVoiceLogin } from "@/components/integrations/google-voice-login";
import { TelegramLogin } from "@/components/integrations/telegram-login";
import { MessengerLogin } from "@/components/integrations/messenger-login";
import { InstagramLogin } from "@/components/integrations/instagram-login";

// Platform configuration
interface Platform {
  id: string;
  name: string;
  icon: React.ComponentType<{ className?: string; size?: number }>;
  description: string;
  bridgeType?: BridgeType;
  authType: "oauth" | "qr" | "phone" | "desktop" | "cookie";
  color: string;
  bgColor: string;
  cloudNote?: string;
}

const platforms: Platform[] = [
  {
    id: "discord",
    name: "Discord",
    icon: DiscordIcon,
    description: "Connect your Discord account to receive and send messages",
    bridgeType: "discord",
    authType: "oauth",
    color: "text-indigo-600",
    bgColor: "bg-indigo-100",
    cloudNote:
      "This integration runs on the cloud. Your messages, contacts, and credentials are stored securely in our servers.",
  },
  {
    id: "slack",
    name: "Slack",
    icon: SlackIcon,
    description: "Connect your Slack workspace for team communication",
    bridgeType: "slack",
    authType: "oauth",
    color: "text-purple-600",
    bgColor: "bg-purple-100",
    cloudNote:
      "This integration runs on the cloud. Your messages, contacts, and credentials are stored securely in our servers.",
  },
  {
    id: "gmail",
    name: "Gmail",
    icon: GmailIcon,
    description: "Connect your Gmail account to manage emails",
    authType: "oauth",
    color: "text-red-600",
    bgColor: "bg-red-100",
    cloudNote:
      "This integration runs on the cloud. Your messages, contacts, and credentials are stored securely in our servers.",
  },
  {
    id: "outlook",
    name: "Outlook",
    icon: OutlookIcon,
    description: "Connect your Microsoft Outlook account for emails",
    authType: "oauth",
    color: "text-blue-600",
    bgColor: "bg-blue-100",
    cloudNote:
      "This integration runs on the cloud. Your messages, contacts, and credentials are stored securely in our servers.",
  },
  {
    id: "teams",
    name: "Microsoft Teams",
    icon: TeamsIcon,
    description: "Connect your Microsoft Teams for work communication",
    authType: "oauth",
    color: "text-indigo-600",
    bgColor: "bg-indigo-100",
    cloudNote:
      "This integration runs on the cloud. Your messages, contacts, and credentials are stored securely in our servers.",
  },
  {
    id: "whatsapp",
    name: "WhatsApp",
    icon: WhatsAppIcon,
    description: "Connect your WhatsApp account via QR code",
    bridgeType: "whatsapp",
    authType: "qr",
    color: "text-green-600",
    bgColor: "bg-green-100",
    cloudNote:
      "This integration runs on the cloud. Your messages, contacts, and credentials are stored securely in our servers.",
  },
  {
    id: "signal",
    name: "Signal",
    icon: SignalIcon,
    description: "Connect your Signal account via QR code",
    bridgeType: "signal",
    authType: "qr",
    color: "text-blue-600",
    bgColor: "bg-blue-100",
    cloudNote:
      "This integration runs on the cloud. Your messages, contacts, and credentials are stored securely in our servers.",
  },
  {
    id: "imessage",
    name: "iMessage",
    icon: IMessageIcon,
    description: "Connect iMessage via the desktop app",
    bridgeType: "imessage",
    authType: "desktop",
    color: "text-green-600",
    bgColor: "bg-green-100",
  },
  {
    id: "googlemessages",
    name: "Google Messages",
    icon: GoogleMessagesIcon,
    description: "Connect Google Messages via QR code pairing",
    bridgeType: "googlemessages",
    authType: "qr",
    color: "text-blue-600",
    bgColor: "bg-blue-100",
    cloudNote:
      "This integration runs on the cloud via Matrix bridge. Requires Pro plan or higher.",
  },
  {
    id: "googlevoice",
    name: "Google Voice",
    icon: GoogleVoiceIcon,
    description: "Connect your Google Voice account",
    bridgeType: "googlevoice",
    authType: "oauth",
    color: "text-green-600",
    bgColor: "bg-green-100",
    cloudNote:
      "This integration runs on the cloud via Matrix bridge. Requires Pro plan or higher.",
  },
  {
    id: "linkedin",
    name: "LinkedIn",
    icon: LinkedInIcon,
    description: "Connect your LinkedIn messages",
    bridgeType: "linkedin",
    authType: "oauth",
    color: "text-blue-700",
    bgColor: "bg-blue-100",
    cloudNote:
      "This integration runs on the cloud via Matrix bridge. Requires Pro plan or higher.",
  },
  {
    id: "telegram",
    name: "Telegram",
    icon: TelegramIcon,
    description: "Connect your Telegram account via QR code",
    bridgeType: "telegram",
    authType: "qr",
    color: "text-sky-500",
    bgColor: "bg-sky-100",
    cloudNote:
      "This integration runs on the cloud via Matrix bridge. Requires Pro plan or higher.",
  },
  {
    id: "messenger",
    name: "Messenger",
    icon: FacebookMessengerIcon,
    description: "Connect your Facebook Messenger account",
    bridgeType: "messenger",
    authType: "cookie",
    color: "text-blue-500",
    bgColor: "bg-blue-100",
    cloudNote:
      "This integration runs on the cloud via Matrix bridge. Requires Pro plan or higher.",
  },
  {
    id: "instagram",
    name: "Instagram",
    icon: InstagramIcon,
    description: "Connect your Instagram DMs",
    bridgeType: "instagram",
    authType: "cookie",
    color: "text-pink-500",
    bgColor: "bg-pink-100",
    cloudNote:
      "This integration runs on the cloud via Matrix bridge. Requires Pro plan or higher.",
  },
];

interface IntegrationsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialPlatform?: string;
}

// Email integration status type (non-Matrix integrations)
interface EmailIntegrationStatus {
  connected: boolean;
  username?: string;
  name?: string;
  lastSyncAt?: string;
  error?: string;
}

export function IntegrationsModal({
  open,
  onOpenChange,
  initialPlatform,
}: IntegrationsModalProps) {
  const [selectedPlatform, setSelectedPlatform] = useState<Platform | null>(
    null,
  );
  const [isConnecting, setIsConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [gmailStatus, setGmailStatus] = useState<EmailIntegrationStatus | null>(
    null,
  );
  const [outlookStatus, setOutlookStatus] =
    useState<EmailIntegrationStatus | null>(null);
  const [teamsStatus, setTeamsStatus] = useState<EmailIntegrationStatus | null>(
    null,
  );

  const { isConnected: matrixConnected } = useMatrixCore();
  const {
    bridgeStatuses,
    sendBridgeCommand,
    refreshBridgeStatus,
    setBridgeConnected,
  } = useMatrixBridges();

  // Store refreshBridgeStatus in a ref to avoid infinite loops
  // (refreshBridgeStatus changes identity when bridgeStatuses updates, which it does after refresh)
  const refreshBridgeStatusRef = useRef(refreshBridgeStatus);
  refreshBridgeStatusRef.current = refreshBridgeStatus;

  // Fetch Gmail status (non-Matrix integration)
  const fetchGmailStatus = useCallback(async () => {
    try {
      const res = await fetch("/api/integrations/gmail/status");
      if (res.ok) {
        const data = await res.json();
        setGmailStatus(data);
      }
    } catch (err) {
      console.error("Failed to fetch Gmail status:", err);
    }
  }, []);

  // Fetch Outlook status (non-Matrix integration)
  const fetchOutlookStatus = useCallback(async () => {
    try {
      const res = await fetch("/api/integrations/outlook/status");
      if (res.ok) {
        const data = await res.json();
        setOutlookStatus(data);
      }
    } catch (err) {
      console.error("Failed to fetch Outlook status:", err);
    }
  }, []);

  // Fetch Teams status (non-Matrix integration)
  const fetchTeamsStatus = useCallback(async () => {
    try {
      const res = await fetch("/api/integrations/teams/status");
      if (res.ok) {
        const data = await res.json();
        setTeamsStatus(data);
      }
    } catch (err) {
      console.error("Failed to fetch Teams status:", err);
    }
  }, []);

  // Fetch email integration statuses when modal opens
  useEffect(() => {
    if (open) {
      fetchGmailStatus();
      fetchOutlookStatus();
      fetchTeamsStatus();
    }
  }, [open, fetchGmailStatus, fetchOutlookStatus, fetchTeamsStatus]);

  // Refresh only the selected platform's bridge status when modal opens (if already connected)
  // Uses ref to avoid infinite loops (refreshBridgeStatus changes identity after each refresh)
  // IMPORTANT: Only refresh if we think the bridge is already connected - this avoids sending
  // unnecessary "ping" commands to the bridge bot for new connections
  useEffect(() => {
    if (open && matrixConnected && selectedPlatform?.bridgeType) {
      const currentStatus = bridgeStatuses[selectedPlatform.bridgeType];
      // Only refresh status if we think it's connected (verifies actual status)
      // For new connections, we don't need to ping - just show the login UI
      if (currentStatus?.connected) {
        refreshBridgeStatusRef
          .current(selectedPlatform.bridgeType)
          .catch((err) => {
            console.log(
              `[Integrations] Bridge ${selectedPlatform.bridgeType} status refresh skipped:`,
              err,
            );
          });
      }
    }
  }, [open, matrixConnected, selectedPlatform?.bridgeType, bridgeStatuses]);

  // Handle initial platform selection
  useEffect(() => {
    if (open && initialPlatform) {
      const platform = platforms.find((p) => p.id === initialPlatform);
      if (platform) {
        setSelectedPlatform(platform);
      }
    } else if (!open) {
      // Reset state when modal closes
      setSelectedPlatform(null);
      setError(null);
      setIsConnecting(false);
    }
  }, [open, initialPlatform]);

  // Get bridge status for a platform
  const getBridgeStatus = useCallback(
    (platform: Platform) => {
      // Gmail uses direct OAuth, not Matrix bridge
      if (platform.id === "gmail") {
        return gmailStatus
          ? {
              connected: gmailStatus.connected,
              username: gmailStatus.username,
              error: gmailStatus.error,
            }
          : null;
      }
      // Outlook uses direct OAuth, not Matrix bridge
      if (platform.id === "outlook") {
        return outlookStatus
          ? {
              connected: outlookStatus.connected,
              username: outlookStatus.username,
              error: outlookStatus.error,
            }
          : null;
      }
      // Teams uses direct OAuth, not Matrix bridge
      if (platform.id === "teams") {
        return teamsStatus
          ? {
              connected: teamsStatus.connected,
              username: teamsStatus.username,
              error: teamsStatus.error,
            }
          : null;
      }
      if (!platform.bridgeType) return null;
      return bridgeStatuses[platform.bridgeType];
    },
    [bridgeStatuses, gmailStatus, outlookStatus, teamsStatus],
  );

  // Handle OAuth login - redirects to platform's OAuth page
  const handleOAuthLogin = useCallback(
    async (platform: Platform) => {
      setIsConnecting(true);
      setError(null);

      // For Discord, redirect to Discord OAuth
      if (platform.id === "discord") {
        try {
          // Redirect to our Discord OAuth endpoint which will redirect to Discord
          window.location.href = `/api/integrations/discord/auth`;
        } catch (err) {
          setError("Failed to initiate Discord login");
          setIsConnecting(false);
        }
        return;
      }

      // For other platforms with Matrix bridges, try login command
      if (platform.bridgeType && matrixConnected) {
        try {
          console.log(
            `[Integrations] Sending login command to ${platform.bridgeType} bridge...`,
          );
          const roomId = await sendBridgeCommand(platform.bridgeType, "login");
          console.log(`[Integrations] Login command sent to room ${roomId}`);

          toast.success("Login initiated", {
            description: `Check your inbox for login instructions.`,
            duration: 5000,
          });

          setTimeout(() => {
            onOpenChange(false);
          }, 2000);

          setIsConnecting(false);
        } catch (err) {
          console.error("[Integrations] Login error:", err);
          setError("Login failed. Make sure Matrix is connected.");
          setIsConnecting(false);
        }
      } else {
        // For non-Matrix OAuth (Gmail), redirect to OAuth endpoint
        try {
          window.location.href = `/api/integrations/${platform.id}/auth`;
        } catch (err) {
          setError("Failed to initiate login");
          setIsConnecting(false);
        }
      }
    },
    [matrixConnected, sendBridgeCommand, onOpenChange],
  );

  // Handle logout
  const handleLogout = useCallback(
    async (platform: Platform) => {
      console.log(
        "[Integrations] handleLogout called for:",
        platform.id,
        platform.bridgeType,
      );

      setIsConnecting(true);
      setError(null);

      try {
        // Gmail uses REST API (direct OAuth, not Matrix bridge)
        if (platform.id === "gmail") {
          console.log("[Integrations] Using REST API for Gmail disconnect");
          const response = await fetch("/api/integrations/gmail/disconnect", {
            method: "POST",
            credentials: "include",
          });

          if (!response.ok) {
            const data = await response.json();
            throw new Error(data.error || "Failed to disconnect");
          }

          // Update local state
          setGmailStatus({ connected: false });
        } else if (platform.id === "outlook") {
          // Outlook uses REST API (direct OAuth, not Matrix bridge)
          console.log("[Integrations] Using REST API for Outlook disconnect");
          const response = await fetch("/api/integrations/outlook/disconnect", {
            method: "POST",
            credentials: "include",
          });

          if (!response.ok) {
            const data = await response.json();
            throw new Error(data.error || "Failed to disconnect");
          }

          // Update local state
          setOutlookStatus({ connected: false });
        } else if (platform.id === "teams") {
          // Teams uses REST API (direct OAuth, not Matrix bridge)
          console.log("[Integrations] Using REST API for Teams disconnect");
          const response = await fetch("/api/integrations/teams/disconnect", {
            method: "POST",
            credentials: "include",
          });

          if (!response.ok) {
            const data = await response.json();
            throw new Error(data.error || "Failed to disconnect");
          }

          // Update local state
          setTeamsStatus({ connected: false });
        } else if (platform.id === "imessage") {
          // iMessage uses REST API (client-side integration, not Matrix bridge)
          console.log("[Integrations] Using REST API for iMessage disconnect");
          const response = await fetch(
            "/api/integrations/imessage/disconnect",
            {
              method: "POST",
              credentials: "include",
            },
          );

          if (!response.ok) {
            const data = await response.json();
            throw new Error(data.error || "Failed to disconnect");
          }

          // Update local state
          setBridgeConnected("imessage", false);
        } else if (platform.bridgeType && matrixConnected) {
          // Other bridges use Matrix bridge commands
          await sendBridgeCommand(platform.bridgeType, "logout");
          // Update local state and DB - this persists disconnect across page reloads
          setBridgeConnected(platform.bridgeType, false);
        } else if (platform.bridgeType) {
          throw new Error("Matrix not connected");
        }

        toast.success("Logged out", {
          description: `Disconnected from ${platform.name}`,
        });

        // Don't auto-refresh after logout - status is already set to disconnected
        // User can manually refresh if needed, and reconnecting requires explicit action
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to logout");
      } finally {
        setIsConnecting(false);
      }
    },
    [matrixConnected, sendBridgeCommand, setBridgeConnected],
  );

  // Handle refresh status AND trigger sync
  const handleRefresh = useCallback(
    async (platform: Platform) => {
      try {
        // Gmail: trigger sync then refresh status
        if (platform.id === "gmail") {
          toast.info("Syncing emails...", { id: "gmail-sync" });
          try {
            const syncRes = await fetch("/api/integrations/gmail/sync", {
              method: "POST",
            });
            if (syncRes.ok) {
              const result = await syncRes.json();
              toast.success(`Synced ${result.synced || 0} emails`, {
                id: "gmail-sync",
              });
            } else {
              toast.error("Sync failed", { id: "gmail-sync" });
            }
          } catch (syncErr) {
            console.error("Gmail sync error:", syncErr);
            toast.error("Sync failed", { id: "gmail-sync" });
          }
          await fetchGmailStatus();
          return;
        }

        // Outlook: trigger sync then refresh status
        if (platform.id === "outlook") {
          toast.info("Syncing emails...", { id: "outlook-sync" });
          try {
            const syncRes = await fetch("/api/integrations/outlook/sync", {
              method: "POST",
            });
            if (syncRes.ok) {
              const result = await syncRes.json();
              toast.success(`Synced ${result.synced || 0} emails`, {
                id: "outlook-sync",
              });
            } else {
              toast.error("Sync failed", { id: "outlook-sync" });
            }
          } catch (syncErr) {
            console.error("Outlook sync error:", syncErr);
            toast.error("Sync failed", { id: "outlook-sync" });
          }
          await fetchOutlookStatus();
          return;
        }

        // Teams uses REST API
        if (platform.id === "teams") {
          await fetchTeamsStatus();
          toast.info("Status refreshed");
          return;
        }

        // Discord: trigger full sync (auto-bridge guilds + sync messages)
        if (platform.id === "discord") {
          toast.info("Syncing Discord servers...", { id: "discord-sync" });
          try {
            const syncRes = await fetch("/api/integrations/discord/sync", {
              method: "POST",
            });
            if (syncRes.ok) {
              const result = await syncRes.json();
              const parts: string[] = [];
              if (result.bridged > 0)
                parts.push(
                  `${result.bridged} new server${result.bridged > 1 ? "s" : ""} joined`,
                );
              if (result.synced > 0)
                parts.push(
                  `${result.synced} message${result.synced > 1 ? "s" : ""} synced`,
                );
              if (result.channels > 0)
                parts.push(
                  `${result.channels} channel${result.channels > 1 ? "s" : ""}`,
                );

              const message =
                parts.length > 0 ? parts.join(", ") : "Already up to date";
              const limitNote =
                result.guildLimit !== "unlimited" && result.skippedBridging > 0
                  ? ` (${result.skippedBridging} skipped - upgrade for more)`
                  : "";

              toast.success(message + limitNote, { id: "discord-sync" });
            } else {
              const errorData = await syncRes.json();
              toast.error(errorData.error || "Sync failed", {
                id: "discord-sync",
              });
            }
          } catch (syncErr) {
            console.error("Discord sync error:", syncErr);
            toast.error("Sync failed", { id: "discord-sync" });
          }
          if (platform.bridgeType) {
            await refreshBridgeStatus(platform.bridgeType);
          }
          return;
        }

        // Slack: trigger full sync (similar to Discord)
        if (platform.id === "slack") {
          toast.info("Syncing Slack...", { id: "slack-sync" });
          try {
            const syncRes = await fetch("/api/integrations/slack/sync", {
              method: "POST",
            });
            if (syncRes.ok) {
              const result = await syncRes.json();
              toast.success(
                `Synced ${result.synced || 0} messages from ${result.channels || 0} channels`,
                { id: "slack-sync" },
              );
            } else {
              const errorData = await syncRes.json();
              toast.error(errorData.error || "Sync failed", {
                id: "slack-sync",
              });
            }
          } catch (syncErr) {
            console.error("Slack sync error:", syncErr);
            toast.error("Sync failed", { id: "slack-sync" });
          }
          if (platform.bridgeType) {
            await refreshBridgeStatus(platform.bridgeType);
          }
          return;
        }

        // Other platforms with Matrix bridges - just refresh status
        if (!platform.bridgeType) return;

        await refreshBridgeStatus(platform.bridgeType);
        toast.info("Status refreshed");
      } catch (err) {
        console.error("Refresh error:", err);
      }
    },
    [
      refreshBridgeStatus,
      fetchGmailStatus,
      fetchOutlookStatus,
      fetchTeamsStatus,
    ],
  );

  // Render platform list view
  const renderPlatformList = () => (
    <div className="space-y-3 p-1">
      {platforms.map((platform) => {
        const Icon = platform.icon;
        const status = getBridgeStatus(platform);
        const isConnectedToPlatform = status?.connected;

        return (
          <Card
            key={platform.id}
            className={cn(
              "p-4 cursor-pointer transition-all hover:shadow-md border-2",
              isConnectedToPlatform
                ? "border-green-200 bg-green-50/50"
                : "hover:border-primary/30",
            )}
            onClick={() => setSelectedPlatform(platform)}
          >
            <div className="flex items-center gap-4">
              <div
                className={cn(
                  "w-12 h-12 rounded-xl flex items-center justify-center",
                  platform.bgColor,
                )}
              >
                <Icon className={cn("h-6 w-6", platform.color)} />
              </div>

              <div className="flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="font-semibold">{platform.name}</h3>
                  {isConnectedToPlatform && (
                    <Badge
                      variant="secondary"
                      className="bg-green-100 text-green-700 text-xs"
                    >
                      <CuteCheckCircleIcon className="w-3 h-3 mr-1" />
                      Connected
                    </Badge>
                  )}
                </div>
                <p className="text-sm text-muted-foreground">
                  {isConnectedToPlatform && status?.username
                    ? `Logged in as ${status.username}`
                    : platform.description}
                </p>
              </div>
            </div>
          </Card>
        );
      })}
    </div>
  );

  // Render platform detail view
  const renderPlatformDetail = () => {
    if (!selectedPlatform) return null;

    const Icon = selectedPlatform.icon;
    const status = getBridgeStatus(selectedPlatform);
    const isConnectedToPlatform = status?.connected;

    return (
      <div className="space-y-6">
        {/* Header with icon */}
        <div className="text-center space-y-4">
          <div
            className={cn(
              "w-20 h-20 rounded-2xl flex items-center justify-center mx-auto",
              selectedPlatform.bgColor,
            )}
          >
            <Icon className={cn("h-10 w-10", selectedPlatform.color)} />
          </div>

          <div>
            <h2 className="text-2xl font-bold">{selectedPlatform.name}</h2>
            <p className="text-muted-foreground mt-1">
              {isConnectedToPlatform
                ? `Connected${status?.username ? ` as ${status.username}` : ""}`
                : selectedPlatform.description}
            </p>
          </div>
        </div>

        {/* Error display */}
        {error && (
          <div className="flex items-center gap-2 p-3 rounded-lg bg-red-50 text-red-700 text-sm">
            <CuteAlertIcon className="h-4 w-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Connection status */}
        {status?.error && !error && (
          <div className="flex items-center gap-2 p-3 rounded-lg bg-yellow-50 text-yellow-700 text-sm">
            <CuteAlertIcon className="h-4 w-4 flex-shrink-0" />
            <span>{status.error}</span>
          </div>
        )}

        <Separator />

        {/* Login form based on auth type */}
        {!isConnectedToPlatform ? (
          <div className="space-y-4">
            {/* Discord uses custom QR/browser login */}
            {selectedPlatform.id === "discord" && (
              <DiscordLogin
                onSuccess={() => {
                  toast.success("Discord connected", {
                    description: "Your account has been linked successfully.",
                  });
                  if (selectedPlatform.bridgeType) {
                    refreshBridgeStatus(selectedPlatform.bridgeType);
                  }
                  setTimeout(() => onOpenChange(false), 1500);
                }}
                onError={(err) => setError(err)}
              />
            )}

            {/* Slack uses OAuth via Matrix bridge */}
            {selectedPlatform.id === "slack" && (
              <SlackLogin
                onSuccess={() => {
                  toast.success("Slack connected", {
                    description: "Your workspace has been linked successfully.",
                  });
                  if (selectedPlatform.bridgeType) {
                    refreshBridgeStatus(selectedPlatform.bridgeType);
                  }
                  setTimeout(() => onOpenChange(false), 1500);
                }}
                onError={(err) => setError(err)}
              />
            )}

            {/* WhatsApp uses QR code via Matrix bridge */}
            {selectedPlatform.id === "whatsapp" && (
              <WhatsAppLogin
                onSuccess={() => {
                  toast.success("WhatsApp connected", {
                    description: "Your account has been linked successfully.",
                  });
                  if (selectedPlatform.bridgeType) {
                    refreshBridgeStatus(selectedPlatform.bridgeType);
                  }
                  setTimeout(() => onOpenChange(false), 1500);
                }}
                onError={(err) => setError(err)}
              />
            )}

            {/* iMessage uses desktop bridge */}
            {selectedPlatform.id === "imessage" && (
              <IMessageLogin
                onSuccess={() => {
                  toast.success("iMessage connected", {
                    description: "Your messages are now syncing.",
                  });
                  if (selectedPlatform.bridgeType) {
                    refreshBridgeStatus(selectedPlatform.bridgeType);
                  }
                  setTimeout(() => onOpenChange(false), 1500);
                }}
                onError={(err) => setError(err)}
              />
            )}

            {/* LinkedIn uses browser extension + Matrix bridge */}
            {selectedPlatform.id === "linkedin" && (
              <LinkedInLogin
                onSuccess={() => {
                  toast.success("LinkedIn connected", {
                    description: "Your messages are now syncing.",
                  });
                  if (selectedPlatform.bridgeType) {
                    refreshBridgeStatus(selectedPlatform.bridgeType);
                  }
                  setTimeout(() => onOpenChange(false), 1500);
                }}
                onError={(err) => setError(err)}
              />
            )}

            {/* Signal uses QR code via Matrix bridge */}
            {selectedPlatform.id === "signal" && (
              <SignalLogin
                onSuccess={() => {
                  toast.success("Signal connected", {
                    description: "Your account has been linked successfully.",
                  });
                  if (selectedPlatform.bridgeType) {
                    refreshBridgeStatus(selectedPlatform.bridgeType);
                  }
                  setTimeout(() => onOpenChange(false), 1500);
                }}
                onError={(err) => setError(err)}
              />
            )}

            {/* Google Messages uses QR code via Matrix bridge */}
            {selectedPlatform.id === "googlemessages" && (
              <GoogleMessagesLogin
                onSuccess={() => {
                  toast.success("Google Messages connected", {
                    description: "Your messages are now syncing.",
                  });
                  if (selectedPlatform.bridgeType) {
                    refreshBridgeStatus(selectedPlatform.bridgeType);
                  }
                  setTimeout(() => onOpenChange(false), 1500);
                }}
                onError={(err) => setError(err)}
              />
            )}

            {/* Google Voice uses OAuth via Matrix bridge */}
            {selectedPlatform.id === "googlevoice" && (
              <GoogleVoiceLogin
                onSuccess={() => {
                  toast.success("Google Voice connected", {
                    description: "Your calls and texts are now syncing.",
                  });
                  if (selectedPlatform.bridgeType) {
                    refreshBridgeStatus(selectedPlatform.bridgeType);
                  }
                  setTimeout(() => onOpenChange(false), 1500);
                }}
                onError={(err) => setError(err)}
              />
            )}

            {/* Telegram uses QR code via Matrix bridge */}
            {selectedPlatform.id === "telegram" && (
              <TelegramLogin
                onSuccess={() => {
                  toast.success("Telegram connected", {
                    description: "Your account has been linked successfully.",
                  });
                  if (selectedPlatform.bridgeType) {
                    refreshBridgeStatus(selectedPlatform.bridgeType);
                  }
                  setTimeout(() => onOpenChange(false), 1500);
                }}
                onError={(err) => setError(err)}
              />
            )}

            {/* Messenger uses cookie-based auth */}
            {selectedPlatform.id === "messenger" && (
              <MessengerLogin
                onSuccess={() => {
                  toast.success("Messenger connected", {
                    description: "Your account has been linked successfully.",
                  });
                  if (selectedPlatform.bridgeType) {
                    refreshBridgeStatus(selectedPlatform.bridgeType);
                  }
                  setTimeout(() => onOpenChange(false), 1500);
                }}
                onError={(err) => setError(err)}
              />
            )}

            {/* Instagram uses cookie-based auth */}
            {selectedPlatform.id === "instagram" && (
              <InstagramLogin
                onSuccess={() => {
                  toast.success("Instagram connected", {
                    description: "Your account has been linked successfully.",
                  });
                  if (selectedPlatform.bridgeType) {
                    refreshBridgeStatus(selectedPlatform.bridgeType);
                  }
                  setTimeout(() => onOpenChange(false), 1500);
                }}
                onError={(err) => setError(err)}
              />
            )}

            {/* Gmail uses OAuth redirect */}
            {selectedPlatform.id === "gmail" && (
              <Button
                className="w-full h-12 text-base"
                onClick={() => {
                  setIsConnecting(true);
                  window.location.href = "/api/integrations/gmail/auth";
                }}
                disabled={isConnecting}
              >
                {isConnecting ? (
                  <>
                    <CuteLoaderIcon className="mr-2 h-5 w-5 animate-spin" />
                    Connecting...
                  </>
                ) : (
                  <>
                    <GmailIcon className="mr-2 h-5 w-5" />
                    Connect Gmail Account
                  </>
                )}
              </Button>
            )}

            {/* Outlook uses OAuth redirect */}
            {selectedPlatform.id === "outlook" && (
              <Button
                className="w-full h-12 text-base"
                onClick={() => {
                  setIsConnecting(true);
                  window.location.href = "/api/integrations/outlook/auth";
                }}
                disabled={isConnecting}
              >
                {isConnecting ? (
                  <>
                    <CuteLoaderIcon className="mr-2 h-5 w-5 animate-spin" />
                    Connecting...
                  </>
                ) : (
                  <>
                    <OutlookIcon className="mr-2 h-5 w-5" />
                    Connect Outlook Account
                  </>
                )}
              </Button>
            )}

            {/* Teams uses OAuth redirect */}
            {selectedPlatform.id === "teams" && (
              <Button
                className="w-full h-12 text-base"
                onClick={() => {
                  setIsConnecting(true);
                  window.location.href = "/api/integrations/teams/auth";
                }}
                disabled={isConnecting}
              >
                {isConnecting ? (
                  <>
                    <CuteLoaderIcon className="mr-2 h-5 w-5 animate-spin" />
                    Connecting...
                  </>
                ) : (
                  <>
                    <TeamsIcon className="mr-2 h-5 w-5" />
                    Connect Microsoft Teams
                  </>
                )}
              </Button>
            )}

            {/* Other platforms use OAuth redirect */}
            {selectedPlatform.authType === "oauth" &&
              selectedPlatform.id !== "discord" &&
              selectedPlatform.id !== "slack" &&
              selectedPlatform.id !== "gmail" &&
              selectedPlatform.id !== "outlook" &&
              selectedPlatform.id !== "teams" &&
              selectedPlatform.id !== "linkedin" &&
              selectedPlatform.id !== "googlevoice" && (
                <Button
                  className="w-full h-12 text-base"
                  onClick={() => handleOAuthLogin(selectedPlatform)}
                  disabled={isConnecting}
                >
                  {isConnecting ? (
                    <>
                      <CuteLoaderIcon className="mr-2 h-5 w-5 animate-spin" />
                      Connecting...
                    </>
                  ) : (
                    <>
                      Log in with {selectedPlatform.name}
                      <CuteExternalLinkIcon className="ml-2 h-4 w-4" />
                    </>
                  )}
                </Button>
              )}

            {selectedPlatform.authType === "desktop" &&
              selectedPlatform.id !== "imessage" && (
                <div className="text-center space-y-4">
                  <div className="p-4 rounded-lg bg-muted/50">
                    <CuteMonitorIcon className="h-8 w-8 mx-auto mb-2 text-muted-foreground" />
                    <p className="text-sm text-muted-foreground">
                      {selectedPlatform.name} requires the desktop app for
                      secure access.
                    </p>
                  </div>
                  <Button variant="outline" className="w-full">
                    Download Desktop App
                  </Button>
                </div>
              )}
          </div>
        ) : (
          /* Connected state - show manage options */
          <div className="space-y-4">
            <div className="flex items-center justify-center gap-2 p-4 rounded-lg bg-green-50">
              <CuteCheckCircleIcon className="h-5 w-5 text-green-600" />
              <span className="font-medium text-green-700">
                Connected{status?.username ? ` as ${status.username}` : ""}
              </span>
            </div>

            <div className="flex gap-2">
              <Button
                variant="outline"
                className="flex-1"
                onClick={() => handleRefresh(selectedPlatform)}
                disabled={isConnecting}
              >
                <CuteRefreshIcon
                  className={cn("mr-2 h-4 w-4", isConnecting && "animate-spin")}
                />
                Refresh
              </Button>
              <Button
                variant="outline"
                className="flex-1 text-red-600 hover:bg-red-50"
                onClick={() => handleLogout(selectedPlatform)}
                disabled={isConnecting}
              >
                <CuteXCircleIcon className="mr-2 h-4 w-4" />
                Disconnect
              </Button>
            </div>

            {/* Slack multi-workspace: Add Another Workspace */}
            {selectedPlatform.id === "slack" && (
              <>
                <Separator />
                <div className="space-y-3">
                  <p className="text-sm text-muted-foreground text-center">
                    Connect to additional Slack workspaces
                  </p>
                  <SlackLogin
                    onSuccess={() => {
                      toast.success("Workspace added", {
                        description:
                          "Your additional workspace has been linked.",
                      });
                      if (selectedPlatform.bridgeType) {
                        refreshBridgeStatus(selectedPlatform.bridgeType);
                      }
                    }}
                    onError={(err) => setError(err)}
                  />
                </div>
              </>
            )}

            {/* Discord: Manage synced servers */}
            {selectedPlatform.id === "discord" && (
              <>
                <Separator />
                <div className="space-y-3">
                  <p className="text-sm text-muted-foreground text-center">
                    Manage which servers sync to your inbox
                  </p>
                  <DiscordLogin
                    manageOnly
                    onSuccess={() => {
                      toast.success("Server sync updated", {
                        description: "Your server preferences have been saved.",
                      });
                      onOpenChange(false);
                    }}
                    onError={(err) => setError(err)}
                  />
                </div>
              </>
            )}
          </div>
        )}

        {/* Cloud notice */}
        {selectedPlatform.cloudNote && (
          <>
            <Separator />
            <div className="flex items-start gap-3 text-sm text-muted-foreground">
              <CuteCloudIcon className="h-4 w-4 mt-0.5 flex-shrink-0" />
              <div>
                <p className="font-medium text-foreground mb-1">
                  This integration runs on the cloud.
                </p>
                <p>{selectedPlatform.cloudNote}</p>
                <button className="text-primary hover:underline mt-1">
                  Learn more.
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[90vh] flex flex-col">
        <DialogHeader className="space-y-3">
          {selectedPlatform && (
            <Button
              variant="ghost"
              size="sm"
              className="absolute left-4 top-4 p-2 h-auto"
              onClick={() => {
                // If opened from a specific channel click, close the modal entirely
                // Otherwise, go back to the platform list
                if (initialPlatform) {
                  onOpenChange(false);
                } else {
                  setSelectedPlatform(null);
                  setError(null);
                }
              }}
            >
              <CuteArrowLeftIcon className="h-4 w-4" />
            </Button>
          )}
          <DialogTitle className="text-center">
            {selectedPlatform ? "Add an account" : "Connect Your Accounts"}
          </DialogTitle>
          <DialogDescription className="text-center text-muted-foreground">
            {selectedPlatform
              ? "Follow the steps to connect your account."
              : "Choose a platform to connect."}
          </DialogDescription>
        </DialogHeader>

        <div className="mt-2 overflow-y-auto flex-1 -mx-6 px-6">
          {selectedPlatform ? renderPlatformDetail() : renderPlatformList()}
        </div>
      </DialogContent>
    </Dialog>
  );
}
