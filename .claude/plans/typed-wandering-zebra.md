# Plan: Reduce AI Costs via Smart Orchestration (Revised)

## Problem
- $70 for 10k requests on 1 user (hit Gemini rate limits)
- Orchestrator processes ALL inbound messages via Matrix sync
- No deduplication: same message re-synced triggers re-analysis
- No importance gating for expensive operations
- Bot platforms (Discord/Slack) have `isRead: true` always - need separate AI tracking

## Architecture Understanding
All messages flow through Matrix (self-hosted homeserver):
```
Discord → Matrix Bridge → Homeserver → /api/matrix/sync → Orchestrator → AI
Slack → Matrix Bridge → Homeserver → /api/matrix/sync → Orchestrator → AI
Gmail → GmailBridge → Homeserver → /api/matrix/sync → Orchestrator → AI
```

The single trigger point is correct. Cost comes from:
1. `prioritizeMessages()` - called per message event
2. `summarizeConversation()` - called if 3+ messages, 200+ chars
3. No deduplication across syncs

## Goal
Reduce AI requests by 80-90% while maintaining real-time responsiveness for important messages.

---

## Phase 1: Schema Changes

### File: `apps/web/prisma/schema.prisma`

Add fields to track AI processing and clarify read status ownership:

```prisma
model Message {
  // existing...
  isRead              Boolean   @default(false)  // AppMeee read status (user read in OUR app)
  platformIsRead      Boolean?                   // Original platform read status (optional, for reference)
  aiProcessedAt       DateTime?                  // When AI last analyzed this message
  aiPriorityResult    String?                    // Cached priority result (JSON: {priority, score, reason})
}

model Conversation {
  // existing...
  lastAiSummaryAt     DateTime? // When conversation was last summarized
  lastAiSummaryMsgId  String?   // Message ID at time of last summary
}
```

**Important: isRead Semantics**
- `isRead` = **AppMeee-controlled** - Has the user read this in AppMeee's unified inbox?
- `platformIsRead` = **Platform-provided** - What was the read status from Discord/Gmail/etc (optional, for reference only)

**Why this matters**:
- User may have "read" a message in Discord but hasn't opened AppMeee yet
- AppMeee is the source of truth for our unified inbox read/unread state
- Bot platforms always report `platformIsRead: true`, but `isRead` starts as `false` in AppMeee

**Implementation change**:
- Sync services set `platformIsRead` from source, `isRead: false` for INBOUND
- `/api/messages` GET marks `isRead: true` when user views messages
- AI processing uses `aiProcessedAt`, NOT `isRead`

**Additional fields**:
- `aiProcessedAt` on Message: Skip re-analyzing already-processed messages
- `aiPriorityResult`: Cache priority to avoid re-calling AI
- `lastAiSummaryAt` + `lastAiSummaryMsgId`: Only re-summarize when new messages exist

---

## Phase 2: Message-Level Deduplication

### File: `apps/web/app/api/matrix/sync/route.ts`

**Change at line ~164**: Check if message was already AI-processed before triggering.

```typescript
// Before triggering agent
if (message.direction === 'INBOUND') {
  // Check if this message was already processed
  const existingMessage = await prisma.message.findUnique({
    where: { id: newMessage.id },
    select: { aiProcessedAt: true }
  });

  // Skip if already processed (handles re-sync scenarios)
  if (existingMessage?.aiProcessedAt) {
    console.log('[Matrix Sync] Message already AI-processed, skipping');
    return NextResponse.json({ synced: true, messageId: newMessage.id, aiSkipped: true });
  }

  // Trigger agent
  triggerAgentForMessage(...);
}
```

### File: `apps/web/lib/agent/core/orchestrator.ts`

**Change in `runBackgroundAnalysis()`**: Mark message as processed after analysis.

```typescript
// After successful analysis (around line 790)
if (analysisResults.priority || analysisResults.summary) {
  // Mark messages as AI-processed
  const messageId = event.payload?.messageId;
  if (messageId) {
    await prisma.message.update({
      where: { id: messageId },
      data: {
        aiProcessedAt: new Date(),
        aiPriorityResult: analysisResults.priority
          ? JSON.stringify(analysisResults.priority)
          : undefined
      }
    });
  }
}
```

---

## Phase 3: Summarization Deduplication

### File: `apps/web/lib/agent/core/orchestrator.ts`

**Change summarize condition** (around line 744):

