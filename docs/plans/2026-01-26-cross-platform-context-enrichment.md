# Cross-Platform Context Enrichment Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Enable the agent to automatically gather context from ALL platforms when processing a message from a contact, so the agent understands the full relationship history regardless of which platform the current message arrived on.

**Architecture:** Extend the `ContextManager` to detect the contact from an incoming message, find all conversations with that contact across platforms, and pull relevant recent messages into the agent's context window. This gives the AI a unified view of the relationship.

**Tech Stack:** TypeScript, Prisma, existing agent framework (`lib/agent/`), existing contact-conversation linking (`/api/contacts/conversations`)

---

## The Problem

**Current State:**
```
WhatsApp message arrives → Agent sees only WhatsApp conversation history
```

**Desired State:**
```
WhatsApp message arrives → Agent identifies contact →
  → Finds Slack, Gmail, iMessage conversations with same contact →
  → Pulls relevant messages from ALL platforms into context →
  → Makes decisions with full relationship awareness
```

## Design Overview

### New Type: `CrossPlatformContext`

```typescript
interface CrossPlatformContext {
  // The primary contact identified from the event
  contact: {
    id: string;
    name: string;
    email?: string;
    phone?: string;
    platforms: string[]; // ['WHATSAPP', 'SLACK', 'GMAIL']
  };

  // Related conversations across platforms
  relatedConversations: Array<{
    id: string;
    platform: ChannelType;
    title?: string;
    lastMessageAt: Date;
    messageCount: number;
    // Key recent messages from this conversation
    recentMessages: ConversationMessage[];
  }>;

  // Aggregated relationship signals
  relationshipSignals: {
    totalInteractions: number;
    lastInteraction: Date;
    primaryPlatform: ChannelType; // Most frequent
    averageResponseTime?: number;
    // Extracted commitments/promises from recent messages
    pendingCommitments?: string[];
    // Topics discussed recently
    recentTopics?: string[];
  };
}
```

### Modified `AgentContext`

```typescript
export interface AgentContext {
  // ... existing fields ...

  // NEW: Cross-platform context for the contact
  crossPlatform?: CrossPlatformContext;
}
```

---

## Automatic Contact Detection Strategy

The system must automatically identify when the same person is messaging on different platforms. This happens WITHOUT manual linking by the user - detection is automatic based on identifying signals.

### Detection Priority (Most to Least Reliable)

| Priority | Signal | Why It Works | Example |
|----------|--------|--------------|---------|
| 1 | **Email exact match** | Email is unique identifier | `john@acme.com` on Gmail = `john@acme.com` in Slack profile |
| 2 | **Phone number match** | Phone is reliable but needs normalization | `+1 (555) 123-4567` = `5551234567` |
| 3 | **ConversationContact link** | Existing database relationship | Contact already linked to Conversation via junction table |
| 4 | **Name + other signal** | Name alone is ambiguous | "John Smith" + same company domain |

### Implementation Approach

```
Message arrives with sender: { name: "John Doe", email: "john@acme.com" }
                                    ↓
Step 1: Check Contact table for email match
        → SELECT * FROM Contact WHERE userId = ? AND email = 'john@acme.com'
                                    ↓
Step 2: If no match, check phone (if provided)
        → Normalize phone: strip non-digits, handle country codes
        → Search metadata JSON for phone match
                                    ↓
Step 3: If no match, try name (least reliable)
        → Clean name: remove platform suffixes like "(Slack)" or "(via Gmail)"
        → Case-insensitive contains search
        → Only use if name is reasonably specific (3+ chars)
                                    ↓
Step 4: Once Contact found, find all their Conversations
        → Use ConversationContact junction table
        → Also search Conversation.title for name/email matches
        → Exclude current conversation from results
```

### Phone Number Normalization

Different platforms format phone numbers differently:

```typescript
// All of these should match the same person:
// - "+1 (555) 123-4567" (formatted US)
// - "5551234567" (digits only)
// - "555-123-4567" (dashes)
// - "+15551234567" (E.164 international)

function normalizePhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  // Handle US numbers: if 11 digits starting with 1, take last 10
  if (digits.length === 11 && digits.startsWith('1')) {
    return digits.slice(1);
  }
  return digits;
}
```

