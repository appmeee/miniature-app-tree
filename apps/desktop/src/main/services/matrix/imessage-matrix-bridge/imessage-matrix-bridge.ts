import { EventEmitter } from "events";
import path from "path";
import { app } from "electron";
import { BridgeDatabase } from "./bridge-database";
import { PortalRoomManager } from "./portal-room-manager";
import { MessageTransformer } from "./message-transformer";
import { EchoSuppressor } from "./echo-suppressor";
import { MessageQueue } from "./message-queue";
import { PuppetManager } from "./puppet-manager";
import type {
  ImessageMatrixBridgeConfig,
  ImessageMatrixBridgeStatus,
  BridgeHealth,
} from "./types";
import type { MatrixService } from "../matrix-service";
import type { ImessageBridgeService } from "../../imessage-bridge-service";
import type { ImsgMessage } from "../../imsg-types";

const QUEUE_INTERVAL = 10_000;
const CLEANUP_INTERVAL = 60_000;
const PRUNE_INTERVAL = 3_600_000;

export class ImessageMatrixBridge extends EventEmitter {
  private matrixService: MatrixService;
  private imessageService: ImessageBridgeService;

  private db!: BridgeDatabase;
  private rooms!: PortalRoomManager;
  private transformer!: MessageTransformer;
  private echoSuppressor!: EchoSuppressor;
  private queue!: MessageQueue;
  private puppet!: PuppetManager;

  private running = false;
  private lastError: string | undefined;

  private queueTimer: ReturnType<typeof setInterval> | null = null;
  private cleanupTimer: ReturnType<typeof setInterval> | null = null;
  private pruneTimer: ReturnType<typeof setInterval> | null = null;

  private boundHandleImessage: (msg: ImsgMessage) => void;
  private boundHandleMatrixMessage: (msg: unknown) => void;

  constructor(
    matrixService: MatrixService,
    imessageService: ImessageBridgeService,
  ) {
    super();
    this.matrixService = matrixService;
    this.imessageService = imessageService;

    this.boundHandleImessage = (msg) => this.handleInboundMessage(msg);
    this.boundHandleMatrixMessage = (msg) =>
      this.handleOutboundMessage(msg as MatrixMessageEvent);
  }

  // ── Lifecycle ──

