# Discord Voice Integration

## Goal
Enable users to join and participate in Discord voice channels from both the web app and desktop app.

## Current State
- ✅ Voice message recording exists (`voice-recorder.tsx`)
- ✅ Voice messages send via Matrix bridges (MSC3245 compliant)
- ✅ Phase 1: Voice channel presence (who's in voice) - **COMPLETE**
- ✅ Phase 2: Desktop voice deep links - **COMPLETE**
- ✅ Phase 3: Full voice relay (WebRTC) - **COMPLETE**

---

## Implementation Progress (Phase 1)

### Completed ✅
| File | Purpose |
|------|---------|
| `lib/integrations/discord/voice.ts` | Voice types, interfaces, and utility functions |
| `lib/integrations/discord/voice-service.ts` | Voice service (decoupled from client) |
| `stores/discord-voice-store.ts` | Zustand store for voice state management |
| `components/discord/voice-channel-list.tsx` | Voice channel list with collapsible participants |
| `components/discord/voice-participant.tsx` | Voice participant display with status indicators |
| `components/discord/voice-section.tsx` | Sidebar-ready voice section with auto-refresh |
| `components/discord/index.ts` | Component exports |
| `lib/integrations/discord/client.ts` | Added `GuildVoiceStates` intent + `getRawClient()` |
| `lib/integrations/discord/index.ts` | Updated exports |
| `app/api/integrations/discord/voice/route.ts` | API endpoint for on-demand voice state fetching |
| `hooks/use-discord-voice.ts` | React hook for voice state polling |

### Architecture Notes
**Important:** AppMeee uses a **hybrid architecture**:
- **Primary path:** Messages flow through Matrix/Mautrix bridges → Matrix → UI
- **Secondary path:** `discord/client.ts` provides direct Discord API access for:
  - OAuth authentication
  - Voice state (this feature) - mautrix-discord doesn't support voice presence
  - Fallback/alternative syncing

Voice channel presence uses **on-demand polling** (not real-time):
1. UI calls `/api/integrations/discord/voice`
2. API initializes Discord.js client, fetches voice state, disconnects
3. UI polls every 30 seconds when voice section is expanded

### Integration Instructions

To add voice channels to the Discord sidebar, import and use the `VoiceSection` component:

```tsx
import { VoiceSection } from '@/components/discord';

// Inside DiscordSidebarSection, add after the guilds list:
<VoiceSection
  isConnected={isConnected}
  onJoinInDiscord={(guildId, channelId) => {
    // Opens Discord app to the voice channel
    window.open(`discord://discord.com/channels/${guildId}/${channelId}`, '_blank');
  }}
/>
```

### Verification Checklist
- [ ] Connect Discord via OAuth
- [ ] Expand "Voice Channels" section in sidebar
- [ ] Verify voice channels load (may take a few seconds)
- [ ] Have someone join a voice channel in Discord
- [ ] Click "Refresh" to see updated participants
- [ ] Click "Join" button - verify it opens Discord app

---

## Implementation Progress (Phase 2)

### Completed ✅
| File | Purpose |
|------|---------|
| `apps/desktop/src/main/services/discord-voice.ts` | Discord voice service with deep link support |
| `apps/desktop/src/main/index.ts` | Added IPC handlers for voice deep links |
| `apps/desktop/src/preload/index.ts` | Exposed voice API to renderer |
| `apps/web/components/discord/voice-section.tsx` | Updated to use Electron API when available |
| `apps/web/hooks/use-electron.ts` | Added voice method types |
| `apps/web/types/electron.d.ts` | Added voice method types |

### Desktop API Methods
```typescript
// Join a voice channel (opens Discord app)
window.electronAPI.discord.joinVoiceChannel(guildId, channelId);

// Open a guild/server
window.electronAPI.discord.openGuild(guildId);

// Open DMs
window.electronAPI.discord.openDMs();

// Get channel URL
window.electronAPI.discord.getChannelUrl(guildId, channelId, useAppProtocol?);
```

### How It Works
1. VoiceSection detects if running in Electron via `window.electronAPI`
2. When user clicks "Join", calls `electronAPI.discord.joinVoiceChannel()`
3. Desktop app uses `shell.openExternal()` with `discord://` protocol
4. Falls back to `https://discord.com/channels/...` if protocol fails

