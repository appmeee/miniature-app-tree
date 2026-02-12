import { google, gmail_v1 } from "googleapis";
import { prisma } from "@/lib/db/prisma";
import {
  encryptCredentials,
  decryptCredentials,
} from "@/lib/security/encryption";
import { ChannelType } from "@prisma/client";

export interface GmailMessage {
  id: string;
  threadId: string;
  from: string;
  to: string;
  cc?: string;
  subject: string;
  snippet: string;
  body: string;
  htmlBody?: string;
  date: Date;
  attachments: Array<{
    filename: string;
    mimeType: string;
    size: number;
    attachmentId: string;
  }>;
  labels: string[];
}

// Gmail OAuth configuration
const GMAIL_CLIENT_ID = process.env.GOOGLE_CLIENT_ID;
const GMAIL_CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET;
const GMAIL_REDIRECT_URI =
  process.env.GOOGLE_REDIRECT_URI ||
  (process.env.NEXTAUTH_URL
    ? `${process.env.NEXTAUTH_URL}/api/integrations/gmail/auth`
    : "https://localhost:3000/api/integrations/gmail/auth");

// Type for OAuth2Client to avoid version mismatches between google-auth-library versions
type OAuth2ClientType = InstanceType<typeof google.auth.OAuth2>;

export class GmailClient {
  private oauth2Client: OAuth2ClientType;
  private gmail: gmail_v1.Gmail | null = null;
  private userId: string;

  constructor(userId: string) {
    this.userId = userId;

    if (!GMAIL_CLIENT_ID || !GMAIL_CLIENT_SECRET) {
      throw new Error(
        "Gmail OAuth credentials not configured. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET environment variables.",
      );
    }

    this.oauth2Client = new google.auth.OAuth2(
      GMAIL_CLIENT_ID,
      GMAIL_CLIENT_SECRET,
      GMAIL_REDIRECT_URI,
    );
  }

  async initialize() {
    // Get stored tokens from database
    const channel = await prisma.channel.findFirst({
      where: {
        userId: this.userId,
        type: ChannelType.GMAIL,
        isActive: true,
      },
    });

    if (!channel || !channel.credentials) {
      throw new Error("Gmail channel not found or not active");
    }

    // Decrypt stored tokens
    const tokens = await decryptCredentials(channel.credentials as string);
    this.oauth2Client.setCredentials(tokens);

    // Initialize Gmail API
    this.gmail = google.gmail({ version: "v1", auth: this.oauth2Client });

    // Refresh token if needed
    if (this.isTokenExpired(tokens)) {
      await this.refreshAccessToken(channel.id);
    }
  }

  private isTokenExpired(tokens: any): boolean {
    if (!tokens.expiry_date) return true;
    return Date.now() >= tokens.expiry_date;
  }

  private async refreshAccessToken(channelId: string) {
    try {
      // Check if we have a refresh token before attempting refresh
      const currentCreds = this.oauth2Client.credentials;
      if (!currentCreds.refresh_token) {
        console.error(
          "[Gmail] No refresh token available - user needs to reconnect",
        );
        throw new Error(
          "Gmail authorization expired. Please disconnect and reconnect your Gmail account to grant offline access.",
        );
      }

      const { credentials } = await this.oauth2Client.refreshAccessToken();
      this.oauth2Client.setCredentials(credentials);

      // Update stored tokens (preserve refresh_token if new response doesn't include one)
      const updatedCredentials = {
        ...credentials,
        refresh_token: credentials.refresh_token || currentCreds.refresh_token,
      };

      await prisma.channel.update({
        where: { id: channelId },
        data: {
          credentials: await encryptCredentials(updatedCredentials),
        },
      });
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      console.error("[Gmail] Token refresh failed:", errorMessage);

      // Check for common OAuth errors
      if (
        errorMessage.includes("invalid_grant") ||
        errorMessage.includes("Token has been expired or revoked")
      ) {
        throw new Error(
          "Gmail authorization expired. Please reconnect your Gmail account.",
        );
      }

      // Check for no refresh token error
      if (
        errorMessage.includes("No refresh token") ||
        errorMessage.includes("refresh_token")
      ) {
        throw new Error(
          "Gmail authorization expired. Please disconnect and reconnect your Gmail account.",
        );
      }

      throw new Error(`Failed to refresh Gmail access token: ${errorMessage}`);
    }
  }

