# AppMeee Voice Server

Express server that bridges Discord voice channels to WebRTC via LiveKit. Enables web app users to join Discord voice without a native Discord client.

## Tech Stack

| Component | Technology |
|-----------|------------|
| Framework | Express, WebSocket |
| Voice | Discord.js 14, @discordjs/voice |
| WebRTC | LiveKit Server SDK |
| Database | PostgreSQL (for bridge user tokens) |

## How It Works

```
┌─────────────┐     ┌─────────────┐     ┌─────────────┐
│   Web App   │────▶│   Voice     │────▶│   Discord   │
│   (WebRTC)  │     │   Server    │     │   Voice     │
│             │◀────│   (LiveKit) │◀────│   Channel   │
└─────────────┘     └─────────────┘     └─────────────┘
```

1. Web app requests to join a Discord voice channel
2. Voice server uses Discord bot token (or user token via Matrix bridge) to join the channel
3. Audio is relayed through LiveKit WebRTC to the browser
4. User can speak via browser microphone, audio is forwarded to Discord

## Directory Structure

```
apps/voice-server/
├── src/
│   ├── index.ts           # Express server + WebSocket
│   ├── config.ts          # Environment configuration
│   ├── discord-voice.ts   # Discord.js voice client
│   ├── livekit.ts         # LiveKit service
│   ├── bridge.ts          # Voice bridge (Discord ↔ LiveKit)
│   ├── user-voice.ts      # User token voice manager
│   ├── bridge-db.ts       # Database for user tokens
│   └── types.ts           # TypeScript definitions
├── dist/                  # Compiled output
└── Dockerfile             # Container deployment
```

## Commands

```bash
pnpm dev          # Start with tsx watch
pnpm build        # Compile TypeScript
pnpm start        # Run compiled server
pnpm type-check   # TypeScript validation
pnpm lint         # ESLint
```

## API Endpoints

### REST

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/health` | Health check with stats |
| GET | `/api/voice/states` | Get voice channel presence |
| POST | `/api/voice/join` | Join a voice channel |
| POST | `/api/voice/leave` | Leave current voice channel |
| POST | `/api/voice/mute` | Toggle mute state |
| POST | `/api/voice/deafen` | Toggle deafen state |

### WebSocket Events

| Event | Direction | Description |
|-------|-----------|-------------|
| `voice-state-update` | Server → Client | User joined/left/moved |
| `speaking-update` | Server → Client | User started/stopped speaking |
| `connection-state` | Server → Client | Connection status changes |

## Environment Variables

```bash
# Required
DISCORD_BOT_TOKEN=         # Bot token for voice connections
LIVEKIT_API_KEY=           # LiveKit credentials
LIVEKIT_API_SECRET=
LIVEKIT_SERVER_URL=        # e.g., wss://livekit.example.com

# Optional
PORT=4000                  # Server port (default: 4000)
ALLOWED_ORIGINS=           # CORS origins (comma-separated)

# Bridge Database (for user token connections)
BRIDGE_DATABASE_URL=       # PostgreSQL connection string
```

## Voice Connection Modes

### Bot Relay (Default)

Uses a Discord bot token to join voice channels. All users share the same bot connection.

- Simpler setup
- Works for any Discord server the bot is in
- Audio is relayed through the bot

### User Token (Advanced)

Uses per-user Discord tokens from the Matrix bridge database. Provides a more native experience.

- Requires Matrix Discord bridge configured
- User appears as themselves in voice
- Separate audio streams per user

## Deployment

### Docker

```bash
docker build -t appmeee-voice-server .
docker run -p 4000:4000 --env-file .env appmeee-voice-server
```

### With Main Stack

The voice server is started automatically with:

```bash
pnpm dev         # Development
pnpm start       # Production
```

## LiveKit Setup

1. Deploy LiveKit server or use LiveKit Cloud
2. Create API credentials in LiveKit dashboard
3. Configure `LIVEKIT_*` environment variables
4. Ensure WebRTC ports are accessible (UDP 50000-60000)

## Debugging

**Bot not joining voice**
- Check `DISCORD_BOT_TOKEN` is valid
- Ensure bot has `Connect` and `Speak` permissions
- Verify guild ID and channel ID are correct

**No audio**
- Check LiveKit server is accessible
- Verify WebRTC ports are open
- Check browser microphone permissions

**User token mode not working**
- Ensure `BRIDGE_DATABASE_URL` is configured
- Verify Matrix Discord bridge is running
- Check user has logged in via the bridge
