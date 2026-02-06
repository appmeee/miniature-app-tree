/**
 * Matrix Message Normalizer
 *
 * Transforms Matrix event formats into the unified NormalizedMessage structure.
 * Handles Matrix-specific features like room events, encrypted messages, reactions, replies, and threads.
 */

import type { MessageNormalizer, NormalizedMessage } from "./index";

// =============================================================================
// MATRIX-SPECIFIC TYPES
// =============================================================================

interface MatrixUser {
  user_id: string; // @user:server.com format
  display_name?: string;
  avatar_url?: string; // mxc:// URL
}

interface MatrixContent {
  msgtype?: string;
  body: string;
  format?: string;
  formatted_body?: string;
  // File/media content
  url?: string; // mxc:// URL
  info?: {
    mimetype?: string;
    size?: number;
    w?: number;
    h?: number;
    duration?: number;
    thumbnail_url?: string;
    thumbnail_info?: {
      mimetype?: string;
      size?: number;
      w?: number;
      h?: number;
    };
  };
  file?: {
    url: string;
    mimetype?: string;
    size?: number;
    v?: string;
  };
  // Reply content
  "m.relates_to"?: MatrixRelatesTo;
  "m.new_content"?: MatrixContent;
  // Location
  geo_uri?: string;
  // Additional fields for specific message types
  membership?: string;
  displayname?: string;
  avatar_url?: string;
}

interface MatrixRelatesTo {
  rel_type?: string; // 'm.replace', 'm.annotation', 'm.thread', 'm.reference'
  event_id?: string;
  key?: string; // For reactions
  "m.in_reply_to"?: {
    event_id: string;
  };
  is_falling_back?: boolean;
}

interface MatrixUnsigned {
  age?: number;
  transaction_id?: string;
  prev_content?: MatrixContent;
  redacted_because?: MatrixEvent;
  "m.relations"?: {
    "m.annotation"?: {
      chunk: Array<{
        type: string;
        key: string;
        count: number;
      }>;
    };
    "m.thread"?: {
      latest_event: MatrixEvent;
      count: number;
      current_user_participated: boolean;
    };
  };
}

interface MatrixEvent {
  event_id: string;
  type: string;
  room_id: string;
  sender: string;
  origin_server_ts: number; // Unix timestamp in milliseconds
  content: MatrixContent;
  unsigned?: MatrixUnsigned;
  state_key?: string; // For state events
  // Encryption-related
  algorithm?: string;
  ciphertext?: string;
  device_id?: string;
  sender_key?: string;
  session_id?: string;
}

interface MatrixRoom {
  room_id: string;
  name?: string;
  topic?: string;
  canonical_alias?: string;
  members?: MatrixUser[];
  is_direct?: boolean;
  avatar_url?: string;
}

// Extended event with room context
interface MatrixEventWithContext extends MatrixEvent {
  room?: MatrixRoom;
  senderProfile?: MatrixUser;
}

// Matrix message types
const MATRIX_MESSAGE_TYPES = {
  TEXT: "m.text",
  EMOTE: "m.emote",
  NOTICE: "m.notice",
  IMAGE: "m.image",
  FILE: "m.file",
  AUDIO: "m.audio",
  VIDEO: "m.video",
  LOCATION: "m.location",
} as const;

// Matrix event types
const MATRIX_EVENT_TYPES = {
  MESSAGE: "m.room.message",
  ENCRYPTED: "m.room.encrypted",
  REACTION: "m.reaction",
  REDACTION: "m.room.redaction",
  MEMBER: "m.room.member",
  NAME: "m.room.name",
  TOPIC: "m.room.topic",
  CREATE: "m.room.create",
} as const;

// =============================================================================
// MATRIX NORMALIZER
// =============================================================================

export class MatrixNormalizer implements MessageNormalizer {
  /**
   * Parse Matrix user ID to extract username and server
   * Format: @username:server.com
   */
  private parseUserId(userId: string): { username: string; server: string } {
    const match = userId.match(/^@([^:]+):(.+)$/);
    if (match) {
      return { username: match[1], server: match[2] };
    }
    return { username: userId, server: "" };
  }

  /**
   * Convert mxc:// URL to HTTP URL
   * Format: mxc://server/media_id -> https://server/_matrix/media/v3/download/server/media_id
   */
  private mxcToHttp(
    mxcUrl: string | undefined,
    homeserver?: string,
  ): string | undefined {
    if (!mxcUrl || !mxcUrl.startsWith("mxc://")) return undefined;

    const match = mxcUrl.match(/^mxc:\/\/([^/]+)\/(.+)$/);
    if (!match) return undefined;

    const server = homeserver || match[1];
    return `https://${server}/_matrix/media/v3/download/${match[1]}/${match[2]}`;
  }

