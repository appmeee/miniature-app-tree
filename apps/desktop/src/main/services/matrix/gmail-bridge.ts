import { EventEmitter } from "events";
import Store from "electron-store";
import { getMatrixService, MatrixMessage } from "./matrix-service";
import { htmlToText } from "./html-to-text";

export interface GmailBridgeConfig {
  matrixHomeserver: string;
  matrixAccessToken: string;
  matrixUserId: string;
  gmailAccessToken: string;
  gmailRefreshToken: string;
  gmailEmail: string;
}

export interface GmailThread {
  id: string;
  historyId: string;
  snippet: string;
  messages: GmailMessageData[];
}

export interface GmailMessageData {
  id: string;
  threadId: string;
  labelIds: string[];
  from: string;
  to: string[];
  cc?: string[];
  subject: string;
  body: string;
  [key: string]: unknown; // Index signature for Record<string, unknown> compatibility
  htmlBody?: string;
  date: Date;
  attachments?: Array<{
    id: string;
    filename: string;
    mimeType: string;
    size: number;
  }>;
}

export interface BridgedEmail {
  id: string;
  gmailId: string;
  threadId: string;
  matrixEventId?: string;
  matrixRoomId: string;
  from: string;
  subject: string;
  content: string;
  timestamp: Date;
  direction: "inbound" | "outbound";
  status: "pending" | "sent" | "delivered" | "failed";
}

/**
 * Gmail Bridge for Matrix
 * Bridges Gmail emails to Matrix rooms
 * Since mautrix doesn't support Gmail, this is a custom implementation
 */
export class GmailBridge extends EventEmitter {
  private store: Store;
  private matrixService = getMatrixService();
  private isInitialized = false;
  private config: GmailBridgeConfig | null = null;
  private syncInterval: ReturnType<typeof setInterval> | null = null;
  private threadRoomMappings: Map<string, string> = new Map(); // gmail thread -> matrix room
  private lastHistoryId: string | null = null;

  // Gmail API base URL
  private readonly GMAIL_API_BASE = "https://gmail.googleapis.com/gmail/v1";

  constructor() {
    super();
    this.store = new Store({ name: "gmail-bridge" });
    this.loadState();
  }

  /**
   * Load persisted state
   */
  private loadState(): void {
    const mappings = this.store.get("threadRoomMappings") as
      | Record<string, string>
      | undefined;
    if (mappings) {
      this.threadRoomMappings = new Map(Object.entries(mappings));
    }
    this.lastHistoryId = (this.store.get("lastHistoryId") as string) || null;
  }

  /**
   * Save state
   */
  private saveState(): void {
    this.store.set(
      "threadRoomMappings",
      Object.fromEntries(this.threadRoomMappings),
    );
    if (this.lastHistoryId) {
      this.store.set("lastHistoryId", this.lastHistoryId);
    }
  }

  /**
   * Initialize Gmail bridge
   */
  async initialize(config: GmailBridgeConfig): Promise<void> {
    if (this.isInitialized) {
      console.log("Gmail bridge already initialized");
      return;
    }

    this.config = config;

    try {
      // Initialize Matrix service if not already connected
      if (!this.matrixService.isConnected()) {
        await this.matrixService.initialize({
          homeserverUrl: config.matrixHomeserver,
          accessToken: config.matrixAccessToken,
          userId: config.matrixUserId,
        });
      }

      // Verify Gmail credentials
      await this.verifyGmailCredentials();

      // Set up Matrix message handler for outbound emails
      this.setupMatrixHandlers();

      // Start sync polling
      this.startSyncPolling();

      // Initial sync
      await this.syncInbox();

      this.isInitialized = true;
      this.emit("initialized");
      console.log("Gmail bridge initialized");
    } catch (error) {
      console.error("Failed to initialize Gmail bridge:", error);
      this.emit("error", error);
      throw error;
    }
  }

  /**
   * Verify Gmail credentials are valid
   */
  private async verifyGmailCredentials(): Promise<void> {
    if (!this.config) throw new Error("Config not set");

    const response = await fetch(`${this.GMAIL_API_BASE}/users/me/profile`, {
      headers: {
        Authorization: `Bearer ${this.config.gmailAccessToken}`,
      },
    });

    if (!response.ok) {
      if (response.status === 401) {
        // Token expired, try to refresh
        await this.refreshAccessToken();
        return;
      }
      throw new Error(`Gmail API error: ${response.status}`);
    }
  }

  /**
   * Refresh Gmail access token
   */
  private async refreshAccessToken(): Promise<void> {
    if (!this.config) throw new Error("Config not set");

    // This would call your backend to refresh the token
    // For now, emit an event that the token needs refresh
    this.emit("token:expired");
    throw new Error("Gmail access token expired. Please re-authenticate.");
  }