### Name Matching Rules

Names require careful handling to avoid false positives:

1. **Clean platform suffixes**: Remove "(Slack)", "(Discord)", "(via Gmail)" etc.
2. **Minimum length**: Require at least 2 characters to search
3. **Case-insensitive**: "john doe" matches "John Doe"
4. **Not sole signal**: Never match on name alone if email/phone are available

### Edge Cases

| Scenario | Handling |
|----------|----------|
| Same name, different people | Email/phone takes precedence; name-only match marked low confidence |
| Email changes over time | Keep historical emails in Contact.metadata; search all |
| Multiple phone numbers | Store array in metadata; normalize and search all |
| No identifying info | Cannot cross-reference; return undefined for cross-platform context |

### Privacy & Performance Considerations

- **Only search user's own data**: Always filter by `userId` - never cross user boundaries
- **Limit query scope**: Use time-based filtering (default: last 30 days)
- **Cache contact lookups**: Same sender in same session = cache hit
- **Index optimization**: Ensure Contact table has indexes on `email`, `userId`

---

## Implementation Tasks

### Task 1: Add CrossPlatformContext Types

**Files:**
- Modify: `apps/web/lib/agent/core/types.ts`

**Step 1: Add new interface definitions**

Add to `types.ts` after `ConversationMessage`:

```typescript
/**
 * Cross-platform context for unified relationship awareness
 */
export interface CrossPlatformContext {
  contact: {
    id: string;
    name: string;
    email?: string;
    phone?: string;
    platforms: ChannelType[];
  };

  relatedConversations: CrossPlatformConversation[];

  relationshipSignals: RelationshipSignals;
}

export interface CrossPlatformConversation {
  id: string;
  platform: ChannelType;
  title?: string;
  lastMessageAt: Date;
  messageCount: number;
  recentMessages: ConversationMessage[];
}

export interface RelationshipSignals {
  totalInteractions: number;
  lastInteraction?: Date;
  primaryPlatform?: ChannelType;
  averageResponseTime?: number;
  pendingCommitments?: string[];
  recentTopics?: string[];
}
```

**Step 2: Update AgentContext interface**

Add to `AgentContext`:

```typescript
export interface AgentContext {
  // ... existing fields ...

  // Cross-platform context for unified relationship awareness
  crossPlatform?: CrossPlatformContext;
}
```

**Step 3: Export new types from index**

Modify `apps/web/lib/agent/index.ts` to export new types.

**Step 4: Commit**

```bash
git add apps/web/lib/agent/core/types.ts apps/web/lib/agent/index.ts
git commit -m "feat(agent): add CrossPlatformContext types for unified relationship awareness"
```

---

### Task 2: Create Cross-Platform Context Builder

**Files:**
- Create: `apps/web/lib/agent/context/cross-platform.ts`
- Test: `apps/web/lib/agent/context/cross-platform.test.ts`

**Step 1: Write the failing test**

Create `apps/web/lib/agent/context/cross-platform.test.ts`:

