# AppMeee Web Application

Next.js 16 application with App Router, React 19, and Tailwind CSS.

## Tech Stack

| Component | Technology |
|-----------|------------|
| Framework | Next.js 16 (App Router) |
| UI | React 19, Tailwind CSS, Radix UI |
| Database | PostgreSQL, Prisma ORM 7.1 |
| Auth | NextAuth.js 5.0 |
| Realtime | Supabase Realtime |
| Validation | Zod |

## Directory Structure

```
apps/web/
├── app/
│   └── [locale]/                  # Locale-prefixed routes (i18n)
│       ├── auth/                  # Authentication pages
│       │   ├── signin/
│       │   └── signup/
│       ├── (authenticated)/       # Protected routes
│       │   ├── app/               # Main dashboard
│       │   └── monitoring/        # System monitoring
│       ├── error.tsx              # Error boundary
│       ├── layout.tsx             # Locale layout with I18nProvider
│       └── page.tsx               # Landing page
│   └── api/
│       ├── auth/                  # NextAuth endpoints
│       ├── messages/              # Message CRUD
│       ├── conversations/         # Conversation management
│       ├── integrations/          # Platform-specific
│       │   ├── discord/
│       │   ├── slack/
│       │   ├── gmail/
│       │   └── imessage/
│       ├── ai/                    # Smart reply, summarization
│       └── monitoring/            # Health checks
├── components/
│   ├── ui/                        # Base components (Radix + Tailwind)
│   ├── sidebar/                   # Navigation
│   ├── inbox/                     # Message list view
│   ├── conversation/              # Thread view
│   ├── integrations/              # Platform connection UIs
│   ├── settings/                  # Settings modal
│   ├── i18n/                      # Internationalization components
│   │   ├── locale-switcher.tsx    # Language dropdown
│   │   └── locale-link.tsx        # Locale-aware Link
│   ├── providers/                 # Context providers
│   │   └── matrix/                # Matrix client provider
│   └── smart-reply/               # AI suggestions
├── lib/
│   ├── db/                        # Prisma client
│   ├── auth/                      # Auth utilities
│   ├── security/                  # Encryption, rate limiting, API response
│   ├── i18n/                      # Internationalization
│   │   ├── config.ts              # Locale configuration
│   │   ├── context.tsx            # I18nProvider & hooks
│   │   └── dictionaries/          # Translation JSON files (en, es, fr, de)
│   ├── notifications/             # Push notification service
│   │   └── notification-service.ts
│   ├── integrations/              # Platform API clients
│   │   ├── discord/
│   │   ├── slack/
│   │   ├── gmail/
│   │   └── imessage/
│   ├── matrix/                    # Matrix client utilities
│   ├── ai/                        # OpenAI integration
│   └── monitoring/                # Logging, metrics
├── hooks/
│   └── use-notifications.ts       # Push notifications hook
├── types/                         # TypeScript definitions
├── e2e/                           # Playwright E2E tests
│   ├── landing.spec.ts            # Landing page tests
│   ├── auth.spec.ts               # Authentication flow tests
│   ├── app.spec.ts                # Authenticated app tests
│   └── pages.spec.ts              # Public pages, locale, performance
└── prisma/
    ├── schema.prisma              # Database schema
    └── migrations/                # Migration history
```

## Commands

```bash
pnpm dev              # Development server (port 3000)
pnpm build            # Production build
pnpm start            # Start production server
pnpm lint             # ESLint
pnpm check-types      # TypeScript validation
pnpm db:generate      # Generate Prisma client
pnpm db:push          # Push schema to database
pnpm db:studio        # Open Prisma Studio
pnpm db:migrate       # Run migrations

# E2E Testing
pnpm test:e2e              # Run all Playwright tests
pnpm test:e2e:ui           # Interactive test UI
pnpm test:e2e:headed       # Run with visible browser
pnpm test:e2e:debug        # Debug mode with inspector
pnpm playwright:install    # Install browser binaries
```

## Database Schema

Key models in `prisma/schema.prisma`:

| Model | Purpose |
|-------|---------|
| User | Authenticated user account |
| Channel | Connected platform (GMAIL, SLACK, DISCORD, IMESSAGE, MATRIX) |
| Conversation | Unified message thread |
| Message | Individual message (INBOUND/OUTBOUND) |
| Contact | Unified contact across platforms |
| SmartReply | AI-generated reply suggestions |
| AuditLog | Security event trail |

### Relationships

```
User
 └── Channel (many)
      └── Conversation (many)
           └── Message (many)
           └── Contact (many)

User
 └── AuditLog (many)
```

## Authentication

NextAuth.js 5.0 configuration in `auth.ts`.

**Providers:**
- Google OAuth
- Discord OAuth
- Credentials (email/password with bcrypt)

**Session Strategy:** JWT

### Protected Routes

Middleware enforces authentication on all routes except:
- `/` - Landing page
- `/auth/*` - Login and signup
- `/api/auth/*` - NextAuth endpoints
- `/api/monitoring/health` - Health check

