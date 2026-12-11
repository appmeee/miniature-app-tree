import {
  describe,
  it,
  expect,
  vi,
  beforeEach,
  afterAll,
  onTestFinished,
} from "vitest";
import crypto from "crypto";
import { inspect } from "util";
import { NextRequest } from "next/server";

// ── Mocks (must be before imports) ──────────────────────────────────────────

vi.mock("@/auth", () => ({
  auth: vi.fn(),
}));

vi.mock("@/lib/db/prisma", () => ({
  prisma: {
    channel: {
      findFirst: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      upsert: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
      deleteMany: vi.fn(),
    },
    userDevice: {
      upsert: vi.fn(),
      updateMany: vi.fn(),
    },
    $transaction: vi.fn(),
  },
}));

vi.mock("@/lib/security/encryption", () => ({
  encryptCredentials: vi.fn().mockResolvedValue("encrypted-blob"),
  decryptCredentials: vi.fn(),
}));

vi.mock("@/lib/matrix/client", () => ({
  MATRIX_CONFIG: {
    homeserverUrl: "https://matrix.test.local",
    serverName: "test.local",
  },
  getCfAccessHeaders: vi.fn().mockReturnValue({}),
}));

// ── Imports ─────────────────────────────────────────────────────────────────

import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";
import {
  decryptCredentials,
  encryptCredentials,
} from "@/lib/security/encryption";
import { GET, POST } from "../route";

// ── Typed mock references ───────────────────────────────────────────────────

const mockAuth = vi.mocked(auth);
const mockDecrypt = vi.mocked(decryptCredentials);
const mockEncrypt = vi.mocked(encryptCredentials);
const mockPrisma = prisma as unknown as {
  channel: {
    findFirst: ReturnType<typeof vi.fn>;
    findMany: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
    upsert: ReturnType<typeof vi.fn>;
    update: ReturnType<typeof vi.fn>;
    delete: ReturnType<typeof vi.fn>;
    deleteMany: ReturnType<typeof vi.fn>;
  };
  userDevice: {
    upsert: ReturnType<typeof vi.fn>;
    updateMany: ReturnType<typeof vi.fn>;
  };
  $transaction: ReturnType<typeof vi.fn>;
};

// ── Helpers ─────────────────────────────────────────────────────────────────

const originalFetch = global.fetch;

function makeRequest(
  method: string,
  params: Record<string, string> = {},
): Request {
  const url = new URL("http://localhost:3000/api/matrix/account");
  for (const [k, v] of Object.entries(params)) {
    url.searchParams.set(k, v);
  }
  return new Request(url.toString(), { method });
}

/** Extract the parsed JSON body from the Nth fetch() call */
function getFetchBody(callIndex: number): Record<string, unknown> {
  const calls = vi.mocked(global.fetch).mock.calls;
  if (callIndex >= calls.length) {
    throw new Error(
      `Expected fetch call at index ${callIndex}, only ${calls.length} calls made`,
    );
  }
  const body = calls[callIndex][1]?.body;
  return JSON.parse(body as string);
}

/** Get the URL string from the Nth fetch() call */
function getFetchUrl(callIndex: number): string {
  const calls = vi.mocked(global.fetch).mock.calls;
  return calls[callIndex][0] as string;
}

function stubSession(userId = "test-user-123") {
  mockAuth.mockResolvedValue({
    user: { id: userId },
    expires: new Date(Date.now() + 86400000).toISOString(),
  } as never);
}

function stubMatrixChannel(overrides: Record<string, unknown> = {}) {
  const channel = {
    id: "channel-1",
    matrixUserId: "@appmeee_abc123:test.local",
    matrixHomeserver: "https://matrix.test.local",
    credentials: "encrypted-blob",
    ...overrides,
  };
  mockPrisma.channel.findFirst.mockResolvedValue(channel);
  mockPrisma.channel.findMany.mockResolvedValue([channel]);
}

function stubDecryptedCredentials(
  overrides: Record<string, unknown> = {},
) {
  mockDecrypt.mockResolvedValue({
    password: "stored-password-123",
    devices: {},
    ...overrides,
  } as never);
}

// ── Setup / teardown ────────────────────────────────────────────────────────

beforeEach(() => {
  vi.clearAllMocks();
  global.fetch = vi.fn();
  vi.stubEnv("MATRIX_ADMIN_PROXY_KEY", "admin-key-123");
});

afterAll(() => {
  global.fetch = originalFetch;
});

// ── Tests ───────────────────────────────────────────────────────────────────