### Verification Checklist (Phase 2)
- [ ] Run desktop app (`pnpm -F appmeee-desktop dev`)
- [ ] Connect Discord via OAuth
- [ ] Expand "Voice Channels" section
- [ ] Click "Join" on a voice channel
- [ ] Verify Discord app opens to that channel (or web if app not installed)

---

## Implementation Progress (Phase 3)

### Completed ✅
| File | Purpose |
|------|---------|
| `apps/voice-server/package.json` | Voice server package configuration |
| `apps/voice-server/tsconfig.json` | TypeScript config |
| `apps/voice-server/src/types.ts` | Voice session and participant types |
| `apps/voice-server/src/config.ts` | Environment configuration loader |
| `apps/voice-server/src/discord-voice.ts` | Discord bot voice client using @discordjs/voice |
| `apps/voice-server/src/livekit.ts` | LiveKit room management and token generation |
| `apps/voice-server/src/bridge.ts` | Voice bridge orchestrating Discord ↔ LiveKit |
| `apps/voice-server/src/index.ts` | Express API server with WebSocket support |
| `apps/voice-server/Dockerfile` | Production Docker image |
| `apps/voice-server/.env.example` | Environment variable template |
| `docker/voice/docker-compose.yml` | Local development voice infrastructure |
| `docker/voice/docker-compose.prod.yml` | Production voice infrastructure (65.21.59.87) |
| `docker/voice/livekit.yaml` | LiveKit local config |
| `docker/voice/livekit.prod.yaml` | LiveKit production config |
| `docker/voice/turnserver.conf` | TURN server local config |
| `docker/voice/turnserver.prod.conf` | TURN server production config |
| `apps/web/hooks/use-voice-connection.ts` | WebRTC voice connection hook using LiveKit client |
| `apps/web/components/discord/voice-controls.tsx` | Voice controls bar (mute, deafen, leave) |
| `apps/web/components/discord/voice-channel-list.tsx` | Updated to support "Join Voice" option |
| `apps/web/app/api/integrations/discord/voice/join/route.ts` | API route to join voice channel |
| `apps/web/app/api/integrations/discord/voice/leave/route.ts` | API route to leave voice channel |

### Architecture
```
┌─────────────────────────────────────────────────────────────────────────┐
│                         Voice Relay Server (Node.js)                     │
│                                                                          │
│  ┌──────────────────┐    ┌──────────────────┐    ┌──────────────────┐   │
│  │   LiveKit SFU    │◄──►│  Voice Bridge    │◄──►│  Discord Bot     │   │
│  │   (WebRTC)       │    │  Service         │    │  (@discordjs)    │   │
│  └────────┬─────────┘    └──────────────────┘    └────────┬─────────┘   │
│           │                                               │             │
└───────────│───────────────────────────────────────────────│─────────────┘
            │                                               │
       WebRTC/UDP                                    Discord Voice
            │                                        Gateway (WSS)
            │                                               │
    ┌───────┴───────┐                              ┌────────┴────────┐
    │  AppMeee      │                              │  Discord Voice  │
    │  Web/Desktop  │                              │  Channel        │
    └───────────────┘                              └─────────────────┘
```

### Deployment Instructions

**Local Development:**
```bash
# Start voice infrastructure
cd docker/voice
docker compose up -d

# Start voice server
pnpm -F appmeee-voice-server dev
```

**Production (65.21.59.87):**
```bash
# 1. Copy docker/voice/ to server
scp -r docker/voice/ user@65.21.59.87:~/voice/

# 2. Create .env with production secrets
cat > .env << EOF
DISCORD_BOT_TOKEN=your-bot-token
LIVEKIT_API_KEY=your-api-key
LIVEKIT_API_SECRET=your-api-secret
EOF

# 3. Start services
docker compose -f docker-compose.prod.yml up -d
```

