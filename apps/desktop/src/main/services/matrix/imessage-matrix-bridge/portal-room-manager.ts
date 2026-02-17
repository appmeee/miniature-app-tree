import type { BridgeDatabase } from "./bridge-database";
import type { PortalRoom } from "./types";

interface CreateRoomOpts {
  name: string;
  topic: string;
  isDirect: boolean;
  enableEncryption: boolean;
}

interface PortalRoomManagerDeps {
  db: BridgeDatabase;
  createRoom: (opts: CreateRoomOpts) => Promise<string>;
  joinRoom: (roomId: string) => Promise<void>;
  enableEncryption: (roomId: string) => Promise<void>;
}

interface ChatInfo {
  identifier: string;
  guid: string;
  name: string | null;
  isGroup: boolean;
}

export class PortalRoomManager {
  private readonly db: BridgeDatabase;
  private readonly createRoomFn: (opts: CreateRoomOpts) => Promise<string>;
  private readonly joinRoomFn: (roomId: string) => Promise<void>;
  private readonly enableEncryptionFn: (roomId: string) => Promise<void>;
  private readonly pendingCreations = new Map<number, Promise<string>>();

  constructor(deps: PortalRoomManagerDeps) {
    this.db = deps.db;
    this.createRoomFn = deps.createRoom;
    this.joinRoomFn = deps.joinRoom;
    this.enableEncryptionFn = deps.enableEncryption;
  }

  async ensureRoom(chatId: number, chatInfo: ChatInfo): Promise<string> {
    const existing = this.db.getPortalByChatId(chatId);
    if (existing) {
      return existing.matrixRoomId;
    }

    const pending = this.pendingCreations.get(chatId);
    if (pending) {
      return pending;
    }

    const creation = this.createPortalRoom(chatId, chatInfo);
    this.pendingCreations.set(chatId, creation);

    try {
      return await creation;
    } finally {
      this.pendingCreations.delete(chatId);
    }
  }

  getRoomForChat(chatId: number): string | undefined {
    return this.db.getPortalByChatId(chatId)?.matrixRoomId;
  }

  getChatForRoom(roomId: string): PortalRoom | undefined {
    return this.db.getPortalByRoomId(roomId);
  }

  updateLastMessage(chatId: number, timestamp: number): void {
    this.db.updatePortalLastMessage(chatId, timestamp);
  }

  deleteRoom(chatId: number): void {
    this.db.deletePortal(chatId);
  }

  private async createPortalRoom(chatId: number, chatInfo: ChatInfo): Promise<string> {
    const roomId = await this.createRoomFn({
      name: chatInfo.name ?? chatInfo.identifier,
      topic: `iMessage bridge: ${chatInfo.identifier}`,
      isDirect: !chatInfo.isGroup,
      enableEncryption: true,
    });

    await this.joinRoomFn(roomId);
    await this.enableEncryptionFn(roomId);

    const portal: PortalRoom = {
      imessageChatId: chatId,
      matrixRoomId: roomId,
      chatIdentifier: chatInfo.identifier,
      chatGuid: chatInfo.guid,
      chatName: chatInfo.name,
      isGroup: chatInfo.isGroup,
      createdAt: Date.now(),
      lastMessageAt: null,
    };

    this.db.savePortal(portal);

    return roomId;
  }
}