  async getAuthUrl(state: string): Promise<string> {
    const scopes = [
      // OpenID / UserInfo
      "openid",
      "https://www.googleapis.com/auth/userinfo.email",
      "https://www.googleapis.com/auth/userinfo.profile",

      // Gmail Scopes
      "https://www.googleapis.com/auth/gmail.readonly",
      "https://www.googleapis.com/auth/gmail.send",
      "https://www.googleapis.com/auth/gmail.compose",
      "https://www.googleapis.com/auth/gmail.modify",
      "https://www.googleapis.com/auth/gmail.labels",

      // Calendar Scopes (Comprehensive List to match Console)
      "https://www.googleapis.com/auth/calendar",
      "https://www.googleapis.com/auth/calendar.events",
      "https://www.googleapis.com/auth/calendar.events.readonly",
      "https://www.googleapis.com/auth/calendar.events.owned",
      "https://www.googleapis.com/auth/calendar.events.owned.readonly",
      "https://www.googleapis.com/auth/calendar.events.public.readonly",
      "https://www.googleapis.com/auth/calendar.events.freebusy",
      "https://www.googleapis.com/auth/calendar.freebusy",
      "https://www.googleapis.com/auth/calendar.calendarlist",
      "https://www.googleapis.com/auth/calendar.calendarlist.readonly",
      "https://www.googleapis.com/auth/calendar.calendars",
      "https://www.googleapis.com/auth/calendar.calendars.readonly",
      "https://www.googleapis.com/auth/calendar.settings.readonly",
      "https://www.googleapis.com/auth/calendar.app.created",
    ];

    return this.oauth2Client.generateAuthUrl({
      access_type: "offline",
      scope: scopes,
      state,
      include_granted_scopes: true,
      // Force consent screen to always get a new refresh token
      // Without this, Google only returns refresh_token on first auth
      prompt: "consent",
    });
  }

  async handleCallback(tokens: any, email: string): Promise<void> {
    // Store tokens in database (tokens already exchanged by auth route)
    await prisma.channel.upsert({
      where: {
        userId_type_accountId: {
          userId: this.userId,
          type: ChannelType.GMAIL,
          accountId: email,
        },
      },
      update: {
        credentials: await encryptCredentials(tokens),
        isActive: true,
      },
      create: {
        userId: this.userId,
        type: ChannelType.GMAIL,
        name: `Gmail - ${email}`,
        accountId: email,
        credentials: await encryptCredentials(tokens),
        isActive: true,
      },
    });
  }

  private getGmail(): gmail_v1.Gmail {
    if (!this.gmail) {
      throw new Error("Gmail client not initialized. Call initialize() first.");
    }
    return this.gmail;
  }

  /**
   * List message IDs only (no full content fetch)
   * Use this for efficient sync - check DB first, then fetch only new messages
   */
  async listMessageIds(
    query = "in:inbox",
    maxResults = 50,
  ): Promise<Array<{ id: string; threadId: string }>> {
    await this.initialize();
    const gmail = this.getGmail();

    try {
      const response = await gmail.users.messages.list({
        userId: "me",
        q: query,
        maxResults,
      });

      if (!response.data.messages) {
        return [];
      }

      return response.data.messages.map((m: any) => ({
        id: m.id,
        threadId: m.threadId,
      }));
    } catch (error) {
      console.error("Error listing Gmail message IDs:", error);
      throw error;
    }
  }

  /**
   * Fetch multiple messages by ID in parallel (with concurrency limit)
   * Only call this for messages that don't exist in your database
   */
  async getMessagesBatch(
    messageIds: string[],
    concurrency = 10,
  ): Promise<GmailMessage[]> {
    if (messageIds.length === 0) return [];

    const results: GmailMessage[] = [];

    // Process in batches to avoid overwhelming the API
    for (let i = 0; i < messageIds.length; i += concurrency) {
      const batch = messageIds.slice(i, i + concurrency);
      const batchResults = await Promise.all(
        batch.map((id) =>
          this.getMessage(id).catch((err) => {
            console.error(`Error fetching message ${id}:`, err);
            return null;
          }),
        ),
      );
      results.push(
        ...batchResults.filter((m): m is GmailMessage => m !== null),
      );
    }

    return results;
  }

