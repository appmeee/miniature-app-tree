import { AsyncLocalStorage } from "node:async_hooks";
import { AIConnectionError } from "./connection-errors";

const peopleNotedInRun = new AsyncLocalStorage<Set<string>>();

export function inBackgroundRun<T>(work: () => Promise<T>): Promise<T> {
  if (peopleNotedInRun.getStore()) return work();
  return peopleNotedInRun.run(new Set(), work);
}

export function noteConnectionFailure(
  userId: string,
  error: AIConnectionError,
): void {
  const noted = peopleNotedInRun.getStore();
  if (noted?.has(userId)) return;
  noted?.add(userId);
  console.warn(
    `[AI connection] Background work for user ${userId} could not use their own AI connection: ${error.reason}`,
  );
}

export function fallBackOnConnectionFailure<T>(
  userId: string,
  fallback: () => T,
): (error: unknown) => T {
  return (error) => {
    if (!(error instanceof AIConnectionError)) throw error;
    noteConnectionFailure(userId, error);
    return fallback();
  };
}
