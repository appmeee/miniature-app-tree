import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import type { Mock } from "vitest";
import type { PersonAIConnection } from "../connection-store";
import type { AIRequester } from "../connection-resolver";

interface AnthropicParams {
  model: string;
  max_tokens: number;
  messages: Array<{ role: string; content: string }>;
}

const {
  createMock,
  openAIClientOptions,
  loadAIConnectionMock,
  anthropicCreateMock,
  anthropicClientOptions,
} = vi.hoisted(() => {
  const openAIClientOptions: Array<{ apiKey?: string }> = [];
  const anthropicClientOptions: Array<{ apiKey?: string }> = [];
  return {
    createMock: vi.fn(),
    openAIClientOptions,
    loadAIConnectionMock:
      vi.fn<(userId: string) => Promise<PersonAIConnection | null>>(),
    anthropicCreateMock: vi.fn<(params: AnthropicParams) => Promise<object>>(),
    anthropicClientOptions,
  };
});

vi.mock("@anthropic-ai/sdk", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@anthropic-ai/sdk")>()),
  default: class {
    beta = { messages: { create: anthropicCreateMock } };
    constructor(options: { apiKey?: string }) {
      anthropicClientOptions.push(options);
    }
  },
}));

vi.mock("openai", async (importOriginal) => ({
  ...(await importOriginal<typeof import("openai")>()),
  default: class {
    chat = { completions: { create: createMock } };
    constructor(options: { apiKey?: string }) {
      openAIClientOptions.push(options);
    }
  },
}));

