import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NextRequest } from "next/server";
import { Prisma } from "@prisma/client";
import type { PersonAIConnection } from "@/lib/ai/connection-store";

const { authMock, checkAIConnectionMock, auditLogMock } = vi.hoisted(() => ({
  authMock: vi.fn(),
  checkAIConnectionMock:
    vi.fn<(connection: PersonAIConnection) => Promise<void>>(),
  auditLogMock: vi.fn(),
}));

vi.mock("@/auth", () => ({ auth: authMock }));
vi.mock("@/lib/db/prisma", async () => {
  const { fakeAIConnectionDb } =
    await import("@/lib/ai/__tests__/fake-ai-connection-db");
  return { prisma: fakeAIConnectionDb.prisma };
});
vi.mock("@/lib/ai/connection-check", () => ({
  checkAIConnection: checkAIConnectionMock,
}));
vi.mock("@/lib/monitoring/audit-logger", () => ({
  auditLogger: { log: auditLogMock },
}));

import { fakeAIConnectionDb } from "@/lib/ai/__tests__/fake-ai-connection-db";
import { AIConnectionError } from "@/lib/ai/connection-errors";
import { rateLimiters } from "@/lib/security/rate-limit";
import { GET, PUT, DELETE } from "../route";
import { POST as TEST } from "../test/route";

const FAKE_KEY = "fake-anthropic-key-for-route-tests-1a2b";
const OTHER_FAKE_KEY = "fake-openai-key-for-route-tests-9z8y";

let personCounter = 0;
let person = "";
const consoleCalls: unknown[][] = [];

function signIn(userId: string) {
  authMock.mockResolvedValue({ user: { id: userId } });
}

function request(body?: unknown): NextRequest {
  if (body === undefined) return new NextRequest("http://localhost/");
  return new NextRequest("http://localhost/", {
    method: "POST",
    body: typeof body === "string" ? body : JSON.stringify(body),
    headers: { "Content-Type": "application/json" },
  });
}

function databaseError(code: string, message: string) {
  return new Prisma.PrismaClientKnownRequestError(message, {
    code,
    clientVersion: Prisma.prismaVersion.client,
  });
}

const missingTable = () =>
  databaseError(
    "P2021",
    "The table `public.AiConnection` does not exist in the current database.",
  );

const databaseUpdateNeeded = {
  error:
    "This server's database needs its update step before you can connect your own AI: whoever runs this server should run pnpm db:push in apps/web.",
  reason: "database_update_needed",
};

async function readBody(response: Response): Promise<unknown> {
  const text = await response.text();
  expect(text).not.toContain(FAKE_KEY);
  expect(text).not.toContain(OTHER_FAKE_KEY);
  return JSON.parse(text);
}