  /**
   * Set up Matrix event handlers
   */
  private setupMatrixHandlers(): void {
    this.matrixService.on("message:new", async (message: MatrixMessage) => {
      await this.handleMatrixMessage(message);
    });
  }

  /**
   * Handle Matrix message (send as email reply)
   */
  private async handleMatrixMessage(message: MatrixMessage): Promise<void> {
    // Find thread ID for this room
    const threadId = this.getThreadIdForRoom(message.roomId);
    if (!threadId) {
      return; // Not a bridged Gmail room
    }

    // Don't send our own messages back
    if (message.sender === this.matrixService.getUserId()) {
      return;
    }

    try {
      await this.sendEmailReply(threadId, message.content.body);
      this.emit("email:sent", {
        threadId,
        matrixEventId: message.id,
        content: message.content.body,
      });
    } catch (error) {
      console.error("Failed to send email reply:", error);
      this.emit("error", error);
    }
  }

  /**
   * Get thread ID for a Matrix room
   */
  private getThreadIdForRoom(roomId: string): string | undefined {
    for (const [threadId, matrixRoomId] of this.threadRoomMappings) {
      if (matrixRoomId === roomId) {
        return threadId;
      }
    }
    return undefined;
  }

  /**
   * Start sync polling
   */
  private startSyncPolling(): void {
    if (this.syncInterval) return;

    // Poll every 30 seconds
    this.syncInterval = setInterval(async () => {
      await this.syncInbox();
    }, 30000);
  }

  /**
   * Stop sync polling
   */
  private stopSyncPolling(): void {
    if (this.syncInterval) {
      clearInterval(this.syncInterval);
      this.syncInterval = null;
    }
  }

  /**
   * Sync inbox with Matrix
   */
  async syncInbox(): Promise<void> {
    if (!this.config) return;

    try {
      // Use history API if we have a historyId, otherwise do full sync
      if (this.lastHistoryId) {
        await this.syncHistory();
      } else {
        await this.fullSync();
      }
    } catch (error) {
      console.error("Error syncing inbox:", error);
      this.emit("error", error);
    }
  }

  /**
   * Full sync of inbox
   */
  private async fullSync(): Promise<void> {
    if (!this.config) return;

    // Get recent threads
    const response = await fetch(
      `${this.GMAIL_API_BASE}/users/me/threads?maxResults=20&q=in:inbox`,
      {
        headers: {
          Authorization: `Bearer ${this.config.gmailAccessToken}`,
        },
      },
    );

    if (!response.ok) {
      throw new Error(`Gmail API error: ${response.status}`);
    }

    const data = await response.json();

    for (const threadSummary of data.threads || []) {
      await this.processThread(threadSummary.id);
    }

    // Get profile for historyId
    const profileResponse = await fetch(
      `${this.GMAIL_API_BASE}/users/me/profile`,
      {
        headers: {
          Authorization: `Bearer ${this.config.gmailAccessToken}`,
        },
      },
    );

    if (profileResponse.ok) {
      const profile = await profileResponse.json();
      this.lastHistoryId = profile.historyId;
      this.saveState();
    }
  }

  /**
   * Incremental sync using history API
   */
  private async syncHistory(): Promise<void> {
    if (!this.config || !this.lastHistoryId) return;

    try {
      const response = await fetch(
        `${this.GMAIL_API_BASE}/users/me/history?startHistoryId=${this.lastHistoryId}&historyTypes=messageAdded`,
        {
          headers: {
            Authorization: `Bearer ${this.config.gmailAccessToken}`,
          },
        },
      );

      if (!response.ok) {
        if (response.status === 404) {
          // History expired, do full sync
          this.lastHistoryId = null;
          await this.fullSync();
          return;
        }
        throw new Error(`Gmail API error: ${response.status}`);
      }

      const data = await response.json();

      // Process new messages
      for (const historyItem of data.history || []) {
        for (const addedMessage of historyItem.messagesAdded || []) {
          await this.processMessage(addedMessage.message.id);
        }
      }

      if (data.historyId) {
        this.lastHistoryId = data.historyId;
        this.saveState();
      }
    } catch (error) {
      console.error("History sync failed, falling back to full sync:", error);
      this.lastHistoryId = null;
      await this.fullSync();
    }
  }

