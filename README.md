# AppMeee

A unified messaging platform for busy professionals. Aggregates 14+ messaging platforms including iMessage, Discord, Slack, Gmail, WhatsApp, and more into a single inbox with AI-powered auto-replies and end-to-end encryption via Matrix.

## Features

- **Unified Inbox** - View messages from all platforms in one timeline
- **Email Reader** - Editorial-style dark theme with full keyboard navigation
- **iMessage Integration** - Access iMessage through macOS desktop app
- **Discord Voice** - Join voice channels from the web app
- **AI Agent** - Auto-reply, smart suggestions, conversation summarization
- **End-to-End Encryption** - Matrix-based encryption for bridge integrations
- **Multi-language** - Support for English, Spanish, French, German, Japanese

## Quick Start

### Docker (Recommended)

```bash
# Clone the repository
git clone https://github.com/DrDrewCain/miniature-app-tree.git
cd miniature-app-tree

# Configure environment
cp .env.example .env
# Edit .env with your values

# Start all services
docker compose up -d

# Start with bridges enabled
docker compose --profile bridges up -d
```

Access the app at http://localhost:3000

### Development

```bash
# Install dependencies
pnpm install

# Generate local SSL certificates (required for OAuth)
# Install mkcert first: brew install mkcert (macOS) or see https://github.com/FiloSottile/mkcert
mkcert -install
mkcert localhost local.appmeee.com

# Add to /etc/hosts
echo "127.0.0.1 local.appmeee.com" | sudo tee -a /etc/hosts

# Start development server with HTTPS
cd apps/web
pnpm dev:https
```

Access at https://local.appmeee.com:3000

## Docker Services

| Service             | Port      | Description            |
| ------------------- | --------- | ---------------------- |
| `appmeee`           | 3000      | Web application        |
| `postgres`          | 5432      | Application database   |
| `synapse`           | 8008/8448 | Matrix homeserver      |
| `supabase-realtime` | 4000      | Realtime subscriptions |

### Bridge Services (Optional)

Enable with `--profile bridges`:

- `bridge-whatsapp` - WhatsApp via mautrix-whatsapp
- `bridge-signal` - Signal via mautrix-signal
- `bridge-discord` - Discord via mautrix-discord
- `bridge-slack` - Slack via mautrix-slack
- `bridge-imessage` - iMessage via mautrix-imessage (requires Mac)
- `bridge-gmessages` - Google Messages via mautrix-gmessages
- `bridge-gvoice` - Google Voice via mautrix-gvoice
- `bridge-linkedin` - LinkedIn via mautrix-linkedin

## Configuration

Copy `.env.example` to `.env` and configure:

```bash
# Required
NEXTAUTH_SECRET=           # openssl rand -base64 32
ENCRYPTION_KEY=            # openssl rand -hex 32

# OAuth Integrations
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
DISCORD_CLIENT_ID=
DISCORD_CLIENT_SECRET=
SLACK_CLIENT_ID=
SLACK_CLIENT_SECRET=

# AI Features
OPENAI_API_KEY=
GOOGLE_GENERATIVE_AI_API_KEY=

# Matrix
MATRIX_SERVER_NAME=localhost
SYNAPSE_REGISTRATION_SECRET=   # openssl rand -hex 32
```

## Project Structure

```
AppMeee/
├── apps/
│   ├── web/                # Next.js 16 web application
│   ├── desktop/            # Electron macOS companion
│   └── browser-extension/  # Chrome extension
├── packages/               # Shared packages
├── Dockerfile              # Web app container
├── Dockerfile.matrix       # Matrix server container
└── docker-compose.yml      # Full stack orchestration
```

## Integration Methods

| Type              | Platforms                                   | Method            |
| ----------------- | ------------------------------------------- | ----------------- |
| **OAuth**         | Gmail, Discord, Slack, Outlook, Teams       | Direct API        |
| **Matrix Bridge** | WhatsApp, Signal, Telegram, Google Messages | E2E encrypted     |
| **Native**        | iMessage                                    | macOS Desktop App |
| **Voice**         | Discord                                     | LiveKit WebRTC    |

## Tech Stack

| Component  | Technology                     |
| ---------- | ------------------------------ |
| Monorepo   | Turborepo + pnpm               |
| Web        | Next.js 16, React 19, Tailwind |
| Database   | PostgreSQL + Prisma            |
| Auth       | NextAuth.js 5.0                |
| Encryption | Matrix Synapse                 |
| AI         | OpenAI GPT-4, Google Gemini    |

## Commands

```bash
# Docker
docker compose up -d              # Start all services
docker compose down               # Stop all services
docker compose logs -f appmeee    # View logs
docker compose --profile bridges up -d  # Start with bridges

# Development
cd apps/web && pnpm dev:https     # Start dev server (HTTPS)
pnpm build                        # Production build
pnpm lint                         # Run linter
pnpm check-types                  # TypeScript check
```

## Desktop App

Build the macOS DMG:

```bash
cd apps/desktop
pnpm dist
```

Requires:

- macOS with Full Disk Access for iMessage
- Apple Developer certificate for distribution

## License

This project is licensed under the [GNU Affero General Public License v3.0](LICENSE) with additional terms for enterprise features.

- Core platform: AGPL-3.0
- Enterprise features (`ee/`): Commercial License

Copyright 2026 AppMeee
