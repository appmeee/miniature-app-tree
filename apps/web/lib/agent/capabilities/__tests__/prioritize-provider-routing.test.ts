import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import type { AgentEvent } from "../../core/types";
import { buildAgentContext, requestedUrls, stubFetch } from "./ai-provider-env";

const { createMock, findConnectionMock } = vi.hoisted(() => ({
  createMock: vi.fn(),
  findConnectionMock: vi.fn(async () => null),
}));

vi.mock("openai", () => ({
  default: class {
    chat = { completions: { create: createMock } };
  },
}));

vi.mock("@/lib/db/prisma", () => ({
  prisma: { aiConnection: { findUnique: findConnectionMock } },
}));

import { prioritizeCapability } from "../prioritize";

const ambiguousContent = "Could you send the quarterly numbers when you can?";

function buildEvent(content: string): AgentEvent {
  return {
    id: "msg-1",
    type: "scheduled",
    source: {
      platform: "GMAIL",
      channelId: "channel-1",
      conversationId: "thread-1",
    },
    payload: {
      messageId: "msg-1",
      content,
      sender: {
        id: "dana@example.com",
        name: "dana",
        email: "dana@example.com",
      },
      timestamp: new Date("2026-01-15T09:00:00Z"),
    },
    userId: "user-1",
  };
}

describe("PrioritizeCapability with AI_PROVIDER=openai", () => {
  let fetchMock: ReturnType<typeof stubFetch>;

  beforeEach(() => {
    createMock.mockReset();
    fetchMock = stubFetch();
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubEnv("AI_PROVIDER", "openai");
    vi.stubEnv("OPENAI_API_KEY", "test-openai-key");
    vi.stubEnv("GOOGLE_GENERATIVE_AI_API_KEY", "test-google-key");
    vi.stubEnv("GOOGLE_AI_API_KEY", "test-google-key");
    vi.stubEnv("OLLAMA_BASE_URL", undefined);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("looks for the AI connection of the person the message belongs to", async () => {
    createMock.mockResolvedValue({
      choices: [{ message: { content: JSON.stringify({ score: 80 }) } }],
    });

    await prioritizeCapability.execute(
      { event: buildEvent(ambiguousContent) },
      buildAgentContext(),
    );

    expect(findConnectionMock).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: "user-1" } }),
    );
  });

  it("sends the message to OpenAI only and nothing to a Google host", async () => {
    createMock.mockResolvedValue({
      choices: [
        {
          message: {
            content: JSON.stringify({
              priority: "HIGH",
              score: 80,
              urgencyIndicators: [],
              reasoning: "Sender is waiting on the quarterly numbers",
            }),
          },
        },
      ],
    });

    const result = await prioritizeCapability.execute(
      { event: buildEvent(ambiguousContent) },
      buildAgentContext(),
    );

    expect(requestedUrls(fetchMock)).toEqual([]);
    expect(createMock).toHaveBeenCalledTimes(1);
    expect(createMock).toHaveBeenCalledWith(
      expect.objectContaining({
        messages: [
          {
            role: "user",
            content: expect.stringContaining(`Message:\n"${ambiguousContent}"`),
          },
        ],
        temperature: 0.3,
        max_tokens: 1024,
        response_format: { type: "json_object" },
      }),
    );
    expect(result.score).toBe(80);
  });
});
