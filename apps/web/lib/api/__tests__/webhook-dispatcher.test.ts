import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SafeFetchDeps } from "@/lib/security/safe-fetch";

const findMany = vi.hoisted(() => vi.fn());
const update = vi.hoisted(() => vi.fn());
const resolveHost = vi.hoisted(() => vi.fn<SafeFetchDeps["resolve"]>());
const sendRequest = vi.hoisted(() => vi.fn<SafeFetchDeps["send"]>());

vi.mock("@/lib/db/prisma", () => ({
  prisma: { webhookSubscription: { findMany, update } },
}));

vi.mock("@/lib/security/safe-fetch", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/lib/security/safe-fetch")>();
  return {
    ...actual,
    safeFetch: actual.createSafeFetch({
      resolve: resolveHost,
      send: sendRequest,
    }),
  };
});

import { dispatchWebhook, sendTestWebhook } from "../webhook-dispatcher";

const RESPONSE_TEXT = "stack trace: db password hunter2";

const dnsTable: Record<string, string> = {
  "hooks.example.com": "93.184.215.14",
  "hooks.internal.example.com": "10.0.0.5",
  n8n: "172.18.0.3",
};

const globalFetch = vi.fn<typeof fetch>();

function subscription(url: string) {
  return { id: "sub-1", url, secret: "whsec_test" };
}

function failingResponse(): Response {
  return new Response(RESPONSE_TEXT, { status: 500 });
}

function okResponse(): Response {
  return new Response("ok", { status: 200 });
}

async function deliver(): Promise<{ sent: number; failed: number }> {
  const delivery = dispatchWebhook("user-1", "message.received", {
    id: "msg-1",
  });
  await vi.runAllTimersAsync();
  return delivery;
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers();
  vi.stubGlobal("fetch", globalFetch);
  vi.spyOn(console, "error").mockImplementation(() => {});
  update.mockResolvedValue({ failCount: 1 });
  resolveHost.mockImplementation(async (hostname) => {
    const address = dnsTable[hostname];
    return address ? [{ address, family: 4 }] : [];
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("webhook delivery failures", () => {
  it("stores only the status code when the endpoint answers with an error", async () => {
    findMany.mockResolvedValue([subscription("https://hooks.example.com/in")]);
    globalFetch.mockImplementation(async () => failingResponse());
    sendRequest.mockImplementation(async () => failingResponse());

    const result = await deliver();

    expect(result).toEqual({ sent: 0, failed: 1 });
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ lastError: "HTTP 500" }),
      }),
    );
    expect(JSON.stringify(update.mock.calls)).not.toContain("hunter2");
  });

  it("stores a fixed message when the request itself fails", async () => {
    findMany.mockResolvedValue([subscription("https://hooks.example.com/in")]);
    const networkError = new Error("connect ECONNREFUSED 93.184.215.14:443");
    globalFetch.mockRejectedValue(networkError);
    sendRequest.mockRejectedValue(networkError);

    await deliver();

    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ lastError: "Request failed" }),
      }),
    );
    expect(JSON.stringify(update.mock.calls)).not.toContain("ECONNREFUSED");
  });

  it("reports only the status code from a test delivery", async () => {
    globalFetch.mockImplementation(async () => failingResponse());
    sendRequest.mockImplementation(async () => failingResponse());

    const result = await sendTestWebhook(
      "https://hooks.example.com/in",
      "whsec_test",
    );

    expect(result).toEqual({
      success: false,
      statusCode: 500,
      error: "HTTP 500",
    });
  });

  it("clears lastError after a successful delivery", async () => {
    findMany.mockResolvedValue([subscription("https://hooks.example.com/in")]);
    globalFetch.mockImplementation(async () => okResponse());
    sendRequest.mockImplementation(async () => okResponse());

    const result = await deliver();

    expect(result).toEqual({ sent: 1, failed: 0 });
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ failCount: 0, lastError: null }),
      }),
    );
  });
});
