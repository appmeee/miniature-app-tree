import Database from 'better-sqlite3';
import { exec } from 'child_process';
import { promisify } from 'util';
import { homedir } from 'os';
import { join } from 'path';

const execAsync = promisify(exec);

export interface Message {
  id: string;
  conversationId: string;
  text: string;
  date: Date;
  isFromMe: boolean;
  sender: string;
  recipient: string;
  attachments: string[];
  readReceipts: boolean;
  delivered: boolean;
}

export interface Conversation {
  id: string;
  participants: string[];
  lastMessage: string;
  lastMessageDate: Date;
  unreadCount: number;
  displayName?: string;
}

export class IMessageService {
  private dbPath: string;
  private db?: Database.Database;
  private lastMessageId: string = '0';

  constructor() {
    this.dbPath = join(homedir(), 'Library', 'Messages', 'chat.db');
  }

  async checkPermissions() {
    const permissions = {
      hasFullDiskAccess: false,
      hasAutomationPermission: false,
      hasContactsAccess: false
    };

    try {
      // Check Full Disk Access by trying to open the database
      const testDb = new Database(this.dbPath, { readonly: true });
      testDb.close();
      permissions.hasFullDiskAccess = true;
    } catch (error) {
      console.error('Full Disk Access denied:', error);
    }

    try {
      // Check Automation permission
      await execAsync(`osascript -e 'tell application "Messages" to get version'`);
      permissions.hasAutomationPermission = true;
    } catch (error) {
      console.error('Automation permission denied:', error);
    }

    return permissions;
  }

  isConnected(): boolean {
    return !!this.db;
  }

  connect() {
    if (!this.db) {
      try {
        this.db = new Database(this.dbPath, { readonly: true });
        console.log('Connected to Messages database');
      } catch (error) {
        console.error('Failed to connect to Messages database:', error);
        throw error;
      }
    }
  }

  disconnect() {
    if (this.db) {
      this.db.close();
      this.db = undefined;
      console.log('Disconnected from Messages database');
    }
  }

  async getRecentMessages(limit = 50, sinceId?: string): Promise<Message[]> {
    this.connect();

    const query = `
      SELECT
        message.ROWID as id,
        message.text,
        message.date/1000000000 + 978307200 as unix_date,
        message.is_from_me,
        message.is_delivered,
        message.is_read,
        handle.id as handle_id,
        chat.chat_identifier as chat_id,
        chat.display_name as chat_display_name
      FROM message
      LEFT JOIN handle ON message.handle_id = handle.ROWID
      LEFT JOIN chat_message_join ON message.ROWID = chat_message_join.message_id
      LEFT JOIN chat ON chat_message_join.chat_id = chat.ROWID
      WHERE message.text IS NOT NULL
      ${sinceId ? 'AND message.ROWID > ?' : ''}
      ORDER BY message.date DESC
      LIMIT ?
    `;

    try {
      const params = sinceId ? [sinceId, limit] : [limit];
      const rows = this.db!.prepare(query).all(...params) as any[];

      return rows.map(row => ({
        id: row.id.toString(),
        conversationId: row.chat_id || row.handle_id,
        text: row.text,
        date: new Date(row.unix_date * 1000),
        isFromMe: Boolean(row.is_from_me),
        sender: row.is_from_me ? 'Me' : (row.handle_id || 'Unknown'),
        recipient: row.is_from_me ? (row.handle_id || 'Unknown') : 'Me',
        attachments: [], // Would need additional query for attachments
        readReceipts: Boolean(row.is_read),
        delivered: Boolean(row.is_delivered)
      }));
    } catch (error) {
      console.error('Failed to fetch messages:', error);
      throw error;
    }
  }

  async getNewMessages(): Promise<Message[]> {
    const messages = await this.getRecentMessages(100, this.lastMessageId);
    if (messages.length > 0) {
      this.lastMessageId = messages[0].id;
    }
    return messages;
  }

  async getConversations(limit = 20): Promise<Conversation[]> {
    this.connect();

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
        ) as last_message_date,
        (
          SELECT COUNT(*) FROM message
          JOIN chat_message_join ON message.ROWID = chat_message_join.message_id
          WHERE chat_message_join.chat_id = chat.ROWID
          AND message.is_read = 0
          AND message.is_from_me = 0
        ) as unread_count
      FROM chat
      LEFT JOIN chat_handle_join ON chat.ROWID = chat_handle_join.chat_id
      LEFT JOIN handle ON chat_handle_join.handle_id = handle.ROWID
      GROUP BY chat.ROWID
      ORDER BY last_message_date DESC
      LIMIT ?
    `;

    try {
      const rows = this.db!.prepare(query).all(limit) as any[];

      return rows.map(row => ({
        id: row.chat_identifier || row.id.toString(),
        participants: row.participants ? row.participants.split(',') : [],
        lastMessage: row.last_message || '',
        lastMessageDate: new Date(row.last_message_date * 1000),
        unreadCount: row.unread_count || 0,
        displayName: row.display_name
      }));
    } catch (error) {
      console.error('Failed to fetch conversations:', error);
      throw error;
    }
  }

  async sendMessage(recipient: string, message: string): Promise<boolean> {
    const script = `
      on run argv
        set targetBuddy to item 1 of argv
        set targetMessage to item 2 of argv

        tell application "Messages"
          set targetService to 1st service whose service type = iMessage
          set targetContact to participant targetBuddy of targetService

          send targetMessage to targetContact

          -- Return success
          return "sent"
        end tell
      end run
    `;

    try {
      const { stdout } = await execAsync(
        `osascript -e '${script.replace(/'/g, "'\\''")}' '${recipient}' '${message}'`
      );
      return stdout.trim() === 'sent';
    } catch (error) {
      console.error('Failed to send iMessage:', error);
      throw new Error(`Failed to send message: ${error.message}`);
    }
  }

  async markAsRead(messageId: string): Promise<void> {
    // Note: Messages.app doesn't provide a way to mark messages as read programmatically
    console.log(`Would mark message ${messageId} as read (not supported by Messages.app)`);
  }

  formatPhoneNumber(phone: string): string {
    const cleaned = phone.replace(/\D/g, '');

    if (cleaned.length === 10) {
      return `+1${cleaned}`;
    } else if (cleaned.length === 11 && cleaned.startsWith('1')) {
      return `+${cleaned}`;
    }

    return phone;
  }
}