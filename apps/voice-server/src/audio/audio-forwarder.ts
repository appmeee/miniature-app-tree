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
import { PassThrough } from 'stream';
import pkg from '@discordjs/opus';
const { OpusEncoder } = pkg;
type OpusEncoderType = InstanceType<typeof OpusEncoder>;
import type { AudioReceiveStream } from '@discordjs/voice';
import type { DiscordVoiceClient } from '../discord-voice.js';
import { EventEmitter } from 'events';

// Discord sends 48kHz stereo Opus at 20ms frames
const DISCORD_SAMPLE_RATE = 48000;
const DISCORD_CHANNELS = 2;
const DISCORD_FRAME_SIZE = 960; // 20ms at 48kHz

export interface AudioForwarderEvents {
  discordUserStarted: (userId: string) => void;
  discordUserStopped: (userId: string) => void;
  livekitParticipantJoined: (participantId: string) => void;
  livekitParticipantLeft: (participantId: string) => void;
  error: (error: Error) => void;
}

export interface AudioForwarderConfig {
  roomName: string;
  livekitUrl: string;
  livekitToken: string;
}

interface DiscordStreamEntry {
  stream: AudioReceiveStream;
  decoder: OpusEncoderType;
  source: AudioSource;
  track: LocalAudioTrack;
  publicationSid?: string;
}

interface LiveKitSubscriptionEntry {
  track: RemoteAudioTrack;
  encoder: OpusEncoderType;
  audioStream: AudioStream;
  pcmPassThrough: PassThrough;
  abortController: AbortController;
}

/**
 * AudioForwarder handles bidirectional audio streaming between
 * Discord voice channels and LiveKit rooms.
 *
 * Discord → LiveKit: Subscribes to Discord user audio, decodes Opus,
 *                    publishes as LiveKit audio track
 *
 * LiveKit → Discord: Subscribes to LiveKit participants, encodes to Opus,
 *                    plays through Discord audio player
 */
export class AudioForwarder extends EventEmitter {
  private config: AudioForwarderConfig;
  private discordVoice: DiscordVoiceClient;
  private guildId: string;
  private channelId: string;

  private room: Room | null = null;
  private connected = false;

  // Discord → LiveKit forwarding
  private discordStreams: Map<string, DiscordStreamEntry> = new Map();

  // LiveKit → Discord forwarding
  private livekitSubscriptions: Map<string, LiveKitSubscriptionEntry> = new Map();

  constructor(
    config: AudioForwarderConfig,
    discordVoice: DiscordVoiceClient,
    guildId: string,
    channelId: string
  ) {
    super();
    this.config = config;
    this.discordVoice = discordVoice;
    this.guildId = guildId;
    this.channelId = channelId;
  }

  /**
   * Connect to LiveKit room as a bridge participant
   */
  async connect(): Promise<void> {
    if (this.connected) return;

    this.room = new Room();
    this.setupRoomEventHandlers();

    try {
      await this.room.connect(this.config.livekitUrl, this.config.livekitToken, {
        autoSubscribe: true,
        dynacast: true,
      });

      this.connected = true;
      console.log(`[AudioForwarder] Connected to LiveKit room: ${this.config.roomName}`);
    } catch (error) {
      console.error('[AudioForwarder] Failed to connect to LiveKit:', error);
      throw error;
    }
  }

  /**
   * Disconnect from LiveKit room and cleanup all streams
   */
  async disconnect(): Promise<void> {
    if (!this.connected) return;

    // Stop all Discord → LiveKit forwarding
    for (const userId of this.discordStreams.keys()) {
      await this.stopForwardingFromDiscord(userId);
    }

    // Stop all LiveKit → Discord forwarding
    for (const participantId of this.livekitSubscriptions.keys()) {
      this.stopForwardingToDiscord(participantId);
    }

    // Disconnect from room
    if (this.room) {
      await this.room.disconnect();
      this.room = null;
    }

    this.connected = false;
    console.log('[AudioForwarder] Disconnected from LiveKit');
  }

