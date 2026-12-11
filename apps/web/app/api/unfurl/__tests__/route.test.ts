import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  onTestFinished,
  vi,
} from "vitest";
import { NextRequest } from "next/server";

import type { SafeFetchDeps } from "@/lib/security/safe-fetch";

const mockAuth = vi.hoisted(() => vi.fn());
const resolveHost = vi.hoisted(() => vi.fn<SafeFetchDeps["resolve"]>());
const sendRequest = vi.hoisted(() => vi.fn<SafeFetchDeps["send"]>());

vi.mock("@/auth", () => ({ auth: mockAuth }));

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

import { POST } from "../route";

const PAGE =
  '<html><head><title>Example page</title><meta property="og:description" content="About the page"></head></html>';

function pageResponse(): Response {
  return new Response(PAGE, {
    status: 200,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

const globalFetch = vi.fn(async () => pageResponse());

const dnsTable: Record<string, string> = {
  "news.example.com": "93.184.215.14",
  "internal.example.com": "127.0.0.1",
  "printer.lan": "192.168.1.20",
};

function unfurlRequest(body: Record<string, unknown>): NextRequest {
  return new NextRequest("http://localhost/api/unfurl", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal("fetch", globalFetch);
  mockAuth.mockResolvedValue({ user: { id: "user-1" } });
  resolveHost.mockImplementation(async (hostname) => {
    const address = dnsTable[hostname];
    return address ? [{ address, family: 4 }] : [];
  });
  sendRequest.mockImplementation(async () => pageResponse());
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("POST /api/unfurl", () => {
  it("answers 401 without a session and fetches nothing", async () => {
    mockAuth.mockResolvedValue(null);

    const response = await POST(
      unfurlRequest({ url: "https://example.com/no-session" }),
    );

    expect(response.status).toBe(401);
    expect(globalFetch).not.toHaveBeenCalled();
  });

  it("previews a public page by connecting to the address it checked", async () => {
    const response = await POST(
      unfurlRequest({ url: "https://news.example.com/article" }),
    );

    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.preview.title).toBe("Example page");
    expect(sendRequest).toHaveBeenCalledTimes(1);
    expect(sendRequest.mock.calls[0][0].addresses).toEqual([
      { address: "93.184.215.14", family: 4 },
    ]);
    expect(globalFetch).not.toHaveBeenCalled();
  });

  it("gives no preview for a host name that resolves to 127.0.0.1", async () => {
    const response = await POST(
      unfurlRequest({ url: "https://internal.example.com/status" }),
    );

    expect(response.status).toBe(404);
    expect(sendRequest).not.toHaveBeenCalled();
    expect(globalFetch).not.toHaveBeenCalled();
  });

  it.each([
    "http://[::ffff:7f00:1]/",
    "http://[::]/",
    "http://[fc00::5]/",
    "http://100.64.0.1/",
  ])("gives no preview for %s", async (url) => {
    const response = await POST(unfurlRequest({ url }));

    expect(response.status).toBe(404);
    expect(sendRequest).not.toHaveBeenCalled();
    expect(globalFetch).not.toHaveBeenCalled();
  });

  it("gives no preview when a public page redirects to a private address", async () => {
    sendRequest.mockImplementationOnce(
      async () =>
        new Response(null, {
          status: 302,
          headers: { location: "http://10.0.0.1/admin" },
        }),
    );

    const response = await POST(
      unfurlRequest({ url: "https://news.example.com/moved" }),
    );

    expect(response.status).toBe(404);
    expect(sendRequest).toHaveBeenCalledTimes(1);
    expect(globalFetch).not.toHaveBeenCalled();
  });

  it("gives no preview and logs no address when the page misses the deadline", async () => {
    const realTimeout = AbortSignal.timeout.bind(AbortSignal);
    const shortDeadline = vi
      .spyOn(AbortSignal, "timeout")
      .mockImplementation(() => realTimeout(1));
    onTestFinished(() => shortDeadline.mockRestore());
    sendRequest.mockImplementationOnce(() => new Promise<Response>(() => {}));
    const logged = [
      vi.spyOn(console, "error").mockImplementation(() => undefined),
      vi.spyOn(console, "warn").mockImplementation(() => undefined),
      vi.spyOn(console, "log").mockImplementation(() => undefined),
    ];
    onTestFinished(() => logged.forEach((spy) => spy.mockRestore()));
    const url = "https://news.example.com/slow-page";

    const response = await POST(unfurlRequest({ url }));

    expect(shortDeadline).toHaveBeenCalledTimes(1);
    expect(sendRequest).toHaveBeenCalledTimes(1);
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({
      error: "Could not fetch preview for this URL",
    });
    const output = logged
      .flatMap((spy) => spy.mock.calls.flat())
      .map(String)
      .join("\n");
    expect(output).not.toContain("news.example.com");
  });

  it("does not use the private-hosts setting for previews", async () => {
    vi.stubEnv("ALLOWED_PRIVATE_HOSTS", "printer.lan");

    const response = await POST(unfurlRequest({ url: "http://printer.lan/" }));

    expect(response.status).toBe(404);
    expect(sendRequest).not.toHaveBeenCalled();
    expect(globalFetch).not.toHaveBeenCalled();
  });
});