```typescript
// Current: canSummarize based on message count + length
// Add: Check if new messages since last summary

const canSummarize = summarizeEnabled &&
  recentMessages.length >= 3 &&
  totalContent.length >= 200;

if (canSummarize) {
  // NEW: Check if we have new messages since last summary
  const conversation = await prisma.conversation.findUnique({
    where: { id: event.source.conversationId },
    select: { lastAiSummaryAt: true, lastAiSummaryMsgId: true }
  });

  const hasNewMessagesSinceSummary = !conversation?.lastAiSummaryAt ||
    recentMessages.some(m =>
      new Date(m.timestamp) > conversation.lastAiSummaryAt! &&
      m.id !== conversation.lastAiSummaryMsgId
    );

  if (!hasNewMessagesSinceSummary) {
    console.log('[Orchestrator] No new messages since last summary, skipping');
    // Skip summarization
  } else {
    // Proceed with summarization
    // After success, update conversation:
    await prisma.conversation.update({
      where: { id: event.source.conversationId },
      data: {
        lastAiSummaryAt: new Date(),
        lastAiSummaryMsgId: recentMessages[0]?.id
      }
    });
  }
}
```

---

## Phase 4: Priority-Based Gating

### File: `apps/web/lib/agent/core/orchestrator.ts`

**Add tiered processing** - expensive ops only for high-priority:

```typescript
// In runBackgroundAnalysis, after priority is determined:
const priorityResult = analysisResults.priority;

// Gate expensive operations by priority
if (priorityResult) {
  const { priority } = priorityResult;

  // Only run summarization for HIGH/CRITICAL priority conversations
  if (priority === 'LOW' || priority === 'DEFER') {
    console.log(`[Orchestrator] Skipping summarize for ${priority} priority message`);
    // Skip summarization for low priority
  }

  // Future: Gate action extraction similarly
}
```

**Priority tier definitions**:
| Priority | AI Operations |
|----------|---------------|
| CRITICAL | Prioritize + Summarize + Extract Actions |
| HIGH | Prioritize + Summarize |
| MEDIUM | Prioritize only |
| LOW | Prioritize only (minimal) |
| DEFER | Skip entirely |

---

## Phase 5: Batch Processing Optimization

### Problem
If 10 messages sync simultaneously, they could trigger 10 separate AI calls.

### Solution
Add conversation-level batching in orchestrator:

```typescript
// In orchestrator, maintain a batch queue
const pendingAnalysis = new Map<string, {
  messages: AgentEvent[],
  timeoutId: NodeJS.Timeout
}>();

// Instead of immediate analysis, queue messages
function queueForAnalysis(event: AgentEvent) {
  const convId = event.source.conversationId;
  const existing = pendingAnalysis.get(convId);

  if (existing) {
    existing.messages.push(event);
    clearTimeout(existing.timeoutId);
  } else {
    pendingAnalysis.set(convId, { messages: [event], timeoutId: null });
  }

  // Process after 2 second debounce
  pendingAnalysis.get(convId)!.timeoutId = setTimeout(() => {
    processConversationBatch(convId);
  }, 2000);
}
```

---

## Phase 6: Use Cached Priority When Available

### File: `apps/web/lib/agent/capabilities/prioritize.ts`

**Change**: Check for cached priority before calling AI.

```typescript
export async function execute({ event }: PrioritizeInput, context: AgentContext) {
  const messageId = event.payload?.messageId;

  if (messageId) {
    // Check for cached priority
    const message = await prisma.message.findUnique({
      where: { id: messageId },
      select: { aiPriorityResult: true }
    });

    if (message?.aiPriorityResult) {
      console.log('[Prioritize] Using cached priority');
      return JSON.parse(message.aiPriorityResult);
    }
  }

  // No cache, call AI...
}
```

---

## Phase 7: Historical Sync Protection

### Problem
User reconnects account → syncs 30 days of history → triggers AI for ALL messages.

### Solution
Add age filter at sync entry point:

```typescript
// In /api/matrix/sync, before triggering agent
const MESSAGE_AI_MAX_AGE_HOURS = 24; // Only analyze messages < 24h old

if (message.direction === 'INBOUND') {
  const messageAge = Date.now() - new Date(message.timestamp).getTime();
  const maxAge = MESSAGE_AI_MAX_AGE_HOURS * 60 * 60 * 1000;

  if (messageAge > maxAge) {
    console.log('[Matrix Sync] Message too old for AI analysis:', messageAge / 1000 / 60, 'minutes');
    return NextResponse.json({ synced: true, messageId: newMessage.id, aiSkipped: 'too_old' });
  }

  triggerAgentForMessage(...);
}
```

