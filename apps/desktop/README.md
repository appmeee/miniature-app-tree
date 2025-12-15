# AppMeee Desktop

Electron companion application for macOS. Provides native iMessage access, Matrix E2E encryption, and platform bridge management.

## Tech Stack

| Component | Technology |
|-----------|------------|
| Framework | Electron 25 |
| Build | esbuild |
| Packaging | electron-builder |
| IPC | Electron IPC with context isolation |
| Native | Swift, C++ (node-addon-api) |

## Directory Structure

```
apps/desktop/
├── src/
│   ├── main/
│   │   ├── index.ts                    # Main process entry, IPC handlers
│   │   └── services/
│   │       ├── api-server.ts           # Express + Socket.io server
│   │       ├── nextjs-server.ts        # Embedded Next.js (production)
│   │       ├── imessage-service.ts     # iMessage polling service
│   │       ├── message-sync.ts         # Message synchronization
│   │       ├── discord-login.ts        # Discord OAuth flow
│   │       ├── slack-login.ts          # Slack OAuth flow
│   │       ├── imessage/               # iMessage bridge
│   │       │   ├── bridge/             # Bridge protocol
│   │       │   ├── registration/       # Appservice registration
│   │       │   └── native/             # Swift/C++ bindings
│   │       └── matrix/
│   │           ├── matrix-service.ts   # Matrix client
│   │           ├── bridge-manager.ts   # Bridge orchestration
│   │           ├── encryption-service.ts
│   │           ├── imessage-bridge.ts
│   │           └── mautrix-imessage-service.ts
│   └── preload/
│       └── index.ts                    # Context bridge API
├── resources/
│   ├── bridges/                        # Bridge binaries and configs
│   │   └── imessage/
│   ├── certs/                          # HTTPS certificates
│   └── web/                            # Bundled Next.js app (build artifact)
├── assets/                             # App icons
├── scripts/                            # Build utilities
│   ├── convert-icon.mjs
│   ├── copy-deps.js
│   └── copy-web-build.js
└── esbuild.config.mjs                  # Build configuration
```

## Commands

```bash
pnpm dev              # Build and run in development
pnpm dev:watch        # Watch mode with auto-reload
pnpm build            # Compile TypeScript (esbuild)
pnpm build:all        # Build main + preload + native
pnpm build:native     # Compile Swift/C++ modules
pnpm copy:web         # Copy web app build to resources
pnpm dist             # Package as DMG
pnpm type-check       # TypeScript validation
```

## Main Process

Entry point: `src/main/index.ts`

### Responsibilities

- Window management with security settings
- IPC handler registration
- System tray integration
- Protocol handler (`appmeee://` for OAuth callbacks)
- Service lifecycle management

### Security Configuration

```typescript
webPreferences: {
  sandbox: true,
  contextIsolation: true,
  nodeIntegration: false,
  preload: path.join(__dirname, 'preload.js'),
}
```

These settings must not be disabled. They prevent the renderer from accessing Node.js APIs directly.

## IPC Handlers

Communication between renderer and main process uses `ipcMain.handle()`.

### Handler Categories

| Category | Handlers |
|----------|----------|
| App | `get-app-version`, `minimize-to-tray`, `get-settings`, `set-settings` |
| Matrix | `matrix:initialize`, `matrix:isConnected`, `matrix:getRooms`, `matrix:sendMessage` |
| Bridges | `bridge:enable`, `bridge:disable`, `bridge:getStatus`, `bridge:startQRLogin` |
| iMessage | `mautrix-imessage:initialize`, `mautrix-imessage:getStatus`, `mautrix-imessage:sendMessage` |
| Encryption | `encryption:backupKeys`, `encryption:importKeys`, `encryption:verifyDevice` |

### Adding an IPC Handler

```typescript
// In src/main/index.ts
ipcMain.handle('service:action', async (event, arg1, arg2) => {
  if (!arg1) {
    throw new Error('arg1 required')
  }
  return await myService.doAction(arg1, arg2)
})
```

### Renderer Usage

```typescript
// In web app (via preload)
const result = await window.electron.invoke('service:action', arg1, arg2)
```

## Preload Script

Location: `src/preload/index.ts`

Exposes a limited API to the renderer via `contextBridge`:

```typescript
contextBridge.exposeInMainWorld('electron', {
  invoke: (channel: string, ...args: unknown[]) =>
    ipcRenderer.invoke(channel, ...args),
  on: (channel: string, callback: (...args: unknown[]) => void) => {
    ipcRenderer.on(channel, (event, ...args) => callback(...args))
  },
  removeListener: (channel: string, callback: (...args: unknown[]) => void) => {
    ipcRenderer.removeListener(channel, callback)
  },
})
```

