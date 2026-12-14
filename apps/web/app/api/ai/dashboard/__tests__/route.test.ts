import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import type { Mock, MockInstance } from "vitest";
import { NextRequest } from "next/server";
import type { complete } from "@/lib/ai/provider";

const { authMock, completeMock } = vi.hoisted(() => ({
  authMock: vi.fn(),
  completeMock: vi.fn<typeof complete>(),
}));

vi.mock("@/auth", () => ({ auth: authMock }));
vi.mock("@/lib/ai/provider", () => ({ complete: completeMock }));

import { POST } from "../route";

const AI_ENV_NAMES = [
  "AI_PROVIDER",
  "GOOGLE_GENERATIVE_AI_API_KEY",
  "GOOGLE_AI_API_KEY",
  "OPENAI_API_KEY",
  "OLLAMA_BASE_URL",
];

const messages = [
  { id: "m1", content: "Quarterly budget review is due Friday", priority: 1 },
  { id: "m2", content: "Lunch on Thursday?", priority: 3 },
  { id: "m3", content: "Weekly newsletter", priority: 5 },
];

const query = "Show my inbox as a kanban board";

function createRequest(): NextRequest {
  return new NextRequest("http://localhost/api/ai/dashboard", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ query, messages }),
  });
}

function stubNoAIProvider(): void {
  for (const name of AI_ENV_NAMES) {
    vi.stubEnv(name, undefined);
  }
}

describe("POST /api/ai/dashboard AI routing", () => {
  let fetchMock: Mock<typeof fetch>;
  let consoleErrorSpy: MockInstance<typeof console.error>;

  beforeEach(() => {
    completeMock.mockReset();
    authMock.mockReset();
    authMock.mockResolvedValue({ user: { id: "user-1" } });
    fetchMock = vi.fn<typeof fetch>(() =>
      Promise.reject(new Error("Network access is disabled in tests")),
    );
    vi.stubGlobal("fetch", fetchMock);
    consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("builds the dashboard through the provider layer when a provider is configured", async () => {
    stubNoAIProvider();
    vi.stubEnv("AI_PROVIDER", "openai");
    vi.stubEnv("OPENAI_API_KEY", "test-openai-key");
    completeMock.mockResolvedValue(
      JSON.stringify({
        type: "kanban",
        title: "Inbox board",
        description: "Messages by urgency",
        data: {
          columns: [{ id: "c1", title: "Urgent", messageIds: ["m1"] }],
          messages: [],
        },
      }),
    );

    const response = await POST(createRequest());
    const body = await response.json();

    expect(completeMock).toHaveBeenCalledTimes(1);
    expect(completeMock).toHaveBeenCalledWith(
      { userId: "user-1" },
      expect.stringContaining(
        'Message Context: [{"id":"m1","content":"Quarterly budget review is due Friday","priority":1},{"id":"m2","content":"Lunch on Thursday?","priority":3},{"id":"m3","content":"Weekly newsletter","priority":5}]',
      ),
    );
    expect(fetchMock).not.toHaveBeenCalled();
    expect(response.status).toBe(200);
    expect(body.config).toEqual({
      type: "kanban",
      title: "Inbox board",
      description: "Messages by urgency",
      data: {
        columns: [{ id: "c1", title: "Urgent", messageIds: ["m1"] }],
        messages,
      },
    });
  });

  it("returns the heuristic dashboard and sends nothing when no provider is configured", async () => {
    stubNoAIProvider();
    completeMock.mockRejectedValue(new Error("OpenAI not configured"));

    const response = await POST(createRequest());
    const body = await response.json();

    expect(fetchMock).not.toHaveBeenCalled();
    expect(completeMock).toHaveBeenCalledTimes(1);
    expect(response.status).toBe(200);
    expect(body.config).toEqual({
      type: "kanban",
      title: "Priority Kanban",
      description: "Visualizing 3 messages by urgency level.",
      data: {
        columns: [
          { id: "todo", title: "To Do (Urgent)", messageIds: ["m1"] },
          { id: "progress", title: "In Review", messageIds: ["m2"] },
          { id: "done", title: "Done / Low Priority", messageIds: ["m3"] },
        ],
        messages,
      },
    });
  });

  it("logs the fallback without naming a provider", async () => {
    stubNoAIProvider();
    const failure = new Error("OpenAI not configured");
    completeMock.mockRejectedValue(failure);

    await POST(createRequest());

    expect(consoleErrorSpy).toHaveBeenCalledWith(
      "AI generation failed, falling back to heuristic:",
      failure,
    );
  });
});
