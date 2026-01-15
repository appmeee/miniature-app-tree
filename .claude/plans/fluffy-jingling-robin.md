# AppMeee: n8n Integration & Codebase Cleanup Plan

## Overview

This plan covers two initiatives:
1. **n8n Integration** - Enable workflow automation via webhooks and API endpoints
2. **Codebase Cleanup** - Remove redundancies and consolidate duplicate patterns

---

## Part 1: n8n Integration

### Architecture

```
┌─────────────────┐         ┌─────────────────┐
│    AppMeee      │ ──────► │      n8n        │
│  (Webhooks)     │         │  (Workflows)    │
└─────────────────┘         └─────────────────┘
        ▲                           │
        │                           ▼
        └───────────────────────────┘
              (API Calls)
```

**Two-way integration:**
- **Outbound**: AppMeee sends webhooks when events occur (new message, action pending, etc.)
- **Inbound**: n8n calls AppMeee API to send messages, approve actions, sync data

### Phase 1: Database Schema

Add to `prisma/schema.prisma`:

```prisma
model ApiKey {
  id          String   @id @default(cuid())
  userId      String
  user        User     @relation(fields: [userId], references: [id])
  name        String   // "n8n Production", "Zapier", etc.
  keyHash     String   @unique // SHA-256 hash of the key
  keyPrefix   String   // First 8 chars for identification
  scopes      String[] // ["messages:read", "messages:write", "agent:approve"]
  lastUsedAt  DateTime?
  expiresAt   DateTime?
  createdAt   DateTime @default(now())
  revokedAt   DateTime?

  @@index([userId])
  @@index([keyHash])
}

model WebhookSubscription {
  id          String   @id @default(cuid())
  userId      String
  user        User     @relation(fields: [userId], references: [id])
  url         String   // n8n webhook URL
  secret      String   // HMAC signing secret (encrypted)
  events      String[] // ["message.received", "agent.action_pending", etc.]
  isActive    Boolean  @default(true)
  lastError   String?
  failCount   Int      @default(0)
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  @@index([userId])
}
```

### Phase 2: API Key Management

**Files to create:**

```
apps/web/
├── lib/
│   └── api/
│       ├── api-keys.ts          # Key generation, validation, hashing
│       └── webhook-dispatcher.ts # Send webhooks with retry logic
└── app/api/
    └── webhooks/
        └── keys/
            └── route.ts         # GET (list), POST (create)
            └── [id]/
                └── route.ts     # DELETE (revoke)
```

**Key features:**
- Generate secure random API keys (32 bytes, base64)
- Store only SHA-256 hash in database
- Return full key only once at creation
- Support scopes for granular permissions

### Phase 3: Webhook Subscription Endpoints

**Files to create:**

```
apps/web/app/api/webhooks/
├── subscribe/
│   └── route.ts              # POST: Create subscription
├── subscriptions/
│   └── route.ts              # GET: List subscriptions
│   └── [id]/
│       └── route.ts          # DELETE: Remove subscription
└── test/
    └── route.ts              # POST: Send test webhook
```

**Supported events:**
- `message.received` - New inbound message
- `message.sent` - Outbound message delivered
- `agent.action_pending` - Action awaiting approval
- `agent.action_executed` - Action was executed
- `agent.action_rejected` - Action was rejected
- `contact.created` - New contact added
- `conversation.created` - New conversation started

### Phase 4: Webhook Dispatcher

Integrate with existing orchestrator event system:

```typescript
// lib/api/webhook-dispatcher.ts
export class WebhookDispatcher {
  async dispatch(userId: string, event: string, payload: unknown): Promise<void> {
    const subscriptions = await this.getActiveSubscriptions(userId, event);

    for (const sub of subscriptions) {
      await this.sendWithRetry(sub, event, payload);
    }
  }

  private async sendWithRetry(sub: WebhookSubscription, event: string, payload: unknown) {
    const signature = this.sign(payload, sub.secret);

    // Exponential backoff: 1s, 2s, 4s, 8s, 16s
    for (let attempt = 0; attempt < 5; attempt++) {
      try {
        await fetch(sub.url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Webhook-Event': event,
            'X-Webhook-Signature': signature,
            'X-Webhook-Timestamp': Date.now().toString(),
          },
          body: JSON.stringify(payload),
        });
        return; // Success
      } catch (error) {
        await sleep(1000 * Math.pow(2, attempt));
      }
    }

    // Mark subscription as failing
    await this.incrementFailCount(sub.id);
  }
}
```

