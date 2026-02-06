# AppMeee Web Application

Next.js 16 application with App Router, React 19, and Tailwind CSS. The central hub for unified messaging across 14+ platforms.

## Architecture Overview

```mermaid
graph TB
    subgraph "Client Layer"
        UI[React 19 UI]
        HOOKS[Custom Hooks]
        PROVIDERS[Context Providers]
    end

    subgraph "Application Layer"
        PAGES[App Router Pages]
        API[API Routes]
        MW[Middleware]
    end

    subgraph "Service Layer"
        AUTH[NextAuth.js 5.0]
        AGENT[AI Agent System]
        MATRIX[Matrix Client]
        INTEG[Integration Clients]
    end

    subgraph "Data Layer"
        PRISMA[Prisma ORM 7.1]
        DB[(PostgreSQL)]
        SUPABASE[Supabase Realtime]
    end

    subgraph "External Services"
        OPENAI[OpenAI GPT-4]
        GEMINI[Google Gemini]
        SYNAPSE[Matrix Synapse]
    end

    UI --> HOOKS
    HOOKS --> PROVIDERS
    PROVIDERS --> PAGES
    PAGES --> API
    API --> MW
    MW --> AUTH
    API --> AGENT
    API --> MATRIX
    API --> INTEG
    AGENT --> OPENAI
    AGENT --> GEMINI
    MATRIX --> SYNAPSE
    AUTH --> PRISMA
    INTEG --> PRISMA
    PRISMA --> DB
    API --> SUPABASE
```

## Tech Stack