### Verification Checklist (Phase 3)
- [ ] Start voice infrastructure (`docker compose up`)
- [ ] Start voice server (`pnpm -F appmeee-voice-server dev`)
- [ ] Set `VOICE_SERVER_URL=http://localhost:4000` in web app .env
- [ ] Connect Discord via OAuth
- [ ] Expand "Voice Channels" section
- [ ] Click "Join" on a voice channel with participants
- [ ] Verify microphone permission is requested
- [ ] Verify voice controls appear at bottom
- [ ] Speak - verify Discord users hear you
- [ ] Verify you can hear Discord users
- [ ] Test mute/deafen controls
- [ ] Click "Leave" to disconnect

---

## Technical Analysis

### How Discord Voice Works
Discord uses a proprietary WebRTC implementation:
1. User connects to Discord's voice gateway (WebSocket)
2. Discord assigns a voice server endpoint
3. WebRTC peer connection established with Opus audio codec
4. Audio streams encrypted with XSalsa20-Poly1305

### Integration Options

#### Option A: Discord Bot Voice Relay (Recommended)
```
User (Web/Desktop) → WebRTC → Voice Relay Server → @discordjs/voice → Discord Voice Channel
                                    ↓
                              Receives audio from Discord users
                              Sends user's audio to Discord
```

**Pros:**
- Uses official Discord API (`@discordjs/voice`)
- Works for both web and desktop
- No ToS violations (bot is legitimate)

**Cons:**
- Adds latency (relay hop)
- Requires persistent server infrastructure
- Bot needs to be in every server user wants voice in

**Components needed:**
1. Voice relay server (Node.js with `@discordjs/voice` + WebRTC)
2. WebRTC client in web app (using simple-peer or native APIs)
3. Electron native audio in desktop app
4. TURN/STUN servers for NAT traversal

#### Option B: Direct Discord Connection (Not Recommended)
Reverse-engineer Discord's voice protocol and connect directly.

**Why not:**
- Violates Discord ToS
- Will get accounts banned
- Protocol changes frequently

#### Option C: Desktop-Only via Electron (Simpler Start)
```
Desktop App → Native Discord RPC/SDK → Discord Voice
```

**Pros:**
- Simpler implementation
- Native audio quality
- No relay latency

**Cons:**
- Desktop only, no web support
- Discord SDK limitations
- User must have Discord desktop app installed

## Recommended Approach: Phased Implementation

### Phase 1: Voice Channel Presence (MVP)
Show voice channel status without joining.

**Features:**
- Display which users are in each voice channel
- Show user's voice state (muted, deafened, speaking)
- "Join in Discord" button that opens Discord app

**Implementation:**
- Use Discord Gateway events: `VOICE_STATE_UPDATE`
- Already have discord.js client, just need to listen to voice events
- Store voice state in React state/Zustand

**Files to modify:**
- `apps/web/lib/integrations/discord/client.ts` - Add voice state tracking
- New component: `apps/web/components/discord/voice-channel-list.tsx`
- Update guild UI to show voice channels with participants

**Effort:** ~2-3 days

### Phase 2: Desktop Voice (Electron)
Enable voice from desktop app using Discord's presence.

**Approach:** Use `discord-rpc` or Discord Game SDK to:
- Detect when user joins voice from AppMeee
- Launch/focus Discord desktop app
- Deep link to specific voice channel

**Implementation:**
```typescript
// Desktop app can use discord-rpc
import { Client } from 'discord-rpc';
const rpc = new Client({ transport: 'ipc' });
rpc.login({ clientId: DISCORD_CLIENT_ID });

// Join voice channel
shell.openExternal(`discord://channels/${guildId}/${voiceChannelId}`);
```

**Effort:** ~1-2 days

### Phase 3: Full Voice Relay (Advanced)
Build the full voice relay infrastructure for web+desktop.

**Architecture:**
```
┌─────────────────────────────────────────────────────────────┐
│                     Voice Relay Server                       │
│  ┌─────────────┐     ┌──────────────┐     ┌──────────────┐  │
│  │ WebRTC SFU  │ ←→  │ Audio Mixer  │ ←→  │ Discord Bot  │  │
│  └─────────────┘     └──────────────┘     └──────────────┘  │
│        ↑                                         ↓          │
└────────│─────────────────────────────────────────│──────────┘
         │                                         │
    WebRTC/UDP                              Discord Voice Gateway
         │                                         │