### Usage

```typescript
import { auth } from '@/auth'

export async function GET() {
  const session = await auth()
  if (!session?.user?.id) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 })
  }
  // Authenticated user available as session.user
}
```

## API Routes

### Standard Pattern

```typescript
import { auth } from '@/auth'
import { prisma } from '@/lib/db/prisma'
import { NextResponse } from 'next/server'
import { z } from 'zod'

const schema = z.object({
  conversationId: z.string().uuid(),
  limit: z.number().min(1).max(100).default(50),
})

export async function GET(request: Request) {
  // 1. Authentication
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
  const messages = await prisma.message.findMany({
    where: {
      conversationId: result.data.conversationId,
      conversation: { userId: session.user.id },
    },
    take: result.data.limit,
    orderBy: { createdAt: 'desc' },
  })

  return NextResponse.json(messages)
}
```

### Error Response Format

```typescript
{ error: string, details?: unknown }
```

## Security

### Credential Encryption

OAuth tokens encrypted with AES-256-GCM before storage:

```typescript
import { encryptCredentials, decryptCredentials } from '@/lib/security/encryption'

// Encrypt before storing
const encrypted = encryptCredentials({ access_token, refresh_token })
await prisma.channel.update({
  where: { id: channelId },
  data: { credentials: encrypted },
})

// Decrypt when needed
const credentials = decryptCredentials(channel.credentials)
```

### Rate Limiting

```typescript
import { RateLimiter } from '@/lib/security/rate-limit'

const limiter = new RateLimiter({ maxRequests: 100, windowMs: 60000 })

export async function POST(request: Request) {
  const session = await auth()
  if (!limiter.check(session.user.id)) {
    return NextResponse.json({ error: 'Rate limited' }, { status: 429 })
  }
}
```

### Audit Logging

```typescript
import { logAuditEvent } from '@/lib/monitoring/audit-logger'

await logAuditEvent({
  userId: session.user.id,
  action: 'CHANNEL_CONNECTED',
  level: 'INFO',
  metadata: { channelType: 'DISCORD' },
})
```

## Integration Clients

Each platform has a client in `lib/integrations/{platform}/`:

```typescript
import { getDiscordClient } from '@/lib/integrations/discord'

const client = await getDiscordClient(channel)
const messages = await client.getMessages(channelId, limit)
await client.sendMessage(channelId, content)
```

### Adding an Integration

1. Create client: `lib/integrations/{platform}/client.ts`
2. Add OAuth route: `app/api/integrations/{platform}/auth/route.ts`
3. Add sync route: `app/api/integrations/{platform}/sync/route.ts`
4. Add send route: `app/api/integrations/{platform}/send/route.ts`
5. Add ChannelType enum value in Prisma schema

## Matrix Provider

The Matrix client provider in `components/providers/matrix/` handles:

- Connection to Synapse homeserver
- E2E encryption setup
- Device verification
- Room management
- Bridge status monitoring

```typescript
import { useMatrix } from '@/components/providers/matrix'

function MyComponent() {
  const { client, isConnected, rooms, sendMessage } = useMatrix()
}
```

## Environment Variables

Required in `.env.local`:

```bash
# Database
DATABASE_URL=postgresql://user:pass@host:5432/dbname

# Auth
NEXTAUTH_SECRET=              # openssl rand -base64 32
NEXTAUTH_URL=http://localhost:3000

# Security
ENCRYPTION_KEY=               # openssl rand -hex 32

# Supabase
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=

# OAuth
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
DISCORD_CLIENT_ID=
DISCORD_CLIENT_SECRET=
SLACK_CLIENT_ID=
SLACK_CLIENT_SECRET=

# AI
OPENAI_API_KEY=
```

## Component Patterns

### UI Components

Base components in `components/ui/` follow Radix UI + Tailwind patterns:

```typescript
// components/ui/button.tsx
import { cva, type VariantProps } from 'class-variance-authority'

const buttonVariants = cva('...base classes...', {
  variants: {
    variant: { default: '...', destructive: '...' },
    size: { default: '...', sm: '...', lg: '...' },
  },
})
```

### Feature Components

Organized by feature with colocated hooks:

```
components/
└── inbox/
    ├── inbox.tsx
    ├── use-inbox.ts
    └── index.ts
```

### Server vs Client Components

- Default to Server Components
- Add `'use client'` only when required (hooks, event handlers, browser APIs)

## Internationalization (i18n)

The app supports multiple languages with locale-prefixed URLs.

### Supported Locales

| Code | Language |
|------|----------|
| `en` | English (default) |
| `es` | Spanish |
| `fr` | French |
| `de` | German |

### URL Structure

All routes are prefixed with the locale:
- `/en/app` - English dashboard
- `/es/app` - Spanish dashboard
- `/fr/auth/signin` - French sign-in

### Components

