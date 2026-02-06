/**
 * Matrix SDK Logger Configuration
 *
 * Configures the matrix-js-sdk logger to reduce verbosity in production.
 * This addresses excessive console logging from components like PerSessionKeyBackupDownloader
 * which can produce 10,000+ DEBUG/INFO messages making 404 requests for room keys.
 *
 * The Matrix SDK uses loglevel internally. We configure it before the SDK is used
 * to prevent noisy logs in production environments.
 */

const isDev = process.env.NODE_ENV === "development";

/**
 * Configure the Matrix SDK logger for reduced verbosity in production.
 * Should be called once when the SDK is first loaded.
 */
export async function configureMatrixLogger(): Promise<void> {
  try {
    // Import the logger from matrix-js-sdk
    const { logger } = await import("matrix-js-sdk/lib/logger");

    // In production, set log level to WARN to suppress DEBUG/INFO messages
    // This silences the PerSessionKeyBackupDownloader spam and other verbose logs
    if (!isDev) {
      // The logger uses loglevel which has setLevel method
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const loggerWithLevel = logger as any;
      if (typeof loggerWithLevel.setLevel === "function") {
        // Log levels: TRACE=0, DEBUG=1, INFO=2, WARN=3, ERROR=4, SILENT=5
        loggerWithLevel.setLevel("warn");
      }
    }
  } catch (err) {
    // Non-fatal - logger configuration is optional
    console.warn("[Matrix] Failed to configure logger:", err);
  }
}

/**
 * Patterns to filter from Matrix crypto logs.
 * These patterns match noisy DEBUG/INFO logs that don't provide value in production.
 */
const FILTERED_LOG_PATTERNS = [
  "PerSessionKeyBackupDownloader",
  "KeyBackupDownloader",
  "Downloading key for session",
  "No backup for session",
  "backup download",
  "Checking backup for",
];

/**
 * Creates a filtered logger wrapper that suppresses noisy messages.
 * Use this when you need finer control over which logs are suppressed.
 */
export function createFilteredLogger(baseLogger: {
  debug: (...args: unknown[]) => void;
  info: (...args: unknown[]) => void;
  warn: (...args: unknown[]) => void;
  error: (...args: unknown[]) => void;
}) {
  const shouldFilter = (args: unknown[]): boolean => {
    if (isDev) return false; // Don't filter in development

    const message = args.map(String).join(" ");
    return FILTERED_LOG_PATTERNS.some((pattern) => message.includes(pattern));
  };

  return {
    debug: (...args: unknown[]) => {
      if (!shouldFilter(args)) {
        baseLogger.debug(...args);
      }
    },
    info: (...args: unknown[]) => {
      if (!shouldFilter(args)) {
        baseLogger.info(...args);
      }
    },
    warn: (...args: unknown[]) => {
      // Always allow warnings through
      baseLogger.warn(...args);
    },
    error: (...args: unknown[]) => {
      // Always allow errors through
      baseLogger.error(...args);
    },
  };
}
