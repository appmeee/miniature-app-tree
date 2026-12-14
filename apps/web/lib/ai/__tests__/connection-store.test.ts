import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

interface Row {
  id: string;
  userId: string;
  kind: string;
  provider: string;
  model: string | null;
  credentials: string | null;
  keyLastFour: string | null;
  createdAt: Date;
  updatedAt: Date;
}

type RowData = Omit<Row, "id" | "createdAt" | "updatedAt">;
type Selection = Partial<Record<keyof Row, boolean>>;

interface UpsertArgs {
  where: { userId: string };
  create: RowData;
  update: Partial<RowData>;
  select?: Selection;
}

const { rows, upsertCalls, findUniqueCalls, fakePrisma, resetClock } =
  vi.hoisted(() => {
    const rows = new Map<string, Row>();
    const upsertCalls: UpsertArgs[] = [];
    const findUniqueCalls: Array<{
      where: { userId: string };
      select?: Selection;
    }> = [];

    const rowKeys: Array<keyof Row> = [
      "id",
      "userId",
      "kind",
      "provider",
      "model",
      "credentials",
      "keyLastFour",
      "createdAt",
      "updatedAt",
    ];

    function pick(row: Row, select?: Selection): Partial<Row> {
      if (!select) return { ...row };
      const picked: Partial<Row> = {};
      for (const key of rowKeys) {
        if (select[key]) Object.assign(picked, { [key]: row[key] });
      }
      return picked;
    }

    const startOfTest = Date.parse("2026-12-10T12:00:00.000Z");
    let clock = startOfTest;
    let nextId = 1;

    function resetClock() {
      clock = startOfTest;
    }

    const fakePrisma = {
      aiConnection: {
        findUnique: async (args: {
          where: { userId: string };
          select?: Selection;
        }) => {
          findUniqueCalls.push(args);
          const row = rows.get(args.where.userId);
          return row ? pick(row, args.select) : null;
        },
        upsert: async (args: UpsertArgs) => {
          upsertCalls.push(args);
          clock += 60_000;
          const existing = rows.get(args.where.userId);
          const row: Row = existing
            ? { ...existing, ...args.update, updatedAt: new Date(clock) }
            : {
                ...args.create,
                id: `connection-${nextId++}`,
                createdAt: new Date(clock),
                updatedAt: new Date(clock),
              };
          rows.set(args.where.userId, row);
          return pick(row, args.select);
        },
        deleteMany: async (args: { where: { userId: string } }) => {
          const existed = rows.delete(args.where.userId);
          return { count: existed ? 1 : 0 };
        },
      },
    };

    return { rows, upsertCalls, findUniqueCalls, fakePrisma, resetClock };
  });

vi.mock("@/lib/db/prisma", () => ({ prisma: fakePrisma }));

import {
  getAIConnectionSummary,
  loadAIConnection,
  removeAIConnection,
  saveAIConnection,
} from "../connection-store";

const FAKE_KEY = "fake-anthropic-key-for-store-tests-1a2b";
const OTHER_FAKE_KEY = "fake-gemini-key-for-store-tests-77zz";

