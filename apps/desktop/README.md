# AppMeee Desktop

Electron companion application for macOS. Provides native iMessage access, Matrix E2E encryption, and platform bridge management.

## Architecture Overview

```mermaid
graph TB
    subgraph "Electron App"
        MAIN[Main Process]
        PRELOAD[Preload Script]
        RENDERER[Renderer<br/>Web App UI]
    end

    subgraph "Main Process Services"
        API[API Server<br/>Express + Socket.io]
        MATRIX[Matrix Service]
        BRIDGE[Bridge Manager]
        IMSG[iMessage Service]
        ENC[Encryption Service]
    end

    subgraph "Native Layer"
        SWIFT[Swift Library]
        CPP[C++ Bindings]
        MACOS[macOS Messages.app]
    end

    subgraph "External"
        WEB[Web App]
        SYNAPSE[Matrix Synapse]
        BRIDGES[Mautrix Bridges]
    end

    MAIN --> API
    MAIN --> MATRIX
    MAIN --> BRIDGE
    MAIN --> IMSG
    MAIN --> ENC
    PRELOAD --> MAIN
    RENDERER --> PRELOAD

    IMSG --> SWIFT
    SWIFT --> CPP
    CPP --> MACOS

    API --> WEB
    MATRIX --> SYNAPSE
    BRIDGE --> BRIDGES
```

## Tech Stack

| Component | Technology                          |
| --------- | ----------------------------------- |
| Framework | Electron 25                         |
| Build     | esbuild                             |
| Packaging | electron-builder                    |
| IPC       | Electron IPC with context isolation |
| Native    | Swift, C++ (node-addon-api)         |
| Server    | Express, Socket.io                  |
| Matrix    | matrix-js-sdk                       |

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

## IPC Communication

```mermaid
sequenceDiagram
    participant R as Renderer (Web App)
    participant P as Preload Script
    participant M as Main Process
    participant S as Service

    R->>P: window.electron.invoke('matrix:sendMessage', ...)
    P->>M: ipcRenderer.invoke('matrix:sendMessage', ...)
    M->>S: MatrixService.sendMessage(...)
    S-->>M: Result / Error
    M-->>P: Response
    P-->>R: Promise resolves
```

### Handler Categories

| Category       | Handlers                                                                                                                          |
| -------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| **App**        | `get-app-version`, `minimize-to-tray`, `get-settings`, `set-settings`                                                             |
| **Matrix**     | `matrix:initialize`, `matrix:isConnected`, `matrix:getRooms`, `matrix:joinRoom`, `matrix:sendMessage`, `matrix:sync`              |
| **Bridges**    | `bridge:enable`, `bridge:disable`, `bridge:getStatus`, `bridge:startQRLogin`, `bridge:sendMessage`                                |
| **iMessage**   | `mautrix-imessage:initialize`, `mautrix-imessage:getStatus`, `mautrix-imessage:sendMessage`, `mautrix-imessage:getRoomForContact` |
| **Encryption** | `encryption:backupKeys`, `encryption:importKeys`, `encryption:verifyDevice`                                                       |

### Adding an IPC Handler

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

### Renderer Usage

```typescript
// In web app (via preload)
const result = await window.electron.invoke("my-service:action", arg1, arg2);
```

## Services Architecture

```mermaid
graph LR
    subgraph "API Server"
        EXPRESS[Express HTTP]
        SOCKET[Socket.io WS]
    end

    subgraph "Matrix Service"
        CLIENT[matrix-js-sdk Client]
        ROOMS[Room Manager]
        CRYPTO[Olm Crypto]
    end

    subgraph "Bridge Manager"
        BM[Bridge Orchestrator]
        IM[iMessage Bridge]
        WA[WhatsApp Bridge]
        SL[Slack Bridge]
        DC[Discord Bridge]
    end

    EXPRESS --> CLIENT
    SOCKET --> ROOMS
    CLIENT --> CRYPTO
    BM --> IM
    BM --> WA
    BM --> SL
    BM --> DC
```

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

- Room management (create, join, leave)
- Message sending/receiving
- Megolm session handling (E2E encryption)
- Device verification (emoji/QR)
- Cross-signing

### Bridge Manager

`src/main/services/matrix/bridge-manager.ts`

Orchestrates platform bridges:

| Bridge   | Method                                       |
| -------- | -------------------------------------------- |
| iMessage | Native macOS via mautrix-imessage subprocess |
| WhatsApp | Mautrix container (Docker/Podman)            |
| Discord  | Direct API client + mautrix-discord          |
| Slack    | Direct API client + mautrix-slack            |
| Gmail    | Google API client                            |
| Signal   | Mautrix container                            |
| LinkedIn | Mautrix container                            |

