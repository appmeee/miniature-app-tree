/**
 * Gmail message normalizer.
 * Transforms Gmail API message format to normalized format.
 */

import type { ChannelType } from "@prisma/client";
import type {
  NormalizedMessage,
  NormalizedAttachment,
  GmailMetadata,
  MessagePreview,
} from "../types";
import { getAttachmentType } from "../types";
import { BaseNormalizer } from "./base";
import type { GmailMessage } from "../gmail/client";

/**
 * Gmail-specific message normalizer.
 */
export class GmailNormalizer extends BaseNormalizer<GmailMessage> {
  readonly platform: ChannelType = "GMAIL";

  private currentUserEmail: string;

  constructor(currentUserEmail: string = "") {
    super();
    this.currentUserEmail = currentUserEmail;
  }

  setCurrentUserEmail(email: string): void {
    this.currentUserEmail = email;
  }

  normalize(raw: GmailMessage): NormalizedMessage {
    const sender = this.parseEmailAddress(raw.from);
    const isFromMe = this.isFromCurrentUser(raw.from);

    const platformMetadata: GmailMetadata = {
      type: "GMAIL",
      threadId: raw.threadId,
      messageId: raw.id,
      labelIds: raw.labels,
      subject: raw.subject,
      cc: raw.cc ? this.parseEmailList(raw.cc) : undefined,
    };

    return {
      id: this.generateId(raw.id),
      externalId: raw.id,
      conversationId: raw.threadId, // Gmail threads = conversations
      content: raw.body || raw.snippet,
      contentType: this.detectContentType(raw.body),
      sender: {
        id: this.generateId(sender.email),
        externalId: sender.email,
        name: sender.name || sender.email,
        email: sender.email,
        avatarUrl: undefined, // Gmail doesn't provide avatars
      },
      sentAt: raw.date,
      editedAt: undefined, // Email can't be edited
      threadId: raw.threadId,
      replyToId: undefined, // Would need In-Reply-To header
      attachments: this.normalizeAttachments(raw.attachments),
      reactions: [], // Email doesn't have reactions
      platform: platformMetadata,
      isFromMe,
      isRead: !raw.labels.includes("UNREAD"),
    };
  }

  denormalize(normalized: NormalizedMessage): GmailMessage {
    const platform = normalized.platform as GmailMetadata;

    return {
      id: normalized.externalId,
      threadId: platform.threadId,
      from: normalized.sender.email || normalized.sender.name,
      to: "", // Would need recipient info
      cc: platform.cc?.join(", "),
      subject: platform.subject || "",
      snippet: this.truncate(normalized.content, 200),
      body: normalized.content,
      date: normalized.sentAt,
      attachments: normalized.attachments.map((att) => ({
        filename: att.filename,
        mimeType: att.mimeType,
        size: att.sizeBytes,
        attachmentId: att.id,
      })),
      labels: platform.labelIds,
    };
  }

  normalizePreview(raw: GmailMessage): MessagePreview {
    const sender = this.parseEmailAddress(raw.from);

    return {
      id: this.generateId(raw.id),
      content: raw.snippet || this.truncate(raw.body, 100),
      sender: {
        id: this.generateId(sender.email),
        externalId: sender.email,
        name: sender.name || sender.email,
        email: sender.email,
        avatarUrl: undefined,
      },
      sentAt: raw.date,
      isFromMe: this.isFromCurrentUser(raw.from),
      isRead: !raw.labels.includes("UNREAD"),
      hasAttachments: raw.attachments.length > 0,
      attachmentCount: raw.attachments.length,
    };
  }

  normalizeAttachments(
    rawAttachments: GmailMessage["attachments"],
  ): NormalizedAttachment[] {
    return rawAttachments.map((att) => ({
      id: att.attachmentId,
      type: getAttachmentType(att.mimeType),
      filename: att.filename,
      mimeType: att.mimeType,
      sizeBytes: att.size,
      // Gmail attachments require fetching via API
      url: "", // Would need to construct download URL
      thumbnailUrl: undefined,
    }));
  }

  /**
   * Parse email address from "Name <email@example.com>" format.
   */
  private parseEmailAddress(from: string): { name: string; email: string } {
    // Format: "John Doe <john@example.com>" or just "john@example.com"
    const match = from.match(/^(?:"?([^"<]*)"?\s*)?<?([^<>]+@[^<>]+)>?$/);

    if (match) {
      return {
        name: match[1]?.trim() || "",
        email: match[2]?.trim() || from,
      };
    }

    return {
      name: "",
      email: from,
    };
  }

  /**
   * Parse comma-separated email list.
   */
  private parseEmailList(emailList: string): string[] {
    return emailList.split(",").map((e) => {
      const parsed = this.parseEmailAddress(e.trim());
      return parsed.email;
    });
  }

  /**
   * Check if message is from current user.
   */
  private isFromCurrentUser(from: string): boolean {
    if (!this.currentUserEmail) return false;
    const parsed = this.parseEmailAddress(from);
    return parsed.email.toLowerCase() === this.currentUserEmail.toLowerCase();
  }

  /**
   * Detect content type from body.
   */
  private detectContentType(body: string): "text" | "html" {
    // Simple check for HTML tags
    if (/<[^>]+>/.test(body)) {
      return "html";
    }
    return "text";
  }
}

/**
 * Factory function - requires current user email for isFromMe detection.
 */
export function createGmailNormalizer(
  currentUserEmail: string,
): GmailNormalizer {
  return new GmailNormalizer(currentUserEmail);
}

/**
 * Default instance for cases where email isn't known yet.
 */
let defaultInstance: GmailNormalizer | null = null;

export function getGmailNormalizer(): GmailNormalizer {
  if (!defaultInstance) {
    defaultInstance = new GmailNormalizer();
  }
  return defaultInstance;
}
