import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import type { Mock } from "vitest";
import {
  APIConnectionTimeoutError as AnthropicTimeoutError,
  AuthenticationError as AnthropicAuthenticationError,
  OverloadedError,
} from "@anthropic-ai/sdk";
import {
  APIConnectionTimeoutError as OpenAITimeoutError,
  AuthenticationError as OpenAIAuthenticationError,
  RateLimitError as OpenAIRateLimitError,
} from "openai";

interface AnthropicCheckParams {
  model: string;
  max_tokens: number;
  messages: Array<{ role: string; content: string }>;
}

interface OpenAICheckParams {
  model: string;
  max_tokens: number;
  messages: Array<{ role: string; content: string }>;
}

const {
  anthropicCreate,
  anthropicClientOptions,
  openAICreate,
  openAIClientOptions,
} = vi.hoisted(() => {
  const anthropicClientOptions: Array<{ apiKey?: string }> = [];
  const openAIClientOptions: Array<{ apiKey?: string }> = [];
  return {
    anthropicCreate: vi.fn<(params: AnthropicCheckParams) => Promise<object>>(),
    anthropicClientOptions,
    openAICreate: vi.fn<(params: OpenAICheckParams) => Promise<object>>(),
    openAIClientOptions,
  };
});

vi.mock("@anthropic-ai/sdk", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@anthropic-ai/sdk")>()),
  default: class {
    messages = { create: anthropicCreate };
    constructor(options: { apiKey?: string }) {
      anthropicClientOptions.push(options);
    }
  },
}));

vi.mock("openai", async (importOriginal) => ({
  ...(await importOriginal<typeof import("openai")>()),
  default: class {
    chat = { completions: { create: openAICreate } };
    constructor(options: { apiKey?: string }) {
      openAIClientOptions.push(options);
    }
  },
}));

import { checkAIConnection } from "../connection-check";

const ANTHROPIC_KEY = "fake-anthropic-check-key-1a2b";
const OPENAI_KEY = "fake-openai-check-key-3c4d";
const GEMINI_KEY = "fake-gemini-check-key-5e6f";

const anthropicErrorBody = {
  type: "error",
  error: { type: "authentication_error", message: "invalid x-api-key" },
};

function geminiResponse(status: number, body: object): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

async function rejectionOf(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
  } catch (error) {
    return error;
  }
  throw new Error("Expected the check to fail");
}

