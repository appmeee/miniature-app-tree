/**
 * iMessage Integration Client
 * Note: This only works on macOS with proper permissions
 */

import { exec } from "child_process";
import { promisify } from "util";
import Database from "better-sqlite3";
import { homedir } from "os";
import { join } from "path";

const execAsync = promisify(exec);

export interface IMessage {
  id: string;
  text: string;
  date: Date;
  isFromMe: boolean;
  sender: string;
  chatId: string;
  attachments?: string[];
}

export interface IMessageChat {
  id: string;
  participants: string[];
  lastMessage?: string;
  lastMessageDate?: Date;
}

export class IMessageClient {
  private dbPath: string;
  private db?: Database.Database;

  constructor() {
    this.dbPath = join(homedir(), "Library", "Messages", "chat.db");
  }

  /**
   * Check if we have necessary permissions
   */
  async checkPermissions(): Promise<{
    hasFullDiskAccess: boolean;
    hasAutomationPermission: boolean;
  }> {
    try {
      // Try to access the database
      const db = new Database(this.dbPath, { readonly: true });
      db.close();

      return {
        hasFullDiskAccess: true,
        hasAutomationPermission: await this.checkAutomationPermission(),
      };
    } catch (error) {
      return {
        hasFullDiskAccess: false,
        hasAutomationPermission: false,
      };
    }
  }

  private async checkAutomationPermission(): Promise<boolean> {
    try {
      await execAsync(
        `osascript -e 'tell application "Messages" to get version'`,
      );
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Send an iMessage using AppleScript
   */
  async sendMessage(recipient: string, message: string): Promise<boolean> {
    const script = `
      on run argv
        set targetBuddy to item 1 of argv
        set targetMessage to item 2 of argv

        tell application "Messages"
          set targetService to 1st service whose service type = iMessage
          set targetContact to buddy targetBuddy of targetService
          send targetMessage to targetContact
        end tell

        return "sent"
      end run
    `;

    try {
      const { stdout } = await execAsync(
        `osascript -e '${script.replace(/'/g, "'\\''")}' '${recipient}' '${message}'`,
      );
      return stdout.trim() === "sent";
    } catch (error) {
      console.error("Failed to send iMessage:", error);
      throw new Error(
        `Failed to send message: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  /**
   * Get recent messages from the database
   */
  async getRecentMessages(limit = 50): Promise<IMessage[]> {
    if (!this.db) {
      this.db = new Database(this.dbPath, { readonly: true });
    }

    const query = `
      SELECT
        message.ROWID as id,
        message.text,
        message.date/1000000000 + 978307200 as unix_date,
        message.is_from_me,
        handle.id as sender,
        chat.chat_identifier as chat_id
      FROM message
      LEFT JOIN handle ON message.handle_id = handle.ROWID
      LEFT JOIN chat_message_join ON message.ROWID = chat_message_join.message_id
      LEFT JOIN chat ON chat_message_join.chat_id = chat.ROWID
      WHERE message.text IS NOT NULL
      ORDER BY message.date DESC
      LIMIT ?
    `;

    try {
      const rows = this.db.prepare(query).all(limit) as any[];

      return rows.map((row) => ({
        id: row.id.toString(),
        text: row.text,
        date: new Date(row.unix_date * 1000),
        isFromMe: Boolean(row.is_from_me),
        sender: row.is_from_me ? "Me" : row.sender || "Unknown",
        chatId: row.chat_id || "unknown",
      }));
    } catch (error) {
      console.error("Failed to fetch messages:", error);
      throw new Error(
        `Failed to fetch messages: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  /**
   * Get recent chats/conversations
   */
  async getRecentChats(limit = 20): Promise<IMessageChat[]> {
    if (!this.db) {
      this.db = new Database(this.dbPath, { readonly: true });
    }

    const query = `
      SELECT
        chat.ROWID as id,
        chat.chat_identifier,
        chat.display_name,
        GROUP_CONCAT(handle.id) as participants,
        (
          SELECT text FROM message
          WHERE message.ROWID = (
            SELECT MAX(message_id) FROM chat_message_join
            WHERE chat_id = chat.ROWID
          )
        ) as last_message,
        (
          SELECT date/1000000000 + 978307200 FROM message
          WHERE message.ROWID = (
            SELECT MAX(message_id) FROM chat_message_join
            WHERE chat_id = chat.ROWID
          )
        ) as last_message_date
      FROM chat
      LEFT JOIN chat_handle_join ON chat.ROWID = chat_handle_join.chat_id
      LEFT JOIN handle ON chat_handle_join.handle_id = handle.ROWID
      GROUP BY chat.ROWID
      ORDER BY last_message_date DESC
      LIMIT ?
    `;

    try {
      const rows = this.db.prepare(query).all(limit) as any[];

      return rows.map((row) => ({
        id: row.chat_identifier || row.id.toString(),
        participants: row.participants ? row.participants.split(",") : [],
        lastMessage: row.last_message,
        lastMessageDate: row.last_message_date
          ? new Date(row.last_message_date * 1000)
          : undefined,
      }));
    } catch (error) {
      console.error("Failed to fetch chats:", error);
      throw new Error(
        `Failed to fetch chats: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  /**
   * Watch for new messages (requires FSEvents)
   */
  async watchForNewMessages(callback: (messages: IMessage[]) => void) {
    // This would use chokidar or similar to watch the database file
    // Implementation depends on your specific needs
    console.warn("Message watching not yet implemented");
  }

  /**
   * Close database connection
   */
  close() {
    if (this.db) {
      this.db.close();
      this.db = undefined;
    }
  }
}

/**
 * Helper to check if running on macOS
 */
export function isMacOS(): boolean {
  return process.platform === "darwin";
}

/**
 * Format phone number for iMessage
 */
export function formatPhoneNumber(phone: string): string {
  // Remove all non-numeric characters
  const cleaned = phone.replace(/\D/g, "");

  // Add country code if not present
  if (cleaned.length === 10) {
    return `+1${cleaned}`;
  } else if (cleaned.length === 11 && cleaned.startsWith("1")) {
    return `+${cleaned}`;
  }

  return phone; // Return original if format is unclear
}
