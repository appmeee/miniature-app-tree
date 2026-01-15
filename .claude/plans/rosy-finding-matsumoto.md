# AppMeee UI/UX Redesign Plan

## Mission
**"Remove the Noise, Provide Unified-Channel Agentic Workflows"**

Transform the current busy, inconsistent UI into a calm, AI-first interface that works seamlessly across **web**, **mobile web**, and **desktop (Electron)**.

---

## Deep Dive Findings (Completed)

### 1. Design System Analysis

**File:** `apps/web/lib/design-system.ts` (759 lines)

| Aspect | Finding |
|--------|---------|
| **Philosophy** | "Neo-Brutalist meets Refined Tech" - well-documented |
| **Usage** | **CRITICAL: Only 1 file imports it** (`inbox.tsx`) |
| **Colors** | Comprehensive (brand, semantic, platform) but **duplicated** in 3 places |
| **Typography** | 5 font stacks defined, but **Inter actually used** via globals.css |
| **Animations** | 8+ keyframes defined, but **Framer Motion used instead** |
| **Verdict** | Design system is **aspirational documentation, not enforcement** |

**Color Definition Locations (Fragmented):**
1. `design-system.ts` - Hex values (`#14b8a6`)
2. `tailwind.config.ts` - Brand palette + HSL vars
3. `globals.css` - CSS variables (grayscale HSL)

**Typography Mismatch:**
- Design system: Clash Display, Space Grotesk, Inter Tight, JetBrains Mono
- Actual usage: Inter (via Google Fonts import in globals.css)

### 2. Desktop App Architecture

**Key Finding: Desktop IS the web app**

| Aspect | Details |
|--------|---------|
| **UI Rendering** | BrowserWindow loads Next.js app - NO separate UI |
| **IPC Handlers** | 60+ handlers for Matrix, bridges, iMessage, notifications |
| **Coupling** | Tight for UI (same code), loose for features (IPC boundary) |
| **Impact** | Design system changes automatically affect desktop |

**Web App Detection:**
```typescript
// Landing page checks for Electron
if (electronAPI?.isElectron?.()) {
  return <DesktopLandingPage />  // Dark theme
} else {
  return <WebLandingPage />      // Light theme
}
```

### 3. Component Library Audit

**77 Total Components:**

| Category | Count | Consistency |
|----------|-------|-------------|
| Base UI (`ui/`) | 24 | HIGH - shadcn/ui pattern |
| Framer Motion enabled | 44 | HIGH |
| Agent/AI features | 7 | HIGH |
| Landing page | 5 | MEDIUM (different aesthetic) |
| Icons | 4 | HIGH |

**Gaps Identified:**
- Touch interactions not handled (`:active` states missing)
- Mobile variants limited
- No container queries
- Platform colors hardcoded in JS, not in Tailwind

### 4. Responsive Patterns

**Current Approach:** Mobile-first via Tailwind breakpoints (sm, md, lg, xl, 2xl)

**Usage:** 44 files have responsive classes, mostly:
- `flex-col sm:flex-row`
- `text-base md:text-lg lg:text-xl`
- `grid-cols-1 md:grid-cols-3`

**Gaps:**
- Complex components (inbox, conversation) lack mobile variants
- No touch gesture handling
- No landscape/portrait orientation handling

---

## Architecture Decisions

### Desktop-Web Relationship

```
┌─────────────────────────────────────────────────────────┐
│                    ELECTRON SHELL                        │
│  ┌─────────────────────────────────────────────────────┐│
│  │              BrowserWindow                          ││
│  │  ┌─────────────────────────────────────────────────┐││
│  │  │         NEXT.JS WEB APP                         │││
│  │  │   (Same code as web deployment)                 │││
│  │  │                                                 │││
│  │  │   Design tokens ← Shared                        │││
│  │  │   Components ← Shared                           │││
│  │  │   Layouts ← Shared                              │││
│  │  └─────────────────────────────────────────────────┘││
│  └─────────────────────────────────────────────────────┘│
│                         ↑ IPC                           │
│  ┌─────────────────────────────────────────────────────┐│
│  │   Main Process (Native Features)                    ││
│  │   • Matrix SDK • Bridges • iMessage • Notifications ││
│  └─────────────────────────────────────────────────────┘│
└─────────────────────────────────────────────────────────┘
```

