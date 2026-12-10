import Anthropic, {
  AnthropicError,
  APIConnectionError,
  AuthenticationError,
  InternalServerError,
  NotFoundError,
  PermissionDeniedError,
  RateLimitError,
} from "@anthropic-ai/sdk";
import type { AnthropicBeta } from "@anthropic-ai/sdk/resources/beta/beta";
import type {
  BetaFallbacksParam,
  BetaMessage,
} from "@anthropic-ai/sdk/resources/beta/messages/messages";
import {
  AIConnectionError,
  type AIConnectionFailure,
} from "./connection-errors";
import type { AICompletionOptions } from "./provider";
import { requireReplyText } from "./reply-text";

export interface AnthropicCredentials {
  apiKey: string;
  model: string;
}

const MIN_MAX_TOKENS = 16000;
const SERVER_FALLBACK_BETA = "server-side-fallback-2026-07-01";
const MODELS_WITH_SERVER_FALLBACK: ReadonlySet<string> = new Set([
  "claude-opus-5-5",
  "claude-sonnet-5-5",
]);
const JSON_ONLY_INSTRUCTION =
  "Respond with valid JSON only, with no other text before or after it.";

function failureFor(error: AnthropicError): AIConnectionFailure {
  if (error instanceof AuthenticationError) return "invalid_key";
  if (error instanceof PermissionDeniedError) return "no_model_access";
  if (error instanceof NotFoundError) return "no_model_access";
  if (error instanceof RateLimitError) return "rate_limited";
  if (error instanceof APIConnectionError) return "unreachable";
  if (error instanceof InternalServerError) return "provider_unavailable";
  return "rejected";
}

function toConnectionError(error: unknown): unknown {
  if (error instanceof AnthropicError) {
    return new AIConnectionError(failureFor(error));
  }
  return error;
}

interface ServerFallbackParams {
  betas?: AnthropicBeta[];
  fallbacks?: BetaFallbacksParam;
}

function serverFallback(model: string): ServerFallbackParams {
  if (!MODELS_WITH_SERVER_FALLBACK.has(model)) return {};
  return { betas: [SERVER_FALLBACK_BETA], fallbacks: "default" };
}

export async function generateWithAnthropic(
  credentials: AnthropicCredentials,
  prompt: string,
  options: AICompletionOptions = {},
): Promise<string> {
  const client = new Anthropic({ apiKey: credentials.apiKey });

  let response: BetaMessage;
  try {
    response = await client.beta.messages.create({
      model: credentials.model,
      max_tokens: Math.max(options.maxTokens ?? 0, MIN_MAX_TOKENS),
      messages: [{ role: "user", content: prompt }],
      ...(options.jsonMode && { system: JSON_ONLY_INSTRUCTION }),
      ...serverFallback(credentials.model),
    });
  } catch (error) {
    throw toConnectionError(error);
  }

  if (response.stop_reason === "refusal") {
    throw new AIConnectionError("refused");
  }

  const text = response.content
    .flatMap((block) => (block.type === "text" ? [block.text] : []))
    .join("");
  return requireReplyText(text);
}
