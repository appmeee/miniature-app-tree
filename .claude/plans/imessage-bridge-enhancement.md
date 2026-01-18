# iMessage Bridge Enhancement for AppMeee

## Goal
Make the existing iMessage bridge functional and add FaceTime link generation.

## Critical Architecture Constraint: User's Mac is the Server

Unlike Discord/Slack/Gmail which have cloud APIs, **iMessage has no remote API**. The user's Mac IS the server:

```
┌─────────────────────────────────────────────────────────────────────┐
│                    iMessage Data Locality                            │
├─────────────────────────────────────────────────────────────────────┤
│                                                                     │
│  User's Personal Mac (Desktop App Required)                         │
│  ┌─────────────────────────────────────────────────────────────┐   │
│  │  ~/Library/Messages/chat.db   ← Tied to their Apple ID      │   │
│  │  • Full message history                                      │   │
│  │  • Contacts synced via iCloud                                │   │
│  │  • Messages.app with active iMessage session                 │   │
│  └─────────────────────────────────────────────────────────────┘   │
│                          ↓                                          │
│  Desktop App (Electron) reads chat.db + sends via AppleScript       │
│                          ↓                                          │
│  Bridges to Matrix → Web App can view historical messages           │
│                                                                     │
├─────────────────────────────────────────────────────────────────────┤
│  Remote Mac Mini Server ❌ NOT VIABLE                               │
│  • No user's chat history                                           │
│  • Would need user's iCloud credentials (security nightmare)        │
│  • Apple actively blocks shared/rented Mac iMessage setups          │
└─────────────────────────────────────────────────────────────────────┘
```

### Web App Capabilities for iMessage

| Scenario | Desktop Online | Desktop Offline |
|----------|---------------|-----------------|
| **View iMessages on web** | ✅ Real-time | ✅ Historical (from Matrix/DB) |
| **Send iMessages from web** | ✅ Via relay | ❌ No path to Messages.app |

---

## SIP Requirement: NOT Required ✅

**We do NOT require SIP (System Integrity Protection) to be disabled.**

Requiring SIP disabled is a non-starter for end users:
- Security risk - SIP protects the system from malware
- Complex process - Requires Recovery Mode boot
- Corporate Macs - Often locked down, can't disable
- Apple's stance - They actively discourage it

### What Works WITHOUT SIP (Our Scope)

| Feature | Status | Method |
|---------|--------|--------|
| Read messages | ✅ | SQLite from chat.db |
| Send messages | ✅ | AppleScript to Messages.app |
| Send attachments | ✅ | AppleScript to Messages.app |
| Receive read receipts | ✅ | SQLite from chat.db |
| Group chat reading | ✅ | SQLite from chat.db |
| Contact integration | ✅ | macOS Contacts framework |
| Real-time updates | ✅ | FSNotify file watching |
| **FaceTime links** | ✅ | AppleScript UI automation |
| **FaceTime calls** | ✅ | AppleScript UI automation |

### What Requires SIP Disabled (OUT OF SCOPE)

These features require Private API (dylib injection) which needs SIP disabled:
- ❌ Typing indicators
- ❌ Send read receipts
- ❌ Reactions/tapbacks
- ❌ Unsend/edit messages
- ❌ Message effects

---

## Architecture Decision: MautrixImessageService (Go Binary) ✅

After analysis, the **mautrix-imessage Go binary in mac mode** is the recommended path:

### Why Go Binary Over Swift Native?

| Feature | Go Binary (mautrix-imessage) | Swift Native |
|---------|------------------------------|--------------|
| **Real-time updates** | ✅ FSNotify (instant) | ❌ 2-second polling |
| **Attachments** | ✅ Full support | ❌ Basic/none |
| **Read receipts** | ✅ Full support | ❌ Not implemented |
| **Thread replies** | ✅ Full support | ❌ Not implemented |
| **Rich text** | ✅ AttributedBody parsing | ❌ Plain text only |
| **Group chats** | ✅ Member tracking | ❌ Basic |
| **Contacts** | ✅ macOS Contacts integration | ❌ Not implemented |
| **Battle-tested** | ✅ Used by Matrix ecosystem | ❌ Custom implementation |

### Two Paths Available

