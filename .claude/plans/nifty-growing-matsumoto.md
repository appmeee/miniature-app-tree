# AppMeee Agentic Framework Architecture Plan

## Executive Summary

Transform AppMeee into a fully agentic messaging platform with three control modes (Manual, Semi-Auto, Full Auto), supporting 24/7 autonomous operation with safety guardrails, approval workflows, and learning capabilities.

**Key Architecture Decisions:**
- Agent Server runs on VPS alongside Matrix Homeserver
- Hybrid E2E encryption:
  - Gmail/Outlook: TLS only, Agent Server processes directly
  - Slack/Discord/Matrix/iMessage/Signal: E2E via Desktop proxy
- Build on existing SmartReplyService (Gemini Flash 2.0)
- Full calendar integration from v1

---

## 1. System Architecture Overview

```
┌─────────────────────────────────────────────────────────────────────┐
│                           VPS (Self-Hosted)                          │
├─────────────────────────────────────────────────────────────────────┤
│  ┌─────────────┐    ┌─────────────┐    ┌─────────────┐              │
│  │   Matrix    │    │   Agent     │    │   Redis     │              │
│  │  Synapse    │◄──►│   Server    │◄──►│  (Queues)   │              │
│  └─────────────┘    └──────┬──────┘    └─────────────┘              │
│                            │                                         │
│                            ▼                                         │
│                     ┌─────────────┐                                  │
│                     │ PostgreSQL  │ (shared with Vercel)             │
│                     └─────────────┘                                  │
└─────────────────────────────────────────────────────────────────────┘
           ▲                    ▲                    ▲
           │ Matrix Protocol   │ WebSocket/API      │ Socket.io
           │                    │                    │
┌──────────┴───────┐  ┌────────┴────────┐  ┌───────┴────────┐
│   Desktop App    │  │    Web App      │  │   Desktop App  │
│ (E2E Encryption) │  │   (Vercel)      │  │  (Key Sharing) │
└──────────────────┘  └─────────────────┘  └────────────────┘
```

---

## 2. Core Agent Components

### File Structure
```
apps/web/lib/agent/
├── core/
│   ├── orchestrator.ts        # Main coordinator, lifecycle management
│   ├── event-bus.ts           # Event routing between components
│   └── types.ts               # Core type exports
├── context/
│   ├── manager.ts             # Context building and caching
│   ├── memory.ts              # Conversation memory (sliding window)
│   └── relationships.ts       # Contact relationship context
├── decision/
│   ├── engine.ts              # Decision-making logic
│   ├── rules.ts               # Mode-based decision rules
│   └── planner.ts             # Multi-step action planning
├── action/
│   ├── executor.ts            # Action execution engine
│   ├── confirmation.ts        # Approval workflow management
│   └── queue.ts               # Action queue with BullMQ
├── capabilities/
│   ├── registry.ts            # Capability registration
│   ├── respond.ts             # Wraps SmartReplyService
│   ├── prioritize.ts          # Message prioritization
│   ├── summarize.ts           # Conversation summarization
│   ├── schedule.ts            # Calendar operations
│   └── learn.ts               # Learning from feedback
├── safety/
│   ├── guard.ts               # Safety validation orchestrator
│   ├── validators/            # Individual validators
│   │   ├── content.ts         # Forbidden content check
│   │   ├── recipient.ts       # Contact rule validation
│   │   ├── confidence.ts      # Threshold validation
│   │   ├── rate-limit.ts      # Rate limiting
│   │   └── hallucination.ts   # Hallucination detection
│   └── rule-engine.ts         # Per-contact/platform rules
└── learning/
    └── service.ts             # Feedback and personalization
```

