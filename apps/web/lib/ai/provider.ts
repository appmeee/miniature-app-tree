/**
 * Unified AI Provider Abstraction
 *
 * Supports multiple providers with automatic fallback:
 * 1. Ollama (primary) - Local LLM via OpenAI-compatible API
 * 2. Gemini (fallback) - Google's Gemini Flash
 * 3. OpenAI (fallback) - OpenAI GPT models
 *
 * Model Speed Reference:
 * ┌──────────────────────┬─────────────┬─────────────┐
 * │ Model                │ Response    │ Quality     │
 * ├──────────────────────┼─────────────┼─────────────┤
 * │ qwen3-vl:30b         │ ~60-90s     │ Excellent   │
 * │ qwen2.5:14b          │ ~20-40s     │ Very Good   │
 * │ qwen2.5:7b           │ ~10-20s     │ Good        │
 * │ llama3.2:3b          │ ~5-10s      │ Adequate    │
 * │ gemini-2.5-flash     │ ~2-4s       │ Very Good   │
 * │ gpt-4o-mini          │ ~2-4s       │ Very Good   │
 * └──────────────────────┴─────────────┴─────────────┘
 *
 * Configuration:
 * - AI_PROVIDER: 'ollama' | 'gemini' | 'openai' (forces specific provider)
 * - OLLAMA_MODEL: Model name for Ollama (default: qwen3-vl:30b)
 * - OLLAMA_BASE_URL: Ollama API URL (default: http://localhost:11434/v1)
 *
 * For faster local dev, set: OLLAMA_MODEL=qwen2.5:7b
 */

import OpenAI from "openai";
import { generateWithAnthropic } from "./anthropic-provider";
import { AIConnectionError } from "./connection-errors";
import {
  resolveAIRoute,
  type AIRequester,
  type InstanceAISettings,
  type PersonAIConnection,
} from "./connection-resolver";
import { openAIClientFor } from "./person-clients";
import { geminiFailure, openAIFailure } from "./provider-failures";
import { requireReplyText } from "./reply-text";

// Provider types
export type AIProviderType = "ollama" | "gemini" | "openai" | "anthropic";

export interface AICompletionOptions {
  temperature?: number;
  maxTokens?: number;
  jsonMode?: boolean;
}

export interface AICompletionResult {
  text: string;
  provider: AIProviderType;
}

// Lazy-loaded clients to reduce bundle size
// Note: Ollama uses native fetch API in generateWithOllama, not OpenAI SDK
let openaiClient: OpenAI | null = null;
let geminiClient: import("@google/generative-ai").GoogleGenerativeAI | null =
  null;
let geminiModel: import("@google/generative-ai").GenerativeModel | null = null;

// Ollama availability cache (30-second TTL)
let ollamaAvailabilityCache: { available: boolean; timestamp: number } | null =
  null;
const OLLAMA_CACHE_TTL_MS = 30000;

const OPENAI_DEFAULT_MODEL = "gpt-4o-mini";
const GEMINI_DEFAULT_MODEL = "gemini-2.5-flash";

// Retry configuration
const MAX_RETRIES = 2;
const INITIAL_RETRY_DELAY_MS = 1000;

/**
 * Check if an error is retryable (transient network/rate limit issues)
 */
function isRetryableError(error: unknown): boolean {
  if (error instanceof AIConnectionError) return error.retryable;
  if (!(error instanceof Error)) return false;

  const message = error.message.toLowerCase();

  // Rate limit errors
  if (message.includes("rate limit") || message.includes("429")) return true;

  // Network errors
  if (
    message.includes("network") ||
    message.includes("timeout") ||
    message.includes("econnreset")
  )
    return true;

  // Server errors (5xx)
  if (
    message.includes("500") ||
    message.includes("502") ||
    message.includes("503") ||
    message.includes("504")
  )
    return true;

  // Specific provider transient errors
  if (message.includes("overloaded") || message.includes("capacity"))
    return true;

  return false;
}

