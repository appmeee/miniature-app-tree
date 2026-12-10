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

export function defaultModelFor(provider: AIConnectionProvider): string {
  return AI_CONNECTION_MODELS[provider][0];
}

export function offersModelChoice(provider: AIConnectionProvider): boolean {
  return AI_CONNECTION_MODELS[provider].length > 1;
}