  async getThread(
    threadId: string,
    format: "metadata" | "full" = "full",
  ): Promise<{ id: string; messages: GmailMessage[]; snippet: string }> {
    await this.initialize();
    const gmail = this.getGmail();

    const response = await gmail.users.threads.get({
      userId: "me",
      id: threadId,
      format,
      ...(format === "metadata"
        ? { metadataHeaders: ["From", "To", "Cc", "Subject", "Date"] }
        : {}),
    });

    const thread = response.data;
    const messages: GmailMessage[] = (thread.messages || []).map((msg: any) => {
      const headers = msg.payload?.headers || [];
      const getHeader = (name: string) =>
        headers.find((h: any) => h.name === name)?.value || "";

      const bodyParts =
        format === "full"
          ? this.extractBodyParts(msg.payload)
          : { plainText: "", htmlContent: "" };

      return {
        id: msg.id || "",
        threadId: msg.threadId || "",
        from: getHeader("From"),
        to: getHeader("To"),
        cc: getHeader("Cc") || undefined,
        subject: getHeader("Subject"),
        snippet: msg.snippet || "",
        body: bodyParts.htmlContent || bodyParts.plainText,
        htmlBody: bodyParts.htmlContent || undefined,
        date: new Date(parseInt(msg.internalDate || "0")),
        attachments:
          format === "full" ? this.extractAttachments(msg.payload) : [],
        labels: msg.labelIds || [],
      };
    });

    return {
      id: thread.id || "",
      messages,
      snippet: thread.snippet || "",
    };
  }

  /**
   * @deprecated Use listMessageIds + getMessagesBatch for efficient sync
   * This method fetches EVERY message individually (N+1 pattern)
   */
  async listMessages(
    query = "in:inbox",
    maxResults = 50,
  ): Promise<GmailMessage[]> {
    console.warn(
      "[Gmail] listMessages is deprecated - use listMessageIds + getMessagesBatch instead",
    );
    const ids = await this.listMessageIds(query, maxResults);
    return this.getMessagesBatch(ids.map((m) => m.id));
  }

  async getMessage(messageId: string): Promise<GmailMessage> {
    const gmail = this.getGmail();

    try {
      const response = await gmail.users.messages.get({
        userId: "me",
        id: messageId,
        format: "full",
      });

      const message = response.data;
      const headers = message.payload?.headers || [];

      const getHeader = (name: string) =>
        headers.find((h) => h.name === name)?.value || "";

      // Parse message body
      const body = this.extractBody(message.payload);

      // Extract attachments
      const attachments = this.extractAttachments(message.payload);

      return {
        id: message.id || "",
        threadId: message.threadId || "",
        from: getHeader("From"),
        to: getHeader("To"),
        cc: getHeader("Cc") || undefined, // Extract CC recipients
        subject: getHeader("Subject"),
        snippet: message.snippet || "",
        body,
        date: new Date(parseInt(message.internalDate || "0")),
        attachments,
        labels: message.labelIds || [],
      };
    } catch (error) {
      console.error("Error getting Gmail message:", error);
      throw error;
    }
  }

  private extractBodyParts(payload: any): {
    plainText: string;
    htmlContent: string;
  } {
    let plainText = "";
    let htmlContent = "";

    const extractFromPart = (part: any) => {
      if (part.mimeType === "text/plain" && part.body?.data && !plainText) {
        plainText = this.decodeBase64(part.body.data);
      } else if (
        part.mimeType === "text/html" &&
        part.body?.data &&
        !htmlContent
      ) {
        htmlContent = this.decodeBase64(part.body.data);
      } else if (part.mimeType === "multipart/alternative" && part.parts) {
        for (const nestedPart of part.parts) {
          extractFromPart(nestedPart);
        }
      } else if (part.parts) {
        for (const nestedPart of part.parts) {
          extractFromPart(nestedPart);
        }
      }
    };

    if (payload.body?.data) {
      const mimeType = payload.mimeType || "";
      if (mimeType.includes("html")) {
        htmlContent = this.decodeBase64(payload.body.data);
      } else {
        plainText = this.decodeBase64(payload.body.data);
      }
    } else if (payload.parts) {
      for (const part of payload.parts) {
        extractFromPart(part);
      }
    }

    return { plainText, htmlContent };
  }