```typescript
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { buildCrossPlatformContext } from './cross-platform';
import { prisma } from '@/lib/db/prisma';

vi.mock('@/lib/db/prisma', () => ({
  prisma: {
    contact: { findFirst: vi.fn() },
    conversation: { findMany: vi.fn() },
    message: { findMany: vi.fn(), count: vi.fn() },
  },
}));

describe('buildCrossPlatformContext', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns undefined when no contact found', async () => {
    vi.mocked(prisma.contact.findFirst).mockResolvedValue(null);

    const result = await buildCrossPlatformContext({
      userId: 'user-1',
      senderEmail: 'unknown@example.com',
      senderName: 'Unknown',
      currentConversationId: 'conv-1',
    });

    expect(result).toBeUndefined();
  });

  it('finds contact and related conversations across platforms', async () => {
    vi.mocked(prisma.contact.findFirst).mockResolvedValue({
      id: 'contact-1',
      userId: 'user-1',
      name: 'John Doe',
      email: 'john@example.com',
      metadata: { platforms: ['GMAIL', 'SLACK'] },
    });

    vi.mocked(prisma.conversation.findMany).mockResolvedValue([
      {
        id: 'conv-gmail',
        channelId: 'ch-1',
        title: 'RE: Project Update',
        lastMessageAt: new Date('2024-01-20'),
        channel: { type: 'GMAIL' },
        _count: { messages: 15 },
      },
      {
        id: 'conv-slack',
        channelId: 'ch-2',
        title: 'John Doe',
        lastMessageAt: new Date('2024-01-25'),
        channel: { type: 'SLACK' },
        _count: { messages: 42 },
      },
    ]);

    vi.mocked(prisma.message.findMany).mockResolvedValue([]);
    vi.mocked(prisma.message.count).mockResolvedValue(57);

    const result = await buildCrossPlatformContext({
      userId: 'user-1',
      senderEmail: 'john@example.com',
      senderName: 'John Doe',
      currentConversationId: 'conv-current',
    });

    expect(result).toBeDefined();
    expect(result?.contact.name).toBe('John Doe');
    expect(result?.relatedConversations).toHaveLength(2);
    expect(result?.relationshipSignals.totalInteractions).toBe(57);
  });

  it('excludes current conversation from related conversations', async () => {
    vi.mocked(prisma.contact.findFirst).mockResolvedValue({
      id: 'contact-1',
      userId: 'user-1',
      name: 'John Doe',
      email: 'john@example.com',
      metadata: {},
    });

    vi.mocked(prisma.conversation.findMany).mockResolvedValue([
      { id: 'conv-current', channelId: 'ch-1', channel: { type: 'WHATSAPP' }, _count: { messages: 10 } },
      { id: 'conv-other', channelId: 'ch-2', channel: { type: 'SLACK' }, _count: { messages: 5 } },
    ]);

    vi.mocked(prisma.message.findMany).mockResolvedValue([]);
    vi.mocked(prisma.message.count).mockResolvedValue(15);

    const result = await buildCrossPlatformContext({
      userId: 'user-1',
      senderEmail: 'john@example.com',
      senderName: 'John Doe',
      currentConversationId: 'conv-current',
    });

    // Should only include the other conversation, not current
    expect(result?.relatedConversations).toHaveLength(1);
    expect(result?.relatedConversations[0].id).toBe('conv-other');
  });

  it('finds contact by phone number when email not available', async () => {
    // First call for email search returns null
    vi.mocked(prisma.contact.findFirst)
      .mockResolvedValueOnce(null)
      // Second call for phone search returns the contact
      .mockResolvedValueOnce({
        id: 'contact-1',
        userId: 'user-1',
        name: 'Jane Smith',
        email: null,
        metadata: { phone: '+1 (555) 987-6543' },
      });

    vi.mocked(prisma.conversation.findMany).mockResolvedValue([]);
    vi.mocked(prisma.message.count).mockResolvedValue(0);

    const result = await buildCrossPlatformContext({
      userId: 'user-1',
      senderPhone: '5559876543', // Digits only format
      senderName: 'Jane',
      currentConversationId: 'conv-1',
    });

    expect(result).toBeDefined();
    expect(result?.contact.name).toBe('Jane Smith');
    expect(result?.contact.phone).toBe('+1 (555) 987-6543');
  });

  it('normalizes phone numbers for comparison', async () => {
    // Test that different phone formats map to same contact
    vi.mocked(prisma.contact.findFirst)
      .mockResolvedValueOnce(null) // email search
      .mockResolvedValueOnce({
        id: 'contact-1',
        userId: 'user-1',
        name: 'Bob Johnson',
        email: null,
        metadata: { phone: '5551234567' },
      });

    vi.mocked(prisma.conversation.findMany).mockResolvedValue([]);
    vi.mocked(prisma.message.count).mockResolvedValue(0);

    // Input has country code and formatting
    const result = await buildCrossPlatformContext({
      userId: 'user-1',
      senderPhone: '+1 (555) 123-4567',
      senderName: 'Bob',
      currentConversationId: 'conv-1',
    });

    expect(result).toBeDefined();
    expect(result?.contact.name).toBe('Bob Johnson');
  });
});
```

