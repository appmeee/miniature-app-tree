# AppMeee

Unified messaging platform for busy professionals. Aggregates iMessage, Discord, Slack, Gmail, and Matrix into a single inbox with AI-powered smart replies.

## Project Structure

```
AppMeee/
├── apps/
│   ├── web/                 # Next.js 16 main application
│   └── desktop/             # Electron companion app (macOS)
├── packages/
│   └── eslint-config/       # Shared ESLint config (used by web)
└── docker/                  # Matrix Synapse server configs
```

## Tech Stack

- **Monorepo**: Turborepo + pnpm 10.24.0
- **Web**: Next.js 16 (App Router), React 19, Tailwind CSS
- **Desktop**: Electron 25, esbuild, native Swift/C++ bindings
- **Database**: PostgreSQL + Prisma ORM 7.1
- **Auth**: NextAuth.js 5.0 (Google, Discord, Credentials)
- **Realtime**: Supabase Realtime + Socket.io
- **AI**: OpenAI API for smart replies

## Common Commands

```bash
pnpm install                 # Install all dependencies
pnpm dev                     # Run all apps in dev mode
pnpm build                   # Build all packages
pnpm -F appmeee-web dev      # Run web app only
pnpm -F appmeee-desktop dev  # Run desktop app only
pnpm lint                    # Lint all packages
pnpm check-types             # TypeScript check all packages
```

### Database

```bash
cd apps/web
pnpm db:generate             # Generate Prisma client
pnpm db:push                 # Push schema to database
pnpm db:studio               # Open Prisma Studio
```

### Matrix Infrastructure

```bash
pnpm matrix:up               # Start Synapse + all bridges (compose)
pnpm matrix:down             # Stop all Matrix services (compose)
pnpm matrix:status           # Show container status
pnpm matrix:logs             # Follow Synapse logs
pnpm matrix:start            # Start existing containers
pnpm matrix:stop             # Stop containers (preserves data)
pnpm matrix:restart          # Restart all containers
```

## Environment Setup

Copy `apps/web/.env.example` to `apps/web/.env.local` and fill in:

```bash
# Required
DATABASE_URL=                # PostgreSQL connection string
NEXTAUTH_SECRET=             # openssl rand -base64 32
ENCRYPTION_KEY=              # openssl rand -hex 32

# OAuth (per integration)
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
DISCORD_CLIENT_ID=
DISCORD_CLIENT_SECRET=
SLACK_CLIENT_ID=
SLACK_CLIENT_SECRET=

# Realtime
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
```

## Architecture Decisions

### Zero Trust Security
Every request verified via middleware. Device fingerprinting, session validation, automatic audit logging.
- See: `@apps/web/middleware.ts`

### Unified Message Model
All platforms normalize to: User → Channel → Conversation → Message. Platform-specific data stored in JSON fields.
- See: `@apps/web/prisma/schema.prisma`

### Desktop Bridge Pattern
Electron app runs local Express server + Socket.io. Web app connects for native features (iMessage access, Matrix E2E encryption).
- See: `@apps/desktop/src/main/services/api-server.ts`

## Integration Patterns

Each integration follows the same pattern:
1. OAuth flow stores encrypted tokens in `Channel.credentials`
2. Sync service pulls messages into unified `Message` table
3. Real-time updates via platform webhooks or polling
4. Send via platform-specific API client

Integrations: `@apps/web/lib/integrations/{discord,slack,gmail,imessage}/`

## Database Schema (Key Models)

```
User           → Authenticated user
Channel        → Connected platform (GMAIL, SLACK, DISCORD, IMESSAGE, MATRIX)
Conversation   → Unified thread across platforms
Message        → Individual message (INBOUND/OUTBOUND)
Contact        → Unified contact list
SmartReply     → AI-generated suggestions
AuditLog       → Security audit trail
```

## Key Files

| File | Purpose |
|------|---------|
| `apps/web/auth.ts` | NextAuth configuration |
| `apps/web/middleware.ts` | Security middleware, route protection |
| `apps/web/prisma/schema.prisma` | Database schema |
| `apps/desktop/src/main/index.ts` | Electron main process, IPC handlers |
| `apps/web/lib/security/encryption.ts` | AES-256-GCM credential encryption |

## Development Workflow

1. Create feature branch: `git checkout -b feature/your-feature`
2. Make changes with type checking: `pnpm check-types`
3. Test locally: `pnpm dev`
4. Lint before commit: `pnpm lint`
5. Push and create PR

## Git Commit Rules

- Do NOT add `Co-Authored-By` lines to commits
- Do NOT add "Claude" or "Claude Code" references in PRs, commits, or comments
- Keep commit messages concise and descriptive
- Use imperative mood (e.g., "fix bug" not "fixed bug")

## Sensitive Files - NEVER Commit

These files contain credentials and must NEVER be committed:

| File | Contains |
|------|----------|
| `.claude/.rules` | Server IPs, database passwords, SSH access |
| `.env.local` | API keys, secrets |
| `*.local.json` | Local configuration with secrets |

Before committing any file in `.claude/`, verify it's in `.gitignore`. If you accidentally commit sensitive data, rewrite git history with `git filter-repo`.

## Code Comments

- Only add helpful comments that explain WHY, not WHAT
- Never add verbose prefixes like `CRITICAL:`, `NOTE:`, `FIX:`, `OPTIMIZATION:`
- Maintain the codebase's existing comment style
- If code is self-explanatory, don't add a comment

## Troubleshooting

### Prisma client out of sync
```bash
cd apps/web && pnpm db:generate
```

### Port already in use
```bash
lsof -i :3000 | grep LISTEN | awk '{print $2}' | xargs kill
```

### Desktop app can't connect to web
Check that web app is running on `https://localhost:3000` with valid certs.