**Implication:** All design changes in `apps/web/` automatically apply to desktop.

---

## Implementation Strategy

### Stage 1: Design System Consolidation

**Goal:** Single source of truth for all design tokens

**Files to Modify:**
- `apps/web/lib/design-system.ts` → Restructure as token source
- `apps/web/tailwind.config.ts` → Import from design-system
- `apps/web/app/globals.css` → Generate from design-system
- `apps/web/app/layout.tsx` → Update font imports

**Actions:**
1. Replace Inter with Geist font family
2. Consolidate color definitions into design-system.ts
3. Export Tailwind-compatible config from design-system
4. Generate CSS variables from tokens
5. Add platform-specific colors to Tailwind

**New Token Structure:**
```typescript
// design-system.ts
export const tokens = {
  colors: {
    bg: { base, elevated, surface },
    text: { primary, secondary, muted },
    brand: { DEFAULT, dim, glow },
    semantic: { success, warning, error, info },
    platforms: { discord, slack, gmail, imessage, whatsapp, signal, matrix }
  },
  typography: {
    fonts: { display, ui, mono },
    sizes: { xs, sm, base, lg, xl, '2xl', '3xl' },
    weights: { normal, medium, semibold, bold }
  },
  spacing: { xs, sm, md, lg, xl, '2xl' },
  radius: { sm, md, lg, full },
  shadows: { sm, md, lg, glow },
  motion: { durations, easings }
}
```

### Stage 2: Layout Simplification

**Goal:** Single-focus interface with contextual panels

**Current Layout (6 panels):**
```
┌─────┬────────┬──────────┬────────────┬─────────┬──────────┐
│Side │Priority│  Inbox   │Conversation│Contacts │ Calendar │
│bar  │ Panel  │          │    View    │         │          │
└─────┴────────┴──────────┴────────────┴─────────┴──────────┘
```

**Proposed Layout:**
```
Desktop (>1024px):
┌──────┬──────────────────────────────────────────────────────┐
│      │  Header: AI Status | Search | Actions                │
│ 64px ├──────────────────────────────────────────────────────┤
│      │                                                       │
│ Nav  │           ACTIVE VIEW (Inbox OR Conversation)        │
│      │                                                       │
│ Rail │  ─────────────────────────────────────────────────── │
│      │  Agent Bar: [3 pending] [Review] [Approve All]       │
└──────┴──────────────────────────────────────────────────────┘
        ↳ Contacts, Calendar, Settings = Slide-over sheets

Mobile (<768px):
┌─────────────────────────────────────────────────────────────┐
│  AppMeee                                    [AI] [⋮]        │
├─────────────────────────────────────────────────────────────┤
│                                                              │
│              FULL-WIDTH ACTIVE VIEW                          │
│                                                              │
├─────────────────────────────────────────────────────────────┤
│  [⬜ Inbox] [📱 Channels] [🤖 Agent] [⚙ Settings]           │
└─────────────────────────────────────────────────────────────┘
```

**Files to Create/Modify:**
- `components/layout/app-shell.tsx` - New responsive shell
- `components/layout/nav-rail.tsx` - Collapsed sidebar (64px)
- `components/layout/mobile-nav.tsx` - Bottom tab bar
- `components/layout/agent-bar.tsx` - AI action bar
- `components/layout/slide-over.tsx` - Sheet-based panels

### Stage 3: Component Decomposition

**Goal:** Break monolithic components into composable pieces

