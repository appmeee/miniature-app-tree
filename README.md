# AppMeee

A unified messaging platform for busy professionals. Aggregates iMessage, Discord, Slack, and Gmail into a single inbox with AI-powered smart replies and end-to-end encryption.

## Overview

AppMeee consolidates your messaging platforms into one interface. Instead of switching between apps, view and respond to all conversations from a single dashboard. The desktop companion app enables iMessage access from any device while keeping messages secure on your Mac.

## Features

**Unified Inbox**
- View messages from all platforms in one timeline
- Search across all conversations with OmniSearch (⌘K)
- Consistent UI regardless of source platform
- Drag and drop file attachments

**Email Reader**
- Editorial-style dark theme optimized for readability
- Full keyboard navigation (j/k to navigate, Enter to open, Escape to close)
- Compose emails with CC/BCC support
- HTML email rendering with automatic preview text extraction
- Threaded conversation view

**iMessage Integration**
- Access iMessage through the macOS desktop app
- Messages stay local on your machine
- Rich features: reactions, typing indicators, edit/unsend
- Voice message recording and playback

**Discord Voice**
- Join Discord voice channels from the web app
- WebRTC relay powered by LiveKit
- Mute/deafen controls

**Smart Replies**
- AI-generated reply suggestions
- Context-aware responses
- One-click send

**Internationalization (i18n)**
- Multi-language support (English, Spanish, French, German, Japanese)
- Locale-prefixed URLs (`/en/app`, `/es/app`, `/jpn/app`, etc.)
- Auto-detection from browser language
- Comprehensive accessibility translations

**Push Notifications**
- Browser notifications via Web Push API
- Per-channel notification preferences
- Do Not Disturb scheduling
- Sound toggle with notification filters

**Security**
- Device verification UI for encryption setup
- OAuth tokens encrypted at rest (AES-256-GCM)
- Zero-trust architecture with continuous verification
- Client-side recovery key encryption
- Cross-browser extension support for secure OAuth flows

## Quick Start

### Prerequisites

- Node.js 18 or higher
- pnpm 10 or higher
- Podman or Docker (for Matrix infrastructure)
- macOS (required for iMessage integration)

### Setup

```bash
git clone https://github.com/DrDrewCain/miniature-app-tree.git
cd miniature-app-tree
./scripts/appmeee.sh setup
```

The setup script will:
1. Verify prerequisites
2. Install dependencies
3. Create environment files
4. Initialize the database
5. Start Matrix homeserver

### Running

```bash
# Start everything (web + desktop + Matrix)
./scripts/appmeee.sh dev

# Web app only
./scripts/appmeee.sh dev web

# Desktop app only
./scripts/appmeee.sh dev desktop
```

### Commands

| Command | Description |
|---------|-------------|
| `./scripts/appmeee.sh setup` | Initial setup |
| `./scripts/appmeee.sh dev` | Development mode |
| `./scripts/appmeee.sh build` | Production build |
| `./scripts/appmeee.sh start` | Start production |
| `./scripts/appmeee.sh stop` | Stop all services |
| `./scripts/appmeee.sh status` | Service status |
| `./scripts/appmeee.sh logs` | View logs |
| `./scripts/appmeee.sh reset` | Reset to clean state |

## Project Structure

```
AppMeee/
├── apps/
│   ├── web/              # Next.js web application
│   │   └── e2e/          # Playwright E2E tests
│   └── desktop/          # Electron macOS companion
├── docker/               # Matrix Synapse configuration
├── packages/             # Shared packages
└── scripts/              # Setup and utility scripts
```

## Configuration

After setup, configure `apps/web/.env.local`:

