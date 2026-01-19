/**
 * User Audio Forwarder
 *
 * Bridges audio between a user's Discord voice connection and LiveKit.
 * Used with user token connections where the user appears as themselves in Discord.
 *
 * Audio Flow:
 * - Discord → LiveKit: Receive audio from Discord users, publish to LiveKit room
 * - LiveKit → Discord: Subscribe to browser audio, play to Discord voice channel
 */

import {
  Room,
  RoomEvent,
  LocalAudioTrack,
  AudioSource,
  RemoteAudioTrack,
  TrackPublishOptions,
  AudioFrame,
  TrackSource,
  AudioStream,
} from '@livekit/rtc-node';
import {
  VoiceConnection,
  createAudioPlayer,
  createAudioResource,
  AudioPlayerStatus,
  NoSubscriberBehavior,
  StreamType,
  type AudioPlayer,
  type AudioReceiveStream,
} from '@discordjs/voice';
import { PassThrough } from 'stream';
import pkg from '@discordjs/opus';
const { OpusEncoder } = pkg;
type OpusEncoderType = InstanceType<typeof OpusEncoder>;
import { EventEmitter } from 'events';

// Audio constants
const SAMPLE_RATE = 48000;
const CHANNELS = 2;
const FRAME_SIZE = 960; // 20ms at 48kHz

export interface UserAudioForwarderConfig {
  roomName: string;
  livekitUrl: string;
  livekitToken: string;
}

export interface UserAudioForwarderEvents {
  connected: () => void;
  disconnected: () => void;
  error: (error: Error) => void;
}

interface DiscordStreamEntry {
  stream: AudioReceiveStream | null;
  decoder: OpusEncoderType;
  source: AudioSource;
  track: LocalAudioTrack;
  publicationSid?: string;
}

/**
 * Bridges audio between a user's Discord voice connection and a LiveKit room.
 */
export class UserAudioForwarder extends EventEmitter {
  private config: UserAudioForwarderConfig;
  private discordConnection: VoiceConnection;
  private appUserId: string;

  private room: Room | null = null;
  private connected = false;

  // Discord → LiveKit: Map of Discord user ID to their stream entry
  private discordStreams: Map<string, DiscordStreamEntry> = new Map();

  // LiveKit → Discord: Audio player and mixer
  private audioPlayer: AudioPlayer | null = null;
  private mixerStream: PassThrough | null = null;
  private livekitSubscriptions: Map<string, { track: RemoteAudioTrack; audioStream: AudioStream; abortController: AbortController }> = new Map();

  constructor(
    config: UserAudioForwarderConfig,
    discordConnection: VoiceConnection,
    appUserId: string
  ) {
    super();
    this.config = config;
    this.discordConnection = discordConnection;
    this.appUserId = appUserId;
  }

  /**
   * Connect to LiveKit and start audio bridging
   */
  async connect(): Promise<void> {
    if (this.connected) return;

    console.log(`[UserAudioForwarder] Connecting for user ${this.appUserId}...`);

    // Connect to LiveKit room
    this.room = new Room();
    this.setupRoomEventHandlers();

    try {
      await this.room.connect(this.config.livekitUrl, this.config.livekitToken, {
        autoSubscribe: true,
        dynacast: true,
      });

      this.connected = true;
      console.log(`[UserAudioForwarder] Connected to LiveKit room: ${this.config.roomName}`);

      // Setup Discord audio receiving
      this.setupDiscordReceiver();

      // Setup Discord audio playback
      this.setupDiscordPlayback();

      this.emit('connected');
    } catch (error) {
      console.error('[UserAudioForwarder] Failed to connect to LiveKit:', error);
      throw error;
    }
  }

