import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const {
  authMock,
  prioritizeMessagesMock,
  summarizeConversationMock,
  extractActionItemsMock,
  generateTemplateMock,
  suggestVariableValuesMock,
} = vi.hoisted(() => ({
  authMock: vi.fn(),
  prioritizeMessagesMock: vi.fn(),
  summarizeConversationMock: vi.fn(),
  extractActionItemsMock: vi.fn(),
  generateTemplateMock: vi.fn(),
  suggestVariableValuesMock: vi.fn(),
}));

vi.mock("@/auth", () => ({ auth: authMock }));
vi.mock("@/lib/ai/gemini-service", () => ({
  prioritizeMessages: prioritizeMessagesMock,
  summarizeConversation: summarizeConversationMock,
  extractActionItems: extractActionItemsMock,
}));
vi.mock("@/lib/ai/template-generator", () => ({
  generateTemplate: generateTemplateMock,
  suggestVariableValues: suggestVariableValuesMock,
}));

import { POST as prioritize } from "../prioritize/route";
import { POST as summarize } from "../summarize/route";
import { POST as actionItems } from "../action-items/route";
import { POST as generateTemplate } from "../generate-template/route";
import { POST as suggestVariables } from "../suggest-variables/route";

const messages = [
  {
    id: "m1",
    content: "Can you send the contract by Friday?",
    sender: "sam@example.com",
    timestamp: "2026-12-10T12:00:00.000Z",
    channel: "GMAIL",
  },
];

function postRequest(body: object): NextRequest {
  return new NextRequest("http://localhost/", {
    method: "POST",
    body: JSON.stringify({ ...body, userId: "someone-else" }),
    headers: { "Content-Type": "application/json" },
  });
}

const routes = [
  {
    name: "prioritize",
    handler: prioritize,
    service: prioritizeMessagesMock,
    body: { messages },
    result: [],
  },
  {
    name: "summarize",
    handler: summarize,
    service: summarizeConversationMock,
    body: { messages },
    result: { summary: "", keyPoints: [], actionItems: [], sentiment: "" },
  },
  {
    name: "action-items",
    handler: actionItems,
    service: extractActionItemsMock,
    body: { messages },
    result: { actionItems: [] },
  },
  {
    name: "generate-template",
    handler: generateTemplate,
    service: generateTemplateMock,
    body: { description: "Follow up after a demo", type: "email" },
    result: { name: "Follow up", body: "" },
  },
  {
    name: "suggest-variables",
    handler: suggestVariables,
    service: suggestVariableValuesMock,
    body: { variables: ["first_name"], conversationContext: [] },
    result: [],
  },
];

describe("AI routes run for the signed-in person", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    authMock.mockResolvedValue({ user: { id: "user-42" } });
  });

  it.each(routes)(
    "$name asks the AI layer on behalf of the signed-in person, not one named in the body",
    async ({ handler, service, body, result }) => {
      service.mockResolvedValue(result);

      const response = await handler(postRequest(body));

      expect(response.status).toBe(200);
      expect(service).toHaveBeenCalledTimes(1);
      expect(service.mock.calls[0]?.[0]).toEqual({ userId: "user-42" });
    },
  );
});
