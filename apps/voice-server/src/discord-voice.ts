import {
  Client,
  GatewayIntentBits,
  VoiceChannel,
  REST,
  Routes,
  SlashCommandBuilder,
  EmbedBuilder,
  ActivityType,
  ChannelType,
  type Guild,
  type VoiceState,
  type ChatInputCommandInteraction,
} from 'discord.js';
import {
  joinVoiceChannel,
  VoiceConnectionStatus,
  entersState,
  createAudioPlayer,
  createAudioResource,
  VoiceConnection,
  AudioReceiveStream,
  EndBehaviorType,
  StreamType,
  type AudioPlayer,
  type DiscordGatewayAdapterCreator,
} from '@discordjs/voice';
import { Readable } from 'stream';
import { EventEmitter } from 'events';
import type { VoiceParticipant, VoiceChannelState } from './types.js';
import { musicPlayer, MusicPlayer } from './music/player.js';
import { queueManager } from './music/queue-manager.js';
import { LoopMode } from './music/types.js';

// ============================================
// Slash Commands Definition
// ============================================
const commands = [
  // === Voice Bridge Commands ===
  new SlashCommandBuilder()
    .setName('status')
    .setDescription('Show AppMeee voice bridge status and connected users'),
  new SlashCommandBuilder()
    .setName('help')
    .setDescription('Get help with AppMeee voice features'),
  new SlashCommandBuilder()
    .setName('invite')
    .setDescription('Get the AppMeee invite link'),
  new SlashCommandBuilder()
    .setName('join')
    .setDescription('Have AppMeee join your current voice channel'),
  new SlashCommandBuilder()
    .setName('leave')
    .setDescription('Have AppMeee leave the voice channel'),
  new SlashCommandBuilder()
    .setName('notify')
    .setDescription('Toggle voice activity notifications')
    .addStringOption(option =>
      option.setName('setting')
        .setDescription('Enable or disable notifications')
        .setRequired(true)
        .addChoices(
          { name: 'Enable', value: 'on' },
          { name: 'Disable', value: 'off' }
        )),

  // === Music Commands ===
  new SlashCommandBuilder()
    .setName('play')
    .setDescription('Play a song or add it to the queue')
    .addStringOption(option =>
      option.setName('query')
        .setDescription('Song name or YouTube URL')
        .setRequired(true)),
  new SlashCommandBuilder()
    .setName('pause')
    .setDescription('Pause the current song'),
  new SlashCommandBuilder()
    .setName('resume')
    .setDescription('Resume the paused song'),
  new SlashCommandBuilder()
    .setName('skip')
    .setDescription('Skip the current song'),
  new SlashCommandBuilder()
    .setName('stop')
    .setDescription('Stop playing and clear the queue'),
  new SlashCommandBuilder()
    .setName('queue')
    .setDescription('Show the current music queue'),
  new SlashCommandBuilder()
    .setName('nowplaying')
    .setDescription('Show the currently playing song'),
  new SlashCommandBuilder()
    .setName('volume')
    .setDescription('Set the playback volume')
    .addIntegerOption(option =>
      option.setName('level')
        .setDescription('Volume level (0-100)')
        .setRequired(true)
        .setMinValue(0)
        .setMaxValue(100)),
  new SlashCommandBuilder()
    .setName('shuffle')
    .setDescription('Shuffle the queue'),
  new SlashCommandBuilder()
    .setName('loop')
    .setDescription('Toggle loop mode (off → song → queue)'),
].map(cmd => cmd.toJSON());

export interface DiscordVoiceEvents {
  ready: () => void;
  error: (error: Error) => void;
  voiceStateUpdate: (guildId: string, channelId: string, participant: VoiceParticipant, action: 'joined' | 'left' | 'updated') => void;
  speaking: (guildId: string, channelId: string, userId: string, speaking: boolean) => void;
  botConnected: (guildId: string, channelId: string) => void;
  botDisconnected: (guildId: string, channelId: string) => void;
}

/**
 * Discord Voice Client
 *
 * Manages Discord bot connections to voice channels.
 * Handles receiving and sending audio from/to Discord.
 */
export class DiscordVoiceClient extends EventEmitter {
  private client: Client;
  private token: string;
  private connections: Map<string, VoiceConnection> = new Map();
  private audioPlayers: Map<string, ReturnType<typeof createAudioPlayer>> = new Map();
  private isReady = false;

  // Voice notification preferences: guildId:userId -> enabled
  private notificationPrefs: Map<string, boolean> = new Map();

  // Track users we've already notified about (to avoid spam)
  // Key: guildId:channelId:userId, Value: timestamp of last notification
  private notificationCooldowns: Map<string, number> = new Map();
  private readonly NOTIFICATION_COOLDOWN_MS = 5 * 60 * 1000; // 5 minutes

  // AppMeee URLs
  private readonly APPMEEE_URL = 'https://www.appmeee.com';
  private readonly APPMEEE_SIGNUP = 'https://www.appmeee.com/en/auth/signup';
  private readonly SUPPORT_DISCORD = 'https://discord.gg/appmeee'; // Update with actual invite link

  constructor(token: string) {
    super();
    this.token = token;

    this.client = new Client({
      intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildVoiceStates,
        GatewayIntentBits.GuildMembers,
      ],
    });

