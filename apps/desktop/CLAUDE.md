# AppMeee Desktop

Electron companion app for macOS. Provides native access to iMessage, Matrix E2E encryption, and platform bridges.

## Architecture

```
apps/desktop/
├── src/
│   ├── main/
│   │   ├── index.ts              # Main process + IPC handlers
│   │   └── services/
│   │       ├── api-server.ts     # Express + Socket.io server
│   │       ├── nextjs-server.ts  # Embedded Next.js (production)
│   │       ├── imessage-service.ts
│   │       ├── message-sync.ts
│   │       ├── discord-login.ts
│   │       ├── imessage/         # Native bindings
│   │       │   └── native/       # C++/Swift code
│   │       └── matrix/
│   │           ├── matrix-service.ts
│   │           ├── bridge-manager.ts
│   │           ├── imessage-bridge.ts
│   │           ├── gmail-bridge.ts
│   │           └── encryption-service.ts
│   └── preload/
│       └── index.ts              # Context bridge
├── esbuild.config.mjs            # Build configuration
└── resources/                    # Bundled assets
```

## Commands

```bash
pnpm dev                    # Build + run in dev mode
pnpm dev:watch              # Watch mode with hot reload
pnpm build                  # Production build (esbuild)
pnpm build:native           # Build Swift/C++ modules
pnpm dist                   # Package as DMG
pnpm type-check             # TypeScript validation
```

## Main Process

Entry point: `@src/main/index.ts`

### Responsibilities

| Component         | Purpose                              |
| ----------------- | ------------------------------------ |
| Window Management | BrowserWindow with security settings |
| IPC Handlers      | Communication with renderer process  |
| Tray Icon         | System tray integration              |
| Protocol Handlers | OAuth callback URLs (`appmeee://`)   |

### Security Settings

```typescript
webPreferences: {
  sandbox: true,
  contextIsolation: true,
  nodeIntegration: false,
  preload: path.join(__dirname, 'preload.js')
}
```

**Never disable these settings** - they prevent renderer from accessing Node.js APIs directly.

## IPC Handlers

All IPC via `ipcMain.handle()`. Renderer calls via `window.electron.invoke()`.

### Handler Categories

| Category       | Handlers                                                                                                                      |
| -------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| **App**        | `get-app-version`, `minimize-to-tray`, `get-settings`, `set-settings`                                                         |
| **Matrix**     | `matrix:initialize`, `matrix:isConnected`, `matrix:getRooms`, `matrix:joinRoom`, `matrix:sendMessage`, `matrix:sync`          |
| **Bridges**    | `bridge:enable`, `bridge:disable`, `bridge:getStatus`, `bridge:startQRLogin`, `bridge:sendMessage`                            |
| **iMessage**   | `imessage-bridge:initialize`, `imessage-bridge:getStatus`, `imessage-bridge:sendMessage`, `imessage-bridge:getRoomForContact` |
| **Encryption** | `encryption:backupKeys`, `encryption:importKeys`, `encryption:verifyDevice`                                                   |

### Adding New IPC Handler

```typescript
// In src/main/index.ts
ipcMain.handle("my-service:action", async (event, arg1, arg2) => {
  // Validate inputs
  if (!arg1) throw new Error("arg1 required");

  // Call service
  const result = await myService.doAction(arg1, arg2);

  return result;
});
```

## Services

### API Server (`@services/api-server.ts`)

Express + Socket.io server on localhost. Web app connects here for native features.

```typescript
// REST endpoints
GET  /api/status           # Health check
POST /api/messages/send    # Send via native bridge

// Socket.io events
socket.on('sync-request', ...)   # Web requests sync
socket.emit('new-message', ...)  # Push to web
```

### Matrix Service (`@services/matrix/matrix-service.ts`)

Full matrix-js-sdk client with E2E encryption:

- Room management (create, join, leave)
- Message sending/receiving
- Megolm session handling
- Device verification (emoji/QR)

### Bridge Manager (`@services/matrix/bridge-manager.ts`)

Orchestrates bridges to external platforms via Matrix:

| Bridge   | Method                                   |
| -------- | ---------------------------------------- |
| iMessage | Native macOS (requires Full Disk Access) |
| WhatsApp | Mautrix container                        |
| Discord  | Direct API                               |
| Slack    | Direct API                               |
| Gmail    | Google API                               |
| Telegram | Mautrix container                        |
| Signal   | Mautrix container                        |

## Native Modules

### iMessage Access

Location: `@src/main/services/imessage/native/`

| Component     | Purpose                           |
| ------------- | --------------------------------- |
| Swift Library | Accesses macOS Messages framework |
| C++ Binding   | node-addon-api wrapper            |
| `build.sh`    | Compiles native code              |

**Requirements:**

- macOS only
- Full Disk Access permission (System Preferences → Security & Privacy)
- Xcode Command Line Tools

### Building Native Modules

```bash
pnpm build:native
# Runs: cd src/main/services/imessage/native && ./build.sh
```

## Build & Distribution

### Development

```bash
pnpm dev
# 1. Compiles TypeScript with esbuild
# 2. Launches Electron with DevTools
```

### Production

```bash
pnpm dist
# 1. Builds web app
# 2. Compiles TypeScript
# 3. Builds native modules
# 4. Creates DMG in release/ folder
```

### electron-builder Config

In `package.json` under `"build"`:

- **Code signing**: macOS entitlements for hardened runtime
- **Full Disk Access**: Required for iMessage
- **Resources**: Bundles web build, certs, native modules
- **ASAR**: Enabled with native modules unpacked

## Preload Script

Location: `@src/preload/index.ts`

Exposes safe APIs to renderer via `contextBridge`:

```typescript
// In preload
contextBridge.exposeInMainWorld("electron", {
  invoke: (channel, ...args) => ipcRenderer.invoke(channel, ...args),
  on: (channel, callback) => ipcRenderer.on(channel, callback),
});

// In renderer (web app)
const version = await window.electron.invoke("get-app-version");
```

## Environment

### Connection to Web App

| Environment | URL                          |
| ----------- | ---------------------------- |
| Development | `https://localhost:3000`     |
| Production  | `https://appmeee.vercel.app` |

Configure via app settings or `electron-store`.

## Debugging

### Main Process

```bash
NODE_ENV=development pnpm start
# Logs appear in terminal
```

### Renderer Process

- Open DevTools: `Cmd+Option+I`
- Or: View → Toggle Developer Tools

### Common Issues

| Issue                | Solution                                     |
| -------------------- | -------------------------------------------- |
| iMessage not working | Grant Full Disk Access in System Preferences |
| Native module crash  | Rebuild with `pnpm build:native`             |
| Can't connect to web | Check web app is running on HTTPS            |
| Certificate errors   | Regenerate localhost certs                   |

## Singleton Pattern

Services use singleton pattern for shared state:

```typescript
let matrixService: MatrixService | null = null;

export function getMatrixService(): MatrixService {
  if (!matrixService) {
    matrixService = new MatrixService();
  }
  return matrixService;
}
```