**Step 2: Run test to verify it fails**

```bash
cd apps/web && pnpm test lib/agent/context/cross-platform.test.ts
```

Expected: FAIL (module not found)

**Step 3: Write the implementation**

Create `apps/web/lib/agent/context/cross-platform.ts`:

```typescript
/**
 * Cross-Platform Context Builder
 *
 * Builds unified context by finding a contact across all platforms
 * and gathering relevant conversation history from each.
 */

import { prisma } from '@/lib/db/prisma';
import type { ChannelType } from '@prisma/client';
import type {
  CrossPlatformContext,
  CrossPlatformConversation,
  ConversationMessage,
  RelationshipSignals,
} from '../core/types';

interface BuildCrossPlatformContextInput {
  userId: string;
  senderEmail?: string;
  senderName?: string;
  senderPhone?: string;
  currentConversationId: string;
}

interface BuildCrossPlatformContextOptions {
  // Max conversations to include from other platforms
  maxRelatedConversations?: number;
  // Max messages to fetch per conversation
  messagesPerConversation?: number;
  // How far back to look for messages (days)
  lookbackDays?: number;
}

const DEFAULT_OPTIONS: Required<BuildCrossPlatformContextOptions> = {
  maxRelatedConversations: 5,
  messagesPerConversation: 3,
  lookbackDays: 30,
};

/**
 * Build cross-platform context for a contact
 */
export async function buildCrossPlatformContext(
  input: BuildCrossPlatformContextInput,
  options: BuildCrossPlatformContextOptions = {}
): Promise<CrossPlatformContext | undefined> {
  const opts = { ...DEFAULT_OPTIONS, ...options };
  const { userId, senderEmail, senderName, senderPhone, currentConversationId } = input;

  // Step 1: Find the contact
  const contact = await findContact(userId, senderEmail, senderName, senderPhone);
  if (!contact) {
    return undefined;
  }

  // Step 2: Find related conversations across platforms
  const relatedConversations = await findRelatedConversations(
    userId,
    contact,
    currentConversationId,
    opts
  );

  // Step 3: Build relationship signals
  const relationshipSignals = await buildRelationshipSignals(
    userId,
    contact,
    relatedConversations
  );

  // Step 4: Fetch recent messages from related conversations
  const conversationsWithMessages = await fetchRecentMessages(
    relatedConversations,
    opts.messagesPerConversation
  );

  const platforms = extractPlatforms(contact, relatedConversations);

  return {
    contact: {
      id: contact.id,
      name: contact.name || senderName || 'Unknown',
      email: contact.email || senderEmail,
      phone: extractPhone(contact),
      platforms,
    },
    relatedConversations: conversationsWithMessages,
    relationshipSignals,
  };
}

/**
 * Find contact by email, name, or phone
 */
async function findContact(
  userId: string,
  email?: string,
  name?: string,
  phone?: string
): Promise<{
  id: string;
  name: string | null;
  email: string | null;
  metadata: unknown;
} | null> {
  // Try email first (most reliable)
  if (email) {
    const contact = await prisma.contact.findFirst({
      where: { userId, email },
      select: { id: true, name: true, email: true, metadata: true },
    });
    if (contact) return contact;
  }

  // Try phone number
  if (phone) {
    const normalizedPhone = normalizePhone(phone);
    const contact = await prisma.contact.findFirst({
      where: {
        userId,
        OR: [
          { metadata: { path: ['phone'], string_contains: normalizedPhone } },
          // Also check last 10 digits in case stored format differs
          normalizedPhone.length >= 10
            ? { metadata: { path: ['phone'], string_contains: normalizedPhone.slice(-10) } }
            : {},
        ].filter((c) => Object.keys(c).length > 0),
      },
      select: { id: true, name: true, email: true, metadata: true },
    });
    if (contact) return contact;
  }

  // Try name (least reliable)
  if (name && name.length >= 2) {
    const contact = await prisma.contact.findFirst({
      where: {
        userId,
        name: { contains: name, mode: 'insensitive' },
      },
      select: { id: true, name: true, email: true, metadata: true },
    });
    if (contact) return contact;
  }

  return null;
}

/**
 * Find conversations with this contact across all platforms
 */
async function findRelatedConversations(
  userId: string,
  contact: { id: string; name: string | null; email: string | null; metadata: unknown },
  excludeConversationId: string,
  options: Required<BuildCrossPlatformContextOptions>
): Promise<Array<{
  id: string;
  platform: ChannelType;
  title?: string;
  lastMessageAt: Date;
  messageCount: number;
}>> {
  const lookbackDate = new Date();
  lookbackDate.setDate(lookbackDate.getDate() - options.lookbackDays);

  // Build search conditions based on contact info
  const searchConditions: Array<Record<string, unknown>> = [];

  if (contact.email) {
    searchConditions.push({ title: { contains: contact.email, mode: 'insensitive' } });
  }

  if (contact.name) {
    const cleanName = contact.name
      .replace(/\s*\([^)]+\)\s*$/, '') // Remove platform suffixes
      .trim();
    if (cleanName.length >= 2) {
      searchConditions.push({ title: { contains: cleanName, mode: 'insensitive' } });
    }
  }

  const phone = extractPhone(contact);
  if (phone) {
    const phoneDigits = phone.replace(/\D/g, '');
    searchConditions.push({ title: { contains: phoneDigits } });
    if (phoneDigits.length > 10) {
      searchConditions.push({ title: { contains: phoneDigits.slice(-10) } });
    }
  }

  // Also search via ConversationContact junction
  searchConditions.push({
    contacts: { some: { contactId: contact.id } },
  });

  if (searchConditions.length === 0) {
    return [];
  }

  const conversations = await prisma.conversation.findMany({
    where: {
      userId,
      id: { not: excludeConversationId },
      lastMessageAt: { gte: lookbackDate },
      OR: searchConditions,
    },
    include: {
      channel: { select: { type: true } },
      _count: { select: { messages: true } },
    },
    orderBy: { lastMessageAt: 'desc' },
    take: options.maxRelatedConversations,
  });

  return conversations.map((conv) => ({
    id: conv.id,
    platform: conv.channel.type,
    title: conv.title || undefined,
    lastMessageAt: conv.lastMessageAt || new Date(),
    messageCount: conv._count.messages,
  }));
}

/**
 * Build aggregated relationship signals
 */
async function buildRelationshipSignals(
  userId: string,
  contact: { id: string; name: string | null; email: string | null },
  conversations: Array<{ platform: ChannelType; messageCount: number; lastMessageAt: Date }>
): Promise<RelationshipSignals> {
  // Count total interactions
  const totalInteractions = await prisma.message.count({
    where: {
      userId,
      OR: [
        contact.email ? { from: contact.email } : {},
        contact.name ? { from: { contains: contact.name, mode: 'insensitive' } } : {},
      ].filter((c) => Object.keys(c).length > 0),
    },
  });

  // Find primary platform (most messages)
  const platformCounts = conversations.reduce(
    (acc, conv) => {
      acc[conv.platform] = (acc[conv.platform] || 0) + conv.messageCount;
      return acc;
    },
    {} as Record<ChannelType, number>
  );

  const primaryPlatform = Object.entries(platformCounts).sort(
    ([, a], [, b]) => b - a
  )[0]?.[0] as ChannelType | undefined;

  // Find last interaction
  const lastInteraction = conversations.length > 0
    ? conversations.reduce((latest, conv) =>
        conv.lastMessageAt > latest ? conv.lastMessageAt : latest,
        conversations[0].lastMessageAt
      )
    : undefined;

  return {
    totalInteractions,
    lastInteraction,
    primaryPlatform,
  };
}

/**
 * Fetch recent messages from each conversation
 */
async function fetchRecentMessages(
  conversations: Array<{
    id: string;
    platform: ChannelType;
    title?: string;
    lastMessageAt: Date;
    messageCount: number;
  }>,
  messagesPerConversation: number
): Promise<CrossPlatformConversation[]> {
  const results: CrossPlatformConversation[] = [];

  for (const conv of conversations) {
    const messages = await prisma.message.findMany({
      where: { conversationId: conv.id },
      orderBy: { sentAt: 'desc' },
      take: messagesPerConversation,
      select: {
        id: true,
        content: true,
        from: true,
        direction: true,
        sentAt: true,
      },
    });

    const recentMessages: ConversationMessage[] = messages.reverse().map((msg) => ({
      id: msg.id,
      content: msg.content,
      sender: msg.from,
      isFromUser: msg.direction === 'OUTBOUND',
      timestamp: msg.sentAt,
    }));

    results.push({
      id: conv.id,
      platform: conv.platform,
      title: conv.title,
      lastMessageAt: conv.lastMessageAt,
      messageCount: conv.messageCount,
      recentMessages,
    });
  }

  return results;
}

/**
 * Normalize phone number for comparison
 * Strips non-digits and handles US country code
 */
function normalizePhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  // Handle US numbers: if 11 digits starting with 1, take last 10
  if (digits.length === 11 && digits.startsWith('1')) {
    return digits.slice(1);
  }
  return digits;
}

/**
 * Extract phone from contact metadata
 */
function extractPhone(contact: { metadata: unknown }): string | undefined {
  const metadata = contact.metadata as Record<string, unknown> | null;
  return metadata?.phone as string | undefined;
}

/**
 * Extract platforms from contact and conversations
 */
function extractPlatforms(
  contact: { metadata: unknown },
  conversations: Array<{ platform: ChannelType }>
): ChannelType[] {
  const metadata = contact.metadata as Record<string, unknown> | null;
  const storedPlatforms = (metadata?.platforms as ChannelType[]) || [];
  const conversationPlatforms = conversations.map((c) => c.platform);

  return [...new Set([...storedPlatforms, ...conversationPlatforms])];
}
```

