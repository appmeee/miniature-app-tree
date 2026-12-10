import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, waitFor, cleanup } from "@testing-library/react";
import { ConversationView } from "../conversation-view";

const matrixCoreStub = vi.hoisted(() => ({
  sendMessage: () => Promise.resolve(),
  sendAttachment: () => Promise.resolve(),
  sendVoiceMessage: () => Promise.resolve(),
  isConnected: false,
  client: null,
  rooms: [],
  sendReadReceipt: () => undefined,
  getReadReceipts: () => [],
  getDisappearingTimer: () => null,
  sendTyping: () => undefined,
  getTypingUsers: () => [],
  sendReaction: () => Promise.resolve(),
  removeReaction: () => Promise.resolve(),
  getAggregatedReactions: () => [],
  editMessage: () => Promise.resolve(),
  redactMessage: () => Promise.resolve(),
}));

vi.mock("@/components/providers/matrix/core-provider", () => ({
  useMatrixCore: () => matrixCoreStub,
}));

vi.mock("@/lib/i18n", () => ({
  useTranslation: () => ({ t: (key: string) => key, dictionary: {} }),
}));

vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: null, status: "unauthenticated" }),
}));

vi.mock("@/hooks/use-facetime", () => ({
  useFaceTime: () => ({
    isAvailable: false,
    isLoading: false,
    startCall: () => Promise.resolve(),
  }),
}));

interface StoredMessage {
  id: string;
  from: string;
  content: string;
  sentAt: string;
  isRead: boolean;
  isBookmarked: boolean;
  direction: "INBOUND" | "OUTBOUND";
  metadata: null;
  channel: { type: string; name: string };
}

interface ConversationReply {
  status: number;
  body: unknown;
}

const jsonResponse = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

const storedMessage = (
  id: string,
  channelType: string,
  content: string,
): StoredMessage => ({
  id,
  from: "sender@example.test",
  content,
  sentAt: "2026-01-05T10:00:00.000Z",
  isRead: true,
  isBookmarked: false,
  direction: "INBOUND",
  metadata: null,
  channel: { type: channelType, name: channelType },
});

const conversationReply = (
  id: string,
  channelType: string,
): ConversationReply => ({
  status: 200,
  body: {
    conversation: {
      id,
      title: "Thread",
      channel: { type: channelType, name: channelType },
      metadata: {},
      externalId: `ext-${id}`,
    },
  },
});

const serveConversation = (
  conversationId: string,
  conversation: ConversationReply,
  messages: StoredMessage[],
) => {
  const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.startsWith(`/api/conversations/${conversationId}`)) {
      return jsonResponse(conversation.status, conversation.body);
    }
    if (url.startsWith("/api/messages?")) {
      return jsonResponse(200, {
        messages,
        nextCursor: null,
        threadId: null,
      });
    }
    return jsonResponse(404, { error: "Not found" });
  });
  vi.stubGlobal("fetch", fetchMock);
};

const renderedMessage = async (container: HTMLElement, id: string) => {
  await waitFor(() => {
    expect(
      container.querySelector(`[data-message-id="${id}"]`),
    ).not.toBeNull();
  });
  const node = container.querySelector(`[data-message-id="${id}"]`);
  if (!(node instanceof HTMLElement)) {
    throw new Error(`message ${id} was not rendered`);
  }
  return node;
};

const markupBody = (node: HTMLElement) => {
  const body = node.querySelector(".email-content");
  if (!(body instanceof HTMLElement)) {
    throw new Error("message body was not rendered as markup");
  }
  return body;
};

const GMAIL_BODY =
  '<div style="color:#333;width:600px"><p>Quarterly <b>report</b></p><a href="https://mail.example.test/view">View online</a><img src="https://cdn.example.test/logo.png" alt="Logo"><table><tbody><tr><td>Cell</td></tr></tbody></table></div>';

const OUTLOOK_BODY =
  '&lt;p style="font-weight:bold"&gt;Agenda for &lt;a href="https://example.test/agenda"&gt;Monday&lt;/a&gt;&lt;/p&gt;';

describe("ConversationView message bodies", () => {
  beforeEach(() => {
    vi.spyOn(console, "log").mockImplementation(() => undefined);
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    vi.spyOn(console, "error").mockImplementation(() => undefined);
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  describe("email messages", () => {
    it("renders a Gmail markup body as markup", async () => {
      serveConversation(
        "conv-gmail",
        conversationReply("conv-gmail", "gmail"),
        [storedMessage("gmail-1", "GMAIL", GMAIL_BODY)],
      );

      const { container } = render(
        <ConversationView conversationId="conv-gmail" />,
      );
      const body = markupBody(await renderedMessage(container, "gmail-1"));

      const link = body.querySelector("a");
      expect(link).not.toBeNull();
      expect(link?.getAttribute("href")).toBe("https://mail.example.test/view");
      expect(link?.getAttribute("target")).toBe("_blank");
      expect(body.querySelector("img")?.getAttribute("src")).toBe(
        "https://cdn.example.test/logo.png",
      );
      expect(body.querySelector("div")?.getAttribute("style")).toBe(
        "color:#333",
      );
      expect(body.querySelector("table td")?.textContent).toBe("Cell");
      expect(body.innerHTML).toMatchInlineSnapshot(`"<div style="color:#333"><p>Quarterly <b>report</b></p><a target="_blank" rel="noopener noreferrer" href="https://mail.example.test/view">View online</a><img src="https://cdn.example.test/logo.png" alt="Logo"><table><tbody><tr><td>Cell</td></tr></tbody></table></div>"`);
    });

    it("renders an Outlook entity-encoded body as markup", async () => {
      serveConversation(
        "conv-outlook",
        conversationReply("conv-outlook", "outlook"),
        [storedMessage("outlook-1", "OUTLOOK", OUTLOOK_BODY)],
      );

      const { container } = render(
        <ConversationView conversationId="conv-outlook" />,
      );
      const body = markupBody(await renderedMessage(container, "outlook-1"));

      expect(body.querySelector("p")?.getAttribute("style")).toBe(
        "font-weight:bold",
      );
      expect(body.querySelector("a")?.getAttribute("href")).toBe(
        "https://example.test/agenda",
      );
      expect(body.innerHTML).toMatchInlineSnapshot(`"<p style="font-weight:bold">Agenda for <a target="_blank" rel="noopener noreferrer" href="https://example.test/agenda">Monday</a></p>"`);
    });

    it("renders an email body as markup when the conversation details fail to load", async () => {
      serveConversation(
        "conv-gmail-missing",
        { status: 404, body: { error: "Conversation not found" } },
        [storedMessage("gmail-2", "GMAIL", GMAIL_BODY)],
      );

      const { container } = render(
        <ConversationView conversationId="conv-gmail-missing" />,
      );
      const body = markupBody(await renderedMessage(container, "gmail-2"));

      expect(body.querySelector("a")?.getAttribute("href")).toBe(
        "https://mail.example.test/view",
      );
      expect(body.querySelector("img")).not.toBeNull();
    });
  });
});
