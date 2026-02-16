import type { ImsgMessage } from "../../imsg-types";
import type { BridgedMessageContent } from "./types";
import { TAPBACK_MAP, EMOJI_TO_TAPBACK, TAPBACK_REMOVE_OFFSET } from "./types";
import type { BridgeDatabase } from "./bridge-database";

interface SendParams {
  text?: string;
  reaction?: string;
  replyToGuid?: string;
  isReaction: boolean;
  targetEventId?: string;
}

export class MessageTransformer {
  private db: BridgeDatabase;

  constructor({ db }: { db: BridgeDatabase }) {
    this.db = db;
  }

  // ── iMessage → Matrix ──

  toMatrixContent(msg: ImsgMessage): BridgedMessageContent | null {
    const cleanText = (msg.text ?? "").replace(/\ufffc/g, "");

    if (msg.is_reaction) {
      return this.buildReactionContent(msg);
    }

    const content: BridgedMessageContent = {
      msgtype: "m.text",
      body: cleanText,
      "com.appmeee.imessage.sender": msg.sender,
      "com.appmeee.imessage.service": msg.service,
    };

    if (msg.reply_to_guid) {
      const target = this.db.getEventByGuid(msg.reply_to_guid);
      if (target) {
        content["m.relates_to"] = {
          "m.in_reply_to": { event_id: target.matrixEventId },
        };
      }
    }

    return content;
  }

  isReaction(msg: ImsgMessage): boolean {
    return msg.is_reaction;
  }

  isReactionRemoval(msg: ImsgMessage): boolean {
    return msg.is_reaction_removal;
  }

  // ── Matrix → iMessage ──

  toImessageSendParams(
    _roomId: string,
    content: {
      msgtype: string;
      body: string;
      "m.relates_to"?: {
        rel_type?: string;
        event_id?: string;
        key?: string;
        "m.in_reply_to"?: { event_id: string };
      };
    },
    _eventId: string
  ): SendParams | null {
    const relates = content["m.relates_to"];

    // Reaction
    if (relates?.rel_type === "m.annotation" && relates.event_id && relates.key) {
      const targetMapping = this.db.getEventByMatrixId(relates.event_id);
      if (!targetMapping) {
        return null;
      }

      const tapbackCode = EMOJI_TO_TAPBACK[relates.key];
      if (tapbackCode === undefined) {
        return null;
      }

      return {
        isReaction: true,
        reaction: relates.key,
        targetEventId: relates.event_id,
      };
    }

    // Reply
    const inReplyTo = relates?.["m.in_reply_to"];
    if (inReplyTo) {
      const replyTarget = this.db.getEventByMatrixId(inReplyTo.event_id);
      return {
        text: content.body,
        isReaction: false,
        replyToGuid: replyTarget?.imessageGuid,
      };
    }

    // Plain text
    return {
      text: content.body,
      isReaction: false,
    };
  }

  // ── Private ──

  private buildReactionContent(msg: ImsgMessage): BridgedMessageContent | null {
    if (!msg.associated_message_guid) {
      return null;
    }

    const targetEvent = this.db.getEventByGuid(msg.associated_message_guid);
    if (!targetEvent) {
      return null;
    }

    const reactionKey = this.resolveReactionKey(msg);
    if (!reactionKey) {
      return null;
    }

    return {
      msgtype: "m.text",
      body: "",
      "com.appmeee.imessage.sender": msg.sender,
      "com.appmeee.imessage.service": msg.service,
      "m.relates_to": {
        rel_type: "m.annotation",
        event_id: targetEvent.matrixEventId,
        key: reactionKey,
      },
    };
  }

  private resolveReactionKey(msg: ImsgMessage): string | undefined {
    if (msg.reaction_emoji) {
      return msg.reaction_emoji;
    }

    const rawType = parseInt(msg.reaction_type ?? "", 10);
    if (isNaN(rawType)) {
      return undefined;
    }

    // Removal codes are offset by TAPBACK_REMOVE_OFFSET from the base code
    const baseType =
      rawType >= TAPBACK_REMOVE_OFFSET + 2000
        ? rawType - TAPBACK_REMOVE_OFFSET
        : rawType;

    return TAPBACK_MAP[baseType];
  }
}
