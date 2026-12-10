import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const mockAuth = vi.hoisted(() => vi.fn());
const mockEventSyncFindUnique = vi.hoisted(() => vi.fn());
const mockEventSyncFindMany = vi.hoisted(() => vi.fn());
const mockEventSyncUpsert = vi.hoisted(() => vi.fn());
const mockEventSyncCreate = vi.hoisted(() => vi.fn());
const mockMessageFindUnique = vi.hoisted(() => vi.fn());
const mockMessageUpdate = vi.hoisted(() => vi.fn());
const mockMessageUpsert = vi.hoisted(() => vi.fn());
const mockMessageCreate = vi.hoisted(() => vi.fn());
const mockMappingFindUnique = vi.hoisted(() => vi.fn());
const mockMappingUpsert = vi.hoisted(() => vi.fn());
const mockConversationUpdate = vi.hoisted(() => vi.fn());
const mockConversationUpsert = vi.hoisted(() => vi.fn());
const mockConversationFindUnique = vi.hoisted(() => vi.fn());
const mockChannelUpsert = vi.hoisted(() => vi.fn());
const mockTransaction = vi.hoisted(() => vi.fn());
const mockProcess = vi.hoisted(() => vi.fn());

vi.mock("@/auth", () => ({ auth: mockAuth }));

vi.mock("@/lib/db/prisma", () => ({
  prisma: {
    matrixEventSync: {
      findUnique: mockEventSyncFindUnique,
      findMany: mockEventSyncFindMany,
      upsert: mockEventSyncUpsert,
      create: mockEventSyncCreate,
    },
    message: {
      findUnique: mockMessageFindUnique,
      update: mockMessageUpdate,
      upsert: mockMessageUpsert,
      create: mockMessageCreate,
    },
    matrixRoomMapping: {
      findUnique: mockMappingFindUnique,
      upsert: mockMappingUpsert,
    },
    conversation: {
      update: mockConversationUpdate,
      upsert: mockConversationUpsert,
      findUnique: mockConversationFindUnique,
    },
    channel: { upsert: mockChannelUpsert },
    $transaction: mockTransaction,
  },
}));

vi.mock("@/lib/agent/core/orchestrator", () => ({
  orchestrator: { process: mockProcess },
}));

import { POST } from "../route";

const OWNER = "user-owner";
const OTHER = "user-other";
const ROOM_ID = "!shared:example.test";