  private extractBody(payload: any): string {
    const { plainText, htmlContent } = this.extractBodyParts(payload);
    return htmlContent || plainText;
  }

  private extractAttachments(payload: any): any[] {
    const attachments: any[] = [];

    const processPartForAttachments = (part: any) => {
      if (part.filename && part.body?.attachmentId) {
        attachments.push({
          filename: part.filename,
          mimeType: part.mimeType,
          size: part.body.size,
          attachmentId: part.body.attachmentId,
        });
      }

      if (part.parts) {
        part.parts.forEach(processPartForAttachments);
      }
    };

    if (payload.parts) {
      payload.parts.forEach(processPartForAttachments);
    }

    return attachments;
  }

  private decodeBase64(data: string): string {
    return Buffer.from(data, "base64url").toString("utf-8");
  }

  async sendMessage(
    to: string,
    subject: string,
    body: string,
    options?: {
      cc?: string;
      bcc?: string;
      htmlBody?: string;
      attachments?: Array<{ filename: string; mimeType: string; data: string }>;
    },
  ): Promise<string> {
    await this.initialize();
    const gmail = this.getGmail();

    const encodedMessage = this.buildRawMessage(to, subject, body, options);

    try {
      const response = await gmail.users.messages.send({
        userId: "me",
        requestBody: {
          raw: encodedMessage,
        },
      });

      return response.data.id || "";
    } catch (error) {
      console.error("Error sending Gmail message:", error);
      throw error;
    }
  }

  /**
   * Reply to an existing email thread
   */
  async replyToThread(
    threadId: string,
    body: string,
    options?: {
      htmlBody?: string;
      attachments?: Array<{ filename: string; mimeType: string; data: string }>;
    },
  ): Promise<string> {
    await this.initialize();
    const gmail = this.getGmail();

    try {
      // Get the thread to find the last message
      const threadResponse = await gmail.users.threads.get({
        userId: "me",
        id: threadId,
        format: "metadata",
        metadataHeaders: ["From", "To", "Subject", "Message-ID", "References"],
      });

      const messages = threadResponse.data.messages || [];
      if (messages.length === 0) {
        throw new Error("No messages in thread");
      }

      const lastMessage = messages[messages.length - 1];
      const headers = lastMessage.payload?.headers || [];

      const getHeader = (name: string) =>
        headers.find((h) => h.name?.toLowerCase() === name.toLowerCase())
          ?.value || "";

      const originalFrom = getHeader("From");
      const originalSubject = getHeader("Subject");
      const messageId = getHeader("Message-ID");
      const existingReferences = getHeader("References");

      // Build reply subject
      const replySubject = originalSubject.startsWith("Re:")
        ? originalSubject
        : `Re: ${originalSubject}`;

      // Build references header (chain of message IDs)
      const references = existingReferences
        ? `${existingReferences} ${messageId}`
        : messageId;

      const encodedMessage = this.buildRawMessage(
        originalFrom,
        replySubject,
        body,
        {
          htmlBody: options?.htmlBody,
          attachments: options?.attachments,
          inReplyTo: messageId || undefined,
          references: references?.trim() || undefined,
        },
      );

      const response = await gmail.users.messages.send({
        userId: "me",
        requestBody: {
          raw: encodedMessage,
          threadId: threadId,
        },
      });

      return response.data.id || "";
    } catch (error) {
      console.error("Error replying to Gmail thread:", error);
      throw error;
    }
  }

  /**
   * @deprecated This method starts an infinite polling loop - don't use in serverless
   * For production, use Gmail Push Notifications (Pub/Sub) instead
   * Background sync is handled by frontend polling (useBackgroundSync hook)
   */
  async watchForNewMessages(_callback: (message: GmailMessage) => void) {
    console.warn(
      "[Gmail] watchForNewMessages is deprecated - use frontend polling or Pub/Sub",
    );
    // Removed: setInterval polling loop
    // Gmail Push Notifications (Pub/Sub) should be used for production real-time updates
  }

