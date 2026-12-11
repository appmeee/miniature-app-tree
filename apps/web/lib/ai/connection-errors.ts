export const AI_CONNECTION_FAILURES = [
  "invalid_key",
  "no_model_access",
  "rate_limited",
  "unreachable",
  "provider_unavailable",
  "rejected",
  "refused",
  "unreadable",
  "empty_reply",
] as const;

export type AIConnectionFailure = (typeof AI_CONNECTION_FAILURES)[number];

export const AI_CONNECTION_DATABASE_UPDATE_NEEDED = "database_update_needed";

export const AI_CONNECTION_FAILURE_MESSAGES: Record<
  AIConnectionFailure,
  string
> = {
  invalid_key:
    "The key was not accepted. Check that you copied the whole key and that it is still active.",
  no_model_access: "This key does not have access to the chosen model.",
  rate_limited:
    "The provider is limiting requests for this key right now. Try again in a minute.",
  unreachable:
    "The provider could not be reached. Check this server's internet connection and try again.",
  provider_unavailable:
    "The provider is having trouble right now. Try again later.",
  rejected:
    "The provider turned the request down. Check the account the key belongs to, including its billing.",
  refused: "The AI declined to answer this request.",
  unreadable:
    "Your saved AI connection could not be read. Connect your AI again in Settings.",
  empty_reply: "The AI sent back an empty answer. Try again.",
};

const RETRYABLE_FAILURES: ReadonlySet<AIConnectionFailure> = new Set([
  "rate_limited",
  "unreachable",
  "provider_unavailable",
]);

export class AIConnectionError extends Error {
  readonly reason: AIConnectionFailure;
  readonly retryable: boolean;

  constructor(reason: AIConnectionFailure) {
    super(AI_CONNECTION_FAILURE_MESSAGES[reason]);
    this.name = "AIConnectionError";
    this.reason = reason;
    this.retryable = RETRYABLE_FAILURES.has(reason);
  }
}

export function throwIfConnectionFailure(error: unknown): void {
  if (error instanceof AIConnectionError) throw error;
}