  /**
   * Setup Discord voice receiver to capture audio from other users
   */
  private setupDiscordReceiver(): void {
    const receiver = this.discordConnection.receiver;

    // Listen for users speaking
    receiver.speaking.on('start', (userId) => {
      console.log(`[UserAudioForwarder] Discord user ${userId} started speaking`);
      this.startForwardingFromDiscord(userId).catch((err) => {
        console.error(`[UserAudioForwarder] Failed to start forwarding from ${userId}:`, err);
      });
    });

    receiver.speaking.on('end', (userId) => {
      console.log(`[UserAudioForwarder] Discord user ${userId} stopped speaking`);
      // Don't immediately stop - let the stream end naturally
    });
  }

  /**
   * Setup Discord audio player for LiveKit → Discord playback
   */
  private setupDiscordPlayback(): void {
    this.audioPlayer = createAudioPlayer({
      behaviors: {
        // Don't stop when no subscribers
        noSubscriber: NoSubscriberBehavior.Pause,
      },
    });

    // Subscribe the connection to the audio player
    this.discordConnection.subscribe(this.audioPlayer);

    // Create a mixer stream for combining multiple LiveKit participants
    this.mixerStream = new PassThrough({
      // Keep stream alive even when no data
      emitClose: false,
    });

    this.audioPlayer.on('error', (error) => {
      // Only log non-premature-close errors (those are expected during cleanup)
      if (!error.message.includes('Premature close')) {
        console.error('[UserAudioForwarder] Audio player error:', error);
      }
    });

    // Don't auto-start playing - will start when first audio arrives
    // This avoids issues with empty streams
    console.log('[UserAudioForwarder] Discord playback setup complete');
  }

  /**
   * Ensure audio player is playing (called when we have audio to send)
   */
  private ensurePlayback(): void {
    if (!this.audioPlayer || !this.mixerStream || this.mixerStream.destroyed) return;

    // Only create resource if player is idle
    if (this.audioPlayer.state.status === AudioPlayerStatus.Idle) {
      const resource = createAudioResource(this.mixerStream, {
        inputType: StreamType.Raw,
        inlineVolume: false,
      });
      this.audioPlayer.play(resource);
    }
  }

  /**
   * Start forwarding a Discord user's audio to LiveKit
   * Keeps tracks persistent - only creates/publishes once per user
   */
  private async startForwardingFromDiscord(userId: string): Promise<void> {
    const existingEntry = this.discordStreams.get(userId);

    // If we already have a stream for this user, they're already being forwarded
    if (existingEntry?.stream) {
      return;
    }

    const receiver = this.discordConnection.receiver;

    // Subscribe to the user's audio stream
    // Use longer silence duration (5s) to handle music bots and continuous audio
    // Short durations cause rapid stream reconnections during natural audio gaps
    const stream = receiver.subscribe(userId, {
      end: {
        behavior: 1, // EndBehaviorType.AfterSilence
        duration: 5000, // 5 seconds - handles music gaps better
      },
    });

    // If we already have a track for this user, reuse it
    if (existingEntry) {
      console.log(`[UserAudioForwarder] Reusing existing track for Discord user ${userId}`);
      existingEntry.stream = stream;

      // Attach stream handlers to existing source
      this.attachStreamHandlers(stream, existingEntry.decoder, existingEntry.source, userId);
      return;
    }

    // Create new track for this user (first time seeing them)
    const decoder = new OpusEncoder(SAMPLE_RATE, CHANNELS);
    const source = new AudioSource(SAMPLE_RATE, CHANNELS);
    const track = LocalAudioTrack.createAudioTrack(`discord-${userId}`, source);

    const entry: DiscordStreamEntry = { stream, decoder, source, track };

    // Publish track to LiveKit (only once per user)
    if (this.room?.localParticipant) {
      try {
        const publishOptions = new TrackPublishOptions({
          source: TrackSource.SOURCE_MICROPHONE,
        });
        const publication = await this.room.localParticipant.publishTrack(track, publishOptions);
        entry.publicationSid = publication.sid;
        console.log(`[UserAudioForwarder] Published Discord user ${userId} to LiveKit (persistent track)`);
      } catch (error) {
        console.error(`[UserAudioForwarder] Failed to publish track for ${userId}:`, error);
        stream.destroy();
        return;
      }
    }

    this.attachStreamHandlers(stream, decoder, source, userId);
    this.discordStreams.set(userId, entry);
  }

