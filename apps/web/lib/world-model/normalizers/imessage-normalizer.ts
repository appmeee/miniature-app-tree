/**
 * iMessage Normalizer
 *
 * Transforms iMessage-specific formats (from the desktop bridge) into the unified NormalizedMessage structure.
 * Handles iMessage features like tapbacks (reactions), attachments, group chats, and message effects.
 */

import type { MessageNormalizer, NormalizedMessage } from "./index";

// =============================================================================
// IMESSAGE-SPECIFIC TYPES
// =============================================================================

interface IMessageHandle {
  id: string;
  phoneNumber?: string;
  email?: string;
  displayName?: string;
  isMe: boolean;
}

interface IMessageAttachment {
  guid: string;
  filename: string;
  mimeType: string;
  fileSize: number;
  filePath?: string;
  transferName?: string;
  totalBytes?: number;
  isSticker?: boolean;
  stickerUserInfo?: Record<string, unknown>;
}

interface IMessageTapback {
  type: TapbackType;
  handleId: string;
  timestamp: number;
}

enum TapbackType {
  LOVE = "love",
  LIKE = "like",
  DISLIKE = "dislike",
  LAUGH = "laugh",
  EMPHASIS = "emphasis",
  QUESTION = "question",
}

interface IMessageEffect {
  type:
    | "slam"
    | "loud"
    | "gentle"
    | "invisible"
    | "echo"
    | "spotlight"
    | "balloons"
    | "confetti"
    | "love"
    | "lasers"
    | "fireworks"
    | "celebration";
}

interface IMessageChat {
  guid: string;
  chatIdentifier: string;
  displayName?: string;
  participants: IMessageHandle[];
  isGroup: boolean;
  lastMessageDate?: number;
}

interface IMessageMessage {
  guid: string;
  chatGuid: string;
  handleId: string;
  text: string | null;
  subject?: string;
  attributedBody?: string; // Rich text with formatting
  date: number; // Unix timestamp in nanoseconds from Mac epoch
  dateDelivered?: number;
  dateRead?: number;
  isFromMe: boolean;
  isRead: boolean;
  isDelivered: boolean;
  isSent: boolean;
  hasAttachments: boolean;
  attachments?: IMessageAttachment[];
  tapbacks?: IMessageTapback[];
  effect?: IMessageEffect;
  threadOriginatorGuid?: string; // For inline replies
  threadOriginatorPart?: string;
  associatedMessageGuid?: string; // For tapback associations
  associatedMessageType?: number;
  expressiveSendStyleId?: string;
  replyToGuid?: string;
  groupTitle?: string;
  groupActionType?: number;
  isAudioMessage?: boolean;
  isExpired?: boolean;
  balloonBundleId?: string; // For app-specific messages
  payloadData?: string; // Base64 encoded app data
  error?: number;
  // Chat context (may be included with message)
  chat?: IMessageChat;
  sender?: IMessageHandle;
}

// Mac epoch is 2001-01-01 00:00:00 UTC
const MAC_EPOCH_OFFSET = 978307200000; // milliseconds

// =============================================================================
// IMESSAGE NORMALIZER
// =============================================================================

export class IMessageNormalizer implements MessageNormalizer {
  /**
   * Convert Mac epoch nanoseconds to Unix milliseconds
   * iMessage stores dates as nanoseconds since 2001-01-01 00:00:00 UTC
   */
  private parseIMessageTimestamp(nanoseconds: number): number {
    // Convert nanoseconds to milliseconds and add Mac epoch offset
    const milliseconds = Math.floor(nanoseconds / 1000000);
    return milliseconds + MAC_EPOCH_OFFSET;
  }

  /**
   * Parse attributed body (rich text) to extract plain text
   * The attributedBody contains NSAttributedString data
   */
  private parseAttributedBody(
    attributedBody: string | undefined,
  ): string | null {
    if (!attributedBody) return null;

    // Basic extraction - the attributed body often contains the text
    // In a real implementation, this would parse the NSAttributedString format
    // For now, we'll return it as-is since it often contains readable text
    return attributedBody;
  }

  /**
   * Parse mentions from iMessage text
   * iMessage uses special Unicode characters for mentions in some contexts
   */
  private parseIMessageText(text: string | null): {
    cleanText: string;
    mentions: string[];
  } {
    if (!text) {
      return { cleanText: "", mentions: [] };
    }

    const mentions: string[] = [];
    const cleanText = text;

    // iMessage mentions are typically inline with no special markup in plain text
    // They're stored in the attributed body, so we just return the text as-is
    // Mentions would be extracted from the attributed body in a full implementation

    return { cleanText, mentions };
  }

  /**
   * Extract contact identifier (phone or email) from handle
   */
  private getContactIdentifier(
    handle: IMessageHandle | undefined,
    handleId: string,
  ): {
    id: string;
    email?: string;
    handle?: string;
  } {
    if (handle) {
      return {
        id: handle.id,
        email: handle.email,
        handle: handle.phoneNumber || handle.email,
      };
    }

    // Parse handle ID format: can be phone number or email
    if (handleId.includes("@")) {
      return {
        id: handleId,
        email: handleId,
        handle: handleId,
      };
    }

    // Assume it's a phone number
    return {
      id: handleId,
      handle: handleId,
    };
  }