## Services

### API Server

`src/main/services/api-server.ts`

Express + Socket.io server for web app communication:

```
GET  /api/status              # Health check
POST /api/messages/send       # Send via native bridge
WS   /socket.io               # Real-time events
```

### Matrix Service

`src/main/services/matrix/matrix-service.ts`

Full matrix-js-sdk client with:
- Room management
- Message encryption (Megolm)
- Device verification
- Key backup/restore

### Bridge Manager

`src/main/services/matrix/bridge-manager.ts`

Orchestrates platform bridges:

| Bridge | Implementation |
|--------|----------------|
| iMessage | Native macOS via mautrix-imessage subprocess |
| WhatsApp | Mautrix container (Docker/Podman) |
| Discord | Direct API client |
| Slack | Direct API client |
| Gmail | Google API client |

### mautrix-imessage Service

`src/main/services/matrix/mautrix-imessage-service.ts`

Manages the mautrix-imessage bridge subprocess:
- Starts bridge binary with configuration
- Monitors process health
- Handles Matrix appservice protocol
- Routes messages between iMessage and Matrix

## Native Modules

### iMessage Access

Location: `src/main/services/imessage/native/`

| Component | Purpose |
|-----------|---------|
| Swift Library | macOS Messages framework access |
| C++ Binding | node-addon-api wrapper |
| `build.sh` | Native compilation script |

### Requirements

- macOS only
- Xcode Command Line Tools
- Full Disk Access permission

### Building

```bash
pnpm build:native
# Executes: cd src/main/services/imessage/native && ./build.sh
```

## Build Process

### Development

```bash
pnpm dev
```

1. Compiles TypeScript with esbuild
2. Launches Electron with DevTools enabled
3. Connects to web app at `https://localhost:3000`

### Production

```bash
pnpm dist
```

1. Builds web app (`cd ../web && pnpm build`)
2. Copies web build to `resources/web/`
3. Compiles TypeScript
4. Builds native modules
5. Packages with electron-builder
6. Outputs DMG to `release/`

### electron-builder Configuration

In `package.json` under `"build"`:

```json
{
  "appId": "com.appmeee.desktop",
  "mac": {
    "target": "dmg",
    "hardenedRuntime": true,
    "entitlements": "...",
    "category": "public.app-category.productivity"
  },
  "extraResources": [
    { "from": "resources/", "to": "." }
  ]
}
```

## macOS Permissions

### Required

**Full Disk Access**
- Required for iMessage database access
- System Settings > Privacy and Security > Full Disk Access
- Add AppMeee Desktop

### Requesting at Runtime

The app checks permissions on launch and prompts if missing:

```typescript
import { systemPreferences } from 'electron'

const hasAccess = systemPreferences.isTrustedAccessibilityClient(false)
```

## Environment

### Web App Connection

| Mode | URL |
|------|-----|
| Development | `https://localhost:3000` |
| Production | `https://www.voxmatch.org` or embedded |

The web app serves as the landing page and authentication portal. The desktop app handles native integrations (iMessage, Matrix bridges) while connecting to the web app for the UI.

### Features Split

| Feature | Desktop | Web |
|---------|---------|-----|
| iMessage access | ✅ Native | ❌ |
| Matrix E2E encryption | ✅ Full | ✅ Via desktop |
| Push notifications | ✅ Electron API | ✅ Browser API |
| OAuth flows | ✅ Protocol handler | ✅ Redirect |
| Background sync | ✅ Always running | ❌ Serverless |
| Dock badge | ✅ macOS native | ❌ |

## Debugging

### Main Process

```bash
NODE_ENV=development pnpm dev
# Logs output to terminal
```

### Renderer Process

- DevTools: `Cmd+Option+I`
- Menu: View > Toggle Developer Tools

### Native Module Issues

```bash
# Rebuild native modules
pnpm build:native

# Check for missing dependencies
otool -L src/main/services/imessage/native/build/*.node
```

## Troubleshooting

**iMessage not working**
1. Verify Full Disk Access is granted
2. Check Messages.app is configured
3. Restart the app after granting permissions

**Native module crash**
```bash
pnpm build:native
```

**Certificate errors**
Regenerate localhost certificates in `resources/certs/`

**Bridge not connecting**
Check bridge subprocess logs in Console.app or terminal output
