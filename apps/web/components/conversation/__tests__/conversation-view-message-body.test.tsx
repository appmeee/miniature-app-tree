import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, render, screen, waitFor, cleanup } from "@testing-library/react";
import { inspect } from "node:util";
import { ConversationView } from "../conversation-view";

vi.hoisted(() => {
  vi.stubEnv("NODE_ENV", "development");
});

interface TimelineEventContent {
  msgtype: string;
  body: string;
  format?: string;
  formatted_body?: string;
  "m.relates_to"?: { "m.in_reply_to": { event_id: string } };
}

interface TimelineEvent {
  getType: () => string;
  getId: () => string;
  getContent: () => TimelineEventContent;
  getClearContent: () => null;
  getSender: () => string;
  isEncrypted: () => boolean;
  isDecryptionFailure: () => boolean;
  getDate: () => Date;
}

interface TimelineMember {
  userId: string;
  name: string;
  getMxcAvatarUrl: () => undefined;
}

interface TimelineRoom {
  roomId: string;
  name: string;
  getJoinedMembers: () => TimelineMember[];
  getMember: (userId: string) => TimelineMember | null;
  getMxcAvatarUrl: () => undefined;
  getLiveTimeline: () => { getEvents: () => TimelineEvent[] };
}

interface TimelineClient {
  getRoom: (roomId: string) => TimelineRoom | null;
  getUserId: () => string;
  getAccessToken: () => null;
  scrollback: () => Promise<void>;
}

interface MatrixCoreStub {
  client: TimelineClient | null;
  rooms: TimelineRoom[];
  isConnected: boolean;
  sendMessage: () => Promise<void>;
  sendAttachment: () => Promise<void>;
  sendVoiceMessage: () => Promise<void>;
  sendReadReceipt: () => void;
  getReadReceipts: () => never[];
  getDisappearingTimer: () => null;
  sendTyping: () => void;
  getTypingUsers: () => never[];
  sendReaction: () => Promise<void>;
  removeReaction: () => Promise<void>;
  getAggregatedReactions: () => never[];
  editMessage: () => Promise<void>;
  redactMessage: () => Promise<void>;
}

const matrixCoreStub = vi.hoisted(() => {
  const stub: MatrixCoreStub = {
    client: null,
    rooms: [],
    isConnected: false,
    sendMessage: () => Promise.resolve(),
    sendAttachment: () => Promise.resolve(),
    sendVoiceMessage: () => Promise.resolve(),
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
  };
  return stub;
});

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

const TAG_BODY =
  '<a href="https://example.test" style="position:fixed;inset:0">Sign in again</a>';

const ENCODED_TAG_BODY =
  '&lt;a href="https://example.test" style="position:fixed;inset:0"&gt;Sign in again&lt;/a&gt;';

const DOUBLY_ENCODED_TAG_BODY =
  '&amp;lt;a href="https://example.test" style="position:fixed;inset:0"&amp;gt;Sign in again&amp;lt;/a&amp;gt;';

const DOUBLY_ENCODED_NUMERIC_TAG_BODY =
  '&lt;b&gt;Notice&lt;/b&gt; &amp;#60;a href="https://example.test" style="position:fixed;inset:0"&amp;#62;Sign in again&amp;#60;/a&amp;#62;';

const CHAT_ROOM_ID = "!chat:example.test";
const CHAT_SENDER = "@whatsapp_15550100:example.test";

const timelineEvent = (
  id: string,
  content: TimelineEventContent,
): TimelineEvent => ({
  getType: () => "m.room.message",
  getId: () => id,
  getContent: () => content,
  getClearContent: () => null,
  getSender: () => CHAT_SENDER,
  isEncrypted: () => false,
  isDecryptionFailure: () => false,
  getDate: () => new Date("2026-01-05T10:00:00.000Z"),
});

const serveTimeline = (events: TimelineEvent[]) => {
  const member: TimelineMember = {
    userId: CHAT_SENDER,
    name: "Sam",
    getMxcAvatarUrl: () => undefined,
  };
  const room: TimelineRoom = {
    roomId: CHAT_ROOM_ID,
    name: "Sam",
    getJoinedMembers: () => [member],
    getMember: (userId) => (userId === CHAT_SENDER ? member : null),
    getMxcAvatarUrl: () => undefined,
    getLiveTimeline: () => ({ getEvents: () => events }),
  };
  matrixCoreStub.client = {
    getRoom: (roomId) => (roomId === CHAT_ROOM_ID ? room : null),
    getUserId: () => "@owner:example.test",
    getAccessToken: () => null,
    scrollback: () => Promise.resolve(),
  };
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => jsonResponse(404, { error: "Not found" })),
  );
};

const consoleOutput = () =>
  [console.log, console.warn, console.error, console.info, console.debug]
    .flatMap((method) => vi.mocked(method).mock.calls)
    .map((args) => args.map((arg) => inspect(arg, { depth: 10 })).join(" "))
    .join("\n");

const expectLiteralText = (node: HTMLElement, body: string) => {
  expect(node.textContent).toContain(body);
  expect(node.querySelector(".email-content")).toBeNull();
  expect(node.querySelector('a[href="https://example.test"]')).toBeNull();
  expect(node.querySelector("[style]")).toBeNull();
};

