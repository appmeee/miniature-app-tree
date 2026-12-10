export type PlatformId =
  | "gmail"
  | "slack"
  | "whatsapp"
  | "imessage"
  | "teams"
  | "telegram"
  | "discord"
  | "signal"
  | "linkedin"
  | "outlook"
  | "instagram"
  | "messenger";

export type ChapterId =
  | "inbox"
  | "identity"
  | "rules"
  | "approve"
  | "checks"
  | "promises";

export type RowId =
  | "crew"
  | "theo"
  | "marcus"
  | "dana"
  | "noor"
  | "lena"
  | "jonas"
  | "mia"
  | "rosa"
  | "priya-gmail"
  | "priya-slack"
  | "priya-whatsapp";

export type Focus = "all" | "list" | "panel";

export type PanelView =
  | "platforms"
  | "identity"
  | "rules"
  | "reply"
  | "checks"
  | "promises";

export type CheckId =
  | "contact-rules"
  | "confidence"
  | "operating-hours"
  | "rate-limit"
  | "content-safety";

export type CheckStatus = "waiting" | "passed" | "stopped";

export type RuleId = "mute" | "vip";

export type PointerTarget = "rest" | "approve" | "promise" | `row:${RowId}`;

export interface Chapter {
  readonly id: ChapterId;
  readonly title: string;
  readonly summary: string;
  readonly startMs: number;
  readonly endMs: number;
}

export interface InboxRow {
  readonly id: RowId;
  readonly platform: PlatformId;
  readonly sender: string;
  readonly preview: string;
  readonly identity: "own" | "matching" | "linked";
  readonly flagged: boolean;
  readonly muted: boolean;
  readonly outcome: "none" | "sent" | "stopped";
  readonly note: string | null;
  readonly groupCount: number | null;
}

export interface ChannelCount {
  readonly platform: PlatformId;
  readonly count: number;
}

export interface Identity {
  readonly platform: PlatformId;
  readonly handle: string;
}

export interface IdentityState {
  readonly name: string;
  readonly revealed: readonly Identity[];
  readonly merged: boolean;
  readonly contextShown: boolean;
}

export interface RuleState {
  readonly id: RuleId;
  readonly kind: string;
  readonly subject: string;
  readonly effect: string;
  readonly fired: boolean;
}

export interface PriorityItem {
  readonly rowId: RowId;
  readonly sender: string;
  readonly preview: string;
  readonly reason: string;
}

export interface ConversationState {
  readonly contact: string;
  readonly platform: PlatformId;
  readonly alsoOn: readonly PlatformId[];
  readonly incoming: string;
  readonly context: { readonly platform: PlatformId; readonly text: string } | null;
}

export interface CheckRow {
  readonly id: CheckId;
  readonly label: string;
  readonly detail: string | null;
  readonly status: CheckStatus;
}

export interface Commitment {
  readonly kind: "Promise";
  readonly who: string;
  readonly text: string;
  readonly due: string;
}

export interface ReplyState {
  readonly fullText: string;
  readonly text: string;
  readonly typing: boolean;
  readonly confidence: number;
  readonly checksPassed: boolean;
  readonly awaitingApproval: boolean;
  readonly sent: boolean;
  readonly sentVia: PlatformId | null;
  readonly promise: string;
  readonly promiseHighlighted: boolean;
}

export interface GuardState {
  readonly fullText: string;
  readonly text: string;
  readonly typing: boolean;
  readonly checks: readonly CheckRow[];
  readonly stoppedBy: CheckId | null;
  readonly stopReason: string | null;
}

export interface PointerState {
  readonly visible: boolean;
  readonly target: PointerTarget;
  readonly pressed: boolean;
  readonly pressKey: number;
}

export interface SimulationState {
  readonly elapsedMs: number;
  readonly chapterIndex: number;
  readonly chapterId: ChapterId;
  readonly chapterTitle: string;
  readonly chapterProgress: number;
  readonly focus: Focus;
  readonly agentStatus: string;
  readonly controlMode: "Semi-Auto";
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
  readonly reply: ReplyState;
  readonly guard: GuardState;
  readonly commitments: readonly Commitment[];
  readonly pointer: PointerState;
}
