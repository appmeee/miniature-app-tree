import {
  CHANNEL_ORDER,
  CHECKS,
  COMMITMENT,
  CONTACT_NAME,
  CONVERSATIONS,
  FOLLOW_UPS,
  GUARD_TEXT,
  IDENTITIES,
  MUTE_NOTE,
  PRIORITY_ITEMS,
  REPLY_CONFIDENCE,
  REPLY_PROMISE,
  REPLY_TEXT,
  ROWS,
  RULES,
  SENT_PREVIEW,
  STOP_REASON,
} from "./story";
import type {
  Chapter,
  ChannelCount,
  CheckId,
  CheckRow,
  Commitment,
  ConversationState,
  Focus,
  IdentityState,
  InboxRow,
  PanelView,
  PlatformId,
  PointerTarget,
  PriorityItem,
  RowId,
  RuleId,
  RuleState,
  SimulationState,
} from "./types";

export type * from "./types";

export const chapters: readonly Chapter[] = [
  {
    id: "inbox",
    title: "Every platform lands in one inbox",
    summary:
      "Messages from Discord, Telegram, Outlook, Teams, Signal, iMessage, LinkedIn, Instagram, Messenger, Gmail, Slack and WhatsApp arrive in one list, and each platform lights up as its first message lands.",
    startMs: 0,
    endMs: 6000,
  },
  {
    id: "identity",
    title: "One person, every platform",
    summary:
      "An email address, a Slack handle and a phone number are matched to one contact, Priya Shah, so her three conversations are read together.",
    startMs: 6000,
    endMs: 12000,
  },
  {
    id: "rules",
    title: "Your rules run first",
    summary:
      "A mute quiets a noisy group chat until morning, and a VIP rule flags an urgent message from Dana and lifts it into Priority.",
    startMs: 12000,
    endMs: 18000,
  },
  {
    id: "approve",
    title: "AI drafts, you approve",
    summary:
      "The agent drafts a reply to Priya with its confidence shown, waits in Semi-Auto for approval, and sends it on WhatsApp once approved.",
    startMs: 18000,
    endMs: 25000,
  },
  {
    id: "checks",
    title: "Five checks before anything sends",
    summary:
      "A draft that would share bank account details passes four checks and is stopped by the content safety check, so nothing is sent.",
    startMs: 25000,
    endMs: 31500,
  },
  {
    id: "promises",
    title: "Promises get tracked",
    summary:
      "The promise inside the sent reply, to send the deck by Friday, is picked out and added to the commitments list.",
    startMs: 31500,
    endMs: 38500,
  },
];

export const totalDurationMs = chapters[chapters.length - 1].endMs;

const PRESS_MS = 300;

export type SimEvent =
  | { readonly at: number; readonly type: "arrive"; readonly rowId: RowId }
  | { readonly at: number; readonly type: "focus"; readonly focus: Focus }
  | { readonly at: number; readonly type: "status"; readonly text: string }
  | { readonly at: number; readonly type: "panel"; readonly panel: PanelView }
  | { readonly at: number; readonly type: "match"; readonly rowId: RowId }
  | { readonly at: number; readonly type: "merge" }
  | { readonly at: number; readonly type: "context" }
  | { readonly at: number; readonly type: "fire-rule"; readonly rule: RuleId }
  | { readonly at: number; readonly type: "prioritize"; readonly rowId: RowId }
  | { readonly at: number; readonly type: "pointer"; readonly target: PointerTarget }
  | { readonly at: number; readonly type: "press" }
  | { readonly at: number; readonly type: "hide-pointer" }
  | { readonly at: number; readonly type: "select"; readonly rowId: RowId }
  | { readonly at: number; readonly type: "type-reply"; readonly durationMs: number }
  | { readonly at: number; readonly type: "score-reply"; readonly durationMs: number }
  | { readonly at: number; readonly type: "pass-checks" }
  | { readonly at: number; readonly type: "await-approval" }
  | { readonly at: number; readonly type: "send" }
  | { readonly at: number; readonly type: "type-guard"; readonly durationMs: number }
  | {
      readonly at: number;
      readonly type: "check";
      readonly check: CheckId;
      readonly result: "passed" | "stopped";
    }
  | { readonly at: number; readonly type: "highlight-promise" }
  | { readonly at: number; readonly type: "track-promise" };

