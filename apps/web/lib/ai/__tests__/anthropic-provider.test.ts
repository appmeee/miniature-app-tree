import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  APIConnectionError,
  AuthenticationError,
  NotFoundError,
  RateLimitError,
} from "@anthropic-ai/sdk";

interface CreateParams {
  model: string;
  max_tokens: number;
  messages: Array<{ role: string; content: string }>;
  system?: string;
  temperature?: number;
  betas?: string[];
  fallbacks?: string;
}

type ReplyBlock =
  | { type: "text"; text: string }
  | { type: "thinking"; thinking: string; signature: string };

interface FakeReply {
  content: ReplyBlock[];
  stop_reason: string | null;
  stop_details: { type: string; category: string; explanation: string } | null;
}

const { createMock, clientOptions } = vi.hoisted(() => {
  const clientOptions: Array<{ apiKey?: string }> = [];
  return {
    createMock: vi.fn<(params: CreateParams) => Promise<FakeReply>>(),
    clientOptions,
  };
});

vi.mock("@anthropic-ai/sdk", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@anthropic-ai/sdk")>();
  class FakeAnthropic {
    beta = { messages: { create: createMock } };
    constructor(options: { apiKey?: string }) {
      clientOptions.push(options);
    }
  }
  return { ...actual, default: FakeAnthropic };
});

import { generateWithAnthropic } from "../anthropic-provider";
import { AIConnectionError } from "../connection-errors";

const FAKE_KEY = "fake-anthropic-key-for-provider-tests-1a2b";

function reply(overrides: Partial<FakeReply>): FakeReply {
  return {
    content: [],
    stop_reason: "end_turn",
    stop_details: null,
    ...overrides,
  };
}

function textBlock(text: string): ReplyBlock {
  return { type: "text", text };
}

const errorBody = {
  type: "error",
  error: { type: "error", message: `echoes ${FAKE_KEY}` },
};

