import { prisma } from "@/lib/db/prisma";
import {
  encryptCredentials,
  decryptCredentials,
} from "@/lib/security/encryption";
import { ChannelType } from "@prisma/client";

export interface TeamsMessage {
  id: string;
  teamId: string;
  channelId: string;
  from: string;
  fromUserId: string;
  body: string;
  bodyContentType: "text" | "html";
  date: Date;
  replyToId?: string;
  mentions?: string[];
  attachments?: Array<{
    id: string;
    name: string;
    contentType: string;
    contentUrl: string;
  }>;
}

export interface TeamsTeam {
  id: string;
  displayName: string;
  description?: string;
}

export interface TeamsChannel {
  id: string;
  teamId: string;
  displayName: string;
  description?: string;
  membershipType: "standard" | "private" | "shared";
}

// Microsoft OAuth configuration (shared with Outlook)
const MICROSOFT_CLIENT_ID = process.env.MICROSOFT_CLIENT_ID;
const MICROSOFT_CLIENT_SECRET = process.env.MICROSOFT_CLIENT_SECRET;
const MICROSOFT_TENANT_ID = process.env.MICROSOFT_TENANT_ID || "common";
const TEAMS_REDIRECT_URI =
  process.env.TEAMS_REDIRECT_URI ||
  (process.env.NEXTAUTH_URL
    ? `${process.env.NEXTAUTH_URL}/api/integrations/teams/auth`
    : "https://localhost:3000/api/integrations/teams/auth");

// Microsoft Graph API base URL
const GRAPH_API_BASE = "https://graph.microsoft.com/v1.0";

// Microsoft OAuth endpoints
const getAuthorizeUrl = () =>
  `https://login.microsoftonline.com/${MICROSOFT_TENANT_ID}/oauth2/v2.0/authorize`;
const getTokenUrl = () =>
  `https://login.microsoftonline.com/${MICROSOFT_TENANT_ID}/oauth2/v2.0/token`;

export class TeamsClient {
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
        type: ChannelType.TEAMS,
        isActive: true,
      },
    });

    if (!channel || !channel.credentials) {
      throw new Error("Teams channel not found or not active");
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
        scope: this.getScopes().join(" "),
      }),
    });

    if (!response.ok) {
      const error = await response.json();
      console.error("[Teams] Token refresh failed:", error);
      throw new Error("Failed to refresh Teams access token");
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

  private getScopes(): string[] {
    return [
      "https://graph.microsoft.com/Team.ReadBasic.All",
      "https://graph.microsoft.com/Channel.ReadBasic.All",
      "https://graph.microsoft.com/ChannelMessage.Read.All",
      "https://graph.microsoft.com/ChannelMessage.Send",
      "https://graph.microsoft.com/Chat.ReadWrite",
      "https://graph.microsoft.com/User.Read",
      "offline_access",
    ];
  }

  getAuthUrl(state: string): string {
    const params = new URLSearchParams({
      client_id: MICROSOFT_CLIENT_ID!,
      response_type: "code",
      redirect_uri: TEAMS_REDIRECT_URI,
      scope: this.getScopes().join(" "),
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
        redirect_uri: TEAMS_REDIRECT_URI,
        grant_type: "authorization_code",
      }),
    });

    if (!response.ok) {
      const error = await response.json();
      console.error("[Teams] Token exchange failed:", error);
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
          type: ChannelType.TEAMS,
          accountId: email,
        },
      },
      update: {
        credentials: await encryptCredentials(tokens),
        isActive: true,
      },
      create: {
        userId: this.userId,
        type: ChannelType.TEAMS,
        name: `Teams - ${email}`,
        accountId: email,
        credentials: await encryptCredentials(tokens),
        isActive: true,
      },
    });
  }

  private getAccessToken(): string {
    if (!this.accessToken) {
      throw new Error("Teams client not initialized. Call initialize() first.");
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
      console.error("[Teams] Graph API error:", error);
      throw new Error(error.error?.message || "Graph API request failed");
    }

    // Some endpoints return 204 No Content
    if (response.status === 204) {
      return null;
    }

    return response.json();
  }

  async getTeams(): Promise<TeamsTeam[]> {
    await this.initialize();

    const data = await this.graphRequest("/me/joinedTeams");

    return data.value.map((team: any) => ({
      id: team.id,
      displayName: team.displayName,
      description: team.description,
    }));
  }

  async getChannels(teamId: string): Promise<TeamsChannel[]> {
    await this.initialize();

    const data = await this.graphRequest(`/teams/${teamId}/channels`);

    return data.value.map((channel: any) => ({
      id: channel.id,
      teamId,
      displayName: channel.displayName,
      description: channel.description,
      membershipType: channel.membershipType || "standard",
    }));
  }

  async getMessages(
    teamId: string,
    channelId: string,
    top = 50,
  ): Promise<TeamsMessage[]> {
    await this.initialize();

    const data = await this.graphRequest(
      `/teams/${teamId}/channels/${channelId}/messages?$top=${top}`,
    );

    return data.value.map((msg: any) =>
      this.parseMessage(msg, teamId, channelId),
    );
  }

  async getMessage(
    teamId: string,
    channelId: string,
    messageId: string,
  ): Promise<TeamsMessage> {
    await this.initialize();

    const msg = await this.graphRequest(
      `/teams/${teamId}/channels/${channelId}/messages/${messageId}`,
    );

    return this.parseMessage(msg, teamId, channelId);
  }

  private parseMessage(
    msg: any,
    teamId: string,
    channelId: string,
  ): TeamsMessage {
    return {
      id: msg.id,
      teamId,
      channelId,
      from:
        msg.from?.user?.displayName ||
        msg.from?.application?.displayName ||
        "Unknown",
      fromUserId: msg.from?.user?.id || "",
      body: msg.body?.content || "",
      bodyContentType:
        msg.body?.contentType?.toLowerCase() === "html" ? "html" : "text",
      date: new Date(msg.createdDateTime),
      replyToId: msg.replyToId,
      mentions: (msg.mentions || []).map(
        (m: any) => m.mentioned?.user?.displayName,
      ),
      attachments: (msg.attachments || []).map((att: any) => ({
        id: att.id,
        name: att.name,
        contentType: att.contentType,
        contentUrl: att.contentUrl,
      })),
    };
  }

  async sendMessage(
    teamId: string,
    channelId: string,
    text: string,
  ): Promise<string> {
    await this.initialize();

    const result = await this.graphRequest(
      `/teams/${teamId}/channels/${channelId}/messages`,
      {
        method: "POST",
        body: JSON.stringify({
          body: {
            contentType: "text",
            content: text,
          },
        }),
      },
    );

    return result?.id || "sent";
  }

  async replyToMessage(
    teamId: string,
    channelId: string,
    messageId: string,
    text: string,
  ): Promise<string> {
    await this.initialize();

    const result = await this.graphRequest(
      `/teams/${teamId}/channels/${channelId}/messages/${messageId}/replies`,
      {
        method: "POST",
        body: JSON.stringify({
          body: {
            contentType: "text",
            content: text,
          },
        }),
      },
    );

    return result?.id || "sent";
  }

  async disconnect(): Promise<void> {
    // Microsoft doesn't have a simple token revocation endpoint
    // The tokens will naturally expire. We just clean up locally.

    // Delete the channel and credentials from database
    await prisma.channel.deleteMany({
      where: {
        userId: this.userId,
        type: ChannelType.TEAMS,
      },
    });
  }
}