describe("GET /api/matrix/account", () => {
  describe("authentication", () => {
    it("returns 401 when no session", async () => {
      mockAuth.mockResolvedValue(null as never);

      const response = await GET(makeRequest("GET"));

      expect(response.status).toBe(401);
      const body = await response.json();
      expect(body.error).toBe("Unauthorized");
    });
  });

  describe("matrixLogin() payload shape", () => {
    it("sends correct m.login.password payload with all required fields", async () => {
      stubSession();
      stubMatrixChannel();
      stubDecryptedCredentials();

      // Token validation fails → triggers re-login for new device
      vi.mocked(global.fetch)
        // validateToken call (whoami) — not ok
        .mockResolvedValueOnce({
          ok: false,
        } as Response)
        // matrixLogin call — success
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({
            access_token: "new-token",
            device_id: "WEB_AABBCCDD",
            user_id: "@appmeee_abc123:test.local",
          }),
        } as Response);

      // Give the user a device with an expired token
      stubDecryptedCredentials({
        devices: {
          WEB: {
            deviceId: "WEB_OLD123",
            accessToken: "expired-token",
            createdAt: "2024-01-01",
          },
        },
      });

      await GET(makeRequest("GET"));

      // The second fetch call is matrixLogin
      const loginBody = getFetchBody(1);
      expect(loginBody).toEqual({
        type: "m.login.password",
        identifier: { type: "m.id.user", user: "appmeee_abc123" },
        password: "stored-password-123",
        device_id: "WEB_OLD123",
        initial_device_display_name: expect.stringContaining("AppMeee WEB"),
      });

      const loginUrl = getFetchUrl(1);
      expect(loginUrl).toBe(
        "https://matrix.test.local/_matrix/client/v3/login",
      );
    });

    it("includes password field in login payload (regression guard)", async () => {
      stubSession();
      stubMatrixChannel();
      stubDecryptedCredentials({
        devices: {
          WEB: {
            deviceId: "WEB_OLD123",
            accessToken: "expired-token",
            createdAt: "2024-01-01",
          },
        },
      });

      vi.mocked(global.fetch)
        .mockResolvedValueOnce({ ok: false } as Response) // whoami fails
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({
            access_token: "t",
            device_id: "d",
            user_id: "u",
          }),
        } as Response);

      await GET(makeRequest("GET"));

      const loginBody = getFetchBody(1);
      expect(loginBody).toHaveProperty("password");
      expect(typeof loginBody.password).toBe("string");
      expect(loginBody.password).not.toBe("");
    });
  });

  describe("provisioning (registration)", () => {
    it("sends correct registration payload with username, password, and auth type", async () => {
      stubSession();
      mockPrisma.channel.findFirst.mockResolvedValue(null); // no existing channel
      mockPrisma.channel.findMany.mockResolvedValue([]);
      mockPrisma.channel.deleteMany.mockResolvedValue({ count: 0 });
      mockPrisma.channel.create.mockResolvedValue({});

      vi.mocked(global.fetch).mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          user_id: "@appmeee_abc123:test.local",
          access_token: "new-access-token",
          device_id: "WEB_REG123",
        }),
      } as Response);

      await GET(makeRequest("GET"));

      const registerBody = getFetchBody(0);
      expect(registerBody).toEqual({
        username: expect.stringMatching(/^appmeee_[a-f0-9]{12}$/),
        password: expect.any(String),
        initial_device_display_name: expect.stringContaining("AppMeee"),
        auth: { type: "m.login.dummy" },
      });

      expect(registerBody.password).not.toBe("");
      expect(getFetchUrl(0)).toBe(
        "https://matrix.test.local/_matrix/client/v3/register",
      );
    });

    it("sends admin password reset with userId and password when user exists", async () => {
      stubSession();
      mockPrisma.channel.findFirst.mockResolvedValue(null);
      mockPrisma.channel.findMany.mockResolvedValue([]);
      mockPrisma.channel.deleteMany.mockResolvedValue({ count: 0 });
      mockPrisma.channel.create.mockResolvedValue({});

      vi.mocked(global.fetch)
        // Registration fails with M_USER_IN_USE
        .mockResolvedValueOnce({
          ok: false,
          json: async () => ({ errcode: "M_USER_IN_USE" }),
        } as Response)
        // Admin password reset succeeds
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({}),
        } as Response)
        // Login after reset succeeds
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({
            access_token: "recovered-token",
            device_id: "WEB_RECOV",
            user_id: "@appmeee_abc123:test.local",
          }),
        } as Response);

      await GET(makeRequest("GET"));

      // Second call is admin password reset
      const resetBody = getFetchBody(1);
      expect(resetBody).toEqual({
        userId: expect.stringMatching(/^@appmeee_[a-f0-9]{12}:test\.local$/),
        password: expect.any(String),
      });

      const resetUrl = getFetchUrl(1);
      expect(resetUrl).toBe(
        "https://matrix.test.local/_appmeee/admin/reset-password",
      );
    });
  });
});

interface ChannelRow {
  id: string;
  userId: string;
  type: string;
  name: string;
  accountId: string | null;
  matrixUserId: string | null;
  matrixHomeserver: string | null;
  credentials: string | null;
}

