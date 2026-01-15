import express, { type Request, type Response, type NextFunction } from 'express';
import { WebSocketServer, WebSocket } from 'ws';
import { createServer } from 'http';
import { loadConfig, validateConfig } from './config.js';
import { DiscordVoiceClient } from './discord-voice.js';
import { LiveKitService } from './livekit.js';
import { VoiceBridge } from './bridge.js';
import type {
  JoinVoiceRequest,
  JoinVoiceResponse,
  LeaveVoiceRequest,
  VoiceStateUpdate,
} from './types.js';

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

const discordVoice = new DiscordVoiceClient(config.discordBotToken);
const livekit = new LiveKitService({
  apiKey: config.livekitApiKey,
  apiSecret: config.livekitApiSecret,
  serverUrl: config.livekitServerUrl,
});
const bridge = new VoiceBridge(discordVoice, livekit);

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
    stats: bridge.getStats(),
  });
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
  const body = req.body as JoinVoiceRequest;

  if (!body.userId || !body.guildId || !body.channelId) {
    return res.status(400).json({
      success: false,
      error: 'Missing required fields: userId, guildId, channelId',
    } satisfies JoinVoiceResponse);
  }

  try {
    // Wait for Discord bot to be ready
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
    } satisfies JoinVoiceResponse);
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
  const body = req.body as LeaveVoiceRequest;

  if (!body.sessionId) {
    return res.status(400).json({ error: 'Missing sessionId' });
  }

  try {
    await bridge.destroySession(body.sessionId);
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

  // Cleanup bridge
  await bridge.cleanup();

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