function post(body: Record<string, unknown>) {
  return POST(
    new NextRequest("http://localhost/", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  );
}

function syncedMessage(overrides: Record<string, unknown> = {}) {
  return {
    matrixEventId: "$event-1",
    matrixRoomId: ROOM_ID,
    sender: "@puppet:example.test",
    senderDisplayName: "Someone",
    content: "hello there",
    timestamp: Date.now(),
    isEncrypted: false,
    eventType: "m.room.message",
    direction: "INBOUND",
    ...overrides,
  };
}

function mappingOwnedBy(userId: string) {
  return {
    id: "mapping-1",
    conversationId: `conv-${userId}`,
    matrixRoomId: ROOM_ID,
    bridgeType: "DISCORD",
    conversation: {
      id: `conv-${userId}`,
      userId,
      channelId: `chan-${userId}`,
      title: "Old title",
      channel: { id: `chan-${userId}`, type: "MATRIX" },
    },
  };
}

async function flushBackgroundWork() {
  await new Promise((resolve) => setTimeout(resolve, 0));
  await new Promise((resolve) => setTimeout(resolve, 0));
}

beforeEach(() => {
  vi.clearAllMocks();
  mockAuth.mockResolvedValue({ user: { id: OWNER } });
  mockEventSyncFindUnique.mockResolvedValue(null);
  mockEventSyncFindMany.mockResolvedValue([]);
  mockEventSyncUpsert.mockResolvedValue({ id: "sync-1" });
  mockEventSyncCreate.mockResolvedValue({ id: "sync-1" });
  mockMessageUpsert.mockResolvedValue({ id: "msg-new", aiProcessedAt: null });
  mockMessageCreate.mockImplementation(async ({ data }) => ({
    id: `msg-${data.externalId}`,
  }));
  mockMessageUpdate.mockResolvedValue({ id: "msg-existing" });
  mockConversationUpdate.mockResolvedValue({ id: `conv-${OWNER}` });
  mockConversationFindUnique.mockResolvedValue({
    channelId: `chan-${OWNER}`,
    metadata: { isDirect: true },
    _count: { contacts: 1 },
  });
  mockChannelUpsert.mockResolvedValue({ id: `chan-${OWNER}` });
  mockConversationUpsert.mockResolvedValue({ id: `conv-${OWNER}` });
  mockMappingUpsert.mockImplementation(async ({ create }) => ({
    id: "mapping-1",
    ...create,
  }));
  mockTransaction.mockImplementation((operations: Promise<unknown>[]) =>
    Promise.all(operations),
  );
  mockProcess.mockResolvedValue({ action: "none" });
});

describe("POST /api/matrix/sync syncMessage", () => {
  it("stores an inbound message in the signed-in account's conversation and runs the agent", async () => {
    mockMappingFindUnique.mockResolvedValue(mappingOwnedBy(OWNER));

    const response = await post({
      action: "syncMessage",
      data: syncedMessage(),
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      synced: true,
      messageId: "msg-new",
    });
    expect(mockMessageUpsert).toHaveBeenCalledWith(
      expect.objectContaining({
        create: expect.objectContaining({
          userId: OWNER,
          conversationId: `conv-${OWNER}`,
          channelId: `chan-${OWNER}`,
        }),
      }),
    );
    expect(mockEventSyncUpsert).toHaveBeenCalledTimes(1);
    expect(mockConversationUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: `conv-${OWNER}` } }),
    );
    await vi.waitFor(() => expect(mockProcess).toHaveBeenCalledTimes(1));
    expect(mockProcess.mock.calls[0][0]).toMatchObject({
      userId: OWNER,
      source: { conversationId: `conv-${OWNER}` },
    });
  });

  it("writes nothing when the room's conversation belongs to another account", async () => {
    mockMappingFindUnique.mockResolvedValue(mappingOwnedBy(OTHER));

    const response = await post({
      action: "syncMessage",
      data: syncedMessage(),
    });
    await flushBackgroundWork();

    expect(mockMessageUpsert).not.toHaveBeenCalled();
    expect(mockMessageCreate).not.toHaveBeenCalled();
    expect(mockMessageUpdate).not.toHaveBeenCalled();
    expect(mockEventSyncUpsert).not.toHaveBeenCalled();
    expect(mockConversationUpdate).not.toHaveBeenCalled();
    expect(mockProcess).not.toHaveBeenCalled();
    expect(response.status).toBe(404);
    const body = await response.json();
    expect(body.error).not.toContain("Room not mapped");
    expect(JSON.stringify(body)).not.toContain(`conv-${OTHER}`);
  });

  it("keeps an event record another account stored at the same moment", async () => {
    mockMappingFindUnique.mockResolvedValue(mappingOwnedBy(OWNER));

    const response = await post({
      action: "syncMessage",
      data: syncedMessage(),
    });

    expect(mockEventSyncUpsert.mock.calls[0][0].update).toEqual({});
    expect(response.status).toBe(200);
  });

  it("still asks the client to sync an unknown room first", async () => {
    mockMappingFindUnique.mockResolvedValue(null);

    const response = await post({
      action: "syncMessage",
      data: syncedMessage(),
    });

    expect(response.status).toBe(400);
    expect((await response.json()).error).toContain("Room not mapped");
    expect(mockMessageUpsert).not.toHaveBeenCalled();
  });

  it("replaces a placeholder with decrypted text for the signed-in account's own message", async () => {
    mockEventSyncFindUnique.mockResolvedValue({ messageId: "msg-existing" });
    mockMessageFindUnique.mockResolvedValue({
      content: "Message unavailable",
      userId: OWNER,
      conversation: { userId: OWNER },
    });

    const response = await post({
      action: "syncMessage",
      data: syncedMessage({ content: "decrypted text" }),
    });

    expect(await response.json()).toEqual({
      synced: true,
      reason: "updated_decrypted",
      messageId: "msg-existing",
    });
    expect(mockMessageUpdate).toHaveBeenCalledWith({
      where: { id: "msg-existing" },
      data: { content: "decrypted text", htmlContent: null },
    });
  });

  it("reports the signed-in account's own already stored message", async () => {
    mockEventSyncFindUnique.mockResolvedValue({ messageId: "msg-existing" });
    mockMessageFindUnique.mockResolvedValue({
      content: "already readable",
      userId: OWNER,
      conversation: { userId: OWNER },
    });

    const response = await post({
      action: "syncMessage",
      data: syncedMessage({ content: "already readable" }),
    });
    await flushBackgroundWork();

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      synced: false,
      reason: "already_synced",
      messageId: "msg-existing",
    });
    expect(mockMessageUpdate).not.toHaveBeenCalled();
    expect(mockMessageUpsert).not.toHaveBeenCalled();
    expect(mockProcess).not.toHaveBeenCalled();
  });

  it("leaves a stored message of another account unchanged", async () => {
    mockEventSyncFindUnique.mockResolvedValue({ messageId: "msg-existing" });
    mockMessageFindUnique.mockResolvedValue({
      content: "Message unavailable",
      userId: OTHER,
      conversation: { userId: OTHER },
    });

    const response = await post({
      action: "syncMessage",
      data: syncedMessage({ content: "replacement text" }),
    });
    await flushBackgroundWork();

    expect(mockMessageUpdate).not.toHaveBeenCalled();
    expect(mockMessageUpsert).not.toHaveBeenCalled();
    expect(mockEventSyncUpsert).not.toHaveBeenCalled();
    expect(mockConversationUpdate).not.toHaveBeenCalled();
    expect(mockProcess).not.toHaveBeenCalled();
    expect(await response.json()).toEqual({
      synced: false,
      reason: "already_synced",
    });
  });

  it("leaves a stored message unchanged when its conversation belongs to another account", async () => {
    mockEventSyncFindUnique.mockResolvedValue({ messageId: "msg-existing" });
    mockMessageFindUnique.mockResolvedValue({
      content: "Message unavailable",
      userId: OWNER,
      conversation: { userId: OTHER },
    });

    const response = await post({
      action: "syncMessage",
      data: syncedMessage({ content: "replacement text" }),
    });

    expect(mockMessageUpdate).not.toHaveBeenCalled();
    expect(await response.json()).toEqual({
      synced: false,
      reason: "already_synced",
    });
  });
});

