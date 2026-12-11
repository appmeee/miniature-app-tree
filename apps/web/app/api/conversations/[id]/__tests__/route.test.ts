import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => {
  const conversationUpdate = vi.fn();
  const messageUpdateMany = vi.fn();
  const transactionClient = {
    conversation: { update: conversationUpdate },
    message: { updateMany: messageUpdateMany },
  };
  return {
    auth: vi.fn(),
    findRoomMapping: vi.fn(),
    findConversation: vi.fn(),
    conversationUpdate,
    messageUpdateMany,
    transactionClient,
    transaction: vi.fn(),
    GmailClient: vi.fn(),
    setReadStatus: vi.fn(),
  };
});

vi.mock("@/auth", () => ({
  auth: mocks.auth,
}));

vi.mock("@/lib/db/prisma", () => ({
  prisma: {
    matrixRoomMapping: { findUnique: mocks.findRoomMapping },
    conversation: {
      findFirst: mocks.findConversation,
      update: mocks.conversationUpdate,
    },
    message: { updateMany: mocks.messageUpdateMany },
    $transaction: mocks.transaction,
  },
}));

vi.mock("@/lib/integrations/gmail/client", () => ({
  GmailClient: mocks.GmailClient,
}));

import { PATCH } from "../route";

type TransactionCallback = (
  client: typeof mocks.transactionClient,
) => Promise<unknown>;