**Main App Page (1,358 → ~200 lines):**
```
app/[locale]/(authenticated)/app/
├── page.tsx              # Composition only (~100 lines)
├── _components/
│   ├── app-header.tsx    # Header with AI status
│   ├── view-container.tsx # Active view wrapper
│   └── keyboard-handler.tsx # Shortcut management
└── _hooks/
    └── use-app-state.ts  # Consolidated state
```

**Inbox (1,411 → ~400 lines):**
```
components/inbox/
├── inbox.tsx             # Container (~100 lines)
├── inbox-list.tsx        # Virtual scroll list
├── message-row.tsx       # Single message item
├── inbox-filters.tsx     # Filter controls
├── inbox-header.tsx      # Search + actions
└── hooks/
    └── use-inbox.ts      # State + logic
```

**Conversation (1,195 → ~300 lines):**
```
components/conversation/
├── conversation-view.tsx # Container
├── message-thread.tsx    # Message list
├── message-bubble.tsx    # Single message
├── message-composer.tsx  # Input area
├── smart-replies.tsx     # AI suggestions
└── hooks/
    └── use-conversation.ts
```

### Stage 4: State Consolidation

**Goal:** Replace 25+ useState with unified store

**Current State (scattered):**
```typescript
// In page.tsx - 25+ useState calls
const [selectedConversation, setSelectedConversation] = useState()
const [selectedChannel, setSelectedChannel] = useState()
const [commandPaletteOpen, setCommandPaletteOpen] = useState()
const [searchOpen, setSearchOpen] = useState()
const [settingsOpen, setSettingsOpen] = useState()
// ... 20 more
```

**New Unified Store:**
```typescript
// stores/app-store.ts
interface AppState {
  // Navigation
  activeView: 'inbox' | 'conversation' | 'email' | 'calendar'
  selectedConversation: string | null
  selectedChannel: string
  discordFilter: DiscordFilter | null

  // UI State
  sidebarExpanded: boolean
  agentBarVisible: boolean

  // Modals (single active modal)
  activeModal: 'command' | 'search' | 'settings' | 'calendar' | 'contacts' | null

  // Actions
  selectConversation: (id: string) => void
  setActiveView: (view: AppState['activeView']) => void
  openModal: (modal: AppState['activeModal']) => void
  closeModal: () => void
}

export const useAppStore = create<AppState>((set) => ({
  // ... implementation
}))
```

### Stage 5: AI-First UI Patterns

**Goal:** Surface agent features prominently

**1. Agent Status Indicator (Header):**
```tsx
// Ambient glow showing agent state
<div className="relative">
  <motion.div
    className="absolute inset-0 rounded-full"
    animate={{
      scale: agentActive ? [1, 1.4, 1] : 1,
      opacity: agentActive ? [0.5, 0, 0.5] : 0,
      backgroundColor: agentActive ? 'var(--brand)' : 'transparent'
    }}
    transition={{ duration: 3, repeat: Infinity }}
  />
  <Bot className="h-5 w-5" />
</div>
```

**2. Agent Bar (Bottom):**
```tsx
// Persistent bottom bar with context-aware actions
<motion.div className="fixed bottom-0 inset-x-0 h-14 bg-elevated/90 backdrop-blur-xl">
  <div className="flex items-center justify-between px-4 h-full">
    <div className="flex items-center gap-2">
      <Sparkles className="h-4 w-4 text-brand" />
      <span className="text-sm text-secondary">
        {pendingActions.length} actions ready
      </span>
    </div>
    <div className="flex gap-2">
      <Button variant="ghost" size="sm">Review</Button>
      <Button variant="ghost" size="sm" className="text-brand">
        Approve All
      </Button>
    </div>
  </div>
</motion.div>
```

