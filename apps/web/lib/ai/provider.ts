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

import OpenAI from 'openai';

// Provider types
export type AIProviderType = 'ollama' | 'gemini' | 'openai';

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
let ollamaClient: OpenAI | null = null;
let openaiClient: OpenAI | null = null;
let geminiModel: import('@google/generative-ai').GenerativeModel | null = null;

/**
 * Check if Ollama is available by testing the connection
 */
async function isOllamaAvailable(): Promise<boolean> {
  const baseUrl = process.env.OLLAMA_BASE_URL || 'http://localhost:11434/v1';
  try {
    const response = await fetch(baseUrl.replace('/v1', '/api/tags'), {
      method: 'GET',
      signal: AbortSignal.timeout(2000), // 2 second timeout
    });
    return response.ok;
  } catch {
    return false;
  }
}

/**
 * Get Ollama client (uses OpenAI SDK with custom base URL)
 */
function getOllamaClient(): OpenAI {
  if (ollamaClient) return ollamaClient;

  const baseUrl = process.env.OLLAMA_BASE_URL || 'http://localhost:11434/v1';
  ollamaClient = new OpenAI({
    baseURL: baseUrl,
    apiKey: 'ollama', // Ollama doesn't require a real API key
  });

  return ollamaClient;
}

/**
 * Get OpenAI client
 */
function getOpenAIClient(): OpenAI | null {
  if (!process.env.OPENAI_API_KEY) return null;
  if (openaiClient) return openaiClient;

  openaiClient = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY,
  });

  return openaiClient;
}

/**
 * Get Gemini model (lazy-loaded)
 */
async function getGeminiModel(): Promise<import('@google/generative-ai').GenerativeModel | null> {
  const apiKey = process.env.GOOGLE_GENERATIVE_AI_API_KEY || process.env.GOOGLE_AI_API_KEY;
  if (!apiKey) return null;
  if (geminiModel) return geminiModel;

  const { GoogleGenerativeAI } = await import('@google/generative-ai');
  const genAI = new GoogleGenerativeAI(apiKey);
  geminiModel = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });

  return geminiModel;
}

/**
 * Generate completion using Ollama
 *
 * Uses native Ollama API to handle models with "thinking" mode (qwen3-vl)
 * that put their response in a separate field.
 */
async function generateWithOllama(
  prompt: string,
  options: AICompletionOptions = {}
): Promise<string> {
  const baseUrl = process.env.OLLAMA_BASE_URL || 'http://localhost:11434/v1';
  const ollamaUrl = baseUrl.replace('/v1', '');
  const model = process.env.OLLAMA_MODEL || 'qwen3-vl:30b';

  // Use native Ollama API to access thinking field for reasoning models
  const response = await fetch(`${ollamaUrl}/api/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model,
      prompt,
      stream: false,
      options: {
        temperature: options.temperature ?? 0.7,
        num_predict: options.maxTokens ?? 2048,
      },
      ...(options.jsonMode && { format: 'json' }),
    }),
  });

  if (!response.ok) {
    throw new Error(`Ollama request failed: ${response.statusText}`);
  }

  const data = await response.json();

  // qwen3-vl and other thinking models put response in "thinking" field
  // Check both fields to handle different model behaviors
  const content = data.response || data.thinking || '';

  console.log(`[AI Provider] Ollama response (model: ${model}):`, {
    hasResponse: !!data.response,
    hasThinking: !!data.thinking,
    contentLength: content.length,
  });

  return content;
}

/**
 * Generate completion using Gemini
 */
async function generateWithGemini(
  prompt: string,
  options: AICompletionOptions = {}
): Promise<string> {
  const model = await getGeminiModel();
  if (!model) throw new Error('Gemini not configured');

  const result = await model.generateContent({
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: {
      temperature: options.temperature ?? 0.7,
      maxOutputTokens: options.maxTokens ?? 2048,
      ...(options.jsonMode && { responseMimeType: 'application/json' }),
    },
  });

  return result.response.text();
}

/**
 * Generate completion using OpenAI
 */
async function generateWithOpenAI(
  prompt: string,
  options: AICompletionOptions = {}
): Promise<string> {
  const client = getOpenAIClient();
  if (!client) throw new Error('OpenAI not configured');

  const response = await client.chat.completions.create({
    model: 'gpt-4o-mini',
    messages: [{ role: 'user', content: prompt }],
    temperature: options.temperature ?? 0.7,
    max_tokens: options.maxTokens ?? 2048,
    ...(options.jsonMode && { response_format: { type: 'json_object' } }),
  });

  return response.choices[0]?.message?.content || '';
}

/**
 * Determine which provider to use based on availability and configuration
 */
export async function getActiveProvider(): Promise<AIProviderType> {
  // Check if Ollama is explicitly disabled
  if (process.env.AI_PROVIDER === 'gemini') return 'gemini';
  if (process.env.AI_PROVIDER === 'openai') return 'openai';

  // Check if Ollama is available (primary)
  if (await isOllamaAvailable()) {
    return 'ollama';
  }

  // Fallback to Gemini if configured
  if (process.env.GOOGLE_GENERATIVE_AI_API_KEY || process.env.GOOGLE_AI_API_KEY) {
    return 'gemini';
  }

  // Fallback to OpenAI if configured
  if (process.env.OPENAI_API_KEY) {
    return 'openai';
  }

  // Default to Ollama (will fail if not available, but gives clear error)
  return 'ollama';
}

/**
 * Main completion function with automatic fallback
 *
 * Priority: Ollama (local) → Gemini → OpenAI
 */
export async function generateCompletion(
  prompt: string,
  options: AICompletionOptions = {}
): Promise<AICompletionResult> {
  const providers: AIProviderType[] = [];

  // Build provider order based on configuration
  const explicitProvider = process.env.AI_PROVIDER as AIProviderType | undefined;

  if (explicitProvider) {
    providers.push(explicitProvider);
  } else {
    // Default order: Ollama first, then cloud providers
    providers.push('ollama', 'gemini', 'openai');
  }

  let lastError: Error | null = null;

  for (const provider of providers) {
    try {
      let text: string;

      switch (provider) {
        case 'ollama':
          if (!(await isOllamaAvailable())) {
            throw new Error('Ollama not available');
          }
          text = await generateWithOllama(prompt, options);
          break;

        case 'gemini':
          text = await generateWithGemini(prompt, options);
          break;

        case 'openai':
          text = await generateWithOpenAI(prompt, options);
          break;

        default:
          continue;
      }

      return { text, provider };
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));
      console.warn(`[AI Provider] ${provider} failed:`, lastError.message);
      // Continue to next provider
    }
  }

  throw lastError || new Error('No AI provider available');
}

/**
 * Simple wrapper that returns just the text (for backward compatibility)
 */
export async function complete(
  prompt: string,
  options: AICompletionOptions = {}
): Promise<string> {
  const result = await generateCompletion(prompt, options);
  return result.text;
}
