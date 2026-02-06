import { WebClient } from "@slack/web-api";
import { prisma } from "@/lib/db/prisma";
import {
  encryptCredentials,
  decryptCredentials,
} from "@/lib/security/encryption";
import { ChannelType } from "@prisma/client";

const SLACK_REDIRECT_URI =
  process.env.SLACK_REDIRECT_URI ||
  "https://localhost:3000/api/integrations/slack/auth";

export interface SlackMessage {
  id: string;
  channelId: string;
  userId: string;
  userName: string;
  text: string;
  timestamp: string;
  threadTimestamp?: string;
  date: Date;
  attachments?: Array<{
    name: string;
    mimetype: string;
    url_private: string;
  }>;
  reactions?: Array<{
    name: string;
    users: string[];
    count: number;
  }>;
}

export interface SlackChannel {
  id: string;
  name: string;
  is_channel: boolean;
  is_group: boolean;
  is_im: boolean;
  is_mpim: boolean;
  is_private: boolean;
  created: number;
  creator: string;
  members?: string[];
}

export class SlackClient {
  private client: WebClient | null = null;
  private userId: string;
  private teamId?: string;
  private botUserId?: string;

  constructor(userId: string) {
    this.userId = userId;
  }

  async initialize() {
    // Get stored tokens from database
    const channel = await prisma.channel.findFirst({
      where: {
        userId: this.userId,
        type: ChannelType.SLACK,
        isActive: true,
      },
    });

    if (!channel || !channel.credentials) {
      throw new Error("Slack channel not found or not active");
    }

    // Decrypt stored tokens
    const tokens = await decryptCredentials(channel.credentials as string);

    // Initialize Slack client with bot token
    this.client = new WebClient(tokens.bot_access_token || tokens.access_token);
    this.teamId = tokens.team_id;
    this.botUserId = tokens.bot_user_id;
  }

  getTeamId(): string | undefined {
    return this.teamId;
  }

  getBotUserId(): string | undefined {
    return this.botUserId;
  }

  getAuthUrl(state: string): string {
    // Bot scopes for app functionality
    const scopes = [
      "channels:history",
      "channels:read",
      "groups:history",
      "groups:read",
      "im:history",
      "im:read",
      "mpim:history",
      "mpim:read",
      "users:read",
      "chat:write",
      "files:read",
      "reactions:read",
    ];

    // User scopes for user-specific actions
    const userScopes = [
      "channels:read",
      "channels:history",
      "groups:read",
      "groups:history",
      "im:read",
      "im:history",
      "mpim:read",
      "users:read",
    ];

    const params = new URLSearchParams({
      client_id: process.env.SLACK_CLIENT_ID!,
      scope: scopes.join(","),
      user_scope: userScopes.join(","),
      redirect_uri: SLACK_REDIRECT_URI!,
      state,
    });

    return `https://slack.com/oauth/v2/authorize?${params.toString()}`;
  }