  /**
   * Parse Matrix formatted body (org.matrix.custom.html) to extract mentions
   * Matrix format: <a href="https://matrix.to/#/@user:server">Display Name</a>
   */
  private parseFormattedBody(formattedBody: string | undefined): {
    cleanHtml: string;
    mentions: string[];
  } {
    if (!formattedBody) {
      return { cleanHtml: "", mentions: [] };
    }

    const mentions: string[] = [];
    let cleanHtml = formattedBody;

    // Extract mentions from matrix.to links
    const mentionRegex =
      /<a href="https:\/\/matrix\.to\/#\/(@[^"]+)"[^>]*>([^<]*)<\/a>/g;
    let match;
    while ((match = mentionRegex.exec(formattedBody)) !== null) {
      mentions.push(match[1]);
    }

    // Convert matrix.to links to simple @mentions for cleaner text
    cleanHtml = cleanHtml.replace(mentionRegex, "@$2");

    return { cleanHtml, mentions };
  }

  /**
   * Strip HTML tags to get plain text
   */
  private stripHtml(html: string): string {
    return html
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<p>/gi, "")
      .replace(/<\/p>/gi, "\n")
      .replace(/<[^>]+>/g, "")
      .replace(/&nbsp;/g, " ")
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .trim();
  }

  /**
   * Determine thread ID based on event relations
   */
  private getThreadId(event: MatrixEvent): string {
    const relatesTo = event.content?.["m.relates_to"];

    // If part of a thread, use thread root
    if (relatesTo?.rel_type === "m.thread" && relatesTo.event_id) {
      return `matrix_thread_${relatesTo.event_id}`;
    }

    // If this is a reply, use the replied-to event as context
    if (relatesTo?.["m.in_reply_to"]?.event_id) {
      return `matrix_reply_${relatesTo["m.in_reply_to"].event_id}`;
    }

    // Default to room ID as thread
    return `matrix_room_${event.room_id}`;
  }

  /**
   * Extract attachments from Matrix media events
   */
  private extractAttachments(
    event: MatrixEvent,
  ): NormalizedMessage["attachments"] {
    const attachments: NormalizedMessage["attachments"] = [];
    const content = event.content;
    const msgtype = content.msgtype;

    // Check if this is a media message
    if (
      msgtype === MATRIX_MESSAGE_TYPES.IMAGE ||
      msgtype === MATRIX_MESSAGE_TYPES.FILE ||
      msgtype === MATRIX_MESSAGE_TYPES.AUDIO ||
      msgtype === MATRIX_MESSAGE_TYPES.VIDEO
    ) {
      const url = content.url || content.file?.url;
      const info = content.info;

      if (url) {
        attachments.push({
          id: event.event_id,
          name: content.body || "attachment",
          mimeType:
            info?.mimetype ||
            content.file?.mimetype ||
            "application/octet-stream",
          size: info?.size || content.file?.size || 0,
          url: this.mxcToHttp(url),
        });
      }
    }

    return attachments;
  }

  /**
   * Check if event represents a read message
   */
  private isMessageRead(_event: MatrixEvent): boolean {
    // Matrix read receipts are separate events, so we'd need room state
    // For now, assume all messages are read (would be updated by sync)
    return true;
  }

  /**
   * Normalize a Matrix event to the unified format
   */
  normalize(rawMessage: unknown): NormalizedMessage {
    const event = rawMessage as MatrixEventWithContext;

    // Validate required fields
    if (!event.event_id || !event.room_id || !event.sender) {
      throw new Error(
        "Invalid Matrix event: missing required fields (event_id, room_id, sender)",
      );
    }

    // Skip non-message events or handle them specially
    if (
      event.type !== MATRIX_EVENT_TYPES.MESSAGE &&
      event.type !== MATRIX_EVENT_TYPES.ENCRYPTED
    ) {
      // For state events, include the state change in the text
      const stateText = this.getStateEventText(event);
      return this.createSystemMessage(event, stateText);
    }

    // Parse sender information
    const { username } = this.parseUserId(event.sender);
    const from = {
      id: event.sender,
      name: event.senderProfile?.display_name || username,
      handle: username,
    };

    // Build recipient list from room members
    const to: NormalizedMessage["to"] = [];
    if (event.room?.members) {
      for (const member of event.room.members) {
        if (member.user_id !== event.sender) {
          const { username: memberUsername } = this.parseUserId(member.user_id);
          to.push({
            id: member.user_id,
            name: member.display_name || memberUsername,
            handle: memberUsername,
          });
        }
      }
    }

    // Extract text content
    let text = event.content.body || "";
    let html: string | undefined;

    // Handle formatted body
    if (
      event.content.format === "org.matrix.custom.html" &&
      event.content.formatted_body
    ) {
      const { cleanHtml } = this.parseFormattedBody(
        event.content.formatted_body,
      );
      html = event.content.formatted_body;
      // Use plain body or strip HTML if body is missing
      if (!text && cleanHtml) {
        text = this.stripHtml(cleanHtml);
      }
    }

    // Handle edited messages
    if (event.content["m.new_content"]) {
      text = event.content["m.new_content"].body || text;
      if (event.content["m.new_content"].formatted_body) {
        html = event.content["m.new_content"].formatted_body;
      }
    }

    // Extract attachments
    const attachments = this.extractAttachments(event);

    // Extract reactions from unsigned data
    const reactions = event.unsigned?.["m.relations"]?.[
      "m.annotation"
    ]?.chunk?.map((r) => ({
      key: r.key,
      count: r.count,
    }));

    // Extract thread info
    const threadInfo = event.unsigned?.["m.relations"]?.["m.thread"];

    // Build metadata with Matrix-specific fields
    const metadata: Record<string, unknown> = {
      roomId: event.room_id,
      eventType: event.type,
      msgtype: event.content.msgtype,
      roomName: event.room?.name,
      roomAlias: event.room?.canonical_alias,
      isDirect: event.room?.is_direct,
      reactions,
      relatesTo: event.content["m.relates_to"],
      threadInfo: threadInfo
        ? {
            count: threadInfo.count,
            participated: threadInfo.current_user_participated,
          }
        : undefined,
      isEncrypted: event.type === MATRIX_EVENT_TYPES.ENCRYPTED,
      isEdited: !!event.content["m.new_content"],
      age: event.unsigned?.age,
    };

    // Remove undefined values from metadata
    for (const key of Object.keys(metadata)) {
      if (metadata[key] === undefined) {
        delete metadata[key];
      }
    }

    return {
      id: `matrix_${event.event_id}`,
      threadId: this.getThreadId(event),
      channel: "matrix",
      from,
      to,
      content: {
        text,
        html,
      },
      attachments,
      timestamp: event.origin_server_ts,
      isRead: this.isMessageRead(event),
      metadata,
    };
  }

  /**
   * Get human-readable text for state events
   */
  private getStateEventText(event: MatrixEvent): string {
    const { username } = this.parseUserId(event.sender);

    switch (event.type) {
      case MATRIX_EVENT_TYPES.MEMBER: {
        const membership = event.content.membership;
        const displayName = event.content.displayname || username;
        switch (membership) {
          case "join":
            return `${displayName} joined the room`;
          case "leave":
            return `${displayName} left the room`;
          case "invite":
            return `${displayName} was invited`;
          case "ban":
            return `${displayName} was banned`;
          default:
            return `${displayName} membership changed to ${membership}`;
        }
      }
      case MATRIX_EVENT_TYPES.NAME:
        return `Room name changed to "${event.content.body}"`;
      case MATRIX_EVENT_TYPES.TOPIC:
        return `Room topic changed to "${event.content.body}"`;
      default:
        return `[${event.type}]`;
    }
  }

  /**
   * Create a system message for non-message events
   */
  private createSystemMessage(
    event: MatrixEvent,
    text: string,
  ): NormalizedMessage {
    return {
      id: `matrix_${event.event_id}`,
      threadId: `matrix_room_${event.room_id}`,
      channel: "matrix",
      from: {
        id: "system",
        name: "System",
      },
      to: [],
      content: { text },
      attachments: [],
      timestamp: event.origin_server_ts,
      isRead: true,
      metadata: {
        eventType: event.type,
        isSystemMessage: true,
        sender: event.sender,
        stateKey: event.state_key,
      },
    };
  }

  /**
   * Convert a normalized message back to Matrix event format for sending
   */
  denormalize(normalized: NormalizedMessage): Record<string, unknown> {
    const metadata = normalized.metadata as Record<string, unknown>;

    // Determine message type
    let msgtype: string = MATRIX_MESSAGE_TYPES.TEXT;
    if (normalized.attachments.length > 0) {
      const att = normalized.attachments[0];
      if (att.mimeType.startsWith("image/")) {
        msgtype = MATRIX_MESSAGE_TYPES.IMAGE;
      } else if (att.mimeType.startsWith("audio/")) {
        msgtype = MATRIX_MESSAGE_TYPES.AUDIO;
      } else if (att.mimeType.startsWith("video/")) {
        msgtype = MATRIX_MESSAGE_TYPES.VIDEO;
      } else {
        msgtype = MATRIX_MESSAGE_TYPES.FILE;
      }
    }

    // Build the Matrix event content
    const content: Record<string, unknown> = {
      msgtype,
      body: normalized.content.text,
    };

    // Add HTML formatting if present
    if (normalized.content.html) {
      content.format = "org.matrix.custom.html";
      content.formatted_body = normalized.content.html;
    }

    // Add reply reference if present
    if (metadata?.relatesTo) {
      content["m.relates_to"] = metadata.relatesTo;
    }

    // Build the full event structure
    const matrixEvent: Record<string, unknown> = {
      type: MATRIX_EVENT_TYPES.MESSAGE,
      content,
    };

    // Add room ID
    if (metadata?.roomId) {
      matrixEvent.room_id = metadata.roomId;
    } else {
      // Extract from threadId
      const roomMatch = normalized.threadId.match(/matrix_room_(.+)/);
      if (roomMatch) {
        matrixEvent.room_id = roomMatch[1];
      }
    }

    return matrixEvent;
  }
}