### Phase 5: Public API Endpoints (n8n Actions)

**Files to create:**

```
apps/web/app/api/v1/
├── messages/
│   ├── route.ts              # GET: List messages, POST: Send message
│   └── [id]/
│       └── route.ts          # GET: Single message
├── conversations/
│   ├── route.ts              # GET: List conversations
│   └── [id]/
│       └── route.ts          # GET: Conversation with messages
├── contacts/
│   └── route.ts              # GET: List, POST: Create
├── agent/
│   ├── pending/
│   │   └── route.ts          # GET: List pending actions
│   ├── approve/
│   │   └── [id]/route.ts     # POST: Approve action
│   └── reject/
│       └── [id]/route.ts     # POST: Reject action
└── sync/
    └── route.ts              # POST: Trigger platform sync
```

**Authentication middleware:**

```typescript
// lib/api/middleware/with-api-key.ts
export function withApiKey(handler: ApiHandler, requiredScopes: string[]) {
  return async (request: NextRequest) => {
    const apiKey = request.headers.get('x-api-key');

    if (!apiKey) {
      return NextResponse.json({ error: 'Missing API key' }, { status: 401 });
    }

    const keyRecord = await validateApiKey(apiKey);
    if (!keyRecord) {
      return NextResponse.json({ error: 'Invalid API key' }, { status: 401 });
    }

    // Check scopes
    const hasScopes = requiredScopes.every(s => keyRecord.scopes.includes(s));
    if (!hasScopes) {
      return NextResponse.json({ error: 'Insufficient permissions' }, { status: 403 });
    }

    // Update last used
    await prisma.apiKey.update({
      where: { id: keyRecord.id },
      data: { lastUsedAt: new Date() }
    });

    return handler(request, keyRecord.user);
  };
}
```

### Phase 6: Settings UI

Add API key management to settings modal:

```
components/settings/
└── api-keys-section.tsx      # List keys, create new, revoke
└── webhooks-section.tsx      # List subscriptions, add new, test
```

---

## Part 2: Codebase Cleanup

### Task 1: Delete Single-Export Index Files

**Files to delete:**
- `components/contacts/index.ts`
- `components/email/index.ts`
- `components/inbox/index.ts`
- `components/settings/index.ts`
- `components/agent/activity/index.ts`

**Imports to update:** ~5 files that import from these directories

**Estimated time:** 15 minutes

### Task 2: Extract Route Middleware

**Create:** `lib/api/middleware/with-auth.ts`

```typescript
export function withAuth<T extends (...args: unknown[]) => Promise<Response>>(
  handler: (request: Request, user: { id: string; email: string }) => Promise<Response>
): T {
  return (async (request: Request) => {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    return handler(request, session.user);
  }) as T;
}
```

**Apply to routes:** All 40+ routes with duplicate auth checks

**Estimated savings:** 80-120 lines

### Task 3: Create Sync Route Factory

**Create:** `lib/api/handlers/create-sync-route.ts`

```typescript
export function createSyncRoute(SyncServiceClass: SyncServiceConstructor) {
  return withAuth(async (request, user) => {
    try {
      const syncService = new SyncServiceClass(user.id);
      const result = await syncService.syncMessages();
      syncService.startRealtimeSync().catch(console.error);

      return NextResponse.json({
        success: true,
        synced: result.synced,
        errors: result.errors,
      });
    } catch (error) {
      console.error(`[Sync] Error:`, error);
      return NextResponse.json(
        { error: error instanceof Error ? error.message : 'Sync failed' },
        { status: 500 }
      );
    }
  });
}
```

**Apply to:**
- `integrations/discord/sync/route.ts`
- `integrations/slack/sync/route.ts`
- `integrations/gmail/sync/route.ts`

**Estimated savings:** 60-80 lines

### Task 4: Create Base Sync Service (Optional - Lower Priority)

**Create:** `lib/integrations/base-sync.ts`

Abstract common patterns:
- Constructor with userId and client
- `syncMessages()` template method
- `saveMessage()` with platform-specific overrides
- `upsertConversation()` shared logic
- Error handling and logging

**Refactor:**
- `discord/sync.ts` → extends `BaseSyncService`
- `slack/sync.ts` → extends `BaseSyncService`
- `gmail/sync.ts` → extends `BaseSyncService`

