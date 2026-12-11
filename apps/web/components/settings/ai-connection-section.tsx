"use client";

import React from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  useAIConnection,
  type AIConnectionOutcome,
  type AIConnectionSummary,
} from "@/hooks/use-ai-connection";
import {
  AI_CONNECTION_PROVIDERS,
  aiConnectionProviderSchema,
  defaultModelFor,
  modelHasProviderFallback,
  modelName,
  modelsFor,
  offersModelChoice,
  providerName,
  type AIConnectionProvider,
} from "@/lib/ai/connection-options";
import { useTranslation } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { SettingsRow } from "./settings-row";
import { SettingsSection } from "./settings-section";

type Busy = "testing" | "saving" | "removing" | null;
type Notice = { tone: "success" | "error"; text: string } | null;
type Translate = ReturnType<typeof useTranslation>["t"];

function outcomeNotice(
  outcome: AIConnectionOutcome,
  successText: string,
  t: Translate,
): Notice {
  if (outcome.ok) return { tone: "success", text: successText };
  return { tone: "error", text: t(`settings.ai.errors.${outcome.failure}`) };
}

function ConnectionStatus({
  summary,
  busy,
  onRemove,
}: {
  summary: AIConnectionSummary | null;
  busy: Busy;
  onRemove: () => void;
}) {
  const { t } = useTranslation();

  if (!summary) {
    return <SettingsRow label={t("settings.ai.notConnected")} />;
  }

  const removeButton = (
    <Button
      type="button"
      variant="destructive"
      size="sm"
      disabled={busy !== null}
      onClick={onRemove}
    >
      {t("settings.ai.remove")}
    </Button>
  );

  if (summary.state === "unusable") {
    return (
      <SettingsRow label={t("settings.ai.unusable")}>
        {removeButton}
      </SettingsRow>
    );
  }

  return (
    <SettingsRow
      label={t("settings.ai.connectedTo", {
        provider: providerName(summary.provider),
        lastFour: summary.keyLastFour,
      })}
      description={t("settings.ai.connectedDetails", {
        model: modelName(summary.model),
        date: new Date(summary.savedAt).toLocaleDateString(),
      })}
    >
      <Badge variant="secondary">{t("settings.ai.connected")}</Badge>
      {removeButton}
    </SettingsRow>
  );
}

