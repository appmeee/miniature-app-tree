# AppMeee

A unified messaging platform for busy professionals. Aggregates 14+ messaging platforms including iMessage, Discord, Slack, Gmail, WhatsApp, and more into a single inbox with AI-powered auto-replies and end-to-end encryption via Matrix.

## System Architecture

```mermaid
graph TB
    subgraph "Client Applications"
        WEB[Web App<br/>Next.js 16 + React 19]
        DESKTOP[Desktop App<br/>Electron + macOS Native]
        EXT[Browser Extension<br/>Chrome Manifest V3]
    end

    subgraph "Backend Services"
        API[API Routes<br/>Next.js Server]
        VOICE[Voice Server<br/>Express + LiveKit]
        AGENT[AI Agent<br/>GPT-4 + Gemini]
    end

    subgraph "Data Layer"
        DB[(PostgreSQL<br/>Prisma ORM)]
        SUPABASE[Supabase<br/>Realtime]
    end

    subgraph "Direct Integrations"
        GMAIL[Gmail]
        DISCORD_D[Discord]
        SLACK_D[Slack]
        OUTLOOK[Outlook]
        TEAMS[Teams]
        GCAL[Calendar]
    end

    subgraph "Matrix Infrastructure"
        SYNAPSE[Synapse<br/>Homeserver]
        subgraph "Mautrix Bridges"
            B_WA[WhatsApp]
            B_SIG[Signal]
            B_IM[iMessage]
            B_LI[LinkedIn]
            B_GM[Google Messages]
            B_GV[Google Voice]
            B_DC[Discord]
            B_SL[Slack]
        end
    end

    WEB --> API
    DESKTOP --> API
    EXT --> WEB

    API --> DB
    API --> SUPABASE
    API --> AGENT

    API --> GMAIL
    API --> DISCORD_D
    API --> SLACK_D
    API --> OUTLOOK
    API --> TEAMS
    API --> GCAL

    API --> SYNAPSE
    SYNAPSE --> B_WA
    SYNAPSE --> B_SIG
    SYNAPSE --> B_IM
    SYNAPSE --> B_LI
    SYNAPSE --> B_GM
    SYNAPSE --> B_GV
    SYNAPSE --> B_DC
    SYNAPSE --> B_SL

    WEB --> VOICE
    VOICE --> DISCORD_D

    DESKTOP -.->|Native| B_IM
```

## Overview

AppMeee consolidates your messaging platforms into one interface. Instead of switching between apps, view and respond to all conversations from a single dashboard. The AI agent can auto-reply, prioritize conversations, and summarize threads. The desktop companion app enables iMessage access from any device while keeping messages secure on your Mac.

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

**AI Agent**
- Auto-reply for important messages with approval queue
- AI-generated smart reply suggestions
- Conversation prioritization and scoring
- Thread summarization with action items extraction
- Configurable rules per platform
- Safety guard to prevent unwanted actions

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

```mermaid
graph TB
    subgraph "Monorepo (Turborepo + pnpm)"
        subgraph "apps/"
            WEB[web/<br/>Next.js 16]
            DESKTOP[desktop/<br/>Electron]
            EXT[browser-extension/<br/>Chrome]
            VOICE[voice-server/<br/>Express]
        end

        subgraph "packages/"
            ESLINT[eslint-config/<br/>Shared ESLint]
        end

        subgraph "docker/"
            SYNAPSE_D[synapse/<br/>Matrix Server]
            BRIDGES_D[bridges/<br/>Mautrix]
        end

        subgraph "scripts/"
            SETUP[appmeee.sh<br/>Dev Scripts]
        end
    end
```