describe("POST /api/matrix/sync syncRoom", () => {
  it("renames the signed-in account's own mapped conversation", async () => {
    mockMappingFindUnique.mockResolvedValue(mappingOwnedBy(OWNER));

    const response = await post({
      action: "syncRoom",
      data: { matrixRoomId: ROOM_ID, name: "New title" },
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      synced: false,
      reason: "already_mapped",
      conversationId: `conv-${OWNER}`,
    });
    expect(mockConversationUpdate).toHaveBeenCalledWith({
      where: { id: `conv-${OWNER}` },
      data: { title: "New title" },
    });
  });

  it("does not rename or remap a room whose conversation belongs to another account", async () => {
    mockMappingFindUnique.mockResolvedValue(mappingOwnedBy(OTHER));

    const response = await post({
      action: "syncRoom",
      data: { matrixRoomId: ROOM_ID, name: "New title" },
    });

    expect(mockConversationUpdate).not.toHaveBeenCalled();
    expect(mockConversationUpsert).not.toHaveBeenCalled();
    expect(mockMappingUpsert).not.toHaveBeenCalled();
    expect(mockProcess).not.toHaveBeenCalled();
    expect(response.status).toBe(404);
    expect(JSON.stringify(await response.json())).not.toContain(
      `conv-${OTHER}`,
    );
  });

  it("maps a new room to the signed-in account's conversation", async () => {
    mockMappingFindUnique.mockResolvedValue(null);

    const response = await post({
      action: "syncRoom",
      data: { matrixRoomId: ROOM_ID, name: "Room", bridgeType: "WHATSAPP" },
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      synced: true,
      conversationId: `conv-${OWNER}`,
    });
    expect(mockMappingUpsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { matrixRoomId: ROOM_ID },
        create: {
          conversationId: `conv-${OWNER}`,
          matrixRoomId: ROOM_ID,
          bridgeType: "WHATSAPP",
        },
      }),
    );
  });

  it("keeps a mapping another account created at the same moment", async () => {
    mockMappingFindUnique.mockResolvedValue(null);
    mockMappingUpsert.mockResolvedValue({
      id: "mapping-1",
      conversationId: `conv-${OTHER}`,
      matrixRoomId: ROOM_ID,
      bridgeType: "DISCORD",
    });

    const response = await post({
      action: "syncRoom",
      data: { matrixRoomId: ROOM_ID, name: "Room" },
    });

    expect(mockMappingUpsert.mock.calls[0][0].update).toEqual({});
    expect(response.status).toBe(404);
  });
});

