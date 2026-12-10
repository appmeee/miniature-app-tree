import { lookup } from "node:dns/promises";
import {
  request as httpRequest,
  type IncomingMessage,
  type RequestOptions,
} from "node:http";
import { request as httpsRequest } from "node:https";
import { BlockList, isIP, type LookupFunction } from "node:net";

export class SafeFetchError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SafeFetchError";
  }
}

export interface ResolvedAddress {
  address: string;
  family: number;
}

export interface OutboundRequest {
  url: URL;
  addresses: [ResolvedAddress, ...ResolvedAddress[]];
  method: string;
  headers: Headers;
  body: string | undefined;
  signal: AbortSignal;
  maxBytes: number;
}

export interface SafeFetchDeps {
  resolve: (hostname: string) => Promise<ResolvedAddress[]>;
  send: (request: OutboundRequest) => Promise<Response>;
}

export interface SafeFetchOptions {
  method?: string;
  headers?: Record<string, string>;
  body?: string;
  redirect?: "follow" | "manual";
  maxRedirects?: number;
  timeoutMs?: number;
  maxBytes?: number;
  allowConfiguredHosts?: boolean;
}

const PRIVATE_HOSTS_SETTING = "ALLOWED_PRIVATE_HOSTS";
const DEFAULT_TIMEOUT_MS = 10_000;
const DEFAULT_MAX_REDIRECTS = 5;
const DEFAULT_MAX_BYTES = 1_048_576;
const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);
const NULL_BODY_STATUSES = new Set([204, 205, 304]);

const BLOCKED_IPV4_RANGES: Array<[string, number]> = [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["224.0.0.0", 4],
  ["240.0.0.0", 4],
];
const BLOCKED_IPV6_RANGES: Array<[string, number]> = [
  ["::", 96],
  ["::ffff:0:0:0", 96],
  ["64:ff9b:1::", 48],
  ["fc00::", 7],
  ["fe80::", 10],
  ["fec0::", 10],
  ["ff00::", 8],
];

const blockedRanges = new BlockList();
for (const [network, prefix] of BLOCKED_IPV4_RANGES) {
  blockedRanges.addSubnet(network, prefix, "ipv4");
}
for (const [network, prefix] of BLOCKED_IPV6_RANGES) {
  blockedRanges.addSubnet(network, prefix, "ipv6");
}

function ipv6Groups(address: string): number[] {
  const dotted = address.match(/^(.*:)(\d+)\.(\d+)\.(\d+)\.(\d+)$/);
  const hex = dotted
    ? `${dotted[1]}${((Number(dotted[2]) << 8) | Number(dotted[3])).toString(16)}:${((Number(dotted[4]) << 8) | Number(dotted[5])).toString(16)}`
    : address;
  const [head = "", tail] = hex.split("::");
  const headGroups = head === "" ? [] : head.split(":");
  const tailGroups = tail === undefined || tail === "" ? [] : tail.split(":");
  const filler =
    tail === undefined
      ? []
      : Array<string>(8 - headGroups.length - tailGroups.length).fill("0");
  return [...headGroups, ...filler, ...tailGroups].map((group) =>
    parseInt(group, 16),
  );
}

function ipv4FromGroups(high: number, low: number): string {
  return [high >> 8, high & 0xff, low >> 8, low & 0xff].join(".");
}

function embeddedIPv4(groups: number[]): string | null {
  const zeroPrefix = (count: number) =>
    groups.slice(0, count).every((group) => group === 0);
  const isMapped = zeroPrefix(5) && groups[5] === 0xffff;
  const isNat64 =
    groups[0] === 0x64 &&
    groups[1] === 0xff9b &&
    groups.slice(2, 6).every((group) => group === 0);
  if (isMapped || isNat64) return ipv4FromGroups(groups[6], groups[7]);
  if (groups[0] === 0x2002) return ipv4FromGroups(groups[1], groups[2]);
  return null;
}

function isBlockedAddress(address: string): boolean {
  const bare = address.split("%")[0];
  const version = isIP(bare);
  if (version === 4) return blockedRanges.check(bare, "ipv4");
  if (version !== 6) return true;
  const embedded = embeddedIPv4(ipv6Groups(bare));
  if (embedded !== null) return blockedRanges.check(embedded, "ipv4");
  return blockedRanges.check(bare, "ipv6");
}

function bareHostname(url: URL): string {
  return url.hostname.replace(/^\[(.*)\]$/, "$1");
}

function configuredHosts(): string[] {
  return (process.env[PRIVATE_HOSTS_SETTING] ?? "")
    .split(",")
    .map((entry) => entry.trim().toLowerCase())
    .filter((entry) => entry.length > 0);
}

function isListedHost(url: URL, listedHosts: readonly string[]): boolean {
  const port = url.port || (url.protocol === "https:" ? "443" : "80");
  const candidates = [
    url.hostname,
    bareHostname(url),
    `${url.hostname}:${port}`,
  ];
  return listedHosts.some((entry) => candidates.includes(entry));
}

async function checkedAddresses(
  url: URL,
  resolve: SafeFetchDeps["resolve"],
  allowConfiguredHosts: boolean,
): Promise<[ResolvedAddress, ...ResolvedAddress[]]> {
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new SafeFetchError("Only http and https URLs can be fetched");
  }

  const hostname = bareHostname(url);
  const literalFamily = isIP(hostname);
  const addresses =
    literalFamily === 0
      ? await resolve(hostname)
      : [{ address: hostname, family: literalFamily }];
  const [first, ...rest] = addresses;
  if (!first) {
    throw new SafeFetchError("Destination host did not resolve");
  }

  if (allowConfiguredHosts && isListedHost(url, configuredHosts())) {
    return [first, ...rest];
  }

  if (addresses.some(({ address }) => isBlockedAddress(address))) {
    throw new SafeFetchError(
      allowConfiguredHosts
        ? `Destination is on a private network. To allow it, add the host to ${PRIVATE_HOSTS_SETTING}`
        : "Destination is on a private network",
    );
  }

  return [first, ...rest];
}