/**
 * Retry a function with exponential backoff
 */
async function withRetry<T>(
  fn: () => Promise<T>,
  provider: string,
  maxRetries: number = MAX_RETRIES,
): Promise<T> {
  let lastError: Error | null = null;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));

      // Don't retry non-retryable errors or on last attempt
      if (!isRetryableError(error) || attempt === maxRetries) {
        throw lastError;
      }

      // Exponential backoff: 1s, 2s, 4s...
      const delay = INITIAL_RETRY_DELAY_MS * Math.pow(2, attempt);
      console.log(
        `[AI Provider] ${provider} attempt ${attempt + 1} failed, retrying in ${delay}ms:`,
        lastError.message,
      );
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }

  throw lastError || new Error("Retry failed");
}

/**
 * Check if Ollama is available by testing the connection
 * Results are cached for 30 seconds to avoid repeated network requests
 */
async function isOllamaAvailable(): Promise<boolean> {
  // Return cached result if still valid
  if (
    ollamaAvailabilityCache &&
    Date.now() - ollamaAvailabilityCache.timestamp < OLLAMA_CACHE_TTL_MS
  ) {
    return ollamaAvailabilityCache.available;
  }

  const baseUrl = process.env.OLLAMA_BASE_URL || "http://localhost:11434/v1";
  try {
    const response = await fetch(baseUrl.replace("/v1", "/api/tags"), {
      method: "GET",
      signal: AbortSignal.timeout(2000), // 2 second timeout
    });
    const available = response.ok;
    ollamaAvailabilityCache = { available, timestamp: Date.now() };
    return available;
  } catch {
    ollamaAvailabilityCache = { available: false, timestamp: Date.now() };
    return false;
  }
}

/**
 * Get OpenAI client
 */
function getOpenAIClient(apiKey: string | undefined): OpenAI | null {
  if (!apiKey) return null;
  if (openaiClient) return openaiClient;

  openaiClient = new OpenAI({
    apiKey,
  });

  return openaiClient;
}

/**
 * Get Gemini client (lazy-loaded singleton)
 */
async function getGeminiClient(
  apiKey: string | undefined,
): Promise<import("@google/generative-ai").GoogleGenerativeAI | null> {
  if (!apiKey) return null;
  if (geminiClient) return geminiClient;

  const { GoogleGenerativeAI } = await import("@google/generative-ai");
  geminiClient = new GoogleGenerativeAI(apiKey);

  return geminiClient;
}

/**
 * Get Gemini model (lazy-loaded singleton)
 * Uses cached client and model instances to avoid re-creation on each request
 */
async function getGeminiModel(
  apiKey: string | undefined,
): Promise<import("@google/generative-ai").GenerativeModel | null> {
  if (geminiModel) return geminiModel;

  const client = await getGeminiClient(apiKey);
  if (!client) return null;

  geminiModel = client.getGenerativeModel({ model: GEMINI_DEFAULT_MODEL });

  return geminiModel;
}

async function createGeminiModel(
  apiKey: string,
  model: string,
): Promise<import("@google/generative-ai").GenerativeModel> {
  const { GoogleGenerativeAI } = await import("@google/generative-ai");
  return new GoogleGenerativeAI(apiKey).getGenerativeModel({ model });
}

// Ollama generation timeout (120 seconds)
const OLLAMA_GENERATION_TIMEOUT_MS = 120000;

/**
 * Generate completion using Ollama
 *
 * Uses native Ollama API to handle models with "thinking" mode (qwen3-vl)
 * that put their response in a separate field.
 * Includes 120-second timeout to prevent indefinite hangs.
 */