### mautrix-imessage Service

`src/main/services/matrix/mautrix-imessage-service.ts`

Manages the mautrix-imessage bridge subprocess:

- Starts bridge binary with configuration
- Monitors process health
- Handles Matrix appservice protocol
- Routes messages between iMessage and Matrix

## Native Modules

### iMessage Access Architecture

```mermaid
graph TB
    subgraph "Node.js Layer"
        IMSG_SVC[iMessage Service]
        ADDON[Native Addon]
    end

    subgraph "C++ Layer"
        NAPI[node-addon-api]
        SWIFT_CALL[Swift Interop]
    end

    subgraph "Swift Layer"
        SWIFT_LIB[Swift Library]
        MSG_FW[Messages Framework]
    end

    subgraph "macOS"
        MSG_DB[(Messages Database)]
        MSG_APP[Messages.app]
    end

    IMSG_SVC --> ADDON
    ADDON --> NAPI
    NAPI --> SWIFT_CALL
    SWIFT_CALL --> SWIFT_LIB
    SWIFT_LIB --> MSG_FW
    MSG_FW --> MSG_DB
    MSG_FW --> MSG_APP
```

Location: `src/main/services/imessage/native/`

| Component     | Purpose                           |
| ------------- | --------------------------------- |
| Swift Library | Accesses macOS Messages framework |
| C++ Binding   | node-addon-api wrapper            |
| `build.sh`    | Compiles native code              |

### Requirements

- macOS only
- Full Disk Access permission (System Preferences > Security & Privacy)
- Xcode Command Line Tools

### Building Native Modules

```bash
pnpm build:native
# Runs: cd src/main/services/imessage/native && ./build.sh
```

## Security

### Electron Security Settings

```typescript
webPreferences: {
  sandbox: true,
  contextIsolation: true,
  nodeIntegration: false,
  preload: path.join(__dirname, 'preload.js'),
}
```

**Never disable these settings** - they prevent the renderer from accessing Node.js APIs directly.

### Preload Script

Location: `src/preload/index.ts`

Exposes a limited API to the renderer via `contextBridge`:

```typescript
contextBridge.exposeInMainWorld("electron", {
  invoke: (channel: string, ...args: unknown[]) =>
    ipcRenderer.invoke(channel, ...args),
  on: (channel: string, callback: (...args: unknown[]) => void) => {
    ipcRenderer.on(channel, (event, ...args) => callback(...args));
  },
  removeListener: (channel: string, callback: (...args: unknown[]) => void) => {
    ipcRenderer.removeListener(channel, callback);
  },
});
```

## Build & Distribution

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
  "extraResources": [{ "from": "resources/", "to": "." }]
}
```

## macOS Permissions

### Required Permissions

```mermaid
graph LR
    APP[AppMeee Desktop]
    FDA[Full Disk Access]
    MSG[Messages Database]

    APP -->|Requires| FDA
    FDA -->|Grants access to| MSG
```

**Full Disk Access**

- Required for iMessage database access (`~/Library/Messages/chat.db`)
- System Settings > Privacy & Security > Full Disk Access
- Add AppMeee Desktop to the list

### Runtime Permission Check

```typescript
import { systemPreferences } from "electron";

const hasAccess = systemPreferences.isTrustedAccessibilityClient(false);
```

## Environment

### Web App Connection

| Mode        | URL                               |
| ----------- | --------------------------------- |
| Development | `https://localhost:3000`          |
| Production  | Embedded or `https://appmeee.com` |

### Feature Distribution

| Feature               | Desktop          | Web         |
| --------------------- | ---------------- | ----------- |
| iMessage access       | Native           | Via Desktop |
| Matrix E2E encryption | Full             | Via Desktop |
| Push notifications    | Electron API     | Browser API |
| OAuth flows           | Protocol handler | Redirect    |
| Background sync       | Always running   | Serverless  |
| Dock badge            | macOS native     | -           |
| System tray           | Native           | -           |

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

| Issue                 | Solution                                         |
| --------------------- | ------------------------------------------------ |
| iMessage not working  | Grant Full Disk Access in System Preferences     |
| Native module crash   | Rebuild with `pnpm build:native`                 |
| Can't connect to web  | Check web app is running on HTTPS                |
| Certificate errors    | Regenerate localhost certs in `resources/certs/` |
| Bridge not connecting | Check bridge subprocess logs in Console.app      |
