import {
  Client,
  GatewayIntentBits,
  TextChannel,
  DMChannel,
  ThreadChannel,
  Message as DiscordMessage,
  Guild,
  ChannelType as DiscordChannelType,
} from "discord.js";
import { prisma } from "@/lib/db/prisma";
import { encryptCredentials } from "@/lib/security/encryption";
import { ChannelType } from "@prisma/client";

const DISCORD_REDIRECT_URI =
  process.env.DISCORD_REDIRECT_URI ||
  "https://localhost:3000/api/integrations/discord/auth";

// Discord channel types we support for message sync
const SUPPORTED_TEXT_CHANNEL_TYPES = [
  DiscordChannelType.GuildText, // 0 - Regular text channel
  DiscordChannelType.DM, // 1 - Direct message
  DiscordChannelType.PublicThread, // 11 - Public thread
  DiscordChannelType.PrivateThread, // 12 - Private thread
  DiscordChannelType.AnnouncementThread, // 10 - News/announcement thread
];

export interface DiscordMessageData {
  id: string;
  channelId: string;
  guildId?: string;
  author: {
    id: string;
    username: string;
    discriminator: string;
    avatar?: string;
  };
  content: string;
  createdAt: Date;
  editedAt?: Date;
  attachments: Array<{
    name: string;
    url: string;
    contentType?: string;
    size: number;
  }>;
  mentions: string[];
  replyTo?: string;
  // Thread information
  isInThread?: boolean;
  threadId?: string;
  threadName?: string;
}

export interface DiscordChannelData {
  id: string;
  name: string;
  type: "text" | "dm" | "group_dm" | "voice" | "category" | "thread";
  guildId?: string;
  guildName?: string;
  position?: number;
  parentId?: string;
  // Thread-specific fields
  isThread?: boolean;
  threadParentId?: string; // The parent channel ID for threads
  threadParentName?: string; // Parent channel name for display
}

export class DiscordClient {
  private client: Client | null = null;
  private userId: string;
  private token: string | null = null;

  constructor(userId: string) {
    this.userId = userId;
  }

  async initialize() {
    // Use bot token from environment (shared bot for all users)
    const botToken = process.env.DISCORD_BOT_TOKEN;

    if (!botToken) {
      throw new Error("DISCORD_BOT_TOKEN not configured");
    }

    this.token = botToken;

    // Initialize Discord client
    this.client = new Client({
      intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.DirectMessages,
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.GuildMembers,
        GatewayIntentBits.GuildVoiceStates, // Required for voice channel presence
      ],
    });

    // Login with bot token
    await this.client.login(this.token!);

