# AppMeee Web App

Next.js 16 application with App Router, React 19, and Tailwind CSS.

## Directory Structure

```
apps/web/
├── app/
│   ├── auth/                    # Sign-in, sign-up pages
│   ├── (authenticated)/         # Protected routes (dashboard)
│   └── api/
│       ├── auth/[...nextauth]/  # NextAuth routes
│       ├── messages/            # Message CRUD
│       ├── conversations/       # Conversation management
│       ├── contacts/            # Contact management & search
│       ├── integrations/        # Platform endpoints
│       │   ├── discord/
│       │   ├── slack/
│       │   ├── gmail/
│       │   └── imessage/
│       ├── ai/                  # Smart reply generation
│       └── monitoring/          # Health checks
├── components/
│   ├── ui/                      # Base components (shadcn-style)
│   ├── sidebar/                 # Navigation
│   ├── inbox/                   # Message list
│   ├── conversation/            # Thread view
│   ├── contacts/                # Contacts panel
│   └── integrations/            # Platform UIs
├── e2e/                         # Playwright E2E tests
├── lib/
│   ├── db/                      # Prisma client
│   ├── auth/                    # Auth utilities
│   ├── security/                # Encryption, rate limiting
│   └── integrations/            # Platform clients
├── hooks/                       # React hooks
└── types/                       # TypeScript definitions
```

## Commands

```bash
pnpm dev                    # Start dev server on :3000
pnpm build                  # Production build
pnpm lint                   # ESLint check
pnpm check-types            # TypeScript check
pnpm db:generate            # Generate Prisma client
pnpm db:push                # Push schema changes
pnpm db:studio              # Open Prisma Studio
```

## Authentication

NextAuth.js 5.0 configured in `@auth.ts`:

| Provider      | Use Case                |
| ------------- | ----------------------- |
| Google OAuth  | Primary login           |
| Discord OAuth | Alternative login       |
| Credentials   | Email/password (bcrypt) |

Session strategy: **JWT** (not database sessions)

### Protected Routes

Middleware (`@middleware.ts`) enforces auth on all routes except:

- `/` - Landing page
- `/auth/*` - Login/signup
- `/api/auth` - NextAuth endpoints
- `/api/monitoring/health` - Health checks

### Auth Flow

```typescript
import { auth } from "@/auth";

const session = await auth();
if (!session?.user?.id) {
  // Not authenticated
}
```

## Database

Prisma ORM with PostgreSQL. Schema: `@prisma/schema.prisma`

### Key Models

| Model          | Purpose                                                      |
| -------------- | ------------------------------------------------------------ |
| `User`         | Authenticated user                                           |
| `Channel`      | Connected platform (GMAIL, SLACK, DISCORD, IMESSAGE, MATRIX) |
| `Conversation` | Unified thread across platforms                              |
| `Message`      | Individual message (INBOUND/OUTBOUND)                        |
| `Contact`      | Unified contact list                                         |
| `SmartReply`   | AI-generated suggestions                                     |
| `AuditLog`     | Security audit trail                                         |

### Credentials Storage

OAuth tokens encrypted with AES-256-GCM before storing:

```typescript
import {
  encryptCredentials,
  decryptCredentials,
} from "@/lib/security/encryption";

// Store
const encrypted = encryptCredentials({ access_token, refresh_token });
await prisma.channel.update({ data: { credentials: encrypted } });

// Retrieve
const creds = decryptCredentials(channel.credentials);
```

## API Patterns

### Route Handler Template

```typescript
import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";
import { NextResponse } from "next/server";
import { z } from "zod";

const schema = z.object({
  conversationId: z.string(),
  limit: z.number().min(1).max(100).default(50),
});

export async function GET(request: Request) {
  // 1. Auth check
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

  // 3. Business logic
  const data = await prisma.message.findMany({
    where: { conversationId: result.data.conversationId },
    take: result.data.limit,
  });

  return NextResponse.json(data);
}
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
  // ...
}
```

### Error Response Shape

Always return consistent error format:

```typescript
{ error: string, details?: any }
```

## Security

### Headers (via middleware)

- `Content-Security-Policy` - XSS protection
- `Strict-Transport-Security` - HTTPS enforcement
- `X-Frame-Options: DENY` - Clickjacking protection
- `X-Content-Type-Options: nosniff` - MIME sniffing protection

### Audit Logging

All security events logged to `AuditLog` table:

```typescript
import { logAuditEvent } from "@/lib/monitoring/audit";

await logAuditEvent({
  userId: session.user.id,
  action: "CHANNEL_CONNECTED",
  level: "INFO",
  metadata: { channelType: "DISCORD" },
});
```

## Integration Clients

Each platform: `@lib/integrations/{platform}/client.ts`

```typescript
import { getDiscordClient } from "@/lib/integrations/discord/client";

const client = await getDiscordClient(channel);
const messages = await client.getMessages(channelId, limit);
await client.sendMessage(channelId, content);
```

### Adding New Integration

1. Create `lib/integrations/{platform}/client.ts`
2. Add OAuth route in `app/api/integrations/{platform}/auth/route.ts`
3. Add sync route in `app/api/integrations/{platform}/sync/route.ts`
4. Add send route in `app/api/integrations/{platform}/send/route.ts`
5. Add ChannelType to Prisma schema enum

## Component Patterns

- **UI primitives**: Radix UI + Tailwind (shadcn/ui style) in `@components/ui/`
- **Global state**: Zustand stores in `@lib/stores/`
- **Server state**: TanStack React Query
- **Forms**: React Hook Form + Zod validation

### Component File Structure

```
components/
└── feature-name/
    ├── feature-name.tsx      # Main component
    ├── use-feature-name.ts   # Hook (if needed)
    └── index.ts              # Re-export
```

## Environment Variables

Required in `.env.local`:

```bash
# Core
DATABASE_URL=postgresql://...
NEXTAUTH_SECRET=             # openssl rand -base64 32
NEXTAUTH_URL=http://localhost:3000
ENCRYPTION_KEY=              # openssl rand -hex 32

# Supabase (realtime)
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=

# OAuth per integration
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
DISCORD_CLIENT_ID=
DISCORD_CLIENT_SECRET=
SLACK_CLIENT_ID=
SLACK_CLIENT_SECRET=
```

Full template: `@.env.example`

## Testing

### E2E Tests (Playwright)

End-to-end tests using Playwright for browser automation.

```
e2e/
├── landing.spec.ts   # Landing page tests
├── auth.spec.ts      # Authentication flows
├── app.spec.ts       # Authenticated app tests
└── pages.spec.ts     # Public pages, locale, performance
```

### Test Commands

```bash
pnpm test:e2e              # Run all E2E tests
pnpm test:e2e:ui           # Interactive UI mode
pnpm test:e2e:headed       # Run with visible browser
pnpm test:e2e:debug        # Debug mode with inspector
pnpm playwright:install    # Install browser binaries
```

### Running Specific Tests

```bash
# Run single test file
pnpm test:e2e e2e/auth.spec.ts

# Run specific browser only
pnpm test:e2e --project=chromium

# Run with test credentials for login tests
TEST_USER_EMAIL=test@example.com TEST_USER_PASSWORD=pass pnpm test:e2e
```

### Configuration

- Config: `playwright.config.ts`
- Browsers: Chromium, Firefox, WebKit, Mobile Chrome, Mobile Safari
- Base URL: `https://local.appmeee.com:3000` (dev) / `https://localhost:3000` (CI)
- Reports: HTML report at `playwright-report/`