type NewChannel = Omit<ChannelRow, "id">;

interface ChannelFilter {
  id?: string;
  userId?: string;
  type?: string;
}

interface ChannelKey {
  userId: string;
  type: string;
  accountId: string;
}

type MatrixHandler = () => Response | Promise<Response>;

interface RegistrationFailure {
  label: string;
  adminKey: string;
  handlers: Record<string, MatrixHandler>;
  status: number;
  error: string;
}

const WHOAMI_PATH = "/_matrix/client/v3/account/whoami";
const REGISTER_PATH = "/_matrix/client/v3/register";
const LOGIN_PATH = "/_matrix/client/v3/login";
const ADMIN_RESET_PATH = "/_appmeee/admin/reset-password";

const storedUserId = "user-with-stored-account";
const storedMatrixUserId = `@appmeee_${crypto
  .createHash("sha256")
  .update(storedUserId)
  .digest("hex")
  .slice(0, 12)}:test.local`;

const heldRow: ChannelRow = {
  id: "channel-held",
  userId: storedUserId,
  type: "MATRIX",
  name: "Matrix",
  accountId: storedMatrixUserId,
  matrixUserId: storedMatrixUserId,
  matrixHomeserver: "https://matrix.test.local",
  credentials: "blob-held",
};

const syncedRow: ChannelRow = {
  id: "channel-synced",
  userId: storedUserId,
  type: "MATRIX",
  name: "Matrix",
  accountId: `matrix-${storedUserId}`,
  matrixUserId: null,
  matrixHomeserver: null,
  credentials: null,
};

const unreadableRow: ChannelRow = {
  ...heldRow,
  id: "channel-unreadable",
  credentials: "blob-unreadable",
};

const heldCredentials = {
  password: "held-password",
  devices: {
    WEB: {
      deviceId: "WEB_HELD",
      accessToken: "held-token",
      createdAt: "2026-01-01T00:00:00.000Z",
    },
  },
};

function matchesFilter(row: ChannelRow, where: ChannelFilter): boolean {
  return (
    (where.id === undefined || row.id === where.id) &&
    (where.userId === undefined || row.userId === where.userId) &&
    (where.type === undefined || row.type === where.type)
  );
}

function useChannelTable(initialRows: ChannelRow[]): ChannelRow[] {
  const rows = initialRows.map((row) => ({ ...row }));

  const findByKey = (key: ChannelKey) =>
    rows.find(
      (row) =>
        row.userId === key.userId &&
        row.type === key.type &&
        row.accountId === key.accountId,
    );

  const insert = (data: NewChannel): ChannelRow => {
    if (
      data.accountId &&
      findByKey({
        userId: data.userId,
        type: data.type,
        accountId: data.accountId,
      })
    ) {
      throw new Error("Unique constraint failed on (userId, type, accountId)");
    }
    const row = { id: `created-${rows.length + 1}`, ...data };
    rows.push(row);
    return row;
  };

  const remove = (where: ChannelFilter): number => {
    const removed = rows.filter((row) => matchesFilter(row, where));
    removed.forEach((row) => rows.splice(rows.indexOf(row), 1));
    return removed.length;
  };

  mockPrisma.channel.findFirst.mockImplementation(
    async ({ where }: { where: ChannelFilter }) =>
      rows.find((row) => matchesFilter(row, where)) ?? null,
  );
  mockPrisma.channel.findMany.mockImplementation(
    async ({ where }: { where: ChannelFilter }) =>
      rows.filter((row) => matchesFilter(row, where)),
  );
  mockPrisma.channel.create.mockImplementation(
    async ({ data }: { data: NewChannel }) => insert(data),
  );
  mockPrisma.channel.upsert.mockImplementation(
    async ({
      where,
      create,
      update,
    }: {
      where: { userId_type_accountId: ChannelKey };
      create: NewChannel;
      update: Partial<NewChannel>;
    }) => {
      const existing = findByKey(where.userId_type_accountId);
      if (!existing) return insert(create);
      Object.assign(existing, update);
      return existing;
    },
  );
  mockPrisma.channel.update.mockImplementation(
    async ({
      where,
      data,
    }: {
      where: { id: string };
      data: Partial<NewChannel>;
    }) => {
      const existing = rows.find((row) => row.id === where.id);
      if (!existing) throw new Error("Record to update not found");
      Object.assign(existing, data);
      return existing;
    },
  );
  mockPrisma.channel.delete.mockImplementation(
    async ({ where }: { where: { id: string } }) => {
      if (remove(where) === 0) {
        throw new Error("Record to delete does not exist");
      }
    },
  );
  mockPrisma.channel.deleteMany.mockImplementation(
    async ({ where }: { where: ChannelFilter }) => ({ count: remove(where) }),
  );

  return rows;
}