export const events: readonly SimEvent[] = [
  { at: 0, type: "status", text: "Bringing in new messages" },
  { at: 400, type: "arrive", rowId: "crew" },
  { at: 820, type: "arrive", rowId: "theo" },
  { at: 1240, type: "arrive", rowId: "marcus" },
  { at: 1660, type: "arrive", rowId: "dana" },
  { at: 2080, type: "arrive", rowId: "noor" },
  { at: 2500, type: "arrive", rowId: "lena" },
  { at: 2920, type: "arrive", rowId: "jonas" },
  { at: 3340, type: "arrive", rowId: "mia" },
  { at: 3760, type: "arrive", rowId: "rosa" },
  { at: 4180, type: "arrive", rowId: "priya-gmail" },
  { at: 4600, type: "arrive", rowId: "priya-slack" },
  { at: 5020, type: "arrive", rowId: "priya-whatsapp" },
  { at: 5450, type: "status", text: "Everything in one inbox" },

  { at: 6000, type: "panel", panel: "identity" },
  { at: 6000, type: "status", text: "Matching contacts across platforms" },
  { at: 6700, type: "match", rowId: "priya-gmail" },
  { at: 7300, type: "match", rowId: "priya-slack" },
  { at: 7900, type: "match", rowId: "priya-whatsapp" },
  { at: 9000, type: "merge" },
  { at: 9000, type: "status", text: "Matched to one contact" },
  { at: 10200, type: "context" },

  { at: 12000, type: "panel", panel: "rules" },
  { at: 12000, type: "status", text: "Applying your rules" },
  { at: 12600, type: "arrive", rowId: "crew" },
  { at: 13600, type: "fire-rule", rule: "mute" },
  { at: 14500, type: "arrive", rowId: "dana" },
  { at: 15300, type: "fire-rule", rule: "vip" },
  { at: 16100, type: "prioritize", rowId: "dana" },

  { at: 18000, type: "focus", focus: "list" },
  { at: 18000, type: "status", text: "Waiting for you" },
  { at: 18000, type: "pointer", target: "row:priya-whatsapp" },
  { at: 18700, type: "press" },
  { at: 18800, type: "select", rowId: "priya-whatsapp" },
  { at: 18800, type: "panel", panel: "reply" },
  { at: 18800, type: "focus", focus: "panel" },
  { at: 18800, type: "status", text: "Drafting a reply" },
  { at: 19200, type: "type-reply", durationMs: 1900 },
  { at: 21300, type: "score-reply", durationMs: 800 },
  { at: 22200, type: "pass-checks" },
  { at: 22500, type: "await-approval" },
  { at: 22500, type: "status", text: "Waiting for your approval" },
  { at: 22800, type: "pointer", target: "approve" },
  { at: 23700, type: "press" },
  { at: 23900, type: "send" },
  { at: 23900, type: "status", text: "Sent on WhatsApp" },

  { at: 25000, type: "focus", focus: "list" },
  { at: 25000, type: "status", text: "Waiting for you" },
  { at: 25300, type: "arrive", rowId: "lena" },
  { at: 25800, type: "pointer", target: "row:lena" },
  { at: 26400, type: "press" },
  { at: 26500, type: "select", rowId: "lena" },
  { at: 26500, type: "panel", panel: "checks" },
  { at: 26500, type: "focus", focus: "panel" },
  { at: 26500, type: "status", text: "Drafting a reply" },
  { at: 26800, type: "type-guard", durationMs: 1300 },
  { at: 28200, type: "status", text: "Running five safety checks" },
  { at: 28400, type: "check", check: "contact-rules", result: "passed" },
  { at: 28800, type: "check", check: "confidence", result: "passed" },
  { at: 29200, type: "check", check: "operating-hours", result: "passed" },
  { at: 29600, type: "check", check: "rate-limit", result: "passed" },
  { at: 30100, type: "check", check: "content-safety", result: "stopped" },
  { at: 30100, type: "status", text: "Stopped before sending" },
  { at: 30600, type: "hide-pointer" },

  { at: 31500, type: "focus", focus: "list" },
  { at: 31500, type: "pointer", target: "row:priya-whatsapp" },
  { at: 32200, type: "press" },
  { at: 32300, type: "select", rowId: "priya-whatsapp" },
  { at: 32300, type: "panel", panel: "promises" },
  { at: 32300, type: "focus", focus: "panel" },
  { at: 32300, type: "status", text: "Tracking commitments" },
  { at: 33100, type: "highlight-promise" },
  { at: 34200, type: "track-promise" },
  { at: 34900, type: "hide-pointer" },
  { at: 36000, type: "focus", focus: "all" },
  { at: 36000, type: "status", text: "Watching your inbox" },
];