  /**
   * Process a Gmail thread
   */
  private async processThread(threadId: string): Promise<void> {
    if (!this.config) return;

    const response = await fetch(
      `${this.GMAIL_API_BASE}/users/me/threads/${threadId}?format=full`,
      {
        headers: {
          Authorization: `Bearer ${this.config.gmailAccessToken}`,
        },
      },
    );

    if (!response.ok) return;

    const thread = await response.json();

    // Get or create Matrix room for this thread
    let roomId = this.threadRoomMappings.get(threadId);

    if (!roomId) {
      const firstMessage = thread.messages?.[0];
      const subject = this.getHeader(firstMessage, "Subject") || "No Subject";
      const from = this.getHeader(firstMessage, "From") || "Unknown";

      roomId = await this.createBridgedRoom(threadId, subject, from);
      this.threadRoomMappings.set(threadId, roomId);
      this.saveState();
    }

    // Send each message to Matrix (in order)
    for (const message of thread.messages || []) {
      await this.sendEmailToMatrix(message, roomId);
    }
  }

  /**
   * Process a single Gmail message
   */
  private async processMessage(messageId: string): Promise<void> {
    if (!this.config) return;

    const response = await fetch(
      `${this.GMAIL_API_BASE}/users/me/messages/${messageId}?format=full`,
      {
        headers: {
          Authorization: `Bearer ${this.config.gmailAccessToken}`,
        },
      },
    );

    if (!response.ok) return;

    const message = await response.json();
    const threadId = message.threadId;

    // Get or create room
    let roomId = this.threadRoomMappings.get(threadId);

    if (!roomId) {
      const subject = this.getHeader(message, "Subject") || "No Subject";
      const from = this.getHeader(message, "From") || "Unknown";

      roomId = await this.createBridgedRoom(threadId, subject, from);
      this.threadRoomMappings.set(threadId, roomId);
      this.saveState();
    }

    await this.sendEmailToMatrix(message, roomId);
  }

  /**
   * Create a Matrix room for an email thread
   */
  private async createBridgedRoom(
    threadId: string,
    subject: string,
    from: string,
  ): Promise<string> {
    const roomId = await this.matrixService.createRoom({
      name: `📧 ${subject}`,
      topic: `Gmail thread with ${from}`,
      isDirect: false, // Email threads can have multiple participants
      enableEncryption: true,
    });

    this.emit("room:created", {
      matrixRoomId: roomId,
      gmailThreadId: threadId,
      subject,
      from,
    });

    return roomId;
  }

  /**
   * Send email content to Matrix room
   */
  private async sendEmailToMatrix(
    message: GmailMessageData | Record<string, unknown>,
    roomId: string,
  ): Promise<void> {
    const from = this.getHeader(message, "From") || "Unknown";
    const subject = this.getHeader(message, "Subject") || "";
    const date = this.getHeader(message, "Date") || "";
    const body = this.extractBody(message);

    // Format as Matrix message with email styling
    const formattedBody = `
<strong>From:</strong> ${this.escapeHtml(from)}<br/>
<strong>Date:</strong> ${this.escapeHtml(date)}<br/>
<strong>Subject:</strong> ${this.escapeHtml(subject)}<br/>
<hr/>
${body}
    `.trim();

    const plainBody = `From: ${from}\nDate: ${date}\nSubject: ${subject}\n\n${this.stripHtml(body)}`;

    await this.matrixService.sendMessage(roomId, plainBody, {
      formatted: formattedBody,
    });

    const messageId = (message as { id?: string }).id;
    const threadId = (message as { threadId?: string }).threadId;

    if (messageId && threadId) {
      const bridgedEmail: BridgedEmail = {
        id: `gmail_${messageId}`,
        gmailId: messageId,
        threadId,
        matrixRoomId: roomId,
        from,
        subject,
        content: plainBody,
        timestamp: new Date(date),
        direction: "inbound",
        status: "delivered",
      };

      this.emit("email:bridged", bridgedEmail);
    }
  }