function stubStoredCredentials() {
  mockDecrypt.mockImplementation(async (blob: string) => {
    if (blob === heldRow.credentials) return structuredClone(heldCredentials);
    throw new Error("Failed to decrypt data");
  });
}

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const userNameTaken = () =>
  jsonResponse(400, {
    errcode: "M_USER_IN_USE",
    error: "User ID already taken.",
  });

function stubMatrixServer(handlers: Record<string, MatrixHandler>) {
  vi.mocked(global.fetch).mockImplementation(async (input) => {
    const path = new URL(String(input)).pathname;
    const handler = handlers[path];
    if (!handler) throw new Error(`Unexpected request to ${path}`);
    return handler();
  });
}

function requestedPaths(): string[] {
  return vi
    .mocked(global.fetch)
    .mock.calls.map(([input]) => new URL(String(input)).pathname);
}

function accountRequest(): NextRequest {
  return new NextRequest("http://localhost/api/matrix/account?clientType=WEB");
}

function captureConsoleOutput(): () => string {
  const methods: Array<"log" | "warn" | "error"> = ["log", "warn", "error"];
  const spies = methods.map((method) =>
    vi.spyOn(console, method).mockImplementation(() => {}),
  );
  onTestFinished(() => spies.forEach((spy) => spy.mockRestore()));
  return () =>
    spies
      .flatMap((spy) => spy.mock.calls.flat())
      .map((value) => inspect(value))
      .join("\n");
}

function failEncryption() {
  mockEncrypt.mockRejectedValue(new Error("ENCRYPTION_KEY not configured"));
  onTestFinished(() => {
    mockEncrypt.mockResolvedValue("encrypted-blob");
  });
}

function expectNoChannelWrites() {
  expect(mockPrisma.channel.delete).not.toHaveBeenCalled();
  expect(mockPrisma.channel.deleteMany).not.toHaveBeenCalled();
  expect(mockPrisma.channel.create).not.toHaveBeenCalled();
  expect(mockPrisma.channel.upsert).not.toHaveBeenCalled();
  expect(mockPrisma.channel.update).not.toHaveBeenCalled();
}