  async handleCallback(
    code: string,
  ): Promise<{ teamId: string; teamName: string }> {
    // Exchange code for tokens
    const response = await fetch("https://slack.com/api/oauth.v2.access", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        client_id: process.env.SLACK_CLIENT_ID!,
        client_secret: process.env.SLACK_CLIENT_SECRET!,
        code,
        redirect_uri: SLACK_REDIRECT_URI!,
      }),
    });

    const data = await response.json();

    if (!data.ok) {
      throw new Error(data.error || "OAuth failed");
    }

    // Store tokens in database
    await prisma.channel.upsert({
      where: {
        userId_type_accountId: {
          userId: this.userId,
          type: ChannelType.SLACK,
          accountId: data.team.id,
        },
      },
      update: {
        credentials: await encryptCredentials({
          bot_access_token: data.access_token,
          user_access_token: data.authed_user?.access_token,
          team_id: data.team.id,
          team_name: data.team.name,
          bot_user_id: data.bot_user_id,
          authed_user: data.authed_user,
        }),
        isActive: true,
      },
      create: {
        userId: this.userId,
        type: ChannelType.SLACK,
        name: `Slack - ${data.team.name}`,
        accountId: data.team.id,
        credentials: await encryptCredentials({
          bot_access_token: data.access_token,
          user_access_token: data.authed_user?.access_token,
          team_id: data.team.id,
          team_name: data.team.name,
          bot_user_id: data.bot_user_id,
          authed_user: data.authed_user,
        }),
        isActive: true,
      },
    });

    return {
      teamId: data.team.id,
      teamName: data.team.name,
    };
  }

  async listChannels(): Promise<SlackChannel[]> {
    if (!this.client) {
      await this.initialize();
    }

    const channels: SlackChannel[] = [];

    // Get channels where the bot is a member
    const publicChannels = await this.client!.conversations.list({
      types: "public_channel,private_channel",
      exclude_archived: true,
    });

    // For bot tokens, by default only returns channels the bot is in
    // For user tokens, we might need to check membership

    if (publicChannels.channels) {
      channels.push(...(publicChannels.channels as SlackChannel[]));
    }

    // Get direct messages
    const dms = await this.client!.conversations.list({
      types: "im,mpim",
      exclude_archived: true,
    });

    if (dms.channels) {
      channels.push(...(dms.channels as SlackChannel[]));
    }

    return channels;
  }

  async getMessages(
    channelId: string,
    options: {
      limit?: number;
      oldest?: string;
      latest?: string;
    } = {},
  ): Promise<SlackMessage[]> {
    if (!this.client) {
      await this.initialize();
    }

    const response = await this.client!.conversations.history({
      channel: channelId,
      limit: options.limit || 100,
      oldest: options.oldest,
      latest: options.latest,
    });

    if (!response.ok || !response.messages) {
      return [];
    }

    // Get user info for messages
    const userIds = [
      ...new Set(response.messages.map((m) => m.user).filter(Boolean)),
    ];
    const userInfo = await this.getUsersInfo(userIds as string[]);

    return response.messages.map((msg: any) => ({
      id: `${channelId}-${msg.ts}`,
      channelId,
      userId: msg.user || msg.bot_id || "unknown",
      userName: msg.user
        ? userInfo[msg.user]?.name || msg.username || "Unknown"
        : msg.username || "Bot",
      text: msg.text || "",
      timestamp: msg.ts,
      threadTimestamp: msg.thread_ts,
      date: new Date(parseFloat(msg.ts) * 1000),
      attachments: msg.files,
      reactions: msg.reactions,
    }));
  }

  async getThreadMessages(
    channelId: string,
    threadTs: string,
  ): Promise<SlackMessage[]> {
    if (!this.client) {
      await this.initialize();
    }

    const response = await this.client!.conversations.replies({
      channel: channelId,
      ts: threadTs,
    });

    if (!response.ok || !response.messages) {
      return [];
    }

    // Get user info
    const userIds = [
      ...new Set(response.messages.map((m) => m.user).filter(Boolean)),
    ];
    const userInfo = await this.getUsersInfo(userIds as string[]);

    return response.messages.map((msg: any) => ({
      id: `${channelId}-${msg.ts}`,
      channelId,
      userId: msg.user || msg.bot_id || "unknown",
      userName: msg.user
        ? userInfo[msg.user]?.name || msg.username || "Unknown"
        : msg.username || "Bot",
      text: msg.text || "",
      timestamp: msg.ts,
      threadTimestamp: msg.thread_ts,
      date: new Date(parseFloat(msg.ts) * 1000),
      attachments: msg.files,
      reactions: msg.reactions,
    }));
  }

  async getUsersInfo(userIds: string[]): Promise<Record<string, any>> {
    const userInfo: Record<string, any> = {};

    for (const userId of userIds) {
      try {
        const response = await this.client!.users.info({ user: userId });
        if (response.ok && response.user) {
          userInfo[userId] = response.user;
        }
      } catch (error) {
        console.error(`Error fetching user ${userId}:`, error);
      }
    }

    return userInfo;
  }

  async sendMessage(
    channelId: string,
    text: string,
    threadTs?: string,
  ): Promise<string> {
    if (!this.client) {
      await this.initialize();
    }

    const response = await this.client!.chat.postMessage({
      channel: channelId,
      text,
      thread_ts: threadTs,
    });

    if (!response.ok) {
      throw new Error("Failed to send message");
    }

    return response.ts!;
  }

  async getChannelInfo(channelId: string): Promise<SlackChannel> {
    if (!this.client) {
      await this.initialize();
    }

    const response = await this.client!.conversations.info({
      channel: channelId,
    });

    if (!response.ok || !response.channel) {
      throw new Error("Channel not found");
    }

    return response.channel as SlackChannel;
  }

  async disconnect(): Promise<void> {
    await prisma.channel.updateMany({
      where: {
        userId: this.userId,
        type: ChannelType.SLACK,
      },
      data: {
        isActive: false,
      },
    });
  }
}
