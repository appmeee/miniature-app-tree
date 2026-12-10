import { NextResponse } from "next/server";
import { z } from "zod";
import { AIConnectionError } from "./connection-errors";
import {
  aiConnectionChoiceSchema,
  aiConnectionProviderSchema,
  defaultModelFor,
} from "./connection-options";
import type { PersonAIConnection } from "./connection-store";

const connectionRequestSchema = z.strictObject({
  provider: aiConnectionProviderSchema,
  model: z.string().max(100).optional(),
  apiKey: z.string().trim().min(16).max(512).regex(/^\S+$/),
});

const INVALID_REQUEST_MESSAGE = "Choose a provider and paste the whole key.";
const UNEXPECTED_FAILURE_MESSAGES = {
  checking: "Your AI connection could not be checked. Try again.",
  saving: "Your AI connection could not be saved. Try again.",
} as const;

type ConnectionStep = keyof typeof UNEXPECTED_FAILURE_MESSAGES;

export async function readConnectionRequest(
  request: Request,
): Promise<PersonAIConnection | null> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return null;
  }

  const parsed = connectionRequestSchema.safeParse(body);
  if (!parsed.success) return null;

  const { provider, model, apiKey } = parsed.data;
  const choice = aiConnectionChoiceSchema.safeParse({
    provider,
    model: model ?? defaultModelFor(provider),
  });
  if (!choice.success) return null;

  return { ...choice.data, apiKey };
}

export function invalidConnectionRequestResponse(): NextResponse {
  return NextResponse.json({ error: INVALID_REQUEST_MESSAGE }, { status: 400 });
}

export function connectionFailureResponse(
  error: unknown,
  step: ConnectionStep,
): NextResponse {
  if (error instanceof AIConnectionError) {
    return NextResponse.json(
      { error: error.message, reason: error.reason },
      { status: 422 },
    );
  }
  const kind = error instanceof Error ? error.name : typeof error;
  console.error(`[AI connection] ${step} failed unexpectedly: ${kind}`);
  return NextResponse.json(
    { error: UNEXPECTED_FAILURE_MESSAGES[step] },
    { status: 500 },
  );
}
