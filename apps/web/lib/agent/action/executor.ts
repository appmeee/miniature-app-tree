/**
 * Action Executor
 *
 * Executes agent actions through platform adapters. Handles:
 * - Platform-specific message sending
 * - Action history logging
 * - Undo capability where supported
 */

import { prisma } from "@/lib/db/prisma";
import type { ChannelType } from "@prisma/client";
import type {
  AgentActionPayload,
  ActionResult,
  PlatformAdapter,
  AgentContext,
} from "../core/types";
import { addLabelToConversation } from "@/lib/labels";

/**
 * Action Executor - coordinates action execution across platforms
 */
export class ActionExecutor {
  private adapters: Map<ChannelType, PlatformAdapter> = new Map();

  /**
   * Register a platform adapter
   */
  registerAdapter(adapter: PlatformAdapter): void {
    this.adapters.set(adapter.platform, adapter);
  }

  /**
   * Get a registered adapter
   */
  getAdapter(platform: ChannelType): PlatformAdapter | undefined {
    return this.adapters.get(platform);
  }

  /**
   * Execute an approved action
   */
  async execute(
    payload: AgentActionPayload,
    context: AgentContext,
  ): Promise<ActionResult> {
    const startTime = Date.now();

    try {
      // Execute based on action type
      let result: ActionResult;

      switch (payload.action) {
        // DB-only actions — no platform adapter needed
        case "AUTO_LABEL":
          result = await this.executeLabel(payload, context.user.id);
          break;

        case "AUTO_ARCHIVE":
          result = await this.executeArchive(payload, context.user.id);
          break;

        // Platform adapter actions
        case "AUTO_REPLY":
        case "AUTO_DRAFT":
        default: {
          const adapter = this.adapters.get(payload.targetPlatform);
          if (!adapter) {
            result = {
              success: false,
              actionId: payload.id,
              error: `No adapter registered for platform: ${payload.targetPlatform}`,
              undoable: false,
            };
            break;
          }

          if (payload.action === "AUTO_REPLY") {
            result = await this.executeReply(payload, adapter, context.user.id);
          } else if (payload.action === "AUTO_DRAFT") {
            result = await this.executeDraft(payload, context);
          } else {
            result = {
              success: false,
              actionId: payload.id,
              error: `Action type not yet implemented: ${payload.action}`,
              undoable: false,
            };
          }
          break;
        }
      }

      // Log execution
      await this.logExecution(payload, result, Date.now() - startTime, context);

      return result;
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : "Unknown error";

      await this.logExecution(
        payload,
        {
          success: false,
          actionId: payload.id,
          error: errorMessage,
          undoable: false,
        },
        Date.now() - startTime,
        context,
      );

      return {
        success: false,
        actionId: payload.id,
        error: errorMessage,
        undoable: false,
      };
    }
  }

  /**
   * Execute a reply action
   */
  private async executeReply(
    payload: AgentActionPayload,
    adapter: PlatformAdapter,
    userId?: string,
  ): Promise<ActionResult> {
    if (!payload.content) {
      return {
        success: false,
        actionId: payload.id,
        error: "No content provided for reply",
        undoable: false,
      };
    }

    // Get channelId from the conversation WITH ownership verification
    const conversation = await prisma.conversation.findFirst({
      where: {
        id: payload.targetConversationId,
        // SECURITY: Verify user owns this channel
        channel: userId ? { userId } : undefined,
      },
      select: {
        channelId: true,
        channel: { select: { userId: true } },
      },
    });

    if (!conversation) {
      return {
        success: false,
        actionId: payload.id,
        error: `Conversation not found or unauthorized: ${payload.targetConversationId}`,
        undoable: false,
      };
    }

    const result = await adapter.sendMessage(
      conversation.channelId,
      payload.targetConversationId,
      payload.content,
      payload.metadata,
    );

    return {
      success: true,
      actionId: payload.id,
      executedAt: new Date(),
      platformMessageId: result.messageId,
      undoable: adapter.canUndo("AUTO_REPLY"),
      undoData: {
        messageId: result.messageId,
        conversationId: payload.targetConversationId,
      },
    };
  }

