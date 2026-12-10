import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/auth", () => ({
  auth: vi.fn(),
}));

vi.mock("@/lib/ai/provider", () => ({
  complete: vi.fn(),
}));

import { POST } from "../route";
import { auth } from "@/auth";
import { complete } from "@/lib/ai/provider";

const mockAuth = auth as ReturnType<typeof vi.fn>;
const mockComplete = complete as ReturnType<typeof vi.fn>;

function createRequest(body: unknown): NextRequest {
  return new NextRequest("http://localhost:3000/api/ai/briefing", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

const validPayload = {
  messages: [
    {
      id: "msg-1",
      platform: "gmail",
      from: "Alice",
      subject: "Project deadline",
      preview: "The deadline is tomorrow",
      timestamp: "2024-01-15T10:00:00Z",
    },
    {
      id: "msg-2",
      platform: "discord",
      from: "Bob",
      preview: "Check out this link",
      timestamp: "2024-01-15T09:30:00Z",
    },
    {
      id: "msg-3",
      platform: "slack",
      from: "Carol",
      preview: "Meeting notes attached",
      timestamp: "2024-01-15T09:00:00Z",
    },
  ],
};

describe("POST /api/ai/briefing", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 401 when not authenticated", async () => {
    mockAuth.mockResolvedValue(null);

    const response = await POST(createRequest(validPayload));
    const body = await response.json();

    expect(response.status).toBe(401);
    expect(body).toEqual({ error: "Unauthorized" });
  });

  it("returns 401 when session has no user id", async () => {
    mockAuth.mockResolvedValue({ user: {} });

    const response = await POST(createRequest(validPayload));
    const body = await response.json();

    expect(response.status).toBe(401);
    expect(body).toEqual({ error: "Unauthorized" });
  });

  it("returns briefing data from AI response", async () => {
    mockAuth.mockResolvedValue({ user: { id: "user-1" } });
    mockComplete.mockResolvedValue(
      JSON.stringify({
        greeting: "You have 3 unread messages",
        items: [
          { index: 1, summary: "Alice needs deadline confirmation", priority: "action_required" },
          { index: 2, summary: "Bob shared a link", priority: "fyi" },
          { index: 3, summary: "Carol posted meeting notes", priority: "important" },
        ],
        actionCount: 1,
      }),
    );

    const response = await POST(createRequest(validPayload));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.greeting).toBe("You have 3 unread messages");
    expect(body.items).toHaveLength(3);
    expect(body.items[0]).toEqual({
      messageId: "msg-1",
      summary: "Alice needs deadline confirmation",
      priority: "action_required",
    });
    expect(body.actionCount).toBe(1);
  });

  it("handles AI response wrapped in markdown code blocks", async () => {
    mockAuth.mockResolvedValue({ user: { id: "user-1" } });
    mockComplete.mockResolvedValue(
      '```json\n{"greeting":"Hello","items":[{"index":1,"summary":"Test","priority":"fyi"}],"actionCount":0}\n```',
    );

    const response = await POST(createRequest(validPayload));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.greeting).toBe("Hello");
    expect(body.items).toHaveLength(1);
  });

  it("maps message indices to message IDs correctly", async () => {
    mockAuth.mockResolvedValue({ user: { id: "user-1" } });
    mockComplete.mockResolvedValue(
      JSON.stringify({
        greeting: "Test",
        items: [
          { index: 2, summary: "Bob's message", priority: "important" },
          { index: 3, summary: "Carol's message", priority: "fyi" },
        ],
        actionCount: 0,
      }),
    );

    const response = await POST(createRequest(validPayload));
    const body = await response.json();

    expect(body.items[0].messageId).toBe("msg-2");
    expect(body.items[1].messageId).toBe("msg-3");
  });

  it("filters out items with invalid indices", async () => {
    mockAuth.mockResolvedValue({ user: { id: "user-1" } });
    mockComplete.mockResolvedValue(
      JSON.stringify({
        greeting: "Test",
        items: [
          { index: 1, summary: "Valid", priority: "fyi" },
          { index: 99, summary: "Invalid index", priority: "fyi" },
          { index: 0, summary: "Zero index", priority: "fyi" },
        ],
        actionCount: 0,
      }),
    );

    const response = await POST(createRequest(validPayload));
    const body = await response.json();

    expect(body.items).toHaveLength(1);
    expect(body.items[0].messageId).toBe("msg-1");
  });

  it("returns 500 for invalid payload (empty messages)", async () => {
    mockAuth.mockResolvedValue({ user: { id: "user-1" } });
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});

    const response = await POST(createRequest({ messages: [] }));
    const body = await response.json();

    expect(response.status).toBe(500);
    expect(body.error).toBe("Briefing generation failed");
    spy.mockRestore();
  });

  it("returns 500 when AI provider fails", async () => {
    mockAuth.mockResolvedValue({ user: { id: "user-1" } });
    mockComplete.mockRejectedValue(new Error("AI provider unavailable"));

    const response = await POST(createRequest(validPayload));
    const body = await response.json();

    expect(response.status).toBe(500);
    expect(body.error).toBe("Briefing generation failed");
  });

  it("returns 500 when AI response is unparseable", async () => {
    mockAuth.mockResolvedValue({ user: { id: "user-1" } });
    mockComplete.mockResolvedValue("I'm sorry, I can't do that.");

    const response = await POST(createRequest(validPayload));
    const body = await response.json();

    expect(response.status).toBe(500);
    expect(body.error).toBe("Failed to parse AI response");
  });

  it("provides fallback greeting when AI omits it", async () => {
    mockAuth.mockResolvedValue({ user: { id: "user-1" } });
    mockComplete.mockResolvedValue(
      JSON.stringify({
        items: [{ index: 1, summary: "Test", priority: "fyi" }],
        actionCount: 0,
      }),
    );

    const response = await POST(createRequest(validPayload));
    const body = await response.json();

    expect(body.greeting).toBe("You have 3 unread messages");
  });

  it("calculates actionCount from items when AI omits it", async () => {
    mockAuth.mockResolvedValue({ user: { id: "user-1" } });
    mockComplete.mockResolvedValue(
      JSON.stringify({
        greeting: "Test",
        items: [
          { index: 1, summary: "Urgent", priority: "action_required" },
          { index: 2, summary: "Normal", priority: "fyi" },
          { index: 3, summary: "Also urgent", priority: "action_required" },
        ],
      }),
    );

    const response = await POST(createRequest(validPayload));
    const body = await response.json();

    expect(body.actionCount).toBe(2);
  });

  it("calls AI provider with correct prompt structure", async () => {
    mockAuth.mockResolvedValue({ user: { id: "user-1" } });
    mockComplete.mockResolvedValue(
      JSON.stringify({
        greeting: "Test",
        items: [],
        actionCount: 0,
      }),
    );

    await POST(createRequest(validPayload));

    expect(mockComplete).toHaveBeenCalledTimes(1);
    const [requester, prompt] = mockComplete.mock.calls[0];
    expect(requester).toEqual({ userId: "user-1" });
    expect(prompt).toContain("Alice");
    expect(prompt).toContain("Project deadline");
    expect(prompt).toContain("gmail");
    expect(prompt).toContain("discord");
    expect(prompt).toContain("action_required");
  });
});