    this.setupEventHandlers();
    this.login(token);
  }

  private async login(token: string): Promise<void> {
    try {
      await this.client.login(token);
    } catch (error) {
      this.emit('error', error instanceof Error ? error : new Error(String(error)));
    }
  }

  private setupEventHandlers(): void {
    this.client.on('ready', async () => {
      this.isReady = true;
      console.log(`[Discord] Bot ready as ${this.client.user?.tag}`);

      // Register slash commands
      await this.registerSlashCommands();

      // Set rich presence
      this.updatePresence();

      // Update presence periodically
      setInterval(() => this.updatePresence(), 60000); // Every minute

      this.emit('ready');
    });

    this.client.on('error', (error) => {
      console.error('[Discord] Client error:', error);
      this.emit('error', error);
    });

    // Track voice state changes
    this.client.on('voiceStateUpdate', (oldState, newState) => {
      this.handleVoiceStateUpdate(oldState, newState);

      // Send voice notifications
      this.handleVoiceNotifications(oldState, newState);
    });

    // Handle slash commands
    this.client.on('interactionCreate', async (interaction) => {
      if (!interaction.isChatInputCommand()) return;
      await this.handleSlashCommand(interaction);
    });
  }

  /**
   * Register slash commands with Discord
   */
  private async registerSlashCommands(): Promise<void> {
    try {
      const rest = new REST({ version: '10' }).setToken(this.token);
      const clientId = this.client.user?.id;

      if (!clientId) {
        console.error('[Discord] Cannot register commands: client ID not available');
        return;
      }

      console.log('[Discord] Registering slash commands...');

      // Register commands globally
      await rest.put(Routes.applicationCommands(clientId), { body: commands });

      // Clear any guild-specific commands to avoid duplicates
      const guilds = this.client.guilds.cache;
      for (const [guildId, guild] of guilds) {
        try {
          await rest.put(Routes.applicationGuildCommands(clientId, guildId), { body: [] });
          console.log(`[Discord] Cleared guild commands from: ${guild.name}`);
        } catch {
          // Ignore - might not have permissions
        }
      }

      console.log('[Discord] Slash commands registered globally');
    } catch (error) {
      console.error('[Discord] Failed to register slash commands:', error);
    }
  }

  /**
   * Update bot's rich presence status
   */
  private updatePresence(): void {
    const activeChannels = this.connections.size;
    const totalUsers = this.getTotalConnectedUsers();

    let status = 'Unified messaging for busy professionals';
    if (activeChannels > 0) {
      status = `Bridging ${totalUsers} user${totalUsers !== 1 ? 's' : ''} in ${activeChannels} channel${activeChannels !== 1 ? 's' : ''}`;
    }

    this.client.user?.setActivity({
      name: status,
      type: ActivityType.Custom,
      state: status,
    });
  }

  /**
   * Get total number of users connected via AppMeee
   */
  private getTotalConnectedUsers(): number {
    // This would be more accurate if we tracked AppMeee users specifically
    // For now, count unique users in channels where bot is connected
    let count = 0;
    for (const [key] of this.connections) {
      const [guildId, channelId] = key.split(':');
      const guild = this.client.guilds.cache.get(guildId);
      const channel = guild?.channels.cache.get(channelId);
      if (channel?.type === ChannelType.GuildVoice) {
        count += (channel as VoiceChannel).members.filter(m => !m.user.bot).size;
      }
    }
    return count;
  }

  /**
   * Handle slash command interactions
   */
  private async handleSlashCommand(interaction: ChatInputCommandInteraction): Promise<void> {
    const { commandName } = interaction;

    try {
      switch (commandName) {
        case 'status':
          await this.handleStatusCommand(interaction);
          break;

        case 'help':
          await this.handleHelpCommand(interaction);
          break;

        case 'invite':
          await this.handleInviteCommand(interaction);
          break;

        case 'join':
          await this.handleJoinCommand(interaction);
          break;

        case 'leave':
          await this.handleLeaveCommand(interaction);
          break;

        case 'notify':
          await this.handleNotifyCommand(interaction);
          break;

        // Music commands
        case 'play':
          await this.handlePlayCommand(interaction);
          break;

        case 'pause':
          await this.handlePauseCommand(interaction);
          break;

        case 'resume':
          await this.handleResumeCommand(interaction);
          break;

        case 'skip':
          await this.handleSkipCommand(interaction);
          break;

        case 'stop':
          await this.handleStopCommand(interaction);
          break;

        case 'queue':
          await this.handleQueueCommand(interaction);
          break;

        case 'nowplaying':
          await this.handleNowPlayingCommand(interaction);
          break;

        case 'volume':
          await this.handleVolumeCommand(interaction);
          break;

        case 'shuffle':
          await this.handleShuffleCommand(interaction);
          break;

        case 'loop':
          await this.handleLoopCommand(interaction);
          break;

        default:
          await interaction.reply({ content: 'Unknown command', ephemeral: true });
      }
    } catch (error) {
      console.error(`[Discord] Error handling /${commandName}:`, error);
      const errorMessage = error instanceof Error ? error.message : 'An error occurred';

      if (interaction.replied || interaction.deferred) {
        await interaction.followUp({ content: `Error: ${errorMessage}`, ephemeral: true });
      } else {
        await interaction.reply({ content: `Error: ${errorMessage}`, ephemeral: true });
      }
    }
  }

  /**
   * /status - Show voice bridge status
   */
  private async handleStatusCommand(interaction: ChatInputCommandInteraction): Promise<void> {
    const guildId = interaction.guildId;
    if (!guildId) {
      await interaction.reply({ content: 'This command can only be used in a server', ephemeral: true });
      return;
    }

    const guild = await this.client.guilds.fetch(guildId);
    const activeConnections: string[] = [];

    // Find active connections in this guild
    for (const [key, connection] of this.connections) {
      if (key.startsWith(guildId) && connection.state.status === VoiceConnectionStatus.Ready) {
        const channelId = key.split(':')[1];
        const channel = guild.channels.cache.get(channelId);
        if (channel) {
          const members = (channel as VoiceChannel).members.filter(m => !m.user.bot);
          activeConnections.push(`🔊 **${channel.name}** - ${members.size} user${members.size !== 1 ? 's' : ''}`);
        }
      }
    }

    const embed = new EmbedBuilder()
      .setTitle('🎙️ AppMeee Voice Bridge Status')
      .setColor(0x5865F2)
      .setDescription(
        activeConnections.length > 0
          ? `Active voice bridges in **${guild.name}**:\n\n${activeConnections.join('\n')}`
          : `No active voice bridges in **${guild.name}**\n\nUse \`/join\` while in a voice channel to start bridging!`
      )
      .addFields(
        { name: 'Global Stats', value: `${this.connections.size} active bridge${this.connections.size !== 1 ? 's' : ''} across all servers`, inline: true },
        { name: 'Uptime', value: this.formatUptime(), inline: true }
      )
      .setFooter({ text: 'AppMeee - Unified messaging for busy professionals' })
      .setTimestamp();

    await interaction.reply({ embeds: [embed] });
  }

  /**
   * /help - Show help information
   */
  private async handleHelpCommand(interaction: ChatInputCommandInteraction): Promise<void> {
    const embed = new EmbedBuilder()
      .setTitle('🎙️ AppMeee Bot Help')
      .setColor(0x5865F2)
      .setDescription(
        'AppMeee bridges your Discord voice channels to the web and plays music!'
      )
      .addFields(
        {
          name: '🔊 Voice Bridge',
          value: [
            '`/join` - Bridge your voice channel to AppMeee',
            '`/leave` - Disconnect the bridge',
            '`/status` - View active bridges',
            '`/notify on|off` - Toggle join notifications',
          ].join('\n'),
        },
        {
          name: '🎵 Music',
          value: [
            '`/play <query>` - Play a song (YouTube URL or search)',
            '`/pause` / `/resume` - Pause or resume playback',
            '`/skip` - Skip current song',
            '`/stop` - Stop and clear queue',
            '`/queue` - Show the queue',
            '`/nowplaying` - Show current song',
            '`/volume <0-100>` - Set volume',
            '`/shuffle` - Shuffle the queue',
            '`/loop` - Toggle loop mode',
          ].join('\n'),
        },
        {
          name: '🚀 Quick Start',
          value: [
            '**Voice:** Join a VC → `/join` → Open AppMeee',
            '**Music:** Join a VC → `/play lofi hip hop`',
          ].join('\n'),
        },
        {
          name: '🔗 Links',
          value: `[AppMeee](${this.APPMEEE_URL}) • [Sign Up](${this.APPMEEE_SIGNUP}) • [Support](${this.SUPPORT_DISCORD})`,
        }
      )
      .setFooter({ text: 'AppMeee - Unified messaging for busy professionals' })
      .setTimestamp();

    await interaction.reply({ embeds: [embed] });
  }

  /**
   * /invite - Send invite link
   */
  private async handleInviteCommand(interaction: ChatInputCommandInteraction): Promise<void> {
    const embed = new EmbedBuilder()
      .setTitle('📨 Join AppMeee')
      .setColor(0x5865F2)
      .setDescription(
        'AppMeee unifies all your messaging platforms in one place.\n\n' +
        '✨ **Features:**\n' +
        '• Discord, Slack, iMessage, Gmail in one inbox\n' +
        '• Voice bridging to join calls from anywhere\n' +
        '• AI-powered smart replies\n' +
        '• Matrix-based secure messaging\n\n' +
        `**[Get Started with AppMeee](${this.APPMEEE_SIGNUP})**`
      )
      .setFooter({ text: 'AppMeee - Unified messaging for busy professionals' })
      .setTimestamp();

    await interaction.reply({ embeds: [embed] });
  }

  /**
   * /join - Join user's current voice channel
   */
  private async handleJoinCommand(interaction: ChatInputCommandInteraction): Promise<void> {
    const guildId = interaction.guildId;
    const member = interaction.member;

    if (!guildId || !member) {
      await interaction.reply({ content: 'This command can only be used in a server', ephemeral: true });
      return;
    }

    // Get user's current voice channel
    const guild = await this.client.guilds.fetch(guildId);
    const guildMember = await guild.members.fetch(interaction.user.id);
    const voiceChannel = guildMember.voice.channel;

    if (!voiceChannel) {
      await interaction.reply({
        content: '❌ You need to be in a voice channel first!\n\nJoin a voice channel and try again.',
        ephemeral: true,
      });
      return;
    }

    // Verify bot is actually in the voice channel (not just a stale connection)
    const botMember = await guild.members.fetch(this.client.user!.id);
    const botActuallyInChannel = botMember.voice.channelId === voiceChannel.id;

    // Check if we have a connection object but bot isn't actually in the channel
    const key = this.getConnectionKey(guildId, voiceChannel.id);
    const existingConnection = this.connections.get(key);

    if (existingConnection && !botActuallyInChannel) {
      // Stale connection - destroy it and reconnect
      console.log(`[Discord] Destroying stale connection for ${voiceChannel.name}`);
      existingConnection.destroy();
      this.connections.delete(key);
    }

    // If bot is actually in the channel, we're good
    if (botActuallyInChannel) {
      await interaction.reply({
        content: `✅ Already connected to **${voiceChannel.name}**!\n\nOpen AppMeee to join the call.`,
        ephemeral: true,
      });
      return;
    }

    await interaction.deferReply();

    try {
      await this.joinChannel(guildId, voiceChannel.id);

      const embed = new EmbedBuilder()
        .setTitle('🎙️ Voice Bridge Connected')
        .setColor(0x57F287)
        .setDescription(
          `Connected to **${voiceChannel.name}**!\n\n` +
          `Open [AppMeee](${this.APPMEEE_URL}) and click on the voice channel to join the call from your browser.`
        )
        .setFooter({ text: 'AppMeee - Unified messaging for busy professionals' })
        .setTimestamp();

      await interaction.editReply({ embeds: [embed] });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      await interaction.editReply({
        content: `❌ Failed to connect to voice channel: ${errorMessage}`,
      });
    }
  }

  /**
   * /leave - Leave the voice channel
   */
  private async handleLeaveCommand(interaction: ChatInputCommandInteraction): Promise<void> {
    const guildId = interaction.guildId;

    if (!guildId) {
      await interaction.reply({ content: 'This command can only be used in a server', ephemeral: true });
      return;
    }

    // Find and leave any connection in this guild
    let disconnected = false;
    for (const [key] of this.connections) {
      if (key.startsWith(guildId)) {
        const channelId = key.split(':')[1];
        this.leaveChannel(guildId, channelId);
        disconnected = true;
      }
    }

    if (disconnected) {
      await interaction.reply({
        content: '👋 Voice bridge disconnected!',
        ephemeral: true,
      });
    } else {
      await interaction.reply({
        content: '❌ No active voice bridge to disconnect.',
        ephemeral: true,
      });
    }
  }

  /**
   * /notify - Toggle voice notifications
   */
  private async handleNotifyCommand(interaction: ChatInputCommandInteraction): Promise<void> {
    const guildId = interaction.guildId;
    const userId = interaction.user.id;
    const setting = interaction.options.getString('setting', true);

    if (!guildId) {
      await interaction.reply({ content: 'This command can only be used in a server', ephemeral: true });
      return;
    }

    const key = `${guildId}:${userId}`;
    const enabled = setting === 'on';

    this.notificationPrefs.set(key, enabled);

    await interaction.reply({
      content: enabled
        ? '🔔 Voice notifications **enabled**! You\'ll receive DMs when someone joins your voice channel.'
        : '🔕 Voice notifications **disabled**.',
      ephemeral: true,
    });
  }

  /**
   * Handle voice state changes for notifications
   */
  private async handleVoiceNotifications(oldState: VoiceState, newState: VoiceState): Promise<void> {
    // Only notify on joins
    if (!newState.channelId || oldState.channelId === newState.channelId) return;

    const joiningUser = newState.member;
    if (!joiningUser || joiningUser.user.bot) return;

    const channel = newState.channel;
    if (!channel) return;

    // Check cooldown to avoid spam
    const cooldownKey = `${newState.guild.id}:${channel.id}:${joiningUser.id}`;
    const lastNotified = this.notificationCooldowns.get(cooldownKey) ?? 0;
    if (Date.now() - lastNotified < this.NOTIFICATION_COOLDOWN_MS) return;

    // Find users in the channel who have notifications enabled
    for (const [memberId, member] of channel.members) {
      if (memberId === joiningUser.id) continue; // Don't notify about yourself
      if (member.user.bot) continue;

      const prefKey = `${newState.guild.id}:${memberId}`;
      if (!this.notificationPrefs.get(prefKey)) continue;

      try {
        const dmChannel = await member.user.createDM();
        await dmChannel.send({
          embeds: [
            new EmbedBuilder()
              .setTitle('🎙️ Someone joined your voice channel!')
              .setColor(0x5865F2)
              .setDescription(
                `**${joiningUser.displayName}** joined **${channel.name}** in **${newState.guild.name}**\n\n` +
                `[Join via AppMeee](${this.APPMEEE_URL}) to chat from your browser!`
              )
              .setThumbnail(joiningUser.user.displayAvatarURL())
              .setTimestamp(),
          ],
        });

        // Update cooldown
        this.notificationCooldowns.set(cooldownKey, Date.now());
      } catch (error) {
        // User might have DMs disabled
        console.log(`[Discord] Could not DM user ${memberId}: DMs likely disabled`);
      }
    }
  }

  // ============================================
  // Music Command Handlers
  // ============================================

  /**
   * /play - Play a song or add to queue
   */
  private async handlePlayCommand(interaction: ChatInputCommandInteraction): Promise<void> {
    const guildId = interaction.guildId;
    if (!guildId) {
      await interaction.reply({ content: 'This command can only be used in a server', ephemeral: true });
      return;
    }

    // Get user's voice channel
    const guild = await this.client.guilds.fetch(guildId);
    const member = await guild.members.fetch(interaction.user.id);
    const voiceChannel = member.voice.channel;

    if (!voiceChannel) {
      await interaction.reply({
        content: '❌ You need to be in a voice channel to play music!',
        ephemeral: true,
      });
      return;
    }

    await interaction.deferReply();

    const query = interaction.options.getString('query', true);

    try {
      // Join voice channel if not already there
      let connection = this.connections.get(this.getConnectionKey(guildId, voiceChannel.id));
      if (!connection || connection.state.status === VoiceConnectionStatus.Destroyed) {
        connection = await this.joinChannel(guildId, voiceChannel.id);
      }

      // Initialize player if needed
      if (!musicPlayer.hasPlayer(guildId)) {
        musicPlayer.initPlayer(guildId, connection);
      }

      // Create queue if needed
      if (!queueManager.hasQueue(guildId)) {
        queueManager.createQueue(guildId, voiceChannel.id, interaction.channelId);
      }

      // Search or get song info
      let songs: { title: string; url: string; duration: number; thumbnail?: string; requestedBy: string; source: 'youtube' | 'spotify' | 'soundcloud' | 'direct' }[] = [];

      // Check if it's a YouTube playlist
      const { default: play } = await import('play-dl');
      if (play.yt_validate(query) === 'playlist') {
        songs = await musicPlayer.getPlaylistSongs(query, interaction.user.id);
        if (songs.length === 0) {
          await interaction.editReply({ content: '❌ Could not load playlist' });
          return;
        }
      } else if (play.yt_validate(query) === 'video') {
        const song = await musicPlayer.getSongInfo(query, interaction.user.id);
        if (!song) {
          await interaction.editReply({ content: '❌ Could not load that video' });
          return;
        }
        songs = [song];
      } else {
        // Search for the query
        const results = await musicPlayer.search(query, 1);
        if (results.length === 0) {
          await interaction.editReply({ content: '❌ No results found' });
          return;
        }
        songs = [{
          ...results[0],
          requestedBy: interaction.user.id,
        }];
      }

      // Add songs to queue
      const wasEmpty = queueManager.getQueueLength(guildId) === 0;
      for (const song of songs) {
        queueManager.addSong(guildId, song);
      }

      // If queue was empty, start playing
      if (wasEmpty) {
        await musicPlayer.play(guildId);
      }

      // Build response
      if (songs.length === 1) {
        const song = songs[0];
        const embed = new EmbedBuilder()
          .setTitle(wasEmpty ? '🎵 Now Playing' : '🎵 Added to Queue')
          .setColor(0x1DB954)
          .setDescription(`[${song.title}](${song.url})`)
          .addFields(
            { name: 'Duration', value: MusicPlayer.formatDuration(song.duration), inline: true },
            { name: 'Position', value: wasEmpty ? 'Now' : `#${queueManager.getQueueLength(guildId)}`, inline: true }
          )
          .setThumbnail(song.thumbnail || null)
          .setFooter({ text: `Requested by ${interaction.user.displayName}` });

        await interaction.editReply({ embeds: [embed] });
      } else {
        const embed = new EmbedBuilder()
          .setTitle('🎵 Playlist Added')
          .setColor(0x1DB954)
          .setDescription(`Added **${songs.length}** songs to the queue`)
          .setFooter({ text: `Requested by ${interaction.user.displayName}` });

        await interaction.editReply({ embeds: [embed] });
      }
    } catch (error) {
      console.error('[Music] Play error:', error);
      await interaction.editReply({ content: '❌ Failed to play music' });
    }
  }

  /**
   * /pause - Pause playback
   */
  private async handlePauseCommand(interaction: ChatInputCommandInteraction): Promise<void> {
    const guildId = interaction.guildId;
    if (!guildId) {
      await interaction.reply({ content: 'This command can only be used in a server', ephemeral: true });
      return;
    }

    if (!musicPlayer.hasPlayer(guildId)) {
      await interaction.reply({ content: '❌ Nothing is playing', ephemeral: true });
      return;
    }

    if (musicPlayer.pause(guildId)) {
      await interaction.reply({ content: '⏸️ Paused' });
    } else {
      await interaction.reply({ content: '❌ Could not pause', ephemeral: true });
    }
  }

  /**
   * /resume - Resume playback
   */
  private async handleResumeCommand(interaction: ChatInputCommandInteraction): Promise<void> {
    const guildId = interaction.guildId;
    if (!guildId) {
      await interaction.reply({ content: 'This command can only be used in a server', ephemeral: true });
      return;
    }

    if (!musicPlayer.hasPlayer(guildId)) {
      await interaction.reply({ content: '❌ Nothing is playing', ephemeral: true });
      return;
    }

    if (musicPlayer.resume(guildId)) {
      await interaction.reply({ content: '▶️ Resumed' });
    } else {
      await interaction.reply({ content: '❌ Could not resume', ephemeral: true });
    }
  }

  /**
   * /skip - Skip current song
   */
  private async handleSkipCommand(interaction: ChatInputCommandInteraction): Promise<void> {
    const guildId = interaction.guildId;
    if (!guildId) {
      await interaction.reply({ content: 'This command can only be used in a server', ephemeral: true });
      return;
    }

    if (!musicPlayer.hasPlayer(guildId)) {
      await interaction.reply({ content: '❌ Nothing is playing', ephemeral: true });
      return;
    }

    const currentSong = queueManager.getCurrentSong(guildId);
    if (musicPlayer.skip(guildId)) {
      await interaction.reply({ content: `⏭️ Skipped **${currentSong?.title || 'current song'}**` });
    } else {
      await interaction.reply({ content: '❌ Could not skip', ephemeral: true });
    }
  }

  /**
   * /stop - Stop and clear queue
   */
  private async handleStopCommand(interaction: ChatInputCommandInteraction): Promise<void> {
    const guildId = interaction.guildId;
    if (!guildId) {
      await interaction.reply({ content: 'This command can only be used in a server', ephemeral: true });
      return;
    }

    musicPlayer.stop(guildId);
    await interaction.reply({ content: '⏹️ Stopped and cleared the queue' });
  }

  /**
   * /queue - Show queue
   */
  private async handleQueueCommand(interaction: ChatInputCommandInteraction): Promise<void> {
    const guildId = interaction.guildId;
    if (!guildId) {
      await interaction.reply({ content: 'This command can only be used in a server', ephemeral: true });
      return;
    }

    const queue = queueManager.getQueue(guildId);
    if (!queue || queue.songs.length === 0) {
      await interaction.reply({ content: '📭 Queue is empty', ephemeral: true });
      return;
    }

    const currentSong = queue.songs[queue.currentIndex];
    const upcoming = queueManager.getUpcoming(guildId, 10);

    let description = `**Now Playing:**\n🎵 [${currentSong.title}](${currentSong.url}) - ${MusicPlayer.formatDuration(currentSong.duration)}\n\n`;

    if (upcoming.length > 0) {
      description += '**Up Next:**\n';
      upcoming.forEach((song, i) => {
        description += `${i + 1}. [${song.title}](${song.url}) - ${MusicPlayer.formatDuration(song.duration)}\n`;
      });
    }

    const embed = new EmbedBuilder()
      .setTitle('🎶 Music Queue')
      .setColor(0x5865F2)
      .setDescription(description)
      .setFooter({ text: `${queue.songs.length} songs in queue • Loop: ${queue.loopMode}` });

    await interaction.reply({ embeds: [embed] });
  }

  /**
   * /nowplaying - Show current song
   */
  private async handleNowPlayingCommand(interaction: ChatInputCommandInteraction): Promise<void> {
    const guildId = interaction.guildId;
    if (!guildId) {
      await interaction.reply({ content: 'This command can only be used in a server', ephemeral: true });
      return;
    }

    const position = musicPlayer.getPosition(guildId);
    const info = queueManager.getNowPlaying(guildId, position);

    if (!info) {
      await interaction.reply({ content: '❌ Nothing is playing', ephemeral: true });
      return;
    }

    const progress = Math.min(position / info.duration, 1);
    const barLength = 20;
    const filledLength = Math.round(progress * barLength);
    const progressBar = '▬'.repeat(filledLength) + '🔘' + '▬'.repeat(barLength - filledLength);

    const embed = new EmbedBuilder()
      .setTitle('🎵 Now Playing')
      .setColor(0x1DB954)
      .setDescription(`[${info.song.title}](${info.song.url})`)
      .addFields(
        { name: 'Progress', value: `${progressBar}\n${MusicPlayer.formatDuration(position)} / ${MusicPlayer.formatDuration(info.duration)}`, inline: false },
        { name: 'Status', value: info.isPaused ? '⏸️ Paused' : '▶️ Playing', inline: true },
        { name: 'Loop', value: info.loopMode === LoopMode.OFF ? '❌ Off' : info.loopMode === LoopMode.SONG ? '🔂 Song' : '🔁 Queue', inline: true }
      )
      .setThumbnail(info.song.thumbnail || null);

    await interaction.reply({ embeds: [embed] });
  }

  /**
   * /volume - Set volume
   */
  private async handleVolumeCommand(interaction: ChatInputCommandInteraction): Promise<void> {
    const guildId = interaction.guildId;
    if (!guildId) {
      await interaction.reply({ content: 'This command can only be used in a server', ephemeral: true });
      return;
    }

    const level = interaction.options.getInteger('level', true);

    if (musicPlayer.setVolume(guildId, level)) {
      const volumeBar = '█'.repeat(Math.round(level / 10)) + '░'.repeat(10 - Math.round(level / 10));
      await interaction.reply({ content: `🔊 Volume: ${volumeBar} ${level}%` });
    } else {
      await interaction.reply({ content: '❌ Nothing is playing', ephemeral: true });
    }
  }

  /**
   * /shuffle - Shuffle queue
   */
  private async handleShuffleCommand(interaction: ChatInputCommandInteraction): Promise<void> {
    const guildId = interaction.guildId;
    if (!guildId) {
      await interaction.reply({ content: 'This command can only be used in a server', ephemeral: true });
      return;
    }

    if (!queueManager.hasQueue(guildId)) {
      await interaction.reply({ content: '❌ Queue is empty', ephemeral: true });
      return;
    }

    queueManager.shuffle(guildId);
    await interaction.reply({ content: '🔀 Queue shuffled!' });
  }

  /**
   * /loop - Toggle loop mode
   */
  private async handleLoopCommand(interaction: ChatInputCommandInteraction): Promise<void> {
    const guildId = interaction.guildId;
    if (!guildId) {
      await interaction.reply({ content: 'This command can only be used in a server', ephemeral: true });
      return;
    }

    const newMode = queueManager.cycleLoopMode(guildId);

    const modeText = {
      [LoopMode.OFF]: '❌ Loop disabled',
      [LoopMode.SONG]: '🔂 Looping current song',
      [LoopMode.QUEUE]: '🔁 Looping entire queue',
    };

    await interaction.reply({ content: modeText[newMode] });
  }

  /**
   * Format uptime for status display
   */
  private formatUptime(): string {
    const uptime = this.client.uptime ?? 0;
    const hours = Math.floor(uptime / 3600000);
    const minutes = Math.floor((uptime % 3600000) / 60000);

    if (hours > 0) {
      return `${hours}h ${minutes}m`;
    }
    return `${minutes}m`;
  }

  private handleVoiceStateUpdate(oldState: VoiceState, newState: VoiceState): void {
    const userId = newState.id;
    const member = newState.member;

    if (!member || member.user.bot) return; // Ignore bot voice state changes

    const participant: VoiceParticipant = {
      id: userId,
      name: member.displayName,
      avatar: member.user.displayAvatarURL(),
      source: 'discord',
      speaking: false,
      muted: newState.selfMute ?? false,
      deafened: newState.selfDeaf ?? false,
    };

    // User joined a voice channel
    if (!oldState.channelId && newState.channelId) {
      this.emit('voiceStateUpdate', newState.guild.id, newState.channelId, participant, 'joined');
    }
    // User left a voice channel
    else if (oldState.channelId && !newState.channelId) {
      this.emit('voiceStateUpdate', oldState.guild.id, oldState.channelId, participant, 'left');
    }
    // User moved to a different channel
    else if (oldState.channelId !== newState.channelId) {
      if (oldState.channelId) {
        this.emit('voiceStateUpdate', oldState.guild.id, oldState.channelId, participant, 'left');
      }
      if (newState.channelId) {
        this.emit('voiceStateUpdate', newState.guild.id, newState.channelId, participant, 'joined');
      }
    }
    // User updated their voice state (mute/deafen)
    else if (newState.channelId) {
      this.emit('voiceStateUpdate', newState.guild.id, newState.channelId, participant, 'updated');
    }
  }

  /**
   * Get connection key for a channel
   */
  private getConnectionKey(guildId: string, channelId: string): string {
    return `${guildId}:${channelId}`;
  }

  /**
   * Join a Discord voice channel
   */
  async joinChannel(guildId: string, channelId: string): Promise<VoiceConnection> {
    const key = this.getConnectionKey(guildId, channelId);

    // Check if already connected
    const existing = this.connections.get(key);
    if (existing && existing.state.status !== VoiceConnectionStatus.Destroyed) {
      return existing;
    }

    const guild = await this.client.guilds.fetch(guildId);
    const channel = await guild.channels.fetch(channelId);

    if (!channel || !(channel instanceof VoiceChannel)) {
      throw new Error(`Channel ${channelId} is not a voice channel`);
    }

    console.log(`[Discord] Joining voice channel: ${channel.name} in ${guild.name}`);

    // Cast adapter creator to work around discord.js type mismatch
    const connection = joinVoiceChannel({
      channelId: channel.id,
      guildId: guild.id,
      adapterCreator: guild.voiceAdapterCreator as unknown as DiscordGatewayAdapterCreator,
      selfDeaf: false, // We need to hear others
      selfMute: false, // We need to speak
    });

    // Wait for connection to be ready
    try {
      await entersState(connection, VoiceConnectionStatus.Ready, 30_000);
    } catch (error) {
      connection.destroy();
      throw new Error(`Failed to connect to voice channel: ${error}`);
    }

    // Set up audio player for this connection
    const player = createAudioPlayer();
    connection.subscribe(player);
    this.audioPlayers.set(key, player);

    // Set up audio receiver
    this.setupAudioReceiver(connection, guildId, channelId);

    // Handle connection state changes
    connection.on('stateChange', (oldState, newState) => {
      console.log(`[Discord] Connection ${key} state: ${oldState.status} -> ${newState.status}`);

      if (newState.status === VoiceConnectionStatus.Disconnected) {
        // Try to reconnect
        try {
          entersState(connection, VoiceConnectionStatus.Ready, 5_000).catch(() => {
            connection.destroy();
            this.connections.delete(key);
            this.audioPlayers.delete(key);
            this.emit('botDisconnected', guildId, channelId);
          });
        } catch {
          // Ignore
        }
      } else if (newState.status === VoiceConnectionStatus.Destroyed) {
        this.connections.delete(key);
        this.audioPlayers.delete(key);
        this.emit('botDisconnected', guildId, channelId);
      }
    });

    this.connections.set(key, connection);
    this.emit('botConnected', guildId, channelId);

    return connection;
  }

  /**
   * Set up audio receiver for a voice connection
   */
  private setupAudioReceiver(connection: VoiceConnection, guildId: string, channelId: string): void {
    const receiver = connection.receiver;

    // Track when users start/stop speaking
    receiver.speaking.on('start', (userId) => {
      console.log(`[Discord] User ${userId} started speaking in ${channelId}`);
      this.emit('speaking', guildId, channelId, userId, true);
    });

    receiver.speaking.on('end', (userId) => {
      console.log(`[Discord] User ${userId} stopped speaking in ${channelId}`);
      this.emit('speaking', guildId, channelId, userId, false);
    });
  }

  /**
   * Subscribe to a user's audio stream
   *
   * @returns The audio stream, or null if user is not speaking
   */
  subscribeToUser(guildId: string, channelId: string, userId: string): AudioReceiveStream | null {
    const key = this.getConnectionKey(guildId, channelId);
    const connection = this.connections.get(key);

    if (!connection) {
      console.warn(`[Discord] No connection found for ${key}`);
      return null;
    }

    try {
      const stream = connection.receiver.subscribe(userId, {
        end: {
          behavior: EndBehaviorType.Manual,
        },
      });
      return stream;
    } catch (error) {
      console.error(`[Discord] Failed to subscribe to user ${userId}:`, error);
      return null;
    }
  }

  /**
   * Get the audio player for a channel
   */
  getAudioPlayer(guildId: string, channelId: string): AudioPlayer | null {
    const key = this.getConnectionKey(guildId, channelId);
    return this.audioPlayers.get(key) ?? null;
  }

  /**
   * Play an Opus audio stream to a Discord voice channel
   * @param guildId Guild ID
   * @param channelId Channel ID
   * @param opusStream Readable stream of Opus-encoded audio
   */
  playOpusStream(guildId: string, channelId: string, opusStream: Readable): void {
    const key = this.getConnectionKey(guildId, channelId);
    const player = this.audioPlayers.get(key);

    if (!player) {
      console.warn(`[Discord] No audio player for ${key}`);
      return;
    }

    try {
      const resource = createAudioResource(opusStream, {
        inputType: StreamType.Opus,
      });
      player.play(resource);
      console.log(`[Discord] Playing audio to ${channelId}`);
    } catch (error) {
      console.error(`[Discord] Failed to play audio:`, error);
    }
  }

  /**
   * Play raw PCM audio to a Discord voice channel
   * The PCM data will be encoded to Opus before sending
   * @param guildId Guild ID
   * @param channelId Channel ID
   * @param pcmStream Readable stream of signed 16-bit little-endian PCM audio at 48kHz stereo
   */
  playPcmStream(guildId: string, channelId: string, pcmStream: Readable): void {
    const key = this.getConnectionKey(guildId, channelId);
    const player = this.audioPlayers.get(key);

    if (!player) {
      console.warn(`[Discord] No audio player for ${key}`);
      return;
    }

    try {
      const resource = createAudioResource(pcmStream, {
        inputType: StreamType.Raw,
        inlineVolume: false,
      });
      player.play(resource);
      console.log(`[Discord] Playing PCM audio to ${channelId}`);
    } catch (error) {
      console.error(`[Discord] Failed to play PCM audio:`, error);
    }
  }

  /**
   * Leave a Discord voice channel
   */
  leaveChannel(guildId: string, channelId: string): void {
    const key = this.getConnectionKey(guildId, channelId);
    const connection = this.connections.get(key);

    if (connection) {
      connection.destroy();
      this.connections.delete(key);
      this.audioPlayers.delete(key);
      console.log(`[Discord] Left voice channel ${channelId}`);
    }
  }

  /**
   * Check if bot is connected to a channel
   */
  isConnected(guildId: string, channelId: string): boolean {
    const key = this.getConnectionKey(guildId, channelId);
    const connection = this.connections.get(key);
    return connection?.state.status === VoiceConnectionStatus.Ready;
  }

  /**
   * Get current voice channel state
   */
  async getChannelState(guildId: string, channelId: string): Promise<VoiceChannelState | null> {
    try {
      const guild = await this.client.guilds.fetch(guildId);
      const channel = await guild.channels.fetch(channelId);

      if (!channel || !(channel instanceof VoiceChannel)) {
        return null;
      }

      const participants: VoiceParticipant[] = [];

      for (const [memberId, member] of channel.members) {
        if (member.user.bot) continue; // Skip bots

        const voiceState = member.voice;
        participants.push({
          id: memberId,
          name: member.displayName,
          avatar: member.user.displayAvatarURL(),
          source: 'discord',
          speaking: false, // Would need to track this separately
          muted: voiceState.selfMute ?? false,
          deafened: voiceState.selfDeaf ?? false,
        });
      }

      return {
        guildId: guild.id,
        guildName: guild.name,
        channelId: channel.id,
        channelName: channel.name,
        participants,
        botConnected: this.isConnected(guildId, channelId),
      };
    } catch (error) {
      console.error(`[Discord] Failed to get channel state:`, error);
      return null;
    }
  }

  /**
   * Get all guilds the bot is in
   */
  async getGuilds(): Promise<Guild[]> {
    const guilds = await this.client.guilds.fetch();
    return Promise.all(guilds.map((g) => g.fetch()));
  }

  /**
   * Disconnect and cleanup
   */
  async destroy(): Promise<void> {
    // Leave all voice channels
    for (const connection of this.connections.values()) {
      connection.destroy();
    }
    this.connections.clear();
    this.audioPlayers.clear();

    // Disconnect the client
    await this.client.destroy();
  }

  /**
   * Check if the client is ready
   */
  get ready(): boolean {
    return this.isReady;
  }
}