**3. Inline Smart Replies:**
```tsx
// Show AI suggestions prominently in conversation
<motion.div
  className="flex gap-2 overflow-x-auto py-2 px-4 bg-brand/5 border-l-2 border-brand"
>
  {smartReplies.map((reply, i) => (
    <button
      key={i}
      className="px-3 py-2 text-sm bg-surface rounded-lg hover:bg-brand/10"
    >
      {reply.text.slice(0, 60)}...
    </button>
  ))}
</motion.div>
```

---

## Critical Files Reference

### Design System (Stage 1)
| File | Lines | Action |
|------|-------|--------|
| `apps/web/lib/design-system.ts` | 759 | Restructure as single token source |
| `apps/web/tailwind.config.ts` | 129 | Import tokens from design-system |
| `apps/web/app/globals.css` | 210 | Generate CSS vars from tokens |
| `apps/web/app/layout.tsx` | ~50 | Update font imports to Geist |

### Layout (Stage 2)
| File | Lines | Action |
|------|-------|--------|
| `apps/web/components/sidebar/sidebar.tsx` | 534 | Replace with NavRail |
| `apps/web/app/[locale]/(authenticated)/app/page.tsx` | 1,358 | Decompose into AppShell |

### Components (Stage 3)
| File | Lines | Action |
|------|-------|--------|
| `apps/web/components/inbox/inbox.tsx` | 1,411 | Split into 5+ components |
| `apps/web/components/conversation/conversation-view.tsx` | 1,195 | Split into 5+ components |
| `apps/web/components/agent/approval/pending-actions-panel.tsx` | ~300 | Move to AgentBar |

### State (Stage 4)
| File | Lines | Action |
|------|-------|--------|
| `apps/web/stores/inbox-store.ts` | ~200 | Keep, integrate with app-store |
| `apps/web/stores/app-store.ts` | NEW | Create unified app state |

---

## Responsive Breakpoint Strategy

```typescript
// Tailwind breakpoints (keep defaults)
const breakpoints = {
  sm: '640px',   // Large phone landscape
  md: '768px',   // Tablet portrait
  lg: '1024px',  // Tablet landscape / small desktop
  xl: '1280px',  // Desktop
  '2xl': '1536px' // Large desktop
}

// Layout behavior
const layouts = {
  mobile: '< md (768px)' → Bottom nav, full-width views, sheets
  tablet: 'md - lg' → Collapsed nav rail, split view optional
  desktop: '> lg (1024px)' → Nav rail, split view, keyboard-first
}
```

---

## Implementation Phases

### Phase 1: Foundation (Design System)
**Scope:** Token consolidation, font swap, color unification
**Risk:** Low - Mostly additive changes
**Files:** 4 files
**Estimate:** Day 1

### Phase 2: Layout Shell
**Scope:** Create AppShell, NavRail, MobileNav, AgentBar
**Risk:** Medium - Affects main app structure
**Files:** 5-6 new components
**Estimate:** Day 2-3

### Phase 3: Component Decomposition
**Scope:** Break up inbox.tsx, conversation-view.tsx, page.tsx
**Risk:** Medium-High - Many refactoring touchpoints
**Files:** 15+ components
**Estimate:** Day 4-6

### Phase 4: State & Polish
**Scope:** Unified store, animations, mobile testing
**Risk:** Low-Medium - Integration work
**Files:** 3-4 files
**Estimate:** Day 7-8

---

## Design Decisions (Confirmed)

| Decision | Choice | Rationale |
|----------|--------|-----------|
| **Mobile Scope** | Full feature parity | All features available on mobile including sending, agent actions, settings |
| **Agent Bar** | Show when active | Appears when pending actions exist; hides when idle to reduce noise |
| **Ambient Modes** | Enhance with new design | Update Flow/Zen effects to align with new design system colors |
| **Rollout Strategy** | Phased | Ship design system → layout → components incrementally |

---

## Final Implementation Plan

### Phase 1: Design System Foundation (Day 1)

**Goal:** Single source of truth for all design tokens

