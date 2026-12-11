import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  AI_CONNECTION_FAILURE_MESSAGES,
  AIConnectionError,
} from "../connection-errors";
import {
  fallBackOnConnectionFailure,
  inBackgroundRun,
  noteConnectionFailure,
} from "../connection-failure-log";

describe("background work that meets a person's failing AI connection", () => {
  let warn: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("logs the reason and the person's id once per run", async () => {
    await inBackgroundRun(async () => {
      noteConnectionFailure("person-a", new AIConnectionError("invalid_key"));
      noteConnectionFailure("person-a", new AIConnectionError("invalid_key"));
      await Promise.all([
        Promise.resolve().then(() =>
          noteConnectionFailure(
            "person-a",
            new AIConnectionError("rate_limited"),
          ),
        ),
      ]);
    });

    expect(warn).toHaveBeenCalledTimes(1);
    const line = String(warn.mock.calls[0]?.[0]);
    expect(line).toContain("person-a");
    expect(line).toContain("invalid_key");
    expect(line).not.toContain(AI_CONNECTION_FAILURE_MESSAGES.invalid_key);
  });

  it("logs again in the next run", async () => {
    const failure = new AIConnectionError("unreadable");

    await inBackgroundRun(async () =>
      noteConnectionFailure("person-a", failure),
    );
    await inBackgroundRun(async () =>
      noteConnectionFailure("person-a", failure),
    );

    expect(warn).toHaveBeenCalledTimes(2);
  });

  it("logs each person in a run once", async () => {
    await inBackgroundRun(async () => {
      noteConnectionFailure("person-a", new AIConnectionError("invalid_key"));
      noteConnectionFailure("person-b", new AIConnectionError("invalid_key"));
      noteConnectionFailure("person-b", new AIConnectionError("invalid_key"));
    });

    expect(warn).toHaveBeenCalledTimes(2);
  });

  it("treats a run started inside another run as the same run", async () => {
    await inBackgroundRun(async () => {
      noteConnectionFailure("person-a", new AIConnectionError("invalid_key"));
      await inBackgroundRun(async () =>
        noteConnectionFailure(
          "person-a",
          new AIConnectionError("invalid_key"),
        ),
      );
    });

    expect(warn).toHaveBeenCalledTimes(1);
  });

  it("counts work that outlives its run as part of that run", async () => {
    let finishLater: Promise<void> = Promise.resolve();

    await inBackgroundRun(async () => {
      finishLater = new Promise<void>((resolve) => setTimeout(resolve, 0)).then(
        () =>
          noteConnectionFailure(
            "person-a",
            new AIConnectionError("invalid_key"),
          ),
      );
      noteConnectionFailure("person-a", new AIConnectionError("invalid_key"));
    });
    await finishLater;

    expect(warn).toHaveBeenCalledTimes(1);
  });

  it("logs every failure outside a run", () => {
    noteConnectionFailure("person-a", new AIConnectionError("invalid_key"));
    noteConnectionFailure("person-a", new AIConnectionError("invalid_key"));

    expect(warn).toHaveBeenCalledTimes(2);
  });

  it("carries on with the fallback after a connection failure", async () => {
    const result = await Promise.reject<string[]>(
      new AIConnectionError("invalid_key"),
    ).catch(fallBackOnConnectionFailure("person-a", () => ["fallback"]));

    expect(result).toEqual(["fallback"]);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it("leaves any other failure as it was", async () => {
    const other = new Error("database went away");

    await expect(
      Promise.reject(other).catch(
        fallBackOnConnectionFailure("person-a", () => []),
      ),
    ).rejects.toBe(other);
    expect(warn).not.toHaveBeenCalled();
  });
});
