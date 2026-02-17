import Database from "better-sqlite3";
import type {
  PortalRoom,
  EventMapping,
  Puppet,
  QueuedMessage,
} from "./types";

export class BridgeDatabase {
  private db: Database.Database;

  constructor(dbPath: string) {
    this.db = new Database(dbPath);
    this.db.pragma("journal_mode = WAL");
    this.db.pragma("foreign_keys = ON");
    this.migrate();
  }

  private migrate(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS portal_rooms (
        imessage_chat_id INTEGER PRIMARY KEY,
        matrix_room_id TEXT NOT NULL UNIQUE,
        chat_identifier TEXT NOT NULL,
        chat_guid TEXT,
        chat_name TEXT,
        is_group INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL,
        last_message_at INTEGER
      );

      CREATE TABLE IF NOT EXISTS event_mappings (
        imessage_guid TEXT NOT NULL,
        part_index INTEGER NOT NULL DEFAULT 0,
        matrix_event_id TEXT NOT NULL,
        room_id TEXT NOT NULL,
        chat_id INTEGER NOT NULL,
        is_reaction INTEGER NOT NULL DEFAULT 0,
        sender TEXT,
        created_at INTEGER NOT NULL,
        PRIMARY KEY (imessage_guid, part_index)
      );
      CREATE INDEX IF NOT EXISTS idx_event_mappings_matrix
        ON event_mappings(matrix_event_id);

      CREATE TABLE IF NOT EXISTS puppets (
        imessage_handle TEXT PRIMARY KEY,
        matrix_user_id TEXT NOT NULL UNIQUE,
        display_name TEXT,
        avatar_mxc TEXT,
        updated_at INTEGER
      );

      CREATE TABLE IF NOT EXISTS message_queue (
        id TEXT PRIMARY KEY,
        chat_id INTEGER NOT NULL,
        direction TEXT NOT NULL,
        payload TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'pending',
        attempts INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL,
        last_attempt_at INTEGER
      );
      CREATE INDEX IF NOT EXISTS idx_message_queue_status
        ON message_queue(status, created_at);
    `);
  }

  // ── Portal Rooms ──

  getPortalByChatId(chatId: number): PortalRoom | undefined {
    const row = this.db
      .prepare("SELECT * FROM portal_rooms WHERE imessage_chat_id = ?")
      .get(chatId) as Record<string, unknown> | undefined;
    return row ? this.toPortalRoom(row) : undefined;
  }

  getPortalByRoomId(roomId: string): PortalRoom | undefined {
    const row = this.db
      .prepare("SELECT * FROM portal_rooms WHERE matrix_room_id = ?")
      .get(roomId) as Record<string, unknown> | undefined;
    return row ? this.toPortalRoom(row) : undefined;
  }

  savePortal(portal: PortalRoom): void {
    this.db
      .prepare(
        `INSERT OR REPLACE INTO portal_rooms
         (imessage_chat_id, matrix_room_id, chat_identifier, chat_guid, chat_name, is_group, created_at, last_message_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        portal.imessageChatId,
        portal.matrixRoomId,
        portal.chatIdentifier,
        portal.chatGuid,
        portal.chatName,
        portal.isGroup ? 1 : 0,
        portal.createdAt,
        portal.lastMessageAt
      );
  }

  updatePortalLastMessage(chatId: number, timestamp: number): void {
    this.db
      .prepare(
        "UPDATE portal_rooms SET last_message_at = ? WHERE imessage_chat_id = ?"
      )
      .run(timestamp, chatId);
  }

  deletePortal(chatId: number): void {
    this.db
      .prepare("DELETE FROM portal_rooms WHERE imessage_chat_id = ?")
      .run(chatId);
  }

  getPortalCount(): number {
    const row = this.db
      .prepare("SELECT COUNT(*) as count FROM portal_rooms")
      .get() as { count: number };
    return row.count;
  }

  // ── Event Mappings ──

  getEventByGuid(
    guid: string,
    partIndex = 0
  ): EventMapping | undefined {
    const row = this.db
      .prepare(
        "SELECT * FROM event_mappings WHERE imessage_guid = ? AND part_index = ?"
      )
      .get(guid, partIndex) as Record<string, unknown> | undefined;
    return row ? this.toEventMapping(row) : undefined;
  }

  getEventByMatrixId(matrixEventId: string): EventMapping | undefined {
    const row = this.db
      .prepare("SELECT * FROM event_mappings WHERE matrix_event_id = ?")
      .get(matrixEventId) as Record<string, unknown> | undefined;
    return row ? this.toEventMapping(row) : undefined;
  }

