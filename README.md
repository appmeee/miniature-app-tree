# AppMeee - Unified Messaging Platform

A desktop-first unified messaging platform that aggregates iMessage, Discord, Slack, Gmail, and Matrix into a single inbox with AI-powered smart replies and end-to-end encryption.

## Features

- **Unified Inbox**: All messages from different platforms in one interface
- **Matrix E2E Encryption**: Secure messaging with cross-signing and key backup
- **Smart Reply**: AI-powered reply suggestions using OpenAI
- **Real-time Sync**: Instant updates across all connected channels
- **Desktop App**: Native macOS app with iMessage access and secure credential storage
- **Zero Trust Security**: Enterprise-grade security with continuous verification

## Tech Stack

| Layer | Technology |
|-------|------------|
| **Monorepo** | Turborepo + pnpm 10.24 |
| **Web** | Next.js 16 (App Router), React 19, Tailwind CSS |
| **Desktop** | Electron 25, esbuild |
| **Database** | PostgreSQL + Prisma ORM 7.1 |
| **Auth** | NextAuth.js 5.0 (Google, Discord, Credentials) |
| **Realtime** | Supabase Realtime + Socket.io |
| **Matrix** | Synapse homeserver + mautrix bridges |
| **AI** | OpenAI API |

## Project Structure

```
AppMeee/
├── apps/
│   ├── web/                    # Next.js 16 main application
│   │   ├── app/                # App router (pages, API routes)
│   │   ├── components/         # React components
│   │   ├── lib/                # Utilities, integrations, security
│   │   └── prisma/             # Database schema
│   └── desktop/                # Electron companion app (macOS)
│       ├── src/main/           # Main process, IPC handlers
│       └── src/preload/        # Preload scripts
├── packages/
│   └── eslint-config/          # Shared ESLint config
└── docker/                     # Matrix Synapse + bridges
    ├── docker-compose.yml      # Full Matrix infrastructure
    ├── synapse/                # Synapse homeserver config
    └── bridges/                # mautrix bridge configs
```

## Quick Start

### Prerequisites

- Node.js 18+
- pnpm 10.24+
- Podman or Docker (for Matrix infrastructure)
- PostgreSQL database (or use Supabase)

### Installation

```bash
# Install dependencies
pnpm install

# Start Matrix infrastructure
pnpm matrix:up

# Generate Prisma client
cd apps/web && pnpm db:generate && pnpm db:push

# Run development server
pnpm dev
```

### Matrix Commands

```bash
pnpm matrix:up       # Start Synapse + all bridges
pnpm matrix:down     # Stop all Matrix services
pnpm matrix:status   # Show container status
pnpm matrix:logs     # Follow Synapse logs
pnpm matrix:start    # Start existing containers
pnpm matrix:stop     # Stop containers (preserves data)
pnpm matrix:restart  # Restart all containers
```

## Environment Setup

Copy `apps/web/.env.example` to `apps/web/.env.local`:

```bash
# Core
DATABASE_URL=postgresql://...
NEXTAUTH_SECRET=              # openssl rand -base64 32
NEXTAUTH_URL=http://localhost:3000
ENCRYPTION_KEY=               # openssl rand -hex 32

# Supabase (realtime)
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=

# OAuth (per integration)
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
DISCORD_CLIENT_ID=
DISCORD_CLIENT_SECRET=
SLACK_CLIENT_ID=
SLACK_CLIENT_SECRET=

# AI
OPENAI_API_KEY=
```

Matrix credentials are in `docker/synapse/.env` (gitignored).

---

## Code Guidelines

### TypeScript Standards

- **Strict mode always** - No `any` types; use `unknown` with type guards
- **Explicit return types** on exported functions
- **Prefer `const` assertions** for literal types
- **Use discriminated unions** over optional properties where appropriate

```typescript
// Good
type Result<T> = { success: true; data: T } | { success: false; error: string }

// Avoid
type Result<T> = { success: boolean; data?: T; error?: string }
```

### Code Style

- **Early returns** to reduce nesting
- **Small, single-purpose functions** (< 50 lines)
- **Meaningful names** over comments
- **Functional patterns** over classes where appropriate

```typescript
// Good - early return
function processUser(user: User | null) {
  if (!user) return null
  if (!user.isActive) return null
  return transformUser(user)
}

// Avoid - nested conditionals
function processUser(user: User | null) {
  if (user) {
    if (user.isActive) {
      return transformUser(user)
    }
  }
  return null
}
```

### Security Requirements

