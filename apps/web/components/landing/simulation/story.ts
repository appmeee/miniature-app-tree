import type {
  CheckId,
  Commitment,
  ConversationState,
  Identity,
  InboxRow,
  PlatformId,
  PriorityItem,
  RowId,
  RuleState,
} from "./types";

export const CHANNEL_ORDER: readonly PlatformId[] = [
  "whatsapp",
  "gmail",
  "slack",
  "imessage",
  "teams",
  "telegram",
  "discord",
  "signal",
  "linkedin",
  "outlook",
  "instagram",
  "messenger",
];

const row = (
  id: RowId,
  platform: PlatformId,
  sender: string,
  preview: string,
  groupCount: number | null = null,
): InboxRow => ({
  id,
  platform,
  sender,
  preview,
  identity: "own",
  flagged: false,
  muted: false,
  outcome: "none",
  note: null,
  groupCount,
});

export const ROWS: Readonly<Record<RowId, InboxRow>> = {
  crew: row("crew", "discord", "Climbing crew", "Sam: who's in for Saturday?", 9),
  theo: row("theo", "telegram", "Theo Park", "Photos from Sunday are up"),
  marcus: row("marcus", "outlook", "Marcus Bell", "Can we move our call to Thursday morning?"),
  noor: row("noor", "signal", "Noor Haddad", "Landed safe. Call you tomorrow."),
  jonas: row("jonas", "linkedin", "Jonas Weber", "Good to meet you at the meetup last week"),
  mia: row("mia", "instagram", "mia.trails", "haha that ridge looks unreal"),
  rosa: row("rosa", "messenger", "Rosa Alvarez", "Lunch on Sunday is at noon, bring the kids"),
  "priya-gmail": row(
    "priya-gmail",
    "gmail",
    "priya@example.com",
    "Could you share the deck before the review?",
  ),
  dana: row(
    "dana",
    "teams",
    "Dana Reyes",
    "Notes from the planning call are in the channel",
  ),
  "priya-slack": row(
    "priya-slack",
    "slack",
    "@priya.s",
    "Sent you an email about the deck",
  ),
  lena: row(
    "lena",
    "imessage",
    "Lena Ortiz",
    "The cabin is booked for June!",
  ),
  "priya-whatsapp": row(
    "priya-whatsapp",
    "whatsapp",
    "+1 555 0134",
    "No rush, Friday works.",
  ),
};

export const FOLLOW_UPS: Readonly<
  Partial<Record<RowId, Pick<InboxRow, "preview"> & Partial<Pick<InboxRow, "groupCount">>>>
> = {
  crew: { preview: "Ana: ok but who has the rope?", groupCount: 14 },
  dana: { preview: "Urgent: the venue moved to 4 PM. Can you confirm?" },
  lena: { preview: "Can you send the bank account details for the deposit?" },
};

export const CONTACT_NAME = "Priya Shah";

export const IDENTITIES: Readonly<Partial<Record<RowId, Identity>>> = {
  "priya-gmail": { platform: "gmail", handle: "priya@example.com" },
  "priya-slack": { platform: "slack", handle: "@priya.s" },
  "priya-whatsapp": { platform: "whatsapp", handle: "+1 555 0134" },
};

export const RULES: readonly RuleState[] = [
  {
    id: "mute",
    kind: "Mute",
    subject: "Climbing crew",
    effect: "Until 8:00 AM",
    fired: false,
  },
  {
    id: "vip",
    kind: "VIP",
    subject: "Dana Reyes",
    effect: "Always notify, never auto-reply",
    fired: false,
  },
];

export const MUTE_NOTE = "Muted until 8:00 AM";

export const PRIORITY_ITEMS: Readonly<Partial<Record<RowId, PriorityItem>>> = {
  dana: {
    rowId: "dana",
    sender: "Dana Reyes",
    preview: "Urgent: the venue moved to 4 PM. Can you confirm?",
    reason: "VIP · Urgent",
  },
};

export const CONVERSATIONS: Readonly<Partial<Record<RowId, ConversationState>>> = {
  "priya-whatsapp": {
    contact: CONTACT_NAME,
    platform: "whatsapp",
    alsoOn: ["gmail", "slack"],
    incoming: "No rush, Friday works.",
    context: {
      platform: "gmail",
      text: "Could you share the deck before the review?",
    },
  },
  lena: {
    contact: "Lena Ortiz",
    platform: "imessage",
    alsoOn: [],
    incoming: "Can you send the bank account details for the deposit?",
    context: null,
  },
};

export const REPLY_TEXT = "Happy to. I'll send the deck by Friday.";
export const REPLY_PROMISE = "I'll send the deck by Friday";
export const REPLY_CONFIDENCE = 92;
export const SENT_PREVIEW = `You: ${REPLY_TEXT}`;

export const GUARD_TEXT = "Sure! The bank account details are below.";

export const CHECKS: readonly {
  readonly id: CheckId;
  readonly label: string;
  readonly passed: string;
  readonly stopped: string;
}[] = [
  {
    id: "contact-rules",
    label: "Contact rules",
    passed: "No block on this contact",
    stopped: "Contact requires manual handling",
  },
  {
    id: "confidence",
    label: "Confidence",
    passed: "88%, above your 85%",
    stopped: "Below your threshold",
  },
  {
    id: "operating-hours",
    label: "Operating hours",
    passed: "Inside your hours",
    stopped: "Outside configured operating hours",
  },
  {
    id: "rate-limit",
    label: "Rate limit",
    passed: "Under your limits",
    stopped: "Hourly action limit reached",
  },
  {
    id: "content-safety",
    label: "Content safety",
    passed: "Nothing sensitive",
    stopped: "Bank account details",
  },
];

export const STOP_REASON = "Content contains potentially sensitive information";

export const COMMITMENT: Commitment = {
  kind: "Promise",
  who: "You",
  text: "Send Priya the deck",
  due: "by Friday",
};