describe("POST /api/matrix/sync syncBatch", () => {
  it("stores a batch in the signed-in account's own conversation", async () => {
    mockMappingFindUnique.mockResolvedValue(mappingOwnedBy(OWNER));

    const response = await post({
      action: "syncBatch",
      room: { matrixRoomId: ROOM_ID },
      messages: [
        syncedMessage({ matrixEventId: "$a" }),
        syncedMessage({ matrixEventId: "$b" }),
      ],
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      synced: 2,
      skipped: 0,
      conversationId: `conv-${OWNER}`,
    });
    expect(mockMessageCreate).toHaveBeenCalledTimes(2);
    expect(mockMessageCreate.mock.calls[0][0].data).toMatchObject({
      userId: OWNER,
      conversationId: `conv-${OWNER}`,
      channelId: `chan-${OWNER}`,
    });
    expect(mockEventSyncCreate).toHaveBeenCalledTimes(2);
    expect(mockConversationUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: `conv-${OWNER}` } }),
    );
  });

  it("writes nothing when the room's conversation belongs to another account", async () => {
    mockMappingFindUnique.mockResolvedValue(mappingOwnedBy(OTHER));
    mockConversationFindUnique.mockResolvedValue({ channelId: `chan-${OTHER}` });

    const response = await post({
      action: "syncBatch",
      room: { matrixRoomId: ROOM_ID },
      messages: [syncedMessage({ matrixEventId: "$a" })],
    });
    await flushBackgroundWork();

    expect(mockMessageCreate).not.toHaveBeenCalled();
    expect(mockEventSyncCreate).not.toHaveBeenCalled();
    expect(mockTransaction).not.toHaveBeenCalled();
    expect(mockConversationUpdate).not.toHaveBeenCalled();
    expect(mockProcess).not.toHaveBeenCalled();
    expect(response.status).toBe(400);
    expect(JSON.stringify(await response.json())).not.toContain(
      `conv-${OTHER}`,
    );
  });
});

describe("POST /api/matrix/sync server log", () => {
  it("logs event details without the message text or sender", async () => {
    const consoleMethods = ["log", "info", "warn", "error", "debug"] as const;
    const spies = consoleMethods.map((method) =>
      vi.spyOn(console, method).mockImplementation(() => {}),
    );
    const messageText = "pineapple-text-that-must-stay-private";
    const senderId = "@whatsapp_15550001111:example.test";
    const displayName = "Private Display Name";
    mockMappingFindUnique.mockResolvedValue(mappingOwnedBy(OWNER));

    try {
      const response = await post({
        action: "syncMessage",
        data: syncedMessage({
          content: messageText,
          sender: senderId,
          senderDisplayName: displayName,
        }),
      });
      expect(response.status).toBe(200);
      await vi.waitFor(() => expect(mockProcess).toHaveBeenCalledTimes(1));

      const logged = spies
        .flatMap((spy) => spy.mock.calls)
        .map((args) => JSON.stringify(args));
      expect(logged.length).toBeGreaterThan(0);
      for (const line of logged) {
        expect(line).not.toContain(messageText.slice(0, 10));
        expect(line).not.toContain("15550001111");
        expect(line).not.toContain(displayName);
      }
    } finally {
      spies.forEach((spy) => spy.mockRestore());
    }
  });
});
