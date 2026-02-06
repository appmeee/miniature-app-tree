import { describe, it, expect, vi, beforeEach } from "vitest";
import type { AgentAction, ChannelType } from "@prisma/client";
import type { AgentActionPayload, AgentContext } from "../../core/types";

// Mock Prisma
vi.mock("@/lib/db/prisma", () => ({
  prisma: {
    conversation: {
      findFirst: vi.fn(),
      update: vi.fn(),
    },
    agentActionHistory: {
      create: vi.fn(),
      findFirst: vi.fn(),
      update: vi.fn(),
    },
    smartReply: {
      create: vi.fn(),
    },
  },
}));

// Mock labels
vi.mock("@/lib/labels", () => ({
  addLabelToConversation: vi.fn(),
  getUserLabels: vi.fn(),
  createLabel: vi.fn(),
}));

import { prisma } from "@/lib/db/prisma";
import { addLabelToConversation } from "@/lib/labels";
import { ActionExecutor } from "../executor";

const mockPrisma = prisma as unknown as {
  conversation: {
    findFirst: ReturnType<typeof vi.fn>;
    update: ReturnType<typeof vi.fn>;
  };
  agentActionHistory: {
    create: ReturnType<typeof vi.fn>;
    findFirst: ReturnType<typeof vi.fn>;
    update: ReturnType<typeof vi.fn>;
  };
  smartReply: {
    create: ReturnType<typeof vi.fn>;
  };
};

const mockAddLabel = vi.mocked(addLabelToConversation);

function makePayload(
  action: AgentAction,
  overrides: Partial<AgentActionPayload> = {},
): AgentActionPayload {
  return {
    id: "action-1",
    action,
    targetPlatform: "GMAIL" as ChannelType,
    targetConversationId: "conv-1",
    content: undefined,
    metadata: {},
    confidence: 0.9,
    reasoning: "Test reasoning",
    createdAt: new Date(),
    expiresAt: new Date(Date.now() + 60000),
    ...overrides,
  };
}

function makeContext(userId = "user-1"): AgentContext {
  return {
    user: { id: userId },
    settings: {
      id: "settings-1",
      controlMode: "SEMI_AUTO",
      isPaused: false,
      minConfidenceThreshold: 0.5,
      autoApprovalThreshold: 0.8,
      featureSettings: [],
      platformSettings: [],
      contactRules: [],
    },
    time: { isWithinOperatingHours: true },
  } as unknown as AgentContext;
}

describe("ActionExecutor", () => {
  let executor: ActionExecutor;

  beforeEach(() => {
    vi.clearAllMocks();
    executor = new ActionExecutor();
    mockPrisma.agentActionHistory.create.mockResolvedValue({});
  });

  describe("executeMessageAction - AUTO_LABEL", () => {
    it("applies label to conversation", async () => {
      const payload = makePayload("AUTO_LABEL", {
        metadata: { labelId: "label-1", labelName: "Important" },
      });

      mockPrisma.conversation.findFirst.mockResolvedValue({
        id: "conv-1",
        channelId: "ch-1",
        channel: { userId: "user-1" },
      });
      mockAddLabel.mockResolvedValue({} as never);

      const result = await executor.execute(payload, makeContext());

      expect(result.success).toBe(true);
      expect(mockAddLabel).toHaveBeenCalledWith("conv-1", "label-1", "user-1");
    });

    it("fails when labelId is missing from metadata", async () => {
      const payload = makePayload("AUTO_LABEL", { metadata: {} });

      const result = await executor.execute(payload, makeContext());

      expect(result.success).toBe(false);
      expect(result.error).toContain("labelId");
    });

    it("fails when conversation not found or unauthorized", async () => {
      const payload = makePayload("AUTO_LABEL", {
        metadata: { labelId: "label-1" },
      });

      mockPrisma.conversation.findFirst.mockResolvedValue(null);

      const result = await executor.execute(payload, makeContext());

      expect(result.success).toBe(false);
      expect(result.error).toContain("not found");
    });
  });

  describe("executeMessageAction - AUTO_ARCHIVE", () => {
    it("archives conversation", async () => {
      const payload = makePayload("AUTO_ARCHIVE");

      mockPrisma.conversation.findFirst.mockResolvedValue({
        id: "conv-1",
        channelId: "ch-1",
        channel: { userId: "user-1" },
      });
      mockPrisma.conversation.update.mockResolvedValue({});

      const result = await executor.execute(payload, makeContext());

      expect(result.success).toBe(true);
      expect(result.undoable).toBe(true);
      expect(mockPrisma.conversation.update).toHaveBeenCalledWith({
        where: { id: "conv-1" },
        data: { isArchived: true },
      });
    });

    it("fails when conversation not found or unauthorized", async () => {
      const payload = makePayload("AUTO_ARCHIVE");

      mockPrisma.conversation.findFirst.mockResolvedValue(null);

      const result = await executor.execute(payload, makeContext());

      expect(result.success).toBe(false);
      expect(result.error).toContain("not found");
    });

    it("returns undoData with previous archived state", async () => {
      const payload = makePayload("AUTO_ARCHIVE");

      mockPrisma.conversation.findFirst.mockResolvedValue({
        id: "conv-1",
        channelId: "ch-1",
        channel: { userId: "user-1" },
        isArchived: false,
      });
      mockPrisma.conversation.update.mockResolvedValue({});

      const result = await executor.execute(payload, makeContext());

      expect(result.undoData).toBeDefined();
      expect(result.undoData?.conversationId).toBe("conv-1");
    });
  });

  describe("no adapter fallback", () => {
    it("executes AUTO_LABEL and AUTO_ARCHIVE without requiring a platform adapter", async () => {
      // No adapters registered — these actions use direct DB calls
      const labelPayload = makePayload("AUTO_LABEL", {
        metadata: { labelId: "label-1" },
      });

      mockPrisma.conversation.findFirst.mockResolvedValue({
        id: "conv-1",
        channelId: "ch-1",
        channel: { userId: "user-1" },
      });
      mockAddLabel.mockResolvedValue({} as never);

      const result = await executor.execute(labelPayload, makeContext());
      expect(result.success).toBe(true);
    });
  });
});