    // Wait for ready
    await new Promise<void>((resolve) => {
      this.client!.once("ready", () => {
        console.log(`Discord bot logged in as ${this.client!.user?.tag}`);
        resolve();
      });
    });
  }

  getAuthUrl(state: string): string {
    // Discord OAuth2 scopes for user installation
    const scopes = [
      "identify", // Basic user info
      "guilds", // List of user's guilds
      "email", // User's email
      "guilds.join", // Join servers for the user
      "messages.read", // Read messages in guilds
      "guilds.members.read", // Read guild members
      "bot", // Add bot to server
    ];

    // Future RPC scopes for desktop integration:
    // When building desktop companion app, consider adding:
    // 'rpc' - Rich Presence base scope
    // 'rpc.voice.write' - Control voice state
    // 'rpc.voice.read' - Read voice state
    // 'rpc.notifications.read' - Read Discord notifications
    // 'rpc.activities.write' - Update user activities
    // Note: RPC requires desktop app and Discord client running

    // Bot permissions integer from Discord Developer Portal
    const permissions = 397284600896;

    const params = new URLSearchParams({
      client_id: process.env.DISCORD_CLIENT_ID!,
      response_type: "code",
      redirect_uri: DISCORD_REDIRECT_URI!,
      integration_type: "0", // User installation (supports all scopes)
      scope: scopes.join(" "),
      permissions: permissions.toString(), // Bot permissions
      state,
    });

    const authUrl = `https://discord.com/oauth2/authorize?${params.toString()}`;

    // Log the generated URL for debugging
    console.log("Generated Discord OAuth URL:", authUrl);
    console.log("OAuth URL Parameters:", {
      client_id: process.env.DISCORD_CLIENT_ID,
      redirect_uri: DISCORD_REDIRECT_URI,
      integration_type: "1",
      scopes: scopes.join(" "),
      permissions: permissions.toString(),
      state: state,
    });

    // Also log the working URL for comparison
    console.log(
      "Working URL example:",
      "https://discord.com/oauth2/authorize?client_id=1445165351800406258&response_type=code&redirect_uri=http%3A%2F%2Flocalhost%3A3000%2Fapi%2Fintegrations%2Fdiscord%2Fauth&integration_type=0&scope=identify+guilds+email+guilds.join+guilds.channels.read+presences.read+dm_channels.messages.read+dm_channels.messages.write+dm_channels.read+messages.read+guilds.members.read+applications.commands",
    );

    return authUrl;
  }

  async handleCallback(
    code: string,
    guildId?: string,
  ): Promise<{ accessToken: string; guildName?: string; username?: string }> {
    // Exchange code for tokens
    const response = await fetch("https://discord.com/api/oauth2/token", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        client_id: process.env.DISCORD_CLIENT_ID!,
        client_secret: process.env.DISCORD_CLIENT_SECRET!,
        grant_type: "authorization_code",
        code,
        redirect_uri: DISCORD_REDIRECT_URI!,
      }),
    });

    const data = await response.json();

    console.log("[Discord OAuth] Token response:", {
      hasAccessToken: !!data.access_token,
      hasRefreshToken: !!data.refresh_token,
      scope: data.scope,
      tokenType: data.token_type,
      error: data.error,
    });

    if (data.error) {
      throw new Error(data.error_description || "OAuth failed");
    }

    const accessToken = data.access_token;

    // Get user info to get username
    let username: string | undefined;
    try {
      const userResponse = await fetch("https://discord.com/api/users/@me", {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      });
      const userData = await userResponse.json();
      username = userData.username;
      console.log("[Discord OAuth] User info:", {
        username: userData.username,
        id: userData.id,
      });
    } catch (err) {
      console.error("[Discord OAuth] Failed to get user info:", err);
    }

    let guildName: string | undefined;
    if (guildId) {
      // Try to get guild info using user's token
      try {
        const guildsResponse = await fetch(
          "https://discord.com/api/users/@me/guilds",
          {
            headers: {
              Authorization: `Bearer ${accessToken}`,
            },
          },
        );
        const guilds = await guildsResponse.json();
        const guild = guilds.find(
          (g: { id: string; name: string }) => g.id === guildId,
        );
        guildName = guild?.name;
      } catch (err) {
        console.error("[Discord OAuth] Failed to get guild info:", err);
      }
    }

    // Store credentials in database
    await prisma.channel.upsert({
      where: {
        userId_type_accountId: {
          userId: this.userId,
          type: ChannelType.DISCORD,
          accountId: username || "discord",
        },
      },
      update: {
        credentials: await encryptCredentials({
          access_token: accessToken,
          refresh_token: data.refresh_token,
        }),
        isActive: true,
      },
      create: {
        userId: this.userId,
        type: ChannelType.DISCORD,
        name: `Discord${username ? ` - ${username}` : ""}${guildName ? ` (${guildName})` : ""}`,
        accountId: username || "discord",
        credentials: await encryptCredentials({
          access_token: accessToken,
          refresh_token: data.refresh_token,
        }),
        isActive: true,
      },
    });

    return { accessToken, guildName, username };
  }

  async getGuilds(): Promise<Guild[]> {
    if (!this.client) {
      await this.initialize();
    }

    return Array.from(this.client!.guilds.cache.values());
  }

  async getChannels(): Promise<DiscordChannelData[]> {
    if (!this.client) {
      await this.initialize();
    }

    const channels: DiscordChannelData[] = [];

    // Get all guild channels
    for (const guild of this.client!.guilds.cache.values()) {
      for (const channel of guild.channels.cache.values()) {
        if (
          channel.type === DiscordChannelType.GuildText ||
          channel.type === DiscordChannelType.GuildVoice
        ) {
          // Regular text or voice channel
          channels.push({
            id: channel.id,
            name: channel.name,
            type:
              channel.type === DiscordChannelType.GuildText ? "text" : "voice",
            guildId: guild.id,
            guildName: guild.name,
            position: channel.position,
            parentId: channel.parentId || undefined,
          });
        } else if (
          channel.type === DiscordChannelType.PublicThread ||
          channel.type === DiscordChannelType.PrivateThread ||
          channel.type === DiscordChannelType.AnnouncementThread
        ) {
          // Thread channel
          const threadChannel = channel as ThreadChannel;
          const parentChannel = threadChannel.parent;
          channels.push({
            id: channel.id,
            name: channel.name,
            type: "thread",
            guildId: guild.id,
            guildName: guild.name,
            parentId: channel.parentId || undefined,
            isThread: true,
            threadParentId: threadChannel.parentId || undefined,
            threadParentName: parentChannel?.name || undefined,
          });
        }
      }
    }

    // Get DM channels
    for (const channel of this.client!.channels.cache.values()) {
      if (channel.type === DiscordChannelType.DM) {
        const dmChannel = channel as DMChannel;
        channels.push({
          id: channel.id,
          name: `DM - ${dmChannel.recipient?.username || "Unknown"}`,
          type: "dm",
        });
      }
    }

    return channels;
  }

  async getMessages(
    channelId: string,
    limit: number = 100,
  ): Promise<DiscordMessageData[]> {
    if (!this.client) {
      await this.initialize();
    }

    const channel = this.client!.channels.cache.get(channelId);
    if (!channel) {
      return [];
    }

    // Check if this is a supported text channel type
    if (!SUPPORTED_TEXT_CHANNEL_TYPES.includes(channel.type)) {
      return [];
    }

    // Handle all text-based channels (text, DM, threads)
    const textChannel = channel as TextChannel | DMChannel | ThreadChannel;
    const messages = await textChannel.messages.fetch({ limit });

    return messages.map((msg) => this.convertMessage(msg));
  }

  private convertMessage(msg: DiscordMessage): DiscordMessageData {
    // Check if this message is in a thread
    const channel = msg.channel;
    const isInThread = channel.isThread();
    const threadInfo = isInThread
      ? {
          isInThread: true,
          threadId: channel.id,
          threadName: channel.name,
        }
      : {};

    return {
      id: msg.id,
      channelId: msg.channelId,
      guildId: msg.guildId || undefined,
      author: {
        id: msg.author.id,
        username: msg.author.username,
        discriminator: msg.author.discriminator,
        avatar: msg.author.avatar || undefined,
      },
      content: msg.content,
      createdAt: msg.createdAt,
      editedAt: msg.editedAt || undefined,
      attachments: msg.attachments.map((att) => ({
        name: att.name || "attachment",
        url: att.url,
        contentType: att.contentType || undefined,
        size: att.size,
      })),
      mentions: msg.mentions.users.map((user) => user.id),
      replyTo: msg.reference?.messageId || undefined,
      ...threadInfo,
    };
  }

  async sendMessage(
    channelId: string,
    content: string,
    replyToId?: string,
  ): Promise<string> {
    if (!this.client) {
      await this.initialize();
    }

    const channel = this.client!.channels.cache.get(channelId);
    if (!channel || !SUPPORTED_TEXT_CHANNEL_TYPES.includes(channel.type)) {
      throw new Error("Channel not found or not a text channel");
    }

    // Handle text channels, DMs, and threads
    const textChannel = channel as TextChannel | DMChannel | ThreadChannel;

    const options: { content: string; reply?: { messageReference: string } } = {
      content,
    };
    if (replyToId) {
      options.reply = { messageReference: replyToId };
    }

    const message = await textChannel.send(options);
    return message.id;
  }

  async disconnect(): Promise<void> {
    if (this.client) {
      this.client.destroy();
      this.client = null;
    }

    await prisma.channel.updateMany({
      where: {
        userId: this.userId,
        type: ChannelType.DISCORD,
      },
      data: {
        isActive: false,
      },
    });
  }

  async getUsersInfo(userIds: string[]): Promise<Record<string, any>> {
    if (!this.client) {
      await this.initialize();
    }

    const userInfo: Record<string, any> = {};

    for (const userId of userIds) {
      try {
        const user = await this.client!.users.fetch(userId);
        userInfo[userId] = {
          id: user.id,
          username: user.username,
          discriminator: user.discriminator,
          avatar: user.avatar,
          bot: user.bot,
        };
      } catch (error) {
        console.error(`Error fetching Discord user ${userId}:`, error);
      }
    }

    return userInfo;
  }

  async getChannelInfo(
    channelId: string,
  ): Promise<{
    name: string;
    type: string;
    isThread?: boolean;
    parentName?: string;
  } | null> {
    if (!this.client) {
      await this.initialize();
    }

    try {
      const channel = this.client!.channels.cache.get(channelId);
      if (!channel) {
        return null;
      }

      if (channel.type === DiscordChannelType.GuildText) {
        const textChannel = channel as TextChannel;
        return { name: textChannel.name, type: "text" };
      } else if (channel.type === DiscordChannelType.DM) {
        const dmChannel = channel as DMChannel;
        return {
          name: `DM - ${dmChannel.recipient?.username || "Unknown"}`,
          type: "dm",
        };
      } else if (
        channel.type === DiscordChannelType.PublicThread ||
        channel.type === DiscordChannelType.PrivateThread ||
        channel.type === DiscordChannelType.AnnouncementThread
      ) {
        const threadChannel = channel as ThreadChannel;
        return {
          name: threadChannel.name,
          type: "thread",
          isThread: true,
          parentName: threadChannel.parent?.name,
        };
      }

      return null;
    } catch (error) {
      console.error(`Error fetching Discord channel ${channelId}:`, error);
      return null;
    }
  }

  setupRealtimeHandlers(
    onMessage: (message: DiscordMessageData) => void,
    onMessageUpdate: (
      oldMessage: DiscordMessageData,
      newMessage: DiscordMessageData,
    ) => void,
    onMessageDelete: (messageId: string, channelId: string) => void,
  ) {
    if (!this.client) {
      throw new Error("Client not initialized");
    }

    this.client.on("messageCreate", (message) => {
      if (!message.author.bot) {
        onMessage(this.convertMessage(message));
      }
    });

    this.client.on("messageUpdate", (oldMessage, newMessage) => {
      if (oldMessage.partial || newMessage.partial) return;
      if (!newMessage.author.bot) {
        onMessageUpdate(
          this.convertMessage(oldMessage as DiscordMessage),
          this.convertMessage(newMessage as DiscordMessage),
        );
      }
    });

    this.client.on("messageDelete", (message) => {
      onMessageDelete(message.id, message.channelId);
    });
  }

  /**
   * Get the underlying discord.js Client for advanced use cases (e.g., voice service)
   * Client must be initialized first.
   */
  getRawClient(): Client {
    if (!this.client) {
      throw new Error("Client not initialized. Call initialize() first.");
    }
    return this.client;
  }

  /**
   * Check if the client is initialized
   */
  isInitialized(): boolean {
    return this.client !== null;
  }
}