function patchRequest(body: Record<string, boolean>, id = "c1") {
  return new NextRequest(`http://localhost/api/conversations/${id}`, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}

function callPatch(body: Record<string, boolean>, id = "c1") {
  return PATCH(patchRequest(body, id), { params: Promise.resolve({ id }) });
}

function savedConversation(
  channelType: string,
  messages: Array<{ id: string; externalId: string | null }> | undefined,
  isRead = true,
) {
  return {
    id: "c1",
    isStarred: false,
    isArchived: false,
    isRead,
    channel: { type: channelType },
    messages,
  };
}

const conversationFields = {
  id: "c1",
  isStarred: false,
  isArchived: false,
  isRead: true,
};

describe("PATCH /api/conversations/[id]", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    mocks.auth.mockResolvedValue({ user: { id: "user-1" } });
    mocks.transaction.mockImplementation(
      async (callback: TransactionCallback) =>
        callback(mocks.transactionClient),
    );
    mocks.messageUpdateMany.mockResolvedValue({ count: 2 });
    mocks.GmailClient.mockImplementation(function () {
      return { setReadStatus: mocks.setReadStatus };
    });
    mocks.setReadStatus.mockResolvedValue(undefined);
  });

  describe("Gmail conversation marked read", () => {
    const twoMessages = [
      { id: "m1", externalId: "g1" },
      { id: "m2", externalId: "g2" },
    ];

    beforeEach(() => {
      mocks.findConversation.mockResolvedValue({ channel: { type: "GMAIL" } });
      mocks.conversationUpdate.mockResolvedValue(
        savedConversation("GMAIL", twoMessages),
      );
    });

    it("answers 200 with gmailSynced false when the Gmail client cannot be constructed", async () => {
      mocks.GmailClient.mockImplementation(function () {
        throw new Error("Gmail not connected");
      });

      const response = await callPatch({ isRead: true });

      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({
        success: true,
        persisted: true,
        conversation: conversationFields,
        gmailSynced: false,
      });
      expect(mocks.transaction).toHaveBeenCalledTimes(1);
      expect(mocks.conversationUpdate).toHaveBeenCalledTimes(1);
      expect(mocks.messageUpdateMany).toHaveBeenCalledWith({
        where: { conversationId: "c1", isRead: false },
        data: { isRead: true },
      });
      expect(mocks.setReadStatus).not.toHaveBeenCalled();
    });

    it("answers 200 with gmailSynced false when one message call rejects", async () => {
      mocks.setReadStatus
        .mockRejectedValueOnce(new Error("Gmail 500"))
        .mockResolvedValueOnce(undefined);

      const response = await callPatch({ isRead: true });

      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({
        success: true,
        persisted: true,
        conversation: conversationFields,
        gmailSynced: false,
      });
      expect(mocks.messageUpdateMany).toHaveBeenCalledTimes(1);
      expect(mocks.setReadStatus).toHaveBeenCalledTimes(2);
    });

    it("answers 200 with gmailSynced true when every Gmail call resolves", async () => {
      const response = await callPatch({ isRead: true });

      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({
        success: true,
        persisted: true,
        conversation: conversationFields,
        gmailSynced: true,
      });
      expect(mocks.GmailClient).toHaveBeenCalledWith("user-1");
      expect(mocks.messageUpdateMany).toHaveBeenCalledTimes(1);
      expect(mocks.setReadStatus).toHaveBeenCalledTimes(2);
      expect(mocks.setReadStatus).toHaveBeenCalledWith("g1", true);
      expect(mocks.setReadStatus).toHaveBeenCalledWith("g2", true);
    });

    it("sends only messages that have an external id", async () => {
      mocks.conversationUpdate.mockResolvedValue(
        savedConversation("GMAIL", [
          { id: "m1", externalId: "g1" },
          { id: "m2", externalId: null },
        ]),
      );

      const response = await callPatch({ isRead: true });

      expect(response.status).toBe(200);
      expect((await response.json()).gmailSynced).toBe(true);
      expect(mocks.setReadStatus).toHaveBeenCalledTimes(1);
      expect(mocks.setReadStatus).toHaveBeenCalledWith("g1", true);
    });

    it("answers 200 with gmailSynced false and no Gmail call when no message has an external id", async () => {
      mocks.conversationUpdate.mockResolvedValue(
        savedConversation("GMAIL", [
          { id: "m1", externalId: null },
          { id: "m2", externalId: null },
        ]),
      );

      const response = await callPatch({ isRead: true });

      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({
        success: true,
        persisted: true,
        conversation: conversationFields,
        gmailSynced: false,
      });
      expect(mocks.messageUpdateMany).toHaveBeenCalledTimes(1);
      expect(mocks.GmailClient).not.toHaveBeenCalled();
      expect(mocks.setReadStatus).not.toHaveBeenCalled();
    });

    it("answers 500 and makes no Gmail call when the database save throws", async () => {
      mocks.conversationUpdate.mockRejectedValue(new Error("db down"));

      const response = await callPatch({ isRead: true });

      expect(response.status).toBe(500);
      expect(await response.json()).toEqual({ error: "Internal server error" });
      expect(mocks.messageUpdateMany).not.toHaveBeenCalled();
      expect(mocks.GmailClient).not.toHaveBeenCalled();
      expect(mocks.setReadStatus).not.toHaveBeenCalled();
    });

    it("answers 500 and makes no Gmail call when saving the messages throws", async () => {
      mocks.messageUpdateMany.mockRejectedValue(new Error("db down"));

      const response = await callPatch({ isRead: true });

      expect(response.status).toBe(500);
      expect(await response.json()).toEqual({ error: "Internal server error" });
      expect(mocks.GmailClient).not.toHaveBeenCalled();
      expect(mocks.setReadStatus).not.toHaveBeenCalled();
    });
  });

  it("does not touch Gmail or messages for a non-Gmail conversation marked read", async () => {
    mocks.findConversation.mockResolvedValue({ channel: { type: "SLACK" } });
    mocks.conversationUpdate.mockResolvedValue(
      savedConversation("SLACK", [{ id: "m1", externalId: "s1" }]),
    );

    const response = await callPatch({ isRead: true });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      success: true,
      persisted: true,
      conversation: conversationFields,
      gmailSynced: false,
    });
    expect(mocks.conversationUpdate).toHaveBeenCalledTimes(1);
    expect(mocks.messageUpdateMany).not.toHaveBeenCalled();
    expect(mocks.GmailClient).not.toHaveBeenCalled();
    expect(mocks.setReadStatus).not.toHaveBeenCalled();
  });

  it("makes no Gmail call when only isStarred changes on a Gmail conversation", async () => {
    mocks.conversationUpdate.mockResolvedValue({
      ...savedConversation("GMAIL", undefined, false),
      isStarred: true,
    });

    const response = await callPatch({ isStarred: true });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      success: true,
      persisted: true,
      conversation: { ...conversationFields, isStarred: true, isRead: false },
      gmailSynced: false,
    });
    expect(mocks.conversationUpdate).toHaveBeenCalledTimes(1);
    expect(mocks.messageUpdateMany).not.toHaveBeenCalled();
    expect(mocks.GmailClient).not.toHaveBeenCalled();
    expect(mocks.setReadStatus).not.toHaveBeenCalled();
  });

  it("answers persisted false for a Matrix room that is not synced", async () => {
    mocks.findRoomMapping.mockResolvedValue(null);

    const response = await callPatch({ isRead: true }, "matrix:!room:server");

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ success: true, persisted: false });
    expect(mocks.conversationUpdate).not.toHaveBeenCalled();
    expect(mocks.transaction).not.toHaveBeenCalled();
    expect(mocks.GmailClient).not.toHaveBeenCalled();
  });
});