describe("GET /api/matrix/account with stored message-server rows", () => {
  beforeEach(() => {
    stubSession(storedUserId);
    stubStoredCredentials();
  });

  it.each([
    {
      label: "the synced-room row is listed first",
      order: [syncedRow, heldRow],
    },
    {
      label: "the credentialed row is listed first",
      order: [heldRow, syncedRow],
    },
  ])("returns the stored credentials when $label", async ({ order }) => {
    const rows = useChannelTable(order);
    stubMatrixServer({
      [WHOAMI_PATH]: () => jsonResponse(200, { user_id: storedMatrixUserId }),
      [REGISTER_PATH]: userNameTaken,
    });

    const response = await GET(accountRequest());

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      userId: storedMatrixUserId,
      accessToken: "held-token",
      deviceId: "WEB_HELD",
      password: "held-password",
    });
    expect(requestedPaths()).toEqual([WHOAMI_PATH]);
    expectNoChannelWrites();
    expect(rows).toEqual(order);
    expect(mockPrisma.channel.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: storedUserId, type: "MATRIX" },
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      }),
    );
  });

  it.each<RegistrationFailure>([
    {
      label: "the user name is taken and no admin key is set",
      adminKey: "",
      handlers: { [REGISTER_PATH]: userNameTaken },
      status: 409,
      error: "MATRIX_ACCOUNT_CONFLICT",
    },
    {
      label: "the admin password reset is refused",
      adminKey: "admin-key-123",
      handlers: {
        [REGISTER_PATH]: userNameTaken,
        [ADMIN_RESET_PATH]: () => jsonResponse(500, {}),
      },
      status: 500,
      error: "Failed to recover account",
    },
    {
      label: "the server refuses the registration",
      adminKey: "admin-key-123",
      handlers: {
        [REGISTER_PATH]: () =>
          jsonResponse(403, {
            errcode: "M_FORBIDDEN",
            error: "Registration is disabled",
          }),
      },
      status: 500,
      error: "Registration is disabled",
    },
    {
      label: "the server cannot be reached",
      adminKey: "admin-key-123",
      handlers: {
        [REGISTER_PATH]: () => {
          throw new TypeError("fetch failed");
        },
      },
      status: 500,
      error: "Provisioning failed",
    },
  ])(
    "leaves every row as it was when $label",
    async ({ adminKey, handlers, status, error }) => {
      vi.stubEnv("MATRIX_ADMIN_PROXY_KEY", adminKey);
      const rows = useChannelTable([syncedRow, unreadableRow]);
      stubMatrixServer(handlers);

      const response = await GET(accountRequest());

      expect(response.status).toBe(status);
      expect((await response.json()).error).toBe(error);
      expectNoChannelWrites();
      expect(rows).toEqual([syncedRow, unreadableRow]);
    },
  );

  it("recovers the account over an unreadable row and says so in the log when credentials can be encrypted", async () => {
    const consoleOutput = captureConsoleOutput();
    const rows = useChannelTable([syncedRow, unreadableRow]);
    stubMatrixServer({
      [REGISTER_PATH]: userNameTaken,
      [ADMIN_RESET_PATH]: () => jsonResponse(200, {}),
      [LOGIN_PATH]: () =>
        jsonResponse(200, {
          user_id: storedMatrixUserId,
          access_token: "recovered-token",
          device_id: "WEB_RECOVERED",
        }),
    });

    const response = await GET(accountRequest());

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body).toMatchObject({
      userId: storedMatrixUserId,
      accessToken: "recovered-token",
      deviceId: "WEB_RECOVERED",
    });
    expect(JSON.stringify(body)).not.toContain("blob-unreadable");
    expect(requestedPaths()).toEqual([
      REGISTER_PATH,
      ADMIN_RESET_PATH,
      LOGIN_PATH,
    ]);
    expect(rows).toEqual([
      syncedRow,
      { ...unreadableRow, credentials: "encrypted-blob" },
    ]);
    const unreadableNotices = consoleOutput()
      .split("\n")
      .filter((line) => line.includes("could not be read"));
    expect(unreadableNotices).toHaveLength(1);
    expect(unreadableNotices[0]).toContain(storedUserId);
    expect(consoleOutput()).not.toContain("blob-unreadable");
  });

  it("asks for no account change over an unreadable row when credentials cannot be encrypted", async () => {
    failEncryption();
    const rows = useChannelTable([syncedRow, unreadableRow]);
    stubMatrixServer({
      [REGISTER_PATH]: userNameTaken,
      [ADMIN_RESET_PATH]: () => jsonResponse(200, {}),
      [LOGIN_PATH]: () =>
        jsonResponse(200, {
          user_id: storedMatrixUserId,
          access_token: "recovered-token",
          device_id: "WEB_RECOVERED",
        }),
    });

    const response = await GET(accountRequest());

    expect(response.status).toBe(500);
    expect((await response.json()).error).toBe("Provisioning failed");
    expect(requestedPaths()).not.toContain(ADMIN_RESET_PATH);
    expect(requestedPaths()).not.toContain(LOGIN_PATH);
    expectNoChannelWrites();
    expect(rows).toEqual([syncedRow, unreadableRow]);
  });

  it("asks the message server for no account change when credentials cannot be encrypted", async () => {
    mockEncrypt.mockRejectedValueOnce(
      new Error("ENCRYPTION_KEY not configured"),
    );
    const rows = useChannelTable([syncedRow]);
    stubMatrixServer({
      [REGISTER_PATH]: userNameTaken,
      [ADMIN_RESET_PATH]: () => jsonResponse(200, {}),
      [LOGIN_PATH]: () =>
        jsonResponse(200, {
          user_id: storedMatrixUserId,
          access_token: "recovered-token",
          device_id: "WEB_RECOVERED",
        }),
    });

    const response = await GET(accountRequest());

    expect(requestedPaths()).toEqual([]);
    expect(response.status).toBe(500);
    expect((await response.json()).error).toBe("Provisioning failed");
    expectNoChannelWrites();
    expect(rows).toEqual([syncedRow]);
  });

  it("uses stored credentials that appear while the user name is reported taken", async () => {
    const rows = useChannelTable([]);
    stubMatrixServer({
      [REGISTER_PATH]: () => {
        rows.push({ ...heldRow });
        return userNameTaken();
      },
      [WHOAMI_PATH]: () => jsonResponse(200, { user_id: storedMatrixUserId }),
    });

    const response = await GET(accountRequest());

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      userId: storedMatrixUserId,
      accessToken: "held-token",
      deviceId: "WEB_HELD",
    });
    expect(requestedPaths()).toEqual([REGISTER_PATH, WHOAMI_PATH]);
    expectNoChannelWrites();
    expect(rows).toEqual([heldRow]);
  });

  it("creates exactly one row on the first load", async () => {
    const rows = useChannelTable([]);
    stubMatrixServer({
      [REGISTER_PATH]: () =>
        jsonResponse(200, {
          user_id: storedMatrixUserId,
          access_token: "fresh-token",
          device_id: "WEB_FRESH",
        }),
    });

    const response = await GET(accountRequest());

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      userId: storedMatrixUserId,
      accessToken: "fresh-token",
      deviceId: "WEB_FRESH",
    });
    expect(rows).toEqual([
      {
        id: expect.any(String),
        userId: storedUserId,
        type: "MATRIX",
        name: "Matrix",
        accountId: storedMatrixUserId,
        matrixUserId: storedMatrixUserId,
        matrixHomeserver: "https://matrix.test.local",
        credentials: "encrypted-blob",
      },
    ]);
  });

  it("sends no registration when credentials cannot be encrypted", async () => {
    failEncryption();
    const rows = useChannelTable([]);
    stubMatrixServer({
      [REGISTER_PATH]: () =>
        jsonResponse(200, {
          user_id: storedMatrixUserId,
          access_token: "fresh-token",
          device_id: "WEB_FRESH",
        }),
    });

    const response = await GET(accountRequest());

    expect(requestedPaths()).toEqual([]);
    expect(response.status).toBe(500);
    expect((await response.json()).error).toBe("Provisioning failed");
    expectNoChannelWrites();
    expect(rows).toEqual([]);
  });

  it("keeps the synced-room row when it creates the account", async () => {
    const rows = useChannelTable([syncedRow]);
    stubMatrixServer({
      [REGISTER_PATH]: () =>
        jsonResponse(200, {
          user_id: storedMatrixUserId,
          access_token: "fresh-token",
          device_id: "WEB_FRESH",
        }),
    });

    const response = await GET(accountRequest());

    expect(response.status).toBe(200);
    expect(mockPrisma.channel.delete).not.toHaveBeenCalled();
    expect(mockPrisma.channel.deleteMany).not.toHaveBeenCalled();
    expect(rows).toEqual([
      syncedRow,
      expect.objectContaining({
        accountId: storedMatrixUserId,
        credentials: "encrypted-blob",
      }),
    ]);
  });

  it("stores recovered credentials on the existing row when the admin key recovers the account", async () => {
    const rows = useChannelTable([syncedRow, unreadableRow]);
    stubMatrixServer({
      [REGISTER_PATH]: userNameTaken,
      [ADMIN_RESET_PATH]: () => jsonResponse(200, {}),
      [LOGIN_PATH]: () =>
        jsonResponse(200, {
          user_id: storedMatrixUserId,
          access_token: "recovered-token",
          device_id: "WEB_RECOVERED",
        }),
    });

    const response = await GET(accountRequest());

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      userId: storedMatrixUserId,
      accessToken: "recovered-token",
      deviceId: "WEB_RECOVERED",
    });
    expect(requestedPaths()).toEqual([
      REGISTER_PATH,
      ADMIN_RESET_PATH,
      LOGIN_PATH,
    ]);
    expect(mockPrisma.channel.delete).not.toHaveBeenCalled();
    expect(mockPrisma.channel.deleteMany).not.toHaveBeenCalled();
    expect(rows).toEqual([
      syncedRow,
      { ...unreadableRow, credentials: "encrypted-blob" },
    ]);
  });
});

