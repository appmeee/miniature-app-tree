import { IncomingMessage } from "node:http";
import { Socket } from "node:net";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  SafeFetchError,
  createSafeFetch,
  pinnedLookup,
  readLimitedBody,
  type ResolvedAddress,
  type SafeFetchDeps,
} from "../safe-fetch";

const PUBLIC_ADDRESS: ResolvedAddress = { address: "93.184.215.14", family: 4 };
const OTHER_PUBLIC_ADDRESS: ResolvedAddress = {
  address: "151.101.1.69",
  family: 4,
};

const dnsTable: Record<string, ResolvedAddress[]> = {
  "example.com": [PUBLIC_ADDRESS],
  "cdn.example.net": [OTHER_PUBLIC_ADDRESS],
  "loopback.example.com": [{ address: "127.0.0.1", family: 4 }],
  "mixed.example.com": [PUBLIC_ADDRESS, { address: "10.0.0.7", family: 4 }],
  localhost: [
    { address: "::1", family: 6 },
    { address: "127.0.0.1", family: 4 },
  ],
  n8n: [{ address: "172.18.0.3", family: 4 }],
};

const resolve = vi.fn<SafeFetchDeps["resolve"]>(
  async (hostname) => dnsTable[hostname] ?? [],
);
const send = vi.fn<SafeFetchDeps["send"]>(
  async () => new Response("ok", { status: 200 }),
);
const safeFetch = createSafeFetch({ resolve, send });

function redirectTo(location: string, status = 302): Response {
  return new Response(null, { status, headers: { location } });
}