vi.mock("../connection-store", () => ({
  loadAIConnection: loadAIConnectionMock,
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

const requestersWithoutOwnConnection: Array<[string, AIRequester]> = [
  ["the instance", "instance"],
  [
    "a person who has not connected their own AI",
    { userId: "user-without-connection" },
  ],
];

describe.each(requestersWithoutOwnConnection)(
  "AI provider layer routing for %s",
  (_label, requester) => {
    let fetchMock: Mock<typeof fetch>;

    beforeEach(() => {
      createMock.mockReset();
      loadAIConnectionMock.mockReset();
      loadAIConnectionMock.mockResolvedValue(null);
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

      await expect(complete(requester, "Message text")).rejects.toThrow(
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

      const text = await complete(requester, "Message text", {
        jsonMode: true,
      });

      expect(text).toBe("Reply text");
      expect(requestedUrls(fetchMock)).toEqual([]);
      expect(createMock).toHaveBeenCalledTimes(1);
    });

    it("rejects without any request when AI_PROVIDER is gemini but no Gemini key is set", async () => {
      vi.stubEnv("AI_PROVIDER", "gemini");
      vi.stubEnv("OPENAI_API_KEY", "test-openai-key");
      const { complete } = await loadProvider();

      await expect(complete(requester, "Message text")).rejects.toThrow(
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

        await expect(complete(requester, "Message text")).rejects.toThrow(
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

          await expect(complete(requester, "Message text")).rejects.toThrow(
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

          await expect(complete(requester, "Message text")).rejects.toThrow(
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

        await expect(complete(requester, "Message text")).rejects.toThrow(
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

          await expect(complete(requester, "Message text")).rejects.toThrow(
            "AI provider returned no text",
          );

          expect(requestedUrls(fetchMock)).toEqual([
            "http://localhost:11434/api/tags",
            "http://localhost:11434/api/generate",
          ]);
        },
      );
    });
  },
);

describe("who an AI call is for", () => {
  const PERSON_OPENAI_KEY = "fake-person-openai-key-0003";
  const PERSON_ANTHROPIC_KEY = "fake-person-anthropic-key-0004";
  let fetchMock: Mock<typeof fetch>;

  beforeEach(() => {
    createMock.mockReset();
    openAIClientOptions.length = 0;
    anthropicCreateMock.mockReset();
    anthropicClientOptions.length = 0;
    loadAIConnectionMock.mockReset();
    loadAIConnectionMock.mockResolvedValue(null);
    for (const name of AI_ENV_NAMES) {
      vi.stubEnv(name, undefined);
    }
    vi.stubEnv("AI_PROVIDER", "gemini");
    vi.stubEnv("GOOGLE_GENERATIVE_AI_API_KEY", "fake-server-gemini-key-7777");
    fetchMock = vi.fn<typeof fetch>(() =>
      Promise.reject(new Error("Requests are blocked in tests")),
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

  it("never looks anyone up for the instance", async () => {
    const { complete } = await loadProvider();

    await expect(complete("instance", "Message text")).rejects.toThrow();

    expect(loadAIConnectionMock).not.toHaveBeenCalled();
  });

  it("looks up the person the call is for", async () => {
    const { complete } = await loadProvider();

    await expect(
      complete({ userId: "user-1" }, "Message text"),
    ).rejects.toThrow();

    expect(loadAIConnectionMock).toHaveBeenCalledWith("user-1");
  });

  it("sends a person's call to their own OpenAI connection instead of the server's provider", async () => {
    loadAIConnectionMock.mockResolvedValue({
      provider: "openai",
      model: "gpt-4o-mini",
      apiKey: PERSON_OPENAI_KEY,
    });
    createMock.mockResolvedValue({
      choices: [{ message: { content: "Reply text" } }],
    });
    const { complete, generateCompletion } = await loadProvider();

    await expect(complete({ userId: "user-1" }, "Message text")).resolves.toBe(
      "Reply text",
    );
    await expect(
      generateCompletion({ userId: "user-1" }, "Message text"),
    ).resolves.toEqual({ text: "Reply text", provider: "openai" });

    expect(fetchMock).not.toHaveBeenCalled();
    expect(openAIClientOptions).toEqual([
      expect.objectContaining({ apiKey: PERSON_OPENAI_KEY }),
      expect.objectContaining({ apiKey: PERSON_OPENAI_KEY }),
    ]);
  });

  it("sends a person's call to their own Anthropic connection", async () => {
    loadAIConnectionMock.mockResolvedValue({
      provider: "anthropic",
      model: "claude-opus-5-5",
      apiKey: PERSON_ANTHROPIC_KEY,
    });
    anthropicCreateMock.mockResolvedValue({
      content: [{ type: "text", text: "Reply text" }],
      stop_reason: "end_turn",
      stop_details: null,
    });
    const { generateCompletion } = await loadProvider();

    await expect(
      generateCompletion({ userId: "user-1" }, "Message text"),
    ).resolves.toEqual({ text: "Reply text", provider: "anthropic" });

    expect(anthropicClientOptions).toEqual([
      expect.objectContaining({ apiKey: PERSON_ANTHROPIC_KEY }),
    ]);
    expect(anthropicCreateMock.mock.calls[0]?.[0]).toMatchObject({
      model: "claude-opus-5-5",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("does not fall back to the server's provider when the person's own provider fails", async () => {
    loadAIConnectionMock.mockResolvedValue({
      provider: "openai",
      model: "gpt-4o-mini",
      apiKey: PERSON_OPENAI_KEY,
    });
    const { AuthenticationError } = await import("openai");
    createMock.mockRejectedValue(
      new AuthenticationError(401, { message: "bad key" }, "401 bad key", {}),
    );
    const { complete } = await loadProvider();

    await expect(
      complete({ userId: "user-1" }, "Message text"),
    ).rejects.toMatchObject({
      name: "AIConnectionError",
      reason: "invalid_key",
    });

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("does not fall back to the server's provider when the person's saved connection cannot be read", async () => {
    const { AIConnectionError } = await import("../connection-errors");
    loadAIConnectionMock.mockRejectedValue(new AIConnectionError("unreadable"));
    const { complete } = await loadProvider();

    await expect(
      complete({ userId: "user-1" }, "Message text"),
    ).rejects.toMatchObject({ reason: "unreadable" });

    expect(fetchMock).not.toHaveBeenCalled();
    expect(createMock).not.toHaveBeenCalled();
  });

  it("names the person's own provider as the active one", async () => {
    loadAIConnectionMock.mockResolvedValue({
      provider: "anthropic",
      model: "claude-opus-5-5",
      apiKey: PERSON_ANTHROPIC_KEY,
    });
    const { getActiveProvider } = await loadProvider();

    await expect(getActiveProvider({ userId: "user-1" })).resolves.toBe(
      "anthropic",
    );
    await expect(getActiveProvider("instance")).resolves.toBe("gemini");
  });

  it("names the server's provider as the active one for a person with no connection", async () => {
    const { getActiveProvider } = await loadProvider();

    await expect(getActiveProvider({ userId: "user-1" })).resolves.toBe(
      "gemini",
    );
  });
});

describe("a person's own connection", () => {
  const PERSON_OPENAI_KEY = "fake-person-openai-key-0001";
  const PERSON_ANTHROPIC_KEY = "fake-person-anthropic-key-0005";
  const PERSON_GEMINI_KEY = "fake-person-gemini-key-0002";
  const SERVER_OPENAI_KEY = "fake-server-openai-key-9999";
  const SERVER_GEMINI_KEY = "fake-server-gemini-key-8888";
  let fetchMock: Mock<typeof fetch>;

  function requestedApiKeys(): Array<string | null> {
    return fetchMock.mock.calls.map(([input, init]) => {
      const headers = new Headers(
        input instanceof Request ? input.headers : init?.headers,
      );
      return headers.get("x-goog-api-key");
    });
  }

  beforeEach(() => {
    createMock.mockReset();
    openAIClientOptions.length = 0;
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

  it("builds the person's OpenAI client for OpenAI's own address, with nothing of the server owner's", async () => {
    createMock.mockResolvedValue({
      choices: [{ message: { content: "Reply text" } }],
    });
    const { completeWithConnection } = await loadProvider();

    await completeWithConnection(
      { provider: "openai", model: "gpt-4o-mini", apiKey: PERSON_OPENAI_KEY },
      "Message text",
    );

    expect(openAIClientOptions).toEqual([
      expect.objectContaining({
        apiKey: PERSON_OPENAI_KEY,
        baseURL: "https://api.openai.com/v1",
        organization: null,
        project: null,
      }),
    ]);
  });

  it("leaves retrying a person's OpenAI call to the app, not the OpenAI library as well", async () => {
    createMock.mockResolvedValue({
      choices: [{ message: { content: "Reply text" } }],
    });
    const { completeWithConnection } = await loadProvider();

    await completeWithConnection(
      { provider: "openai", model: "gpt-4o-mini", apiKey: PERSON_OPENAI_KEY },
      "Message text",
    );

    expect(openAIClientOptions).toEqual([
      expect.objectContaining({ maxRetries: 0 }),
    ]);
  });

  it("builds the person's Anthropic client for Anthropic's own address", async () => {
    anthropicCreateMock.mockResolvedValue({
      content: [{ type: "text", text: "Reply text" }],
      stop_reason: "end_turn",
      stop_details: null,
    });
    const { completeWithConnection } = await loadProvider();

    await completeWithConnection(
      {
        provider: "anthropic",
        model: "claude-opus-5-5",
        apiKey: PERSON_ANTHROPIC_KEY,
      },
      "Message text",
    );

    expect(anthropicClientOptions).toEqual([
      expect.objectContaining({
        apiKey: PERSON_ANTHROPIC_KEY,
        baseURL: "https://api.anthropic.com",
      }),
    ]);
  });

  it("sends to OpenAI with the person's key and model, not the server's key", async () => {
    vi.stubEnv("AI_PROVIDER", "openai");
    vi.stubEnv("OPENAI_API_KEY", SERVER_OPENAI_KEY);
    createMock.mockResolvedValue({
      choices: [{ message: { content: "Reply text" } }],
    });
    const { completeWithConnection } = await loadProvider();

    const result = await completeWithConnection(
      { provider: "openai", model: "gpt-4o-mini", apiKey: PERSON_OPENAI_KEY },
      "Message text",
      { jsonMode: true },
    );

    expect(result).toEqual({ text: "Reply text", provider: "openai" });
    expect(openAIClientOptions).toEqual([
      expect.objectContaining({ apiKey: PERSON_OPENAI_KEY }),
    ]);
    expect(JSON.stringify(openAIClientOptions)).not.toContain(
      SERVER_OPENAI_KEY,
    );
    expect(createMock).toHaveBeenCalledWith(
      expect.objectContaining({
        model: "gpt-4o-mini",
        temperature: 0.7,
        max_tokens: 2048,
        response_format: { type: "json_object" },
      }),
    );
  });

  it("sends to Gemini with the person's key and model, not the server's key", async () => {
    vi.stubEnv("AI_PROVIDER", "gemini");
    vi.stubEnv("GOOGLE_GENERATIVE_AI_API_KEY", SERVER_GEMINI_KEY);
    fetchMock.mockImplementation(() =>
      Promise.resolve(
        new Response(
          JSON.stringify({
            candidates: [
              {
                content: { role: "model", parts: [{ text: "Reply text" }] },
                finishReason: "STOP",
              },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      ),
    );
    const { completeWithConnection } = await loadProvider();

    const result = await completeWithConnection(
      {
        provider: "gemini",
        model: "gemini-2.5-flash",
        apiKey: PERSON_GEMINI_KEY,
      },
      "Message text",
    );

    expect(result).toEqual({ text: "Reply text", provider: "gemini" });
    expect(requestedUrls(fetchMock)).toEqual([
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent",
    ]);
    expect(requestedApiKeys()).toEqual([PERSON_GEMINI_KEY]);
  });

  it("turns an OpenAI rejection of the person's key into a plain message", async () => {
    const { completeWithConnection } = await loadProvider();
    const { AuthenticationError } = await import("openai");
    createMock.mockRejectedValue(
      new AuthenticationError(
        401,
        { message: `Incorrect API key provided: ${PERSON_OPENAI_KEY}` },
        `401 Incorrect API key provided: ${PERSON_OPENAI_KEY}`,
        {},
      ),
    );

    const failure = completeWithConnection(
      { provider: "openai", model: "gpt-4o-mini", apiKey: PERSON_OPENAI_KEY },
      "Message text",
    );

    await expect(failure).rejects.toMatchObject({ reason: "invalid_key" });
    await failure.catch((error: unknown) => {
      expect(String(error)).not.toContain(PERSON_OPENAI_KEY);
    });
    expect(createMock).toHaveBeenCalledTimes(1);
  });

  it("turns a Gemini rejection of the person's key into a plain message", async () => {
    fetchMock.mockImplementation(() =>
      Promise.resolve(
        new Response(
          JSON.stringify({
            error: {
              code: 400,
              message: `API key not valid: ${PERSON_GEMINI_KEY}`,
              status: "INVALID_ARGUMENT",
              details: [
                {
                  "@type": "type.googleapis.com/google.rpc.ErrorInfo",
                  reason: "API_KEY_INVALID",
                },
              ],
            },
          }),
          { status: 400, headers: { "Content-Type": "application/json" } },
        ),
      ),
    );
    const { completeWithConnection } = await loadProvider();

    const failure = completeWithConnection(
      {
        provider: "gemini",
        model: "gemini-2.5-flash",
        apiKey: PERSON_GEMINI_KEY,
      },
      "Message text",
    );

    await expect(failure).rejects.toMatchObject({ reason: "invalid_key" });
    await failure.catch((error: unknown) => {
      expect(String(error)).not.toContain(PERSON_GEMINI_KEY);
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("retries an OpenAI rate limit on the person's key before giving a plain message", async () => {
    vi.useFakeTimers();
    try {
      const { completeWithConnection } = await loadProvider();
      const { RateLimitError } = await import("openai");
      createMock.mockRejectedValue(
        new RateLimitError(429, { message: "slow down" }, "429 slow down", {}),
      );

      const failure = completeWithConnection(
        { provider: "openai", model: "gpt-4o-mini", apiKey: PERSON_OPENAI_KEY },
        "Message text",
      );
      const settled = expect(failure).rejects.toMatchObject({
        reason: "rate_limited",
      });
      await vi.runAllTimersAsync();
      await settled;

      expect(createMock).toHaveBeenCalledTimes(3);
    } finally {
      vi.useRealTimers();
    }
  });

  it("rejects an empty reply from the person's provider as a plain connection failure", async () => {
    createMock.mockResolvedValue({ choices: [{ message: { content: " " } }] });
    const { completeWithConnection } = await loadProvider();

    await expect(
      completeWithConnection(
        { provider: "openai", model: "gpt-4o-mini", apiKey: PERSON_OPENAI_KEY },
        "Message text",
      ),
    ).rejects.toMatchObject({
      name: "AIConnectionError",
      reason: "empty_reply",
      message: "The AI sent back an empty answer. Try again.",
    });
  });
});