interface TransactionClient {
  channel: {
    findUnique: (args: { where: { id: string } }) => Promise<ChannelRow | null>;
    update: typeof mockPrisma.channel.update;
  };
}

const HELD_DEVICE_PATH = "/_matrix/client/v3/devices/WEB_HELD";

function rowsHeldBy(userId: string): ChannelRow[] {
  return [
    {
      ...syncedRow,
      id: `${userId}-synced`,
      userId,
      accountId: `matrix-${userId}`,
    },
    { ...heldRow, id: `${userId}-held`, userId },
  ];
}

function runTransactionsOn(rows: ChannelRow[]) {
  mockPrisma.$transaction.mockImplementation(
    async (work: (tx: TransactionClient) => Promise<unknown>) =>
      work({
        channel: {
          findUnique: async ({ where }) =>
            rows.find((row) => row.id === where.id) ?? null,
          update: mockPrisma.channel.update,
        },
      }),
  );
}

function postRequest(action: "forceNewDevice" | "resetDevice"): NextRequest {
  return new NextRequest(
    `http://localhost/api/matrix/account?clientType=WEB&${action}=true`,
    { method: "POST" },
  );
}

function expectOrderedLookup(userId: string) {
  expect(mockPrisma.channel.findFirst).not.toHaveBeenCalled();
  expect(mockPrisma.channel.findMany).toHaveBeenCalledWith(
    expect.objectContaining({
      where: { userId, type: "MATRIX" },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    }),
  );
}