- **Never commit secrets** - Use environment variables
- **Validate all user input** at API boundaries with Zod
- **Use parameterized queries** - Prisma handles this
- **Encrypt sensitive data** at rest (see `lib/security/encryption.ts`)
- **Principle of least privilege** - Request minimal OAuth scopes

### API Patterns

```typescript
// Standard route handler pattern
import { auth } from '@/auth'
import { prisma } from '@/lib/db/prisma'
import { NextResponse } from 'next/server'
import { z } from 'zod'

const schema = z.object({
  id: z.string().uuid(),
})

export async function GET(request: Request) {
  // 1. Auth check
  const session = await auth()
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  // 2. Input validation
  const { searchParams } = new URL(request.url)
  const result = schema.safeParse(Object.fromEntries(searchParams))
  if (!result.success) {
    return NextResponse.json({ error: result.error.message }, { status: 400 })
  }

  // 3. Business logic with user scoping
  const data = await prisma.item.findFirst({
    where: { id: result.data.id, userId: session.user.id },
  })

  return NextResponse.json(data)
}
```

### Component Patterns

- **UI primitives**: Radix UI + Tailwind (shadcn/ui style) in `components/ui/`
- **Server components by default** - Use `'use client'` only when needed
- **Colocate related files**:

```
components/
└── feature-name/
    ├── feature-name.tsx      # Main component
    ├── use-feature-name.ts   # Hook (if needed)
    └── index.ts              # Re-export
```

### Git Conventions

- **Branch naming**: `feature/`, `fix/`, `chore/`, `refactor/`
- **Commit messages**: Imperative mood, max 72 chars first line
- **Squash merge** feature branches
- **Never commit**: `.env` files, `node_modules`, generated files

### What NOT to Do

- Don't add features beyond what's requested
- Don't over-engineer or add unnecessary abstractions
- Don't add backwards-compatibility shims - just change the code
- Don't commit credentials, even for "testing"
- Don't use `// @ts-ignore` or `any` without explicit justification

---

## Architecture

### Unified Message Model

All platforms normalize to: `User → Channel → Conversation → Message`

```
User           → Authenticated user
Channel        → Connected platform (GMAIL, SLACK, DISCORD, IMESSAGE, MATRIX)
Conversation   → Unified thread across platforms
Message        → Individual message (INBOUND/OUTBOUND)
Contact        → Unified contact list
SmartReply     → AI-generated suggestions
AuditLog       → Security audit trail
```

### Matrix Infrastructure

```
┌─────────────────────────────────────────────────────────┐
│                    PODMAN NETWORK                       │
├─────────────────────────────────────────────────────────┤
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐  │
│  │  PostgreSQL  │  │   Synapse    │  │   db-init    │  │
│  │  (synapse-db)│──│ (homeserver) │  │ (one-shot)   │  │
│  └──────────────┘  └──────┬───────┘  └──────────────┘  │
│                           │                             │
│  ┌────────────────────────┼────────────────────────┐   │
│  │                    BRIDGES                       │   │
│  │  ┌─────────┐ ┌─────────┐ ┌─────────┐ ┌────────┐ │   │
│  │  │ Discord │ │  Slack  │ │ Signal  │ │WhatsApp│ │   │
│  │  └─────────┘ └─────────┘ └─────────┘ └────────┘ │   │
│  └──────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────┘
```

The `db-init` service runs on every `compose up` to:
1. Ensure all databases exist
2. Check for crypto state mismatches
3. Auto-repair bridge encryption issues

### Desktop Bridge Pattern

Electron app embeds Next.js server and provides:
- Native iMessage access via SQLite
- Secure credential storage (macOS Keychain)
- Matrix E2E encryption with Rust Crypto SDK

---

## Troubleshooting

### Prisma client out of sync
```bash
cd apps/web && pnpm db:generate
```

### Port already in use
```bash
lsof -i :3000 | grep LISTEN | awk '{print $2}' | xargs kill
```

### Matrix homeserver not running
```bash
pnpm matrix:status    # Check status
pnpm matrix:up        # Start services
pnpm matrix:logs      # Check Synapse logs
```

### Bridge crypto mismatch
If bridges fail with "Failed to verify with recovery key", the `db-init` service auto-repairs on next `compose up`. Or manually restart:
```bash
pnpm matrix:down && pnpm matrix:up
```

---

## License

Proprietary - All Rights Reserved

Copyright (c) 2024 AppMeee. Unauthorized copying, modification, distribution, or use of this software is strictly prohibited.
