# AppMeee Voice Server

Express server that bridges Discord voice channels to WebRTC via LiveKit. Enables web app users to join Discord voice without a native Discord client.

## Architecture Overview

```mermaid
graph TB
    subgraph "Web Browser"
        WEB[AppMeee Web App]
        WEBRTC[WebRTC Client]
    end

    subgraph "Voice Server"
        EXPRESS[Express HTTP]
        WS[WebSocket Server]
        BRIDGE[Voice Bridge]
        LKSVC[LiveKit Service]
        DCSVC[Discord Voice Service]
    end

    subgraph "External Services"
        LIVEKIT[LiveKit Server<br/>WebRTC SFU]
        DISCORD[Discord API<br/>Voice Gateway]
    end

    WEB --> EXPRESS
    WEB --> WS
    WEBRTC --> LIVEKIT
    EXPRESS --> BRIDGE
    WS --> BRIDGE
    BRIDGE --> LKSVC
    BRIDGE --> DCSVC
    LKSVC --> LIVEKIT
    DCSVC --> DISCORD
```

## How It Works

```mermaid
sequenceDiagram
    participant W as Web App
    participant V as Voice Server
    participant L as LiveKit
    participant D as Discord

    W->>V: POST /api/voice/join {guildId, channelId}
    V->>D: Join voice channel (bot token)
    D-->>V: Voice connection established
    V->>L: Create room, generate token
    L-->>V: Room token
    V-->>W: {livekitToken, roomName}
    W->>L: Connect WebRTC

    Note over V: Audio Bridge Active

    D->>V: Discord audio stream
    V->>L: Forward to LiveKit
    L->>W: WebRTC audio

    W->>L: User microphone
    L->>V: WebRTC audio
    V->>D: Forward to Discord
```

## Tech Stack

| Component | Technology |
|-----------|------------|
| Framework | Express, WebSocket |
| Voice | Discord.js 14, @discordjs/voice |
| WebRTC | LiveKit Server SDK |
| Database | PostgreSQL (for bridge user tokens) |
| Build | TypeScript, tsx |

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
├── Dockerfile             # Container deployment
└── package.json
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

### REST API

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/health` | Health check with connection stats |
| GET | `/api/voice/states` | Get voice channel presence |
| POST | `/api/voice/join` | Join a voice channel |
| POST | `/api/voice/leave` | Leave current voice channel |
| POST | `/api/voice/mute` | Toggle mute state |
| POST | `/api/voice/deafen` | Toggle deafen state |

### WebSocket Events

```mermaid
graph LR
    subgraph "Server → Client"
        VSU[voice-state-update]
        SPK[speaking-update]
        CON[connection-state]
    end

    subgraph "Client → Server"
        JOIN[join-request]
        LEAVE[leave-request]
        MUTE[mute-toggle]
    end
```

| Event | Direction | Description |
|-------|-----------|-------------|
| `voice-state-update` | Server → Client | User joined/left/moved channel |
| `speaking-update` | Server → Client | User started/stopped speaking |
| `connection-state` | Server → Client | Connection status changes |
| `error` | Server → Client | Error notifications |

### Request/Response Examples

**Join Voice Channel**
```bash
POST /api/voice/join
Content-Type: application/json

{
  "guildId": "123456789",
  "channelId": "987654321",
  "userId": "user-uuid"
}

# Response
{
  "success": true,
  "livekitToken": "eyJ...",
  "roomName": "discord-voice-987654321"
}
```

**Get Voice States**
```bash
GET /api/voice/states?guildId=123456789&channelId=987654321

# Response
{
  "users": [
    {
      "id": "user-id",
      "username": "John",
      "speaking": false,
      "muted": false,
      "deafened": false
    }
  ]
}
```

## Voice Connection Modes

### Bot Relay (Default)

```mermaid
graph LR
    U1[User 1] --> LK[LiveKit]
    U2[User 2] --> LK
    LK --> VS[Voice Server]
    VS --> BOT[Discord Bot]
    BOT --> DC[Discord Channel]
```

Uses a Discord bot token to join voice channels:
- Simpler setup - one bot for all users
- Works for any Discord server the bot is in
- All users share the same bot connection
- Users appear as "AppMeee Bot" in Discord

### User Token (Advanced)

```mermaid
graph LR
    U1[User 1] --> LK[LiveKit]
    LK --> VS[Voice Server]
    VS --> UT1[User 1 Token]
    UT1 --> DC[Discord Channel]
