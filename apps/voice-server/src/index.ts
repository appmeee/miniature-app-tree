import express, { type Request, type Response, type NextFunction } from 'express';
import { WebSocketServer, WebSocket } from 'ws';
import { createServer } from 'http';
import { loadConfig, validateConfig } from './config.js';
import { DiscordVoiceClient } from './discord-voice.js';
import { LiveKitService } from './livekit.js';
import { VoiceBridge } from './bridge.js';
import { UserVoiceManager } from './user-voice.js';
import { isBridgeDbConfigured, closeBridgePool, getDiscordTokenFromBridge } from './bridge-db.js';
import { fetchUserVoiceChannels, getGuildIconUrl } from './discord-api.js';
import { initializePlayDl } from './music/player.js';
import type {
  JoinVoiceRequest,
  JoinVoiceResponse,
  LeaveVoiceRequest,
  VoiceStateUpdate,
} from './types.js';

// Extended request with optional matrixUserId for user token lookup
interface ExtendedJoinRequest extends JoinVoiceRequest {
  matrixUserId?: string | null;
}

// Validate configuration before starting
const configValidation = validateConfig();
if (!configValidation.valid) {
  console.error('Missing required environment variables:');
  for (const key of configValidation.missing) {
    console.error(`  - ${key}`);
  }
  console.error('\nPlease set the required environment variables and try again.');
  console.error('See .env.example for reference.');
  process.exit(1);
}

// Load configuration
const config = loadConfig();

// Initialize services
console.log('[Server] Initializing services...');

// Initialize play-dl for YouTube music playback
initializePlayDl().catch(err => console.error('[Server] play-dl init error:', err));

const discordVoice = new DiscordVoiceClient(config.discordBotToken);
const livekit = new LiveKitService({
  apiKey: config.livekitApiKey,
  apiSecret: config.livekitApiSecret,
  serverUrl: config.livekitServerUrl,
  publicUrl: config.livekitPublicUrl,
});
const bridge = new VoiceBridge(discordVoice, livekit);

// User voice manager for direct user token connections
const userVoice = new UserVoiceManager();

// Log bridge database status
if (isBridgeDbConfigured()) {
  console.log('[Server] Bridge database configured - user token voice enabled');
} else {
  console.log('[Server] Bridge database not configured - using bot relay only');
}

// Create Express app
const app = express();
app.use(express.json());

// CORS middleware
app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin && config.allowedOrigins.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    res.setHeader('Access-Control-Allow-Credentials', 'true');
  }

  if (req.method === 'OPTIONS') {
    return res.sendStatus(200);
  }
  next();
});

// Health check
app.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    discord: discordVoice.ready,
    bridgeDbConfigured: isBridgeDbConfigured(),
    stats: {
      ...bridge.getStats(),
      ...userVoice.getStats(),
    },
  });
});