```
┌─────────────────────────────────────────────────────────────────────┐
│                     iMessage Bridge Options                          │
├─────────────────────────────────────────────────────────────────────┤
│                                                                     │
│  RECOMMENDED: MautrixImessageService (Go)                          │
│  ─────────────────────────────────────────                         │
│  apps/desktop/src/main/services/matrix/mautrix-imessage-service.ts │
│           ↓                                                         │
│  apps/desktop/resources/bridges/imessage/mautrix-imessage (binary) │
│           ↓                                                         │
│  ~/Library/Messages/chat.db (FSNotify watching)                    │
│           ↓                                                         │
│  Matrix homeserver (bridges messages to unified inbox)             │
│                                                                     │
│  ALTERNATIVE: IMessageBridge (Swift)                               │
│  ───────────────────────────────────                               │
│  apps/desktop/src/main/services/imessage/bridge/bridge.ts          │
│           ↓                                                         │
│  apps/desktop/src/main/services/imessage/native/swift/             │
│           ↓                                                         │
│  ~/Library/Messages/chat.db (SQLite polling)                       │
│                                                                     │
└─────────────────────────────────────────────────────────────────────┘
```

## Current Status

### MautrixImessageService (Go) - READY ✅
- Binary bundled at `apps/desktop/resources/bridges/imessage/mautrix-imessage`
- IPC handlers complete in `main/index.ts`
- Preload API exposed as `mautrixImessage`
- Full Disk Access check implemented

### IMessageBridge (Swift) - BASIC IMPLEMENTATION
- SQLite reading added to `MessageHandler.swift`
- 2-second polling (less efficient than FSNotify)
- Basic message retrieval only

### FaceTime Service - NEW ✅
- Created `facetime-service.ts` with AppleScript automation
- IPC handlers added
- Preload API exposed as `facetime`

---

## Using MautrixImessageService

### Prerequisites
1. **Full Disk Access** - Required for reading `~/Library/Messages/chat.db`
2. **Matrix homeserver** - Synapse running (docker or local)

### Initialization Flow

```typescript
// In web app or renderer
const available = await window.electronAPI.mautrixImessage.isAvailable();
// Returns: { available: true, hasBinary: true, hasFullDiskAccess: true }

if (available.available) {
  await window.electronAPI.mautrixImessage.initialize({
    homeserverUrl: 'https://matrix.appmeee.com',
    userId: '@user:appmeee.com',
    accessToken: 'syt_...'
  });
}

// Monitor status
const status = await window.electronAPI.mautrixImessage.getStatus();
// Returns: { running: true, connected: true, processId: 12345 }
```

### Events (via IPC)
```typescript
// Listen for bridge events
window.electronAPI.on('mautrix-imessage:started', (data) => { ... });
window.electronAPI.on('mautrix-imessage:connected', () => { ... });
window.electronAPI.on('mautrix-imessage:sync-complete', () => { ... });
window.electronAPI.on('mautrix-imessage:error', ({ error }) => { ... });
window.electronAPI.on('mautrix-imessage:permission-required', (data) => { ... });
```

---

## Using FaceTime Service

### API
```typescript
// Check availability (macOS only)
const available = await window.electronAPI.facetime.isAvailable();

// Check permissions
const perms = await window.electronAPI.facetime.checkPermissions();
// Returns: { camera: true, microphone: true, automation: false }

// Request automation permission
const granted = await window.electronAPI.facetime.requestPermission();

// Create FaceTime link
const result = await window.electronAPI.facetime.createLink();
// Returns: { success: true, link: 'https://facetime.apple.com/join#v=1&p=xxx' }

// Start call with contact
const callResult = await window.electronAPI.facetime.startCall('+1234567890', true);
```

---

## Files Changed

| File | Status | Description |
|------|--------|-------------|
| `apps/desktop/src/main/services/matrix/mautrix-imessage-service.ts` | ✅ Existing | Go binary manager |
| `apps/desktop/src/main/services/facetime-service.ts` | ✅ NEW | FaceTime link generation |
| `apps/desktop/src/main/index.ts` | ✅ Modified | Added FaceTime IPC handlers |
| `apps/desktop/src/preload/index.ts` | ✅ Modified | Exposed facetime API |
| `apps/desktop/src/main/services/imessage/native/swift/.../MessageHandler.swift` | ✅ Modified | Added basic SQLite reading (alternative path) |

---

## Verification

### MautrixImessageService
```bash
# 1. Ensure Full Disk Access is granted
# 2. Start desktop app
cd apps/desktop && pnpm dev

# 3. Check console for:
#    "[Mautrix iMessage] Starting bridge..."
#    "[Mautrix iMessage] Detected successful connection"

# 4. Send yourself an iMessage
# 5. Message should appear in Matrix room within seconds
```

### FaceTime
```bash
# 1. Grant Automation permission for FaceTime.app
# 2. Run desktop app
# 3. Call: window.electronAPI.facetime.createLink()
# 4. FaceTime.app opens and generates link
```

---

## Go Binary Details

The bundled `mautrix-imessage` binary:
- **Location**: `apps/desktop/resources/bridges/imessage/mautrix-imessage`
- **Source**: `test/imessage/` (mautrix-imessage fork)
- **Build**: `cd test/imessage && ./build.sh`

