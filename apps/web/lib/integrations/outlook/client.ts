import { prisma } from "@/lib/db/prisma";
import {
  encryptCredentials,
  decryptCredentials,
} from "@/lib/security/encryption";
import { ChannelType } from "@prisma/client";

export interface OutlookMessage {
  id: string;
  conversationId: string;
  from: string;
  to: string[];
  cc?: string[];
  subject: string;
  preview: string;
  body: string;
  bodyContentType: "text" | "html";
  date: Date;
  isRead: boolean;
  hasAttachments: boolean;
  attachments: Array<{
    id: string;
    name: string;
    contentType: string;
    size: number;
  }>;
}

// Microsoft OAuth configuration
const MICROSOFT_CLIENT_ID = process.env.MICROSOFT_CLIENT_ID;
const MICROSOFT_CLIENT_SECRET = process.env.MICROSOFT_CLIENT_SECRET;
const MICROSOFT_TENANT_ID = process.env.MICROSOFT_TENANT_ID || "common";
const MICROSOFT_REDIRECT_URI =
  process.env.MICROSOFT_REDIRECT_URI ||
  (process.env.NEXTAUTH_URL
    ? `${process.env.NEXTAUTH_URL}/api/integrations/outlook/auth`
    : "https://localhost:3000/api/integrations/outlook/auth");

// Microsoft Graph API base URL
const GRAPH_API_BASE = "https://graph.microsoft.com/v1.0";

// Microsoft OAuth endpoints
const getAuthorizeUrl = () =>
  `https://login.microsoftonline.com/${MICROSOFT_TENANT_ID}/oauth2/v2.0/authorize`;
const getTokenUrl = () =>
  `https://login.microsoftonline.com/${MICROSOFT_TENANT_ID}/oauth2/v2.0/token`;

export class OutlookClient {
  private userId: string;
  private accessToken: string | null = null;

  constructor(userId: string) {
    this.userId = userId;

    if (!MICROSOFT_CLIENT_ID || !MICROSOFT_CLIENT_SECRET) {
      throw new Error(
        "Microsoft OAuth credentials not configured. Set MICROSOFT_CLIENT_ID and MICROSOFT_CLIENT_SECRET environment variables.",
      );
    }
  }

  async initialize() {
    // Get stored tokens from database
    const channel = await prisma.channel.findFirst({
      where: {
        userId: this.userId,
        type: ChannelType.OUTLOOK,
        isActive: true,
      },
    });

    if (!channel || !channel.credentials) {
      throw new Error("Outlook channel not found or not active");
    }

    // Decrypt stored tokens
    const tokens = await decryptCredentials(channel.credentials as string);

    // Check if token is expired and refresh if needed
    if (this.isTokenExpired(tokens)) {
      const newTokens = await this.refreshAccessToken(
        tokens.refresh_token,
        channel.id,
      );
      this.accessToken = newTokens.access_token;
    } else {
      this.accessToken = tokens.access_token;
    }
  }

  private isTokenExpired(tokens: any): boolean {
    if (!tokens.expires_at) return true;
    // Add 5 minute buffer
    return Date.now() >= tokens.expires_at - 5 * 60 * 1000;
  }