interface Progress {
  readonly startMs: number;
  readonly durationMs: number;
}

interface Snapshot {
  readonly focus: Focus;
  readonly agentStatus: string;
  readonly unreadCount: number;
  readonly latestPlatform: PlatformId | null;
  readonly channels: readonly ChannelCount[];
  readonly rows: readonly InboxRow[];
  readonly selectedRowId: RowId | null;
  readonly panel: PanelView;
  readonly identity: IdentityState;
  readonly rules: readonly RuleState[];
  readonly priority: readonly PriorityItem[];
  readonly conversation: ConversationState | null;
  readonly replyTyping: Progress | null;
  readonly replyScoring: Progress | null;
  readonly checksPassed: boolean;
  readonly awaitingApproval: boolean;
  readonly sent: boolean;
  readonly promiseHighlighted: boolean;
  readonly guardTyping: Progress | null;
  readonly checks: readonly CheckRow[];
  readonly stoppedBy: CheckId | null;
  readonly commitments: readonly Commitment[];
  readonly pointerVisible: boolean;
  readonly pointerTarget: PointerTarget;
  readonly pressedAt: number | null;
}

const initialSnapshot: Snapshot = {
  focus: "all",
  agentStatus: "Watching your inbox",
  unreadCount: 0,
  latestPlatform: null,
  channels: CHANNEL_ORDER.map((platform) => ({ platform, count: 0 })),
  rows: [],
  selectedRowId: null,
  panel: "platforms",
  identity: { name: CONTACT_NAME, revealed: [], merged: false, contextShown: false },
  rules: RULES,
  priority: [],
  conversation: null,
  replyTyping: null,
  replyScoring: null,
  checksPassed: false,
  awaitingApproval: false,
  sent: false,
  promiseHighlighted: false,
  guardTyping: null,
  checks: CHECKS.map(({ id, label }) => ({ id, label, detail: null, status: "waiting" })),
  stoppedBy: null,
  commitments: [],
  pointerVisible: false,
  pointerTarget: "rest",
  pressedAt: null,
};

const updateRows = (
  rows: readonly InboxRow[],
  matches: (row: InboxRow) => boolean,
  change: (row: InboxRow) => InboxRow,
): readonly InboxRow[] => rows.map((row) => (matches(row) ? change(row) : row));

const arrive = (state: Snapshot, rowId: RowId): Snapshot => {
  const existing = state.rows.find((row) => row.id === rowId);
  const arriving: InboxRow = existing
    ? { ...existing, ...FOLLOW_UPS[rowId] }
    : ROWS[rowId];
  return {
    ...state,
    rows: [arriving, ...state.rows.filter((row) => row.id !== rowId)],
    unreadCount: state.unreadCount + 1,
    latestPlatform: arriving.platform,
    channels: state.channels.map((channel) =>
      channel.platform === arriving.platform
        ? { ...channel, count: channel.count + 1 }
        : channel,
    ),
  };
};