  /**
   * Fetch message changes since a given historyId (incremental sync).
   * Returns new message IDs that were added to inbox/sent since the last sync.
   */
  async getHistory(
    startHistoryId: string,
    maxResults = 100,
  ): Promise<{
    messageIds: Array<{ id: string; threadId: string }>;
    newHistoryId: string | null;
  }> {
    await this.initialize();
    const gmail = this.getGmail();

    const messageIds: Array<{ id: string; threadId: string }> = [];
    let pageToken: string | undefined;
    let latestHistoryId: string | null = null;

    try {
      do {
        const response = await gmail.users.history.list({
          userId: "me",
          startHistoryId,
          historyTypes: ["messageAdded"],
          maxResults,
          pageToken,
        });

        latestHistoryId = response.data.historyId || null;

        if (response.data.history) {
          for (const record of response.data.history) {
            if (record.messagesAdded) {
              for (const added of record.messagesAdded) {
                if (added.message?.id && added.message?.threadId) {
                  messageIds.push({
                    id: added.message.id,
                    threadId: added.message.threadId,
                  });
                }
              }
            }
          }
        }

        pageToken = response.data.nextPageToken || undefined;
      } while (pageToken);

      return { messageIds, newHistoryId: latestHistoryId };
    } catch (error: unknown) {
      // If historyId is too old (404), caller should fall back to full sync
      if (
        error instanceof Error &&
        "code" in error &&
        (error as { code: number }).code === 404
      ) {
        return { messageIds: [], newHistoryId: null };
      }
      throw error;
    }
  }

  /**
   * Get the current profile historyId (used to seed GmailState on first sync)
   */
  async getProfileHistoryId(): Promise<string | null> {
    await this.initialize();
    const gmail = this.getGmail();

    const profile = await gmail.users.getProfile({ userId: "me" });
    return profile.data.historyId || null;
  }

  async markAsRead(messageId: string): Promise<void> {
    await this.initialize();
    const gmail = this.getGmail();

    try {
      await gmail.users.messages.modify({
        userId: "me",
        id: messageId,
        requestBody: {
          removeLabelIds: ["UNREAD"],
        },
      });
    } catch (error) {
      console.error("Error marking message as read:", error);
      throw error;
    }
  }

  async markAsUnread(messageId: string): Promise<void> {
    await this.initialize();
    const gmail = this.getGmail();

    try {
      await gmail.users.messages.modify({
        userId: "me",
        id: messageId,
        requestBody: {
          addLabelIds: ["UNREAD"],
        },
      });
    } catch (error) {
      console.error("Error marking message as unread:", error);
      throw error;
    }
  }

  /**
   * Set read status for a message (toggle between read/unread)
   * @param messageId Gmail message ID
   * @param isRead true to mark as read, false to mark as unread
   */
  async setReadStatus(messageId: string, isRead: boolean): Promise<void> {
    if (isRead) {
      await this.markAsRead(messageId);
    } else {
      await this.markAsUnread(messageId);
    }
  }

  // ==================== DRAFT METHODS ====================

  /**
   * Create a new draft email
   * @param to Recipient email address
   * @param subject Email subject
   * @param body Plain text body
   * @param options Optional cc, bcc, and htmlBody
   * @returns Draft ID
   */
  async createDraft(
    to: string,
    subject: string,
    body: string,
    options?: { cc?: string; bcc?: string; htmlBody?: string },
  ): Promise<string> {
    await this.initialize();
    const gmail = this.getGmail();

    const encodedMessage = this.buildRawMessage(to, subject, body, options);

    try {
      const response = await gmail.users.drafts.create({
        userId: "me",
        requestBody: {
          message: { raw: encodedMessage },
        },
      });

      return response.data.id || "";
    } catch (error) {
      console.error("Error creating Gmail draft:", error);
      throw error;
    }
  }

  /**
   * List user's drafts with basic info
   * @param maxResults Maximum number of drafts to return (default 20)
   * @returns Array of draft summaries
   */
  async listDrafts(
    maxResults = 20,
  ): Promise<Array<{ id: string; messageId: string }>> {
    await this.initialize();
    const gmail = this.getGmail();

    try {
      const response = await gmail.users.drafts.list({
        userId: "me",
        maxResults,
      });

      if (!response.data.drafts) {
        return [];
      }

      return response.data.drafts.map((d) => ({
        id: d.id || "",
        messageId: d.message?.id || "",
      }));
    } catch (error) {
      console.error("Error listing Gmail drafts:", error);
      throw error;
    }
  }

