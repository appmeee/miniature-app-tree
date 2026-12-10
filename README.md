# AppMeee

A unified messaging platform for busy professionals. Aggregates 14+ messaging platforms including iMessage, Discord, Slack, Gmail, WhatsApp, and more into a single inbox with AI-powered auto-replies and end-to-end encryption via Matrix.

## Set it up with your AI assistant

AppMeee is open source and runs on your own computer. The quickest way to set it up is to let an AI coding assistant that can run commands (in your terminal or editor) do it with you: copy the prompt from [appmeee.com/setup](https://www.appmeee.com/setup) or [docs/setup-prompt.md](docs/setup-prompt.md), paste it into the assistant in an empty folder, and follow along. It checks your computer first and asks before it installs or starts anything.

If it does not work on your computer, paid setup is available through the [contact page](https://www.appmeee.com/contact).

## Features

- **Unified Inbox** - View messages from all platforms in one timeline
- **Email Reader** - Editorial-style dark theme with full keyboard navigation
- **iMessage Integration** - Access iMessage through macOS desktop app
- **Discord Voice** - Join voice channels from the web app
- **AI Agent** - Auto-reply, smart suggestions, conversation summarization
- **End-to-End Encryption** - Matrix-based encryption for bridge integrations
- **Multi-language** - Support for English, Spanish, French, German, Japanese

## Quick Start

The web app runs on your computer with Node.js; its database and the Matrix server run in Docker. Everything listens on `localhost` only.

You need git, Docker with Compose v2, Node.js 24 (22.12 or newer works), pnpm through `corepack enable`, and openssl.

```bash
git clone https://github.com/appmeee/miniature-app-tree.git
cd miniature-app-tree
pnpm install

# Settings: the web app, Prisma and the local services all read apps/web/.env
cp .env.example apps/web/.env
chmod 600 apps/web/.env
# Fill in apps/web/.env:
#   NEXTAUTH_SECRET, ENCRYPTION_KEY       openssl rand -base64 32 (each)
#   APPMEEE_DB_PASSWORD, SYNAPSE_DB_PASSWORD   openssl rand -hex 24 (each)
#   DATABASE_URL                           put the APPMEEE_DB_PASSWORD value in place of PASSWORD

# App database (127.0.0.1:5433) and Matrix server (localhost:8008)
docker compose -f docker-compose.local.yml --env-file apps/web/.env up -d

# Database tables
cd apps/web
pnpm db:generate
pnpm db:push

# Start the app
pnpm dev --hostname 127.0.0.1
```

Open http://localhost:3000, create your account and sign in. `pnpm matrix:stop` and `pnpm matrix:up` (from the repository root) stop and start the containers; their data stays in Docker volumes.

### HTTPS on a local name (optional)

Only needed for providers that refuse `http://localhost` redirect addresses, such as Slack. It needs administrator rights.

```bash
# Install mkcert first: brew install mkcert (macOS) or see https://github.com/FiloSottile/mkcert
mkcert -install
cd apps/web
mkdir -p certificates
mkcert -cert-file certificates/localhost+2.pem -key-file certificates/localhost+2-key.pem localhost local.appmeee.com 127.0.0.1

echo "127.0.0.1 local.appmeee.com" | sudo tee -a /etc/hosts

# Set NEXTAUTH_URL=https://local.appmeee.com:3000 in apps/web/.env, then
pnpm dev:https
```

Access at https://local.appmeee.com:3000

## Docker Services

`docker-compose.local.yml` (used above):

| Service        | Port           | Description                                   |
| -------------- | -------------- | --------------------------------------------- |
| `postgres`     | 127.0.0.1:5433 | Application database                          |
| `synapse`      | 127.0.0.1:8008 | Matrix homeserver                             |
| `synapse-db`   |                | Matrix database                               |
| `synapse-init` |                | Writes the Matrix server's settings, then exits |

`docker-compose.yml` describes an all-in-Docker stack (web app, Supabase, bridges). It does not yet produce a working app: the web image is built against a hosted Matrix server and nothing creates the database tables. Use the steps above.

## Configuration

`.env.example` lists every setting. Copy it to `apps/web/.env` and fill it in. Keep each value alone on its line, with no comment after it: Docker Compose reads a trailing comment as part of the value.

| Setting                                                  | Value                                                         |
| -------------------------------------------------------- | ------------------------------------------------------------- |
| `NEXTAUTH_SECRET`, `ENCRYPTION_KEY`                      | `openssl rand -base64 32`, one each (required)                |
| `APPMEEE_DB_PASSWORD`, `SYNAPSE_DB_PASSWORD`             | `openssl rand -hex 24`, one each (required)                   |
| `DATABASE_URL`                                           | the example's URL with the `APPMEEE_DB_PASSWORD` value in it  |
| `NEXT_PUBLIC_MATRIX_SERVER_NAME`                         | `appmeee.local`; it cannot change after the first start       |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`               | your own Google OAuth client, for Gmail and Google sign-in    |
| `GOOGLE_GENERATIVE_AI_API_KEY`, `OPENAI_API_KEY`, `OLLAMA_BASE_URL` | one AI provider, for the AI features              |
| `DISCORD_*`, `SLACK_*`, `MICROSOFT_*`                    | your own OAuth apps for those services                        |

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
# Local services (from the repository root)
pnpm matrix:up                    # Start the database and Matrix server
pnpm matrix:stop                  # Stop them, keeping their data
pnpm matrix:status                # Show their state
pnpm matrix:logs                  # Follow the Matrix server's logs

# Development
cd apps/web && pnpm dev --hostname 127.0.0.1   # Start dev server (http://localhost:3000)
cd apps/web && pnpm dev:https     # Start dev server (HTTPS, see above)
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