function untilAborted<T>(work: Promise<T>, signal: AbortSignal): Promise<T> {
  return new Promise((resolve, reject) => {
    const onAbort = () => reject(signal.reason);
    if (signal.aborted) {
      onAbort();
      return;
    }
    signal.addEventListener("abort", onAbort, { once: true });
    work
      .then(resolve, reject)
      .finally(() => signal.removeEventListener("abort", onAbort));
  });
}

export function createSafeFetch({ resolve, send }: SafeFetchDeps) {
  return function safeFetch(
    input: string,
    options: SafeFetchOptions = {},
  ): Promise<Response> {
    const signal = AbortSignal.timeout(options.timeoutMs ?? DEFAULT_TIMEOUT_MS);
    const maxRedirects = options.maxRedirects ?? DEFAULT_MAX_REDIRECTS;
    const maxBytes = options.maxBytes ?? DEFAULT_MAX_BYTES;
    const allowConfiguredHosts = options.allowConfiguredHosts ?? false;

    const run = async (): Promise<Response> => {
      let url = new URL(input);
      let method = (options.method ?? "GET").toUpperCase();
      let body = options.body;
      const headers = new Headers(options.headers);
      if (!headers.has("accept-encoding")) {
        headers.set("accept-encoding", "identity");
      }

      for (let hop = 0; ; hop++) {
        const addresses = await checkedAddresses(
          url,
          resolve,
          allowConfiguredHosts,
        );
        const response = await send({
          url,
          addresses,
          method,
          headers: new Headers(headers),
          body,
          signal,
          maxBytes,
        });

        const location = response.headers.get("location");
        if (
          options.redirect === "manual" ||
          !REDIRECT_STATUSES.has(response.status) ||
          location === null
        ) {
          return response;
        }
        if (hop >= maxRedirects) {
          throw new SafeFetchError("Too many redirects");
        }

        const next = new URL(location, url);
        const becomesGet =
          (response.status === 303 && method !== "HEAD") ||
          ((response.status === 301 || response.status === 302) &&
            method === "POST");
        if (becomesGet) {
          method = "GET";
          body = undefined;
          headers.delete("content-type");
        }
        if (next.origin !== url.origin) {
          headers.delete("authorization");
        }
        url = next;
      }
    };

    return untilAborted(run(), signal);
  };
}

export function pinnedLookup(
  checked: [ResolvedAddress, ...ResolvedAddress[]],
): LookupFunction {
  return (_hostname, options, callback) => {
    if (options.all) {
      callback(null, checked);
      return;
    }
    callback(null, checked[0].address, checked[0].family);
  };
}

export function readLimitedBody(
  incoming: IncomingMessage,
  maxBytes: number,
): Promise<Uint8Array<ArrayBuffer>> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let received = 0;
    const finish = () => resolve(new Uint8Array(Buffer.concat(chunks)));
    incoming.on("data", (chunk: Buffer) => {
      const part = chunk.subarray(0, Math.max(0, maxBytes - received));
      chunks.push(part);
      received += part.length;
      if (received < maxBytes) return;
      finish();
      incoming.destroy();
    });
    incoming.on("end", finish);
    incoming.on("error", reject);
    incoming.on("close", () =>
      reject(new SafeFetchError("Response ended before it was complete")),
    );
  });
}

function toResponse(
  incoming: IncomingMessage,
  body: Uint8Array<ArrayBuffer>,
): Response {
  const status = incoming.statusCode ?? 0;
  if (status < 200 || status > 599) {
    throw new SafeFetchError("Unexpected response status");
  }
  const headers = new Headers();
  for (let index = 0; index + 1 < incoming.rawHeaders.length; index += 2) {
    headers.append(incoming.rawHeaders[index], incoming.rawHeaders[index + 1]);
  }
  return new Response(NULL_BODY_STATUSES.has(status) ? null : body, {
    status,
    headers,
  });
}

function sendWithNode(request: OutboundRequest): Promise<Response> {
  return new Promise((resolve, reject) => {
    const headers = Object.fromEntries(request.headers);
    if (request.body !== undefined) {
      headers["content-length"] = String(Buffer.byteLength(request.body));
    }
    const requestOptions: RequestOptions = {
      method: request.method,
      headers,
      agent: false,
      lookup: pinnedLookup(request.addresses),
      signal: request.signal,
    };
    const onResponse = (incoming: IncomingMessage) => {
      readLimitedBody(incoming, request.maxBytes)
        .then((body) => resolve(toResponse(incoming, body)))
        .catch(reject);
    };
    const outgoing =
      request.url.protocol === "https:"
        ? httpsRequest(request.url, requestOptions, onResponse)
        : httpRequest(request.url, requestOptions, onResponse);
    outgoing.on("error", reject);
    outgoing.end(request.body);
  });
}

async function resolveWithDns(hostname: string): Promise<ResolvedAddress[]> {
  return lookup(hostname, { all: true });
}

export const safeFetch = createSafeFetch({
  resolve: resolveWithDns,
  send: sendWithNode,
});