  /**
   * Map tapback type to emoji representation
   */
  private tapbackToEmoji(type: TapbackType): string {
    const emojiMap: Record<TapbackType, string> = {
      [TapbackType.LOVE]: "heart",
      [TapbackType.LIKE]: "thumbsup",
      [TapbackType.DISLIKE]: "thumbsdown",
      [TapbackType.LAUGH]: "laugh",
      [TapbackType.EMPHASIS]: "exclamation",
      [TapbackType.QUESTION]: "question",
    };
    return emojiMap[type] || type;
  }

  /**
   * Determine thread ID based on message structure
   */
  private getThreadId(msg: IMessageMessage): string {
    // If this is a reply to another message, use that as thread root
    if (msg.threadOriginatorGuid) {
      return `imessage_thread_${msg.threadOriginatorGuid}`;
    }

    // Use the chat GUID as the thread ID
    return `imessage_chat_${msg.chatGuid}`;
  }

  /**
   * Normalize an iMessage to the unified format
   */
  normalize(rawMessage: unknown): NormalizedMessage {
    const msg = rawMessage as IMessageMessage;

    // Validate required fields
    if (!msg.guid || !msg.chatGuid) {
      throw new Error(
        "Invalid iMessage: missing required fields (guid, chatGuid)",
      );
    }

    // Parse the message text
    const textSource =
      msg.text || this.parseAttributedBody(msg.attributedBody) || "";
    const { cleanText } = this.parseIMessageText(textSource);

    // Build sender information
    const senderInfo = this.getContactIdentifier(msg.sender, msg.handleId);
    const from = {
      id: msg.isFromMe ? "me" : senderInfo.id,
      name: msg.sender?.displayName,
      email: senderInfo.email,
      handle: senderInfo.handle,
    };

    // Build recipient list from chat participants
    const to: NormalizedMessage["to"] = [];
    if (msg.chat?.participants) {
      for (const participant of msg.chat.participants) {
        if (!participant.isMe) {
          const participantInfo = this.getContactIdentifier(
            participant,
            participant.id,
          );
          to.push({
            id: participantInfo.id,
            name: participant.displayName,
            email: participantInfo.email,
            handle: participantInfo.handle,
          });
        }
      }
    }

    // Normalize attachments
    const attachments: NormalizedMessage["attachments"] = [];
    if (msg.attachments) {
      for (const att of msg.attachments) {
        attachments.push({
          id: att.guid,
          name: att.filename || att.transferName || "attachment",
          mimeType: att.mimeType || "application/octet-stream",
          size: att.fileSize || att.totalBytes || 0,
          url: att.filePath,
        });
      }
    }

    // Convert tapbacks to a standardized reaction format
    const reactions = msg.tapbacks?.map((tapback) => ({
      type: this.tapbackToEmoji(tapback.type),
      userId: tapback.handleId,
      timestamp: this.parseIMessageTimestamp(tapback.timestamp),
    }));

    // Build metadata with iMessage-specific fields
    const metadata: Record<string, unknown> = {
      chatGuid: msg.chatGuid,
      isFromMe: msg.isFromMe,
      isDelivered: msg.isDelivered,
      isSent: msg.isSent,
      dateDelivered: msg.dateDelivered
        ? this.parseIMessageTimestamp(msg.dateDelivered)
        : undefined,
      dateRead: msg.dateRead
        ? this.parseIMessageTimestamp(msg.dateRead)
        : undefined,
      tapbacks: reactions,
      effect: msg.effect,
      threadOriginatorGuid: msg.threadOriginatorGuid,
      replyToGuid: msg.replyToGuid,
      isGroup: msg.chat?.isGroup,
      groupTitle: msg.groupTitle || msg.chat?.displayName,
      isAudioMessage: msg.isAudioMessage,
      isExpired: msg.isExpired,
      balloonBundleId: msg.balloonBundleId,
      error: msg.error,
      expressiveSendStyleId: msg.expressiveSendStyleId,
    };

    // Remove undefined values from metadata
    for (const key of Object.keys(metadata)) {
      if (metadata[key] === undefined) {
        delete metadata[key];
      }
    }

    return {
      id: `imessage_${msg.guid}`,
      threadId: this.getThreadId(msg),
      channel: "imessage",
      from,
      to,
      content: {
        text: cleanText,
        subject: msg.subject,
      },
      attachments,
      timestamp: this.parseIMessageTimestamp(msg.date),
      isRead: msg.isRead,
      metadata,
    };
  }

  /**
   * Convert a normalized message back to iMessage format for sending
   */
  denormalize(normalized: NormalizedMessage): Record<string, unknown> {
    const metadata = normalized.metadata as Record<string, unknown>;

    // Build recipients from the to array
    const recipients = normalized.to.map((r) => r.handle || r.email || r.id);

    // Build the iMessage structure for sending via the desktop bridge
    const iMessage: Record<string, unknown> = {
      text: normalized.content.text,
      recipients,
      chatGuid: metadata?.chatGuid,
    };

    // Add subject if present (for MMS-style messages)
    if (normalized.content.subject) {
      iMessage.subject = normalized.content.subject;
    }

    // Add reply reference if this is a reply
    if (metadata?.replyToGuid) {
      iMessage.replyToGuid = metadata.replyToGuid;
    }

    // Add effect if specified
    if (metadata?.effect) {
      iMessage.effect = metadata.effect;
    }

    // Note: Attachments would need to be handled separately with file paths

    return iMessage;
  }
}