┌────────┴────────┐                    ┌───────────┴───────────┐
│  AppMeee Users  │                    │   Discord Voice Room   │
│  (Web/Desktop)  │                    │   (Other Discord Users)│
└─────────────────┘                    └───────────────────────┘
```

**Server Components:**
1. **WebRTC SFU** (Selective Forwarding Unit)
   - Libraries: `mediasoup`, `livekit`, or `pion`
   - Handles multiple peer connections
   - Manages ICE candidates, DTLS

2. **Audio Processing**
   - Opus encode/decode
   - Mixing multiple streams
   - Echo cancellation, noise suppression

3. **Discord Voice Client**
   - `@discordjs/voice` library
   - Joins voice channels as bot
   - Receives audio via `VoiceReceiver`
   - Sends mixed audio via `AudioPlayer`

**Client Components:**
1. **Web App**
   - `getUserMedia()` for microphone
   - WebRTC peer connection to SFU
   - UI: mute, deafen, push-to-talk
   - Voice activity detection

2. **Desktop App**
   - Native audio APIs via Electron
   - Lower latency than web
   - System audio integration (optional)

**Infrastructure:**
- TURN server (for NAT traversal): `coturn` or Twilio
- STUN server: Google's free servers or self-hosted
- Voice relay server: Dedicated VPS with good network

**Effort:** ~3-4 weeks

## Phase 1 Detailed Implementation

### Files to Create/Modify

| File | Action | Purpose |
|------|--------|---------|
| `lib/integrations/discord/voice.ts` | Create | Voice state management |
| `components/discord/voice-channel.tsx` | Create | Voice channel UI component |
| `components/discord/voice-participant.tsx` | Create | User in voice channel |
| `lib/integrations/discord/client.ts` | Modify | Add voice event listeners |
| `stores/discord-voice-store.ts` | Create | Zustand store for voice state |

### Voice State Types
```typescript
interface VoiceState {
  odid: string;
  channelId: string | null;
  guildId: string;
  selfMute: boolean;
  selfDeaf: boolean;
  mute: boolean;
  deaf: boolean;
  streaming: boolean;
  video: boolean;
}

interface VoiceChannel {
  id: string;
  name: string;
  guildId: string;
  participants: VoiceState[];
  userLimit: number;
  bitrate: number;
}
```

### Discord Gateway Events to Handle
```typescript
client.on('voiceStateUpdate', (oldState, newState) => {
  // User joined/left/moved voice channel
  // Update local voice state store
});

// Need GatewayIntentBits.GuildVoiceStates
```

## Questions to Consider

1. **Bot permissions:** Does the Discord bot have voice permissions in all servers?
2. **Hosting:** Where to host the voice relay server? (Same server as Matrix bridges?)
3. **Scaling:** How many concurrent voice users expected?
4. **Latency requirements:** Is 100-200ms acceptable?

## Risk Assessment

| Risk | Impact | Mitigation |
|------|--------|-----------|
| Discord API changes | High | Use official @discordjs/voice, follow Discord dev updates |
| Voice quality issues | Medium | Use Opus codec, proper buffering, jitter handling |
| Scaling challenges | Medium | Use SFU architecture, not MCU |
| NAT traversal failures | Low | Use TURN server as fallback |

## Phase 3 Detailed Implementation Plan

### Technology Stack

| Component | Library | Why |
|-----------|---------|-----|
| WebRTC SFU | `livekit-server` | Open-source, battle-tested, handles complexity |
| Discord Voice | `@discordjs/voice` | Official library, stable |
| Audio Codec | Opus (native) | Discord uses Opus, no transcoding needed |
| Web Client | `livekit-client` | Matches server, handles WebRTC complexity |
| Desktop Client | `livekit-client` + Electron | Same SDK works in Electron |

### Architecture Diagram
```
┌─────────────────────────────────────────────────────────────────────────┐
│                         Voice Relay Server (Node.js)                     │
│                                                                          │
│  ┌──────────────────┐    ┌──────────────────┐    ┌──────────────────┐   │
│  │   LiveKit SFU    │◄──►│  Voice Bridge    │◄──►│  Discord Bot     │   │
│  │   (WebRTC)       │    │  Service         │    │  (@discordjs)    │   │
│  └────────┬─────────┘    └──────────────────┘    └────────┬─────────┘   │
│           │                                               │             │
└───────────│───────────────────────────────────────────────│─────────────┘
            │                                               │
       WebRTC/UDP                                    Discord Voice
            │                                        Gateway (WSS)
            │                                               │
    ┌───────┴───────┐                              ┌────────┴────────┐
    │  AppMeee      │                              │  Discord Voice  │
    │  Web/Desktop  │                              │  Channel        │
    └───────────────┘                              └─────────────────┘