async function generateWithOllama(
  prompt: string,
  options: AICompletionOptions = {},
): Promise<string> {
  const baseUrl = process.env.OLLAMA_BASE_URL || "http://localhost:11434/v1";
  const ollamaUrl = baseUrl.replace("/v1", "");
  const model = process.env.OLLAMA_MODEL || "qwen3-vl:30b";

  // Create abort controller for timeout
  const abortController = new AbortController();
  const timeoutId = setTimeout(() => {
    abortController.abort();
  }, OLLAMA_GENERATION_TIMEOUT_MS);

  try {
    // Use native Ollama API to access thinking field for reasoning models
    const response = await fetch(`${ollamaUrl}/api/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        prompt,
        stream: false,
        options: {
          temperature: options.temperature ?? 0.7,
          num_predict: options.maxTokens ?? 2048,
        },
        ...(options.jsonMode && { format: "json" }),
      }),
      signal: abortController.signal,
    });

    if (!response.ok) {
      throw new Error(`Ollama request failed: ${response.statusText}`);
    }

    const data = await response.json();

    // qwen3-vl and other thinking models put response in "thinking" field
    // Check both fields to handle different model behaviors
    const content = data.response || data.thinking || "";

    console.log(`[AI Provider] Ollama response (model: ${model}):`, {
      hasResponse: !!data.response,
      hasThinking: !!data.thinking,
      contentLength: content.length,
    });

    return content;
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      throw new Error(
        `Ollama generation timed out after ${OLLAMA_GENERATION_TIMEOUT_MS / 1000}s`,
      );
    }
    throw error;
  } finally {
    clearTimeout(timeoutId);
  }
}

/**
 * Generate completion using Gemini
 */
async function generateWithGemini(
  model: import("@google/generative-ai").GenerativeModel | null,
  prompt: string,
  options: AICompletionOptions = {},
): Promise<string> {
  if (!model) throw new Error("Gemini not configured");

  const result = await model.generateContent({
    contents: [{ role: "user", parts: [{ text: prompt }] }],
    generationConfig: {
      temperature: options.temperature ?? 0.7,
      maxOutputTokens: options.maxTokens ?? 2048,
      ...(options.jsonMode && { responseMimeType: "application/json" }),
    },
  });

  return result.response.text();
}

/**
 * Generate completion using OpenAI
 */
async function generateWithOpenAI(
  client: OpenAI | null,
  model: string,
  prompt: string,
  options: AICompletionOptions = {},
): Promise<string> {
  if (!client) throw new Error("OpenAI not configured");

  const response = await client.chat.completions.create({
    model,
    messages: [{ role: "user", content: prompt }],
    temperature: options.temperature ?? 0.7,
    max_tokens: options.maxTokens ?? 2048,
    ...(options.jsonMode && { response_format: { type: "json_object" } }),
  });

  return response.choices[0]?.message?.content || "";
}

export type { AIRequester } from "./connection-resolver";

/**
 * Determine which provider to use based on availability and configuration
 */
async function getInstanceProvider(): Promise<AIProviderType> {
  // Check if Ollama is explicitly disabled
  if (process.env.AI_PROVIDER === "gemini") return "gemini";
  if (process.env.AI_PROVIDER === "openai") return "openai";

  // Check if Ollama is available (primary)
  if (await isOllamaAvailable()) {
    return "ollama";
  }

  // Fallback to Gemini if configured
  if (
    process.env.GOOGLE_GENERATIVE_AI_API_KEY ||
    process.env.GOOGLE_AI_API_KEY
  ) {
    return "gemini";
  }

  // Fallback to OpenAI if configured
  if (process.env.OPENAI_API_KEY) {
    return "openai";
  }

  // Default to Ollama (will fail if not available, but gives clear error)
  return "ollama";
}

export async function getActiveProvider(
  requester: AIRequester,
): Promise<AIProviderType> {
  const route = await resolveAIRoute(requester);
  if (route.source === "person") return route.connection.provider;
  return getInstanceProvider();
}

/**
 * Main completion function with automatic fallback
 *
 * Priority: Ollama (local) → Gemini → OpenAI
 */
async function generateWithInstance(
  settings: InstanceAISettings,
  prompt: string,
  options: AICompletionOptions,
): Promise<AICompletionResult> {
  const providers: AIProviderType[] = [];

  // Build provider order based on configuration
  const explicitProvider = process.env.AI_PROVIDER as
    | AIProviderType
    | undefined;

  if (explicitProvider) {
    providers.push(explicitProvider);
  } else {
    // Default order: Ollama first, then cloud providers
    providers.push("ollama", "gemini", "openai");
  }

  let lastError: Error | null = null;

  for (const provider of providers) {
    try {
      let text: string;

      switch (provider) {
        case "ollama":
          if (!(await isOllamaAvailable())) {
            throw new Error("Ollama not available");
          }
          text = await withRetry(
            () => generateWithOllama(prompt, options),
            "ollama",
          );
          break;

        case "gemini":
          text = await withRetry(
            async () =>
              generateWithGemini(
                await getGeminiModel(settings.geminiApiKey),
                prompt,
                options,
              ),
            "gemini",
          );
          break;

        case "openai":
          text = await withRetry(
            () =>
              generateWithOpenAI(
                getOpenAIClient(settings.openaiApiKey),
                OPENAI_DEFAULT_MODEL,
                prompt,
                options,
              ),
            "openai",
          );
          break;

        default:
          continue;
      }

      if (!text.trim()) {
        throw new Error("AI provider returned no text");
      }

      return { text, provider };
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));
      console.warn(
        `[AI Provider] ${provider} failed after retries:`,
        lastError.message,
      );
      // Continue to next provider
    }
  }

  throw lastError || new Error("No AI provider available");
}

async function withPlainFailures(
  call: () => Promise<string>,
  classify: (
    error: unknown,
  ) =>
    | ReturnType<typeof openAIFailure>
    | Promise<ReturnType<typeof openAIFailure>>,
): Promise<string> {
  try {
    return await call();
  } catch (error) {
    const failure = await classify(error);
    if (failure) throw new AIConnectionError(failure);
    throw error;
  }
}

async function generateWithConnection(
  connection: PersonAIConnection,
  prompt: string,
  options: AICompletionOptions,
): Promise<string> {
  switch (connection.provider) {
    case "anthropic":
      return generateWithAnthropic(connection, prompt, options);
    case "openai":
      return withRetry(
        () =>
          withPlainFailures(
            () =>
              generateWithOpenAI(
                openAIClientFor(connection.apiKey, { maxRetries: 0 }),
                connection.model,
                prompt,
                options,
              ),
            openAIFailure,
          ),
        "openai",
      );
    case "gemini":
      return withRetry(
        () =>
          withPlainFailures(
            async () =>
              generateWithGemini(
                await createGeminiModel(connection.apiKey, connection.model),
                prompt,
                options,
              ),
            geminiFailure,
          ),
        "gemini",
      );
  }
}

export async function generateCompletion(
  requester: AIRequester,
  prompt: string,
  options: AICompletionOptions = {},
): Promise<AICompletionResult> {
  const route = await resolveAIRoute(requester);
  if (route.source === "person") {
    return completeWithConnection(route.connection, prompt, options);
  }
  return generateWithInstance(route.settings, prompt, options);
}

export async function completeWithConnection(
  connection: PersonAIConnection,
  prompt: string,
  options: AICompletionOptions = {},
): Promise<AICompletionResult> {
  const text = await generateWithConnection(connection, prompt, options);
  return { text: requireReplyText(text), provider: connection.provider };
}

/**
 * Simple wrapper that returns just the text (for backward compatibility)
 */
export async function complete(
  requester: AIRequester,
  prompt: string,
  options: AICompletionOptions = {},
): Promise<string> {
  const result = await generateCompletion(requester, prompt, options);
  return result.text;
}
