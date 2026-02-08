# AppMeee

Unified messaging platform for busy professionals. Aggregates messages from multiple platforms into a single inbox with AI-powered smart replies and agentic automation.

## Architecture Overview

**Matrix as the messaging backbone.** All platforms (WhatsApp, Discord, Signal, Telegram, iMessage, etc.) connect through Matrix bridges (mautrix). This provides:

- End-to-end encryption across all platforms
- Unified message storage and sync
- Cross-platform message history

## Project Structure

```
AppMeee/
├── apps/
│   ├── web/                 # Next.js 16 main application
│   ├── desktop/             # Electron companion (macOS native features)
│   └── browser-extension/   # Chrome extension
├── packages/
│   ├── eslint-config/       # Shared ESLint config
│   ├── typescript-config/   # Shared TS config
│   └── ui/                  # Shared UI components
└── scripts/                 # Build/deploy scripts
```

## Tech Stack

| Layer     | Technology                                     |
| --------- | ---------------------------------------------- |
| Framework | Next.js 16 (App Router), React 19              |
| Styling   | Tailwind CSS 3.4                               |
| Database  | PostgreSQL + Prisma 7.1                        |
| Auth      | NextAuth.js 5.0 (Google, Discord, Credentials) |
| Realtime  | Supabase Realtime                              |
| Messaging | matrix-js-sdk 39.x with E2EE                   |
| Testing   | Playwright (E2E)                               |
| AI        | OpenAI API                                     |
| Monorepo  | Turborepo + pnpm                               |

## Key Integrations

### Matrix Bridges (via mautrix on VPS)

- WhatsApp, Discord, Signal, Telegram
- Google Messages, Google Voice
- LinkedIn, Slack

### Direct Integrations

- Gmail (OAuth)
- iMessage (via Desktop app)
- Outlook, Teams (OAuth)

## Matrix Provider Architecture

See `apps/web/components/providers/matrix/` for full implementation.

| File                                | Purpose                                             |
| ----------------------------------- | --------------------------------------------------- |
| `core-provider.tsx`                 | Main provider, client lifecycle, E2EE orchestration |
| `hooks/use-matrix-client.ts`        | Client creation and connection                      |
| `hooks/use-crypto-init.ts`          | Crypto bootstrap and cross-signing                  |
| `hooks/use-secret-storage-setup.ts` | Recovery key and secret storage                     |
| `hooks/use-matrix-sync.ts`          | Room/message synchronization                        |
| `hooks/use-matrix-events.ts`        | Event listeners and handlers                        |
| `helpers/crypto-helpers.ts`         | Cross-signing, device verification                  |
| `helpers/key-request-helper.ts`     | Megolm key request handling                         |
| `utils/storage.ts`                  | localStorage/IndexedDB utilities                    |

**E2EE concepts:**

- Cross-signing: Device must be signed before bridges share keys
- Trust model: `cross-signed-tofu` - first-use trust is permanent
- Recovery key: Stored encrypted in PostgreSQL (`UserRecoveryKey`)
- Debugging: See `.claude/.rules` for SQL queries and procedures

## Agent Architecture

```
lib/agent/
├── core/           # Agent orchestration
├── adapters/       # Platform-specific send logic (matrix-adapter.ts)
├── capabilities/   # Agent skills
├── decision/       # Action decision logic
├── context/        # Conversation context
└── safety/         # Safety guardrails
```

**Current state:** Functional but not truly agentic. See issue #149 for roadmap to proper orchestrator pattern.

## Database Schema

See `apps/web/prisma/schema.prisma` for the full data model.

## Common Commands

```bash
pnpm dev                     # Run all apps
pnpm build                   # Production build
pnpm lint                    # ESLint
pnpm check-types             # TypeScript check
```

### Database

```bash
cd apps/web
pnpm db:generate             # Generate Prisma client
pnpm db:push                 # Push schema changes
pnpm db:studio               # Open Prisma Studio
```

### Matrix (VPS)