**Files to Modify:**
| File | Action |
|------|--------|
| `apps/web/lib/design-tokens.ts` | CREATE - Export Tailwind-compatible tokens from design-system |
| `apps/web/tailwind.config.ts` | MODIFY - Import tokens, add platform colors |
| `apps/web/app/globals.css` | MODIFY - Remove Inter import, align CSS vars with Geist |
| `apps/web/app/layout.tsx` | VERIFY - Geist fonts already loaded correctly |

**Tasks:**
1. Create `design-tokens.ts` that transforms design-system.ts for Tailwind
2. Add platform colors to Tailwind (`text-platform-discord`, etc.)
3. Remove unused Inter font import from globals.css
4. Verify Geist font variables are correctly mapped

**Deliverable:** Platform colors available as Tailwind classes, fonts unified

---

### Phase 2: Layout Shell (Day 2-3)

**Goal:** New responsive layout architecture

**Files to Create:**
| File | Lines | Purpose |
|------|-------|---------|
| `components/layout/app-shell.tsx` | ~100 | Top-level responsive container |
| `components/layout/nav-rail.tsx` | ~80 | 64px collapsed sidebar (desktop) |
| `components/layout/mobile-nav.tsx` | ~60 | Bottom tab bar (mobile) |
| `components/layout/header.tsx` | ~120 | Unified header with AI status |
| `components/layout/agent-bar.tsx` | ~80 | Bottom bar (shows when actions pending) |
| `components/layout/slide-over.tsx` | ~60 | Sheet wrapper for Contacts/Calendar |

**Layout Behavior:**
```
Desktop (>1024px):
┌──────┬──────────────────────────────────────────────────────┐
│ 64px │  Header: AI Status | Search | Actions                │
│ Nav  ├──────────────────────────────────────────────────────┤
│ Rail │           ACTIVE VIEW (Inbox OR Conversation)        │
│      │  ─────────────────────────────────────────────────── │
│      │  Agent Bar: [3 pending] [Review] [Approve All]       │
└──────┴──────────────────────────────────────────────────────┘

Mobile (<768px):
┌─────────────────────────────────────────────────────────────┐
│  Header: AppMeee                         [AI] [⋮]           │
├─────────────────────────────────────────────────────────────┤
│              FULL-WIDTH ACTIVE VIEW                          │
├─────────────────────────────────────────────────────────────┤
│  Agent Bar (when active)                                     │
├─────────────────────────────────────────────────────────────┤
│  [Inbox] [Channels] [Agent] [Settings] ← Bottom nav         │
└─────────────────────────────────────────────────────────────┘
```

**Deliverable:** Responsive shell with mobile-first design

---

### Phase 3: State Consolidation (Day 3-4)

**Goal:** Unified Zustand store replacing 25+ useState

**Files to Create/Modify:**
| File | Action |
|------|--------|
| `stores/app-store.ts` | CREATE - Unified app state |
| `app/[locale]/(authenticated)/app/page.tsx` | MODIFY - Use app-store |

**State Shape:**
```typescript
interface AppState {
  // Navigation
  activeView: 'inbox' | 'conversation' | 'email' | 'calendar'
  selectedConversation: string | null
  selectedChannel: string
  discordFilter: DiscordFilter | null

  // UI Panels
  priorityPanelOpen: boolean
  sidebarExpanded: boolean
  agentBarVisible: boolean  // Auto-shows when pendingActions.length > 0

  // Modals (single active)
  activeModal: 'command' | 'search' | 'settings' | 'calendar' | 'contacts' | null

  // View State
  viewMode: 'default' | 'focus' | 'command'
}
```

**Deliverable:** Clean state management, page.tsx under 200 lines

---

### Phase 4: Component Decomposition (Day 4-6)

**Goal:** Break monolithic components into focused pieces