  async initialize(config: ImessageMatrixBridgeConfig): Promise<void> {
    if (this.running) return;

    const dbPath =
      config.dbPath ||
      path.join(app.getPath("userData"), "imessage-bridge.db");

    this.db = new BridgeDatabase(dbPath);

    const userMxid = this.matrixService.getUserId();
    if (!userMxid) {
      throw new Error(
        "Matrix service must be initialized before the iMessage bridge",
      );
    }

    this.rooms = new PortalRoomManager({
      db: this.db,
      createRoom: (opts) =>
        this.matrixService.createRoom({
          name: opts.name,
          topic: opts.topic,
          isDirect: opts.isDirect,
          enableEncryption: opts.enableEncryption,
        }),
      joinRoom: (roomId) => {
        return this.matrixService.joinRoom(roomId).then(() => undefined);
      },
      enableEncryption: (roomId) =>
        this.matrixService.enableRoomEncryption(roomId),
    });

    this.transformer = new MessageTransformer({ db: this.db });
    this.echoSuppressor = new EchoSuppressor();
    this.queue = new MessageQueue({ db: this.db });

    this.puppet = new PuppetManager({
      asToken: config.asToken,
      homeserverUrl: config.homeserverUrl,
      botUserId: config.botUserId,
      userMxid,
    });

    this.attachListeners();
    this.startTimers();
    this.running = true;

    // Start watching for new iMessages
    try {
      await this.imessageService.watchSubscribe({
        includeReactions: true,
        attachments: true,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      console.error("[ImessageMatrixBridge] Watch subscribe failed:", message);
      this.lastError = message;
    }

    console.log("[ImessageMatrixBridge] Initialized");
    this.emit("initialized");
  }

  async stop(): Promise<void> {
    if (!this.running) return;

    this.detachListeners();
    this.stopTimers();

    this.running = false;
    this.db.close();

    console.log("[ImessageMatrixBridge] Stopped");
    this.emit("stopped");
  }

  getStatus(): ImessageMatrixBridgeStatus {
    const matrixConnected = this.matrixService.isConnected();
    const imsgStatus = this.imessageService.getStatus();

    let status: BridgeHealth = "healthy";
    if (!matrixConnected && !imsgStatus.connected) {
      status = "disconnected";
    } else if (!matrixConnected || !imsgStatus.connected) {
      status = "degraded";
    }
    if (this.lastError) {
      status = "error";
    }

    return {
      status,
      matrixConnected,
      binaryConnected: imsgStatus.connected,
      queueDepth: this.running ? this.queue.getDepth() : 0,
      portalRoomCount: this.running ? this.db.getPortalCount() : 0,
      lastError: this.lastError,
    };
  }

  // ── Inbound: iMessage → Matrix ──

  private async handleInboundMessage(msg: ImsgMessage): Promise<void> {
    try {
      const text = msg.text ?? "";

      // Echo suppression: skip messages we sent from Matrix → iMessage
      if (this.echoSuppressor.isInboundEcho(msg.chat_id, text, msg.is_from_me)) {
        return;
      }

      // Ensure portal room exists
      const roomId = await this.rooms.ensureRoom(msg.chat_id, {
        identifier: msg.chat_identifier,
        guid: msg.chat_guid,
        name: msg.chat_name,
        isGroup: msg.is_group,
      });

      // Transform iMessage → Matrix content
      const content = this.transformer.toMatrixContent(msg);
      if (!content) return;

      // Add chat GUID metadata
      content["com.appmeee.imessage.chat_guid"] = msg.chat_guid;

      // Send via puppet: user's own messages as user, contacts as bot
      let eventId: string;
      try {
        if (msg.is_from_me) {
          eventId = await this.puppet.sendAsUser(
            roomId,
            content as unknown as Record<string, unknown>,
          );
        } else {
          eventId = await this.puppet.sendAsBot(
            roomId,
            content as unknown as Record<string, unknown>,
          );
        }
      } catch (err) {
        // Matrix send failed — queue for retry
        this.queue.enqueue(msg.chat_id, "inbound", {
          msg,
          roomId,
          content,
        });
        const message = err instanceof Error ? err.message : String(err);
        console.error("[ImessageMatrixBridge] Send to Matrix failed, queued:", message);
        return;
      }

      // Mark outbound echo so we don't re-bridge when Matrix echoes it back
      this.echoSuppressor.markOutbound(eventId);

      // Save event mapping for threading/reactions
      this.db.saveEvent({
        imessageGuid: msg.guid,
        partIndex: 0,
        matrixEventId: eventId,
        roomId,
        chatId: msg.chat_id,
        isReaction: msg.is_reaction,
        sender: msg.sender,
        createdAt: Date.now(),
      });

      // Update portal last message timestamp
      this.rooms.updateLastMessage(msg.chat_id, Date.now());
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      console.error("[ImessageMatrixBridge] Inbound error:", message);
      this.lastError = message;
      this.emit("error", err);
    }
  }

  // ── Outbound: Matrix → iMessage ──

  private async handleOutboundMessage(event: MatrixMessageEvent): Promise<void> {
    try {
      const roomId = event.roomId;
      const eventId = event.id;

      // Is this a portal room?
      const portal = this.rooms.getChatForRoom(roomId);
      if (!portal) return;

      // Echo suppression: skip events we sent ourselves via puppet
      if (this.echoSuppressor.isOutboundEcho(eventId)) {
        return;
      }

      // Only bridge messages from the real user (not the bot)
      const userId = this.matrixService.getUserId();
      if (event.sender !== userId) return;

      // Transform Matrix → iMessage params
      const sendParams = this.transformer.toImessageSendParams(
        roomId,
        event.content,
        eventId,
      );
      if (!sendParams) return;

      // Mark inbound echo so we don't re-bridge when iMessage echoes it back
      if (sendParams.text) {
        this.echoSuppressor.markInbound(portal.imessageChatId, sendParams.text);
      }

      // Send via iMessage binary
      if (sendParams.isReaction) {
        // Reactions are sent differently — for now we just send the emoji as text
        // TODO: Use tapback RPC when available
        await this.imessageService.send({
          chatId: portal.imessageChatId,
          text: sendParams.reaction,
        });
      } else {
        await this.imessageService.send({
          chatId: portal.imessageChatId,
          text: sendParams.text,
        });
      }

      // Save event mapping
      this.db.saveEvent({
        imessageGuid: `matrix:${eventId}`,
        partIndex: 0,
        matrixEventId: eventId,
        roomId,
        chatId: portal.imessageChatId,
        isReaction: sendParams.isReaction,
        sender: userId,
        createdAt: Date.now(),
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      console.error("[ImessageMatrixBridge] Outbound error:", message);
      this.lastError = message;
      this.emit("error", err);
    }
  }

  // ── Queue Processing ──

  private async processQueue(): Promise<void> {
    if (!this.matrixService.isConnected()) return;

    try {
      await this.queue.processQueue(async (queuedMsg) => {
        const payload = JSON.parse(queuedMsg.payload) as {
          msg: ImsgMessage;
          roomId: string;
          content: Record<string, unknown>;
        };

        if (payload.msg.is_from_me) {
          await this.puppet.sendAsUser(payload.roomId, payload.content);
        } else {
          await this.puppet.sendAsBot(payload.roomId, payload.content);
        }

        return true;
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      console.error("[ImessageMatrixBridge] Queue processing error:", message);
    }
  }

  // ── Event Wiring ──

  private attachListeners(): void {
    this.imessageService.on("message:new", this.boundHandleImessage);
    this.matrixService.on("message:new", this.boundHandleMatrixMessage);
  }

  private detachListeners(): void {
    this.imessageService.off("message:new", this.boundHandleImessage);
    this.matrixService.off("message:new", this.boundHandleMatrixMessage);
  }

  // ── Timers ──

  private startTimers(): void {
    this.queueTimer = setInterval(() => this.processQueue(), QUEUE_INTERVAL);
    this.cleanupTimer = setInterval(
      () => this.echoSuppressor.cleanup(),
      CLEANUP_INTERVAL,
    );
    this.pruneTimer = setInterval(() => this.queue.prune(), PRUNE_INTERVAL);
  }

  private stopTimers(): void {
    if (this.queueTimer) clearInterval(this.queueTimer);
    if (this.cleanupTimer) clearInterval(this.cleanupTimer);
    if (this.pruneTimer) clearInterval(this.pruneTimer);
    this.queueTimer = null;
    this.cleanupTimer = null;
    this.pruneTimer = null;
  }
}

// Shape of Matrix message events emitted by MatrixService
interface MatrixMessageEvent {
  id: string;
  roomId: string;
  sender: string;
  content: {
    body: string;
    msgtype: string;
    format?: string;
    formatted_body?: string;
    "m.relates_to"?: {
      rel_type?: string;
      event_id?: string;
      key?: string;
      "m.in_reply_to"?: { event_id: string };
    };
  };
  timestamp: number;
  type: string;
}
