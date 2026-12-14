import { z } from "zod";

export const AI_CONNECTION_KIND_API_KEY = "api_key";

export const aiConnectionKindSchema = z.enum([AI_CONNECTION_KIND_API_KEY]);

export const AI_CONNECTION_PROVIDERS = [
  "anthropic",
  "openai",
  "gemini",
] as const;

export const aiConnectionProviderSchema = z.enum(AI_CONNECTION_PROVIDERS);

export type AIConnectionProvider = z.infer<typeof aiConnectionProviderSchema>;

export const AI_CONNECTION_MODELS = {
  anthropic: ["claude-opus-5-5", "claude-sonnet-5-5", "claude-haiku-5-5"],
  openai: ["gpt-4o-mini"],
  gemini: ["gemini-2.5-flash"],
} as const satisfies Record<
  AIConnectionProvider,
  readonly [string, ...string[]]
>;

export const aiConnectionChoiceSchema = z.discriminatedUnion("provider", [
  z.object({
    provider: z.literal("anthropic"),
    model: z.enum(AI_CONNECTION_MODELS.anthropic),
  }),
  z.object({
    provider: z.literal("openai"),
    model: z.enum(AI_CONNECTION_MODELS.openai),
  }),
  z.object({
    provider: z.literal("gemini"),
    model: z.enum(AI_CONNECTION_MODELS.gemini),
  }),
]);

export type AIConnectionChoice = z.infer<typeof aiConnectionChoiceSchema>;

const MODELS_WITH_PROVIDER_FALLBACK: ReadonlySet<string> = new Set([
  "claude-opus-5-5",
  "claude-sonnet-5-5",
]);

export function modelHasProviderFallback(model: string): boolean {
  return MODELS_WITH_PROVIDER_FALLBACK.has(model);
}

export function defaultModelFor(provider: AIConnectionProvider): string {
  return AI_CONNECTION_MODELS[provider][0];
}

export function offersModelChoice(provider: AIConnectionProvider): boolean {
  return AI_CONNECTION_MODELS[provider].length > 1;
}

export function modelsFor(provider: AIConnectionProvider): readonly string[] {
  return AI_CONNECTION_MODELS[provider];
}

const PROVIDER_NAMES: Record<AIConnectionProvider, string> = {
  anthropic: "Anthropic",
  openai: "OpenAI",
  gemini: "Google Gemini",
};

const MODEL_NAMES: ReadonlyMap<string, string> = new Map([
  ["claude-opus-5-5", "Claude Opus 5.5"],
  ["claude-sonnet-5-5", "Claude Sonnet 5.5"],
  ["claude-haiku-5-5", "Claude Haiku 5.5"],
  ["gpt-4o-mini", "GPT-4o mini"],
  ["gemini-2.5-flash", "Gemini 2.5 Flash"],
]);

export function providerName(provider: AIConnectionProvider): string {
  return PROVIDER_NAMES[provider];
}

export function modelName(model: string): string {
  return MODEL_NAMES.get(model) ?? model;
}

export const aiConnectionSummarySchema = z.union([
  z.intersection(
    aiConnectionChoiceSchema,
    z.object({
      state: z.literal("usable"),
      keyLastFour: z.string(),
      savedAt: z.string(),
    }),
  ),
  z.object({ state: z.literal("unusable"), savedAt: z.string() }),
]);