**Inbox Decomposition (1,411 → ~500 lines total):**
| New File | Lines | Extract From |
|----------|-------|--------------|
| `inbox/inbox-list.tsx` | ~120 | Message list rendering |
| `inbox/message-row.tsx` | ~150 | Individual message item |
| `inbox/inbox-filters.tsx` | ~80 | Filter controls |
| `inbox/inbox-header.tsx` | ~50 | Title and actions |
| `hooks/use-inbox-messages.ts` | ~300 | Fetch/transform logic |
| `lib/platforms/config.ts` | ~80 | Platform icons/colors |

**Conversation Decomposition (1,195 → ~640 lines total):**
| New File | Lines | Extract From |
|----------|-------|--------------|
| `conversation/conversation-header.tsx` | ~80 | Top bar |
| `conversation/message-list.tsx` | ~150 | Scrollable messages |
| `conversation/message-bubble.tsx` | ~120 | Single message |
| `conversation/message-composer.tsx` | ~150 | Input area |
| `conversation/smart-reply-suggestions.tsx` | ~60 | AI suggestions |
| `hooks/use-conversation-messages.ts` | ~300 | Message loading |

**Page Decomposition (1,358 → ~450 lines total):**
| New File | Lines | Extract From |
|----------|-------|--------------|
| `app/app-content.tsx` | ~100 | View switching |
| `app/priority-radar.tsx` | ~200 | Priority panel content |
| `hooks/use-ai-commands.ts` | ~250 | AI command handling |

**Deliverable:** All components under 200 lines, clear separation of concerns

---

### Phase 5: Ambient Mode Enhancement (Day 7)

**Goal:** Update Flow/Zen modes to align with new design

**Files to Modify:**
| File | Action |
|------|--------|
| `app/globals.css` | MODIFY - Update ambient mode CSS with new brand colors |
| `contexts/ambient-mode-context.tsx` | MODIFY - Add new mode options |

**Enhanced Modes:**
- **Flow**: Updated teal/cyan gradients matching new brand palette
- **Zen**: Purple breathing with new dark background tones
- **NEW Focus**: Minimal distractions, muted colors, no animations

**Deliverable:** Ambient modes using design system colors

---

### Phase 6: Mobile Polish (Day 8)

**Goal:** Full feature parity on mobile

**Files to Modify:**
| File | Action |
|------|--------|
| All layout components | ADD touch states (`:active`), 44px touch targets |
| `components/ui/button.tsx` | ADD mobile variant with larger touch area |
| `app-shell.tsx` | ADD gesture support (swipe to navigate) |

**Mobile Features:**
- Bottom navigation with all core actions
- Sheet-based panels (slide up for Contacts, Calendar, Settings)
- Touch-friendly message actions
- Swipe gestures for archive/star

**Deliverable:** Production-ready mobile experience

---

## File Structure After Refactor

```
apps/web/
├── app/[locale]/(authenticated)/app/
│   └── page.tsx                    # ~150 lines (was 1,358)
├── components/
│   ├── layout/
│   │   ├── app-shell.tsx           # NEW - Responsive shell
│   │   ├── nav-rail.tsx            # NEW - Desktop nav
│   │   ├── mobile-nav.tsx          # NEW - Mobile bottom nav
│   │   ├── header.tsx              # NEW - Unified header
│   │   ├── agent-bar.tsx           # NEW - AI action bar
│   │   └── slide-over.tsx          # NEW - Sheet wrapper
│   ├── app/
│   │   ├── app-content.tsx         # NEW - View container
│   │   └── priority-radar.tsx      # NEW - Priority panel
│   ├── inbox/
│   │   ├── inbox.tsx               # REFACTORED (~100 lines)
│   │   ├── inbox-list.tsx          # NEW
│   │   ├── message-row.tsx         # NEW
│   │   ├── inbox-filters.tsx       # NEW
│   │   └── inbox-header.tsx        # NEW
│   └── conversation/
│       ├── conversation-view.tsx   # REFACTORED (~80 lines)
│       ├── conversation-header.tsx # NEW
│       ├── message-list.tsx        # NEW
│       ├── message-bubble.tsx      # NEW
│       ├── message-composer.tsx    # NEW
│       └── smart-reply-suggestions.tsx # NEW
├── hooks/
│   ├── use-ai-commands.ts          # NEW
│   ├── use-inbox-messages.ts       # NEW
│   └── use-conversation-messages.ts # NEW
├── stores/
│   ├── inbox-store.ts              # EXISTING
│   └── app-store.ts                # NEW
└── lib/
    ├── design-tokens.ts            # NEW
    └── platforms/config.ts         # NEW
```

