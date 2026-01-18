# Universal Voice Bridge Implementation Plan

## Overview
Create a pioneering universal voice relay that bridges calls across WhatsApp, Discord, and other platforms through a unified interface. Users can answer WhatsApp calls from their AppMeee inbox, join Discord voice channels, and conference across platforms - mixing Discord + WhatsApp + browser participants in a single call.

## Current State Analysis

### Existing Voice Server (`apps/voice-server/`)
- **DiscordVoiceClient** (`discord-voice.ts`): Can join voice channels, track speaking events, subscribe to user audio streams via `subscribeToUser()`
- **LiveKitService** (`livekit.ts`): Creates rooms, generates tokens, manages participants (admin only, cannot publish audio)
- **VoiceBridge** (`bridge.ts`): Orchestrates sessions, but **no actual audio forwarding implemented**

### The Gap
Audio reception exists (`subscribeToUser()` returns `AudioReceiveStream`) but:
- No forwarding to LiveKit
- No browser → Discord audio path
- No audio encoding/decoding pipeline between platforms

---

## Phase 1: Complete Discord Audio Bridge

### Goal
Finish the existing Discord ↔ Browser audio implementation

### Tasks

#### 1.1 Add LiveKit RTC SDK for Audio Publishing
```bash
cd apps/voice-server && pnpm add @livekit/rtc-node
```

The `livekit-server-sdk` is for room management only. We need `@livekit/rtc-node` to:
- Connect to LiveKit as a participant
- Publish audio tracks
- Subscribe to other participants' audio

#### 1.2 Create Audio Forwarder Class
**File:** `apps/voice-server/src/audio/audio-forwarder.ts`

```typescript
interface AudioForwarder {
  // Forward Discord user audio to LiveKit room
  startForwardingFromDiscord(userId: string, opusStream: AudioReceiveStream): void;
  stopForwardingFromDiscord(userId: string): void;

  // Forward LiveKit participant audio to Discord
  startForwardingToDiscord(participantId: string): void;
  stopForwardingToDiscord(participantId: string): void;

  // Lifecycle
  connect(): Promise<void>;
  disconnect(): Promise<void>;
}
```

#### 1.3 Create Discord Audio Source
**File:** `apps/voice-server/src/audio/discord-audio-source.ts`

Wraps Discord's Opus stream as a LiveKit-compatible audio source:
- Receives Opus packets from `AudioReceiveStream`
- Buffers and forwards to LiveKit audio track
- Handles multiple Discord users (multiplexing)

#### 1.4 Create Discord Audio Sink
**File:** `apps/voice-server/src/audio/discord-audio-sink.ts`

Receives LiveKit audio and sends to Discord:
- Subscribes to LiveKit room participants
- Decodes audio tracks
- Creates Opus stream for Discord's audio player

#### 1.5 Update Bridge to Use Audio Forwarder
**Modify:** `apps/voice-server/src/bridge.ts`

```typescript
class VoiceBridge {
  private audioForwarders: Map<string, AudioForwarder> = new Map();

  async createSession(...) {
    // Existing code...

    // NEW: Start audio forwarding
    const forwarder = new AudioForwarder(roomName, this.livekit, this.discordVoice);
    await forwarder.connect();
    this.audioForwarders.set(channelKey, forwarder);

    // Forward Discord audio to LiveKit
    this.discordVoice.on('speaking', (guildId, channelId, userId, speaking) => {
      if (speaking) {
        const stream = this.discordVoice.subscribeToUser(guildId, channelId, userId);
        forwarder.startForwardingFromDiscord(userId, stream);
      } else {
        forwarder.stopForwardingFromDiscord(userId);
      }
    });
  }
}
```

#### 1.6 Add Audio Quality Controls
- Bitrate adjustment (configurable Opus bitrate)
- Noise suppression (optional, via WebRTC)
- Echo cancellation (LiveKit handles this)

