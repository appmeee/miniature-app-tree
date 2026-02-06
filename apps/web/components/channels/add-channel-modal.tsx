"use client";

import React from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card } from "@/components/ui/card";
import {
  GmailIcon,
  SlackIcon,
  DiscordIcon,
  OutlookIcon,
} from "@/components/icons/channel-icons";
import {
  CuteCheckCircleIcon,
  CuteXCircleIcon,
  CuteLoaderIcon,
  CuteArrowRightIcon,
  CuteShieldIcon,
  CuteZapIcon,
  CuteUsersIcon,
  CuteMessageIcon,
  CuteMailIcon,
  CuteHashIcon,
} from "@/components/icons/cute-icons";
import { cn } from "@/lib/utils";

interface Channel {
  id: string;
  name: string;
  icon: React.ComponentType<{ className?: string; size?: number }>;
  description: string;
  features: string[];
  status?: "connected" | "disconnected" | "syncing";
  accountName?: string;
  color: string;
}

const channels: Channel[] = [
  {
    id: "gmail",
    name: "Gmail",
    icon: GmailIcon,
    description:
      "Connect your Gmail account to sync emails and manage conversations",
    features: [
      "Email sync",
      "Smart replies",
      "Attachment support",
      "Label management",
    ],
    color: "bg-red-500",
  },
  {
    id: "slack",
    name: "Slack",
    icon: SlackIcon,
    description:
      "Integrate your Slack workspace for seamless team communication",
    features: [
      "Channel messages",
      "Direct messages",
      "Thread support",
      "File sharing",
    ],
    color: "bg-purple-600",
  },
  {
    id: "discord",
    name: "Discord",
    icon: DiscordIcon,
    description: "Connect Discord servers and manage your community messages",
    features: [
      "Server channels",
      "Direct messages",
      "Voice channels",
      "Rich embeds",
    ],
    color: "bg-indigo-600",
  },
  {
    id: "outlook",
    name: "Outlook",
    icon: OutlookIcon,
    description:
      "Sync your Outlook emails and calendar for unified productivity",
    features: [
      "Email sync",
      "Calendar integration",
      "Contact sync",
      "Task management",
    ],
    color: "bg-blue-600",
  },
];

interface AddChannelModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  connectedChannels?: string[];
}

