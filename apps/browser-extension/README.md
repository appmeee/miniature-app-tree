# AppMeee Browser Extension

Chrome extension for connecting Slack and Discord to AppMeee without disrupting your Matrix connection.

## Features

- **Send to AppMeee button** - Appears on Slack and Discord after logging in
- **Auto-detection** - Automatically finds your open AppMeee tab (local or production)
- **No redirect** - Credentials are sent directly to the existing tab
- **Secure** - Credentials are only stored temporarily and cleared after 5 minutes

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

1. Open AppMeee in a browser tab (localhost:3000 or appmeee.com)
2. Go to Slack or Discord in another tab
3. Log in to your account
4. Click the "Send to AppMeee" button that appears
5. The extension will send your credentials to AppMeee and focus that tab

## Development

### Project Structure

```
apps/browser-extension/
├── background.js          # Service worker (handles cookies, messaging)
├── content-slack.js       # Injects button on Slack
├── content-discord.js     # Injects button on Discord
├── content-appmeee.js     # Bridges extension to React app
├── popup.html/js          # Extension popup UI
├── manifest.json          # Extension configuration
├── icons/                 # Extension icons
└── scripts/
    └── build.js           # Build script with obfuscation
```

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

## Security

- Credentials are only captured when the user clicks "Send to AppMeee"
- Credentials are sent directly to the AppMeee tab via `chrome.tabs.sendMessage`
- Pending credentials are automatically cleared after 5 minutes
- The extension uses Chrome's secure storage APIs