const fireRule = (state: Snapshot, rule: RuleId): Snapshot => {
  const rules = state.rules.map((item) =>
    item.id === rule ? { ...item, fired: true } : item,
  );
  if (rule === "mute") {
    return {
      ...state,
      rules,
      rows: updateRows(
        state.rows,
        (row) => row.id === "crew",
        (row) => ({ ...row, muted: true, note: MUTE_NOTE }),
      ),
    };
  }
  return {
    ...state,
    rules,
    rows: updateRows(
      state.rows,
      (row) => row.id === "dana",
      (row) => ({ ...row, flagged: true, note: "VIP · Urgent" }),
    ),
  };
};

const runCheck = (
  state: Snapshot,
  check: CheckId,
  result: "passed" | "stopped",
): Snapshot => {
  const definition = CHECKS.find((item) => item.id === check);
  const checks = state.checks.map((row) =>
    row.id === check
      ? {
          ...row,
          status: result,
          detail: definition ? definition[result] : null,
        }
      : row,
  );
  if (result === "passed") return { ...state, checks };
  return {
    ...state,
    checks,
    stoppedBy: check,
    rows: updateRows(
      state.rows,
      (row) => row.id === "lena",
      (row) => ({ ...row, outcome: "stopped", note: "Not sent" }),
    ),
  };
};

const apply = (state: Snapshot, event: SimEvent): Snapshot => {
  switch (event.type) {
    case "arrive":
      return arrive(state, event.rowId);
    case "focus":
      return { ...state, focus: event.focus };
    case "status":
      return { ...state, agentStatus: event.text };
    case "panel":
      return { ...state, panel: event.panel };
    case "match": {
      const identity = IDENTITIES[event.rowId];
      return {
        ...state,
        identity: identity
          ? { ...state.identity, revealed: [...state.identity.revealed, identity] }
          : state.identity,
        rows: updateRows(
          state.rows,
          (row) => row.id === event.rowId,
          (row) => ({ ...row, identity: "matching" }),
        ),
      };
    }
    case "merge":
      return {
        ...state,
        identity: { ...state.identity, merged: true },
        rows: updateRows(
          state.rows,
          (row) => row.identity === "matching",
          (row) => ({ ...row, identity: "linked", sender: CONTACT_NAME }),
        ),
      };
    case "context":
      return { ...state, identity: { ...state.identity, contextShown: true } };
    case "fire-rule":
      return fireRule(state, event.rule);
    case "prioritize": {
      const item = PRIORITY_ITEMS[event.rowId];
      return item ? { ...state, priority: [...state.priority, item] } : state;
    }
    case "pointer":
      return { ...state, pointerVisible: true, pointerTarget: event.target };
    case "press":
      return { ...state, pressedAt: event.at };
    case "hide-pointer":
      return { ...state, pointerVisible: false, pointerTarget: "rest" };
    case "select":
      return {
        ...state,
        selectedRowId: event.rowId,
        conversation: CONVERSATIONS[event.rowId] ?? null,
      };
    case "type-reply":
      return { ...state, replyTyping: { startMs: event.at, durationMs: event.durationMs } };
    case "score-reply":
      return { ...state, replyScoring: { startMs: event.at, durationMs: event.durationMs } };
    case "pass-checks":
      return { ...state, checksPassed: true };
    case "await-approval":
      return { ...state, awaitingApproval: true };
    case "send":
      return {
        ...state,
        sent: true,
        awaitingApproval: false,
        rows: updateRows(
          state.rows,
          (row) => row.id === "priya-whatsapp",
          (row) => ({ ...row, outcome: "sent", note: "Sent", preview: SENT_PREVIEW }),
        ),
      };
    case "type-guard":
      return { ...state, guardTyping: { startMs: event.at, durationMs: event.durationMs } };
    case "check":
      return runCheck(state, event.check, event.result);
    case "highlight-promise":
      return { ...state, promiseHighlighted: true };
    case "track-promise":
      return { ...state, commitments: [...state.commitments, COMMITMENT] };
  }
};

