/**
 * AI Security Module
 *
 * Comprehensive protection against prompt injection attacks.
 * Includes input scanning, output validation, and threat classification.
 */

export * from './types';
export * from './injection-detector';
export * from './output-validator';

// Re-export main classes for convenience
export { InjectionDetector, injectionDetector } from './injection-detector';
export { OutputValidator, outputValidator } from './output-validator';

// Convenience function for scanning content before AI processing
import { injectionDetector } from './injection-detector';
import { outputValidator } from './output-validator';
import type { ContentToScan, ContentScanResult, OutputValidationResult } from './types';

/**
 * Scan content for prompt injection before sending to AI
 */
export function scanContent(content: ContentToScan): ContentScanResult {
  return injectionDetector.scan(content);
}

/**
 * Validate AI output before showing to user
 */
export function validateOutput(
  output: string,
  originalInput?: string
): OutputValidationResult {
  return outputValidator.validate(output, { originalInput });
}

/**
 * Combined pre-flight check for AI processing
 * Returns true if content is safe to process
 */
export function isContentSafe(content: ContentToScan): boolean {
  const result = injectionDetector.scan(content);
  return result.riskScore < 40; // Below warning threshold
}

/**
 * Quick check if content might contain injections (fast path)
 */
export function quickContentCheck(text: string): boolean {
  return injectionDetector.quickCheck(text);
}

/**
 * Quick check if AI output is valid (fast path)
 */
export function quickOutputCheck(output: string): boolean {
  return outputValidator.quickValidate(output);
}