describe("checkAIConnection", () => {
  let fetchMock: Mock<typeof fetch>;

  beforeEach(() => {
    anthropicCreate.mockReset();
    openAICreate.mockReset();
    anthropicClientOptions.length = 0;
    openAIClientOptions.length = 0;
    fetchMock = vi.fn<typeof fetch>(() =>
      Promise.reject(new Error("Network access is disabled in tests")),
    );
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe("Anthropic", () => {
    it("asks for a one-token reply with the key and model given", async () => {
      anthropicCreate.mockResolvedValue({ content: [] });

      await checkAIConnection({
        provider: "anthropic",
        model: "claude-haiku-5-5",
        apiKey: ANTHROPIC_KEY,
      });

      expect(anthropicClientOptions).toEqual([
        expect.objectContaining({ apiKey: ANTHROPIC_KEY }),
      ]);
      expect(anthropicCreate).toHaveBeenCalledTimes(1);
      expect(anthropicCreate).toHaveBeenCalledWith({
        model: "claude-haiku-5-5",
        max_tokens: 1,
        messages: [{ role: "user", content: "ping" }],
      });
    });

    it("checks the key against Anthropic's own address", async () => {
      anthropicCreate.mockResolvedValue({ content: [] });

      await checkAIConnection({
        provider: "anthropic",
        model: "claude-haiku-5-5",
        apiKey: ANTHROPIC_KEY,
      });

      expect(anthropicClientOptions).toEqual([
        expect.objectContaining({
          apiKey: ANTHROPIC_KEY,
          baseURL: "https://api.anthropic.com",
        }),
      ]);
    });

    it("gives up after 15 seconds without retrying", async () => {
      anthropicCreate.mockResolvedValue({ content: [] });

      await checkAIConnection({
        provider: "anthropic",
        model: "claude-haiku-5-5",
        apiKey: ANTHROPIC_KEY,
      });

      expect(anthropicClientOptions).toEqual([
        expect.objectContaining({ timeout: 15_000, maxRetries: 0 }),
      ]);
    });

    it("says the provider could not be reached when Anthropic times out", async () => {
      anthropicCreate.mockRejectedValue(new AnthropicTimeoutError());

      await expect(
        checkAIConnection({
          provider: "anthropic",
          model: "claude-opus-5-5",
          apiKey: ANTHROPIC_KEY,
        }),
      ).rejects.toMatchObject({ reason: "unreachable" });
    });

    it("says the key was not accepted when Anthropic rejects it", async () => {
      anthropicCreate.mockRejectedValue(
        new AnthropicAuthenticationError(
          401,
          anthropicErrorBody,
          `401 ${ANTHROPIC_KEY}`,
          new Headers(),
        ),
      );

      const error = await rejectionOf(
        checkAIConnection({
          provider: "anthropic",
          model: "claude-opus-5-5",
          apiKey: ANTHROPIC_KEY,
        }),
      );

      expect(error).toMatchObject({
        name: "AIConnectionError",
        reason: "invalid_key",
      });
      expect(String(error)).not.toContain(ANTHROPIC_KEY);
    });

    it("says the provider is having trouble when Anthropic is overloaded", async () => {
      anthropicCreate.mockRejectedValue(
        new OverloadedError(
          529,
          { type: "error", error: { type: "overloaded_error" } },
          "529 overloaded",
          new Headers(),
        ),
      );

      await expect(
        checkAIConnection({
          provider: "anthropic",
          model: "claude-opus-5-5",
          apiKey: ANTHROPIC_KEY,
        }),
      ).rejects.toMatchObject({ reason: "provider_unavailable" });
    });
  });

  describe("OpenAI", () => {
    it("asks for a one-token reply with the key and model given", async () => {
      openAICreate.mockResolvedValue({ choices: [] });

      await checkAIConnection({
        provider: "openai",
        model: "gpt-4o-mini",
        apiKey: OPENAI_KEY,
      });

      expect(openAIClientOptions).toEqual([
        expect.objectContaining({ apiKey: OPENAI_KEY }),
      ]);
      expect(openAICreate).toHaveBeenCalledWith({
        model: "gpt-4o-mini",
        max_tokens: 1,
        messages: [{ role: "user", content: "ping" }],
      });
    });

    it("checks the key against OpenAI's own address, with nothing of the server owner's", async () => {
      openAICreate.mockResolvedValue({ choices: [] });

      await checkAIConnection({
        provider: "openai",
        model: "gpt-4o-mini",
        apiKey: OPENAI_KEY,
      });

      expect(openAIClientOptions).toEqual([
        expect.objectContaining({
          apiKey: OPENAI_KEY,
          baseURL: "https://api.openai.com/v1",
          organization: null,
          project: null,
        }),
      ]);
    });

    it("gives up after 15 seconds without retrying", async () => {
      openAICreate.mockResolvedValue({ choices: [] });

      await checkAIConnection({
        provider: "openai",
        model: "gpt-4o-mini",
        apiKey: OPENAI_KEY,
      });

      expect(openAIClientOptions).toEqual([
        expect.objectContaining({ timeout: 15_000, maxRetries: 0 }),
      ]);
    });

    it("says the provider could not be reached when OpenAI times out", async () => {
      openAICreate.mockRejectedValue(new OpenAITimeoutError());

      await expect(
        checkAIConnection({
          provider: "openai",
          model: "gpt-4o-mini",
          apiKey: OPENAI_KEY,
        }),
      ).rejects.toMatchObject({ reason: "unreachable" });
    });

    it("says the key was not accepted when OpenAI rejects it", async () => {
      openAICreate.mockRejectedValue(
        new OpenAIAuthenticationError(
          401,
          { message: `Incorrect API key provided: ${OPENAI_KEY}` },
          `401 Incorrect API key provided: ${OPENAI_KEY}`,
          {},
        ),
      );

      const error = await rejectionOf(
        checkAIConnection({
          provider: "openai",
          model: "gpt-4o-mini",
          apiKey: OPENAI_KEY,
        }),
      );

      expect(error).toMatchObject({ reason: "invalid_key" });
      expect(String(error)).not.toContain(OPENAI_KEY);
    });

    it("points to the account rather than a pause when the key has used up its quota", async () => {
      openAICreate.mockRejectedValue(
        new OpenAIRateLimitError(
          429,
          {
            message: "You exceeded your current quota",
            type: "insufficient_quota",
            code: "insufficient_quota",
          },
          "429 You exceeded your current quota",
          {},
        ),
      );

      await expect(
        checkAIConnection({
          provider: "openai",
          model: "gpt-4o-mini",
          apiKey: OPENAI_KEY,
        }),
      ).rejects.toMatchObject({ reason: "rejected" });
    });

    it("tries once and reports a rate limit rather than waiting it out", async () => {
      openAICreate.mockRejectedValue(
        new OpenAIRateLimitError(429, { message: "slow" }, "429 slow", {}),
      );

      await expect(
        checkAIConnection({
          provider: "openai",
          model: "gpt-4o-mini",
          apiKey: OPENAI_KEY,
        }),
      ).rejects.toMatchObject({ reason: "rate_limited" });
      expect(openAICreate).toHaveBeenCalledTimes(1);
    });
  });

  describe("Gemini", () => {
    it("asks for a one-token reply, sending the key in a header and not the address", async () => {
      fetchMock.mockResolvedValue(
        geminiResponse(200, {
          candidates: [
            {
              content: { role: "model", parts: [{ text: "p" }] },
              finishReason: "MAX_TOKENS",
            },
          ],
        }),
      );

      await checkAIConnection({
        provider: "gemini",
        model: "gemini-2.5-flash",
        apiKey: GEMINI_KEY,
      });

      expect(fetchMock).toHaveBeenCalledTimes(1);
      const [input, init] = fetchMock.mock.calls[0] ?? [];
      expect(String(input)).toBe(
        "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent",
      );
      expect(new Headers(init?.headers).get("x-goog-api-key")).toBe(GEMINI_KEY);
      expect(JSON.parse(String(init?.body))).toMatchObject({
        contents: [{ role: "user", parts: [{ text: "ping" }] }],
        generationConfig: { maxOutputTokens: 1 },
      });
    });

    it("gives up after 15 seconds and says Google could not be reached", async () => {
      vi.useFakeTimers();
      try {
        fetchMock.mockImplementation(
          (_input, init) =>
            new Promise<Response>((_resolve, reject) => {
              init?.signal?.addEventListener("abort", () =>
                reject(
                  new DOMException("The operation was aborted.", "AbortError"),
                ),
              );
            }),
        );
        const outcome = checkAIConnection({
          provider: "gemini",
          model: "gemini-2.5-flash",
          apiKey: GEMINI_KEY,
        }).then(
          () => "passed",
          (error: unknown) => error,
        );
        const settledBy = () =>
          Promise.race([outcome, Promise.resolve("still waiting")]);

        await vi.advanceTimersByTimeAsync(14_999);
        await expect(settledBy()).resolves.toBe("still waiting");

        await vi.advanceTimersByTimeAsync(1);
        await expect(settledBy()).resolves.toMatchObject({
          name: "AIConnectionError",
          reason: "unreachable",
        });
      } finally {
        vi.useRealTimers();
      }
    });

    it("says the key was not accepted when Google marks it invalid", async () => {
      fetchMock.mockResolvedValue(
        geminiResponse(400, {
          error: {
            code: 400,
            message: `API key not valid: ${GEMINI_KEY}`,
            status: "INVALID_ARGUMENT",
            details: [
              {
                "@type": "type.googleapis.com/google.rpc.ErrorInfo",
                reason: "API_KEY_INVALID",
              },
            ],
          },
        }),
      );

      const error = await rejectionOf(
        checkAIConnection({
          provider: "gemini",
          model: "gemini-2.5-flash",
          apiKey: GEMINI_KEY,
        }),
      );

      expect(error).toMatchObject({ reason: "invalid_key" });
      expect(String(error)).not.toContain(GEMINI_KEY);
    });

    it("says the provider could not be reached when the network fails", async () => {
      await expect(
        checkAIConnection({
          provider: "gemini",
          model: "gemini-2.5-flash",
          apiKey: GEMINI_KEY,
        }),
      ).rejects.toMatchObject({ reason: "unreachable" });
    });
  });
});