  saveEvent(mapping: EventMapping): void {
    this.db
      .prepare(
        `INSERT OR REPLACE INTO event_mappings
         (imessage_guid, part_index, matrix_event_id, room_id, chat_id, is_reaction, sender, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        mapping.imessageGuid,
        mapping.partIndex,
        mapping.matrixEventId,
        mapping.roomId,
        mapping.chatId,
        mapping.isReaction ? 1 : 0,
        mapping.sender,
        mapping.createdAt
      );
  }

  deleteEventByMatrixId(matrixEventId: string): void {
    this.db
      .prepare("DELETE FROM event_mappings WHERE matrix_event_id = ?")
      .run(matrixEventId);
  }

  // ── Puppets ──

  getPuppet(handle: string): Puppet | undefined {
    const row = this.db
      .prepare("SELECT * FROM puppets WHERE imessage_handle = ?")
      .get(handle) as Record<string, unknown> | undefined;
    return row ? this.toPuppet(row) : undefined;
  }

  savePuppet(puppet: Puppet): void {
    this.db
      .prepare(
        `INSERT OR REPLACE INTO puppets
         (imessage_handle, matrix_user_id, display_name, avatar_mxc, updated_at)
         VALUES (?, ?, ?, ?, ?)`
      )
      .run(
        puppet.imessageHandle,
        puppet.matrixUserId,
        puppet.displayName,
        puppet.avatarMxc,
        puppet.updatedAt
      );
  }

  // ── Message Queue ──

  enqueue(msg: QueuedMessage): void {
    this.db
      .prepare(
        `INSERT INTO message_queue
         (id, chat_id, direction, payload, status, attempts, created_at, last_attempt_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        msg.id,
        msg.chatId,
        msg.direction,
        msg.payload,
        msg.status,
        msg.attempts,
        msg.createdAt,
        msg.lastAttemptAt
      );
  }

  dequeuePending(limit: number): QueuedMessage[] {
    const rows = this.db
      .prepare(
        `SELECT * FROM message_queue
         WHERE status = 'pending'
         ORDER BY created_at ASC
         LIMIT ?`
      )
      .all(limit) as Record<string, unknown>[];
    return rows.map((r) => this.toQueuedMessage(r));
  }

  updateQueueStatus(
    id: string,
    status: QueuedMessage["status"],
    attempts?: number
  ): void {
    if (attempts !== undefined) {
      this.db
        .prepare(
          "UPDATE message_queue SET status = ?, attempts = ?, last_attempt_at = ? WHERE id = ?"
        )
        .run(status, attempts, Date.now(), id);
    } else {
      this.db
        .prepare("UPDATE message_queue SET status = ? WHERE id = ?")
        .run(status, id);
    }
  }

  deleteFromQueue(id: string): void {
    this.db.prepare("DELETE FROM message_queue WHERE id = ?").run(id);
  }

  pruneExpiredQueue(maxAgeMs: number): number {
    const cutoff = Date.now() - maxAgeMs;
    const result = this.db
      .prepare("DELETE FROM message_queue WHERE created_at < ?")
      .run(cutoff);
    return result.changes;
  }

  getQueueDepth(): number {
    const row = this.db
      .prepare(
        "SELECT COUNT(*) as count FROM message_queue WHERE status = 'pending'"
      )
      .get() as { count: number };
    return row.count;
  }

  // ── Helpers ──

  close(): void {
    this.db.close();
  }

  private toPortalRoom(row: Record<string, unknown>): PortalRoom {
    return {
      imessageChatId: row.imessage_chat_id as number,
      matrixRoomId: row.matrix_room_id as string,
      chatIdentifier: row.chat_identifier as string,
      chatGuid: row.chat_guid as string | null,
      chatName: row.chat_name as string | null,
      isGroup: (row.is_group as number) === 1,
      createdAt: row.created_at as number,
      lastMessageAt: row.last_message_at as number | null,
    };
  }

  private toEventMapping(row: Record<string, unknown>): EventMapping {
    return {
      imessageGuid: row.imessage_guid as string,
      partIndex: row.part_index as number,
      matrixEventId: row.matrix_event_id as string,
      roomId: row.room_id as string,
      chatId: row.chat_id as number,
      isReaction: (row.is_reaction as number) === 1,
      sender: row.sender as string | null,
      createdAt: row.created_at as number,
    };
  }

  private toPuppet(row: Record<string, unknown>): Puppet {
    return {
      imessageHandle: row.imessage_handle as string,
      matrixUserId: row.matrix_user_id as string,
      displayName: row.display_name as string | null,
      avatarMxc: row.avatar_mxc as string | null,
      updatedAt: row.updated_at as number | null,
    };
  }

  private toQueuedMessage(row: Record<string, unknown>): QueuedMessage {
    return {
      id: row.id as string,
      chatId: row.chat_id as number,
      direction: row.direction as "inbound" | "outbound",
      payload: row.payload as string,
      status: row.status as QueuedMessage["status"],
      attempts: row.attempts as number,
      createdAt: row.created_at as number,
      lastAttemptAt: row.last_attempt_at as number | null,
    };
  }
}