### Files to Create/Modify
- `apps/voice-server/src/audio/audio-forwarder.ts` - Main audio routing
- `apps/voice-server/src/audio/discord-audio-source.ts` - Discord → LiveKit
- `apps/voice-server/src/audio/discord-audio-sink.ts` - LiveKit → Discord
- `apps/voice-server/src/audio/index.ts` - Exports
- `apps/voice-server/src/bridge.ts` - Integration
- `apps/voice-server/package.json` - Add `@livekit/rtc-node`

### Verification
```bash
# 1. Start voice server
cd apps/voice-server && pnpm dev

# 2. Join Discord voice from AppMeee browser
# 3. Have someone speak in Discord
# 4. Verify audio heard in browser

# 5. Speak in browser
# 6. Verify audio heard in Discord
```

---

## Phase 2: Janus WebRTC Gateway + Conference Infrastructure

### Goal
Multi-protocol voice bridging with conference mixing from day one

### Why Janus?
- **AudioBridge plugin** provides conference mixing (essential for cross-platform calls)
- Handles multiple WebRTC connections
- SIP support for future PSTN integration
- Open source, battle-tested

### Tasks

#### 2.1 Docker Setup for Janus
**File:** `docker/voice/docker-compose.yml`

```yaml
services:
  janus:
    image: canyan/janus-gateway:latest
    ports:
      - "8088:8088"   # HTTP API
      - "8188:8188"   # WebSocket
      - "10000-10100:10000-10100/udp"  # RTP
    volumes:
      - ./janus/janus.jcfg:/etc/janus/janus.jcfg
      - ./janus/janus.plugin.audiobridge.jcfg:/etc/janus/janus.plugin.audiobridge.jcfg
    environment:
      - JANUS_API_SECRET=${JANUS_API_SECRET}
```

#### 2.2 Janus Configuration Files
**Files:**
- `docker/voice/janus/janus.jcfg` - Main config
- `docker/voice/janus/janus.plugin.audiobridge.jcfg` - AudioBridge plugin
- `docker/voice/janus/janus.transport.websockets.jcfg` - WebSocket transport

#### 2.3 Janus Client Library
**File:** `apps/voice-server/src/janus/client.ts`

```typescript
interface JanusClient {
  connect(): Promise<void>;
  disconnect(): Promise<void>;
  createSession(): Promise<JanusSession>;
  destroySession(sessionId: string): Promise<void>;
}
```

#### 2.4 AudioBridge Plugin Wrapper
**File:** `apps/voice-server/src/janus/audiobridge.ts`

```typescript
interface AudioBridgeRoom {
  roomId: number;
  createRoom(options: RoomOptions): Promise<void>;
  joinRoom(participantId: string): Promise<JanusHandle>;
  leaveRoom(participantId: string): Promise<void>;
  destroyRoom(): Promise<void>;
}
```

#### 2.5 Platform Adapter Interface
**File:** `apps/voice-server/src/adapters/adapter-interface.ts`

```typescript
interface IPlatformVoiceAdapter {
  readonly platform: 'discord' | 'whatsapp' | 'telegram' | 'browser';

  connect(callId: string): Promise<void>;
  disconnect(): Promise<void>;

  getAudioTrack(): MediaStreamTrack | AudioReceiveStream;
  injectAudio(track: MediaStreamTrack): void;

  onCallEvent(event: CallEvent): void;
}

type CallEvent =
  | { type: 'incoming'; callerId: string }
  | { type: 'answered' }
  | { type: 'ended'; reason: string }
  | { type: 'participant_joined'; participantId: string }
  | { type: 'participant_left'; participantId: string };
```

#### 2.6 Discord Adapter
**File:** `apps/voice-server/src/adapters/discord-adapter.ts`

Wraps existing `DiscordVoiceClient` as an `IPlatformVoiceAdapter`

#### 2.7 Conference Room Manager
**File:** `apps/voice-server/src/conference/room-manager.ts`