const snapshots: readonly Snapshot[] = events.reduce<Snapshot[]>(
  (built, event) => [...built, apply(built[built.length - 1] ?? initialSnapshot, event)],
  [],
);

const lastEventIndexAt = (elapsedMs: number): number => {
  let low = 0;
  let high = events.length - 1;
  let found = -1;
  while (low <= high) {
    const middle = Math.floor((low + high) / 2);
    if (events[middle].at <= elapsedMs) {
      found = middle;
      low = middle + 1;
    } else {
      high = middle - 1;
    }
  }
  return found;
};

const clampTime = (elapsedMs: number): number => {
  if (Number.isNaN(elapsedMs)) return 0;
  return Math.min(Math.max(elapsedMs, 0), totalDurationMs);
};

const fraction = (progress: Progress | null, elapsedMs: number): number => {
  if (!progress) return 0;
  const value = (elapsedMs - progress.startMs) / progress.durationMs;
  return Math.min(Math.max(value, 0), 1);
};

const typed = (text: string, amount: number): string =>
  text.slice(0, Math.floor(text.length * amount));

export const chapterIndexAt = (elapsedMs: number): number => {
  const time = clampTime(elapsedMs);
  const index = chapters.findIndex(
    (chapter) => time >= chapter.startMs && time < chapter.endMs,
  );
  return index === -1 ? chapters.length - 1 : index;
};

export const stillMsFor = (chapterIndex: number): number =>
  chapters[chapterIndex].endMs - 1;

export const stateAt = (elapsedMs: number): SimulationState => {
  const time = clampTime(elapsedMs);
  const index = lastEventIndexAt(time);
  const snapshot = index === -1 ? initialSnapshot : snapshots[index];
  const chapterIndex = chapterIndexAt(time);
  const chapter = chapters[chapterIndex];
  const replyTyped = fraction(snapshot.replyTyping, time);
  const guardTyped = fraction(snapshot.guardTyping, time);
  const pressedFor = snapshot.pressedAt === null ? null : time - snapshot.pressedAt;

  return {
    elapsedMs: time,
    chapterIndex,
    chapterId: chapter.id,
    chapterTitle: chapter.title,
    chapterProgress: (time - chapter.startMs) / (chapter.endMs - chapter.startMs),
    focus: snapshot.focus,
    agentStatus: snapshot.agentStatus,
    controlMode: "Semi-Auto",
    unreadCount: snapshot.unreadCount,
    latestPlatform: snapshot.latestPlatform,
    channels: snapshot.channels,
    rows: snapshot.rows,
    selectedRowId: snapshot.selectedRowId,
    panel: snapshot.panel,
    identity: snapshot.identity,
    rules: snapshot.rules,
    priority: snapshot.priority,
    conversation: snapshot.conversation,
    reply: {
      fullText: REPLY_TEXT,
      text: typed(REPLY_TEXT, replyTyped),
      typing: replyTyped > 0 && replyTyped < 1,
      confidence: Math.round(REPLY_CONFIDENCE * fraction(snapshot.replyScoring, time)),
      checksPassed: snapshot.checksPassed,
      awaitingApproval: snapshot.awaitingApproval,
      sent: snapshot.sent,
      sentVia: snapshot.sent ? "whatsapp" : null,
      promise: REPLY_PROMISE,
      promiseHighlighted: snapshot.promiseHighlighted,
    },
    guard: {
      fullText: GUARD_TEXT,
      text: typed(GUARD_TEXT, guardTyped),
      typing: guardTyped > 0 && guardTyped < 1,
      checks: snapshot.checks,
      stoppedBy: snapshot.stoppedBy,
      stopReason: snapshot.stoppedBy ? STOP_REASON : null,
    },
    commitments: snapshot.commitments,
    pointer: {
      visible: snapshot.pointerVisible,
      target: snapshot.pointerTarget,
      pressed: pressedFor !== null && pressedFor >= 0 && pressedFor < PRESS_MS,
      pressKey: snapshot.pressedAt ?? 0,
    },
  };
};