```bash
# Required
DATABASE_URL=postgresql://user:pass@host:5432/db
NEXTAUTH_SECRET=           # openssl rand -base64 32
ENCRYPTION_KEY=            # openssl rand -hex 32

# Realtime (Supabase)
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=

# OAuth Integrations
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
DISCORD_CLIENT_ID=
DISCORD_CLIENT_SECRET=
SLACK_CLIENT_ID=
SLACK_CLIENT_SECRET=

# AI Features
OPENAI_API_KEY=
```

## Deployment

### Web Application

**Vercel (Recommended)**

1. Connect repository to Vercel
2. Set environment variables in project settings
3. Deploy

**Self-Hosted**

```bash
./scripts/appmeee.sh build
./scripts/appmeee.sh start
```

The web app runs on port 3000 by default.

### Matrix Infrastructure

For production, configure `docker/synapse/.env`:

```bash
MATRIX_SERVER_NAME=your-domain.com
DATABASE_PASSWORD=secure-password
SYNAPSE_REGISTRATION_SECRET=    # openssl rand -hex 32
```

Then start the infrastructure:

```bash
cd docker/synapse
podman-compose up -d
```

### Desktop Application

Build the macOS DMG:

```bash
cd apps/desktop
pnpm dist
```

The installer will be in `apps/desktop/release/`.

**Distribution Requirements:**
- Apple Developer certificate for code signing
- Notarization for Gatekeeper approval

## Architecture

### Message Flow

```
┌─────────────┐     ┌─────────────┐     ┌─────────────┐
│   Discord   │────▶│             │────▶│   Web App   │
│   Slack     │────▶│  Unified    │────▶│             │
│   Gmail     │────▶│  Message    │────▶│  Desktop    │
│   iMessage  │────▶│  Store      │────▶│  App        │
└─────────────┘     └─────────────┘     └─────────────┘
```

Each platform connects via its native API (OAuth for cloud services, local access for iMessage). Messages are normalized into a unified format for consistent display and search.

### Data Model

```
User --> Channel --> Conversation --> Message
```

- **Channel**: Connected platform (Discord, Slack, Gmail, iMessage)
- **Conversation**: Unified thread that may span platforms
- **Message**: Individual message with platform-specific metadata stored in JSON fields

## Integrations

| Platform | Method | Status |
|----------|--------|--------|
| iMessage | Native macOS access | ✅ Available |
| Discord | OAuth + API + Voice | ✅ Available |
| Slack | OAuth + API | ✅ Available |
| Gmail | Google OAuth | ✅ Available |
| Matrix | Native client | ⏸️ Paused |
| WhatsApp | Matrix bridge | 🚧 In Progress |
| Telegram | Matrix bridge | 📋 Planned |
| Signal | Matrix bridge | 📋 Planned |

> **Note:** Matrix integration is temporarily disabled while bridge issues are being resolved. Direct platform integrations (Discord, Slack, Gmail) work independently.

## Development

See the individual README files for technical details:

- [Web Application](apps/web/README.md) - Next.js architecture and API patterns
- [Desktop Application](apps/desktop/README.md) - Electron and native module development

For code style and conventions, see [CLAUDE.md](CLAUDE.md).

### E2E Testing

The web app includes Playwright-based end-to-end tests:

```bash
cd apps/web

# Run all tests
pnpm test:e2e

# Interactive UI mode
pnpm test:e2e:ui

# Run with visible browser
pnpm test:e2e:headed
```

Tests cover landing page, authentication flows, authenticated app features, and public pages.

## Troubleshooting

**Port 3000 in use**
```bash
lsof -i :3000 | grep LISTEN | awk '{print $2}' | xargs kill
```

**Database connection failed**
```bash
cd apps/web && pnpm db:generate && pnpm db:push
```

**Matrix services not starting**
```bash
./scripts/appmeee.sh status
./scripts/appmeee.sh logs
```

**iMessage not accessible**
1. System Settings > Privacy and Security > Full Disk Access
2. Add AppMeee Desktop to the list
3. Restart the desktop app

## License

Proprietary - All Rights Reserved

Copyright 2026 AppMeee