```typescript
interface ConferenceRoomManager {
  createRoom(roomId: string): Promise<ConferenceRoom>;
  getRoom(roomId: string): ConferenceRoom | undefined;
  destroyRoom(roomId: string): Promise<void>;

  addPlatformToRoom(roomId: string, adapter: IPlatformVoiceAdapter): Promise<void>;
  removePlatformFromRoom(roomId: string, platform: string): Promise<void>;
}
```

### Files to Create
- `docker/voice/docker-compose.yml` - Janus service
- `docker/voice/janus/janus.jcfg` - Main config
- `docker/voice/janus/janus.plugin.audiobridge.jcfg` - AudioBridge config
- `docker/voice/janus/janus.transport.websockets.jcfg` - WebSocket config
- `apps/voice-server/src/janus/client.ts` - Janus WebSocket client
- `apps/voice-server/src/janus/audiobridge.ts` - AudioBridge wrapper
- `apps/voice-server/src/janus/index.ts` - Exports
- `apps/voice-server/src/adapters/adapter-interface.ts` - Platform adapter contract
- `apps/voice-server/src/adapters/discord-adapter.ts` - Discord implementation
- `apps/voice-server/src/adapters/index.ts` - Exports
- `apps/voice-server/src/conference/room-manager.ts` - Room lifecycle

### Verification
```bash
# 1. Start Janus
docker compose -f docker/voice/docker-compose.yml up janus

# 2. Test connection
curl http://localhost:8088/janus/info

# 3. Create test room and verify echotest
# Browser connects to Janus, audio loops back
```

---

## Phase 3: WhatsApp WebRTC Interception

### Goal
Experimental WhatsApp voice bridging via WebRTC hijacking

### Architecture
```
WhatsApp Web (Puppeteer headless Chrome)
    ↓
RTCPeerConnection intercept (injected JS)
    ↓
MediaStream extraction
    ↓
Janus AudioBridge (conference mixing)
    ↓
LiveKit / Browser WebRTC
```

### Tasks

#### 3.1 WhatsApp Session Manager
**File:** `apps/voice-server/src/whatsapp/session-manager.ts`

- Persist WhatsApp Web session (QR code login once)
- Monitor session health
- Auto-reconnect on disconnect

#### 3.2 Browser Controller
**File:** `apps/voice-server/src/whatsapp/browser-controller.ts`

```typescript
interface WhatsAppBrowserController {
  launch(): Promise<void>;
  isLoggedIn(): boolean;
  waitForLogin(): Promise<void>; // QR code flow
  close(): Promise<void>;

  onCall(callback: (event: CallEvent) => void): void;
  answerCall(callId: string): Promise<void>;
  endCall(callId: string): Promise<void>;
}
```

Uses Puppeteer to:
- Launch headless Chromium with WhatsApp Web
- Inject RTCPeerConnection interceptor
- Monitor for call events

#### 3.3 WebRTC Interceptor Script
**File:** `apps/voice-server/src/whatsapp/webrtc-interceptor.js`

```javascript
// Injected into WhatsApp Web page
(function() {
  const originalRTCPeerConnection = window.RTCPeerConnection;

  window.RTCPeerConnection = function(...args) {
    const pc = new originalRTCPeerConnection(...args);

    // Intercept incoming audio tracks
    pc.addEventListener('track', (event) => {
      if (event.track.kind === 'audio') {
        window.__appmeee_onAudioTrack?.(event.streams[0], event.track);
      }
    });

    // Track connection state
    pc.addEventListener('connectionstatechange', () => {
      window.__appmeee_onConnectionState?.(pc.connectionState);
    });

    return pc;
  };

  // Preserve prototype chain
  window.RTCPeerConnection.prototype = originalRTCPeerConnection.prototype;
})();
```

#### 3.4 WhatsApp Voice Adapter
**File:** `apps/voice-server/src/adapters/whatsapp-voice.ts`

Implements `IPlatformVoiceAdapter`:
- Uses `WhatsAppBrowserController` for call lifecycle
- Forwards intercepted audio to Janus
- Injects mixed audio back to WhatsApp

