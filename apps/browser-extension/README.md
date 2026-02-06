# AppMeee Browser Extension

Chrome extension for secure credential capture from messaging platforms. Enables OAuth token transfer to AppMeee without disrupting existing sessions.

## Architecture Overview

```mermaid
graph TB
    subgraph "Browser Extension"
        BG[Background Script<br/>Service Worker]
        CS_S[Content Script<br/>Slack]
        CS_D[Content Script<br/>Discord]
        CS_G[Content Script<br/>Gmail]
        CS_O[Content Script<br/>Outlook]
        CS_A[Content Script<br/>AppMeee]
        POPUP[Popup UI]
    end

    subgraph "Platform Pages"
        SLACK[Slack Web]
        DISCORD[Discord Web]
        GMAIL[Gmail]
        OUTLOOK[Outlook]
    end

    subgraph "AppMeee"
        WEB[Web App Tab]
        REACT[React App]
    end

    CS_S -->|Captures tokens| BG
    CS_D -->|Captures tokens| BG
    CS_G -->|Captures tokens| BG
    CS_O -->|Captures tokens| BG
    BG -->|Sends credentials| CS_A
    CS_A -->|Bridges to| REACT
    POPUP --> BG
    CS_S --> SLACK
    CS_D --> DISCORD
    CS_G --> GMAIL
    CS_O --> OUTLOOK
    WEB --> CS_A
```

## Features

- **Send to AppMeee button** - Appears on supported platforms after login
- **Auto-detection** - Finds your open AppMeee tab (localhost or production)
- **No redirect** - Credentials sent directly to existing tab
- **Secure** - Credentials cleared after 5 minutes
- **Obfuscated** - Production build uses JavaScript obfuscation

## Supported Platforms

| Platform | Capture Method    | Data Captured             |
| -------- | ----------------- | ------------------------- |
| Slack    | Cookie extraction | OAuth token, workspace ID |
| Discord  | Cookie extraction | Session token             |
| Gmail    | Cookie extraction | Auth cookies              |
| Outlook  | Cookie extraction | Auth cookies              |

## Directory Structure

```
apps/browser-extension/
├── manifest.json          # Extension configuration (Manifest V3)
├── background.js          # Service worker (handles cookies, messaging)
├── content-slack.js       # Injects button on Slack
├── content-discord.js     # Injects button on Discord
├── content-gmail.js       # Injects button on Gmail
├── content-outlook.js     # Injects button on Outlook
├── content-appmeee.js     # Bridges extension to React app
├── popup.html             # Extension popup UI
├── popup.js               # Popup logic
├── icons/                 # Extension icons
│   ├── icon16.png
│   ├── icon48.png
│   └── icon128.png
└── scripts/
    └── build.js           # Build script with obfuscation
```

## Credential Flow

```mermaid
sequenceDiagram
    participant U as User
    participant P as Platform (Slack/Discord)
    participant CS as Content Script
    participant BG as Background Script
    participant A as AppMeee Tab

    U->>P: Logs into platform
    U->>CS: Clicks "Send to AppMeee"
    CS->>BG: Request credential capture
    BG->>BG: Extract cookies
    BG->>BG: Store temporarily (5 min TTL)
    BG->>A: Find AppMeee tab
    BG->>A: chrome.tabs.sendMessage(credentials)
    A->>A: content-appmeee.js receives
    A->>A: window.postMessage to React
    A->>U: Show success notification
```

## Installation

### From Release (Recommended)

