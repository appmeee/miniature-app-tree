"use client";

import { useCallback, useEffect, useState } from "react";
import { z } from "zod";
import {
  AI_CONNECTION_DATABASE_UPDATE_NEEDED,
  AI_CONNECTION_FAILURES,
  type AIConnectionFailure,
} from "@/lib/ai/connection-errors";
import {
  aiConnectionSummarySchema,
  type AIConnectionProvider,
} from "@/lib/ai/connection-options";

const CONNECTION_URL = "/api/settings/ai";
const TEST_URL = "/api/settings/ai/test";

export type AIConnectionSummary = z.infer<typeof aiConnectionSummarySchema>;

export interface AIConnectionDraft {
  provider: AIConnectionProvider;
  model: string;
  apiKey: string;
}

export type AIConnectionFailureKey =
  | AIConnectionFailure
  | "invalidRequest"
  | "tooManyAttempts"
  | "signedOut"
  | "databaseUpdateNeeded"
  | "generic";

export type AIConnectionOutcome =
  | { ok: true }
  | { ok: false; failure: AIConnectionFailureKey };

export type AIConnectionLoadState =
  | "loading"
  | "loaded"
  | "failed"
  | "databaseUpdateNeeded";

const connectionBodySchema = z.object({
  connection: aiConnectionSummarySchema.nullable(),
  databaseUpdateNeeded: z.literal(true).optional(),
});

const failureBodySchema = z.object({ reason: z.string().optional() });

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

async function failureFrom(
  response: Response,
): Promise<AIConnectionFailureKey> {
  if (response.status === 400) return "invalidRequest";
  if (response.status === 401) return "signedOut";
  if (response.status === 429) return "tooManyAttempts";
  const body = failureBodySchema.safeParse(await readJson(response));
  if (!body.success) return "generic";
  if (
    response.status === 503 &&
    body.data.reason === AI_CONNECTION_DATABASE_UPDATE_NEEDED
  ) {
    return "databaseUpdateNeeded";
  }
  const reason = AI_CONNECTION_FAILURES.find(
    (failure) => failure === body.data.reason,
  );
  return reason ?? "generic";
}

function sendDraft(url: string, method: string, draft: AIConnectionDraft) {
  return fetch(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(draft),
  });
}

const failed = (failure: AIConnectionFailureKey): AIConnectionOutcome => ({
  ok: false,
  failure,
});

export function useAIConnection() {
  const [summary, setSummary] = useState<AIConnectionSummary | null>(null);
  const [loadState, setLoadState] = useState<AIConnectionLoadState>("loading");

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const response = await fetch(CONNECTION_URL);
        const body = connectionBodySchema.safeParse(
          response.ok ? await readJson(response) : null,
        );
        if (!active) return;
        if (!body.success) {
          setLoadState("failed");
          return;
        }
        setSummary(body.data.connection);
        setLoadState(
          body.data.databaseUpdateNeeded ? "databaseUpdateNeeded" : "loaded",
        );
      } catch {
        if (active) setLoadState("failed");
      }
    };
    load();
    return () => {
      active = false;
    };
  }, []);

  const save = useCallback(
    async (draft: AIConnectionDraft): Promise<AIConnectionOutcome> => {
      try {
        const response = await sendDraft(CONNECTION_URL, "PUT", draft);
        if (!response.ok) return failed(await failureFrom(response));
        const body = connectionBodySchema.safeParse(await readJson(response));
        if (!body.success || !body.data.connection) return failed("generic");
        setSummary(body.data.connection);
        setLoadState("loaded");
        return { ok: true };
      } catch {
        return failed("generic");
      }
    },
    [],
  );

  const test = useCallback(
    async (draft: AIConnectionDraft): Promise<AIConnectionOutcome> => {
      try {
        const response = await sendDraft(TEST_URL, "POST", draft);
        if (!response.ok) return failed(await failureFrom(response));
        return { ok: true };
      } catch {
        return failed("generic");
      }
    },
    [],
  );

  const remove = useCallback(async (): Promise<AIConnectionOutcome> => {
    try {
      const response = await fetch(CONNECTION_URL, { method: "DELETE" });
      if (!response.ok) return failed(await failureFrom(response));
      setSummary(null);
      return { ok: true };
    } catch {
      return failed("generic");
    }
  }, []);

  return { summary, loadState, save, test, remove };
}