**Step 4: Run test to verify it passes**

```bash
cd apps/web && pnpm test lib/agent/context/cross-platform.test.ts
```

Expected: PASS

**Step 5: Commit**

```bash
git add apps/web/lib/agent/context/cross-platform.ts apps/web/lib/agent/context/cross-platform.test.ts
git commit -m "feat(agent): add cross-platform context builder for unified relationship awareness"
```

---

### Task 3: Integrate Cross-Platform Context into ContextManager

**Files:**
- Modify: `apps/web/lib/agent/context/manager.ts`
- Test: `apps/web/lib/agent/context/manager.test.ts` (if exists, otherwise add tests)

**Step 1: Import the new builder**

Add import at top of `manager.ts`:

```typescript
import { buildCrossPlatformContext } from './cross-platform';
```

**Step 2: Add cross-platform context to buildContext**

Modify the `buildContext` method to include cross-platform context:

```typescript
async buildContext(
  event: AgentEvent,
  settings: AgentSettingsWithRelations
): Promise<AgentContext> {
  // Check cache
  const cacheKey = this.getCacheKey(event);
  const cached = this.getFromCache(cacheKey);
  if (cached) {
    return cached;
  }

  // Build context in parallel where possible
  const [conversation, contact, user, timeContext, signals, crossPlatform] =
    await Promise.all([
      this.buildConversationContext(event),
      this.buildContactContext(event, settings),
      this.buildUserContext(event.userId),
      this.buildTimeContext(settings),
      this.options.enableAIAnalysis
        ? this.buildSignals(event)
        : Promise.resolve({}),
      // NEW: Build cross-platform context
      this.buildCrossPlatformContext(event),
    ]);

  const context: AgentContext = {
    settings,
    controlMode: settings.controlMode,
    conversation,
    contact,
    user,
    time: timeContext,
    signals,
    crossPlatform, // NEW
  };

  // Cache the context
  this.setCache(cacheKey, context);

  return context;
}
```