---

## Phase 8: UI - AI Processed Badge

### File: `apps/web/components/inbox/message-row.tsx`

Already has `AgentPriorityBadge` component at line 110-139.

**Add**: Simple sparkles indicator when AI has processed:

```tsx
// Add after AgentPriorityBadge (around line 290)
{message.aiProcessedAt && !analysis?.priority && (
  <span
    className="text-xs text-slate-400 dark:text-slate-500"
    title={`AI analyzed ${formatDistanceToNow(new Date(message.aiProcessedAt))} ago`}
  >
    <CuteSparklesIcon className="h-3 w-3 inline" />
  </span>
)}
```

---

## Files to Modify (Updated)

| File | Change | Priority |
|------|--------|----------|
| `apps/web/prisma/schema.prisma` | Add `platformIsRead`, `aiProcessedAt`, `aiPriorityResult`, `lastAiSummaryAt`, `lastAiSummaryMsgId` | P0 |
| `apps/web/app/api/matrix/sync/route.ts` | Skip AI for already-processed messages, age filter, fix isRead semantics | P0 |
| `apps/web/lib/agent/core/orchestrator.ts` | Mark messages as processed, summarization dedup, priority gating | P0 |
| `apps/web/lib/integrations/discord/sync.ts` | Set `isRead: false`, `platformIsRead: true` for INBOUND | P0 |
| `apps/web/lib/integrations/slack/sync.ts` | Set `isRead: false`, `platformIsRead: true` for INBOUND | P0 |
| `apps/web/lib/integrations/gmail/sync.ts` | Set `platformIsRead` from label, `isRead: false` for INBOUND | P0 |
| `apps/web/lib/integrations/outlook/sync.ts` | Set `platformIsRead` from API, `isRead: false` for INBOUND | P0 |
| `apps/web/lib/integrations/imessage/sync.ts` | Set `isRead: false`, `platformIsRead: true` for INBOUND | P0 |
| `apps/web/lib/agent/capabilities/prioritize.ts` | Use cached priority | P1 |
| `apps/web/components/inbox/message-row.tsx` | AI processed indicator | P2 |

---

## Expected Cost Reduction (Revised)

| Scenario | Before | After |
|----------|--------|-------|
| Re-synced message | AI runs again | Skip (aiProcessedAt check) |
| 10 messages batch | 10 AI calls | 1 batched call |
| Low priority message | Full analysis | Priority only |
| Old message (>24h) | Full analysis | Skip entirely |
| Re-summarize same convo | AI runs | Skip (dedup) |

**Conservative estimate**: 70-85% reduction
**Optimistic estimate**: 85-95% reduction

---

## Edge Cases Handled

1. **Re-sync after reconnect**: `aiProcessedAt` check prevents reprocessing
2. **Historical sync flood**: 24h age limit prevents old message analysis
3. **Rapid message burst**: Batch debounce groups related messages
4. **Low-value messages**: Priority gating skips expensive ops
5. **Repeated summaries**: `lastAiSummaryMsgId` prevents redundant summaries

---

## Verification Steps

1. `pnpm db:push` - Apply schema changes
2. `pnpm check-types` - Verify no type errors
3. Test scenarios:
   - [ ] New message → AI processes it → `aiProcessedAt` set
   - [ ] Re-sync same message → AI skips it
   - [ ] Send 5 messages rapidly → Only 1 batch AI call
   - [ ] Sync 30-day history → Old messages skipped
   - [ ] Low priority message → No summarization triggered
4. Monitor Gemini API usage for 24h

---

## Implementation Order

1. **Phase 1**: Schema changes + db:push
2. **Phase 1b**: Update ALL sync services for new isRead semantics
3. **Phase 2**: Message-level deduplication (biggest impact)
4. **Phase 3**: Summarization deduplication
5. **Phase 7**: Historical sync protection
6. **Phase 4**: Priority-based gating
7. **Phase 6**: Cached priority lookup
8. **Phase 5**: Batch processing (more complex, defer if needed)
9. **Phase 8**: UI badge (low priority)

---

## Questions Before Implementation

Before proceeding, I'd like your input on a few decisions:

1. **platformIsRead field**: Should we add this for reference, or is it unnecessary complexity? The value would be informational only.

2. **24h age limit for AI**: Is 24 hours the right threshold, or should it be configurable per user/plan?

3. **Batch debounce timing**: 2 seconds proposed - too aggressive or not enough for burst scenarios?

4. **Priority gating**: Should LOW priority messages get NO AI analysis, or just skip summarization?