export function AddChannelModal({
  open,
  onOpenChange,
  connectedChannels = [],
}: AddChannelModalProps) {
  const [selectedChannel, setSelectedChannel] = React.useState<string | null>(
    null,
  );
  const [isConnecting, setIsConnecting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const handleConnect = async (channelId: string) => {
    setIsConnecting(true);
    setError(null);
    setSelectedChannel(channelId);

    try {
      // For OAuth flows, redirect directly to the auth endpoint
      // The endpoint will handle the OAuth redirect
      window.location.href = `/api/integrations/${channelId}/auth`;
    } catch (error) {
      console.error(`Failed to connect ${channelId}:`, error);
      setError(`Failed to connect to ${channelId}. Please try again.`);
      setIsConnecting(false);
      setSelectedChannel(null);
    }
  };

  const getChannelStatus = (channelId: string) => {
    if (connectedChannels.includes(channelId)) {
      return "connected";
    }
    return "disconnected";
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[85vh] overflow-hidden flex flex-col">
        <DialogHeader className="pb-4 border-b">
          <DialogTitle className="text-2xl font-bold">
            Connect Your Channels
          </DialogTitle>
          <DialogDescription className="text-base">
            Add messaging platforms to unify all your conversations in one place
          </DialogDescription>
        </DialogHeader>

        {/* Security Notice */}
        <Alert className="mx-6 mt-4 bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800">
          <CuteShieldIcon className="h-4 w-4" />
          <AlertDescription className="text-sm">
            <strong>Secure Integration</strong>
            <br />
            We use OAuth 2.0 for secure authentication. Your credentials are
            never stored.
          </AlertDescription>
        </Alert>

        {error && (
          <Alert variant="destructive" className="mx-6 mt-4">
            <CuteXCircleIcon className="h-4 w-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <div className="flex-1 overflow-y-auto px-6 py-4">
          <Tabs defaultValue="available" className="w-full">
            <TabsList className="grid w-full grid-cols-2 mb-6">
              <TabsTrigger value="available">Available Channels</TabsTrigger>
              <TabsTrigger value="connected">
                Connected ({connectedChannels.length})
              </TabsTrigger>
            </TabsList>

            <TabsContent value="available" className="space-y-4">
              <div className="grid gap-4">
                {channels.map((channel) => {
                  const Icon = channel.icon;
                  const status = getChannelStatus(channel.id);
                  const isConnected = status === "connected";
                  const isCurrentlyConnecting =
                    isConnecting && selectedChannel === channel.id;

                  return (
                    <Card
                      key={channel.id}
                      className={cn(
                        "p-6 transition-all duration-200 border-2",
                        isConnected
                          ? "border-green-500 bg-green-50 dark:bg-green-900/10"
                          : "hover:border-primary/50",
                        isCurrentlyConnecting && "opacity-75",
                      )}
                    >
                      <div className="flex items-start gap-6">
                        {/* Channel Icon */}
                        <div
                          className={cn(
                            "flex-shrink-0 w-16 h-16 rounded-xl flex items-center justify-center",
                            channel.color,
                            "text-white",
                          )}
                        >
                          <Icon size={32} />
                        </div>

                        {/* Channel Info */}
                        <div className="flex-1">
                          <div className="flex items-center gap-3 mb-2">
                            <h3 className="text-lg font-semibold">
                              {channel.name}
                            </h3>
                            {isConnected && (
                              <Badge
                                variant="secondary"
                                className="bg-green-100 text-green-700 dark:bg-green-900/20"
                              >
                                <CuteCheckCircleIcon className="w-3 h-3 mr-1" />
                                Connected
                              </Badge>
                            )}
                          </div>

                          <p className="text-muted-foreground mb-4">
                            {channel.description}
                          </p>

                          {/* Features */}
                          <div className="flex flex-wrap gap-2 mb-4">
                            {channel.features.map((feature, index) => (
                              <Badge
                                key={index}
                                variant="outline"
                                className="text-xs"
                              >
                                {feature}
                              </Badge>
                            ))}
                          </div>
                        </div>

                        {/* Connect Button */}
                        <div className="flex-shrink-0">
                          <Button
                            onClick={() => handleConnect(channel.id)}
                            disabled={isConnected || isConnecting}
                            className={cn(
                              "min-w-[140px]",
                              isConnected && "bg-green-600 hover:bg-green-700",
                            )}
                          >
                            {isCurrentlyConnecting ? (
                              <>
                                <CuteLoaderIcon className="mr-2 h-4 w-4 animate-spin" />
                                Connecting...
                              </>
                            ) : isConnected ? (
                              <>
                                <CuteCheckCircleIcon className="mr-2 h-4 w-4" />
                                Connected
                              </>
                            ) : (
                              <>
                                Connect
                                <CuteArrowRightIcon className="ml-2 h-4 w-4" />
                              </>
                            )}
                          </Button>
                        </div>
                      </div>
                    </Card>
                  );
                })}
              </div>

              {/* Coming Soon Section */}
              <div className="mt-8 pt-8 border-t">
                <h3 className="text-lg font-semibold mb-4 text-muted-foreground">
                  Coming Soon
                </h3>
                <div className="grid grid-cols-2 gap-4 opacity-60">
                  <div className="flex items-center gap-3 p-4 border rounded-lg">
                    <CuteMessageIcon className="h-8 w-8 text-blue-500" />
                    <div>
                      <p className="font-medium">Microsoft Teams</p>
                      <p className="text-sm text-muted-foreground">
                        Enterprise collaboration
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 p-4 border rounded-lg">
                    <CuteHashIcon className="h-8 w-8 text-gray-500" />
                    <div>
                      <p className="font-medium">Twitter/X</p>
                      <p className="text-sm text-muted-foreground">
                        Social messaging
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 p-4 border rounded-lg">
                    <CuteMailIcon className="h-8 w-8 text-green-500" />
                    <div>
                      <p className="font-medium">WhatsApp Business</p>
                      <p className="text-sm text-muted-foreground">
                        Customer communication
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 p-4 border rounded-lg">
                    <CuteUsersIcon className="h-8 w-8 text-purple-500" />
                    <div>
                      <p className="font-medium">Telegram</p>
                      <p className="text-sm text-muted-foreground">
                        Secure messaging
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </TabsContent>

            <TabsContent value="connected" className="space-y-4">
              {connectedChannels.length === 0 ? (
                <div className="text-center py-12">
                  <div className="mx-auto w-16 h-16 bg-muted rounded-full flex items-center justify-center mb-4">
                    <CuteZapIcon className="h-8 w-8 text-muted-foreground" />
                  </div>
                  <h3 className="text-lg font-semibold mb-2">
                    No Connected Channels
                  </h3>
                  <p className="text-muted-foreground mb-6">
                    Connect your first channel to start managing all your
                    messages in one place
                  </p>
                  <Button
                    onClick={() => {
                      const tabsList =
                        document.querySelector('[role="tablist"]');
                      const availableTab = tabsList?.querySelector(
                        '[value="available"]',
                      );
                      if (availableTab instanceof HTMLElement) {
                        availableTab.click();
                      }
                    }}
                  >
                    Browse Available Channels
                  </Button>
                </div>
              ) : (
                <div className="space-y-4">
                  {channels
                    .filter((channel) => connectedChannels.includes(channel.id))
                    .map((channel) => {
                      const Icon = channel.icon;
                      return (
                        <Card key={channel.id} className="p-6">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-4">
                              <div
                                className={cn(
                                  "w-12 h-12 rounded-lg flex items-center justify-center",
                                  channel.color,
                                  "text-white",
                                )}
                              >
                                <Icon size={24} />
                              </div>
                              <div>
                                <h4 className="font-semibold">
                                  {channel.name}
                                </h4>
                                <p className="text-sm text-muted-foreground">
                                  Connected • Last synced 5 minutes ago
                                </p>
                              </div>
                            </div>
                            <Button variant="outline" size="sm">
                              Manage
                            </Button>
                          </div>
                        </Card>
                      );
                    })}
                </div>
              )}
            </TabsContent>
          </Tabs>
        </div>

        {/* Footer */}
        <div className="border-t px-6 py-4 flex items-center justify-between bg-muted/30">
          <p className="text-xs text-muted-foreground">
            🔒 Your data is encrypted and secure
          </p>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