**Step 3: Add the buildCrossPlatformContext method**

Add new method to `ContextManager` class:

```typescript
/**
 * Build cross-platform context for unified relationship awareness
 */
private async buildCrossPlatformContext(
  event: AgentEvent
): Promise<AgentContext['crossPlatform']> {
  try {
    const { sender } = event.payload;
    const conversationId = event.source.conversationId;

    return await buildCrossPlatformContext({
      userId: event.userId,
      senderEmail: sender.email,
      senderName: sender.name,
      currentConversationId: conversationId,
    });
  } catch (error) {
    console.error('[ContextManager] Error building cross-platform context:', error);
    return undefined;
  }
}
```

**Step 4: Commit**

```bash
git add apps/web/lib/agent/context/manager.ts
git commit -m "feat(agent): integrate cross-platform context into ContextManager"
```

---

### Task 4: Update Decision Engine to Use Cross-Platform Context

**Files:**
- Modify: `apps/web/lib/agent/decision/engine.ts`

**Step 1: Enhance decision prompts with cross-platform context**

The decision engine should now include cross-platform context when generating AI prompts. Add a helper to format cross-platform context:

```typescript
/**
 * Format cross-platform context for AI prompt
 */
function formatCrossPlatformContext(crossPlatform?: CrossPlatformContext): string {
  if (!crossPlatform || crossPlatform.relatedConversations.length === 0) {
    return '';
  }

  const lines: string[] = [
    '\n## Cross-Platform Relationship Context',
    `Contact: ${crossPlatform.contact.name} (${crossPlatform.contact.platforms.join(', ')})`,
    `Total interactions: ${crossPlatform.relationshipSignals.totalInteractions}`,
  ];

  if (crossPlatform.relationshipSignals.primaryPlatform) {
    lines.push(`Primary platform: ${crossPlatform.relationshipSignals.primaryPlatform}`);
  }

  lines.push('\n### Recent conversations on other platforms:');

  for (const conv of crossPlatform.relatedConversations) {
    lines.push(`\n**${conv.platform}** - ${conv.title || 'Untitled'} (${conv.messageCount} messages)`);
    for (const msg of conv.recentMessages) {
      const sender = msg.isFromUser ? 'You' : msg.sender;
      const preview = msg.content.substring(0, 100) + (msg.content.length > 100 ? '...' : '');
      lines.push(`  - ${sender}: ${preview}`);
    }
  }

  return lines.join('\n');
}
```