  /**
   * Attach event handlers to a Discord audio stream
   */
  private attachStreamHandlers(
    stream: AudioReceiveStream,
    decoder: OpusEncoderType,
    source: AudioSource,
    userId: string
  ): void {
    let frameCount = 0;
    let lastLogTime = Date.now();

    // Process incoming Opus packets
    stream.on('data', (chunk: Buffer) => {
      try {
        // Decode Opus to PCM
        const pcm = decoder.decode(chunk);
        if (pcm && pcm.length > 0) {
          const samples = new Int16Array(
            pcm.buffer,
            pcm.byteOffset,
            pcm.length / 2
          );

          const frame = new AudioFrame(
            samples,
            SAMPLE_RATE,
            CHANNELS,
            FRAME_SIZE
          );

          // Forward to LiveKit
          source.captureFrame(frame);
          frameCount++;

          // Log every 2 seconds
          const now = Date.now();
          if (now - lastLogTime > 2000) {
            console.log(`[UserAudioForwarder] Captured ${frameCount} frames from Discord user ${userId}`);
            frameCount = 0;
            lastLogTime = now;
          }
        }
      } catch (error) {
        // Ignore decode errors (common during silence)
      }
    });

    stream.on('end', () => {
      console.log(`[UserAudioForwarder] Discord stream ended for ${userId}`);
      // Just clear the stream reference, keep the track published
      const entry = this.discordStreams.get(userId);
      if (entry) {
        entry.stream = null;
      }
    });

    stream.on('error', (error: Error) => {
      console.error(`[UserAudioForwarder] Discord stream error for ${userId}:`, error);
    });
  }

  /**
   * Stop forwarding a Discord user's audio (only called on full disconnect)
   */
  private async stopForwardingFromDiscord(userId: string): Promise<void> {
    const entry = this.discordStreams.get(userId);
    if (!entry) return;

    try {
      // Unpublish track from LiveKit
      if (this.room?.localParticipant && entry.publicationSid) {
        await this.room.localParticipant.unpublishTrack(entry.publicationSid);
      }
      // Destroy stream if active
      if (entry.stream) {
        entry.stream.destroy();
      }
    } catch (error) {
      console.error(`[UserAudioForwarder] Error stopping forward for ${userId}:`, error);
    }

    this.discordStreams.delete(userId);
    console.log(`[UserAudioForwarder] Stopped forwarding Discord user ${userId}`);
  }

  /**
   * Start forwarding LiveKit participant audio to Discord
   */
  private async startForwardingToDiscord(participantId: string, track: RemoteAudioTrack): Promise<void> {
    if (this.livekitSubscriptions.has(participantId)) {
      return;
    }

    console.log(`[UserAudioForwarder] Starting forward from LiveKit participant ${participantId}`);

    // Create audio stream from LiveKit track
    const audioStream = new AudioStream(track, {
      sampleRate: SAMPLE_RATE,
      numChannels: CHANNELS,
    });

    const abortController = new AbortController();

    this.livekitSubscriptions.set(participantId, {
      track,
      audioStream,
      abortController,
    });

    // Process frames and write to mixer
    this.processLiveKitFrames(participantId, audioStream, abortController.signal);
  }

  /**
   * Process LiveKit audio frames and write to Discord mixer
   */
  private async processLiveKitFrames(
    participantId: string,
    audioStream: AudioStream,
    signal: AbortSignal
  ): Promise<void> {
    try {
      const reader = audioStream.getReader();

      while (!signal.aborted) {
        const { done, value: frame } = await reader.read();

        if (done || signal.aborted) break;

        if (frame && this.mixerStream && !this.mixerStream.destroyed) {
          // Ensure audio player is ready before writing
          this.ensurePlayback();

          // Convert Int16Array to Buffer
          const pcmBuffer = Buffer.from(
            frame.data.buffer,
            frame.data.byteOffset,
            frame.data.byteLength
          );
          this.mixerStream.write(pcmBuffer);
        }
      }

      reader.releaseLock();
    } catch (error) {
      if (!signal.aborted) {
        console.error(`[UserAudioForwarder] Error processing LiveKit frames for ${participantId}:`, error);
      }
    }
  }