```
AppMeee/
├── apps/
│   ├── web/                  # Next.js 16 web application
│   │   ├── lib/agent/        # AI agent system
│   │   ├── lib/integrations/ # Platform clients (Gmail, Discord, Slack, etc.)
│   │   └── e2e/              # Playwright E2E tests
│   ├── desktop/              # Electron macOS companion (iMessage access)
│   ├── browser-extension/    # Chrome extension for OAuth flows
│   └── voice-server/         # Discord voice → WebRTC (LiveKit) relay
├── docker/
│   ├── synapse/              # Matrix homeserver
│   └── bridges/              # Mautrix bridges (8 platforms)
├── packages/                 # Shared packages (eslint-config)
└── scripts/                  # Setup and utility scripts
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
GOOGLE_CLIENT_ID=          # Gmail + Calendar
GOOGLE_CLIENT_SECRET=
DISCORD_CLIENT_ID=
DISCORD_CLIENT_SECRET=
SLACK_CLIENT_ID=
SLACK_CLIENT_SECRET=
MICROSOFT_CLIENT_ID=       # Outlook + Teams
MICROSOFT_CLIENT_SECRET=

# AI Features
OPENAI_API_KEY=
GOOGLE_GENERATIVE_AI_API_KEY=  # Gemini for summarization

# Matrix (optional - for bridge integrations)
MATRIX_HOMESERVER_URL=
MATRIX_ACCESS_TOKEN=

# Voice Server
LIVEKIT_API_KEY=
LIVEKIT_API_SECRET=
LIVEKIT_SERVER_URL=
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

## Integration Methods

```mermaid
graph LR
    subgraph "OAuth (Direct API)"
        GMAIL[Gmail]
        DISCORD[Discord]
        SLACK[Slack]
        OUTLOOK[Outlook]
        TEAMS[Teams]
        GCAL[Calendar]
    end

    subgraph "Matrix Bridges (Encrypted)"
        WHATSAPP[WhatsApp]
        SIGNAL[Signal]
        IMESSAGE[iMessage]
        LINKEDIN[LinkedIn]
        GMESSAGES[Google Messages]
        GVOICE[Google Voice]
    end

    subgraph "Native"
        IMESSAGE_N[iMessage Desktop]
        VOICE[Discord Voice]
    end

    APP[AppMeee]

    APP -->|OAuth 2.0| GMAIL
    APP -->|OAuth 2.0| DISCORD
    APP -->|OAuth 2.0| SLACK
    APP -->|OAuth 2.0| OUTLOOK
    APP -->|OAuth 2.0| TEAMS
    APP -->|OAuth 2.0| GCAL

    APP -->|Matrix E2E| WHATSAPP
    APP -->|Matrix E2E| SIGNAL
    APP -->|Matrix E2E| IMESSAGE
    APP -->|Matrix E2E| LINKEDIN
    APP -->|Matrix E2E| GMESSAGES
    APP -->|Matrix E2E| GVOICE

    APP -->|macOS Native| IMESSAGE_N
    APP -->|LiveKit WebRTC| VOICE
```

| Type | Platforms | How It Works |
|------|-----------|--------------|
| **OAuth** | Gmail, Discord, Slack, Outlook, Teams, Calendar | Direct API access via OAuth tokens |
| **Matrix Bridge** | WhatsApp, Signal, iMessage, LinkedIn, Google Messages, Google Voice | Messages flow through Matrix Synapse via Mautrix bridges |
| **Native** | iMessage (Desktop) | Direct macOS Messages.app access |
| **Voice Relay** | Discord | WebRTC via LiveKit, Discord.js voice |

## Data Model

```mermaid
erDiagram
    User ||--o{ Channel : owns
    Channel ||--o{ Conversation : contains
    Conversation ||--o{ Message : has
    Message ||--o{ SmartReply : generates

    User {
        string id
        string email
        string name
    }

    Channel {
        string id
        enum type
        string credentials
        string matrixUserId
    }

    Conversation {
        string id
        string matrixRoomId
        datetime lastMessageAt
    }

    Message {
        string id
        enum direction
        string content
        json metadata
    }
```

- **Channel**: Connected platform account with encrypted OAuth tokens
- **Conversation**: Unified thread (stores Matrix room ID for bridges)
- **Message**: Individual message with platform-specific metadata in JSON

## Integrations

### OAuth Integrations (Direct API)

| Platform | Features | Status |
|----------|----------|--------|
| Gmail | Email read/send, threads | Available |
| Discord | Messages, servers, voice | Available |
| Slack | Messages, channels, workspaces | Available |
| Outlook | Email read/send | Available |
| Microsoft Teams | Messages, channels | Available |
| Google Calendar | Events, availability | Available |

### Matrix Bridge Integrations

| Platform | Bridge | Status |
|----------|--------|--------|
| WhatsApp | mautrix-whatsapp | Available |
| Signal | mautrix-signal | Available |
| iMessage | mautrix-imessage | Available |
| Google Messages | mautrix-gmessages | Available |
| Google Voice | mautrix-gvoice | Available |
| LinkedIn | mautrix-linkedin | Available |
| Discord | mautrix-discord | Available |
| Slack | mautrix-slack | Available |
| Telegram | mautrix-telegram | Planned |

### Native Integrations

| Platform | Method | Status |
|----------|--------|--------|
| iMessage | macOS Desktop App | Available |
| Discord Voice | LiveKit WebRTC | Available |

## Tech Stack

| Component | Technology |
|-----------|------------|
| Monorepo | Turborepo + pnpm 10.24 |
| Web | Next.js 16, React 19, Tailwind CSS |
| Database | PostgreSQL + Prisma ORM 7.1 |
| Auth | NextAuth.js 5.0 |
| Desktop | Electron 25, esbuild |
| Voice | LiveKit, Discord.js 14 |
| AI | OpenAI GPT-4, Google Gemini 2.5 |

## Application Documentation

See the individual README files for technical details:

- [Web Application](apps/web/README.md) - Next.js architecture, API patterns, Agent system, Matrix integration
- [Desktop Application](apps/desktop/README.md) - Electron, native Swift/C++ modules, Matrix bridges
- [Browser Extension](apps/browser-extension/README.md) - Chrome extension for credential capture
- [Voice Server](apps/voice-server/README.md) - Discord voice to WebRTC relay via LiveKit

For code style and conventions, see [CLAUDE.md](CLAUDE.md).

## E2E Testing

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
