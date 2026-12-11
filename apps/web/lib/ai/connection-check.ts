import {
  AIConnectionError,
  type AIConnectionFailure,
} from "./connection-errors";
import type { PersonAIConnection } from "./connection-store";
import { anthropicClientFor, openAIClientFor } from "./person-clients";
import {
  anthropicFailure,
  geminiFailure,
  openAIFailure,
} from "./provider-failures";

const CHECK_PROMPT = "ping";
const CHECK_TIME_LIMIT_MS = 15_000;
const CHECK_LIMITS = { maxRetries: 0, timeout: CHECK_TIME_LIMIT_MS };

async function sendCheckRequest(connection: PersonAIConnection): Promise<void> {
  switch (connection.provider) {
    case "anthropic": {
      const client = anthropicClientFor(connection.apiKey, CHECK_LIMITS);
      await client.messages.create({
        model: connection.model,
        max_tokens: 1,
        messages: [{ role: "user", content: CHECK_PROMPT }],
      });
      return;
    }
    case "openai": {
      const client = openAIClientFor(connection.apiKey, CHECK_LIMITS);
      await client.chat.completions.create({
        model: connection.model,
        max_tokens: 1,
        messages: [{ role: "user", content: CHECK_PROMPT }],
      });
      return;
    }
    case "gemini": {
      const { GoogleGenerativeAI } = await import("@google/generative-ai");
      const model = new GoogleGenerativeAI(
        connection.apiKey,
      ).getGenerativeModel(
        { model: connection.model },
        { timeout: CHECK_TIME_LIMIT_MS },
      );
      await model.generateContent({
        contents: [{ role: "user", parts: [{ text: CHECK_PROMPT }] }],
        generationConfig: { maxOutputTokens: 1 },
      });
      return;
    }
  }
}

async function failureFor(
  provider: PersonAIConnection["provider"],
  error: unknown,
): Promise<AIConnectionFailure | null> {
  switch (provider) {
    case "anthropic":
      return anthropicFailure(error);
    case "openai":
      return openAIFailure(error);
    case "gemini":
      return geminiFailure(error);
  }
}

export async function checkAIConnection(
  connection: PersonAIConnection,
): Promise<void> {
  try {
    await sendCheckRequest(connection);
  } catch (error) {
    const failure = await failureFor(connection.provider, error);
    if (failure) throw new AIConnectionError(failure);
    throw error;
  }
}