#### 3.5 API Routes
**Files:**
- `apps/web/app/api/integrations/whatsapp/voice/route.ts` - Answer/initiate calls
- `apps/web/app/api/integrations/whatsapp/voice/[callId]/route.ts` - End call

#### 3.6 Call Notification UI
**File:** `apps/web/components/whatsapp/call-notification.tsx`

- Incoming call notification
- Accept/decline buttons
- Call status indicator

### Dependencies to Add
```bash
cd apps/voice-server
pnpm add puppeteer puppeteer-extra puppeteer-extra-plugin-stealth
```

### Files to Create
- `apps/voice-server/src/whatsapp/session-manager.ts`
- `apps/voice-server/src/whatsapp/browser-controller.ts`
- `apps/voice-server/src/whatsapp/webrtc-interceptor.js`
- `apps/voice-server/src/whatsapp/index.ts`
- `apps/voice-server/src/adapters/whatsapp-voice.ts`
- `apps/web/app/api/integrations/whatsapp/voice/route.ts`
- `apps/web/components/whatsapp/call-notification.tsx`

### Risks & Mitigations
| Risk | Mitigation |
|------|------------|
| WhatsApp Web updates break interception | Version monitoring, abstracted interception layer |
| Session invalidation | Robust persistence, auto-reconnect, user notification |
| Audio quality (double WebRTC hop) | Optimize Janus config, use Opus passthrough |
| Platform detection | Rate limiting, human-like patterns |

---

## Phase 4: Unified Voice UI

### Goal
Seamless cross-platform calling experience

### Tasks

#### 4.1 Unified Call Panel
**File:** `apps/web/components/voice/unified-call-panel.tsx`

- Shows all active voice sessions
- Per-platform audio levels
- Global mute/unmute
- Platform switching

#### 4.2 Platform Call Card
**File:** `apps/web/components/voice/platform-call-card.tsx`

- Platform indicator (Discord/WhatsApp/Browser)
- Participant list
- Call duration
- Individual controls

#### 4.3 Unified Voice Hook
**File:** `apps/web/hooks/use-unified-voice.ts`

```typescript
interface UseUnifiedVoice {
  activeCalls: VoiceCall[];
  joinDiscordChannel(guildId: string, channelId: string): Promise<void>;
  answerWhatsAppCall(callId: string): Promise<void>;
  mergeCalls(callIds: string[]): Promise<void>;
  leaveCall(callId: string): Promise<void>;
  muteAll(): void;
  unmuteAll(): void;
}
```

### Files to Create
- `apps/web/components/voice/unified-call-panel.tsx`
- `apps/web/components/voice/platform-call-card.tsx`
- `apps/web/components/voice/call-controls.tsx`
- `apps/web/hooks/use-unified-voice.ts`

---

## Database Schema Changes

**File:** `apps/web/prisma/schema.prisma`

```prisma
model VoiceCall {
  id             String                  @id @default(cuid())
  sessionId      String                  @unique
  userId         String
  platform       Platform
  platformCallId String?
  status         CallStatus
  direction      Direction
  startedAt      DateTime?
  endedAt        DateTime?
  duration       Int?
  metadata       Json?

  user           User                    @relation(fields: [userId], references: [id])
  participants   VoiceCallParticipant[]

  @@index([userId])
  @@index([status])
}

model VoiceCallParticipant {
  id         String    @id @default(cuid())
  callId     String
  platform   Platform
  identifier String
  name       String?
  joinedAt   DateTime
  leftAt     DateTime?

  call       VoiceCall @relation(fields: [callId], references: [id], onDelete: Cascade)

  @@index([callId])
}

enum CallStatus {
  RINGING
  ACTIVE
  ENDED
  MISSED
  FAILED
}
```

---

## Environment Variables