// Get user's Discord guilds and voice channels using their token
// No bot required - uses the user's own Discord token from mautrix bridge
app.get('/api/voice/user/guilds', async (req, res) => {
  const { matrixUserId } = req.query;

  if (!matrixUserId || typeof matrixUserId !== 'string') {
    return res.status(400).json({ error: 'matrixUserId query parameter required' });
  }

  if (!isBridgeDbConfigured()) {
    return res.status(503).json({
      error: 'Bridge database not configured',
      message: 'User token lookup is not available',
    });
  }

  try {
    // Get user's Discord token from bridge
    const token = await getDiscordTokenFromBridge(matrixUserId);

    if (!token) {
      return res.status(404).json({
        error: 'No Discord token found',
        message: 'User must login to Discord through the mautrix bridge first',
      });
    }

    // Fetch user's guilds and voice channels
    console.log(`[API] Fetching voice channels for ${matrixUserId}`);
    const guilds = await fetchUserVoiceChannels(token);

    // Transform to include icon URLs
    const result = guilds.map((guild) => ({
      id: guild.id,
      name: guild.name,
      icon: getGuildIconUrl(guild.id, guild.icon),
      voiceChannels: guild.voiceChannels,
    }));

    console.log(`[API] Returning ${result.length} guilds for ${matrixUserId}`);
    return res.json({
      success: true,
      guilds: result,
    });
  } catch (error) {
    console.error('[API] Error fetching user guilds:', error);
    return res.status(500).json({
      error: 'Failed to fetch guilds',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

// Get voice states using user's Discord client (real-time participant data)
// No bot required - uses the user's own Discord connection
app.get('/api/voice/user/states', async (req, res) => {
  const { userId, matrixUserId } = req.query;

  if (!userId || typeof userId !== 'string') {
    return res.status(400).json({ error: 'userId query parameter required' });
  }

  if (!matrixUserId || typeof matrixUserId !== 'string') {
    return res.status(400).json({ error: 'matrixUserId query parameter required' });
  }

  if (!isBridgeDbConfigured()) {
    return res.status(503).json({
      success: false,
      error: 'Bridge database not configured',
      message: 'User token lookup is not available',
    });
  }

  try {
    // Initialize client if needed (creates Gateway connection to receive voice state events)
    const initResult = await userVoice.initializeClient(userId, matrixUserId);

    if (!initResult.success) {
      return res.status(404).json({
        success: false,
        error: initResult.error || 'Failed to initialize Discord client',
        voiceStates: [],
      });
    }

    // Get voice states from the user's client
    const voiceStates = userVoice.getVoiceStates(userId);

    console.log(`[API] Returning ${voiceStates.length} guild voice states for ${userId}`);

    return res.json({
      success: true,
      voiceStates,
      fetchedAt: new Date().toISOString(),
    });
  } catch (error) {
    console.error('[API] Error getting user voice states:', error);
    return res.status(500).json({
      success: false,
      error: 'Failed to fetch voice states',
      message: error instanceof Error ? error.message : 'Unknown error',
      voiceStates: [],
    });
  }
});

// Get all voice states across all guilds (bot-based)
// This endpoint is called by the web app to get voice channel presence
app.get('/api/voice/states', async (req, res) => {
  const { guildId } = req.query;

  if (!discordVoice.ready) {
    return res.status(503).json({ error: 'Discord bot is not ready' });
  }

  try {
    const guilds = await discordVoice.getGuilds();
    const voiceStates: Array<{
      guildId: string;
      guildName: string;
      guildIcon: string | null;
      channels: Array<{
        id: string;
        name: string;
        participants: Array<{
          id: string;
          name: string;
          avatar: string | null;
          source: 'discord' | 'appmeee';
          speaking: boolean;
          muted: boolean;
          deafened: boolean;
        }>;
      }>;
    }> = [];

    for (const guild of guilds) {
      // If guildId filter provided, skip non-matching guilds
      if (guildId && guild.id !== guildId) continue;

      const guildVoiceState = {
        guildId: guild.id,
        guildName: guild.name,
        guildIcon: guild.iconURL(),
        channels: [] as Array<{
          id: string;
          name: string;
          participants: Array<{
            id: string;
            name: string;
            avatar: string | null;
            source: 'discord' | 'appmeee';
            speaking: boolean;
            muted: boolean;
            deafened: boolean;
          }>;
        }>,
      };

      // Get all voice channels in this guild
      const channels = guild.channels.cache.filter(
        (ch) => ch.isVoiceBased() && !ch.isThread()
      );

      for (const [channelId, channel] of channels) {
        if (!channel.isVoiceBased()) continue;

        const participants: Array<{
          id: string;
          name: string;
          avatar: string | null;
          source: 'discord' | 'appmeee';
          speaking: boolean;
          muted: boolean;
          deafened: boolean;
        }> = [];

        // Get Discord participants
        if ('members' in channel) {
          for (const [memberId, member] of channel.members) {
            if (member.user.bot) continue;
            participants.push({
              id: memberId,
              name: member.displayName,
              avatar: member.user.displayAvatarURL(),
              source: 'discord',
              speaking: false,
              muted: member.voice.selfMute ?? false,
              deafened: member.voice.selfDeaf ?? false,
            });
          }
        }

        // Add AppMeee participants from bridge sessions
        const sessions = bridge.getChannelSessions(guild.id, channelId);
        for (const session of sessions) {
          participants.push({
            id: session.userId,
            name: `User ${session.userId.slice(0, 8)}`,
            avatar: null,
            source: 'appmeee',
            speaking: false,
            muted: session.muted,
            deafened: session.deafened,
          });
        }

        // Include all voice channels so users can join empty ones
        guildVoiceState.channels.push({
          id: channelId,
          name: channel.name,
          participants,
        });
      }

      voiceStates.push(guildVoiceState);
    }

    res.json({
      voiceStates,
      fetchedAt: new Date().toISOString(),
    });
  } catch (error) {
    console.error('[API] Error getting voice states:', error);
    res.status(500).json({ error: 'Failed to get voice states' });
  }
});

// Get voice channel state
app.get('/api/voice/channel/:guildId/:channelId', async (req, res) => {
  const { guildId, channelId } = req.params;

  try {
    const state = await discordVoice.getChannelState(guildId, channelId);
    if (!state) {
      return res.status(404).json({ error: 'Channel not found' });
    }

    // Add AppMeee participants
    const sessions = bridge.getChannelSessions(guildId, channelId);
    for (const session of sessions) {
      // In a real implementation, you'd look up user details
      state.participants.push({
        id: session.userId,
        name: `User ${session.userId.slice(0, 8)}`,
        avatar: null,
        source: 'appmeee',
        speaking: false,
        muted: session.muted,
        deafened: session.deafened,
      });
    }

    res.json(state);
  } catch (error) {
    console.error('[API] Error getting channel state:', error);
    res.status(500).json({ error: 'Failed to get channel state' });
  }
});

// Join voice channel
app.post('/api/voice/join', async (req, res) => {
  const body = req.body as ExtendedJoinRequest;

  if (!body.userId || !body.guildId || !body.channelId) {
    return res.status(400).json({
      success: false,
      error: 'Missing required fields: userId, guildId, channelId',
    } satisfies JoinVoiceResponse);
  }

  try {
    // Log join request details for debugging
    console.log(`[API] Join request:`, {
      userId: body.userId,
      guildId: body.guildId,
      channelId: body.channelId,
      matrixUserId: body.matrixUserId || '(not provided)',
      bridgeDbConfigured: isBridgeDbConfigured(),
    });

    // Try user token connection first if Matrix MXID is provided
    if (body.matrixUserId && isBridgeDbConfigured()) {
      console.log(`[API] ========== USER TOKEN JOIN ATTEMPT ==========`);
      console.log(`[API] User ID: ${body.userId}`);
      console.log(`[API] Matrix MXID: ${body.matrixUserId}`);
      console.log(`[API] Guild ID: ${body.guildId}`);
      console.log(`[API] Channel ID: ${body.channelId}`);
      console.log(`[API] Bridge DB URL configured: ${isBridgeDbConfigured()}`);

      // Create LiveKit room FIRST so we can pass config to joinAsUser for audio bridging
      const roomName = await livekit.getOrCreateRoom(body.guildId, body.channelId);

      // Generate bridge token for server-side audio forwarder
      // This allows the forwarder to publish Discord audio and subscribe to browser audio
      const bridgeToken = await livekit.generateBridgeToken(roomName);

      // Generate user token for browser client
      const userToken = await livekit.generateToken(
        roomName,
        body.userId,
        `User ${body.userId.slice(0, 8)}`
      );

      console.log(`[API] LiveKit room created: ${roomName}`);

      const userResult = await userVoice.joinAsUser(
        body.userId,
        body.matrixUserId,
        body.guildId,
        body.channelId,
        {
          // Pass LiveKit config for audio bridging
          roomName,
          livekitUrl: livekit.getServerUrl(),
          livekitToken: bridgeToken,
        }
      );

      console.log(`[API] User token result:`, JSON.stringify(userResult, null, 2));

      if (userResult.success) {
        console.log(`[API] ✅ User ${body.userId} connected as themselves with audio bridge!`);

        return res.json({
          success: true,
          sessionId: `user-${body.userId}-${Date.now()}`,
          livekit: {
            serverUrl: livekit.getServerUrl(),
            token: userToken, // Browser gets user token, not bridge token
            roomName,
          },
          connectionType: 'user',
        } satisfies JoinVoiceResponse & { connectionType: string });
      }

      // TESTING: Disable bot fallback to debug user token issues
      console.log(`[API] ❌ User token connection failed!`);
      console.log(`[API] Error: ${userResult.error || 'no token available'}`);
      console.log(`[API] ⚠️ Bot fallback is DISABLED for testing`);

      return res.status(400).json({
        success: false,
        error: `User token connection failed: ${userResult.error || 'no token available'}. Bot fallback disabled for testing.`,
      } satisfies JoinVoiceResponse);

      // Original bot fallback (commented out for testing):
      // console.log(`[API] User token connection failed (${userResult.error || 'no token'}), falling back to bot relay`);
    } else {
      console.log(`[API] ⚠️ Skipping user token attempt:`);
      console.log(`[API]   - matrixUserId provided: ${!!body.matrixUserId}`);
      console.log(`[API]   - bridgeDb configured: ${isBridgeDbConfigured()}`);
      if (!body.matrixUserId) {
        console.log(`[API]   - No Matrix MXID in request`);
      }
      if (!isBridgeDbConfigured()) {
        console.log(`[API]   - MAUTRIX_DISCORD_DATABASE_URL not set`);
      }
    }

    // Bot relay fallback (only reached if no matrixUserId or no bridgeDb)
    console.log(`[API] Using bot relay (no user token path available)`);

    if (!discordVoice.ready) {
      return res.status(503).json({
        success: false,
        error: 'Discord bot is not ready. Please try again in a moment.',
      } satisfies JoinVoiceResponse);
    }

    const result = await bridge.createSession(
      body.userId,
      `User ${body.userId.slice(0, 8)}`, // TODO: Look up actual user name
      body.guildId,
      body.channelId
    );

    res.json({
      success: true,
      sessionId: result.session.sessionId,
      livekit: result.livekit,
      connectionType: 'bot',
    } satisfies JoinVoiceResponse & { connectionType: string });
  } catch (error) {
    console.error('[API] Error joining voice:', error);
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Failed to join voice channel',
    } satisfies JoinVoiceResponse);
  }
});

// Leave voice channel
app.post('/api/voice/leave', async (req, res) => {
  const body = req.body as LeaveVoiceRequest & { userId?: string };

  if (!body.sessionId && !body.userId) {
    return res.status(400).json({ error: 'Missing sessionId or userId' });
  }

  try {
    // Check if this is a user token connection
    if (body.userId && userVoice.isUserConnected(body.userId)) {
      await userVoice.disconnect(body.userId);
      return res.json({ success: true, connectionType: 'user' });
    }

    // Bot relay session
    if (body.sessionId) {
      await bridge.destroySession(body.sessionId);
      return res.json({ success: true, connectionType: 'bot' });
    }

    res.json({ success: true });
  } catch (error) {
    console.error('[API] Error leaving voice:', error);
    res.status(500).json({ error: 'Failed to leave voice channel' });
  }
});

// Update session state (mute/deafen)
app.post('/api/voice/session/:sessionId/state', (req, res) => {
  const { sessionId } = req.params;
  const { muted, deafened } = req.body as { muted?: boolean; deafened?: boolean };

  const session = bridge.getSession(sessionId);
  if (!session) {
    return res.status(404).json({ error: 'Session not found' });
  }

  bridge.updateSessionState(sessionId, { muted, deafened });
  res.json({ success: true });
});

// Get user's active sessions
app.get('/api/voice/user/:userId/sessions', (req, res) => {
  const { userId } = req.params;
  const sessions = bridge.getUserSessions(userId);
  res.json({ sessions });
});

// Debug: Get all active sessions (admin endpoint)
app.get('/api/voice/sessions', (_req, res) => {
  const stats = {
    ...bridge.getStats(),
    ...userVoice.getStats(),
  };

  // Get all sessions from bridge
  const allSessions = bridge.getAllSessions();

  res.json({
    stats,
    sessions: allSessions.map((s) => ({
      sessionId: s.sessionId,
      userId: s.userId,
      guildId: s.guildId,
      channelId: s.channelId,
      createdAt: s.createdAt,
      muted: s.muted,
      deafened: s.deafened,
    })),
  });
});

// Debug: Force destroy a session (admin endpoint)
app.delete('/api/voice/sessions/:sessionId', async (req, res) => {
  const { sessionId } = req.params;

  try {
    await bridge.destroySession(sessionId);
    res.json({ success: true, message: `Session ${sessionId} destroyed` });
  } catch (error) {
    console.error('[API] Error destroying session:', error);
    res.status(500).json({ error: 'Failed to destroy session' });
  }
});

// Debug: Force clear all sessions (admin endpoint)
app.delete('/api/voice/sessions', async (_req, res) => {
  try {
    await bridge.cleanup();
    await userVoice.cleanup();
    res.json({ success: true, message: 'All sessions cleared' });
  } catch (error) {
    console.error('[API] Error clearing sessions:', error);
    res.status(500).json({ error: 'Failed to clear sessions' });
  }
});

// Debug: Test token lookup (admin endpoint)
app.get('/api/voice/debug/token-lookup/:mxid', async (req, res) => {
  const { mxid } = req.params;
  const decodedMxid = decodeURIComponent(mxid);

  console.log(`[Debug] Token lookup for MXID: ${decodedMxid}`);

  if (!isBridgeDbConfigured()) {
    return res.json({
      mxid: decodedMxid,
      bridgeDbConfigured: false,
      error: 'Bridge DB not configured',
    });
  }

  try {
    const { getDiscordTokenFromBridge, getDiscordUserIdFromBridge } = await import('./bridge-db.js');
    const token = await getDiscordTokenFromBridge(decodedMxid);
    const discordId = await getDiscordUserIdFromBridge(decodedMxid);

    return res.json({
      mxid: decodedMxid,
      bridgeDbConfigured: true,
      hasToken: !!token,
      tokenLength: token?.length || 0,
      discordId: discordId || null,
    });
  } catch (error) {
    return res.json({
      mxid: decodedMxid,
      bridgeDbConfigured: true,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

// Error handler
app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error('[API] Unhandled error:', err);
  res.status(500).json({ error: 'Internal server error' });
});

// Create HTTP server
const server = createServer(app);

// Create WebSocket server for real-time updates
const wss = new WebSocketServer({ server, path: '/ws' });

// Track WebSocket connections
const wsConnections: Set<WebSocket> = new Set();

wss.on('connection', (ws) => {
  console.log('[WebSocket] Client connected');
  wsConnections.add(ws);

  ws.on('close', () => {
    console.log('[WebSocket] Client disconnected');
    wsConnections.delete(ws);
  });

  ws.on('error', (error) => {
    console.error('[WebSocket] Error:', error);
    wsConnections.delete(ws);
  });

  // Send initial state
  ws.send(JSON.stringify({
    type: 'connected',
    stats: bridge.getStats(),
  }));
});

// Broadcast voice state updates to WebSocket clients
function broadcast(update: VoiceStateUpdate): void {
  const message = JSON.stringify(update);
  for (const ws of wsConnections) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(message);
    }
  }
}

// Subscribe to bridge events
bridge.on('participantUpdated', (guildId, channelId, participant) => {
  broadcast({
    type: 'participant_updated',
    guildId,
    channelId,
    participant,
  });
});

bridge.on('sessionCreated', (session) => {
  broadcast({
    type: 'participant_joined',
    guildId: session.guildId,
    channelId: session.channelId,
    participant: {
      id: session.userId,
      name: `User ${session.userId.slice(0, 8)}`,
      avatar: null,
      source: 'appmeee',
      speaking: false,
      muted: session.muted,
      deafened: session.deafened,
    },
  });
});

bridge.on('sessionDestroyed', (sessionId) => {
  // Note: We'd need to track session details to broadcast proper leave event
  console.log(`[WebSocket] Session ${sessionId} destroyed`);
});

// Handle graceful shutdown
async function shutdown(): Promise<void> {
  console.log('\n[Server] Shutting down...');

  // Close WebSocket connections
  for (const ws of wsConnections) {
    ws.close();
  }
  wsConnections.clear();

  // Cleanup user voice connections
  await userVoice.cleanup();

  // Cleanup bridge
  await bridge.cleanup();

  // Close bridge database pool
  await closeBridgePool();

  // Destroy Discord client
  await discordVoice.destroy();

  // Close HTTP server
  server.close();

  console.log('[Server] Shutdown complete');
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

// Start server
server.listen(config.port, () => {
  console.log(`[Server] Voice relay server listening on port ${config.port}`);
  console.log(`[Server] WebSocket available at ws://localhost:${config.port}/ws`);
});

// Wait for Discord to be ready
discordVoice.on('ready', () => {
  console.log('[Server] Discord bot is ready');
});

discordVoice.on('error', (error) => {
  console.error('[Server] Discord bot error:', error);
});