---

## Verification Checklist (Per Phase)

- [ ] `pnpm check-types` passes
- [ ] `pnpm lint` passes
- [ ] `pnpm build` succeeds
- [ ] Light mode renders correctly
- [ ] Dark mode renders correctly
- [ ] Desktop app loads (Electron)
- [ ] Mobile viewport works (Chrome DevTools)
- [ ] Keyboard shortcuts preserved
- [ ] AI features accessible

---

## Risk Mitigation

| Risk | Mitigation |
|------|------------|
| Breaking existing functionality | Phased rollout, maintain API compatibility |
| State migration bugs | Run new store parallel to useState during transition |
| Desktop regression | Electron loads web app - changes auto-apply |
| Performance degradation | React.memo on decomposed components, Zustand selectors |

---

## Implementation Progress (Updated 2026-01-03)

### ✅ Completed & In Use

| Item | Status | Notes |
|------|--------|-------|
| `lib/design-tokens.ts` | ✅ Used | Imported by `tailwind.config.ts` |
| `lib/platforms/config.ts` | ✅ Used | Platform icons/colors for mobile nav and message-row |
| Mobile responsiveness | ✅ Working | Added directly to `page.tsx` with `isMobile` state |
| Mobile bottom nav | ✅ Working | Channel switching with real platform icons |
| Mobile header | ✅ Working | Simplified search, hidden stats/buttons |
| Mobile inbox | ✅ Working | Full-width, conversation back button |
| Command palette mobile | ✅ Working | Hidden keyboard hints, scrollable AI actions |
| Noise reduction CSS | ✅ Working | Softer borders, reduced visual weight in `globals.css` |

### ⚠️ Created But NOT Wired Up

| Item | Status | Action Needed |
|------|--------|---------------|
| `components/layout/app-shell.tsx` | Created | Not imported anywhere |
| `components/layout/nav-rail.tsx` | Created | Not imported anywhere |
| `components/layout/mobile-nav.tsx` | Created | Not imported (inline nav in page.tsx used instead) |
| `components/layout/header.tsx` | Created | Not imported anywhere |
| `components/layout/agent-bar.tsx` | Created | Not imported anywhere |
| `components/layout/slide-over.tsx` | Created | Not imported anywhere |
| `stores/app-store.ts` | Created | Not imported (25+ useState still in page.tsx) |
| `components/inbox/message-row.tsx` | Created | Not imported (inbox.tsx has inline implementation) |

### 📊 Current File Sizes (Not Yet Decomposed)

| File | Current | Target |
|------|---------|--------|
| `page.tsx` | 1,434 lines | ~200 lines |
| `inbox.tsx` | 1,410 lines | ~500 lines |
| `conversation-view.tsx` | ~1,195 lines | ~300 lines |

### 🎯 Recommended Next Steps

1. **Option A: Keep incremental approach** - Continue adding features/fixes directly to existing files
2. **Option B: Wire up existing components** - Import and use the layout components, app-store, message-row
3. **Option C: Delete unused files** - Remove the created-but-not-used components to avoid confusion

*Decision: The mobile web experience is now functional. The full component decomposition can be deferred or revisited based on priority.*

---

*Status: Mobile web fixes complete. Desktop app working. Full refactor deferred.*