```bash
# New variables to add to .env.local

# Janus Gateway
JANUS_API_URL=http://localhost:8088/janus
JANUS_WS_URL=ws://localhost:8188
JANUS_API_SECRET=your-janus-secret

# WhatsApp Interception
WHATSAPP_SESSION_PATH=/data/whatsapp-session
WHATSAPP_HEADLESS=true
WHATSAPP_CHROME_PATH=  # Optional custom Chrome path

# Voice Server (existing)
VOICE_SERVER_URL=http://localhost:4000
LIVEKIT_API_KEY=your-key
LIVEKIT_API_SECRET=your-secret
LIVEKIT_SERVER_URL=wss://your-livekit-server
```

---

## Implementation Order

1. **Phase 1** (1-2 weeks): Discord ↔ Browser bidirectional audio
2. **Phase 2** (3-4 weeks): Janus + Conference infrastructure
3. **Phase 3** (4-5 weeks): WhatsApp interception (experimental)
4. **Phase 4** (2 weeks): Unified UI

Total: ~10-13 weeks

---

## Success Metrics

- [ ] Discord audio bidirectional (hear + speak)
- [ ] WhatsApp incoming calls detected in AppMeee
- [ ] WhatsApp call audio captured and routed
- [ ] Bidirectional WhatsApp audio
- [ ] Cross-platform conference (Discord + WhatsApp + Browser)
- [ ] < 200ms additional latency vs native apps
- [ ] Session persistence survives restart

---

## Phase 5: Production Deployment

### Production Server
- **IP Address**: `65.21.59.87`
- **Purpose**: Dedicated voice server hosting
- **Services**: Voice relay server, Janus Gateway, WhatsApp browser controller

### Deployment Architecture
```
┌─────────────────────────────────────────────────────────────────────┐
│                     Production Server (65.21.59.87)                  │
├─────────────────────────────────────────────────────────────────────┤
│                                                                     │
│  ┌─────────────────┐  ┌─────────────────┐  ┌─────────────────┐     │
│  │  Voice Server   │  │  Janus Gateway  │  │  WhatsApp       │     │
│  │  (Node.js)      │  │  (Docker)       │  │  Controller     │     │
│  │  Port: 4000     │  │  Ports: 8088,   │  │  (Puppeteer)    │     │
│  │                 │  │  8188, 10000+   │  │                 │     │
│  └─────────────────┘  └─────────────────┘  └─────────────────┘     │
│                                                                     │
│  ┌─────────────────────────────────────────────────────────────┐   │
│  │                      Docker Compose                          │   │
│  │  - janus-gateway                                             │   │
│  │  - voice-server (optional containerization)                  │   │
│  └─────────────────────────────────────────────────────────────┘   │
│                                                                     │
└─────────────────────────────────────────────────────────────────────┘
          │                    │                    │
          ▼                    ▼                    ▼
    Discord API          LiveKit Cloud         Browser Clients
```

### Deployment Tasks

#### 5.1 Server Setup
```bash
# SSH into production server
ssh root@65.21.59.87

# Install dependencies
apt update && apt install -y docker.io docker-compose nodejs npm

# Clone repository (or use deployment key)
git clone <repo-url> /opt/appmeee

# Setup environment
cp /opt/appmeee/apps/voice-server/.env.example /opt/appmeee/apps/voice-server/.env
# Edit with production values
```

#### 5.2 Docker Compose for Production
**File:** `docker/voice/docker-compose.prod.yml`

```yaml
version: '3.8'

services:
  voice-server:
    build:
      context: ../../apps/voice-server
      dockerfile: Dockerfile
    ports:
      - "4000:4000"
    environment:
      - NODE_ENV=production
      - DISCORD_BOT_TOKEN=${DISCORD_BOT_TOKEN}
      - LIVEKIT_API_KEY=${LIVEKIT_API_KEY}
      - LIVEKIT_API_SECRET=${LIVEKIT_API_SECRET}
      - LIVEKIT_SERVER_URL=${LIVEKIT_SERVER_URL}
      - JANUS_WS_URL=ws://janus:8188
    depends_on:
      - janus
    restart: unless-stopped

  janus:
    image: canyan/janus-gateway:latest
    ports:
      - "8088:8088"
      - "8188:8188"
      - "10000-10100:10000-10100/udp"
    volumes:
      - ./janus/janus.jcfg:/etc/janus/janus.jcfg
      - ./janus/janus.plugin.audiobridge.jcfg:/etc/janus/janus.plugin.audiobridge.jcfg
    environment:
      - JANUS_API_SECRET=${JANUS_API_SECRET}
    restart: unless-stopped

  whatsapp-controller:
    build:
      context: ../../apps/voice-server
      dockerfile: Dockerfile.whatsapp
    volumes:
      - whatsapp-session:/data/whatsapp-session
    environment:
      - WHATSAPP_HEADLESS=true
      - VOICE_SERVER_URL=http://voice-server:4000
    depends_on:
      - voice-server
    restart: unless-stopped

volumes:
  whatsapp-session:
```

