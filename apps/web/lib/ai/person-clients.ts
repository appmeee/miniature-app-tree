import Anthropic from "@anthropic-ai/sdk";
import OpenAI from "openai";

const ANTHROPIC_API_BASE_URL = "https://api.anthropic.com";
const OPENAI_API_BASE_URL = "https://api.openai.com/v1";

export interface PersonClientLimits {
  maxRetries?: number;
  timeout?: number;
}

function serverAnthropicHeaderNames(): string[] {
  const configured = process.env.ANTHROPIC_CUSTOM_HEADERS;
  if (!configured) return [];
  return configured.split("\n").flatMap((line) => {
    const colon = line.indexOf(":");
    return colon >= 0 ? [line.substring(0, colon).trim()] : [];
  });
}

export function anthropicClientFor(
  apiKey: string,
  limits: PersonClientLimits = {},
): Anthropic {
  return new Anthropic({
    apiKey,
    baseURL: ANTHROPIC_API_BASE_URL,
    defaultHeaders: {
      ...Object.fromEntries(
        serverAnthropicHeaderNames().map((name) => [name, null]),
      ),
      authorization: `Bearer ${apiKey}`,
    },
    ...limits,
  });
}

export function openAIClientFor(
  apiKey: string,
  limits: PersonClientLimits = {},
): OpenAI {
  return new OpenAI({
    apiKey,
    organization: null,
    project: null,
    baseURL: OPENAI_API_BASE_URL,
    ...limits,
  });
}
