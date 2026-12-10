import Anthropic from "@anthropic-ai/sdk";
import OpenAI from "openai";
import {
  AIConnectionError,
  type AIConnectionFailure,
} from "./connection-errors";
import type { PersonAIConnection } from "./connection-store";
import {
  anthropicFailure,
  geminiFailure,
  openAIFailure,
} from "./provider-failures";

const CHECK_PROMPT = "ping";

async function sendCheckRequest(connection: PersonAIConnection): Promise<void> {
  switch (connection.provider) {
    case "anthropic": {
      const client = new Anthropic({
        apiKey: connection.apiKey,
        maxRetries: 0,
      });
      await client.messages.create({
        model: connection.model,
        max_tokens: 0,
        messages: [{ role: "user", content: CHECK_PROMPT }],
      });
      return;
    }
    case "openai": {
      const client = new OpenAI({ apiKey: connection.apiKey, maxRetries: 0 });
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
      ).getGenerativeModel({ model: connection.model });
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