**Step 2: Commit**

```bash
git add apps/web/lib/agent/decision/engine.ts
git commit -m "feat(agent): enhance decision engine with cross-platform context awareness"
```

---

### Task 5: Add Entity Extraction for Commitments

**Files:**
- Create: `apps/web/lib/agent/capabilities/commitment-tracker.ts`
- Test: `apps/web/lib/agent/capabilities/commitment-tracker.test.ts`

**Step 1: Write the failing test**

```typescript
import { describe, it, expect } from 'vitest';
import { extractCommitments } from './commitment-tracker';

describe('extractCommitments', () => {
  it('extracts meeting times', async () => {
    const messages = [
      { content: "Let's meet Friday at 2pm", sender: 'John' },
      { content: 'Sure, see you then!', sender: 'You' },
    ];

    const result = await extractCommitments(messages);

    expect(result.meetings).toHaveLength(1);
    expect(result.meetings[0]).toContain('Friday');
    expect(result.meetings[0]).toContain('2pm');
  });

  it('extracts promises and commitments', async () => {
    const messages = [
      { content: "I'll send you the report by Monday", sender: 'John' },
    ];

    const result = await extractCommitments(messages);

    expect(result.promises).toHaveLength(1);
    expect(result.promises[0]).toContain('report');
  });
});
```

**Step 2: Implement commitment extraction**

This uses AI to extract commitments from cross-platform messages.

