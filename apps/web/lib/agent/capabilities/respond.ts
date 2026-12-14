/**
 * Respond Capability
 *
 * Wraps the existing SmartReplyService to integrate with the agent framework.
 * Generates reply suggestions for incoming messages.
 */

import { SmartReplyService, type GeneratedReply } from "@/lib/ai/smart-reply";
import type { AgentAction } from "@prisma/client";
import type { AgentContext, AgentEvent, AgentCapability } from "../core/types";

/**
 * Input for the respond capability
 */
export interface RespondInput {
  event: AgentEvent;
  options?: {
    tone?: "professional" | "friendly" | "casual" | "formal";
    length?: "short" | "medium" | "long";
    language?: string;
  };
}

/**
 * Output from the respond capability
 */
export interface RespondOutput {
  replies: GeneratedReply[];
  selectedReply?: GeneratedReply;
  confidence: number;
}

/**
 * RespondCapability - generates auto-replies using SmartReplyService
 */
export class RespondCapability implements AgentCapability<
  RespondInput,
  RespondOutput
> {
  readonly name = "Auto Reply";
  readonly action: AgentAction = "AUTO_REPLY";
  readonly description = "Generates and sends automatic replies to messages";

  private smartReplyService: SmartReplyService;

  constructor() {
    this.smartReplyService = new SmartReplyService();
  }

  /**
   * Check if this capability can handle the event
   */
  canHandle(context: AgentContext, event: AgentEvent): boolean {
    console.log("[RespondCapability] Checking if can handle:", {
      eventType: event.type,
      contentLength: event.payload.content?.length,
      senderEmail: event.payload.sender.email,
      userEmail: context.user.email,
      platform: event.source.platform,
    });

    // Only handle message events
    if (event.type !== "message" && event.type !== "mention") {
      console.log("[RespondCapability] Rejected: not a message/mention event");
      return false;
    }

    // Don't reply to our own messages
    const senderEmail = event.payload.sender.email;
    if (senderEmail && senderEmail === context.user.email) {
      console.log("[RespondCapability] Rejected: own message");
      return false;
    }

    // Must have content to reply to
    if (!event.payload.content || event.payload.content.trim().length === 0) {
      console.log("[RespondCapability] Rejected: no content");
      return false;
    }

    // Don't reply to very short messages (likely reactions or acknowledgments)
    if (event.payload.content.trim().length < 3) {
      console.log("[RespondCapability] Rejected: message too short (<3 chars)");
      return false;
    }

    // Check if we should engage based on conversation context
    const shouldEngage = this.shouldEngageInConversation(context, event);
    if (!shouldEngage.engage) {
      console.log("[RespondCapability] Rejected:", shouldEngage.reason);
      return false;
    }

    console.log("[RespondCapability] Can handle: YES -", shouldEngage.reason);
    return true;
  }

  /**
   * Determine if the agent should engage in this conversation
   *
   * Key rules:
   * - Direct messages: Always engage (iMessage, WhatsApp DM, Matrix DM)
   * - Group chats: Only engage when mentioned or directly addressed
   * - Mentions: Always engage (user was explicitly invoked)
   *
   * Platform-specific behavior:
   * - SLACK: DMs yes, channels only if @mentioned or thread reply
   * - DISCORD: DMs yes, channels only if @mentioned or replied to
   * - WHATSAPP: DMs yes, groups if @mentioned
   * - IMESSAGE: Almost always direct, so engage
   */
  private shouldEngageInConversation(
    context: AgentContext,
    event: AgentEvent,
  ): { engage: boolean; reason: string } {
    const platform = event.source.platform;
    const metadata = event.payload.metadata as
      | Record<string, unknown>
      | undefined;

    // Get the original platform (bridged through Matrix)
    const originalPlatform = (metadata?.originalPlatform ||
      metadata?.bridgeType ||
      platform) as string;

    // Mention events always warrant a response
    if (event.type === "mention") {
      return { engage: true, reason: "User was mentioned" };
    }

    // Check for direct message indicators
    const isDM = this.isDirectMessage(context, event, metadata);
    if (isDM) {
      return { engage: true, reason: `Direct message (${originalPlatform})` };
    }

    // Check if user was mentioned in message content
    const wasMentioned = this.wasUserMentioned(context, event);
    if (wasMentioned) {
      return { engage: true, reason: `User mentioned (${originalPlatform})` };
    }

    // Check if this is a reply to user's message
    const isReplyToUser = this.isReplyToUserMessage(context, event, metadata);
    if (isReplyToUser) {
      return {
        engage: true,
        reason: `Reply to user message (${originalPlatform})`,
      };
    }

    // Platform-specific engagement rules for group chats
    switch (originalPlatform.toUpperCase()) {
      case "IMESSAGE":
        // iMessage is almost always direct communication
        return {
          engage: true,
          reason: "iMessage conversation (typically direct)",
        };

      case "WHATSAPP":
        // WhatsApp groups: need explicit mention
        // Already checked above, so this is a group without mention
        return {
          engage: false,
          reason: "WhatsApp group - no @mention detected",
        };

      case "SLACK":
        // Slack channels: need @mention or thread context
        // Check for thread reply (Slack uses thread_ts)
        if (metadata?.threadTimestamp || metadata?.thread_ts) {
          return { engage: true, reason: "Slack thread context" };
        }
        return {
          engage: false,
          reason: "Slack channel - no @mention or thread context",
        };

      case "DISCORD":
        // Discord channels: need @mention or reply
        return {
          engage: false,
          reason: "Discord channel - no @mention or reply detected",
        };

      case "MATRIX":
        // Native Matrix room (not bridged)
        // Check participant count - small rooms might be group DMs
        const participantCount = metadata?.participantCount as
          | number
          | undefined;
        if (participantCount && participantCount <= 3) {
          return {
            engage: true,
            reason: "Small Matrix room (likely group DM)",
          };
        }
        return {
          engage: false,
          reason: "Matrix room - no direct engagement detected",
        };

      default:
        // Unknown platform - be conservative
        return {
          engage: false,
          reason: `Group chat (${originalPlatform}) - no direct engagement`,
        };
    }
  }

  /**
   * Detect if conversation is a direct message
   */
  private isDirectMessage(
    context: AgentContext,
    event: AgentEvent,
    metadata?: Record<string, unknown>,
  ): boolean {
    // Check metadata flags from various platforms
    if (metadata?.isDM === true || metadata?.is_dm === true) {
      return true;
    }

    // Matrix: Check room type
    if (metadata?.roomType === "dm" || metadata?.isDirect === true) {
      return true;
    }

    // Discord: Check channel type
    if (metadata?.channelType === "DM" || metadata?.channel_type === 1) {
      return true;
    }

    // WhatsApp: Check if it's a private chat (not a group)
    if (metadata?.isGroup === false || metadata?.chatType === "private") {
      return true;
    }

    // Check conversation metadata
    const convMetadata = context.conversation as unknown as {
      metadata?: Record<string, unknown>;
    };
    if (
      convMetadata.metadata?.isDM === true ||
      convMetadata.metadata?.type === "dm"
    ) {
      return true;
    }

    // Heuristic: If conversation only has 2 participants, likely a DM
    // (This requires participant count in context)

    return false;
  }

  /**
   * Check if user was mentioned in the message
   */
  private wasUserMentioned(context: AgentContext, event: AgentEvent): boolean {
    const content = event.payload.content.toLowerCase();
    const userName = context.user.name?.toLowerCase();
    const userEmail = context.user.email?.toLowerCase();

    // Check for @mentions
    if (userName && content.includes(`@${userName}`)) {
      return true;
    }

    // Check for email mention
    if (userEmail && content.includes(userEmail)) {
      return true;
    }

    // Matrix-style mentions: check for Matrix user ID in metadata
    const metadata = event.payload.metadata as
      | Record<string, unknown>
      | undefined;
    const mentions = metadata?.mentions as string[] | undefined;
    if (
      mentions?.some((m) => m === context.user.id || m === context.user.email)
    ) {
      return true;
    }

    return false;
  }

  /**
   * Check if message is a reply to user's previous message
   */
  private isReplyToUserMessage(
    context: AgentContext,
    event: AgentEvent,
    metadata?: Record<string, unknown>,
  ): boolean {
    // Check for reply metadata
    const replyToId =
      metadata?.replyTo ||
      metadata?.reply_to_message_id ||
      metadata?.in_reply_to;
    if (!replyToId) {
      return false;
    }

    // Check if the reply is to a message from the user
    // This requires matching against recent messages
    const userMessages = context.conversation.recentMessages.filter(
      (m) => m.isFromUser,
    );
    return userMessages.some((m) => m.id === replyToId);
  }

  /**
   * Estimate confidence before full execution
   * Uses heuristics to avoid expensive AI calls
   */
  async estimateConfidence(
    context: AgentContext,
    event: AgentEvent,
  ): Promise<number> {
    let confidence = 0.7; // Base confidence

    // Boost for trusted contacts
    if (context.contact?.ruleType === "TRUSTED") {
      confidence += 0.1;
    }

    // Boost for urgent messages
    if (context.signals.urgencyScore && context.signals.urgencyScore > 0.7) {
      confidence += 0.1;
    }

    // Reduce for VIP contacts (need more careful responses)
    if (context.contact?.ruleType === "VIP") {
      confidence -= 0.1;
    }

    // Boost if we have conversation context
    if (context.conversation.recentMessages.length > 2) {
      confidence += 0.05;
    }

    // Reduce if message is very long (complex to reply to)
    if (event.payload.content.length > 1000) {
      confidence -= 0.1;
    }

    // Reduce if message contains questions (may need specific answers)
    const questionCount = (event.payload.content.match(/\?/g) || []).length;
    if (questionCount > 2) {
      confidence -= 0.05 * Math.min(questionCount, 4);
    }

    // Clamp between 0 and 1
    return Math.max(0, Math.min(1, confidence));
  }

  /**
   * Execute the capability - generate replies
   */
  async execute(
    input: RespondInput,
    context: AgentContext,
  ): Promise<RespondOutput> {
    const { event, options = {} } = input;

    // Build conversation context for SmartReplyService
    const conversationContext = context.conversation.recentMessages.map(
      (msg) => ({
        content: msg.content,
        sender: msg.sender,
        isFromMe: msg.isFromUser,
      }),
    );

    // Determine tone based on contact relationship
    const tone = this.determineTone(context, options.tone);

    // Generate replies using the existing service
    const replies = await this.smartReplyService.generateRepliesFromContent(
      { userId: context.user.id },
      event.payload.content,
      event.payload.sender.name,
      conversationContext,
      {
        tone,
        length: options.length ?? "medium",
        language: options.language,
        includeContext: true,
      },
    );

    // Select the best reply based on confidence
    const selectedReply = this.selectBestReply(replies, context);

    // Calculate overall confidence
    const confidence = selectedReply?.confidence ?? 0;

    return {
      replies,
      selectedReply,
      confidence,
    };
  }

  /**
   * Determine appropriate tone based on context
   */
  private determineTone(
    context: AgentContext,
    overrideTone?: "professional" | "friendly" | "casual" | "formal",
  ): "professional" | "friendly" | "casual" | "formal" {
    if (overrideTone) {
      return overrideTone;
    }

    // Use contact relationship to determine tone
    if (context.contact?.ruleType) {
      switch (context.contact.ruleType) {
        case "WORK":
        case "VIP":
          return "professional";
        case "PERSONAL":
          return "friendly";
        case "TRUSTED":
          return "casual";
      }
    }

    // Use platform to determine tone
    switch (context.conversation.platform) {
      case "GMAIL":
        return "professional";
      case "SLACK":
      case "DISCORD":
        return "casual";
      default:
        return "professional";
    }
  }

  /**
   * Select the best reply from generated options
   */
  private selectBestReply(
    replies: GeneratedReply[],
    context: AgentContext,
  ): GeneratedReply | undefined {
    if (replies.length === 0) {
      return undefined;
    }

    // Sort by confidence
    const sorted = [...replies].sort((a, b) => b.confidence - a.confidence);

    // For VIP contacts, prefer more conservative (lower confidence) replies
    // that are less likely to be inappropriate
    if (context.contact?.ruleType === "VIP") {
      // Take the second best if available and confidence is reasonable
      if (sorted.length > 1 && sorted[1].confidence > 0.7) {
        return sorted[1];
      }
    }

    return sorted[0];
  }
}

// Export singleton instance
export const respondCapability = new RespondCapability();