### Agent Server (New Package)
```
apps/agent-server/
├── src/
│   ├── index.ts               # Entry point, PM2 hooks
│   ├── services/
│   │   ├── matrix/
│   │   │   ├── agent-client.ts    # Matrix client as agent device
│   │   │   ├── sync-handler.ts    # Process Matrix events
│   │   │   └── encryption.ts      # Key management
│   │   └── ai/
│   │       ├── agent-brain.ts     # Core decision engine
│   │       └── response-gen.ts    # Response generation
│   ├── api/
│   │   └── routes/
│   │       ├── control.ts         # Enable/disable/configure
│   │       ├── status.ts          # Health and stats
│   │       └── websocket.ts       # Real-time events
│   └── workers/
│       └── message-processor.ts   # BullMQ job processor
├── Dockerfile
└── ecosystem.config.js        # PM2 configuration
```

---

## 3. Database Schema Extensions

### New Models (add to `apps/web/prisma/schema.prisma`)

```prisma
// Control Modes Enum
enum ControlMode {
  MANUAL      // User triggers AI with /ai commands
  SEMI_AUTO   // User selects which features run autonomously
  FULL_AUTO   // 24/7 autonomous with boundaries
}

enum AgentAction {
  AUTO_REPLY
  AUTO_PRIORITIZE
  AUTO_SUMMARIZE
  AUTO_CALENDAR
  AUTO_REMINDER
  AUTO_LABEL
  AUTO_ARCHIVE
  AUTO_DRAFT
}

// Main agent settings per user
model AgentSettings {
  id                    String       @id @default(cuid())
  userId                String       @unique
  controlMode           ControlMode  @default(MANUAL)

  // Thresholds
  minConfidenceThreshold Float       @default(0.85)
  autoApprovalThreshold Float        @default(0.95)
  maxActionsPerHour     Int          @default(20)
  maxActionsPerDay      Int          @default(100)

  // Kill Switch
  isPaused              Boolean      @default(false)
  pausedAt              DateTime?
  pauseReason           String?

  // Operating Hours
  operatingStartHour    Int?
  operatingEndHour      Int?
  operatingTimezone     String?
  operatingDays         Int[]

  // Matrix device (for Agent Server)
  matrixDeviceId        String?

  user                  User         @relation(...)
  featureSettings       AgentFeatureSettings[]
  platformSettings      AgentPlatformSettings[]
  contactRules          AgentContactRule[]
  pendingActions        AgentPendingAction[]
  actionHistory         AgentActionHistory[]
}

// Per-feature toggles
model AgentFeatureSettings {
  id                String        @id @default(cuid())
  agentSettingsId   String
  action            AgentAction
  enabled           Boolean       @default(false)
  requiresApproval  Boolean       @default(true)
  config            Json?
  @@unique([agentSettingsId, action])
}

// Per-platform settings
model AgentPlatformSettings {
  id                  String       @id @default(cuid())
  agentSettingsId     String
  platform            ChannelType
  enabled             Boolean      @default(true)
  controlModeOverride ControlMode?
  @@unique([agentSettingsId, platform])
}

// Per-contact rules (VIP, blocked, etc.)
model AgentContactRule {
  id                String          @id @default(cuid())
  agentSettingsId   String
  contactId         String?
  emailPattern      String?         // For pattern matching
  ruleType          ContactRuleType
  allowAutoReply    Boolean         @default(false)
  allowAutoCalendar Boolean         @default(false)
  requireApproval   Boolean         @default(true)
  contextNotes      String?         @db.Text
}

// Pending actions queue
model AgentPendingAction {
  id                String          @id @default(cuid())
  agentSettingsId   String
  action            AgentAction
  status            ApprovalStatus  @default(PENDING)
  proposedContent   String?         @db.Text
  confidence        Float
  reasoning         String          @db.Text
  expiresAt         DateTime
  // ... context fields
}

// Action history (audit trail)
model AgentActionHistory {
  id                String          @id @default(cuid())
  agentSettingsId   String
  action            AgentAction
  status            ApprovalStatus
  proposedContent   String?         @db.Text
  executedContent   String?         @db.Text
  confidence        Float
  reasoning         String          @db.Text
  wasModified       Boolean         @default(false)
  undoneAt          DateTime?
  // ... timing fields
}

// Learning data
model AgentLearningData {
  id                String          @id @default(cuid())
  agentSettingsId   String
  action            AgentAction
  feedbackType      FeedbackType
  proposedContent   String?         @db.Text
  finalContent      String?         @db.Text
  confidence        Float
  userRating        Int?
}
```