### Key Go Implementation Files
```
test/imessage/imessage/mac/
├── messages.go     # SQLite queries, FSNotify watching
├── send.go         # AppleScript message sending
├── contacts.go     # macOS Contacts integration
├── database.go     # DB connection management
└── groups.go       # Group chat handling
```

### SQLite Query (from messages.go)
```sql
SELECT
  message.ROWID, message.guid, message.date,
  COALESCE(message.subject, ''), COALESCE(message.text, ''),
  message.attributedBody, chat.guid, ...
FROM message
JOIN chat_message_join ON chat_message_join.message_id = message.ROWID
JOIN chat ON chat_message_join.chat_id = chat.ROWID
LEFT JOIN handle sender_handle ON message.handle_id = sender_handle.ROWID
WHERE message.ROWID > $1
ORDER BY message.date ASC
```

---

## Final Feature Set (No SIP Required)

| Feature | Status | Implementation |
|---------|--------|----------------|
| **Read messages** | ✅ | mautrix-imessage reads chat.db via FSNotify |
| **Send messages** | ✅ | AppleScript to Messages.app |
| **Send attachments** | ✅ | AppleScript to Messages.app |
| **Receive attachments** | ✅ | Read from chat.db attachment paths |
| **Receive read receipts** | ✅ | Parsed from chat.db |
| **Group chats** | ✅ | Read-only membership from chat.db |
| **Thread replies** | ✅ | Receive only, from chat.db |
| **Contacts** | ✅ | macOS Contacts framework |
| **Real-time sync** | ✅ | FSNotify watches chat.db changes |
| **FaceTime links** | ✅ | AppleScript UI automation |
| **FaceTime calls** | ✅ | AppleScript UI automation |
| **Matrix bridging** | ✅ | Native mautrix-imessage support |

### Out of Scope (Requires SIP Disabled)

These features are NOT supported because they require Private API:
- Typing indicators (send/receive)
- Send read receipts
- Reactions/tapbacks
- Unsend/edit messages
- Message effects

---

## Recommended Architecture

```
┌─────────────────────────────────────────────────────────────────────┐
│                    AppMeee iMessage Architecture                     │
├─────────────────────────────────────────────────────────────────────┤
│                                                                     │
│  User's Mac (Desktop App)                                           │
│  ┌─────────────────────────────────────────────────────────────┐   │
│  │  mautrix-imessage (Go binary, mac mode)                     │   │
│  │  • FSNotify watching ~/Library/Messages/chat.db             │   │
│  │  • AppleScript sending via Messages.app                     │   │
│  │  • Contacts via macOS Contacts framework                    │   │
│  └─────────────────────────────────────────────────────────────┘   │
│                          ↓                                          │
│  ┌─────────────────────────────────────────────────────────────┐   │
│  │  FaceTime Service (AppleScript UI Automation)               │   │
│  │  • Create FaceTime links                                    │   │
│  │  • Initiate FaceTime calls                                  │   │
│  │  • Requires: Automation permission only                     │   │
│  └─────────────────────────────────────────────────────────────┘   │
│                          ↓                                          │
│  Matrix Homeserver (Synapse)                                        │
│  • Persists messages for web access                                 │
│  • E2E encryption support                                           │
│                          ↓                                          │
│  Web App (can access even when desktop offline)                     │
│  • View: ✅ Historical messages from Matrix                         │
│  • Send: ❌ Requires desktop online to relay                        │
│                                                                     │
└─────────────────────────────────────────────────────────────────────┘
```

---

## Required Permissions (User-Friendly)

| Permission | How to Grant | Why Needed |
|------------|--------------|------------|
| **Full Disk Access** | System Preferences → Security → Privacy → Full Disk Access → Add AppMeee | Read ~/Library/Messages/chat.db |
| **Automation (FaceTime)** | Auto-prompted on first use, or manually in Privacy → Automation | Control FaceTime.app for links |
| **Automation (Messages)** | Auto-prompted on first use | Send messages via AppleScript |

**NOT Required:**
- ❌ SIP disabled
- ❌ Developer mode
- ❌ Any kernel extensions

---

## Summary

| Requirement | Status |
|-------------|--------|
| User's Mac required | ✅ Yes (desktop app must run) |
| SIP disabled | ❌ No |
| Full Disk Access | ✅ Yes |
| Automation permission | ✅ Yes |
| Web viewing (desktop offline) | ✅ Yes (via Matrix sync) |
| Web sending (desktop offline) | ❌ No |

**Current state**: Implementation complete with FaceTime support.
**Limitations**: No typing indicators, reactions, or unsend/edit (would require SIP disabled).
