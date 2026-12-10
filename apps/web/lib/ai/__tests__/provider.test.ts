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
];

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

  describe("empty replies", () => {
    const emptyReplies = [
      ["empty", ""],
      ["whitespace-only", "  \n\t "],
    ];

    function jsonResponse(body: unknown): Response {
      return new Response(JSON.stringify(body), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }

    it("rejects a Gemini reply that ran out of output tokens before any text, without retrying", async () => {
      vi.stubEnv("AI_PROVIDER", "gemini");
      vi.stubEnv("GOOGLE_GENERATIVE_AI_API_KEY", "test-google-key");
      fetchMock.mockImplementation(() =>
        Promise.resolve(
          jsonResponse({
            candidates: [
              { content: { role: "model" }, finishReason: "MAX_TOKENS" },
            ],
          }),
        ),
      );
      const { complete } = await loadProvider();

      await expect(complete("Message text")).rejects.toThrow(
        "AI provider returned no text",
      );

      expect(requestedUrls(fetchMock)).toEqual([
        "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent",
      ]);
    });

    it.each(emptyReplies)(
      "rejects a Gemini reply that is %s, without retrying",
      async (_label, replyText) => {
        vi.stubEnv("AI_PROVIDER", "gemini");
        vi.stubEnv("GOOGLE_GENERATIVE_AI_API_KEY", "test-google-key");
        fetchMock.mockImplementation(() =>
          Promise.resolve(
            jsonResponse({
              candidates: [
                {
                  content: { role: "model", parts: [{ text: replyText }] },
                  finishReason: "STOP",
                },
              ],
            }),
          ),
        );
        const { complete } = await loadProvider();

        await expect(complete("Message text")).rejects.toThrow(
          "AI provider returned no text",
        );

        expect(fetchMock).toHaveBeenCalledTimes(1);
      },
    );

    it.each(emptyReplies)(
      "rejects an OpenAI reply that is %s, without retrying",
      async (_label, replyText) => {
        vi.stubEnv("AI_PROVIDER", "openai");
        vi.stubEnv("OPENAI_API_KEY", "test-openai-key");
        createMock.mockResolvedValue({
          choices: [{ message: { content: replyText } }],
        });
        const { complete } = await loadProvider();

        await expect(complete("Message text")).rejects.toThrow(
          "AI provider returned no text",
        );

        expect(createMock).toHaveBeenCalledTimes(1);
        expect(requestedUrls(fetchMock)).toEqual([]);
      },
    );

    it("rejects an OpenAI reply with no message content", async () => {
      vi.stubEnv("AI_PROVIDER", "openai");
      vi.stubEnv("OPENAI_API_KEY", "test-openai-key");
      createMock.mockResolvedValue({
        choices: [{ message: { content: null } }],
      });
      const { complete } = await loadProvider();

      await expect(complete("Message text")).rejects.toThrow(
        "AI provider returned no text",
      );

      expect(createMock).toHaveBeenCalledTimes(1);
    });

    it.each(emptyReplies)(
      "rejects an Ollama reply that is %s, without retrying",
      async (_label, replyText) => {
        vi.stubEnv("AI_PROVIDER", "ollama");
        fetchMock.mockImplementation((input) => {
          const url = input instanceof Request ? input.url : String(input);
          if (url.endsWith("/api/tags")) {
            return Promise.resolve(jsonResponse({ models: [] }));
          }
          return Promise.resolve(
            jsonResponse({ response: replyText, thinking: "" }),
          );
        });
        const { complete } = await loadProvider();

        await expect(complete("Message text")).rejects.toThrow(
          "AI provider returned no text",
        );

        expect(requestedUrls(fetchMock)).toEqual([
          "http://localhost:11434/api/tags",
          "http://localhost:11434/api/generate",
        ]);
      },
    );
  });
});
