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
  type VoiceBasedChannel,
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
import { soundscapeManager } from './soundscape/soundscape-manager.js';
import { SOUNDSCAPE_PRESETS, searchPresets } from './soundscape/presets.js';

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

  // === Soundscape Commands ===
  new SlashCommandBuilder()
    .setName('soundscape')
    .setDescription('Collaborative ambient soundscape generator')
    .addSubcommand(sub =>
      sub.setName('add')
        .setDescription('Add a sound layer to the soundscape')
        .addStringOption(opt =>
          opt.setName('sound')
            .setDescription('Sound to add (e.g., rain, fireplace, birds, thunder)')
            .setRequired(true))
        .addIntegerOption(opt =>
          opt.setName('volume')
            .setDescription('Volume level (0-100)')
            .setMinValue(0)
            .setMaxValue(100)))
    .addSubcommand(sub =>
      sub.setName('remove')
        .setDescription('Remove a sound layer')
        .addStringOption(opt =>
          opt.setName('sound')
            .setDescription('Sound to remove')
            .setRequired(true)))
    .addSubcommand(sub =>
      sub.setName('volume')
        .setDescription('Adjust layer or master volume')
        .addIntegerOption(opt =>
          opt.setName('level')
            .setDescription('Volume level (0-100)')
            .setRequired(true)
            .setMinValue(0)
            .setMaxValue(100))
        .addStringOption(opt =>
          opt.setName('sound')
            .setDescription('Sound layer (or "master" for overall volume)')))
    .addSubcommand(sub =>
      sub.setName('preset')
        .setDescription('Load a preset soundscape')
        .addStringOption(opt =>
          opt.setName('name')
            .setDescription('Preset name')
            .setRequired(true)
            .setAutocomplete(true)))
    .addSubcommand(sub =>
      sub.setName('presets')
        .setDescription('List all available presets'))
    .addSubcommand(sub =>
      sub.setName('layers')
        .setDescription('Show current soundscape layers'))
    .addSubcommand(sub =>
      sub.setName('clear')
        .setDescription('Clear all layers and stop'))
    .addSubcommand(sub =>
      sub.setName('pause')
        .setDescription('Pause the soundscape'))
    .addSubcommand(sub =>
      sub.setName('resume')
        .setDescription('Resume the soundscape'))
    .addSubcommand(sub =>
      sub.setName('stop')
        .setDescription('Stop the soundscape')),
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
      // Handle autocomplete
      if (interaction.isAutocomplete()) {
        await this.handleAutocomplete(interaction);
        return;
      }

      if (!interaction.isChatInputCommand()) return;
      await this.handleSlashCommand(interaction);
    });
  }

  /**
   * Handle autocomplete interactions
   */
  private async handleAutocomplete(interaction: import('discord.js').AutocompleteInteraction): Promise<void> {
    const focused = interaction.options.getFocused(true);

    if (interaction.commandName === 'soundscape' && focused.name === 'name') {
      const query = focused.value.toLowerCase();
      const matches = SOUNDSCAPE_PRESETS
        .filter((p) =>
          p.id.includes(query) ||
          p.name.toLowerCase().includes(query) ||
          p.suggestedFor.some((s) => s.includes(query))
        )
        .slice(0, 25)
        .map((p) => ({
          name: `${p.emoji} ${p.name} - ${p.description.slice(0, 50)}`,
          value: p.id,
        }));

      await interaction.respond(matches);
    }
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

        case 'soundscape':
          await this.handleSoundscapeCommand(interaction);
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
  // Soundscape Command Handlers
  // ============================================

  /**
   * /soundscape - Collaborative ambient soundscape generator
   */
  private async handleSoundscapeCommand(interaction: ChatInputCommandInteraction): Promise<void> {
    const guildId = interaction.guildId;
    if (!guildId) {
      await interaction.reply({ content: 'This command can only be used in a server', ephemeral: true });
      return;
    }

    const subcommand = interaction.options.getSubcommand();

    // Get user's voice channel
    const guild = await this.client.guilds.fetch(guildId);
    const member = await guild.members.fetch(interaction.user.id);
    const voiceChannel = member.voice.channel;

    // Commands that require being in a voice channel
    const requiresVoice = ['add', 'preset', 'resume'];
    if (requiresVoice.includes(subcommand) && !voiceChannel) {
      await interaction.reply({
        content: '🔇 You need to be in a voice channel to use soundscapes!',
        ephemeral: true,
      });
      return;
    }

    switch (subcommand) {
      case 'add':
        await this.handleSoundscapeAdd(interaction, guildId, voiceChannel!);
        break;
      case 'remove':
        await this.handleSoundscapeRemove(interaction, guildId);
        break;
      case 'volume':
        await this.handleSoundscapeVolume(interaction, guildId);
        break;
      case 'preset':
        await this.handleSoundscapePreset(interaction, guildId, voiceChannel!);
        break;
      case 'presets':
        await this.handleSoundscapePresets(interaction);
        break;
      case 'layers':
        await this.handleSoundscapeLayers(interaction, guildId);
        break;
      case 'clear':
        await this.handleSoundscapeClear(interaction, guildId);
        break;
      case 'pause':
        await this.handleSoundscapePause(interaction, guildId);
        break;
      case 'resume':
        await this.handleSoundscapeResume(interaction, guildId, voiceChannel!);
        break;
      case 'stop':
        await this.handleSoundscapeStop(interaction, guildId);
        break;
      default:
        await interaction.reply({ content: 'Unknown soundscape command', ephemeral: true });
    }
  }

  private async handleSoundscapeAdd(
    interaction: ChatInputCommandInteraction,
    guildId: string,
    voiceChannel: VoiceBasedChannel
  ): Promise<void> {
    const sound = interaction.options.getString('sound', true);
    const volume = interaction.options.getInteger('volume') ?? 70;

    await interaction.deferReply();

    try {
      // Ensure bot is in voice channel
      let connection = this.connections.get(this.getConnectionKey(guildId, voiceChannel.id));
      if (!connection || connection.state.status === VoiceConnectionStatus.Destroyed) {
        connection = await this.joinChannel(guildId, voiceChannel.id);
      }

      // Initialize soundscape if needed
      if (!soundscapeManager.hasSoundscape(guildId)) {
        soundscapeManager.initSoundscape(guildId, voiceChannel.id, interaction.channelId, connection);
      }

      // Add the layer
      const layer = await soundscapeManager.addLayer(guildId, sound, interaction.user.id, { volume });

      if (!layer) {
        await interaction.editReply({ content: `❌ Could not find sounds matching "${sound}"` });
        return;
      }

      // Start playing if not already
      if (!soundscapeManager.isPlaying(guildId)) {
        await soundscapeManager.play(guildId);
      }

      const embed = new EmbedBuilder()
        .setTitle('🎧 Layer Added')
        .setColor(0x57F287)
        .setDescription(`Added **${layer.name}** to the soundscape`)
        .addFields(
          { name: 'Volume', value: `${layer.volume}%`, inline: true },
          { name: 'Category', value: layer.category, inline: true },
          { name: 'Added by', value: `<@${interaction.user.id}>`, inline: true }
        )
        .setFooter({ text: `Layer ID: ${layer.id.slice(0, 8)}` });

      await interaction.editReply({ embeds: [embed] });
    } catch (error) {
      console.error('[Soundscape] Add error:', error);
      await interaction.editReply({ content: '❌ Failed to add sound layer' });
    }
  }

  private async handleSoundscapeRemove(
    interaction: ChatInputCommandInteraction,
    guildId: string
  ): Promise<void> {
    const sound = interaction.options.getString('sound', true);

    const layer = soundscapeManager.getLayerByQuery(guildId, sound);
    if (!layer) {
      await interaction.reply({
        content: `❌ No layer matching "${sound}" found`,
        ephemeral: true,
      });
      return;
    }

    const removed = await soundscapeManager.removeLayer(guildId, layer.id);
    if (removed) {
      await interaction.reply({ content: `🗑️ Removed **${layer.name}** from the soundscape` });
    } else {
      await interaction.reply({ content: '❌ Failed to remove layer', ephemeral: true });
    }
  }

  private async handleSoundscapeVolume(
    interaction: ChatInputCommandInteraction,
    guildId: string
  ): Promise<void> {
    const sound = interaction.options.getString('sound');
    const level = interaction.options.getInteger('level', true);

    if (!sound || sound.toLowerCase() === 'master') {
      // Set master volume
      if (soundscapeManager.setMasterVolume(guildId, level)) {
        const volumeBar = '█'.repeat(Math.round(level / 10)) + '░'.repeat(10 - Math.round(level / 10));
        await interaction.reply({ content: `🔊 Master Volume: ${volumeBar} ${level}%` });
      } else {
        await interaction.reply({ content: '❌ No active soundscape', ephemeral: true });
      }
    } else {
      // Set layer volume
      const layer = soundscapeManager.getLayerByQuery(guildId, sound);
      if (!layer) {
        await interaction.reply({ content: `❌ No layer matching "${sound}" found`, ephemeral: true });
        return;
      }

      if (await soundscapeManager.setLayerVolume(guildId, layer.id, level)) {
        const volumeBar = '█'.repeat(Math.round(level / 10)) + '░'.repeat(10 - Math.round(level / 10));
        await interaction.reply({ content: `🔊 **${layer.name}**: ${volumeBar} ${level}%` });
      } else {
        await interaction.reply({ content: '❌ Failed to set volume', ephemeral: true });
      }
    }
  }

  private async handleSoundscapePreset(
    interaction: ChatInputCommandInteraction,
    guildId: string,
    voiceChannel: VoiceBasedChannel
  ): Promise<void> {
    const presetName = interaction.options.getString('name', true);

    await interaction.deferReply();

    try {
      // Ensure bot is in voice channel
      let connection = this.connections.get(this.getConnectionKey(guildId, voiceChannel.id));
      if (!connection || connection.state.status === VoiceConnectionStatus.Destroyed) {
        connection = await this.joinChannel(guildId, voiceChannel.id);
      }

      // Initialize soundscape if needed
      if (!soundscapeManager.hasSoundscape(guildId)) {
        soundscapeManager.initSoundscape(guildId, voiceChannel.id, interaction.channelId, connection);
      }

      // Load preset
      const preset = await soundscapeManager.loadPreset(guildId, presetName, interaction.user.id);

      if (!preset) {
        // Try searching for preset
        const matches = searchPresets(presetName);
        if (matches.length > 0) {
          const list = matches.slice(0, 5).map((p) => `${p.emoji} **${p.name}** - ${p.description}`).join('\n');
          await interaction.editReply({ content: `❌ Preset "${presetName}" not found. Did you mean:\n${list}` });
        } else {
          await interaction.editReply({ content: `❌ Preset "${presetName}" not found. Use \`/soundscape presets\` to see available presets.` });
        }
        return;
      }

      const layers = soundscapeManager.getLayers(guildId);
      const layerList = layers.map((l) => `• ${l.name} (${l.volume}%)`).join('\n');

      const embed = new EmbedBuilder()
        .setTitle(`${preset.emoji} ${preset.name}`)
        .setColor(0x5865F2)
        .setDescription(preset.description)
        .addFields(
          { name: 'Layers', value: layerList || 'None', inline: false },
          { name: 'Suggested for', value: preset.suggestedFor.join(', '), inline: true }
        )
        .setFooter({ text: `Loaded by ${interaction.user.displayName}` });

      await interaction.editReply({ embeds: [embed] });
    } catch (error) {
      console.error('[Soundscape] Preset error:', error);
      await interaction.editReply({ content: '❌ Failed to load preset' });
    }
  }

  private async handleSoundscapePresets(interaction: ChatInputCommandInteraction): Promise<void> {
    const presets = SOUNDSCAPE_PRESETS;

    // Group by suggested use
    const categories = new Map<string, typeof presets>();
    for (const preset of presets) {
      const mainCategory = preset.suggestedFor[0] || 'other';
      if (!categories.has(mainCategory)) {
        categories.set(mainCategory, []);
      }
      categories.get(mainCategory)!.push(preset);
    }

    const fields = Array.from(categories.entries()).slice(0, 6).map(([category, list]) => ({
      name: category.charAt(0).toUpperCase() + category.slice(1),
      value: list.slice(0, 5).map((p) => `${p.emoji} \`${p.id}\` - ${p.name}`).join('\n'),
      inline: true,
    }));

    const embed = new EmbedBuilder()
      .setTitle('🎨 Soundscape Presets')
      .setColor(0x5865F2)
      .setDescription('Load a preset with `/soundscape preset <name>`')
      .addFields(fields)
      .setFooter({ text: `${presets.length} presets available` });

    await interaction.reply({ embeds: [embed] });
  }

  private async handleSoundscapeLayers(
    interaction: ChatInputCommandInteraction,
    guildId: string
  ): Promise<void> {
    const soundscape = soundscapeManager.getSoundscape(guildId);
    const layers = soundscapeManager.getLayers(guildId);

    if (!soundscape || layers.length === 0) {
      await interaction.reply({
        content: '📭 No active soundscape. Add sounds with `/soundscape add <sound>`',
        ephemeral: true,
      });
      return;
    }

    const layerList = layers.map((l) => {
      const volumeBar = '█'.repeat(Math.round(l.volume / 20)) + '░'.repeat(5 - Math.round(l.volume / 20));
      return `${l.category === 'fire' ? '🔥' : l.category === 'water' ? '💧' : l.category === 'weather' ? '🌧️' : l.category === 'nature' ? '🌲' : '🔊'} **${l.name}** ${volumeBar} ${l.volume}%`;
    }).join('\n');

    const embed = new EmbedBuilder()
      .setTitle('🎧 Current Soundscape')
      .setColor(soundscape.isPlaying ? 0x57F287 : 0x99AAB5)
      .setDescription(layerList)
      .addFields(
        { name: 'Status', value: soundscape.isPlaying ? '▶️ Playing' : '⏸️ Paused', inline: true },
        { name: 'Master Volume', value: `${soundscape.masterVolume}%`, inline: true },
        { name: 'Layers', value: `${layers.length}`, inline: true }
      );

    if (soundscape.activePreset) {
      embed.setFooter({ text: `Preset: ${soundscape.activePreset}` });
    }

    await interaction.reply({ embeds: [embed] });
  }

  private async handleSoundscapeClear(
    interaction: ChatInputCommandInteraction,
    guildId: string
  ): Promise<void> {
    await soundscapeManager.clear(guildId);
    await interaction.reply({ content: '🗑️ Soundscape cleared' });
  }

  private async handleSoundscapePause(
    interaction: ChatInputCommandInteraction,
    guildId: string
  ): Promise<void> {
    if (soundscapeManager.pause(guildId)) {
      await interaction.reply({ content: '⏸️ Soundscape paused' });
    } else {
      await interaction.reply({ content: '❌ No active soundscape to pause', ephemeral: true });
    }
  }

  private async handleSoundscapeResume(
    interaction: ChatInputCommandInteraction,
    guildId: string,
    voiceChannel: VoiceBasedChannel
  ): Promise<void> {
    // Ensure we have a soundscape
    if (!soundscapeManager.hasSoundscape(guildId)) {
      await interaction.reply({
        content: '❌ No soundscape to resume. Create one with `/soundscape add` or `/soundscape preset`',
        ephemeral: true,
      });
      return;
    }

    if (soundscapeManager.resume(guildId)) {
      await interaction.reply({ content: '▶️ Soundscape resumed' });
    } else {
      // Try to restart
      await soundscapeManager.play(guildId);
      await interaction.reply({ content: '▶️ Soundscape started' });
    }
  }

  private async handleSoundscapeStop(
    interaction: ChatInputCommandInteraction,
    guildId: string
  ): Promise<void> {
    await soundscapeManager.stop(guildId);
    await interaction.reply({ content: '⏹️ Soundscape stopped' });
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
