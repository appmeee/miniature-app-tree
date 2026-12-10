import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import type { Mock } from "vitest";

const { createMock } = vi.hoisted(() => ({ createMock: vi.fn() }));

vi.mock("openai", () => ({
  default: class {
    chat = { completions: { create: createMock } };
  },
}));

const AI_ENV_NAMES = [
  "AI_PROVIDER",
  "GOOGLE_GENERATIVE_AI_API_KEY",
  "GOOGLE_AI_API_KEY",
  "OPENAI_API_KEY",
  "OLLAMA_BASE_URL",
] as const;

function requestedUrls(fetchMock: Mock<typeof fetch>): string[] {
  return fetchMock.mock.calls.map(([input]) =>
    input instanceof Request ? input.url : String(input),
  );
}

async function loadProvider() {
  vi.resetModules();
  return import("../provider");
}

describe("AI provider layer routing", () => {
  let fetchMock: Mock<typeof fetch>;

  beforeEach(() => {
    createMock.mockReset();
    for (const name of AI_ENV_NAMES) {
      vi.stubEnv(name, undefined);
    }
    fetchMock = vi.fn<typeof fetch>(() =>
      Promise.reject(new Error("Network access is disabled in tests")),
    );
    vi.stubGlobal("fetch", fetchMock);
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(console, "log").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("rejects without sending the prompt anywhere when no provider is configured", async () => {
    const { complete } = await loadProvider();

    await expect(complete("Message text")).rejects.toThrow(
      "OpenAI not configured",
    );

    expect(requestedUrls(fetchMock)).toEqual([
      "http://localhost:11434/api/tags",
    ]);
    expect(createMock).not.toHaveBeenCalled();
  });

  it("sends only to OpenAI when AI_PROVIDER is openai and a Google key is also set", async () => {
    vi.stubEnv("AI_PROVIDER", "openai");
    vi.stubEnv("OPENAI_API_KEY", "test-openai-key");
    vi.stubEnv("GOOGLE_GENERATIVE_AI_API_KEY", "test-google-key");
    createMock.mockResolvedValue({
      choices: [{ message: { content: "Reply text" } }],
    });
    const { complete } = await loadProvider();

    const text = await complete("Message text", { jsonMode: true });

    expect(text).toBe("Reply text");
    expect(requestedUrls(fetchMock)).toEqual([]);
    expect(createMock).toHaveBeenCalledTimes(1);
  });

  it("rejects without any request when AI_PROVIDER is gemini but no Gemini key is set", async () => {
    vi.stubEnv("AI_PROVIDER", "gemini");
    vi.stubEnv("OPENAI_API_KEY", "test-openai-key");
    const { complete } = await loadProvider();

    await expect(complete("Message text")).rejects.toThrow(
      "Gemini not configured",
    );

    expect(requestedUrls(fetchMock)).toEqual([]);
    expect(createMock).not.toHaveBeenCalled();
  });
});