**Estimated savings:** 200-300 lines

---

## User Decisions

- **API Scopes**: Granular (`messages:read`, `messages:write`, `agent:approve`, etc.)
- **API Versioning**: Yes, use `/api/v1/` prefix
- **Priority**: Inbound API first (n8n → AppMeee)

---

## Granular Scopes Definition

```typescript
const API_SCOPES = {
  // Messages
  'messages:read': 'Read messages and conversations',
  'messages:write': 'Send messages',
  'messages:delete': 'Delete messages',

  // Conversations
  'conversations:read': 'List and view conversations',
  'conversations:write': 'Create conversations',

  // Contacts
  'contacts:read': 'List and view contacts',
  'contacts:write': 'Create and update contacts',

  // Agent
  'agent:read': 'View pending actions and history',
  'agent:approve': 'Approve pending actions',
  'agent:reject': 'Reject pending actions',
  'agent:settings': 'Modify agent settings',

  // Sync
  'sync:trigger': 'Trigger platform sync',

  // Webhooks
  'webhooks:manage': 'Create and manage webhook subscriptions',
} as const;
```

---

## Implementation Order

### Phase 1: Foundation (Priority: HIGH)
1. [ ] Add `ApiKey` model to Prisma schema
2. [ ] Run migration
3. [ ] Implement API key utilities (`lib/api/api-keys.ts`)
4. [ ] Create `withApiKey` middleware (`lib/api/middleware/with-api-key.ts`)
5. [ ] Create API key management endpoints (`/api/v1/keys/`)

### Phase 2: Inbound API - Messages & Conversations
1. [ ] Create `/api/v1/messages/` - GET (list), POST (send)
2. [ ] Create `/api/v1/messages/[id]/` - GET (single message)
3. [ ] Create `/api/v1/conversations/` - GET (list)
4. [ ] Create `/api/v1/conversations/[id]/` - GET (with messages)
5. [ ] Add rate limiting per API key

### Phase 3: Inbound API - Agent Actions
1. [ ] Create `/api/v1/agent/pending/` - GET (list pending)
2. [ ] Create `/api/v1/agent/approve/[id]/` - POST (approve)
3. [ ] Create `/api/v1/agent/reject/[id]/` - POST (reject)
4. [ ] Create `/api/v1/agent/history/` - GET (action history)

### Phase 4: Webhooks (Outbound)
1. [ ] Add `WebhookSubscription` model to Prisma
2. [ ] Implement webhook dispatcher
3. [ ] Create subscription endpoints (`/api/v1/webhooks/`)
4. [ ] Integrate with orchestrator events
5. [ ] Add webhook test endpoint

### Phase 5: UI & Cleanup
1. [ ] Add API keys section to settings modal
2. [ ] Add webhooks section to settings modal
3. [ ] Delete single-export index files
4. [ ] Create `withAuth` middleware for internal routes
5. [ ] Create sync route factory

---

## Critical Files

### Phase 1 Files
- `prisma/schema.prisma` - Add ApiKey model
- `lib/api/api-keys.ts` - Key generation, validation, hashing
- `lib/api/middleware/with-api-key.ts` - API authentication middleware
- `app/api/v1/keys/route.ts` - Key management (create, list)
- `app/api/v1/keys/[id]/route.ts` - Key management (revoke)

### Phase 2-3 Files
- `app/api/v1/messages/route.ts` - Messages list + send
- `app/api/v1/conversations/route.ts` - Conversations list
- `app/api/v1/agent/pending/route.ts` - Pending actions
- `app/api/v1/agent/approve/[id]/route.ts` - Approve action
- `app/api/v1/agent/reject/[id]/route.ts` - Reject action

### Phase 4 Files
- `prisma/schema.prisma` - Add WebhookSubscription model
- `lib/api/webhook-dispatcher.ts` - Dispatch logic with retry
- `app/api/v1/webhooks/route.ts` - Subscription management
- `lib/agent/core/orchestrator.ts` - Hook dispatcher into events

### Cleanup Files
- `lib/api/middleware/with-auth.ts` - Auth middleware
- `components/contacts/index.ts` - DELETE
- `components/email/index.ts` - DELETE
- `components/inbox/index.ts` - DELETE
- `components/settings/index.ts` - DELETE
- `components/agent/activity/index.ts` - DELETE