#### 5.3 Voice Server Dockerfile
**File:** `apps/voice-server/Dockerfile`

```dockerfile
FROM node:20-slim

WORKDIR /app

# Install system dependencies for audio processing
RUN apt-get update && apt-get install -y \
    build-essential \
    python3 \
    libopus-dev \
    libsodium-dev \
    && rm -rf /var/lib/apt/lists/*

# Copy package files
COPY package.json pnpm-lock.yaml ./

# Install pnpm and dependencies
RUN npm install -g pnpm && pnpm install --frozen-lockfile

# Copy source code
COPY . .

# Build
RUN pnpm build

# Run
CMD ["node", "dist/index.js"]
```

#### 5.4 Nginx Reverse Proxy (Optional)
```nginx
# /etc/nginx/sites-available/voice.appmeee.com
server {
    listen 443 ssl http2;
    server_name voice.appmeee.com;

    ssl_certificate /etc/letsencrypt/live/voice.appmeee.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/voice.appmeee.com/privkey.pem;

    location / {
        proxy_pass http://localhost:4000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }

    location /janus {
        proxy_pass http://localhost:8088;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
    }
}
```

#### 5.5 Systemd Service (Alternative to Docker)
```ini
# /etc/systemd/system/appmeee-voice.service
[Unit]
Description=AppMeee Voice Server
After=network.target

[Service]
Type=simple
User=appmeee
WorkingDirectory=/opt/appmeee/apps/voice-server
ExecStart=/usr/bin/node dist/index.js
Restart=on-failure
RestartSec=10
Environment=NODE_ENV=production

[Install]
WantedBy=multi-user.target
```

#### 5.6 Firewall Configuration
```bash
# Allow voice server
ufw allow 4000/tcp

# Allow Janus
ufw allow 8088/tcp
ufw allow 8188/tcp
ufw allow 10000:10100/udp

# Enable firewall
ufw enable
```

### Environment Variables for Production
```bash
# /opt/appmeee/apps/voice-server/.env

# Server
PORT=4000
NODE_ENV=production
ALLOWED_ORIGINS=https://app.appmeee.com,https://appmeee.com

# Discord
DISCORD_BOT_TOKEN=<production-bot-token>

# LiveKit (Cloud or Self-hosted)
LIVEKIT_API_KEY=<production-key>
LIVEKIT_API_SECRET=<production-secret>
LIVEKIT_SERVER_URL=wss://livekit.appmeee.com

# Janus
JANUS_API_URL=http://localhost:8088/janus
JANUS_WS_URL=ws://localhost:8188
JANUS_API_SECRET=<strong-secret>

# WhatsApp
WHATSAPP_SESSION_PATH=/data/whatsapp-session
WHATSAPP_HEADLESS=true
```

### Deployment Checklist

- [ ] Server provisioned with Docker and Node.js 20+
- [ ] Firewall rules configured
- [ ] SSL certificates obtained (Let's Encrypt)
- [ ] Environment variables set
- [ ] Docker Compose services running
- [ ] Voice server health check passing
- [ ] Janus Gateway responding
- [ ] DNS configured (voice.appmeee.com → 65.21.59.87)
- [ ] Web app updated with production voice server URL
- [ ] Monitoring/alerting configured
