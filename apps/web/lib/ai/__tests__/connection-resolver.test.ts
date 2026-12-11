import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { Prisma } from "@prisma/client";
import { encryptCredentials } from "@/lib/security/encryption";

interface StoredRow {
  userId: string;
  kind: string;
  provider: string;
  model: string | null;
  credentials: string | null;
}

interface FindUniqueArgs {
  where: { userId: string };
  select?: Record<string, boolean>;
}

const { findUnique } = vi.hoisted(() => ({
  findUnique: vi.fn<(args: FindUniqueArgs) => Promise<StoredRow | null>>(),
}));

vi.mock("@/lib/db/prisma", () => ({
  prisma: { aiConnection: { findUnique } },
}));

import {
  chooseAIRoute,
  readInstanceAISettings,
  resolveAIRoute,
  type InstanceAISettings,
  type PersonAIConnection,
} from "../connection-resolver";
import { AIConnectionError } from "../connection-errors";

const TEST_ENCRYPTION_KEY = "test-encryption-key-for-resolver-tests";
const FAKE_KEY_A = "fake-anthropic-key-person-a-1a2b";
const FAKE_KEY_B = "fake-openai-key-person-b-9z8y";

const configuredInstance: InstanceAISettings = {
  forcedProvider: "openai",
  geminiApiKey: undefined,
  openaiApiKey: "fake-instance-openai-key",
  ollamaBaseUrl: "http://localhost:11434/v1",
  ollamaModel: "qwen3-vl:30b",
};

const emptyInstance: InstanceAISettings = {
  forcedProvider: undefined,
  geminiApiKey: undefined,
  openaiApiKey: undefined,
  ollamaBaseUrl: "http://localhost:11434/v1",
  ollamaModel: "qwen3-vl:30b",
};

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

async function storedRow(
  userId: string,
  provider: string,
  model: string | null,
  apiKey: string,
): Promise<StoredRow> {
  return {
    userId,
    kind: "api_key",
    provider,
    model,
    credentials: await encryptCredentials({ apiKey }),
  };
}

describe("chooseAIRoute", () => {
  it("uses the person's connection when there is one, even with instance settings", () => {
    const connection: PersonAIConnection = {
      provider: "anthropic",
      model: "claude-opus-5-5",
      apiKey: FAKE_KEY_A,
    };

    expect(chooseAIRoute(connection, configuredInstance)).toEqual({
      source: "person",
      connection,
    });
  });

  it("falls back to the instance settings when the person has no connection", () => {
    expect(chooseAIRoute(null, configuredInstance)).toEqual({
      source: "instance",
      settings: configuredInstance,
    });
  });

  it("hands over instance settings that configure nothing, so today's unconfigured behaviour applies", () => {
    expect(chooseAIRoute(null, emptyInstance)).toEqual({
      source: "instance",
      settings: emptyInstance,
    });
  });
});

describe("readInstanceAISettings", () => {
  it("reads today's server setting names", () => {
    expect(
      readInstanceAISettings({
        AI_PROVIDER: "gemini",
        GOOGLE_GENERATIVE_AI_API_KEY: "fake-google-key",
        GOOGLE_AI_API_KEY: "fake-other-google-key",
        OPENAI_API_KEY: "fake-openai-key",
        OLLAMA_BASE_URL: "http://ollama.internal:11434/v1",
        OLLAMA_MODEL: "qwen2.5:7b",
      }),
    ).toEqual({
      forcedProvider: "gemini",
      geminiApiKey: "fake-google-key",
      openaiApiKey: "fake-openai-key",
      ollamaBaseUrl: "http://ollama.internal:11434/v1",
      ollamaModel: "qwen2.5:7b",
    });
  });

  it("uses the second Google setting and today's Ollama defaults when the others are unset", () => {
    expect(
      readInstanceAISettings({ GOOGLE_AI_API_KEY: "fake-other-google-key" }),
    ).toEqual({
      forcedProvider: undefined,
      geminiApiKey: "fake-other-google-key",
      openaiApiKey: undefined,
      ollamaBaseUrl: "http://localhost:11434/v1",
      ollamaModel: "qwen3-vl:30b",
    });
  });
});