function ModelChoice({
  provider,
  model,
  onModelChange,
}: {
  provider: AIConnectionProvider;
  model: string;
  onModelChange: (model: string) => void;
}) {
  const { t } = useTranslation();
  const defaultModel = defaultModelFor(provider);

  if (!offersModelChoice(provider)) {
    return (
      <SettingsRow label={t("settings.ai.model")}>
        <span className="text-sm text-muted-foreground">
          {modelName(model)}
        </span>
      </SettingsRow>
    );
  }

  return (
    <SettingsRow
      label={t("settings.ai.model")}
      description={
        modelHasProviderFallback(model)
          ? t("settings.ai.providerFallback")
          : undefined
      }
    >
      <Select value={model} onValueChange={onModelChange}>
        <SelectTrigger className="w-60" aria-label={t("settings.ai.model")}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {modelsFor(provider).map((option) => (
            <SelectItem key={option} value={option}>
              {option === defaultModel
                ? `${modelName(option)} (${t("settings.ai.recommended")})`
                : modelName(option)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </SettingsRow>
  );
}

function NoticeLine({ notice }: { notice: Notice }) {
  if (!notice) return null;
  return (
    <p
      role={notice.tone === "error" ? "alert" : "status"}
      className={cn(
        "py-3 text-sm",
        notice.tone === "error" ? "text-destructive" : "text-muted-foreground",
      )}
    >
      {notice.text}
    </p>
  );
}

export function AIConnectionSection() {
  const { t } = useTranslation();
  const { summary, loadState, save, test, remove } = useAIConnection();
  const [provider, setProvider] =
    React.useState<AIConnectionProvider>("anthropic");
  const [model, setModel] = React.useState(defaultModelFor("anthropic"));
  const [apiKey, setApiKey] = React.useState("");
  const [busy, setBusy] = React.useState<Busy>(null);
  const [notice, setNotice] = React.useState<Notice>(null);
  const keyFieldId = React.useId();
  const hasKey = apiKey.trim().length > 0;

  const handleProviderChange = (value: string) => {
    const parsed = aiConnectionProviderSchema.safeParse(value);
    if (!parsed.success) return;
    setProvider(parsed.data);
    setModel(defaultModelFor(parsed.data));
  };

  const handleModelChange = (value: string) => {
    if (modelsFor(provider).includes(value)) setModel(value);
  };

  const handleTest = async () => {
    if (!hasKey || busy) return;
    setBusy("testing");
    setNotice(null);
    const outcome = await test({ provider, model, apiKey });
    setBusy(null);
    setNotice(
      outcomeNotice(
        outcome,
        t("settings.ai.testPassed", { provider: providerName(provider) }),
        t,
      ),
    );
  };

  const handleSave = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!hasKey || busy) return;
    setBusy("saving");
    setNotice(null);
    const outcome = await save({ provider, model, apiKey });
    setBusy(null);
    if (outcome.ok) setApiKey("");
    setNotice(outcomeNotice(outcome, t("settings.ai.saved"), t));
  };

  const handleRemove = async () => {
    if (busy) return;
    setBusy("removing");
    setNotice(null);
    const outcome = await remove();
    setBusy(null);
    setNotice(outcomeNotice(outcome, t("settings.ai.removed"), t));
  };

  if (loadState === "loading") {
    return (
      <div className="flex items-center justify-center py-8">
        <div
          role="progressbar"
          aria-label={t("settings.ai.loading")}
          className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent"
        />
      </div>
    );
  }

  if (loadState === "databaseUpdateNeeded") {
    return (
      <SettingsSection
        title={t("settings.ai.title")}
        description={t("settings.ai.description")}
      >
        <p role="alert" className="py-3 text-sm text-destructive">
          {t("settings.ai.errors.databaseUpdateNeeded")}
        </p>
      </SettingsSection>
    );
  }

  return (
    <SettingsSection
      title={t("settings.ai.title")}
      description={t("settings.ai.description")}
    >
      {loadState === "failed" ? (
        <p role="alert" className="py-3 text-sm text-destructive">
          {t("settings.ai.loadFailed")}
        </p>
      ) : (
        <ConnectionStatus
          summary={summary}
          busy={busy}
          onRemove={handleRemove}
        />
      )}

      <form onSubmit={handleSave} className="divide-y divide-border">
        <SettingsRow label={t("settings.ai.provider")}>
          <Select value={provider} onValueChange={handleProviderChange}>
            <SelectTrigger
              className="w-60"
              aria-label={t("settings.ai.provider")}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {AI_CONNECTION_PROVIDERS.map((option) => (
                <SelectItem key={option} value={option}>
                  {providerName(option)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </SettingsRow>

        <ModelChoice
          provider={provider}
          model={model}
          onModelChange={handleModelChange}
        />

        <SettingsRow
          stacked
          label={<label htmlFor={keyFieldId}>{t("settings.ai.apiKey")}</label>}
        >
          <Input
            id={keyFieldId}
            type="password"
            autoComplete="new-password"
            spellCheck={false}
            value={apiKey}
            onChange={(event) => setApiKey(event.target.value)}
            placeholder={
              summary?.state === "usable"
                ? t("settings.ai.replaceKeyPlaceholder", {
                    lastFour: summary.keyLastFour,
                  })
                : t("settings.ai.keyPlaceholder")
            }
          />
        </SettingsRow>

        <div className="flex flex-wrap justify-end gap-2 py-3">
          <Button
            type="button"
            variant="outline"
            disabled={!hasKey || busy !== null}
            onClick={handleTest}
          >
            {t("settings.ai.testConnection")}
          </Button>
          <Button type="submit" disabled={!hasKey || busy !== null}>
            {summary ? t("settings.ai.saveNewKey") : t("settings.ai.connect")}
          </Button>
        </div>
      </form>

      <NoticeLine notice={notice} />
    </SettingsSection>
  );
}
