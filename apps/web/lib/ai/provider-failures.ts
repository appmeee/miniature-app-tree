import {
  AnthropicError,
  APIConnectionError as AnthropicConnectionError,
  AuthenticationError as AnthropicAuthenticationError,
  InternalServerError as AnthropicInternalServerError,
  NotFoundError as AnthropicNotFoundError,
  PermissionDeniedError as AnthropicPermissionDeniedError,
  RateLimitError as AnthropicRateLimitError,
} from "@anthropic-ai/sdk";
import {
  APIConnectionError,
  AuthenticationError,
  InternalServerError,
  NotFoundError,
  OpenAIError,
  PermissionDeniedError,
  RateLimitError,
} from "openai";
import type { AIConnectionFailure } from "./connection-errors";

export function anthropicFailure(error: unknown): AIConnectionFailure | null {
  if (error instanceof AnthropicAuthenticationError) return "invalid_key";
  if (error instanceof AnthropicPermissionDeniedError) return "no_model_access";
  if (error instanceof AnthropicNotFoundError) return "no_model_access";
  if (error instanceof AnthropicRateLimitError) return "rate_limited";
  if (error instanceof AnthropicConnectionError) return "unreachable";
  if (error instanceof AnthropicInternalServerError) {
    return "provider_unavailable";
  }
  if (error instanceof AnthropicError) return "rejected";
  return null;
}

export function openAIFailure(error: unknown): AIConnectionFailure | null {
  if (error instanceof AuthenticationError) return "invalid_key";
  if (error instanceof PermissionDeniedError) return "no_model_access";
  if (error instanceof NotFoundError) return "no_model_access";
  if (error instanceof RateLimitError) {
    return error.code === "insufficient_quota" ? "rejected" : "rate_limited";
  }
  if (error instanceof APIConnectionError) return "unreachable";
  if (error instanceof InternalServerError) return "provider_unavailable";
  if (error instanceof OpenAIError) return "rejected";
  return null;
}

function failureForGeminiStatus(
  status: number | undefined,
): AIConnectionFailure {
  if (status === undefined) return "unreachable";
  if (status === 401) return "invalid_key";
  if (status === 403 || status === 404) return "no_model_access";
  if (status === 429) return "rate_limited";
  if (status >= 500) return "provider_unavailable";
  return "rejected";
}

export async function geminiFailure(
  error: unknown,
): Promise<AIConnectionFailure | null> {
  const {
    GoogleGenerativeAIError,
    GoogleGenerativeAIFetchError,
    GoogleGenerativeAIResponseError,
  } = await import("@google/generative-ai");

  if (error instanceof GoogleGenerativeAIFetchError) {
    const keyRejected = error.errorDetails?.some(
      (detail) => detail.reason === "API_KEY_INVALID",
    );
    if (keyRejected) return "invalid_key";
    return failureForGeminiStatus(error.status);
  }
  if (error instanceof GoogleGenerativeAIResponseError) return "refused";
  if (error instanceof GoogleGenerativeAIError) return "unreachable";
  return null;
}