  /**
   * Start forwarding a Discord user's audio to LiveKit
   */
  async startForwardingFromDiscord(userId: string): Promise<void> {
    if (this.discordStreams.has(userId)) {
      console.log(`[AudioForwarder] Already forwarding Discord user ${userId}`);
      return;
    }

    const stream = this.discordVoice.subscribeToUser(this.guildId, this.channelId, userId);
    if (!stream) {
      console.warn(`[AudioForwarder] Could not subscribe to Discord user ${userId}`);
      return;
    }

    // OpusEncoder can both encode and decode
    const decoder = new OpusEncoder(DISCORD_SAMPLE_RATE, DISCORD_CHANNELS);
    const source = new AudioSource(DISCORD_SAMPLE_RATE, DISCORD_CHANNELS);
    const track = LocalAudioTrack.createAudioTrack(`discord-${userId}`, source);

    const entry: DiscordStreamEntry = { stream, decoder, source, track };

    // Publish track to LiveKit room
    if (this.room && this.room.localParticipant) {
      // Create TrackPublishOptions with source type
      const publishOptions = new TrackPublishOptions({
        source: TrackSource.SOURCE_MICROPHONE,
      });

      try {
        const publication = await this.room.localParticipant.publishTrack(track, publishOptions);
        entry.publicationSid = publication.sid;
      } catch (error) {
        console.error(`[AudioForwarder] Failed to publish track for ${userId}:`, error);
        stream.destroy();
        return;
      }
    }

    // Handle incoming Opus packets from Discord
    stream.on('data', (chunk: Buffer) => {
      try {
        // Decode Opus to PCM using the same OpusEncoder class
        const pcm = decoder.decode(chunk);
        if (pcm && pcm.length > 0) {
          // Create AudioFrame from PCM data
          // PCM data is int16 samples
          const samples = new Int16Array(
            pcm.buffer,
            pcm.byteOffset,
            pcm.length / 2
          );

          const frame = new AudioFrame(
            samples,
            DISCORD_SAMPLE_RATE,
            DISCORD_CHANNELS,
            DISCORD_FRAME_SIZE
          );

          // Forward to LiveKit
          source.captureFrame(frame);
        }
      } catch (error) {
        console.error(`[AudioForwarder] Error processing audio from ${userId}:`, error);
      }
    });

    stream.on('end', () => {
      console.log(`[AudioForwarder] Discord stream ended for ${userId}`);
      this.stopForwardingFromDiscord(userId).catch(console.error);
    });

    stream.on('error', (error: Error) => {
      console.error(`[AudioForwarder] Discord stream error for ${userId}:`, error);
      this.emit('error', error);
    });

    this.discordStreams.set(userId, entry);
    this.emit('discordUserStarted', userId);
    console.log(`[AudioForwarder] Started forwarding Discord user ${userId} to LiveKit`);
  }

  /**
   * Stop forwarding a Discord user's audio
   */
  async stopForwardingFromDiscord(userId: string): Promise<void> {
    const entry = this.discordStreams.get(userId);
    if (!entry) return;

    try {
      // Unpublish from LiveKit
      if (this.room?.localParticipant && entry.publicationSid) {
        await this.room.localParticipant.unpublishTrack(entry.publicationSid);
      }

      // Cleanup resources
      entry.stream.destroy();
    } catch (error) {
      console.error(`[AudioForwarder] Error stopping Discord forward for ${userId}:`, error);
    }

    this.discordStreams.delete(userId);
    this.emit('discordUserStopped', userId);
    console.log(`[AudioForwarder] Stopped forwarding Discord user ${userId}`);
  }