  /**
   * Send email reply for a thread
   */
  async sendEmailReply(threadId: string, content: string): Promise<void> {
    if (!this.config) throw new Error("Not initialized");

    // Get thread to find the message to reply to
    const threadResponse = await fetch(
      `${this.GMAIL_API_BASE}/users/me/threads/${threadId}?format=metadata`,
      {
        headers: {
          Authorization: `Bearer ${this.config.gmailAccessToken}`,
        },
      },
    );

    if (!threadResponse.ok) {
      throw new Error(`Failed to get thread: ${threadResponse.status}`);
    }

    const thread = await threadResponse.json();
    const lastMessage = thread.messages?.[thread.messages.length - 1];

    if (!lastMessage) {
      throw new Error("No messages in thread");
    }

    const to = this.getHeader(lastMessage, "From");
    const subject = this.getHeader(lastMessage, "Subject") || "";
    const messageId = this.getHeader(lastMessage, "Message-ID");
    const references = this.getHeader(lastMessage, "References") || "";

    // Build reply email
    const replySubject = subject.startsWith("Re:") ? subject : `Re: ${subject}`;
    const email = this.buildEmail({
      to: to || "",
      subject: replySubject,
      body: content,
      inReplyTo: messageId || "",
      references: `${references} ${messageId}`.trim(),
      threadId,
    });

    // Send via Gmail API
    const response = await fetch(
      `${this.GMAIL_API_BASE}/users/me/messages/send`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.config.gmailAccessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          raw: this.base64Encode(email),
          threadId,
        }),
      },
    );

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Failed to send email: ${error}`);
    }
  }

  /**
   * Build email string
   */
  private buildEmail(options: {
    to: string;
    subject: string;
    body: string;
    inReplyTo?: string;
    references?: string;
    threadId?: string;
  }): string {
    const lines = [
      `To: ${options.to}`,
      `Subject: ${options.subject}`,
      "Content-Type: text/plain; charset=utf-8",
      "MIME-Version: 1.0",
    ];

    if (options.inReplyTo) {
      lines.push(`In-Reply-To: ${options.inReplyTo}`);
    }

    if (options.references) {
      lines.push(`References: ${options.references}`);
    }

    lines.push("", options.body);

    return lines.join("\r\n");
  }

  /**
   * Base64 encode for Gmail API
   */
  private base64Encode(str: string): string {
    return Buffer.from(str)
      .toString("base64")
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/, "");
  }

  /**
   * Get header from Gmail message
   */
  private getHeader(
    message: Record<string, unknown>,
    name: string,
  ): string | undefined {
    const payload = message.payload as
      | { headers?: Array<{ name: string; value: string }> }
      | undefined;
    const headers = payload?.headers || [];
    const header = headers.find(
      (h) => h.name.toLowerCase() === name.toLowerCase(),
    );
    return header?.value;
  }

  /**
   * Extract body from Gmail message
   */
  private extractBody(message: Record<string, unknown>): string {
    const payload = message.payload as
      | {
          body?: { data?: string };
          parts?: Array<{
            mimeType?: string;
            body?: { data?: string };
            parts?: Array<unknown>;
          }>;
        }
      | undefined;

    if (!payload) return "";

    // Check for simple body
    if (payload.body?.data) {
      return this.decodeBase64(payload.body.data);
    }

    // Check parts for text/plain or text/html
    const parts = payload.parts || [];

    // Prefer text/plain
    const textPart = parts.find((p) => p.mimeType === "text/plain");
    if (textPart?.body?.data) {
      return this.decodeBase64(textPart.body.data);
    }

    // Fall back to text/html
    const htmlPart = parts.find((p) => p.mimeType === "text/html");
    if (htmlPart?.body?.data) {
      return this.decodeBase64(htmlPart.body.data);
    }

    // Check nested parts (for multipart/alternative)
    for (const part of parts) {
      const nestedParts = part.parts as
        | Array<{ mimeType?: string; body?: { data?: string } }>
        | undefined;
      if (nestedParts) {
        const nestedText = nestedParts.find((p) => p.mimeType === "text/plain");
        if (nestedText?.body?.data) {
          return this.decodeBase64(nestedText.body.data);
        }
      }
    }

    return "";
  }

  /**
   * Decode base64 Gmail body
   */
  private decodeBase64(data: string): string {
    const base64 = data.replace(/-/g, "+").replace(/_/g, "/");
    return Buffer.from(base64, "base64").toString("utf-8");
  }

  /**
   * Escape HTML
   */
  private escapeHtml(str: string): string {
    return str
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  /**
   * Strip HTML tags
   */
  private stripHtml(html: string): string {
    return htmlToText(html);
  }

  /**
   * Get bridged threads
   */
  getBridgedThreads(): Array<{ gmailThreadId: string; matrixRoomId: string }> {
    return Array.from(this.threadRoomMappings.entries()).map(
      ([gmail, matrix]) => ({
        gmailThreadId: gmail,
        matrixRoomId: matrix,
      }),
    );
  }

  /**
   * Get status
   */
  getStatus(): {
    initialized: boolean;
    matrixConnected: boolean;
    bridgedThreads: number;
    lastSyncHistoryId: string | null;
  } {
    return {
      initialized: this.isInitialized,
      matrixConnected: this.matrixService.isConnected(),
      bridgedThreads: this.threadRoomMappings.size,
      lastSyncHistoryId: this.lastHistoryId,
    };
  }

  /**
   * Stop the bridge
   */
  async stop(): Promise<void> {
    this.stopSyncPolling();
    this.isInitialized = false;
    this.emit("stopped");
  }
}

// Singleton instance
let instance: GmailBridge | null = null;

export function getGmailBridge(): GmailBridge {
  if (!instance) {
    instance = new GmailBridge();
  }
  return instance;
}
