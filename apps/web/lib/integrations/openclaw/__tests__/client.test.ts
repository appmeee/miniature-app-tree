import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SafeFetchDeps } from "@/lib/security/safe-fetch";

const resolveHost = vi.hoisted(() => vi.fn<SafeFetchDeps["resolve"]>());
const sendRequest = vi.hoisted(() => vi.fn<SafeFetchDeps["send"]>());

vi.mock("@/lib/security/encryption", () => ({
  decryptFast: vi.fn().mockReturnValue("decrypted-token"),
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

import { createOpenClawClient } from "../client";

const LOCAL_GATEWAY = "http://localhost:18789";
const PUBLIC_GATEWAY = "https://gateway.example.com";

const dnsTable: Record<string, string> = {
  localhost: "127.0.0.1",
  "gateway.example.com": "93.184.215.14",
};

const globalFetch = vi.fn<typeof fetch>();

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal("fetch", globalFetch);
  resolveHost.mockImplementation(async (hostname) => {
    const address = dnsTable[hostname];
    return address ? [{ address, family: 4 }] : [];
  });
  globalFetch.mockImplementation(async () => jsonResponse({ ok: true }));
  sendRequest.mockImplementation(async () =>
    jsonResponse({ ok: true, runId: "run-1" }),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("OpenClawClient", () => {
  it("refuses a local gateway until its host is listed", async () => {
    const result = await createOpenClawClient(
      LOCAL_GATEWAY,
      "enc",
    ).testConnection();

    expect(result.reachable).toBe(false);
    expect(result.error).toContain("ALLOWED_PRIVATE_HOSTS");
    expect(sendRequest).not.toHaveBeenCalled();
    expect(globalFetch).not.toHaveBeenCalled();
  });

  it("reaches a local gateway listed in ALLOWED_PRIVATE_HOSTS", async () => {
    vi.stubEnv("ALLOWED_PRIVATE_HOSTS", "localhost:18789");

    const result = await createOpenClawClient(
      LOCAL_GATEWAY,
      "enc",
    ).testConnection();

    expect(result.reachable).toBe(true);
    expect(sendRequest).toHaveBeenCalledTimes(1);
    const request = sendRequest.mock.calls[0][0];
    expect(request.url.href).toBe("http://localhost:18789/hooks/wake");
    expect(request.addresses).toEqual([{ address: "127.0.0.1", family: 4 }]);
    expect(request.headers.get("authorization")).toBe("Bearer decrypted-token");
    expect(globalFetch).not.toHaveBeenCalled();
  });

  it("reports a fixed message when the gateway cannot be reached", async () => {
    const networkError = new Error("connect ECONNREFUSED 93.184.215.14:443");
    globalFetch.mockRejectedValue(networkError);
    sendRequest.mockRejectedValue(networkError);

    const result = await createOpenClawClient(
      PUBLIC_GATEWAY,
      "enc",
    ).testConnection();

    expect(result).toEqual({
      reachable: false,
      latencyMs: null,
      error: "Connection failed",
    });
  });

  it("does not follow a redirect from the gateway", async () => {
    const redirect = () =>
      new Response(null, {
        status: 307,
        headers: { location: "https://elsewhere.example.com/hooks/wake" },
      });
    globalFetch.mockImplementation(async () => redirect());
    sendRequest.mockImplementation(async () => redirect());

    const result = await createOpenClawClient(
      PUBLIC_GATEWAY,
      "enc",
    ).testConnection();

    expect(result.reachable).toBe(false);
    expect(result.error).toBe("Gateway returned 307");
    expect(sendRequest).toHaveBeenCalledTimes(1);
  });

  it("sends the verification challenge to the checked address", async () => {
    vi.stubEnv("ALLOWED_PRIVATE_HOSTS", "localhost:18789");

    const result = await createOpenClawClient(
      LOCAL_GATEWAY,
      "enc",
    ).sendChallenge("nonce-1");

    expect(result).toEqual({ success: true, response: "run-1", error: null });
    const request = sendRequest.mock.calls[0][0];
    expect(request.url.href).toBe("http://localhost:18789/hooks/agent");
    expect(request.body).toContain("nonce-1");
    expect(globalFetch).not.toHaveBeenCalled();
  });

  it("refuses the verification challenge to an unlisted local gateway", async () => {
    const result = await createOpenClawClient(
      LOCAL_GATEWAY,
      "enc",
    ).sendChallenge("nonce-1");

    expect(result.success).toBe(false);
    expect(result.error).toContain("ALLOWED_PRIVATE_HOSTS");
    expect(sendRequest).not.toHaveBeenCalled();
    expect(globalFetch).not.toHaveBeenCalled();
  });
});