  /**
   * Start forwarding a LiveKit participant's audio to Discord
   * Creates an AudioStream to receive audio frames from LiveKit,
   * then pipes them as PCM to Discord's audio player
   */
  async startForwardingToDiscord(participantId: string, track: RemoteAudioTrack): Promise<void> {
    if (this.livekitSubscriptions.has(participantId)) {
      console.log(`[AudioForwarder] Already forwarding LiveKit participant ${participantId}`);
      return;
    }

    const encoder = new OpusEncoder(DISCORD_SAMPLE_RATE, DISCORD_CHANNELS);

    // Create an AudioStream to receive audio frames from the remote track
    const audioStream = new AudioStream(track, {
      sampleRate: DISCORD_SAMPLE_RATE,
      numChannels: DISCORD_CHANNELS,
    });

    // Create a PassThrough stream to pipe PCM to Discord
    const pcmPassThrough = new PassThrough();

    // AbortController to stop the async iteration
    const abortController = new AbortController();

    // Store the entry before starting the async loop
    this.livekitSubscriptions.set(participantId, {
      track,
      encoder,
      audioStream,
      pcmPassThrough,
      abortController,
    });

    // Start playing the PCM stream to Discord
    this.discordVoice.playPcmStream(this.guildId, this.channelId, pcmPassThrough);

    // Start async iteration over audio frames
    this.processAudioFrames(participantId, audioStream, pcmPassThrough, abortController.signal);

    this.emit('livekitParticipantJoined', participantId);
    console.log(`[AudioForwarder] Started forwarding LiveKit participant ${participantId} to Discord`);
  }

  /**
   * Process audio frames from LiveKit and write to Discord
   */
  private async processAudioFrames(
    participantId: string,
    audioStream: AudioStream,
    pcmPassThrough: PassThrough,
    signal: AbortSignal
  ): Promise<void> {
    try {
      const reader = audioStream.getReader();

      while (!signal.aborted) {
        const { done, value: frame } = await reader.read();

        if (done || signal.aborted) break;

        if (frame) {
          // Convert Int16Array to Buffer and write to stream
          const pcmBuffer = Buffer.from(frame.data.buffer, frame.data.byteOffset, frame.data.byteLength);
          pcmPassThrough.write(pcmBuffer);
        }
      }

      reader.releaseLock();
    } catch (error) {
      if (!signal.aborted) {
        console.error(`[AudioForwarder] Error processing frames for ${participantId}:`, error);
        this.emit('error', error instanceof Error ? error : new Error(String(error)));
      }
    } finally {
      pcmPassThrough.end();
    }
  }

  /**
   * Stop forwarding a LiveKit participant's audio
   */
  stopForwardingToDiscord(participantId: string): void {
    const entry = this.livekitSubscriptions.get(participantId);
    if (!entry) return;

    // Abort the async frame processing loop
    entry.abortController.abort();

    // End the PCM stream
    entry.pcmPassThrough.end();

    this.livekitSubscriptions.delete(participantId);
    this.emit('livekitParticipantLeft', participantId);
    console.log(`[AudioForwarder] Stopped forwarding LiveKit participant ${participantId}`);
  }

  /**
   * Setup LiveKit room event handlers
   */
  private setupRoomEventHandlers(): void {
    if (!this.room) return;

    this.room.on(RoomEvent.TrackSubscribed, (track, _publication, participant) => {
      if (track instanceof RemoteAudioTrack) {
        console.log(`[AudioForwarder] Subscribed to audio from ${participant.identity}`);
        this.startForwardingToDiscord(participant.identity, track).catch((err) => {
          console.error(`[AudioForwarder] Failed to start forwarding for ${participant.identity}:`, err);
        });
      }
    });

    this.room.on(RoomEvent.TrackUnsubscribed, (track, _publication, participant) => {
      if (track instanceof RemoteAudioTrack) {
        console.log(`[AudioForwarder] Unsubscribed from audio: ${participant.identity}`);
        this.stopForwardingToDiscord(participant.identity);
      }
    });

    this.room.on(RoomEvent.ParticipantDisconnected, (participant) => {
      console.log(`[AudioForwarder] Participant disconnected: ${participant.identity}`);
      this.stopForwardingToDiscord(participant.identity);
    });

    this.room.on(RoomEvent.Disconnected, (reason) => {
      console.log(`[AudioForwarder] Room disconnected: ${reason}`);
      this.connected = false;
      this.emit('error', new Error(`Room disconnected: ${reason}`));
    });
  }

  /**
   * Check if connected to LiveKit
   */
  isConnected(): boolean {
    return this.connected;
  }

  /**
   * Get stats about current forwarding state
   */
  getStats(): {
    connected: boolean;
    discordUsersForwarding: number;
    livekitParticipantsForwarding: number;
  } {
    return {
      connected: this.connected,
      discordUsersForwarding: this.discordStreams.size,
      livekitParticipantsForwarding: this.livekitSubscriptions.size,
    };
  }
}