describe("resolveAIRoute", () => {
  beforeEach(() => {
    findUnique.mockReset();
    vi.stubEnv("ENCRYPTION_KEY", TEST_ENCRYPTION_KEY);
    vi.stubEnv("AI_PROVIDER", "openai");
    vi.stubEnv("OPENAI_API_KEY", "fake-instance-openai-key");
    vi.stubEnv("GOOGLE_GENERATIVE_AI_API_KEY", undefined);
    vi.stubEnv("GOOGLE_AI_API_KEY", undefined);
    vi.stubEnv("OLLAMA_BASE_URL", undefined);
    vi.stubEnv("OLLAMA_MODEL", undefined);
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("uses the instance settings for a call made for the instance, without looking anyone up", async () => {
    const route = await resolveAIRoute("instance");

    expect(route).toEqual({ source: "instance", settings: configuredInstance });
    expect(findUnique).not.toHaveBeenCalled();
  });

  it("uses the saved connection of the person the call is for", async () => {
    findUnique.mockResolvedValue(
      await storedRow("person-a", "anthropic", "claude-sonnet-5-5", FAKE_KEY_A),
    );

    const route = await resolveAIRoute({ userId: "person-a" });

    expect(route).toEqual({
      source: "person",
      connection: {
        provider: "anthropic",
        model: "claude-sonnet-5-5",
        apiKey: FAKE_KEY_A,
      },
    });
    expect(findUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: "person-a" } }),
    );
  });

  it("uses the instance settings for a person with no saved connection", async () => {
    findUnique.mockResolvedValue(null);

    const route = await resolveAIRoute({ userId: "person-a" });

    expect(route).toEqual({ source: "instance", settings: configuredInstance });
  });

  it("never uses another person's connection", async () => {
    const rows = new Map<string, StoredRow>([
      [
        "person-b",
        await storedRow("person-b", "openai", "gpt-4o-mini", FAKE_KEY_B),
      ],
    ]);
    findUnique.mockImplementation(
      async ({ where }) => rows.get(where.userId) ?? null,
    );

    const routeForA = await resolveAIRoute({ userId: "person-a" });
    const routeForB = await resolveAIRoute({ userId: "person-b" });

    expect(routeForA).toEqual({
      source: "instance",
      settings: configuredInstance,
    });
    expect(routeForB).toEqual({
      source: "person",
      connection: {
        provider: "openai",
        model: "gpt-4o-mini",
        apiKey: FAKE_KEY_B,
      },
    });
  });

  it("refuses a stored row that belongs to someone else", async () => {
    findUnique.mockResolvedValue(
      await storedRow("person-b", "openai", "gpt-4o-mini", FAKE_KEY_B),
    );

    await expect(resolveAIRoute({ userId: "person-a" })).rejects.toBeInstanceOf(
      AIConnectionError,
    );
  });

  it.each([
    ["an unknown kind", { kind: "cli" }],
    ["an unknown provider", { provider: "mistral" }],
    ["a model the provider does not offer", { model: "gpt-4o" }],
    ["no model", { model: null }],
    ["no stored key", { credentials: null }],
  ])(
    "fails with a plain message instead of using the instance for a row with %s",
    async (_label, override) => {
      const row = await storedRow(
        "person-a",
        "openai",
        "gpt-4o-mini",
        FAKE_KEY_B,
      );
      findUnique.mockResolvedValue({ ...row, ...override });

      const failure = resolveAIRoute({ userId: "person-a" });

      await expect(failure).rejects.toBeInstanceOf(AIConnectionError);
      await expect(failure).rejects.toMatchObject({ reason: "unreadable" });
    },
  );

  it("fails with a plain message when the stored key cannot be decrypted", async () => {
    const row = await storedRow(
      "person-a",
      "openai",
      "gpt-4o-mini",
      FAKE_KEY_B,
    );
    vi.stubEnv("ENCRYPTION_KEY", "a-different-encryption-key");
    findUnique.mockResolvedValue(row);

    const failure = resolveAIRoute({ userId: "person-a" });

    await expect(failure).rejects.toMatchObject({ reason: "unreadable" });
    await expect(failure).rejects.not.toThrow(FAKE_KEY_B);
  });

  it("fails with a plain message when the decrypted value is not a key", async () => {
    findUnique.mockResolvedValue({
      userId: "person-a",
      kind: "api_key",
      provider: "openai",
      model: "gpt-4o-mini",
      credentials: await encryptCredentials({ token: FAKE_KEY_B }),
    });

    await expect(resolveAIRoute({ userId: "person-a" })).rejects.toMatchObject({
      reason: "unreadable",
    });
  });

  it("lets a failed database read surface instead of using the instance", async () => {
    findUnique.mockRejectedValue(new Error("database is down"));

    await expect(resolveAIRoute({ userId: "person-a" })).rejects.toThrow(
      "database is down",
    );
  });

  it("uses the instance settings while this server's database has no table for AI connections yet", async () => {
    findUnique.mockRejectedValue(missingTable());

    const route = await resolveAIRoute({ userId: "person-a" });

    expect(route).toEqual({ source: "instance", settings: configuredInstance });
    expect(findUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: "person-a" } }),
    );
  });

  it("lets any other database error surface instead of using the instance", async () => {
    const poolTimeout = databaseError(
      "P2024",
      "Timed out fetching a new connection from the connection pool.",
    );
    findUnique.mockRejectedValue(poolTimeout);

    await expect(resolveAIRoute({ userId: "person-a" })).rejects.toBe(
      poolTimeout,
    );
  });
});