  private async refreshAccessToken(
    refreshToken: string,
    channelId: string,
  ): Promise<any> {
    const response = await fetch(getTokenUrl(), {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        client_id: MICROSOFT_CLIENT_ID!,
        client_secret: MICROSOFT_CLIENT_SECRET!,
        refresh_token: refreshToken,
        grant_type: "refresh_token",
        scope:
          "https://graph.microsoft.com/Mail.Read https://graph.microsoft.com/Mail.Send https://graph.microsoft.com/User.Read offline_access",
      }),
    });

    if (!response.ok) {
      const error = await response.json();
      console.error("[Outlook] Token refresh failed:", error);
      throw new Error("Failed to refresh Outlook access token");
    }

    const tokens = await response.json();

    // Calculate expires_at
    const expiresAt = Date.now() + tokens.expires_in * 1000;
    const tokensWithExpiry = { ...tokens, expires_at: expiresAt };

    // Update stored tokens
    await prisma.channel.update({
      where: { id: channelId },
      data: {
        credentials: await encryptCredentials(tokensWithExpiry),
      },
    });

    return tokensWithExpiry;
  }

  getAuthUrl(state: string): string {
    const scopes = [
      "https://graph.microsoft.com/Mail.Read",
      "https://graph.microsoft.com/Mail.ReadWrite",
      "https://graph.microsoft.com/Mail.Send",
      "https://graph.microsoft.com/User.Read",
      "offline_access",
    ];

    const params = new URLSearchParams({
      client_id: MICROSOFT_CLIENT_ID!,
      response_type: "code",
      redirect_uri: MICROSOFT_REDIRECT_URI,
      scope: scopes.join(" "),
      state,
      response_mode: "query",
    });

    return `${getAuthorizeUrl()}?${params.toString()}`;
  }

  async exchangeCodeForTokens(code: string): Promise<any> {
    const response = await fetch(getTokenUrl(), {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        client_id: MICROSOFT_CLIENT_ID!,
        client_secret: MICROSOFT_CLIENT_SECRET!,
        code,
        redirect_uri: MICROSOFT_REDIRECT_URI,
        grant_type: "authorization_code",
      }),
    });

    if (!response.ok) {
      const error = await response.json();
      console.error("[Outlook] Token exchange failed:", error);
      throw new Error(
        error.error_description || "Failed to exchange code for tokens",
      );
    }

    const tokens = await response.json();

    // Calculate expires_at
    const expiresAt = Date.now() + tokens.expires_in * 1000;
    return { ...tokens, expires_at: expiresAt };
  }

  async getUserProfile(
    accessToken: string,
  ): Promise<{ email: string; name: string }> {
    const response = await fetch(`${GRAPH_API_BASE}/me`, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });

    if (!response.ok) {
      throw new Error("Failed to get user profile");
    }

    const profile = await response.json();
    return {
      email: profile.mail || profile.userPrincipalName,
      name: profile.displayName,
    };
  }

  async handleCallback(tokens: any, email: string): Promise<void> {
    // Store tokens in database
    await prisma.channel.upsert({
      where: {
        userId_type_accountId: {
          userId: this.userId,
          type: ChannelType.OUTLOOK,
          accountId: email,
        },
      },
      update: {
        credentials: await encryptCredentials(tokens),
        isActive: true,
      },
      create: {
        userId: this.userId,
        type: ChannelType.OUTLOOK,
        name: `Outlook - ${email}`,
        accountId: email,
        credentials: await encryptCredentials(tokens),
        isActive: true,
      },
    });
  }

  private getAccessToken(): string {
    if (!this.accessToken) {
      throw new Error(
        "Outlook client not initialized. Call initialize() first.",
      );
    }
    return this.accessToken;
  }

  private async graphRequest(
    endpoint: string,
    options: RequestInit = {},
  ): Promise<any> {
    const response = await fetch(`${GRAPH_API_BASE}${endpoint}`, {
      ...options,
      headers: {
        Authorization: `Bearer ${this.getAccessToken()}`,
        "Content-Type": "application/json",
        ...options.headers,
      },
    });

    if (!response.ok) {
      const error = await response
        .json()
        .catch(() => ({ message: response.statusText }));
      console.error("[Outlook] Graph API error:", error);
      throw new Error(error.error?.message || "Graph API request failed");
    }

    return response.json();
  }

  async listMessages(folder = "inbox", top = 50): Promise<OutlookMessage[]> {
    await this.initialize();

    const data = await this.graphRequest(
      `/me/mailFolders/${folder}/messages?$top=${top}&$orderby=receivedDateTime desc&$select=id,conversationId,from,toRecipients,ccRecipients,subject,bodyPreview,body,receivedDateTime,isRead,hasAttachments`,
    );

    return data.value.map((msg: any) => this.parseMessage(msg));
  }

  async getMessage(messageId: string): Promise<OutlookMessage> {
    await this.initialize();

    const msg = await this.graphRequest(`/me/messages/${messageId}`);

    // Get attachments if present
    let attachments: any[] = [];
    if (msg.hasAttachments) {
      const attachmentData = await this.graphRequest(
        `/me/messages/${messageId}/attachments`,
      );
      attachments = attachmentData.value || [];
    }

    return this.parseMessage(msg, attachments);
  }

  private parseMessage(msg: any, attachments: any[] = []): OutlookMessage {
    return {
      id: msg.id,
      conversationId: msg.conversationId,
      from: msg.from?.emailAddress?.address || "",
      to: (msg.toRecipients || []).map((r: any) => r.emailAddress?.address),
      cc: (msg.ccRecipients || []).map((r: any) => r.emailAddress?.address),
      subject: msg.subject || "",
      preview: msg.bodyPreview || "",
      body: msg.body?.content || "",
      bodyContentType:
        msg.body?.contentType?.toLowerCase() === "html" ? "html" : "text",
      date: new Date(msg.receivedDateTime),
      isRead: msg.isRead || false,
      hasAttachments: msg.hasAttachments || false,
      attachments: attachments.map((att: any) => ({
        id: att.id,
        name: att.name,
        contentType: att.contentType,
        size: att.size,
      })),
    };
  }

  async sendMessage(
    to: string[],
    subject: string,
    body: string,
    isHtml = false,
  ): Promise<string> {
    await this.initialize();

    const message = {
      message: {
        subject,
        body: {
          contentType: isHtml ? "HTML" : "Text",
          content: body,
        },
        toRecipients: to.map((email) => ({
          emailAddress: { address: email },
        })),
      },
      saveToSentItems: true,
    };

    await this.graphRequest("/me/sendMail", {
      method: "POST",
      body: JSON.stringify(message),
    });

    // sendMail returns 202 Accepted with no body
    return "sent";
  }

  async replyToMessage(
    messageId: string,
    body: string,
    replyAll = false,
  ): Promise<string> {
    await this.initialize();

    const endpoint = replyAll ? "replyAll" : "reply";

    await this.graphRequest(`/me/messages/${messageId}/${endpoint}`, {
      method: "POST",
      body: JSON.stringify({
        message: {
          body: {
            contentType: "Text",
            content: body,
          },
        },
      }),
    });

    return "sent";
  }

  async markAsRead(messageId: string): Promise<void> {
    await this.initialize();

    await this.graphRequest(`/me/messages/${messageId}`, {
      method: "PATCH",
      body: JSON.stringify({ isRead: true }),
    });
  }

  async disconnect(): Promise<void> {
    // Note: Microsoft doesn't have a simple token revocation endpoint like Google
    // The tokens will naturally expire. We just clean up locally.

    // Delete the channel and credentials from database
    await prisma.channel.deleteMany({
      where: {
        userId: this.userId,
        type: ChannelType.OUTLOOK,
      },
    });
  }
}