describe("POST /api/matrix/account with stored message-server rows", () => {
  beforeEach(() => {
    stubStoredCredentials();
  });

  it("creates the new device on the row that holds the credentials when a synced-room row is older", async () => {
    const userId = "post-new-device-user";
    stubSession(userId);
    const rows = useChannelTable(rowsHeldBy(userId));
    runTransactionsOn(rows);
    stubMatrixServer({
      [HELD_DEVICE_PATH]: () => jsonResponse(200, {}),
      [LOGIN_PATH]: () =>
        jsonResponse(200, {
          user_id: storedMatrixUserId,
          access_token: "new-device-token",
          device_id: "WEB_NEWDEVICE",
        }),
    });

    const response = await POST(postRequest("forceNewDevice"));

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      provisioned: true,
      userId: storedMatrixUserId,
      accessToken: "new-device-token",
      deviceId: "WEB_NEWDEVICE",
      clientType: "WEB",
      password: "held-password",
    });
    expect(requestedPaths()).toEqual([HELD_DEVICE_PATH, LOGIN_PATH]);
    expect(getFetchBody(1)).toMatchObject({ password: "held-password" });
    expect(mockPrisma.channel.update).toHaveBeenCalledTimes(1);
    expect(mockPrisma.channel.update).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: `${userId}-held` } }),
    );
    expectOrderedLookup(userId);
  });

  it("resets the device on the row that holds the credentials when a synced-room row is older", async () => {
    const userId = "post-reset-device-user";
    stubSession(userId);
    const rows = useChannelTable(rowsHeldBy(userId));
    runTransactionsOn(rows);
    stubMatrixServer({
      [HELD_DEVICE_PATH]: () => jsonResponse(200, {}),
      [LOGIN_PATH]: () =>
        jsonResponse(200, {
          user_id: storedMatrixUserId,
          access_token: "reset-device-token",
          device_id: "WEB_HELD",
        }),
    });

    const response = await POST(postRequest("resetDevice"));

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body).toMatchObject({
      provisioned: true,
      userId: storedMatrixUserId,
      accessToken: "reset-device-token",
      deviceId: "WEB_HELD",
      clientType: "WEB",
      wasReset: true,
    });
    expect(body).not.toHaveProperty("password");
    expect(requestedPaths()).toEqual([HELD_DEVICE_PATH, LOGIN_PATH]);
    expect(getFetchBody(1)).toMatchObject({
      password: "held-password",
      device_id: "WEB_HELD",
    });
    expect(mockPrisma.channel.update).toHaveBeenCalledTimes(1);
    expect(mockPrisma.channel.update).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: `${userId}-held` } }),
    );
    expectOrderedLookup(userId);
  });
});