```

Uses per-user Discord tokens from Matrix bridge database:
- Requires mautrix-discord bridge configured
- User appears as themselves in voice
- Separate audio streams per user
- More native experience

## Audio Pipeline

```mermaid
graph TB
    subgraph "Inbound (Discord → Browser)"
        D_IN[Discord Voice] --> OPUS_D[Opus Decode]
        OPUS_D --> MIX[Audio Mixer]
        MIX --> OPUS_E[Opus Encode]
        OPUS_E --> LK_OUT[LiveKit Stream]
    end

    subgraph "Outbound (Browser → Discord)"
        LK_IN[LiveKit Stream] --> OPUS_D2[Opus Decode]
        OPUS_D2 --> OPUS_E2[Opus Encode]
        OPUS_E2 --> D_OUT[Discord Voice]
    end
```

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

## LiveKit Setup

### Self-Hosted

1. Deploy LiveKit server using Docker:
   ```bash
   docker run -d \
     -p 7880:7880 \
     -p 7881:7881 \
     -p 7882:7882/udp \
     -e LIVEKIT_KEYS="devkey: secret" \
     livekit/livekit-server
   ```

2. Configure environment:
   ```bash
   LIVEKIT_API_KEY=devkey
   LIVEKIT_API_SECRET=secret
   LIVEKIT_SERVER_URL=ws://localhost:7880
   ```

### LiveKit Cloud

1. Create account at [livekit.io](https://livekit.io)
2. Create a new project
3. Copy API credentials from dashboard
4. Configure environment variables

### Network Requirements

- **UDP 50000-60000**: WebRTC media ports
- **TCP 7880**: LiveKit API
- **TCP 7881**: LiveKit WebSocket

## Deployment

### Docker

```bash
docker build -t appmeee-voice-server .
docker run -p 4000:4000 --env-file .env appmeee-voice-server
```

### Docker Compose

```yaml
version: '3.8'
services:
  voice-server:
    build: .
    ports:
      - "4000:4000"
    environment:
      - DISCORD_BOT_TOKEN=${DISCORD_BOT_TOKEN}
      - LIVEKIT_API_KEY=${LIVEKIT_API_KEY}
      - LIVEKIT_API_SECRET=${LIVEKIT_API_SECRET}
      - LIVEKIT_SERVER_URL=${LIVEKIT_SERVER_URL}
```

### With Main Stack

The voice server is started automatically with:

```bash
pnpm dev         # Development
pnpm start       # Production
```

## Discord Bot Setup

1. Create application at [discord.com/developers](https://discord.com/developers/applications)
2. Create bot and copy token
3. Enable required intents:
   - **Server Members Intent**
   - **Message Content Intent** (optional)
4. Generate invite URL with permissions:
   - Connect
   - Speak
   - Use Voice Activity
5. Invite bot to your server

## Debugging

### Common Issues

**Bot not joining voice**
- Check `DISCORD_BOT_TOKEN` is valid
- Ensure bot has `Connect` and `Speak` permissions in the channel
- Verify guild ID and channel ID are correct
- Check bot is in the server

**No audio**
- Check LiveKit server is accessible
- Verify WebRTC ports are open (UDP 50000-60000)
- Check browser microphone permissions
- Ensure Opus codecs are available

**User token mode not working**
- Ensure `BRIDGE_DATABASE_URL` is configured
- Verify mautrix-discord bridge is running
- Check user has logged in via the bridge
- Confirm tokens are not expired

### Logging

```bash
# Enable debug logging
DEBUG=voice:* pnpm dev

# View specific components
DEBUG=voice:discord pnpm dev
DEBUG=voice:livekit pnpm dev
DEBUG=voice:bridge pnpm dev
```

### Health Check

```bash
curl http://localhost:4000/health

# Response
{
  "status": "ok",
  "uptime": 3600,
  "connections": {
    "discord": 2,
    "livekit": 2
  }
}
```

## Troubleshooting

| Issue | Solution |
|-------|----------|
| Bot not joining | Verify bot token and permissions |
| No audio from Discord | Check LiveKit connection and ports |
| No audio to Discord | Verify microphone permissions in browser |
| High latency | Check network between voice server and LiveKit |
| Connection drops | Increase WebSocket timeout settings |
| User token expired | Re-authenticate via mautrix-discord bridge |