describe("AI connection storage", () => {
  beforeEach(() => {
    rows.clear();
    resetClock();
    upsertCalls.length = 0;
    findUniqueCalls.length = 0;
    vi.stubEnv("ENCRYPTION_KEY", "test-encryption-key-for-store-tests");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("stores an encrypted key, never the key itself", async () => {
    await saveAIConnection("person-a", {
      provider: "anthropic",
      model: "claude-opus-5-5",
      apiKey: FAKE_KEY,
    });

    const stored = rows.get("person-a");
    expect(stored).toBeDefined();
    expect(JSON.stringify(stored)).not.toContain(FAKE_KEY);
    expect(JSON.stringify(upsertCalls)).not.toContain(FAKE_KEY);
    expect(stored).toMatchObject({
      userId: "person-a",
      kind: "api_key",
      provider: "anthropic",
      model: "claude-opus-5-5",
      keyLastFour: "1a2b",
    });
    expect(stored?.credentials).toEqual(expect.any(String));
  });

  it("reads back the same key it stored", async () => {
    await saveAIConnection("person-a", {
      provider: "anthropic",
      model: "claude-haiku-5-5",
      apiKey: FAKE_KEY,
    });

    await expect(loadAIConnection("person-a")).resolves.toEqual({
      provider: "anthropic",
      model: "claude-haiku-5-5",
      apiKey: FAKE_KEY,
    });
  });

  it("returns a redacted summary from saving", async () => {
    const summary = await saveAIConnection("person-a", {
      provider: "anthropic",
      model: "claude-opus-5-5",
      apiKey: FAKE_KEY,
    });

    expect(summary).toEqual({
      state: "usable",
      provider: "anthropic",
      model: "claude-opus-5-5",
      keyLastFour: "1a2b",
      savedAt: "2026-12-10T12:01:00.000Z",
    });
    expect(JSON.stringify(summary)).not.toContain(FAKE_KEY);
  });

  it("reads a redacted summary that never carries the key or its encrypted form", async () => {
    await saveAIConnection("person-a", {
      provider: "anthropic",
      model: "claude-sonnet-5-5",
      apiKey: FAKE_KEY,
    });
    findUniqueCalls.length = 0;

    const summary = await getAIConnectionSummary("person-a");

    expect(summary).toEqual({
      state: "usable",
      provider: "anthropic",
      model: "claude-sonnet-5-5",
      keyLastFour: "1a2b",
      savedAt: "2026-12-10T12:01:00.000Z",
    });
    expect(JSON.stringify(summary)).not.toContain(FAKE_KEY);
    expect(JSON.stringify(summary)).not.toContain(
      rows.get("person-a")?.credentials ?? "missing",
    );
    expect(findUniqueCalls).toEqual([
      {
        where: { userId: "person-a" },
        select: {
          userId: true,
          kind: true,
          provider: true,
          model: true,
          credentials: true,
          keyLastFour: true,
          updatedAt: true,
        },
      },
    ]);
  });

  it("has no summary for a person who has not connected", async () => {
    await expect(getAIConnectionSummary("person-a")).resolves.toBeNull();
  });

  it.each([
    ["an unknown kind", { kind: "cli" }],
    ["an unknown provider", { provider: "mistral" }],
    ["a model no longer offered", { model: "gpt-4o" }],
    ["no model", { model: null }],
    ["no stored key", { credentials: null }],
    ["an owner other than the person", { userId: "person-b" }],
  ])(
    "says a stored row with %s can no longer be used, as loading it does",
    async (_label, override) => {
      await saveAIConnection("person-a", {
        provider: "openai",
        model: "gpt-4o-mini",
        apiKey: FAKE_KEY,
      });
      const stored = rows.get("person-a");
      if (!stored) throw new Error("row was not stored");
      rows.set("person-a", { ...stored, ...override });

      await expect(getAIConnectionSummary("person-a")).resolves.toEqual({
        state: "unusable",
        savedAt: "2026-12-10T12:01:00.000Z",
      });
      await expect(loadAIConnection("person-a")).rejects.toMatchObject({
        reason: "unreadable",
      });
    },
  );

  it("says a stored key that can no longer be decrypted can no longer be used, as loading it does", async () => {
    await saveAIConnection("person-a", {
      provider: "openai",
      model: "gpt-4o-mini",
      apiKey: FAKE_KEY,
    });
    vi.stubEnv("ENCRYPTION_KEY", "a-different-encryption-key-for-store-tests");

    const summary = await getAIConnectionSummary("person-a");

    expect(summary).toEqual({
      state: "unusable",
      savedAt: "2026-12-10T12:01:00.000Z",
    });
    await expect(loadAIConnection("person-a")).rejects.toMatchObject({
      reason: "unreadable",
    });
  });

  it("replaces the provider, model and key when saving again", async () => {
    await saveAIConnection("person-a", {
      provider: "anthropic",
      model: "claude-opus-5-5",
      apiKey: FAKE_KEY,
    });

    const summary = await saveAIConnection("person-a", {
      provider: "gemini",
      model: "gemini-2.5-flash",
      apiKey: OTHER_FAKE_KEY,
    });

    expect(summary).toEqual({
      state: "usable",
      provider: "gemini",
      model: "gemini-2.5-flash",
      keyLastFour: "77zz",
      savedAt: "2026-12-10T12:02:00.000Z",
    });
    expect(rows.size).toBe(1);
    await expect(loadAIConnection("person-a")).resolves.toEqual({
      provider: "gemini",
      model: "gemini-2.5-flash",
      apiKey: OTHER_FAKE_KEY,
    });
  });

  it("removes a person's connection and nobody else's", async () => {
    await saveAIConnection("person-a", {
      provider: "anthropic",
      model: "claude-opus-5-5",
      apiKey: FAKE_KEY,
    });
    await saveAIConnection("person-b", {
      provider: "gemini",
      model: "gemini-2.5-flash",
      apiKey: OTHER_FAKE_KEY,
    });

    await expect(removeAIConnection("person-a")).resolves.toBe(true);

    await expect(getAIConnectionSummary("person-a")).resolves.toBeNull();
    await expect(loadAIConnection("person-a")).resolves.toBeNull();
    await expect(getAIConnectionSummary("person-b")).resolves.toMatchObject({
      provider: "gemini",
      keyLastFour: "77zz",
    });
  });

  it("reports that there was nothing to remove", async () => {
    await expect(removeAIConnection("person-a")).resolves.toBe(false);
  });
});