beforeEach(() => {
  resolve.mockClear();
  send.mockReset();
  send.mockImplementation(async () => new Response("ok", { status: 200 }));
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("safeFetch destination checks", () => {
  it("connects to the address it checked for a public host", async () => {
    const response = await safeFetch("https://example.com/page?q=1");

    expect(await response.text()).toBe("ok");
    expect(resolve).toHaveBeenCalledWith("example.com");
    expect(send).toHaveBeenCalledTimes(1);
    const request = send.mock.calls[0][0];
    expect(request.url.href).toBe("https://example.com/page?q=1");
    expect(request.addresses).toEqual([PUBLIC_ADDRESS]);
    expect(request.method).toBe("GET");
  });

  it("refuses a host name that resolves to 127.0.0.1", async () => {
    await expect(
      safeFetch("http://loopback.example.com/"),
    ).rejects.toBeInstanceOf(SafeFetchError);
    expect(send).not.toHaveBeenCalled();
  });

  it("refuses a host name when any of its addresses is private", async () => {
    await expect(safeFetch("http://mixed.example.com/")).rejects.toBeInstanceOf(
      SafeFetchError,
    );
    expect(send).not.toHaveBeenCalled();
  });

  it("refuses a host name that does not resolve", async () => {
    await expect(
      safeFetch("http://nowhere.example.org/"),
    ).rejects.toBeInstanceOf(SafeFetchError);
    expect(send).not.toHaveBeenCalled();
  });

  it.each([
    "http://[::ffff:7f00:1]/",
    "http://[::ffff:127.0.0.1]/",
    "http://[::ffff:a00:1]/",
    "http://[::ffff:0:7f00:1]/",
    "http://[::1]/",
    "http://[::]/",
    "http://169.254.169.254/latest/meta-data/",
    "http://100.64.0.1/",
    "http://100.127.255.254/",
    "http://127.0.0.1:8080/",
    "http://2130706433/",
    "http://0.0.0.0/",
    "http://10.1.2.3/",
    "http://172.16.0.1/",
    "http://172.31.255.255/",
    "http://192.168.1.1/",
    "http://[fc00::1]/",
    "http://[fd12:3456::1]/",
    "http://[fe80::1]/",
    "http://[64:ff9b::a9fe:a9fe]/",
    "http://[2002:7f00:1::]/",
  ])("refuses %s", async (url) => {
    await expect(safeFetch(url)).rejects.toBeInstanceOf(SafeFetchError);
    expect(resolve).not.toHaveBeenCalled();
    expect(send).not.toHaveBeenCalled();
  });

  it.each([
    "http://100.128.0.1/",
    "http://172.32.0.1/",
    "http://[2606:4700::1111]/",
  ])("allows the public address %s", async (url) => {
    await safeFetch(url);
    expect(send).toHaveBeenCalledTimes(1);
  });

  it.each([
    "ftp://example.com/file",
    "file:///etc/hosts",
    "data:text/plain,hi",
  ])("refuses the non-http URL %s", async (url) => {
    await expect(safeFetch(url)).rejects.toBeInstanceOf(SafeFetchError);
    expect(send).not.toHaveBeenCalled();
  });
});

describe("safeFetch redirects", () => {
  it("refuses a redirect from a public address to a private one", async () => {
    send.mockImplementationOnce(async () =>
      redirectTo("http://169.254.169.254/latest/meta-data/"),
    );

    await expect(safeFetch("https://example.com/")).rejects.toBeInstanceOf(
      SafeFetchError,
    );
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("refuses a redirect to a name that resolves to a private address", async () => {
    send.mockImplementationOnce(async () =>
      redirectTo("http://loopback.example.com/admin"),
    );

    await expect(safeFetch("https://example.com/")).rejects.toBeInstanceOf(
      SafeFetchError,
    );
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("follows a redirect to another public host, resolving the location against the current hop", async () => {
    send
      .mockImplementationOnce(async () =>
        redirectTo("https://cdn.example.net/start/"),
      )
      .mockImplementationOnce(async () => redirectTo("../final"));

    const response = await safeFetch("https://example.com/");

    expect(response.status).toBe(200);
    expect(send).toHaveBeenCalledTimes(3);
    expect(send.mock.calls[1][0].addresses).toEqual([OTHER_PUBLIC_ADDRESS]);
    expect(send.mock.calls[2][0].url.href).toBe(
      "https://cdn.example.net/final",
    );
  });

  it("stops after the hop limit", async () => {
    send.mockImplementation(async () =>
      redirectTo("https://example.com/again"),
    );

    await expect(
      safeFetch("https://example.com/", { maxRedirects: 2 }),
    ).rejects.toThrow("Too many redirects");
    expect(send).toHaveBeenCalledTimes(3);
  });

  it("returns the redirect response itself when redirects are manual", async () => {
    send.mockImplementationOnce(async () =>
      redirectTo("http://10.0.0.1/", 307),
    );

    const response = await safeFetch("https://example.com/", {
      redirect: "manual",
    });

    expect(response.status).toBe(307);
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("drops the authorization header when a redirect changes origin", async () => {
    send.mockImplementationOnce(async () =>
      redirectTo("https://cdn.example.net/next", 307),
    );

    await safeFetch("https://example.com/", {
      method: "POST",
      headers: { Authorization: "Bearer token", "Content-Type": "text/plain" },
      body: "payload",
    });

    const first = send.mock.calls[0][0];
    const second = send.mock.calls[1][0];
    expect(first.headers.get("authorization")).toBe("Bearer token");
    expect(second.headers.get("authorization")).toBeNull();
    expect(second.method).toBe("POST");
    expect(second.body).toBe("payload");
  });

  it("switches to GET without a body after a 303", async () => {
    send.mockImplementationOnce(async () =>
      redirectTo("https://example.com/done", 303),
    );

    await safeFetch("https://example.com/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{}",
    });

    const second = send.mock.calls[1][0];
    expect(second.method).toBe("GET");
    expect(second.body).toBeUndefined();
    expect(second.headers.get("content-type")).toBeNull();
  });
});

describe("safeFetch listed private hosts", () => {
  it("allows a listed host and port when the caller accepts the setting", async () => {
    vi.stubEnv("ALLOWED_PRIVATE_HOSTS", " localhost:18789 , n8n ");

    await safeFetch("http://localhost:18789/hooks/wake", {
      allowConfiguredHosts: true,
    });
    await safeFetch("http://n8n:5678/webhook/abc", {
      allowConfiguredHosts: true,
    });

    expect(send).toHaveBeenCalledTimes(2);
    expect(send.mock.calls[0][0].addresses).toEqual(dnsTable.localhost);
    expect(send.mock.calls[1][0].addresses).toEqual([
      { address: "172.18.0.3", family: 4 },
    ]);
  });

  it("refuses a listed host on a port that is not listed", async () => {
    vi.stubEnv("ALLOWED_PRIVATE_HOSTS", "localhost:18789");

    await expect(
      safeFetch("http://localhost:8008/", { allowConfiguredHosts: true }),
    ).rejects.toThrow("ALLOWED_PRIVATE_HOSTS");
    expect(send).not.toHaveBeenCalled();
  });

  it("ignores the setting when the caller does not accept it", async () => {
    vi.stubEnv("ALLOWED_PRIVATE_HOSTS", "localhost:18789");

    await expect(safeFetch("http://localhost:18789/")).rejects.toBeInstanceOf(
      SafeFetchError,
    );
    expect(send).not.toHaveBeenCalled();
  });

  it("refuses private hosts when the setting is empty", async () => {
    await expect(
      safeFetch("http://localhost:18789/", { allowConfiguredHosts: true }),
    ).rejects.toThrow("ALLOWED_PRIVATE_HOSTS");
    expect(send).not.toHaveBeenCalled();
  });

  it("allows a listed IPv6 literal", async () => {
    vi.stubEnv("ALLOWED_PRIVATE_HOSTS", "[::1]:18789");

    await safeFetch("http://[::1]:18789/", { allowConfiguredHosts: true });

    expect(send.mock.calls[0][0].addresses).toEqual([
      { address: "::1", family: 6 },
    ]);
  });
});

describe("safeFetch limits", () => {
  it("gives up when the deadline passes", async () => {
    send.mockImplementation(() => new Promise<Response>(() => {}));

    await expect(
      safeFetch("https://example.com/", { timeoutMs: 20 }),
    ).rejects.toMatchObject({ name: "TimeoutError" });
  });

  it("passes the size cap and an abort signal to the transport", async () => {
    await safeFetch("https://example.com/", { maxBytes: 1234 });

    const request = send.mock.calls[0][0];
    expect(request.maxBytes).toBe(1234);
    expect(request.signal).toBeInstanceOf(AbortSignal);
    expect(request.headers.get("accept-encoding")).toBe("identity");
  });

  it("keeps at most maxBytes of a longer body", async () => {
    const incoming = new IncomingMessage(new Socket());
    const reading = readLimitedBody(incoming, 5);
    incoming.push(Buffer.from("abc"));
    incoming.push(Buffer.from("defgh"));
    incoming.push(null);

    const body = await reading;

    expect(Buffer.from(body).toString()).toBe("abcde");
  });

  it("returns the whole body when it fits", async () => {
    const incoming = new IncomingMessage(new Socket());
    const reading = readLimitedBody(incoming, 100);
    incoming.push(Buffer.from("hello"));
    incoming.push(null);

    expect(Buffer.from(await reading).toString()).toBe("hello");
  });
});

describe("pinnedLookup", () => {
  const checked: [ResolvedAddress, ResolvedAddress] = [
    { address: "2606:2800:21f:cb07:6820:80da:af6b:8b2c", family: 6 },
    { address: "93.184.215.14", family: 4 },
  ];

  it("answers with the first checked address for any host name", () => {
    const callback = vi.fn();
    pinnedLookup(checked)("rebound.example.com", {}, callback);
    expect(callback).toHaveBeenCalledWith(
      null,
      "2606:2800:21f:cb07:6820:80da:af6b:8b2c",
      6,
    );
  });

  it("answers with every checked address when all are requested", () => {
    const callback = vi.fn();
    pinnedLookup(checked)("rebound.example.com", { all: true }, callback);
    expect(callback).toHaveBeenCalledWith(null, checked);
  });
});