```bash
pnpm matrix:up               # Start Synapse + bridges
pnpm matrix:down             # Stop all
pnpm matrix:logs             # Follow Synapse logs
```

VPS access details in `.claude/.rules` (never commit).

## Key Files

| File                                                     | Purpose                              |
| -------------------------------------------------------- | ------------------------------------ |
| `apps/web/prisma/schema.prisma`                          | Database schema                      |
| `apps/web/auth.ts`                                       | NextAuth configuration               |
| `apps/web/middleware.ts`                                 | Route protection, security headers   |
| `apps/web/lib/db/prisma.ts`                              | Prisma client                        |
| `apps/web/lib/matrix/client.ts`                          | Matrix client config, token handling |
| `apps/web/lib/security/encryption.ts`                    | AES-256-GCM credential encryption    |
| `apps/web/lib/agent/core/orchestrator.ts`                | Agent orchestration                  |
| `apps/web/components/providers/matrix/core-provider.tsx` | Matrix E2EE provider                 |
| `.claude/.rules`                                         | VPS access, debugging (NEVER commit) |

## Git Rules

**Workflow for code changes (non-markdown):**

1. Create GitHub issue first:
   - Assign to user: `--assignee @me`
   - Add relevant labels: `--label bug`, `--label enhancement`, etc.
   - Avoid duplicate labels
2. Create branch from issue (`feature/`, `fix/`, `chore/`)
3. Make changes
4. Create PR linking to issue

**Branch protection:**

- Do NOT commit directly to main
- Do NOT bypass GitHub branch protection rules
- Do NOT force push to main

**Commit messages:**

- Do NOT add `Co-Authored-By` lines
- Do NOT add "Claude" or "Claude Code" references
- Do NOT write commit messages that hint at security issues (e.g., "remove password", "fix leaked key")
- Use imperative mood, concise messages ("fix bug" not "fixed bug")
- Use `[skip ci]` for markdown/docs-only changes to save runner minutes

## Sensitive Data Rules

**NEVER put in public files (including CLAUDE.md):**

- IP addresses, server hostnames
- Passwords, API keys, tokens
- Database credentials
- SSH access details

Keep all sensitive info in `.claude/.rules` (gitignored). If accidentally committed, use `git filter-repo` to purge history.

## Test-Driven Development

**TDD is mandatory.** Always write tests before or alongside implementation, never as an afterthought.

- Write tests for new functions/modules BEFORE considering the feature complete
- Run tests after every meaningful change — don't rely on type checks alone
- Test the integration, not just the units: verify that encrypted data flows through write → store → read → decrypt correctly
- When modifying existing code, run its existing tests first to establish a baseline, then add tests for new behavior
- A feature without tests is not done

## Code Style

- Only add comments that explain WHY, not WHAT
- No verbose prefixes (`CRITICAL:`, `NOTE:`, `FIX:`)
- If code is self-explanatory, no comment needed

## Learning from Issues

When you encounter and solve a recurring issue, add it to `.claude/.rules`. This is our source of truth for:

- Debugging procedures
- SQL queries for common problems
- Solutions to issues we've already solved

Pattern: **Issue → Solution → Document in .rules → Never repeat**

## Skills and Agents

- Always use relevant skills when available (invoke via `/skillname`)
- Run parallel agents when tasks are independent and complex work benefits from concurrency
- Create new skills or agents for specialized tasks that don't have existing coverage
- Before creating: check if a similar skill/agent already exists
- Skills should be focused and reusable

## After /compact

When context is compacted, immediately:

1. Read `CLAUDE.md` to restore project rules
2. Reference `.claude/.rules` for debugging procedures when needed

These files are the source of truth - don't rely on compacted memory alone.

## Troubleshooting

### Prisma client out of sync

```bash
cd apps/web && pnpm db:generate
```

### Matrix E2EE issues

See `.claude/.rules` for debugging procedures, SQL queries, and common fixes.

### Port 3000 in use

```bash
lsof -i :3000 | grep LISTEN | awk '{print $2}' | xargs kill
```