| Component   | Technology                       |
| ----------- | -------------------------------- |
| Framework   | Next.js 16 (App Router)          |
| UI          | React 19, Tailwind CSS, Radix UI |
| Database    | PostgreSQL, Prisma ORM 7.1       |
| Auth        | NextAuth.js 5.0                  |
| Realtime    | Supabase Realtime                |
| Validation  | Zod                              |
| AI          | OpenAI GPT-4, Google Gemini 2.5  |
| E2E Testing | Playwright                       |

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
│       ├── contacts/              # Contact management
│       ├── integrations/          # Platform-specific
│       │   ├── discord/
│       │   ├── slack/
│       │   ├── gmail/
│       │   ├── outlook/
│       │   ├── teams/
│       │   └── imessage/
│       ├── matrix/                # Matrix sync & messaging
│       ├── ai/                    # Smart reply, summarization
│       ├── agent/                 # AI agent endpoints
│       └── monitoring/            # Health checks
├── components/
│   ├── ui/                        # Base components (Radix + Tailwind)
│   ├── sidebar/                   # Navigation
│   ├── inbox/                     # Message list view
│   ├── conversation/              # Thread view
│   ├── compose/                   # Message composition
│   ├── integrations/              # Platform connection UIs
│   ├── settings/                  # Settings modal
│   ├── i18n/                      # Internationalization components
│   ├── providers/                 # Context providers
│   │   └── matrix/                # Matrix client provider
│   ├── email-reader/              # Email viewing components
│   └── smart-reply/               # AI suggestions
├── lib/
│   ├── db/                        # Prisma client
│   ├── auth/                      # Auth utilities
│   ├── security/                  # Encryption, rate limiting
│   ├── i18n/                      # Internationalization
│   ├── notifications/             # Push notification service
│   ├── integrations/              # Platform API clients
│   │   ├── discord/
│   │   ├── slack/
│   │   ├── gmail/
│   │   ├── outlook/
│   │   ├── teams/
│   │   ├── imessage/
│   │   ├── whatsapp/
│   │   ├── signal/
│   │   ├── linkedin/
│   │   ├── google-messages/
│   │   └── google-voice/
│   ├── matrix/                    # Matrix client utilities
│   ├── agent/                     # AI agent system
│   │   ├── core/                  # Orchestrator, context
│   │   ├── capabilities/          # Reply, prioritize, summarize
│   │   ├── decision/              # Decision engine
│   │   ├── safety/                # Safety guard
│   │   └── adapters/              # Platform adapters
│   ├── ai/                        # OpenAI/Gemini integration
│   └── monitoring/                # Logging, metrics
├── hooks/                         # React hooks
├── types/                         # TypeScript definitions
├── e2e/                           # Playwright E2E tests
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
```

## Supported Platforms

### Direct OAuth Integrations

| Platform        | Features                       | Auth Method     |
| --------------- | ------------------------------ | --------------- |
| Gmail           | Email read/send, threads       | Google OAuth    |
| Discord         | Messages, servers, voice       | Discord OAuth   |
| Slack           | Messages, channels, workspaces | Slack OAuth     |
| Outlook         | Email read/send                | Microsoft OAuth |
| Microsoft Teams | Messages, channels             | Microsoft OAuth |
| Google Calendar | Events, availability           | Google OAuth    |

### Matrix Bridge Integrations

| Platform         | Bridge            | Auth Method |
| ---------------- | ----------------- | ----------- |
| WhatsApp         | mautrix-whatsapp  | QR Code     |
| Signal           | mautrix-signal    | QR Code     |
| iMessage         | mautrix-imessage  | Desktop App |
| LinkedIn         | mautrix-linkedin  | QR Code     |
| Google Messages  | mautrix-gmessages | QR Code     |
| Google Voice     | mautrix-gvoice    | QR Code     |
| Discord (Bridge) | mautrix-discord   | QR Code     |
| Slack (Bridge)   | mautrix-slack     | Token       |

## Database Schema

```mermaid
erDiagram
    User ||--o{ Channel : has
    User ||--o{ AuditLog : generates
    User ||--o{ UserPreference : has
    Channel ||--o{ Conversation : contains
    Conversation ||--o{ Message : contains
    Conversation ||--o{ Contact : involves
    Message ||--o{ SmartReply : generates

    User {
        string id PK
        string email UK
        string name
        string passwordHash
        datetime createdAt
        datetime updatedAt
    }

    Channel {
        string id PK
        string userId FK
        enum type
        string credentials
        string matrixUserId
        string matrixAccessToken
        boolean isActive
    }

    Conversation {
        string id PK
        string channelId FK
        string platformId
        string title
        string matrixRoomId
        datetime lastMessageAt
    }

    Message {
        string id PK
        string conversationId FK
        enum direction
        string content
        json metadata
        datetime createdAt
    }

    Contact {
        string id PK
        string userId FK
        string name
        string email
        string platformId
    }

    SmartReply {
        string id PK
        string messageId FK
        string content
        float confidence
        enum status
    }

    AuditLog {
        string id PK
        string userId FK
        string action
        enum level
        json metadata
    }
```

### Key Models

| Model        | Purpose                                          |
| ------------ | ------------------------------------------------ |
| User         | Authenticated user account                       |
| Channel      | Connected platform (GMAIL, SLACK, DISCORD, etc.) |
| Conversation | Unified message thread                           |
| Message      | Individual message (INBOUND/OUTBOUND)            |
| Contact      | Unified contact across platforms                 |
| SmartReply   | AI-generated reply suggestions                   |
| AuditLog     | Security event trail                             |

## Authentication Flow

```mermaid
sequenceDiagram
    participant U as User
    participant A as App
    participant N as NextAuth
    participant P as Provider
    participant D as Database

    U->>A: Access protected route
    A->>N: Check session
    alt No session
        N->>A: Redirect to /auth/signin
        U->>A: Enter credentials / OAuth
        A->>P: Authenticate
        P->>N: Return tokens
        N->>D: Create/update user
        N->>A: Set JWT cookie
    else Valid session
        N->>A: Return user data
    end
    A->>U: Render protected page
```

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

## AI Agent System

The agent system provides intelligent message handling with 5 core capabilities.

```mermaid
graph TB
    subgraph "Agent Architecture"
        ORCH[Orchestrator]
        CTX[Context Manager]
        DEC[Decision Engine]
        SAFE[Safety Guard]
    end

    subgraph "Capabilities"
        CAP_R[Auto-Reply]
        CAP_P[Prioritize]
        CAP_S[Summarize]
        CAP_C[Commitments]
        CAP_Q[Search]
    end

    subgraph "Adapters"
        MAT[Matrix Adapter]
        DIR[Direct Adapter]
    end

    ORCH --> CTX
    CTX --> DEC
    DEC --> SAFE
    SAFE --> CAP_R
    SAFE --> CAP_P
    SAFE --> CAP_S
    SAFE --> CAP_C
    SAFE --> CAP_Q
    CAP_R --> MAT
    CAP_R --> DIR
```

### Capabilities

| Capability      | Action                | Description                                      |
| --------------- | --------------------- | ------------------------------------------------ |
| **Respond**     | `AUTO_REPLY`          | Generates and sends AI responses                 |
| **Prioritize**  | `AUTO_PRIORITIZE`     | Scores conversation urgency (1-10)               |
| **Summarize**   | `AUTO_SUMMARIZE`      | Creates conversation summaries with action items |
| **Commitments** | `EXTRACT_COMMITMENTS` | Identifies promises and deadlines                |
| **Search**      | `SEMANTIC_SEARCH`     | Finds relevant conversations                     |

### Configuration

Users configure agent behavior in Settings > Agent:

- Control mode (off/monitor/auto-reply)
- Per-platform rules
- Approval requirements
- Safety thresholds

## Matrix Integration

```mermaid
graph LR
    subgraph "Web App"
        PROVIDER[Matrix Provider]
        HOOKS[Bridge Hooks]
        CRYPTO[E2E Encryption]
    end

    subgraph "Matrix Server"
        SYNAPSE[Synapse Homeserver]
        BRIDGES[Mautrix Bridges]
    end

    PROVIDER --> SYNAPSE
    HOOKS --> BRIDGES
    CRYPTO --> SYNAPSE
    SYNAPSE --> BRIDGES
```

### Features

- E2E encryption via Megolm (m.megolm.v1.aes-sha2)
- Device verification UI
- Room management
- Bridge command interface
- Cross-signing support

### Usage

```typescript
import { useMatrix } from "@/components/providers/matrix";

function MyComponent() {
  const { client, isConnected, rooms, sendMessage, sendBridgeCommand } =
    useMatrix();

  // Send encrypted message
  await sendMessage(roomId, "Hello!");

  // Send bridge command (e.g., QR login)
  const response = await sendBridgeCommand("discord", "login-qr");
}
```

## Security

### Credential Encryption

OAuth tokens encrypted with AES-256-GCM before storage:

```typescript
import {
  encryptCredentials,
  decryptCredentials,
} from "@/lib/security/encryption";

// Encrypt before storing
const encrypted = encryptCredentials({ access_token, refresh_token });
await prisma.channel.update({
  where: { id: channelId },
  data: { credentials: encrypted },
});

// Decrypt when needed
const credentials = decryptCredentials(channel.credentials);
```

### Rate Limiting

```typescript
import { RateLimiter } from "@/lib/security/rate-limit";

const limiter = new RateLimiter({ maxRequests: 100, windowMs: 60000 });

export async function POST(request: Request) {
  const session = await auth();
  if (!limiter.check(session.user.id)) {
    return NextResponse.json({ error: "Rate limited" }, { status: 429 });
  }
}
```

### Security Headers (via middleware)

- `Content-Security-Policy` - XSS protection
- `Strict-Transport-Security` - HTTPS enforcement
- `X-Frame-Options: DENY` - Clickjacking protection
- `X-Content-Type-Options: nosniff` - MIME sniffing protection

### Audit Logging

```typescript
import { logAuditEvent } from "@/lib/monitoring/audit-logger";

await logAuditEvent({
  userId: session.user.id,
  action: "CHANNEL_CONNECTED",
  level: "INFO",
  metadata: { channelType: "DISCORD" },
});
```

## API Patterns

### Standard Route Handler

```typescript
import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";
import { NextResponse } from "next/server";
import { z } from "zod";

const schema = z.object({
  conversationId: z.string().uuid(),
  limit: z.number().min(1).max(100).default(50),
});

export async function GET(request: Request) {
  // 1. Authentication
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // 2. Input validation
  const { searchParams } = new URL(request.url);
  const result = schema.safeParse(Object.fromEntries(searchParams));
  if (!result.success) {
    return NextResponse.json({ error: result.error.message }, { status: 400 });
  }

  // 3. Business logic with user scoping
  const messages = await prisma.message.findMany({
    where: {
      conversationId: result.data.conversationId,
      conversation: { userId: session.user.id },
    },
    take: result.data.limit,
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json(messages);
}
```

### Error Response Format

```typescript
{ error: string, details?: unknown }
```

## Internationalization (i18n)

### Supported Locales

| Code  | Language          |
| ----- | ----------------- |
| `en`  | English (default) |
| `es`  | Spanish           |
| `fr`  | French            |
| `de`  | German            |
| `jpn` | Japanese          |

### URL Structure

All routes are prefixed with the locale:

- `/en/app` - English dashboard
- `/es/app` - Spanish dashboard
- `/fr/auth/signin` - French sign-in

### Usage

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
```

## Push Notifications

Browser notifications via Web Push API.

### Usage

```typescript
import { useNotifications } from "@/hooks/use-notifications";

function MyComponent() {
  const {
    permission,
    isSupported,
    requestPermission,
    showNotification,
    preferences,
  } = useNotifications();

  // Request permission
  await requestPermission();

  // Show notification
  await showNotification({
    title: "New Message",
    body: "You have a new message from John",
    data: { conversationId: "123" },
  });
}
```

### Preferences

| Setting                    | Description               |
| -------------------------- | ------------------------- |
| `enabled`                  | Master toggle             |
| `soundEnabled`             | Play notification sound   |
| `notifyFor.allMessages`    | All message notifications |
| `notifyFor.directMessages` | DM notifications only     |
| `notifyFor.mentions`       | Mention notifications     |
| `notifyFor.priority`       | Priority messages         |
| `doNotDisturb`             | Scheduled quiet hours     |

## E2E Testing

Playwright-based end-to-end tests in the `e2e/` directory.

### Test Files

| File              | Coverage                                        |
| ----------------- | ----------------------------------------------- |
| `landing.spec.ts` | Hero section, navigation, responsiveness        |
| `auth.spec.ts`    | Sign in, sign up, password reset flows          |
| `app.spec.ts`     | Authenticated dashboard, channels, inbox        |
| `pages.spec.ts`   | Public pages, locale handling, security headers |

### Running Tests

```bash
pnpm test:e2e                # Run all tests
pnpm test:e2e:ui             # Interactive UI mode
pnpm test:e2e e2e/auth.spec.ts  # Run specific file
pnpm test:e2e --project=chromium  # Specific browser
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
MICROSOFT_CLIENT_ID=
MICROSOFT_CLIENT_SECRET=

# AI
OPENAI_API_KEY=
GOOGLE_GENERATIVE_AI_API_KEY=

# Matrix
MATRIX_HOMESERVER_URL=
MATRIX_ACCESS_TOKEN=
```

## Component Patterns

### UI Components

Base components in `components/ui/` follow Radix UI + Tailwind patterns:

```typescript
// components/ui/button.tsx
import { cva, type VariantProps } from "class-variance-authority";

const buttonVariants = cva("...base classes...", {
  variants: {
    variant: { default: "...", destructive: "..." },
    size: { default: "...", sm: "...", lg: "..." },
  },
});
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