  /**
   * Execute a draft action (save draft without sending)
   */
  private async executeDraft(
    payload: AgentActionPayload,
    context: AgentContext,
  ): Promise<ActionResult> {
    if (!payload.content) {
      return {
        success: false,
        actionId: payload.id,
        error: "No content provided for draft",
        undoable: false,
      };
    }

    // SmartReply requires a messageId - skip if not provided
    if (!payload.targetMessageId) {
      return {
        success: false,
        actionId: payload.id,
        error: "Draft requires a target message",
        undoable: false,
      };
    }

    // Save as a SmartReply suggestion
    const smartReply = await prisma.smartReply.create({
      data: {
        userId: context.user.id,
        messageId: payload.targetMessageId,
        suggestion: payload.content,
        confidence: payload.confidence,
        isUsed: false,
      },
    });

    return {
      success: true,
      actionId: payload.id,
      executedAt: new Date(),
      platformMessageId: smartReply.id,
      undoable: true,
      undoData: {
        smartReplyId: smartReply.id,
      },
    };
  }

  private async executeLabel(
    payload: AgentActionPayload,
    userId: string,
  ): Promise<ActionResult> {
    const labelId = payload.metadata?.labelId as string | undefined;
    if (!labelId) {
      return {
        success: false,
        actionId: payload.id,
        error: "Missing labelId in metadata",
        undoable: false,
      };
    }

    const conversation = await prisma.conversation.findFirst({
      where: {
        id: payload.targetConversationId,
        channel: { userId },
      },
      select: { id: true },
    });

    if (!conversation) {
      return {
        success: false,
        actionId: payload.id,
        error: `Conversation not found or unauthorized: ${payload.targetConversationId}`,
        undoable: false,
      };
    }

    await addLabelToConversation(conversation.id, labelId, userId);

    return {
      success: true,
      actionId: payload.id,
      executedAt: new Date(),
      undoable: true,
      undoData: {
        conversationId: conversation.id,
        labelId,
      },
    };
  }

  private async executeArchive(
    payload: AgentActionPayload,
    userId: string,
  ): Promise<ActionResult> {
    const conversation = await prisma.conversation.findFirst({
      where: {
        id: payload.targetConversationId,
        channel: { userId },
      },
      select: { id: true, isArchived: true },
    });

    if (!conversation) {
      return {
        success: false,
        actionId: payload.id,
        error: `Conversation not found or unauthorized: ${payload.targetConversationId}`,
        undoable: false,
      };
    }

    await prisma.conversation.update({
      where: { id: conversation.id },
      data: { isArchived: true },
    });

    return {
      success: true,
      actionId: payload.id,
      executedAt: new Date(),
      undoable: true,
      undoData: {
        conversationId: conversation.id,
        previousArchived: conversation.isArchived,
      },
    };
  }

  /**
   * Undo a previously executed action
   */
  async undo(
    actionId: string,
    userId: string,
  ): Promise<{ success: boolean; error?: string }> {
    // Find the action in history
    const action = await prisma.agentActionHistory.findFirst({
      where: {
        id: actionId,
        agentSettings: { userId },
        status: "APPROVED",
        undoneAt: null,
      },
    });

    if (!action) {
      return { success: false, error: "Action not found or already undone" };
    }

    if (!action.platform) {
      return { success: false, error: "Action has no platform specified" };
    }

    // Get adapter and attempt undo
    const adapter = this.adapters.get(action.platform);
    if (!adapter || !adapter.canUndo(action.action)) {
      return { success: false, error: "Action cannot be undone" };
    }

    if (adapter.undoAction) {
      // Since we don't store undoData, we have to work with what we have
      const undoData = {
        messageId: action.messageId,
        conversationId: action.conversationId,
      };
      const success = await adapter.undoAction(actionId, undoData);

      if (success) {
        await prisma.agentActionHistory.update({
          where: { id: actionId },
          data: { undoneAt: new Date() },
        });
      }

      return { success };
    }

    return { success: false, error: "Undo not implemented for this adapter" };
  }

  /**
   * Log action execution to history
   */
  private async logExecution(
    payload: AgentActionPayload,
    result: ActionResult,
    _durationMs: number,
    context: AgentContext,
  ): Promise<void> {
    try {
      await prisma.agentActionHistory.create({
        data: {
          agentSettingsId: context.settings.id,
          action: payload.action,
          status: result.success ? "APPROVED" : "REJECTED",
          proposedContent: payload.content,
          executedContent: result.success ? payload.content : undefined,
          confidence: payload.confidence,
          reasoning: payload.reasoning,
          platform: payload.targetPlatform,
          conversationId: payload.targetConversationId,
          messageId: payload.targetMessageId,
          wasModified: false,
          executedAt: result.executedAt,
        },
      });
    } catch (error) {
      console.error("[ActionExecutor] Error logging execution:", error);
    }
  }
}

// Export singleton instance
export const actionExecutor = new ActionExecutor();