  /**
   * Stop forwarding LiveKit participant audio
   */
  private stopForwardingToDiscord(participantId: string): void {
    const entry = this.livekitSubscriptions.get(participantId);
    if (!entry) return;

    entry.abortController.abort();
    this.livekitSubscriptions.delete(participantId);
    console.log(`[UserAudioForwarder] Stopped forwarding LiveKit participant ${participantId}`);
  }

  /**
   * Setup LiveKit room event handlers
   */
  private setupRoomEventHandlers(): void {
    if (!this.room) return;

    // Debug: Log all room events
    this.room.on(RoomEvent.ParticipantConnected, (participant) => {
      console.log(`[UserAudioForwarder] Participant connected: ${participant.identity}`);
    });

    this.room.on(RoomEvent.TrackPublished, (publication, participant) => {
      console.log(`[UserAudioForwarder] Track published by ${participant.identity}: ${publication.kind} (${publication.source})`);
    });

    this.room.on(RoomEvent.TrackSubscribed, (track, _publication, participant) => {
      console.log(`[UserAudioForwarder] TrackSubscribed event - participant: ${participant.identity}, track kind: ${track.kind}, isRemoteAudio: ${track instanceof RemoteAudioTrack}`);

      // Don't forward tracks we published (Discord audio echoing back)
      // The bridge publishes as 'discord-bridge', so skip those
      if (participant.identity === 'discord-bridge') {
        console.log(`[UserAudioForwarder] Skipping bridge's own track`);
        return;
      }

      if (track instanceof RemoteAudioTrack) {
        console.log(`[UserAudioForwarder] Subscribed to LiveKit audio from ${participant.identity}`);
        this.startForwardingToDiscord(participant.identity, track).catch((err) => {
          console.error(`[UserAudioForwarder] Failed to start forward for ${participant.identity}:`, err);
        });
      } else {
        console.log(`[UserAudioForwarder] Track is not RemoteAudioTrack, type: ${track.constructor.name}`);
      }
    });

    this.room.on(RoomEvent.TrackUnsubscribed, (track, _publication, participant) => {
      if (track instanceof RemoteAudioTrack) {
        this.stopForwardingToDiscord(participant.identity);
      }
    });

    this.room.on(RoomEvent.ParticipantDisconnected, (participant) => {
      this.stopForwardingToDiscord(participant.identity);
    });

    this.room.on(RoomEvent.Disconnected, (reason) => {
      console.log(`[UserAudioForwarder] LiveKit disconnected: ${reason}`);
      this.connected = false;
      this.emit('disconnected');
    });
  }

  /**
   * Disconnect and cleanup
   */
  async disconnect(): Promise<void> {
    if (!this.connected) return;

    console.log(`[UserAudioForwarder] Disconnecting for user ${this.appUserId}...`);

    // Stop all Discord → LiveKit forwarding
    for (const userId of this.discordStreams.keys()) {
      await this.stopForwardingFromDiscord(userId);
    }

    // Stop all LiveKit → Discord forwarding
    for (const participantId of this.livekitSubscriptions.keys()) {
      this.stopForwardingToDiscord(participantId);
    }

    // Stop audio player
    if (this.audioPlayer) {
      this.audioPlayer.stop();
      this.audioPlayer = null;
    }

    // Close mixer stream
    if (this.mixerStream) {
      this.mixerStream.destroy();
      this.mixerStream = null;
    }

    // Disconnect from LiveKit
    if (this.room) {
      await this.room.disconnect();
      this.room = null;
    }

    this.connected = false;
    this.emit('disconnected');
    console.log(`[UserAudioForwarder] Disconnected for user ${this.appUserId}`);
  }

  /**
   * Check if connected
   */
  isConnected(): boolean {
    return this.connected;
  }
}