```

### Step-by-Step Implementation

#### Step 1: Set Up Voice Relay Server (apps/voice-server/)
```
apps/
├── voice-server/           # NEW - Voice relay service
│   ├── package.json
│   ├── src/
│   │   ├── index.ts        # Express + WebSocket server
│   │   ├── livekit.ts      # LiveKit room management
│   │   ├── discord-voice.ts # Discord voice client
│   │   └── bridge.ts       # Audio bridging logic
│   └── Dockerfile
```

**Dependencies:**
```json
{
  "dependencies": {
    "@discordjs/voice": "^0.17.0",
    "@discordjs/opus": "^0.9.0",
    "livekit-server-sdk": "^2.0.0",
    "discord.js": "^14.14.1",
    "express": "^4.18.2",
    "sodium-native": "^4.0.0"
  }
}
```

#### Step 2: Discord Bot Voice Integration
```typescript
// apps/voice-server/src/discord-voice.ts
import {
  joinVoiceChannel,
  createAudioPlayer,
  createAudioResource,
  VoiceConnectionStatus,
  entersState
} from '@discordjs/voice';

export class DiscordVoiceBridge {
  async joinChannel(guildId: string, channelId: string) {
    const connection = joinVoiceChannel({
      channelId,
      guildId,
      adapterCreator: guild.voiceAdapterCreator,
      selfDeaf: false,  // We need to hear others
      selfMute: false,
    });

    // Wait for connection
    await entersState(connection, VoiceConnectionStatus.Ready, 30_000);

    // Set up audio receiver for Discord → AppMeee
    const receiver = connection.receiver;
    receiver.speaking.on('start', (userId) => {
      const stream = receiver.subscribe(userId, { end: { behavior: 'manual' } });
      this.forwardToLiveKit(userId, stream);
    });

    return connection;
  }

  // Send AppMeee user audio to Discord
  sendAudioToDiscord(audioStream: Readable) {
    const resource = createAudioResource(audioStream);
    this.player.play(resource);
  }
}
```

#### Step 3: LiveKit Integration
```typescript
// apps/voice-server/src/livekit.ts
import { RoomServiceClient, AccessToken } from 'livekit-server-sdk';

export class LiveKitService {
  private roomService: RoomServiceClient;

  async createVoiceRoom(discordChannelId: string): Promise<string> {
    const roomName = `discord-voice-${discordChannelId}`;
    await this.roomService.createRoom({ name: roomName });
    return roomName;
  }

  generateUserToken(userId: string, roomName: string): string {
    const token = new AccessToken(API_KEY, API_SECRET, {
      identity: userId,
    });
    token.addGrant({
      roomJoin: true,
      room: roomName,
      canPublish: true,
      canSubscribe: true,
    });
    return token.toJwt();
  }
}
```

#### Step 4: Web Client Integration
```typescript
// apps/web/components/discord/voice-call.tsx
import { Room, RoomEvent, Track } from 'livekit-client';

