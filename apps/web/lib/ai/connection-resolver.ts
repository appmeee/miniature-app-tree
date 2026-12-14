import { loadAIConnection, type PersonAIConnection } from "./connection-store";

export type { PersonAIConnection } from "./connection-store";

export type AIRequester = { userId: string } | "instance";

export interface InstanceAISettings {
  forcedProvider: string | undefined;
  geminiApiKey: string | undefined;
  openaiApiKey: string | undefined;
  ollamaBaseUrl: string;
  ollamaModel: string;
}

export type AIRoute =
  | { source: "person"; connection: PersonAIConnection }
  | { source: "instance"; settings: InstanceAISettings };

export function readInstanceAISettings(
  env: Record<string, string | undefined>,
): InstanceAISettings {
  return {
    forcedProvider: env.AI_PROVIDER || undefined,
    geminiApiKey:
      env.GOOGLE_GENERATIVE_AI_API_KEY || env.GOOGLE_AI_API_KEY || undefined,
    openaiApiKey: env.OPENAI_API_KEY || undefined,
    ollamaBaseUrl: env.OLLAMA_BASE_URL || "http://localhost:11434/v1",
    ollamaModel: env.OLLAMA_MODEL || "qwen3-vl:30b",
  };
}

export function chooseAIRoute(
  connection: PersonAIConnection | null,
  settings: InstanceAISettings,
): AIRoute {
  if (connection) return { source: "person", connection };
  return { source: "instance", settings };
}

export async function resolveAIRoute(requester: AIRequester): Promise<AIRoute> {
  const settings = readInstanceAISettings(process.env);
  if (requester === "instance") return { source: "instance", settings };
  const connection = await loadAIConnection(requester.userId);
  return chooseAIRoute(connection, settings);
}
