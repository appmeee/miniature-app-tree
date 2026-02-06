"use client";

import React from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import {
  CuteWebhookIcon,
  CutePlusIcon,
  CuteCopyIcon,
  CuteTrashIcon,
  CuteAlertIcon,
  CuteZapIcon,
} from "@/components/icons/cute-icons";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/lib/i18n";

interface WebhookSubscription {
  id: string;
  name: string;
  url: string;
  events: string[];
  isActive: boolean;
  failCount: number;
  lastError: string | null;
  lastTriggeredAt: string | null;
  createdAt: string;
}

interface CreateWebhookResponse {
  id: string;
  name: string;
  url: string;
  secret: string;
  events: string[];
  createdAt: string;
}

// Event groups configuration - labels are translation keys
const EVENT_GROUPS_CONFIG = {
  messages: [
    {
      event: "message.received",
      labelKey: "messageReceived",
      descKey: "messageReceivedDesc",
    },
    {
      event: "message.sent",
      labelKey: "messageSent",
      descKey: "messageSentDesc",
    },
  ],
  agent: [
    {
      event: "agent.action_pending",
      labelKey: "actionPending",
      descKey: "actionPendingDesc",
    },
    {
      event: "agent.action_approved",
      labelKey: "actionApproved",
      descKey: "actionApprovedDesc",
    },
    {
      event: "agent.action_rejected",
      labelKey: "actionRejected",
      descKey: "actionRejectedDesc",
    },
    {
      event: "agent.action_executed",
      labelKey: "actionExecuted",
      descKey: "actionExecutedDesc",
    },
    {
      event: "agent.action_expired",
      labelKey: "actionExpired",
      descKey: "actionExpiredDesc",
    },
  ],
  conversations: [
    {
      event: "conversation.created",
      labelKey: "conversationCreated",
      descKey: "conversationCreatedDesc",
    },
    {
      event: "conversation.updated",
      labelKey: "conversationUpdated",
      descKey: "conversationUpdatedDesc",
    },
  ],
  contacts: [
    {
      event: "contact.created",
      labelKey: "contactCreated",
      descKey: "contactCreatedDesc",
    },
    {
      event: "contact.updated",
      labelKey: "contactUpdated",
      descKey: "contactUpdatedDesc",
    },
  ],
  sync: [
    {
      event: "sync.completed",
      labelKey: "syncCompleted",
      descKey: "syncCompletedDesc",
    },
    { event: "sync.failed", labelKey: "syncFailed", descKey: "syncFailedDesc" },
  ],
};

