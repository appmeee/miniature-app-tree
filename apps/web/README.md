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
│   ├── auth/                      # Authentication pages
│   │   ├── signin/
│   │   └── signup/
│   ├── (authenticated)/           # Protected routes
│   │   ├── app/                   # Main dashboard
│   │   └── monitoring/            # System monitoring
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
│   ├── providers/                 # Context providers
│   │   └── matrix/                # Matrix client provider
│   └── smart-reply/               # AI suggestions
├── lib/
│   ├── db/                        # Prisma client
│   ├── auth/                      # Auth utilities
│   ├── security/                  # Encryption, rate limiting
│   ├── integrations/              # Platform API clients
│   │   ├── discord/
│   │   ├── slack/
│   │   ├── gmail/
│   │   └── imessage/
│   ├── matrix/                    # Matrix client utilities
│   ├── ai/                        # OpenAI integration
│   └── monitoring/                # Logging, metrics
├── hooks/                         # React hooks
├── types/                         # TypeScript definitions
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

## Debugging

**Prisma Query Logging**
```bash
DATABASE_URL="...?log=query"
```

**Next.js Debug Mode**
```bash
NODE_OPTIONS='--inspect' pnpm dev
```