1. Download the latest `appmeee-connector-v*.zip` from [Releases](https://github.com/DrDrewCain/miniature-app-tree/releases)
2. Unzip the file
3. Open Chrome and go to `chrome://extensions/`
4. Enable "Developer mode" (top right)
5. Click "Load unpacked"
6. Select the unzipped folder

### From Source (Development)

```bash
cd apps/browser-extension
pnpm install
pnpm build
```

Then load the `dist/` folder as an unpacked extension.

## Usage

```mermaid
graph LR
    A[Open AppMeee] --> B[Open Platform Tab]
    B --> C[Log In]
    C --> D[Click Send to AppMeee]
    D --> E[Credentials Transferred]
    E --> F[AppMeee Tab Focused]
```

1. Open AppMeee in a browser tab (localhost:3000 or appmeee.com)
2. Go to Slack, Discord, Gmail, or Outlook in another tab
3. Log in to your account
4. Click the "Send to AppMeee" button that appears
5. The extension will send your credentials to AppMeee and focus that tab

## Development

### Building

```bash
pnpm install    # Install dependencies
pnpm build      # Build with obfuscation
pnpm clean      # Remove dist folder
```

The build output goes to `dist/` and includes:

- Obfuscated JavaScript files
- Static assets (manifest, HTML, icons)
- Ready-to-distribute ZIP file

### Loading for Development

For development without obfuscation, load the extension folder directly:

1. Go to `chrome://extensions/`
2. Enable "Developer mode"
3. Click "Load unpacked"
4. Select `apps/browser-extension/` (not `dist/`)

### Debugging

**Background Script (Service Worker)**

1. Go to `chrome://extensions/`
2. Find AppMeee Connector
3. Click "Inspect views: service worker"

**Content Scripts**

1. Open DevTools on the platform page (Slack, Discord, etc.)
2. Check the Console for extension logs
3. Content scripts run in isolated world but share DOM

**Popup**

1. Click the extension icon
2. Right-click the popup
3. Select "Inspect"

## Security

### Credential Protection

```mermaid
graph TB
    CAPTURE[Credential Capture] --> STORE[Temp Storage]
    STORE -->|5 min TTL| CLEAR[Auto Clear]
    STORE -->|On transfer| CLEAR
    CAPTURE -->|User click only| VALIDATE[Validate Origin]
    VALIDATE --> SEND[Send to AppMeee]
```

- Credentials only captured on user click (not automatic)
- Credentials sent via `chrome.tabs.sendMessage` (secure IPC)
- Pending credentials auto-cleared after 5 minutes
- Uses Chrome's secure storage APIs
- No credentials stored in localStorage

### Permissions (manifest.json)

```json
{
  "permissions": ["cookies", "activeTab", "storage", "tabs"],
  "host_permissions": [
    "*://slack.com/*",
    "*://discord.com/*",
    "*://mail.google.com/*",
    "*://outlook.live.com/*",
    "*://localhost:3000/*",
    "*://appmeee.com/*"
  ]
}
```

### Build Security

Production builds use JavaScript obfuscation to protect logic:

```javascript
// scripts/build.js
const obfuscatorOptions = {
  compact: true,
  controlFlowFlattening: true,
  deadCodeInjection: true,
  stringArray: true,
  stringArrayEncoding: ["base64"],
  stringArrayThreshold: 0.75,
};
```

## API Reference

### Background Script Messages

| Message                | Direction    | Description                   |
| ---------------------- | ------------ | ----------------------------- |
| `CAPTURE_CREDENTIALS`  | Content → BG | Request credential extraction |
| `CREDENTIALS_CAPTURED` | BG → Content | Credentials ready             |
| `SEND_TO_APPMEEE`      | BG → AppMeee | Transfer credentials          |
| `CLEAR_PENDING`        | Any → BG     | Clear stored credentials      |

### Content Script Events

```javascript
// Slack content script
window.addEventListener("appmeee-capture", (event) => {
  chrome.runtime.sendMessage({
    type: "CAPTURE_CREDENTIALS",
    platform: "slack",
  });
});

// AppMeee content script
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === "CREDENTIALS_RECEIVED") {
    window.postMessage(
      {
        type: "APPMEEE_CREDENTIALS",
        credentials: message.credentials,
      },
      "*",
    );
  }
});
```

## Manifest V3 Compatibility

This extension uses Manifest V3:

- **Service Worker**: Background script runs as service worker (no persistent background page)
- **Declarative Content**: Content scripts injected declaratively
- **Host Permissions**: Separate from base permissions
- **CSP Compliance**: Build process avoids dynamic code execution for Content Security Policy compliance

## Troubleshooting

| Issue                        | Solution                                                    |
| ---------------------------- | ----------------------------------------------------------- |
| Button not appearing         | Refresh the platform page after extension install           |
| AppMeee tab not found        | Ensure AppMeee is open in a tab (not just a window)         |
| Credentials not transferring | Check Console for errors, ensure both tabs are same profile |
| Extension not loading        | Check for manifest errors in chrome://extensions            |
| Obfuscation errors           | Run `pnpm clean && pnpm build`                              |
