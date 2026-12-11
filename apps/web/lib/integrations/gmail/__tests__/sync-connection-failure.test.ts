import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { GmailMessage } from "../client";

const { completeMock, writes } = vi.hoisted(() => {
  const writes: Array<[string, unknown]> = [];
  return { completeMock: vi.fn(), writes };
});

function recordWrite(name: string) {
  return async (args: unknown) => {
    writes.push([name, args]);
    return { id: `${name}-result` };
  };
}

vi.mock("@/lib/ai/provider", () => ({ complete: completeMock }));

vi.mock("../client", () => {
  const messages: GmailMessage[] = ["a", "b"].map((key) => ({
    id: `gmail-${key}`,
    threadId: `thread-${key}`,
    from: `sender-${key}@example.com`,
    to: "me@example.com",
    subject: `Quarterly numbers ${key}`,
    snippet: "Could you send the quarterly numbers when you can?",
    body: "Could you send the quarterly numbers when you can?",
    date: new Date("2026-12-10T09:00:00.000Z"),
    attachments: [],
    labels: ["INBOX"],
  }));
  return {
    GmailClient: class {
      initialize = async () => undefined;
      getHistory = async () => ({ messageIds: [], newHistoryId: null });
      listMessageIds = async () =>
        messages.map(({ id, threadId }) => ({ id, threadId }));
      getProfileHistoryId = async () => "history-2";
      getMessagesBatch = async () => messages;
    },
  };
});

vi.mock("../gmail-encryption", () => ({
  encryptField: (value: string) => value,
  encryptJsonField: (value: unknown) => value,
  decryptField: async (value: string) => value,
  decryptJsonField: async (value: unknown) => value,
}));

vi.mock("@/lib/db/prisma", () => ({
  prisma: {
    channel: {
      findFirst: async () => ({
        id: "channel-1",
        accountId: "me@example.com",
      }),
      update: recordWrite("channel.update"),
    },
    gmailState: {
      upsert: async () => ({ userId: "user-1", historyId: null }),
      update: recordWrite("gmailState.update"),
    },
    message: {
      findMany: async () => [],
      upsert: recordWrite("message.upsert"),
      updateMany: recordWrite("message.updateMany"),
    },
    conversation: {
      findMany: async () => [],
      findFirst: async () => ({ id: "conversation-1" }),
      upsert: async ({ create }: { create: { externalId: string } }) => ({
        id: `conversation-${create.externalId}`,
        externalId: create.externalId,
      }),
      update: recordWrite("conversation.update"),
    },
    contact: { findMany: async () => [] },
    conversationContact: { createMany: recordWrite("conversationContact") },
    userPreferences: {
      findUnique: async () => ({
        autoLabelsEnabled: true,
        autoLabelMarketing: true,
        autoLabelNews: true,
        autoLabelPitch: true,
        autoLabelSocial: true,
        customLabels: [
          { name: "Finance", prompt: "Money and reporting", color: "#000000" },
        ],
      }),
    },
    $transaction: async (operations: Array<Promise<unknown>>) =>
      Promise.all(operations),
  },
}));

vi.mock("@/lib/labels", () => ({
  getUserLabels: async () => [],
  createLabel: recordWrite("createLabel"),
  addLabelToConversation: recordWrite("addLabelToConversation"),
}));

vi.mock("@/lib/monitoring/audit-logger", () => ({
  auditLogger: {
    log: recordWrite("audit.log"),
    logError: recordWrite("audit.logError"),
  },
}));

import { GmailSyncService } from "../sync";
import {
  AI_CONNECTION_FAILURE_MESSAGES,
  AIConnectionError,
} from "@/lib/ai/connection-errors";

async function syncWhileAIFailsWith(failure: Error) {
  writes.length = 0;
  completeMock.mockReset();
  completeMock.mockRejectedValue(failure);
  const result = await new GmailSyncService("user-1").syncMessages();
  return { result, writes: structuredClone(writes) };
}

describe("Gmail sync when the person's own AI connection fails", () => {
  let warn: ReturnType<typeof vi.spyOn>;
  let error: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-10T12:00:00.000Z"));
    vi.spyOn(console, "log").mockImplementation(() => {});
    warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    error = vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("syncs and labels each message as it does after any other AI failure, and logs the reason once", async () => {
    const asToday = await syncWhileAIFailsWith(
      new Error("provider timed out"),
    );
    expect(asToday.result).toEqual({ synced: 2, errors: 0 });
    expect(completeMock).toHaveBeenCalledTimes(6);
    warn.mockClear();
    error.mockClear();

    const withConnectionFailure = await syncWhileAIFailsWith(
      new AIConnectionError("invalid_key"),
    );

    expect(completeMock).toHaveBeenCalledTimes(6);
    expect(withConnectionFailure).toEqual(asToday);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0]?.[0])).toContain("user-1");
    expect(String(warn.mock.calls[0]?.[0])).toContain("invalid_key");
    expect(JSON.stringify(warn.mock.calls)).not.toContain(
      AI_CONNECTION_FAILURE_MESSAGES.invalid_key,
    );
    expect(error).not.toHaveBeenCalled();
  });
});
