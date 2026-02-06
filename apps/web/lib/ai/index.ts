/**
 * AI Service - Unified interface for AI operations
 *
 * Provider priority:
 * 1. Ollama (local) - Primary when available
 * 2. Gemini Flash - Cloud fallback
 * 3. OpenAI - Secondary cloud fallback
 *
 * Set AI_PROVIDER env var to force a specific provider.
 */

export * from "./gemini-service";

// Re-export provider utilities
export {
  complete,
  generateCompletion,
  getActiveProvider,
  type AIProviderType,
  type AICompletionOptions,
  type AICompletionResult,
} from "./provider";

// Re-export for backward compatibility
export { SmartReplyService } from "./smart-reply";
