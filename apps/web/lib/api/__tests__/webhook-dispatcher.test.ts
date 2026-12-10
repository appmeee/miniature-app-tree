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

describe("webhook delivery destinations", () => {
  beforeEach(() => {
    globalFetch.mockImplementation(async () => okResponse());
    sendRequest.mockImplementation(async () => okResponse());
  });

  it("delivers to a public endpoint by connecting to the address it checked", async () => {
    findMany.mockResolvedValue([subscription("https://hooks.example.com/in")]);

    const result = await deliver();

    expect(result).toEqual({ sent: 1, failed: 0 });
    expect(sendRequest).toHaveBeenCalledTimes(1);
    const request = sendRequest.mock.calls[0][0];
    expect(request.addresses).toEqual([
      { address: "93.184.215.14", family: 4 },
    ]);
    expect(request.method).toBe("POST");
    expect(request.headers.get("x-webhook-signature")).toMatch(/^sha256=/);
    expect(globalFetch).not.toHaveBeenCalled();
  });

  it("does not deliver to a host that resolves to a private address", async () => {
    findMany.mockResolvedValue([
      subscription("https://hooks.internal.example.com/in"),
    ]);

    const result = await deliver();

    expect(result).toEqual({ sent: 0, failed: 1 });
    expect(sendRequest).not.toHaveBeenCalled();
    expect(globalFetch).not.toHaveBeenCalled();
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          lastError: expect.stringContaining("ALLOWED_PRIVATE_HOSTS"),
        }),
      }),
    );
  });

  it("delivers to a private host listed in ALLOWED_PRIVATE_HOSTS", async () => {
    vi.stubEnv("ALLOWED_PRIVATE_HOSTS", "n8n:5678");
    findMany.mockResolvedValue([subscription("http://n8n:5678/webhook/abc")]);

    const result = await deliver();

    expect(result).toEqual({ sent: 1, failed: 0 });
    expect(sendRequest.mock.calls[0][0].addresses).toEqual([
      { address: "172.18.0.3", family: 4 },
    ]);
    expect(globalFetch).not.toHaveBeenCalled();
  });

  it("does not follow redirects", async () => {
    findMany.mockResolvedValue([subscription("https://hooks.example.com/in")]);
    const redirect = () =>
      new Response(null, {
        status: 307,
        headers: { location: "https://hooks.example.com/elsewhere" },
      });
    globalFetch.mockImplementation(async () => redirect());
    sendRequest.mockImplementation(async () => redirect());

    await deliver();

    expect(sendRequest).toHaveBeenCalledTimes(3);
    for (const [request] of sendRequest.mock.calls) {
      expect(request.url.href).toBe("https://hooks.example.com/in");
    }
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ lastError: "HTTP 307" }),
      }),
    );
  });

  it("refuses a private destination for a test delivery", async () => {
    const result = await sendTestWebhook("http://10.0.0.1/hook", "whsec_test");

    expect(result.success).toBe(false);
    expect(result.error).toContain("private network");
    expect(sendRequest).not.toHaveBeenCalled();
    expect(globalFetch).not.toHaveBeenCalled();
  });
});