describe("POST /api/matrix/account", () => {
  describe("authentication", () => {
    it("returns 401 when no session", async () => {
      mockAuth.mockResolvedValue(null as never);

      const response = await POST(
        makeRequest("POST", { forceNewDevice: "true" }),
      );

      expect(response.status).toBe(401);
    });
  });

  describe("device deletion UIA auth payload (PR #288 regression)", () => {
    it("sends UIA auth with password when deleting old device", async () => {
      stubSession("post-delete-user-1");
      stubMatrixChannel();
      stubDecryptedCredentials({
        devices: {
          WEB: {
            deviceId: "WEB_OLD456",
            accessToken: "old-access-token",
            createdAt: "2024-01-01",
          },
        },
      });

      vi.mocked(global.fetch)
        // Device deletion
        .mockResolvedValueOnce({ ok: true } as Response)
        // matrixLogin for new device
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({
            access_token: "new-token",
            device_id: "WEB_NEW789",
            user_id: "@appmeee_abc123:test.local",
          }),
        } as Response);

      // Atomic update passthrough
      mockPrisma.$transaction.mockImplementation(async (fn: Function) => {
        return fn({
          channel: {
            findUnique: vi.fn().mockResolvedValue({
              credentials: "encrypted-blob",
            }),
            update: vi.fn(),
          },
        });
      });

      await POST(makeRequest("POST", { forceNewDevice: "true" }));

      // First fetch call is the device deletion
      const deleteUrl = getFetchUrl(0);
      expect(deleteUrl).toContain("/_matrix/client/v3/devices/WEB_OLD456");

      const deleteBody = getFetchBody(0);
      expect(deleteBody.auth).toEqual({
        type: "m.login.password",
        identifier: { type: "m.id.user", user: "appmeee_abc123" },
        password: "stored-password-123",
      });
    });

    it("UIA auth body includes password field (exact regression guard for PR #288)", async () => {
      stubSession("post-delete-user-2");
      stubMatrixChannel();
      stubDecryptedCredentials({
        devices: {
          WEB: {
            deviceId: "WEB_OLD456",
            accessToken: "old-access-token",
            createdAt: "2024-01-01",
          },
        },
      });

      vi.mocked(global.fetch)
        .mockResolvedValueOnce({ ok: true } as Response)
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({
            access_token: "t",
            device_id: "d",
            user_id: "u",
          }),
        } as Response);

      mockPrisma.$transaction.mockImplementation(async (fn: Function) => {
        return fn({
          channel: {
            findUnique: vi.fn().mockResolvedValue({
              credentials: "encrypted-blob",
            }),
            update: vi.fn(),
          },
        });
      });

      await POST(makeRequest("POST", { forceNewDevice: "true" }));

      const deleteBody = getFetchBody(0);
      const uiaAuth = deleteBody.auth as Record<string, unknown>;
      // THE critical assertion — password must exist in UIA auth
      expect(uiaAuth).toHaveProperty("password");
      expect(typeof uiaAuth.password).toBe("string");
      expect(uiaAuth.password).not.toBe("");
    });
  });

  describe("device reset UIA auth payload", () => {
    it("sends UIA auth with password during device reset", async () => {
      stubSession("post-reset-user-1");
      stubMatrixChannel();
      stubDecryptedCredentials({
        devices: {
          WEB: {
            deviceId: "WEB_RESET1",
            accessToken: "reset-access-token",
            createdAt: "2024-01-01",
          },
        },
      });

      vi.mocked(global.fetch)
        // Device deletion (reset step 1)
        .mockResolvedValueOnce({ ok: true } as Response)
        // Re-login with same device ID (reset step 2)
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({
            access_token: "fresh-token",
            device_id: "WEB_RESET1",
            user_id: "@appmeee_abc123:test.local",
          }),
        } as Response);

      mockPrisma.$transaction.mockImplementation(async (fn: Function) => {
        return fn({
          channel: {
            findUnique: vi.fn().mockResolvedValue({
              credentials: "encrypted-blob",
            }),
            update: vi.fn(),
          },
        });
      });

      await POST(makeRequest("POST", { resetDevice: "true" }));

      // First fetch is the device deletion during reset
      const deleteBody = getFetchBody(0);
      expect(deleteBody.auth).toEqual({
        type: "m.login.password",
        identifier: { type: "m.id.user", user: "appmeee_abc123" },
        password: "stored-password-123",
      });

      // Second fetch is the re-login with same device ID
      const loginBody = getFetchBody(1);
      expect(loginBody).toEqual({
        type: "m.login.password",
        identifier: { type: "m.id.user", user: "appmeee_abc123" },
        password: "stored-password-123",
        device_id: "WEB_RESET1",
        initial_device_display_name: expect.stringContaining("AppMeee WEB"),
      });
    });

    it("answers a device reset with only the new device details", async () => {
      stubSession("reset-answer-user");
      stubMatrixChannel();
      stubDecryptedCredentials({
        devices: {
          WEB: {
            deviceId: "WEB_RESET2",
            accessToken: "reset-access-value",
            createdAt: "2024-01-01",
          },
        },
      });
      vi.mocked(global.fetch)
        .mockResolvedValueOnce(jsonResponse(200, {}))
        .mockResolvedValueOnce(
          jsonResponse(200, {
            access_token: "fresh-access-value",
            device_id: "WEB_RESET2",
            user_id: "@appmeee_abc123:test.local",
          }),
        );
      mockPrisma.$transaction.mockImplementation(
        async (
          run: (tx: {
            channel: {
              findUnique: () => Promise<{ credentials: string }>;
              update: () => Promise<void>;
            };
          }) => Promise<unknown>,
        ) =>
          run({
            channel: {
              findUnique: async () => ({ credentials: "encrypted-blob" }),
              update: async () => undefined,
            },
          }),
      );

      const response = await POST(
        new NextRequest(
          "http://localhost/api/matrix/account?clientType=WEB&resetDevice=true",
          { method: "POST" },
        ),
      );

      expect(response.status).toBe(200);
      const body = await response.json();
      expect(body).toMatchObject({
        provisioned: true,
        userId: "@appmeee_abc123:test.local",
        accessToken: "fresh-access-value",
        deviceId: "WEB_RESET2",
      });
      expect(body).not.toHaveProperty("password");
    });
  });

  describe("rate limiting", () => {
    it("returns 429 when device creation is rate limited", async () => {
      stubSession("rate-limited-user");
      stubMatrixChannel();
      stubDecryptedCredentials();

      // Only one fetch: matrixLogin (no old device to delete for DESKTOP)
      vi.mocked(global.fetch).mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          access_token: "t1",
          device_id: "DESKTOP_RL1",
          user_id: "@appmeee_abc123:test.local",
        }),
      } as Response);

      mockPrisma.$transaction.mockImplementation(async (fn: Function) => {
        return fn({
          channel: {
            findUnique: vi.fn().mockResolvedValue({
              credentials: "encrypted-blob",
            }),
            update: vi.fn(),
          },
        });
      });

      // First call succeeds and records the device creation
      const firstResponse = await POST(
        makeRequest("POST", {
          forceNewDevice: "true",
          clientType: "DESKTOP",
        }),
      );
      expect(firstResponse.status).toBe(200);

      // Second call within cooldown should be rate limited
      stubSession("rate-limited-user");

      const response = await POST(
        makeRequest("POST", {
          forceNewDevice: "true",
          clientType: "DESKTOP",
        }),
      );

      expect(response.status).toBe(429);
      const body = await response.json();
      expect(body.error).toBe("RATE_LIMITED");
    });
  });

  describe("validation", () => {
    it("returns 400 when neither forceNewDevice nor resetDevice is set", async () => {
      const response = await POST(makeRequest("POST"));

      expect(response.status).toBe(400);
    });
  });
});