export function DiscordVoiceCall({ channelId }: { channelId: string }) {
  const [room, setRoom] = useState<Room | null>(null);
  const [isMuted, setIsMuted] = useState(false);

  const joinVoice = async () => {
    // Get token from our API
    const { token, serverUrl } = await fetch(`/api/voice/join`, {
      method: 'POST',
      body: JSON.stringify({ channelId }),
    }).then(r => r.json());

    const room = new Room();
    await room.connect(serverUrl, token);

    // Publish microphone
    await room.localParticipant.setMicrophoneEnabled(true);

    // Handle incoming audio from Discord users
    room.on(RoomEvent.TrackSubscribed, (track) => {
      if (track.kind === Track.Kind.Audio) {
        const audio = track.attach();
        document.body.appendChild(audio);
      }
    });

    setRoom(room);
  };

  return (
    <div className="voice-controls">
      <Button onClick={joinVoice}>Join Voice</Button>
      <Button onClick={() => room?.localParticipant.setMicrophoneEnabled(!isMuted)}>
        {isMuted ? 'Unmute' : 'Mute'}
      </Button>
      <Button onClick={() => room?.disconnect()}>Leave</Button>
    </div>
  );
}
```

#### Step 5: API Routes
```typescript
// apps/web/app/api/voice/join/route.ts
export async function POST(request: Request) {
  const session = await auth();
  const { channelId } = await request.json();

  // 1. Tell voice server to join Discord channel (if not already)
  await fetch(`${VOICE_SERVER_URL}/discord/join`, {
    method: 'POST',
    body: JSON.stringify({ channelId, guildId }),
  });

  // 2. Get LiveKit token for this user
  const token = await generateLiveKitToken(session.user.id, channelId);

  return NextResponse.json({
    token,
    serverUrl: LIVEKIT_URL,
  });
}
```

### Infrastructure Requirements

| Service | Option A (Self-hosted) | Option B (Managed) |
|---------|----------------------|-------------------|
| LiveKit SFU | Docker on your server | LiveKit Cloud ($) |
| TURN Server | coturn on your server | Twilio TURN ($0.40/GB) |
| Voice Server | Docker alongside Matrix | Same server |

**Recommended: Self-hosted** (since you already have a production server)

```yaml
# docker-compose.voice.yml
services:
  livekit:
    image: livekit/livekit-server:latest
    ports:
      - "7880:7880"   # HTTP
      - "7881:7881"   # WebRTC TCP
      - "50000-50100:50000-50100/udp"  # WebRTC UDP
    environment:
      - LIVEKIT_KEYS=devkey:secret

  voice-relay:
    build: ./apps/voice-server
    environment:
      - DISCORD_BOT_TOKEN=${DISCORD_BOT_TOKEN}
      - LIVEKIT_URL=ws://livekit:7880
      - LIVEKIT_API_KEY=devkey
      - LIVEKIT_API_SECRET=secret
    depends_on:
      - livekit

  coturn:
    image: coturn/coturn:latest
    ports:
      - "3478:3478/udp"
      - "3478:3478/tcp"
    environment:
      - TURNSERVER_REALM=appmeee.com
```

### Files to Create

| File | Purpose |
|------|---------|
| `apps/voice-server/` | New package - voice relay server |
| `apps/web/components/discord/voice-call.tsx` | Voice UI component |
| `apps/web/app/api/voice/join/route.ts` | Join voice API |
| `apps/web/app/api/voice/leave/route.ts` | Leave voice API |
| `apps/web/stores/voice-store.ts` | Voice state management |
| `docker/voice/docker-compose.yml` | Voice infrastructure |

### Timeline Breakdown

| Week | Tasks |
|------|-------|
| Week 1 | Set up LiveKit, create voice-server package, basic Discord bot voice |
| Week 2 | Audio bridging (Discord ↔ LiveKit), web client UI |
| Week 3 | Desktop client, mute/deafen controls, participant list |
| Week 4 | Testing, latency optimization, error handling, deployment |

## Verification Plan

### Phase 1 Testing
1. Connect Discord with voice channels in a server
2. Have another user join a voice channel in Discord
3. Verify AppMeee shows them in the voice channel list
4. Click "Join in Discord" - verify it opens Discord to that channel

### Phase 3 Testing (if implemented)
1. Join voice channel from AppMeee web
2. Verify audio from Discord users is received
3. Speak in AppMeee - verify Discord users hear you
4. Test mute/deafen controls
5. Test with poor network (verify TURN fallback works)