```typescript
// Use translations in components
import { useTranslation } from '@/lib/i18n'

function MyComponent() {
  const { t, locale } = useTranslation()
  return <h1>{t('settings.title')}</h1>
}

// Locale-aware navigation
import { LocaleLink } from '@/components/i18n/locale-link'

<LocaleLink href="/app">Dashboard</LocaleLink>  // Becomes /en/app

// Language switcher
import { LocaleSwitcher } from '@/components/i18n/locale-switcher'

<LocaleSwitcher />
```

### Adding Translations

Edit JSON files in `lib/i18n/dictionaries/`:
- `en.json` - English
- `es.json` - Spanish
- `fr.json` - French
- `de.json` - German

## Push Notifications

Browser notifications via Web Push API.

### Usage

```typescript
import { useNotifications } from '@/hooks/use-notifications'

function MyComponent() {
  const {
    permission,
    isSupported,
    requestPermission,
    showNotification,
    preferences,
    setEnabled,
  } = useNotifications()

  // Request permission
  await requestPermission()

  // Show notification
  await showNotification({
    title: 'New Message',
    body: 'You have a new message from John',
    data: { conversationId: '123' },
  })
}
```

### Preferences

| Setting | Description |
|---------|-------------|
| `enabled` | Master toggle |
| `soundEnabled` | Play notification sound |
| `notifyFor.allMessages` | All message notifications |
| `notifyFor.directMessages` | DM notifications only |
| `notifyFor.mentions` | Mention notifications |
| `notifyFor.priority` | Priority messages |
| `channels[id]` | Per-channel toggles |
| `doNotDisturb` | Scheduled quiet hours |

### Service

The singleton service at `lib/notifications/notification-service.ts` handles:
- Permission requests
- Notification display
- Sound playback (Web Audio API)
- Preference persistence (localStorage)
- Do Not Disturb scheduling

## E2E Testing

Playwright-based end-to-end tests in the `e2e/` directory.

### Test Files

| File | Coverage |
|------|----------|
| `landing.spec.ts` | Hero section, navigation, responsiveness, footer |
| `auth.spec.ts` | Sign in, sign up, password reset flows |
| `app.spec.ts` | Authenticated dashboard, channels, inbox, recovery key |
| `pages.spec.ts` | Public pages, locale handling, security headers, performance |

### Running Tests

```bash
# Run all tests
pnpm test:e2e

# Interactive UI mode
pnpm test:e2e:ui

# Run specific test file
pnpm test:e2e e2e/auth.spec.ts

# Run with visible browser
pnpm test:e2e:headed

# Debug mode
pnpm test:e2e:debug

# Run specific browser only
pnpm test:e2e --project=chromium
```

### Configuration

- Config file: `playwright.config.ts`
- Browsers: Chromium, Firefox, WebKit, Mobile Chrome, Mobile Safari
- Base URL: `https://local.appmeee.com:3000` (dev) / `https://localhost:3000` (CI)
- Reports: HTML report at `playwright-report/`

### Test Credentials

For authenticated tests, set environment variables:

```bash
TEST_USER_EMAIL=test@example.com TEST_USER_PASSWORD=pass pnpm test:e2e
```

## AI Agent System

The agent system in `lib/agent/` provides intelligent message handling.

### Architecture

```
┌──────────────┐     ┌──────────────┐     ┌──────────────┐
│  Orchestrator│────▶│   Decision   │────▶│  Capability  │
│              │     │   Engine     │     │  (Execute)   │
└──────────────┘     └──────────────┘     └──────────────┘
       │                    │                    │
       ▼                    ▼                    ▼
  Context Mgr          Safety Guard        Matrix Adapter
```

### Components

| Component | File | Purpose |
|-----------|------|---------|
| Orchestrator | `core/orchestrator.ts` | Entry point, coordinates all processing |
| Decision Engine | `decision/engine.ts` | Determines which capability to use |
| Context Manager | `context/manager.ts` | Builds context from conversation history |
| Safety Guard | `safety/guard.ts` | Prevents unwanted auto-actions |
| Capabilities | `capabilities/` | Specific actions (respond, prioritize, summarize) |
| Matrix Adapter | `adapters/matrix-adapter.ts` | Sends messages via Matrix |

### Capabilities

| Capability | Action | Description |
|------------|--------|-------------|
| Respond | `AUTO_REPLY` | Generates and sends AI responses |
| Prioritize | `AUTO_PRIORITIZE` | Scores conversation urgency |
| Summarize | `AUTO_SUMMARIZE` | Creates conversation summaries |

### Usage

The agent is triggered automatically for inbound messages via the Matrix sync route:

```typescript
// In api/matrix/sync/route.ts
await orchestrator.process(agentEvent)
```

### Configuration

Users configure agent behavior in Settings > Agent:
- Control mode (off/monitor/auto-reply)
- Per-platform rules
- Approval requirements

## Debugging

**Prisma Query Logging**
```bash
DATABASE_URL="...?log=query"
```

**Next.js Debug Mode**
```bash
NODE_OPTIONS='--inspect' pnpm dev
```