  /**
   * Get full draft content by ID
   * @param draftId Draft ID
   * @returns Draft with message content
   */
  async getDraft(
    draftId: string,
  ): Promise<{ id: string; message: GmailMessage }> {
    await this.initialize();
    const gmail = this.getGmail();

    try {
      const response = await gmail.users.drafts.get({
        userId: "me",
        id: draftId,
        format: "full",
      });

      const draft = response.data;
      const message = draft.message;
      const headers = message?.payload?.headers || [];

      const getHeader = (name: string) =>
        headers.find((h) => h.name === name)?.value || "";

      const body = this.extractBody(message?.payload);
      const attachments = this.extractAttachments(message?.payload);

      return {
        id: draft.id || "",
        message: {
          id: message?.id || "",
          threadId: message?.threadId || "",
          from: getHeader("From"),
          to: getHeader("To"),
          cc: getHeader("Cc") || undefined,
          subject: getHeader("Subject"),
          snippet: message?.snippet || "",
          body,
          date: new Date(parseInt(message?.internalDate || "0")),
          attachments,
          labels: message?.labelIds || [],
        },
      };
    } catch (error) {
      console.error("Error getting Gmail draft:", error);
      throw error;
    }
  }

  /**
   * Update an existing draft
   * @param draftId Draft ID to update
   * @param to Recipient email address
   * @param subject Email subject
   * @param body Plain text body
   * @param options Optional cc, bcc, and htmlBody
   * @returns Updated draft ID
   */
  async updateDraft(
    draftId: string,
    to: string,
    subject: string,
    body: string,
    options?: { cc?: string; bcc?: string; htmlBody?: string },
  ): Promise<string> {
    await this.initialize();
    const gmail = this.getGmail();

    const encodedMessage = this.buildRawMessage(to, subject, body, options);

    try {
      const response = await gmail.users.drafts.update({
        userId: "me",
        id: draftId,
        requestBody: {
          message: { raw: encodedMessage },
        },
      });

      return response.data.id || "";
    } catch (error) {
      console.error("Error updating Gmail draft:", error);
      throw error;
    }
  }

  /**
   * Delete a draft
   * @param draftId Draft ID to delete
   */
  async deleteDraft(draftId: string): Promise<void> {
    await this.initialize();
    const gmail = this.getGmail();

    try {
      await gmail.users.drafts.delete({
        userId: "me",
        id: draftId,
      });
    } catch (error) {
      console.error("Error deleting Gmail draft:", error);
      throw error;
    }
  }

  /**
   * Send an existing draft
   * @param draftId Draft ID to send
   * @returns Sent message ID
   */
  async sendDraft(draftId: string): Promise<string> {
    await this.initialize();
    const gmail = this.getGmail();

    try {
      const response = await gmail.users.drafts.send({
        userId: "me",
        requestBody: {
          id: draftId,
        },
      });

      return response.data.id || "";
    } catch (error) {
      console.error("Error sending Gmail draft:", error);
      throw error;
    }
  }