describe("generateWithAnthropic", () => {
  beforeEach(() => {
    createMock.mockReset();
    clientOptions.length = 0;
  });

  it("returns the reply text, using the person's key and model", async () => {
    createMock.mockResolvedValue(
      reply({ content: [textBlock("Hello "), textBlock("there")] }),
    );

    const text = await generateWithAnthropic(
      { apiKey: FAKE_KEY, model: "claude-sonnet-5-5" },
      "Message text",
    );

    expect(text).toBe("Hello there");
    expect(clientOptions).toEqual([
      expect.objectContaining({ apiKey: FAKE_KEY }),
    ]);
    expect(createMock).toHaveBeenCalledTimes(1);
    expect(createMock.mock.calls[0]?.[0]).toMatchObject({
      model: "claude-sonnet-5-5",
      messages: [{ role: "user", content: "Message text" }],
    });
  });

  it("reads only the text blocks of a reply that also carries thinking", async () => {
    createMock.mockResolvedValue(
      reply({
        content: [
          { type: "thinking", thinking: "", signature: "sig" },
          textBlock("Answer"),
        ],
      }),
    );

    await expect(
      generateWithAnthropic(
        { apiKey: FAKE_KEY, model: "claude-opus-5-5" },
        "Message text",
      ),
    ).resolves.toBe("Answer");
  });

  it("drops temperature, leaves thinking and effort to the model, and leaves room for thinking in max_tokens", async () => {
    createMock.mockResolvedValue(reply({ content: [textBlock("Reply")] }));

    await generateWithAnthropic(
      { apiKey: FAKE_KEY, model: "claude-opus-5-5" },
      "Message text",
      { temperature: 0.2, maxTokens: 2048 },
    );

    const params = createMock.mock.calls[0]?.[0];
    expect(params).toBeDefined();
    expect(params).not.toHaveProperty("temperature");
    expect(params).not.toHaveProperty("thinking");
    expect(params).not.toHaveProperty("output_config");
    expect(params?.max_tokens).toBe(16000);
  });

  it("keeps a caller's larger max_tokens", async () => {
    createMock.mockResolvedValue(reply({ content: [textBlock("Reply")] }));

    await generateWithAnthropic(
      { apiKey: FAKE_KEY, model: "claude-opus-5-5" },
      "Message text",
      { maxTokens: 20000 },
    );

    expect(createMock.mock.calls[0]?.[0]?.max_tokens).toBe(20000);
  });

  it("asks for JSON in a system instruction when JSON is wanted", async () => {
    createMock.mockResolvedValue(reply({ content: [textBlock("{}")] }));

    await generateWithAnthropic(
      { apiKey: FAKE_KEY, model: "claude-opus-5-5" },
      "Message text",
      { jsonMode: true },
    );

    expect(createMock.mock.calls[0]?.[0]?.system).toMatch(/JSON/);
  });

  it("sends no system instruction when JSON is not wanted", async () => {
    createMock.mockResolvedValue(reply({ content: [textBlock("Reply")] }));

    await generateWithAnthropic(
      { apiKey: FAKE_KEY, model: "claude-opus-5-5" },
      "Message text",
    );

    expect(createMock.mock.calls[0]?.[0]).not.toHaveProperty("system");
  });

  it.each(["claude-opus-5-5", "claude-sonnet-5-5"])(
    "asks for the server-side refusal fallback on %s",
    async (model) => {
      createMock.mockResolvedValue(reply({ content: [textBlock("Reply")] }));

      await generateWithAnthropic({ apiKey: FAKE_KEY, model }, "Message text");

      expect(createMock.mock.calls[0]?.[0]).toMatchObject({
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
      });
    },
  );

  it("sends no fallback on Haiku, which has none", async () => {
    createMock.mockResolvedValue(reply({ content: [textBlock("Reply")] }));

    await generateWithAnthropic(
      { apiKey: FAKE_KEY, model: "claude-haiku-5-5" },
      "Message text",
    );

    const params = createMock.mock.calls[0]?.[0];
    expect(params).not.toHaveProperty("fallbacks");
    expect(params).not.toHaveProperty("betas");
  });

  it.each([
    ["no text blocks", []],
    ["whitespace only", [textBlock("  \n ")]],
  ])(
    "rejects an empty reply with %s as a plain connection failure",
    async (_label, content) => {
      createMock.mockResolvedValue(reply({ content }));

      await expect(
        generateWithAnthropic(
          { apiKey: FAKE_KEY, model: "claude-opus-5-5" },
          "Message text",
        ),
      ).rejects.toMatchObject({
        name: "AIConnectionError",
        reason: "empty_reply",
        message: "The AI sent back an empty answer. Try again.",
      });
    },
  );

  it("rejects a refusal with a plain message, even when it carries text", async () => {
    createMock.mockResolvedValue(
      reply({
        content: [textBlock("Partial")],
        stop_reason: "refusal",
        stop_details: {
          type: "refusal",
          category: "cyber",
          explanation: "Declined",
        },
      }),
    );

    const failure = generateWithAnthropic(
      { apiKey: FAKE_KEY, model: "claude-opus-5-5" },
      "Message text",
    );

    await expect(failure).rejects.toBeInstanceOf(AIConnectionError);
    await expect(failure).rejects.toMatchObject({ reason: "refused" });
  });

  it.each([
    [
      "an authentication error",
      () =>
        new AuthenticationError(
          401,
          errorBody,
          `401 ${FAKE_KEY}`,
          new Headers(),
        ),
      "invalid_key",
    ],
    [
      "a rate limit",
      () =>
        new RateLimitError(429, errorBody, `429 ${FAKE_KEY}`, new Headers()),
      "rate_limited",
    ],
    [
      "a model the key cannot use",
      () => new NotFoundError(404, errorBody, `404 ${FAKE_KEY}`, new Headers()),
      "no_model_access",
    ],
    [
      "an unreachable provider",
      () => new APIConnectionError({ message: `cannot connect ${FAKE_KEY}` }),
      "unreachable",
    ],
  ])(
    "maps %s to a plain message that never repeats the provider's text",
    async (_label, makeError, reason) => {
      createMock.mockRejectedValue(makeError());

      const failure = generateWithAnthropic(
        { apiKey: FAKE_KEY, model: "claude-opus-5-5" },
        "Message text",
      );

      await expect(failure).rejects.toBeInstanceOf(AIConnectionError);
      await expect(failure).rejects.toMatchObject({ reason });
      await failure.catch((error: unknown) => {
        expect(String(error)).not.toContain(FAKE_KEY);
        expect(JSON.stringify(error)).not.toContain(FAKE_KEY);
        expect(error).not.toHaveProperty("cause");
      });
    },
  );
});
