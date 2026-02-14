"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import {
  CuteLinkIcon,
  CuteGlobeIcon,
  CuteAlertIcon,
  CuteRefreshIcon,
  CuteShieldIcon,
} from "@/components/icons/cute-icons";
import { useOpenClaw } from "@/hooks/use-openclaw";

export function OpenClawSection() {
  const {
    status,
    isLoading,
    error,
    connect,
    disconnect,
    verify,
    testConnection,
  } = useOpenClaw();

  const [showForm, setShowForm] = useState(false);
  const [gatewayUrl, setGatewayUrl] = useState("http://localhost:18789");
  const [webhookToken, setWebhookToken] = useState("");
  const [riskAcknowledged, setRiskAcknowledged] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [isDisconnecting, setIsDisconnecting] = useState(false);

  const handleConnect = async () => {
    if (!riskAcknowledged) {
      toast.error("You must acknowledge the risk disclaimer");
      return;
    }
    if (!gatewayUrl || !webhookToken) {
      toast.error("Gateway URL and token are required");
      return;
    }

    setIsConnecting(true);
    try {
      await connect(gatewayUrl, webhookToken);
      toast.success("Connected — now verify your agent");
      setShowForm(false);
      setWebhookToken("");
    } catch {
      toast.error("Failed to connect OpenClaw agent");
    } finally {
      setIsConnecting(false);
    }
  };

  const handleVerify = async () => {
    setIsVerifying(true);
    try {
      const result = await verify();
      if (result.verified) {
        toast.success("Agent verified successfully!");
      } else {
        toast.error(`Verification failed: ${result.error}`);
      }
    } catch {
      toast.error("Verification failed");
    } finally {
      setIsVerifying(false);
    }
  };

  const handleTest = async () => {
    setIsTesting(true);
    try {
      const result = await testConnection();
      if (result.reachable) {
        toast.success(`Gateway reachable (${result.latencyMs}ms)`);
      } else {
        toast.error(`Gateway unreachable: ${result.error}`);
      }
    } catch {
      toast.error("Connection test failed");
    } finally {
      setIsTesting(false);
    }
  };

  const handleDisconnect = async () => {
    setIsDisconnecting(true);
    try {
      await disconnect();
      toast.success("OpenClaw agent disconnected");
    } catch {
      toast.error("Failed to disconnect");
    } finally {
      setIsDisconnecting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="py-4">
        <div className="h-4 w-4 animate-spin rounded-full border-2 border-primary border-t-transparent mx-auto" />
      </div>
    );
  }

  const isConnected = status?.connected && status?.isActive;
  const isVerified = status?.isVerified;
  const pendingVerification = isConnected && !isVerified;

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <CuteLinkIcon className="h-5 w-5 text-orange-500" />
        <h3 className="text-lg font-medium">OpenClaw Agent</h3>
        {isConnected && isVerified && (
          <Badge className="bg-green-500/20 text-green-700 dark:text-green-400 border-green-500/30">
            Verified
          </Badge>
        )}
        {pendingVerification && (
          <Badge className="bg-amber-500/20 text-amber-700 dark:text-amber-400 border-amber-500/30">
            Unverified
          </Badge>
        )}
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/20 text-destructive text-sm">
          {error}
        </div>
      )}

      {isConnected ? (
        <div className="space-y-4">
          {/* Verification warning banner */}
          {pendingVerification && (
            <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/30">
              <div className="flex items-start gap-2">
                <CuteShieldIcon className="h-4 w-4 text-amber-600 flex-shrink-0 mt-0.5" />
                <div className="flex-1">
                  <p className="text-sm font-medium text-amber-700 dark:text-amber-400">
                    Agent not verified
                  </p>
                  <p className="text-xs text-amber-700/80 dark:text-amber-400/80 mt-1">
                    Verify your agent by sending a challenge to the gateway.
                    This confirms you control the OpenClaw instance at this URL.
                  </p>
                  <Button
                    size="sm"
                    onClick={handleVerify}
                    disabled={isVerifying}
                    className="mt-2 bg-amber-600 hover:bg-amber-700 text-white"
                  >
                    {isVerifying ? (
                      <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent mr-1.5" />
                    ) : (
                      <CuteShieldIcon className="h-3.5 w-3.5 mr-1.5" />
                    )}
                    Verify Agent
                  </Button>
                </div>
              </div>
            </div>
          )}

          {/* Connected state */}
          <div
            className={cn(
              "p-4 rounded-xl border",
              isVerified
                ? "bg-green-500/5 border-green-500/20"
                : "bg-muted/50 border-border",
            )}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-orange-500 to-amber-500 flex items-center justify-center">
                  <CuteGlobeIcon className="h-5 w-5 text-white" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <p className="font-medium text-sm">Gateway</p>
                    {isVerified && (
                      <CuteShieldIcon className="h-3.5 w-3.5 text-green-600" />
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground font-mono">
                    {status.gatewayUrl}
                  </p>
                </div>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={handleTest}
                disabled={isTesting}
              >
                {isTesting ? (
                  <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent mr-1.5" />
                ) : (
                  <CuteRefreshIcon className="h-3.5 w-3.5 mr-1.5" />
                )}
                Test
              </Button>
            </div>
            {status.verifiedAt && (
              <p className="text-xs text-green-600 dark:text-green-400 mt-2">
                Verified {new Date(status.verifiedAt).toLocaleString()} via{" "}
                {status.verificationMethod}
              </p>
            )}
            {status.lastError && (
              <p className="text-xs text-red-500 mt-1">
                Last error: {status.lastError}
              </p>
            )}
          </div>

          <p className="text-xs text-muted-foreground">
            OpenClaw navigates AppMeee on your behalf through the browser. It
            does not have direct access to your data — it sees only what appears
            on screen.
          </p>

          {/* Kill switch */}
          <Button
            variant="destructive"
            size="sm"
            onClick={handleDisconnect}
            disabled={isDisconnecting}
            className="w-full"
          >
            {isDisconnecting ? (
              <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent mr-2" />
            ) : (
              <CuteAlertIcon className="h-4 w-4 mr-2" />
            )}
            Disconnect OpenClaw
          </Button>
        </div>
      ) : showForm ? (
        <div className="space-y-4">
          {/* Connection form */}
          <div className="space-y-3">
            <div>
              <label className="text-sm font-medium mb-1.5 block">
                Gateway URL
              </label>
              <Input
                type="url"
                placeholder="http://localhost:18789"
                value={gatewayUrl}
                onChange={(e) => setGatewayUrl(e.target.value)}
              />
            </div>
            <div>
              <label className="text-sm font-medium mb-1.5 block">
                Webhook Token
              </label>
              <Input
                type="password"
                placeholder="Your OpenClaw gateway token"
                value={webhookToken}
                onChange={(e) => setWebhookToken(e.target.value)}
              />
              <p className="text-xs text-muted-foreground mt-1">
                Found in your OpenClaw config as{" "}
                <code className="px-1 py-0.5 rounded bg-muted text-xs">
                  OPENCLAW_GATEWAY_TOKEN
                </code>
              </p>
            </div>
          </div>

          {/* Risk disclaimer */}
          <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/30">
            <div className="flex gap-2">
              <CuteShieldIcon className="h-4 w-4 text-amber-600 flex-shrink-0 mt-0.5" />
              <div className="space-y-2">
                <p className="text-sm font-medium text-amber-700 dark:text-amber-400">
                  Warning
                </p>
                <p className="text-xs text-amber-700/80 dark:text-amber-400/80">
                  You assume all risk associated with enabling your OpenClaw
                  Agent on AppMeee. OpenClaw operates autonomously and may send
                  messages, respond to conversations, and take actions on your
                  behalf across all enabled channels. AppMeee is not responsible
                  for any messages sent, actions taken, or consequences resulting
                  from OpenClaw agent activity.
                </p>
                <label className="flex items-start gap-2 cursor-pointer">
                  <Checkbox
                    checked={riskAcknowledged}
                    onCheckedChange={(checked) =>
                      setRiskAcknowledged(checked === true)
                    }
                    className="mt-0.5"
                  />
                  <span className="text-xs font-medium text-amber-700 dark:text-amber-400">
                    I acknowledge and accept full responsibility
                  </span>
                </label>
              </div>
            </div>
          </div>

          <div className="flex gap-2">
            <Button
              onClick={handleConnect}
              disabled={isConnecting || !riskAcknowledged || !gatewayUrl || !webhookToken}
              className={cn(
                "flex-1",
                riskAcknowledged
                  ? "bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600"
                  : "",
              )}
            >
              {isConnecting ? (
                <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent mr-2" />
              ) : (
                <CuteLinkIcon className="h-4 w-4 mr-2" />
              )}
              Connect
            </Button>
            <Button variant="outline" onClick={() => setShowForm(false)}>
              Cancel
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {/* Not connected state */}
          <p className="text-sm text-muted-foreground">
            Connect your{" "}
            <a
              href="https://openclaw.ai"
              target="_blank"
              rel="noopener noreferrer"
              className="text-orange-500 hover:underline font-medium"
            >
              OpenClaw
            </a>{" "}
            AI agent to act on your behalf across your messaging channels.
            OpenClaw navigates AppMeee through the browser — it never accesses
            your data directly.
          </p>
          <div className="flex gap-2">
            <Button
              onClick={() => setShowForm(true)}
              className="bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600"
            >
              <CuteLinkIcon className="h-4 w-4 mr-2" />
              Connect OpenClaw Agent
            </Button>
            <Button variant="outline" asChild>
              <a
                href="https://openclaw.ai"
                target="_blank"
                rel="noopener noreferrer"
              >
                Create Account
              </a>
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