---

## 4. Decision Pipeline

```
Incoming Event (Message/Mention/Scheduled)
        │
        ▼
┌───────────────┐
│ Mode Gate     │ ◄── Is agent enabled? What mode?
└───────┬───────┘
        │
        ▼
┌───────────────┐
│ Rule Engine   │ ◄── Contact rules, platform settings
└───────┬───────┘
        │
        ▼
┌───────────────┐
│ Context Build │ ◄── Conversation history, relationships, calendar
└───────┬───────┘
        │
        ▼
┌───────────────┐
│ AI Decision   │ ◄── Gemini: What action? What content?
└───────┬───────┘
        │
        ▼
┌───────────────┐
│ Safety Guard  │ ◄── Confidence, rate limits, forbidden topics
└───────┬───────┘
        │
   ┌────┴────┐
   │         │
   ▼         ▼
┌──────┐  ┌──────────┐
│ Auto │  │ Approval │ ◄── Based on confidence & settings
│ Send │  │ Queue    │
└──────┘  └──────────┘
```

---

## 5. E2E Encryption Strategy

**Hybrid Approach:**

| Platform | Encryption | Agent Strategy |
|----------|------------|----------------|
| Gmail, Outlook | TLS only | Agent Server processes directly |
| Slack, Discord | E2E (via Desktop) | Desktop decrypts and proxies to Agent |
| Matrix, iMessage, Signal | E2E | Desktop shares keys OR proxies decryption |

**Key Insight:** Slack and Discord, while using OAuth tokens, should be treated as E2E when accessed via Desktop for privacy consistency. The Desktop app handles authentication and proxies decrypted content to the Agent Server.

