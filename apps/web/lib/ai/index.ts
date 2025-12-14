/**
 * AI Service - Unified interface for AI operations
 * Supports Gemini Flash (default) and OpenAI as providers
 */

export * from './gemini-service';

// Re-export for backward compatibility
export { SmartReplyService } from './smart-reply';

// AI Provider configuration
export type AIProvider = 'gemini' | 'openai';

export function getDefaultProvider(): AIProvider {
  // Prefer Gemini Flash for cost efficiency
  if (process.env.GOOGLE_AI_API_KEY) {
    return 'gemini';
  }
  if (process.env.OPENAI_API_KEY) {
    return 'openai';
  }
  return 'gemini'; // Default to Gemini
}