```typescript
/**
 * Commitment Tracker
 *
 * Extracts promises, meetings, and action items from messages
 * to help the agent track what was committed across platforms.
 */

import type { ConversationMessage } from '../core/types';

// Lazy-loaded AI
let modelInstance: import('@google/generative-ai').GenerativeModel | null = null;

async function getModel(): Promise<import('@google/generative-ai').GenerativeModel> {
  if (modelInstance) return modelInstance;
  const { GoogleGenerativeAI } = await import('@google/generative-ai');
  const apiKey = process.env.GOOGLE_GENERATIVE_AI_API_KEY || process.env.GOOGLE_AI_API_KEY || '';
  const genAI = new GoogleGenerativeAI(apiKey);
  modelInstance = genAI.getGenerativeModel({ model: 'gemini-2.0-flash' });
  return modelInstance;
}

export interface CommitmentExtraction {
  meetings: string[];
  promises: string[];
  actionItems: string[];
  deadlines: string[];
}

export async function extractCommitments(
  messages: Array<{ content: string; sender: string }>
): Promise<CommitmentExtraction> {
  if (messages.length === 0) {
    return { meetings: [], promises: [], actionItems: [], deadlines: [] };
  }

  const model = await getModel();

  const messagesText = messages
    .map(m => `${m.sender}: ${m.content}`)
    .join('\n');

  const prompt = `Extract commitments from this conversation:

${messagesText}

Return JSON:
{
  "meetings": ["meeting descriptions with time/place"],
  "promises": ["things someone said they would do"],
  "actionItems": ["tasks that need to be done"],
  "deadlines": ["any mentioned deadlines"]
}

Only include clear, specific commitments. Return empty arrays if none found.`;

  try {
    const result = await model.generateContent({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.1,
        maxOutputTokens: 512,
        responseMimeType: 'application/json',
      },
    });

    return JSON.parse(result.response.text());
  } catch (error) {
    console.error('[CommitmentTracker] Extraction failed:', error);
    return { meetings: [], promises: [], actionItems: [], deadlines: [] };
  }
}
```

**Step 3: Commit**

```bash
git add apps/web/lib/agent/capabilities/commitment-tracker.ts apps/web/lib/agent/capabilities/commitment-tracker.test.ts
git commit -m "feat(agent): add commitment tracker for extracting promises and meetings"
```

---

### Task 6: Export and Wire Up

**Files:**
- Modify: `apps/web/lib/agent/index.ts`

**Step 1: Export new modules**

```typescript
// Cross-platform context
export { buildCrossPlatformContext } from './context/cross-platform';
export type {
  CrossPlatformContext,
  CrossPlatformConversation,
  RelationshipSignals,
} from './core/types';

// Commitment tracking
export { extractCommitments } from './capabilities/commitment-tracker';
export type { CommitmentExtraction } from './capabilities/commitment-tracker';
```

**Step 2: Commit**

```bash
git add apps/web/lib/agent/index.ts
git commit -m "feat(agent): export cross-platform context and commitment tracking modules"
```

---

## Testing Strategy

### Unit Tests
- `cross-platform.test.ts` - Contact lookup, conversation finding, signal building
- `commitment-tracker.test.ts` - Entity extraction accuracy

### Integration Tests
- Create a test that sends a message event and verifies cross-platform context is populated
- Test with mock data across multiple platforms

### Manual Testing
1. Connect multiple platforms (Gmail + Slack)
2. Have conversations with same contact on both
3. Send a message on one platform
4. Verify agent context shows conversations from both platforms

---

## Future Enhancements (Not in this PR)

1. **Calendar Action Execution** - When meetings detected, actually create calendar events
2. **Commitment Reminders** - Track promises and remind user to follow up
3. **Relationship Insights** - AI-generated relationship summaries
4. **Topic Continuity** - Detect when conversation continues a topic from another platform

---

## Rollout Plan

1. **Phase 1** - Types and cross-platform builder (Tasks 1-2)
2. **Phase 2** - Integration with ContextManager (Task 3)
3. **Phase 3** - Decision engine enhancement (Task 4)
4. **Phase 4** - Commitment tracking (Task 5-6)
5. **Phase 5** - Testing and polish

Feature flag: `ENABLE_CROSS_PLATFORM_CONTEXT=true`
