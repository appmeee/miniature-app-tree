"use client";

import { useMemo } from "react";
import { toast } from "sonner";
import { z } from "zod";
import {
  AI_CONNECTION_FAILURES,
  type AIConnectionFailure,
} from "@/lib/ai/connection-errors";
import { SETTINGS_TABS, type SettingsTab } from "@/components/settings/types";
import { useTranslation } from "@/lib/i18n";
import { useAppStore } from "@/stores/app-store";

const connectionFailureAnswerSchema = z.object({
  aiConnection: z.literal(true),
  reason: z.enum(AI_CONNECTION_FAILURES),
});

const requestedSettingsSchema = z.object({ tab: z.enum(SETTINGS_TABS) });

const FIXED_IN_SETTINGS: ReadonlySet<AIConnectionFailure> = new Set([
  "invalid_key",
  "no_model_access",
  "rejected",
  "unreadable",
]);

export function aiConnectionFailureIn(
  answer: unknown,
): AIConnectionFailure | null {
  const parsed = connectionFailureAnswerSchema.safeParse(answer);
  return parsed.success ? parsed.data.reason : null;
}

export async function aiConnectionFailureFrom(
  answer: Pick<Response, "status" | "json">,
): Promise<AIConnectionFailure | null> {
  if (answer.status !== 422) return null;
  try {
    return aiConnectionFailureIn(await answer.json());
  } catch {
    return null;
  }
}

export class AIConnectionFailureAnswer extends Error {
  readonly reason: AIConnectionFailure;

  constructor(reason: AIConnectionFailure, message: string) {
    super(message);
    this.name = "AIConnectionFailureAnswer";
    this.reason = reason;
  }
}

export function useRequestedSettingsTab(): SettingsTab | undefined {
  return useAppStore((state) => {
    const parsed = requestedSettingsSchema.safeParse(state.modalData);
    return parsed.success ? parsed.data.tab : undefined;
  });
}

export function useAIConnectionNotice() {
  const { t } = useTranslation();
  const openModal = useAppStore((state) => state.openModal);

  return useMemo(() => {
    const messageFor = (reason: AIConnectionFailure) =>
      t(`settings.ai.errors.${reason}`);
    const actionLabel = t("settings.ai.goToSettings");
    const openAISettings = () => openModal("settings", { tab: "ai" });
    const offersSettings = (reason: AIConnectionFailure) =>
      FIXED_IN_SETTINGS.has(reason);
    const show = (reason: AIConnectionFailure) => {
      if (!offersSettings(reason)) {
        toast.error(messageFor(reason));
        return;
      }
      toast.error(messageFor(reason), {
        action: { label: actionLabel, onClick: openAISettings },
      });
    };
    return { messageFor, actionLabel, openAISettings, offersSettings, show };
  }, [t, openModal]);
}