export function WebhooksSection() {
  const { t } = useTranslation();
  const [webhooks, setWebhooks] = React.useState<WebhookSubscription[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [isCreateOpen, setIsCreateOpen] = React.useState(false);
  const [newWebhook, setNewWebhook] =
    React.useState<CreateWebhookResponse | null>(null);
  const [formData, setFormData] = React.useState({
    name: "",
    url: "",
    events: [] as string[],
  });
  const [isCreating, setIsCreating] = React.useState(false);
  const [isTesting, setIsTesting] = React.useState<string | null>(null);
  const [deletingId, setDeletingId] = React.useState<string | null>(null);
  const [togglingId, setTogglingId] = React.useState<string | null>(null);

  // Fetch webhooks on mount
  React.useEffect(() => {
    fetchWebhooks();
  }, []);

  const fetchWebhooks = async () => {
    try {
      const res = await fetch("/api/v1/webhooks");
      if (res.ok) {
        const data = await res.json();
        setWebhooks(data.webhooks);
      }
    } catch (error) {
      console.error("Failed to fetch webhooks:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCreate = async () => {
    if (!formData.name.trim()) {
      toast.error(t("settings.webhooks.toast.enterName"));
      return;
    }
    if (!formData.url.trim()) {
      toast.error(t("settings.webhooks.toast.enterUrl"));
      return;
    }
    if (formData.events.length === 0) {
      toast.error(t("settings.webhooks.toast.selectEvent"));
      return;
    }

    // Basic URL validation
    try {
      new URL(formData.url);
    } catch {
      toast.error(t("settings.webhooks.toast.invalidUrl"));
      return;
    }

    setIsCreating(true);
    try {
      const res = await fetch("/api/v1/webhooks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });

      if (res.ok) {
        const data = await res.json();
        setNewWebhook(data);
        fetchWebhooks();
        toast.success(t("settings.webhooks.toast.created"));
      } else {
        const error = await res.json();
        toast.error(error.error || t("settings.webhooks.toast.failedCreate"));
      }
    } catch {
      toast.error(t("settings.webhooks.toast.failedCreate"));
    } finally {
      setIsCreating(false);
    }
  };

  const handleDelete = async (webhookId: string) => {
    setDeletingId(webhookId);
    try {
      const res = await fetch(`/api/v1/webhooks/${webhookId}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setWebhooks((prev) => prev.filter((w) => w.id !== webhookId));
        toast.success(t("settings.webhooks.toast.deleted"));
      } else {
        toast.error(t("settings.webhooks.toast.failedDelete"));
      }
    } catch {
      toast.error(t("settings.webhooks.toast.failedDelete"));
    } finally {
      setDeletingId(null);
    }
  };

  const handleToggle = async (webhookId: string, isActive: boolean) => {
    setTogglingId(webhookId);
    try {
      const res = await fetch(`/api/v1/webhooks/${webhookId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive }),
      });
      if (res.ok) {
        setWebhooks((prev) =>
          prev.map((w) =>
            w.id === webhookId
              ? { ...w, isActive, failCount: isActive ? 0 : w.failCount }
              : w,
          ),
        );
        toast.success(
          isActive
            ? t("settings.webhooks.toast.enabled")
            : t("settings.webhooks.toast.disabled"),
        );
      } else {
        toast.error(t("settings.webhooks.toast.failedUpdate"));
      }
    } catch {
      toast.error(t("settings.webhooks.toast.failedUpdate"));
    } finally {
      setTogglingId(null);
    }
  };

  const handleTest = async (webhookId: string) => {
    setIsTesting(webhookId);
    try {
      const res = await fetch(`/api/v1/webhooks/${webhookId}/test`, {
        method: "POST",
      });
      const data = await res.json();
      if (data.success) {
        toast.success(t("settings.webhooks.toast.testSent"));
      } else {
        toast.error(data.error || t("settings.webhooks.toast.testFailed"));
      }
    } catch {
      toast.error(t("settings.webhooks.toast.failedTest"));
    } finally {
      setIsTesting(null);
    }
  };

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    toast.success(t("settings.webhooks.toast.copied"));
  };

  const toggleEvent = (event: string) => {
    setFormData((prev) => ({
      ...prev,
      events: prev.events.includes(event)
        ? prev.events.filter((e) => e !== event)
        : [...prev.events, event],
    }));
  };

  const resetForm = () => {
    setFormData({ name: "", url: "", events: [] });
    setNewWebhook(null);
  };

  const formatDate = (dateStr: string | null) => {
    if (!dateStr) return t("settings.apiKeys.never");
    return new Date(dateStr).toLocaleDateString();
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-8">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <CuteWebhookIcon className="h-5 w-5 text-muted-foreground" />
          <h3 className="text-lg font-medium">
            {t("settings.webhooks.title")}
          </h3>
        </div>
        <Button size="sm" onClick={() => setIsCreateOpen(true)}>
          <CutePlusIcon className="h-4 w-4 mr-1" />
          {t("settings.webhooks.addWebhook")}
        </Button>
      </div>

      <p className="text-sm text-muted-foreground">
        {t("settings.webhooks.description")}
      </p>

      {webhooks.length === 0 ? (
        <div className="text-center py-8 text-muted-foreground">
          <CuteWebhookIcon className="h-8 w-8 mx-auto mb-2 opacity-50" />
          <p>{t("settings.webhooks.noWebhooksConfigured")}</p>
          <p className="text-xs">{t("settings.webhooks.addToReceive")}</p>
        </div>
      ) : (
        <div className="space-y-2">
          {webhooks.map((webhook) => (
            <div
              key={webhook.id}
              className={cn(
                "flex items-center justify-between p-3 rounded-lg border bg-card",
                !webhook.isActive && "opacity-60",
              )}
            >
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <p className="font-medium truncate">{webhook.name}</p>
                  {webhook.isActive ? (
                    webhook.failCount > 0 ? (
                      <Badge variant="destructive" className="text-xs">
                        {t("settings.webhooks.failures", {
                          count: webhook.failCount,
                        })}
                      </Badge>
                    ) : (
                      <Badge
                        variant="secondary"
                        className="text-xs bg-green-500/10 text-green-500"
                      >
                        {t("settings.webhooks.active")}
                      </Badge>
                    )
                  ) : (
                    <Badge variant="secondary" className="text-xs">
                      {t("settings.webhooks.disabled")}
                    </Badge>
                  )}
                </div>
                <p className="text-xs text-muted-foreground truncate mt-0.5">
                  {webhook.url}
                </p>
                <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground">
                  <span>
                    {t("settings.webhooks.events", {
                      count: webhook.events.length,
                    })}
                  </span>
                  <span>•</span>
                  <span>
                    {webhook.lastTriggeredAt
                      ? t("settings.webhooks.lastTriggered", {
                          date: formatDate(webhook.lastTriggeredAt),
                        })
                      : t("settings.webhooks.neverTriggered")}
                  </span>
                </div>
                {webhook.lastError && (
                  <p className="text-xs text-destructive mt-1 truncate">
                    {t("settings.webhooks.lastError", {
                      error: webhook.lastError,
                    })}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-2">
                <Switch
                  checked={webhook.isActive}
                  disabled={togglingId === webhook.id}
                  onCheckedChange={(checked) =>
                    handleToggle(webhook.id, checked)
                  }
                />
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  disabled={isTesting === webhook.id || !webhook.isActive}
                  onClick={() => handleTest(webhook.id)}
                  title={t("tooltips.sendTestWebhook")}
                >
                  {isTesting === webhook.id ? (
                    <div className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                  ) : (
                    <CuteZapIcon className="h-4 w-4" />
                  )}
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 text-destructive hover:text-destructive hover:bg-destructive/10"
                  disabled={deletingId === webhook.id}
                  onClick={() => handleDelete(webhook.id)}
                >
                  {deletingId === webhook.id ? (
                    <div className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                  ) : (
                    <CuteTrashIcon className="h-4 w-4" />
                  )}
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create Webhook Dialog */}
      <Dialog
        open={isCreateOpen}
        onOpenChange={(open) => {
          setIsCreateOpen(open);
          if (!open) resetForm();
        }}
      >
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {newWebhook
                ? t("settings.webhooks.webhookCreated")
                : t("settings.webhooks.addWebhook")}
            </DialogTitle>
            <DialogDescription>
              {newWebhook
                ? t("settings.webhooks.copySecretNow")
                : t("settings.webhooks.configureEndpoint")}
            </DialogDescription>
          </DialogHeader>

          {newWebhook ? (
            <div className="space-y-4">
              <div className="p-4 rounded-lg border bg-amber-500/10 border-amber-500/20">
                <div className="flex items-start gap-2">
                  <CuteAlertIcon className="h-5 w-5 text-amber-500 mt-0.5" />
                  <div>
                    <p className="font-medium text-amber-500">
                      {t("settings.webhooks.saveThisSecret")}
                    </p>
                    <p className="text-sm text-muted-foreground mt-1">
                      {t("settings.webhooks.verifySecretWarning")}
                    </p>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">
                  {t("settings.webhooks.signingSecret")}
                </label>
                <div className="flex gap-2">
                  <Input
                    readOnly
                    value={newWebhook.secret}
                    className="font-mono text-sm"
                  />
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={() => handleCopy(newWebhook.secret)}
                  >
                    <CuteCopyIcon className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              <div className="p-3 rounded-lg border bg-muted/50 text-sm">
                <p className="font-medium mb-2">
                  {t("settings.webhooks.verifyingSignatures")}
                </p>
                <p className="text-muted-foreground text-xs">
                  {t("settings.webhooks.verifyInstructions")}
                </p>
              </div>

              <DialogFooter>
                <Button onClick={() => setIsCreateOpen(false)}>
                  {t("settings.apiKeys.done")}
                </Button>
              </DialogFooter>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">
                  {t("settings.webhooks.webhookName")}
                </label>
                <Input
                  placeholder={t("settings.webhooks.webhookNamePlaceholder")}
                  value={formData.name}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, name: e.target.value }))
                  }
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">
                  {t("settings.webhooks.endpointUrl")}
                </label>
                <Input
                  type="url"
                  placeholder={t("settings.webhooks.endpointUrlPlaceholder")}
                  value={formData.url}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, url: e.target.value }))
                  }
                />
              </div>

              <div className="space-y-3">
                <label className="text-sm font-medium">
                  {t("settings.webhooks.eventsLabel")}
                </label>
                {Object.entries(EVENT_GROUPS_CONFIG).map(([group, events]) => (
                  <div key={group} className="space-y-2">
                    <p className="text-xs text-muted-foreground uppercase tracking-wide">
                      {t(`settings.webhooks.eventGroups.${group}`)}
                    </p>
                    <div className="grid gap-2">
                      {events.map(({ event, labelKey, descKey }) => (
                        <label
                          key={event}
                          className={cn(
                            "flex items-start gap-2 p-2 rounded-md border cursor-pointer transition-colors",
                            formData.events.includes(event)
                              ? "border-primary bg-primary/5"
                              : "hover:bg-muted/50",
                          )}
                        >
                          <Checkbox
                            checked={formData.events.includes(event)}
                            onCheckedChange={() => toggleEvent(event)}
                            className="mt-0.5"
                          />
                          <div>
                            <span className="text-sm font-medium">
                              {t(`settings.webhooks.eventLabels.${labelKey}`)}
                            </span>
                            <p className="text-xs text-muted-foreground">
                              {t(`settings.webhooks.eventLabels.${descKey}`)}
                            </p>
                          </div>
                        </label>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              <DialogFooter>
                <Button
                  variant="outline"
                  onClick={() => setIsCreateOpen(false)}
                >
                  {t("common.cancel")}
                </Button>
                <Button onClick={handleCreate} disabled={isCreating}>
                  {isCreating
                    ? t("settings.webhooks.creating")
                    : t("settings.webhooks.createWebhook")}
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