**Key Sharing Flow:**
1. Agent Server registers as Matrix device
2. Desktop exports room keys (encrypted with Agent's device key)
3. Agent caches keys for offline decryption
4. Falls back to Desktop proxy when keys unavailable

**Desktop as E2E Proxy (Slack, Discord, Matrix, iMessage, Signal):**
1. Desktop maintains authenticated sessions with platforms
2. Agent Server requests messages via Desktop's Socket.io connection
3. Desktop decrypts/fetches and forwards to Agent
4. Agent processes and returns actions for Desktop to execute

---

## 6. Safety Guardrails

### Pre-Action Checks
1. **Confidence Threshold**: Don't act below `minConfidenceThreshold` (default 0.85)
2. **Rate Limiting**: Max actions per hour/day, per-contact limits
3. **Contact Rules**: Respect VIP, blocked, always-manual settings
4. **Forbidden Topics**: Block or warn on sensitive topics
5. **Operating Hours**: Only act during configured hours
6. **Kill Switch**: Immediate pause capability

### Approval Workflow
- **Auto-approve**: Confidence > `autoApprovalThreshold` (default 0.95)
- **Queue for approval**: Confidence between thresholds
- **Skip**: Confidence too low, let user handle

### Audit Trail
- Every decision logged with context, reasoning, outcome
- User can undo executed actions where reversible
- Full export capability for compliance

---

## 7. UI Components

### Settings Modal Tabs
```
components/agent/settings/
├── agent-settings-modal.tsx      # Main container
├── control-mode-selector.tsx     # Manual/Semi/Full toggle
├── feature-toggles.tsx           # Per-feature on/off
├── platform-settings.tsx         # Per-platform config
├── contact-rules-manager.tsx     # VIP/blocked rules
├── safety-thresholds.tsx         # Confidence, limits
├── operating-hours-picker.tsx    # Schedule
└── kill-switch-control.tsx       # Pause/resume
```

### Approval UI
```
components/agent/approval/
├── pending-actions-panel.tsx     # Floating panel/sidebar
├── action-review-modal.tsx       # Detailed review
└── batch-approval-toolbar.tsx    # Bulk actions
```

### Activity Feed
```
components/agent/activity/
├── activity-feed.tsx             # Timeline of actions
├── agent-dashboard.tsx           # Stats and metrics
└── action-detail-modal.tsx       # Full action details
```

---

## 8. API Routes

### Agent Control
- `POST /api/agent/enable` - Enable agent with config
- `DELETE /api/agent/disable` - Disable agent
- `GET /api/agent/status` - Get agent status and stats
- `PATCH /api/agent/config` - Update configuration
- `POST /api/agent/pause` - Pause agent (kill switch)
- `POST /api/agent/resume` - Resume agent

### Pending Actions
- `GET /api/agent/pending` - List pending actions
- `PUT /api/agent/pending/[id]` - Approve/reject action
- `POST /api/agent/pending/batch` - Batch approve/reject

### History & Learning
- `GET /api/agent/history` - Paginated action history
- `POST /api/agent/feedback` - Submit feedback
- `GET /api/agent/stats` - Aggregated statistics

---

## 9. Implementation Phases

### Phase 1: Foundation (Week 1-2)
- [ ] Prisma schema extensions (all agent models)
- [ ] Type definitions (`types/agent.ts`)
- [ ] Basic AgentSettings API routes
- [ ] Control mode selector UI

### Phase 2: Core Engine (Week 3-4)
- [ ] ContextManager implementation
- [ ] DecisionEngine with mode-based rules
- [ ] Wrap SmartReplyService as RespondCapability
- [ ] ActionExecutor with platform adapters

### Phase 3: Safety & Approval (Week 5-6)
- [ ] SafetyGuard with all validators
- [ ] RuleEngine for contacts/platforms
- [ ] Pending actions queue and UI
- [ ] Approval workflow (approve/reject/edit)

### Phase 4: Agent Server (Week 7-8)
- [ ] Create agent-server package
- [ ] Matrix client as agent device
- [ ] E2E key sharing with Desktop
- [ ] BullMQ job processing
- [ ] Docker deployment

### Phase 5: Learning & Polish (Week 9-10)
- [ ] Feedback collection system
- [ ] Learning service implementation
- [ ] Activity feed and dashboard
- [ ] Audit logging integration
- [ ] Performance optimization

---

## 10. Critical Files to Modify/Create

| File | Action | Purpose |
|------|--------|---------|
| `apps/web/prisma/schema.prisma` | Extend | Add all agent models |
| `apps/web/lib/agent/core/orchestrator.ts` | Create | Central coordination |
| `apps/web/lib/agent/context/manager.ts` | Create | Context building |
| `apps/web/lib/agent/decision/engine.ts` | Create | Decision logic |
| `apps/web/lib/agent/safety/guard.ts` | Create | Safety validation |
| `apps/web/lib/ai/smart-reply.ts` | Wrap | Existing service, wrap as capability |
| `apps/web/components/agent/settings/agent-settings-modal.tsx` | Create | Settings UI |
| `apps/web/hooks/use-agent-settings.ts` | Create | Settings state management |
| `apps/agent-server/` | Create | New package for VPS deployment |
| `docker/docker-compose.yml` | Extend | Add agent container |

---

## 11. Key Design Principles

1. **Build on Existing**: Wrap SmartReplyService, extend AuditLogger, follow existing patterns
2. **Safety First**: No action without confidence check, rate limit, and rule validation
3. **User Control**: Three clear modes, per-feature/contact/platform granularity
4. **Transparency**: Every decision logged with reasoning, full audit trail
5. **Reversibility**: Undo capability where possible, draft mode for safety
6. **Learning Loop**: Capture feedback, improve over time

---

## 12. Success Metrics

- **Accuracy**: >90% approval rate for semi-auto suggestions
- **Response Time**: <5s for suggestion generation
- **Adoption**: 50% of users try semi-auto within first month
- **Safety**: Zero unintended sends in full-auto mode
- **User Satisfaction**: Positive feedback on 80%+ of auto-actions