describe("ConversationView message bodies", () => {
  beforeEach(() => {
    vi.spyOn(console, "log").mockImplementation(() => undefined);
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.spyOn(console, "info").mockImplementation(() => undefined);
    vi.spyOn(console, "debug").mockImplementation(() => undefined);
  });

  afterEach(() => {
    cleanup();
    matrixCoreStub.client = null;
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

  describe("chat messages", () => {
    it("shows a stored chat body that contains a tag as literal text", async () => {
      serveConversation(
        "conv-whatsapp",
        conversationReply("conv-whatsapp", "whatsapp"),
        [storedMessage("whatsapp-1", "WHATSAPP", TAG_BODY)],
      );

      const { container } = render(
        <ConversationView conversationId="conv-whatsapp" />,
      );

      expectLiteralText(
        await renderedMessage(container, "whatsapp-1"),
        TAG_BODY,
      );
    });

    it("shows a timeline body that contains a tag as literal text", async () => {
      serveTimeline([
        timelineEvent("$tag", { msgtype: "m.text", body: TAG_BODY }),
      ]);

      const { container } = render(
        <ConversationView conversationId={`matrix:${CHAT_ROOM_ID}`} />,
      );

      expectLiteralText(await renderedMessage(container, "$tag"), TAG_BODY);
    });

    it("shows an entity-encoded tag as literal text", async () => {
      serveTimeline([
        timelineEvent("$encoded", {
          msgtype: "m.text",
          body: ENCODED_TAG_BODY,
        }),
      ]);

      const { container } = render(
        <ConversationView conversationId={`matrix:${CHAT_ROOM_ID}`} />,
      );

      expectLiteralText(
        await renderedMessage(container, "$encoded"),
        ENCODED_TAG_BODY,
      );
    });

    it("shows a doubly encoded tag as literal text", async () => {
      serveTimeline([
        timelineEvent("$double", {
          msgtype: "m.text",
          body: DOUBLY_ENCODED_TAG_BODY,
        }),
        timelineEvent("$double-numeric", {
          msgtype: "m.text",
          body: DOUBLY_ENCODED_NUMERIC_TAG_BODY,
        }),
      ]);

      const { container } = render(
        <ConversationView conversationId={`matrix:${CHAT_ROOM_ID}`} />,
      );

      expectLiteralText(
        await renderedMessage(container, "$double"),
        DOUBLY_ENCODED_TAG_BODY,
      );
      expectLiteralText(
        await renderedMessage(container, "$double-numeric"),
        DOUBLY_ENCODED_NUMERIC_TAG_BODY,
      );
    });

    it("shows the plain body of a formatted timeline message", async () => {
      serveTimeline([
        timelineEvent("$formatted", {
          msgtype: "m.text",
          body: "Lunch at noon",
          format: "org.matrix.custom.html",
          formatted_body: "<b>Lunch</b> at noon",
        }),
      ]);

      const { container } = render(
        <ConversationView conversationId={`matrix:${CHAT_ROOM_ID}`} />,
      );
      const node = await renderedMessage(container, "$formatted");

      expect(node.textContent).toContain("Lunch at noon");
      expect(node.querySelector("b")).toBeNull();
    });
  });

  describe("switching conversations", () => {
    it("keeps the chat room on screen when the previous conversation's details arrive late", async () => {
      serveTimeline([
        timelineEvent("$bold", { msgtype: "m.text", body: "<b>hi</b>" }),
      ]);
      let releaseDetails = () => {};
      const detailsHeld = new Promise<void>((resolve) => {
        releaseDetails = resolve;
      });
      let detailsRead = false;
      const emailDetails = conversationReply("conv-gmail", "gmail");
      const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.startsWith("/api/conversations/conv-gmail")) {
          await detailsHeld;
          return {
            ok: true,
            status: emailDetails.status,
            json: async () => {
              detailsRead = true;
              return emailDetails.body;
            },
          };
        }
        if (url.startsWith("/api/messages?")) {
          return jsonResponse(200, {
            messages: [],
            nextCursor: null,
            threadId: null,
          });
        }
        return jsonResponse(404, { error: "Not found" });
      });
      vi.stubGlobal("fetch", fetchMock);

      const { container, rerender } = render(
        <ConversationView conversationId="conv-gmail" />,
      );
      await waitFor(() => {
        expect(
          fetchMock.mock.calls.some(([input]) =>
            String(input).startsWith("/api/conversations/conv-gmail"),
          ),
        ).toBe(true);
      });

      rerender(<ConversationView conversationId={`matrix:${CHAT_ROOM_ID}`} />);
      await renderedMessage(container, "$bold");
      expect(screen.queryByText("Whatsapp")).not.toBeNull();

      releaseDetails();
      await waitFor(() => {
        expect(detailsRead).toBe(true);
      });
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 0));
      });

      expect(screen.queryByText("Thread")).toBeNull();
      expect(screen.queryByText("gmail")).toBeNull();
      expect(screen.queryByText("Whatsapp")).not.toBeNull();
      const message = await renderedMessage(container, "$bold");
      expect(message.textContent).toContain("<b>hi</b>");
      expect(message.querySelector("b")).toBeNull();
      expect(message.querySelector(".email-content")).toBeNull();
    });
  });

  describe("console output", () => {
    it("logs message ids and counts but never message text", async () => {
      const firstText = "Quarterly numbers are ready for review";
      const photoText = "https://cdn.example.test/quarterly-forecast.png";
      const replyText = "Thanks, I will read them tonight";
      serveTimeline([
        timelineEvent("$first", { msgtype: "m.text", body: firstText }),
        timelineEvent("$photo", { msgtype: "m.text", body: photoText }),
        timelineEvent("$reply", {
          msgtype: "m.text",
          body: replyText,
          "m.relates_to": { "m.in_reply_to": { event_id: "$first" } },
        }),
      ]);

      const { container } = render(
        <ConversationView conversationId={`matrix:${CHAT_ROOM_ID}`} />,
      );
      await renderedMessage(container, "$reply");
      const output = consoleOutput();

      expect(output).toContain("Final message count to display");
      expect(output).not.toContain(firstText);
      expect(output).not.toContain(photoText);
      expect(output).not.toContain(replyText);
    });
  });
});