describe("/api/settings/ai", () => {
  beforeEach(() => {
    fakeAIConnectionDb.reset();
    authMock.mockReset();
    checkAIConnectionMock.mockReset();
    checkAIConnectionMock.mockResolvedValue(undefined);
    auditLogMock.mockReset();
    auditLogMock.mockResolvedValue(undefined);
    personCounter += 1;
    person = `person-${personCounter}`;
    signIn(person);
    vi.stubEnv("ENCRYPTION_KEY", "test-encryption-key-for-route-tests");
    consoleCalls.length = 0;
    for (const method of ["log", "info", "warn", "error", "debug"] as const) {
      vi.spyOn(console, method).mockImplementation((...args: unknown[]) => {
        consoleCalls.push(args);
      });
    }
  });

  afterEach(() => {
    const printed = JSON.stringify(
      consoleCalls.map((args) => args.map((arg) => String(arg))),
    );
    expect(printed).not.toContain(FAKE_KEY);
    expect(printed).not.toContain(OTHER_FAKE_KEY);
    expect(JSON.stringify(auditLogMock.mock.calls)).not.toContain(FAKE_KEY);
    expect(JSON.stringify(auditLogMock.mock.calls)).not.toContain(
      OTHER_FAKE_KEY,
    );
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  describe("without a session", () => {
    it.each([
      ["reading", () => GET(request())],
      [
        "saving",
        () => PUT(request({ provider: "anthropic", apiKey: FAKE_KEY })),
      ],
      ["removing", () => DELETE(request())],
      [
        "testing",
        () => TEST(request({ provider: "anthropic", apiKey: FAKE_KEY })),
      ],
    ])("refuses %s", async (_label, send) => {
      authMock.mockResolvedValue(null);

      const response = await send();

      expect(response.status).toBe(401);
      expect(checkAIConnectionMock).not.toHaveBeenCalled();
      expect(fakeAIConnectionDb.upsertCalls).toHaveLength(0);
    });
  });

  describe("reading", () => {
    it("says nothing is connected for a person who has not connected", async () => {
      const response = await GET(request());

      expect(response.status).toBe(200);
      await expect(readBody(response)).resolves.toEqual({ connection: null });
    });

    it("says a stored connection can no longer be used when its model is no longer offered", async () => {
      await PUT(request({ provider: "openai", apiKey: OTHER_FAKE_KEY }));
      const stored = fakeAIConnectionDb.rows.get(person);
      if (!stored) throw new Error("row was not stored");
      fakeAIConnectionDb.rows.set(person, { ...stored, model: "gpt-4o" });

      const response = await GET(request());

      expect(response.status).toBe(200);
      await expect(readBody(response)).resolves.toEqual({
        connection: { state: "unusable", savedAt: "2026-12-10T12:01:00.000Z" },
      });
    });

    it("says a stored connection can no longer be used when its key cannot be decrypted", async () => {
      await PUT(request({ provider: "openai", apiKey: OTHER_FAKE_KEY }));
      vi.stubEnv("ENCRYPTION_KEY", "a-different-encryption-key-for-routes");

      const response = await GET(request());

      await expect(readBody(response)).resolves.toEqual({
        connection: { state: "unusable", savedAt: "2026-12-10T12:01:00.000Z" },
      });
    });

    it("says a stored connection can no longer be used when the server has no encryption key", async () => {
      await PUT(request({ provider: "anthropic", apiKey: FAKE_KEY }));
      const stored = fakeAIConnectionDb.rows.get(person);
      if (!stored?.credentials) throw new Error("row was not stored");
      vi.stubEnv("ENCRYPTION_KEY", undefined);

      const response = await GET(request());
      const text = await response.clone().text();

      expect(response.status).toBe(200);
      await expect(readBody(response)).resolves.toEqual({
        connection: { state: "unusable", savedAt: "2026-12-10T12:01:00.000Z" },
      });
      expect(text).not.toContain(stored.credentials);
      expect(text).not.toContain(FAKE_KEY.slice(-4));
    });
  });

  describe("saving", () => {
    it("tests the key first, then saves it and answers with only the last four characters", async () => {
      const response = await PUT(
        request({
          provider: "anthropic",
          model: "claude-sonnet-5-5",
          apiKey: FAKE_KEY,
        }),
      );

      expect(response.status).toBe(200);
      await expect(readBody(response)).resolves.toEqual({
        connection: {
          state: "usable",
          provider: "anthropic",
          model: "claude-sonnet-5-5",
          keyLastFour: "1a2b",
          savedAt: "2026-12-10T12:01:00.000Z",
        },
      });
      expect(checkAIConnectionMock).toHaveBeenCalledWith({
        provider: "anthropic",
        model: "claude-sonnet-5-5",
        apiKey: FAKE_KEY,
      });
      expect(JSON.stringify(fakeAIConnectionDb.rows.get(person))).not.toContain(
        FAKE_KEY,
      );

      const reread = await GET(request());
      await expect(readBody(reread)).resolves.toEqual({
        connection: {
          state: "usable",
          provider: "anthropic",
          model: "claude-sonnet-5-5",
          keyLastFour: "1a2b",
          savedAt: "2026-12-10T12:01:00.000Z",
        },
      });
    });

    it("uses the provider's default model when none is chosen", async () => {
      const response = await PUT(
        request({ provider: "anthropic", apiKey: FAKE_KEY }),
      );

      await expect(readBody(response)).resolves.toMatchObject({
        connection: { provider: "anthropic", model: "claude-opus-5-5" },
      });
    });

    it("trims spaces copied around the key", async () => {
      await PUT(
        request({ provider: "openai", apiKey: `  ${OTHER_FAKE_KEY}\n` }),
      );

      expect(checkAIConnectionMock).toHaveBeenCalledWith({
        provider: "openai",
        model: "gpt-4o-mini",
        apiKey: OTHER_FAKE_KEY,
      });
    });

    it("replaces an earlier connection", async () => {
      await PUT(request({ provider: "anthropic", apiKey: FAKE_KEY }));
      const response = await PUT(
        request({ provider: "openai", apiKey: OTHER_FAKE_KEY }),
      );

      await expect(readBody(response)).resolves.toEqual({
        connection: {
          state: "usable",
          provider: "openai",
          model: "gpt-4o-mini",
          keyLastFour: "9z8y",
          savedAt: "2026-12-10T12:02:00.000Z",
        },
      });
      expect(fakeAIConnectionDb.rows.size).toBe(1);
    });

    it.each([
      ["an unknown provider", { provider: "mistral", apiKey: FAKE_KEY }],
      [
        "a model the provider does not offer",
        { provider: "openai", model: "claude-opus-5-5", apiKey: FAKE_KEY },
      ],
      [
        "a model AppMeee does not offer",
        { provider: "anthropic", model: "claude-instant", apiKey: FAKE_KEY },
      ],
      ["no key", { provider: "anthropic" }],
      [
        "a key with spaces inside",
        { provider: "anthropic", apiKey: "fake key 1a2b" },
      ],
      [
        "a key that is far too short",
        { provider: "anthropic", apiKey: "1a2b" },
      ],
      [
        "another person named in the body",
        { provider: "anthropic", apiKey: FAKE_KEY, userId: "person-other" },
      ],
    ])("refuses %s without testing or saving", async (_label, body) => {
      const response = await PUT(request(body));

      expect(response.status).toBe(400);
      await expect(readBody(response)).resolves.toEqual({
        error: "Choose a provider and paste the whole key.",
      });
      expect(checkAIConnectionMock).not.toHaveBeenCalled();
      expect(fakeAIConnectionDb.upsertCalls).toHaveLength(0);
    });

    it("refuses a body that is not JSON", async () => {
      const response = await PUT(request(`{"apiKey":"${FAKE_KEY}"`));

      expect(response.status).toBe(400);
      await readBody(response);
      expect(fakeAIConnectionDb.upsertCalls).toHaveLength(0);
    });

    it("saves nothing and says why in plain words when the test fails", async () => {
      checkAIConnectionMock.mockRejectedValue(
        new AIConnectionError("invalid_key"),
      );

      const response = await PUT(
        request({ provider: "anthropic", apiKey: FAKE_KEY }),
      );

      expect(response.status).toBe(422);
      await expect(readBody(response)).resolves.toEqual({
        error:
          "The key was not accepted. Check that you copied the whole key and that it is still active.",
        reason: "invalid_key",
      });
      expect(fakeAIConnectionDb.upsertCalls).toHaveLength(0);
      expect(fakeAIConnectionDb.rows.size).toBe(0);
    });

    it("keeps the earlier connection when a new key fails its test", async () => {
      await PUT(request({ provider: "anthropic", apiKey: FAKE_KEY }));
      checkAIConnectionMock.mockRejectedValue(
        new AIConnectionError("no_model_access"),
      );

      await PUT(request({ provider: "openai", apiKey: OTHER_FAKE_KEY }));

      const reread = await GET(request());
      await expect(readBody(reread)).resolves.toMatchObject({
        connection: { provider: "anthropic", keyLastFour: "1a2b" },
      });
    });

    it("saves nothing and gives a general message when the test breaks unexpectedly", async () => {
      checkAIConnectionMock.mockRejectedValue(
        new Error(`socket closed while sending ${FAKE_KEY}`),
      );

      const response = await PUT(
        request({ provider: "anthropic", apiKey: FAKE_KEY }),
      );

      expect(response.status).toBe(500);
      await expect(readBody(response)).resolves.toEqual({
        error: "Your AI connection could not be checked. Try again.",
      });
      expect(fakeAIConnectionDb.upsertCalls).toHaveLength(0);
    });

    it("gives a general message when the tested connection cannot be stored", async () => {
      vi.stubEnv("ENCRYPTION_KEY", "");

      const response = await PUT(
        request({ provider: "anthropic", apiKey: FAKE_KEY }),
      );

      expect(response.status).toBe(500);
      await expect(readBody(response)).resolves.toEqual({
        error: "Your AI connection could not be saved. Try again.",
      });
      expect(fakeAIConnectionDb.rows.size).toBe(0);
    });

    it("records that the connection changed, without the key", async () => {
      await PUT(request({ provider: "anthropic", apiKey: FAKE_KEY }));

      expect(auditLogMock).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: person,
          action: "SETTINGS_CHANGED",
          metadata: { provider: "anthropic", model: "claude-opus-5-5" },
        }),
      );
    });
  });

  describe("removing", () => {
    it("removes the person's connection", async () => {
      await PUT(request({ provider: "anthropic", apiKey: FAKE_KEY }));

      const response = await DELETE(request());

      expect(response.status).toBe(200);
      await expect(readBody(response)).resolves.toEqual({ removed: true });
      await expect(readBody(await GET(request()))).resolves.toEqual({
        connection: null,
      });
    });

    it("says nothing was removed when nothing was connected", async () => {
      const response = await DELETE(request());

      await expect(readBody(response)).resolves.toEqual({ removed: false });
    });
  });

  describe("only the owner", () => {
    it("can see or remove a connection", async () => {
      await PUT(request({ provider: "anthropic", apiKey: FAKE_KEY }));
      const owner = person;
      signIn("person-intruder");

      await expect(readBody(await GET(request()))).resolves.toEqual({
        connection: null,
      });
      await expect(readBody(await DELETE(request()))).resolves.toEqual({
        removed: false,
      });
      expect(fakeAIConnectionDb.rows.has(owner)).toBe(true);
    });
  });

  describe("testing without saving", () => {
    it("reports a working connection and saves nothing", async () => {
      const response = await TEST(
        request({ provider: "gemini", apiKey: OTHER_FAKE_KEY }),
      );

      expect(response.status).toBe(200);
      await expect(readBody(response)).resolves.toEqual({
        ok: true,
        provider: "gemini",
        model: "gemini-2.5-flash",
      });
      expect(checkAIConnectionMock).toHaveBeenCalledWith({
        provider: "gemini",
        model: "gemini-2.5-flash",
        apiKey: OTHER_FAKE_KEY,
      });
      expect(fakeAIConnectionDb.upsertCalls).toHaveLength(0);
    });

    it("says why in plain words when the test fails", async () => {
      checkAIConnectionMock.mockRejectedValue(
        new AIConnectionError("rate_limited"),
      );

      const response = await TEST(
        request({ provider: "anthropic", apiKey: FAKE_KEY }),
      );

      expect(response.status).toBe(422);
      await expect(readBody(response)).resolves.toEqual({
        error:
          "The provider is limiting requests for this key right now. Try again in a minute.",
        reason: "rate_limited",
      });
      expect(fakeAIConnectionDb.upsertCalls).toHaveLength(0);
    });

    it("refuses bad input without testing", async () => {
      const response = await TEST(request({ provider: "anthropic" }));

      expect(response.status).toBe(400);
      expect(checkAIConnectionMock).not.toHaveBeenCalled();
    });

    it("limits how often one person can test keys", async () => {
      const statuses: number[] = [];
      for (let attempt = 0; attempt < 6; attempt += 1) {
        const response = await TEST(
          request({ provider: "anthropic", apiKey: FAKE_KEY }),
        );
        statuses.push(response.status);
      }

      expect(statuses).toEqual([200, 200, 200, 200, 200, 429]);
      expect(checkAIConnectionMock).toHaveBeenCalledTimes(5);
    });
  });

  describe("how often keys can be tried", () => {
    const tryKey = () =>
      TEST(request({ provider: "anthropic", apiKey: FAKE_KEY }));
    const saveKey = () =>
      PUT(request({ provider: "anthropic", apiKey: FAKE_KEY }));

    it("counts testing and saving together, five in ten minutes", async () => {
      const statuses: number[] = [];
      for (const send of [tryKey, saveKey, tryKey, saveKey, tryKey]) {
        statuses.push((await send()).status);
      }

      const sixthTest = await tryKey();
      const sixthSave = await saveKey();

      expect(statuses).toEqual([200, 200, 200, 200, 200]);
      expect(sixthTest.status).toBe(429);
      expect(sixthSave.status).toBe(429);
      expect(checkAIConnectionMock).toHaveBeenCalledTimes(5);
    });

    it("allows five more once ten minutes have passed", async () => {
      vi.useFakeTimers({ toFake: ["Date"] });
      try {
        vi.setSystemTime(new Date("2026-12-10T12:00:00.000Z"));
        for (let attempt = 0; attempt < 5; attempt += 1) await tryKey();

        vi.setSystemTime(new Date("2026-12-10T12:09:59.000Z"));
        expect((await tryKey()).status).toBe(429);

        vi.setSystemTime(new Date("2026-12-10T12:10:01.000Z"));
        expect((await tryKey()).status).toBe(200);
      } finally {
        vi.useRealTimers();
      }
    });

    it("keeps each person's allowance separate", async () => {
      for (let attempt = 0; attempt < 5; attempt += 1) await tryKey();
      signIn(`${person}-other`);

      expect((await tryKey()).status).toBe(200);
    });

    it("still saves a key while the person's other AI work has used up its allowance", async () => {
      for (let attempt = 0; attempt < 10; attempt += 1) {
        await rateLimiters.ai.check(person);
      }

      expect((await saveKey()).status).toBe(200);
      expect((await tryKey()).status).toBe(200);
    });
  });

  describe("on a server whose database has no table for AI connections yet", () => {
    const tableMissingFor = (
      method: "findUnique" | "upsert" | "deleteMany",
    ) =>
      vi
        .spyOn(fakeAIConnectionDb.prisma.aiConnection, method)
        .mockRejectedValue(missingTable());

    it("answers a read as nothing saved, with a flag the settings screen can show", async () => {
      tableMissingFor("findUnique");

      const response = await GET(request());

      expect(response.status).toBe(200);
      await expect(readBody(response)).resolves.toEqual({
        connection: null,
        databaseUpdateNeeded: true,
      });
    });

    it("still fails a read on any other database error", async () => {
      const poolTimeout = databaseError(
        "P2024",
        "Timed out fetching a new connection from the connection pool.",
      );
      vi.spyOn(
        fakeAIConnectionDb.prisma.aiConnection,
        "findUnique",
      ).mockRejectedValue(poolTimeout);

      await expect(GET(request())).rejects.toBe(poolTimeout);
    });

    it("asks for the update step before trying the key when saving", async () => {
      tableMissingFor("findUnique");

      const response = await PUT(
        request({ provider: "anthropic", apiKey: FAKE_KEY }),
      );

      expect(response.status).toBe(503);
      await expect(readBody(response)).resolves.toEqual(databaseUpdateNeeded);
      expect(checkAIConnectionMock).not.toHaveBeenCalled();
      expect(fakeAIConnectionDb.upsertCalls).toHaveLength(0);
      expect(auditLogMock).not.toHaveBeenCalled();
    });

    it("asks for the update step when the table is missing at the moment of saving", async () => {
      tableMissingFor("upsert");

      const response = await PUT(
        request({ provider: "anthropic", apiKey: FAKE_KEY }),
      );

      expect(response.status).toBe(503);
      await expect(readBody(response)).resolves.toEqual(databaseUpdateNeeded);
      expect(auditLogMock).not.toHaveBeenCalled();
    });

    it("asks for the update step when removing", async () => {
      tableMissingFor("deleteMany");

      const response = await DELETE(request());

      expect(response.status).toBe(503);
      await expect(readBody(response)).resolves.toEqual(databaseUpdateNeeded);
      expect(auditLogMock).not.toHaveBeenCalled();
    });

    it("asks for the update step before trying a key", async () => {
      tableMissingFor("findUnique");

      const response = await TEST(
        request({ provider: "anthropic", apiKey: FAKE_KEY }),
      );

      expect(response.status).toBe(503);
      await expect(readBody(response)).resolves.toEqual(databaseUpdateNeeded);
      expect(checkAIConnectionMock).not.toHaveBeenCalled();
    });

    it("still fails a key test on any other database error, without trying the key", async () => {
      const poolTimeout = databaseError(
        "P2024",
        "Timed out fetching a new connection from the connection pool.",
      );
      vi.spyOn(
        fakeAIConnectionDb.prisma.aiConnection,
        "findUnique",
      ).mockRejectedValue(poolTimeout);

      await expect(
        TEST(request({ provider: "anthropic", apiKey: FAKE_KEY })),
      ).rejects.toBe(poolTimeout);
      expect(checkAIConnectionMock).not.toHaveBeenCalled();
    });

    it("tests a key when the table exists, looking up only the signed-in person", async () => {
      const findUnique = vi.spyOn(
        fakeAIConnectionDb.prisma.aiConnection,
        "findUnique",
      );

      const response = await TEST(
        request({ provider: "anthropic", apiKey: FAKE_KEY }),
      );

      expect(response.status).toBe(200);
      expect(findUnique).toHaveBeenCalledWith(
        expect.objectContaining({ where: { userId: person } }),
      );
      for (const [args] of findUnique.mock.calls) {
        expect(args.where).toEqual({ userId: person });
      }
    });
  });
});
