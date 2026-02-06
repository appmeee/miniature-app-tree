/**
 * Structured result type for integration operations.
 * Enables explicit error handling without exceptions.
 */

export type Result<T, E = IntegrationError> =
  | { success: true; data: T }
  | { success: false; error: E };

/**
 * Standardized error structure for all integration operations.
 */
export interface IntegrationError {
  /** Typed error code for programmatic handling */
  code: IntegrationErrorCode;
  /** Human-readable error message */
  message: string;
  /** Whether the operation can be retried */
  retryable: boolean;
  /** Suggested retry delay in milliseconds */
  retryAfterMs?: number;
  /** Additional context for debugging */
  metadata?: Record<string, unknown>;
}

/**
 * Exhaustive list of integration error codes.
 * Enables switch statements with compile-time exhaustiveness checks.
 */
export type IntegrationErrorCode =
  | "AUTH_EXPIRED"
  | "AUTH_REVOKED"
  | "RATE_LIMITED"
  | "NETWORK_ERROR"
  | "INVALID_CHANNEL"
  | "PERMISSION_DENIED"
  | "MESSAGE_TOO_LARGE"
  | "UNSUPPORTED_ATTACHMENT"
  | "RECIPIENT_NOT_FOUND"
  | "CHANNEL_NOT_FOUND"
  | "THREAD_NOT_FOUND"
  | "INVALID_CONTENT"
  | "QUOTA_EXCEEDED"
  | "SERVICE_UNAVAILABLE"
  | "TIMEOUT"
  | "UNKNOWN";

// Helper functions for creating Result values

export function ok<T>(data: T): Result<T, never> {
  return { success: true, data };
}

export function err<E = IntegrationError>(error: E): Result<never, E> {
  return { success: false, error };
}

export function integrationError(
  code: IntegrationErrorCode,
  message: string,
  options?: {
    retryable?: boolean;
    retryAfterMs?: number;
    metadata?: Record<string, unknown>;
  },
): IntegrationError {
  return {
    code,
    message,
    retryable: options?.retryable ?? isRetryableByDefault(code),
    retryAfterMs: options?.retryAfterMs,
    metadata: options?.metadata,
  };
}

function isRetryableByDefault(code: IntegrationErrorCode): boolean {
  switch (code) {
    case "RATE_LIMITED":
    case "NETWORK_ERROR":
    case "SERVICE_UNAVAILABLE":
    case "TIMEOUT":
      return true;
    case "AUTH_EXPIRED":
    case "AUTH_REVOKED":
    case "PERMISSION_DENIED":
    case "INVALID_CHANNEL":
    case "MESSAGE_TOO_LARGE":
    case "UNSUPPORTED_ATTACHMENT":
    case "RECIPIENT_NOT_FOUND":
    case "CHANNEL_NOT_FOUND":
    case "THREAD_NOT_FOUND":
    case "INVALID_CONTENT":
    case "QUOTA_EXCEEDED":
    case "UNKNOWN":
      return false;
  }
}

/**
 * Unwrap a Result or throw. Use sparingly - prefer pattern matching.
 */
export function unwrap<T>(result: Result<T>): T {
  if (result.success) {
    return result.data;
  }
  throw new Error(
    `Integration error: ${result.error.code} - ${result.error.message}`,
  );
}

/**
 * Map over a successful result. Errors pass through unchanged.
 */
export function mapResult<T, U>(
  result: Result<T>,
  fn: (data: T) => U,
): Result<U> {
  if (result.success) {
    return ok(fn(result.data));
  }
  return result;
}

/**
 * Chain Result-returning operations. Short-circuits on first error.
 */
export async function chainResult<T, U>(
  result: Result<T>,
  fn: (data: T) => Promise<Result<U>>,
): Promise<Result<U>> {
  if (result.success) {
    return fn(result.data);
  }
  return result;
}