  /**
   * Build RFC 2822 message and base64url encode it.
   * Supports plain text, multipart/alternative (text + HTML),
   * and multipart/mixed (with file attachments).
   */
  private buildRawMessage(
    to: string,
    subject: string,
    body: string,
    options?: {
      cc?: string;
      bcc?: string;
      htmlBody?: string;
      attachments?: Array<{ filename: string; mimeType: string; data: string }>;
      inReplyTo?: string;
      references?: string;
    },
  ): string {
    const hasHtml = !!options?.htmlBody;
    const hasAttachments = options?.attachments && options.attachments.length > 0;

    const headers: string[] = ["MIME-Version: 1.0", `To: ${to}`];
    if (options?.cc) headers.push(`Cc: ${options.cc}`);
    if (options?.bcc) headers.push(`Bcc: ${options.bcc}`);
    if (options?.inReplyTo) headers.push(`In-Reply-To: ${options.inReplyTo}`);
    if (options?.references) headers.push(`References: ${options.references}`);
    headers.push(`Subject: ${subject}`);

    let message: string;

    if (hasAttachments) {
      // multipart/mixed: body content + attachments
      const mixedBoundary = `----=_Mixed_${Date.now()}_${Math.random().toString(36).substring(2)}`;
      headers.push(`Content-Type: multipart/mixed; boundary="${mixedBoundary}"`);

      const parts: string[] = [];

      if (hasHtml) {
        // Nested multipart/alternative for text + HTML
        const altBoundary = `----=_Alt_${Date.now()}_${Math.random().toString(36).substring(2)}`;
        parts.push(
          `--${mixedBoundary}`,
          `Content-Type: multipart/alternative; boundary="${altBoundary}"`,
          "",
          `--${altBoundary}`,
          "Content-Type: text/plain; charset=utf-8",
          "Content-Transfer-Encoding: 8bit",
          "",
          body,
          "",
          `--${altBoundary}`,
          "Content-Type: text/html; charset=utf-8",
          "Content-Transfer-Encoding: 8bit",
          "",
          options!.htmlBody!,
          "",
          `--${altBoundary}--`,
        );
      } else {
        parts.push(
          `--${mixedBoundary}`,
          "Content-Type: text/plain; charset=utf-8",
          "Content-Transfer-Encoding: 8bit",
          "",
          body,
        );
      }

      // Append each attachment
      for (const att of options!.attachments!) {
        // Strip data URL prefix if present (e.g. "data:image/png;base64,...")
        const base64Data = att.data.includes(",")
          ? att.data.split(",")[1]
          : att.data;

        parts.push(
          "",
          `--${mixedBoundary}`,
          `Content-Type: ${att.mimeType}; name="${att.filename}"`,
          `Content-Disposition: attachment; filename="${att.filename}"`,
          "Content-Transfer-Encoding: base64",
          "",
          base64Data,
        );
      }

      parts.push("", `--${mixedBoundary}--`);

      message = [...headers, "", ...parts].join("\r\n");
    } else if (hasHtml) {
      // multipart/alternative: text + HTML, no attachments
      const boundary = `----=_Part_${Date.now()}_${Math.random().toString(36).substring(2)}`;
      headers.push(`Content-Type: multipart/alternative; boundary="${boundary}"`);

      message = [
        ...headers,
        "",
        `--${boundary}`,
        "Content-Type: text/plain; charset=utf-8",
        "Content-Transfer-Encoding: 8bit",
        "",
        body,
        "",
        `--${boundary}`,
        "Content-Type: text/html; charset=utf-8",
        "Content-Transfer-Encoding: 8bit",
        "",
        options!.htmlBody!,
        "",
        `--${boundary}--`,
      ].join("\r\n");
    } else {
      // Plain text only
      headers.push("Content-Type: text/plain; charset=utf-8");
      headers.push("Content-Transfer-Encoding: 8bit");
      message = [...headers, "", body].join("\r\n");
    }

    return Buffer.from(message)
      .toString("base64")
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/, "");
  }

  async disconnect(): Promise<void> {
    // Get the channel to retrieve stored tokens
    const channel = await prisma.channel.findFirst({
      where: {
        userId: this.userId,
        type: ChannelType.GMAIL,
      },
    });

    // Revoke the OAuth token with Google
    if (channel?.credentials) {
      try {
        const tokens = await decryptCredentials(channel.credentials as string);
        const tokenToRevoke = tokens.access_token || tokens.refresh_token;

        if (tokenToRevoke) {
          // Revoke token using Google's OAuth revoke endpoint
          await fetch(
            `https://oauth2.googleapis.com/revoke?token=${tokenToRevoke}`,
            {
              method: "POST",
              headers: {
                "Content-Type": "application/x-www-form-urlencoded",
              },
            },
          );
        }
      } catch (error) {
        // Log but don't fail - we still want to clean up locally even if revoke fails
        console.error("Failed to revoke Google OAuth token:", error);
      }
    }

    // Delete the channel and credentials from database (not just deactivate)
    await prisma.channel.deleteMany({
      where: {
        userId: this.userId,
        type: ChannelType.GMAIL,
      },
    });
  }
}
