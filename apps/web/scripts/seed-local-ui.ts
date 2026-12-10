import bcrypt from "bcryptjs";
import { Pool } from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import {
  AgentAction,
  ApprovalStatus,
  ChannelType,
  ContactRole,
  ContactRuleType,
  ControlMode,
  DraftStatus,
  FeedbackType,
  MessageDirection,
  MuteType,
  Prisma,
  PrismaClient,
  ReminderType,
  ScheduleStatus,
} from "@prisma/client";
import { assertLocalSeedTarget } from "./seed-local-ui-guard";

const ACCOUNT_EMAIL = "e2e-ui-local@appmeee.com";
const ACCOUNT_PASSWORD = "local-ui-pass-2026";
const ACCOUNT_NAME = "Local UI";
const OWN_ADDRESS = "local-ui@example.com";
const PREFIX = "seedui-";
const HOUR = 3_600_000;
const DAY = 24 * HOUR;

interface Person {
  name: string;
  address: string;
}

const PEOPLE: readonly Person[] = [
  { name: "Avery Stone", address: "avery.stone@example.com" },
  { name: "Blake Rivera", address: "blake.rivera@example.com" },
  { name: "Casey Morgan", address: "casey.morgan@example.com" },
  { name: "Devon Park", address: "devon.park@example.com" },
  { name: "Emerson Hale", address: "emerson.hale@example.com" },
  { name: "Finley Cruz", address: "finley.cruz@example.com" },
  { name: "Gray Ellis", address: "gray.ellis@example.com" },
  { name: "Harper Quinn", address: "harper.quinn@example.com" },
  { name: "Indigo Lane", address: "indigo.lane@example.com" },
  { name: "Jordan Reed", address: "jordan.reed@example.com" },
  { name: "Kai Bennett", address: "kai.bennett@example.com" },
  { name: "Logan Shaw", address: "logan.shaw@example.com" },
];

const OWNER: Person = { name: ACCOUNT_NAME, address: OWN_ADDRESS };
const PROMO_SENDER: Person = {
  name: "Logan Shaw",
  address: "offers@promo.example.com",
};

type AttachmentSpec = {
  filename: string;
  mimeType: string;
  size: number;
};

interface ThreadSpec {
  subject: string;
  sender: Person;
  messageCount: number;
  lastMessageHoursAgo: number;
  opening: string;
  unread?: boolean;
  starred?: boolean;
  archived?: boolean;
  endsWithOwner?: boolean;
  labels?: string[];
  attachments?: AttachmentSpec[];
  category: "important" | "updates" | "social" | "promotions" | "forums";
  score: number;
  snoozedDays?: number;
  mutedDays?: number;
  tags?: string[];
}

const pdf = (filename: string, size: number): AttachmentSpec => ({
  filename,
  mimeType: "application/pdf",
  size,
});
const image = (filename: string, size: number): AttachmentSpec => ({
  filename,
  mimeType: "image/jpeg",
  size,
});

const LONG_SUBJECT =
  "Re: Fwd: Re: Updated proposal for the annual partnership agreement including revised pricing tiers, onboarding timeline, support commitments, data processing addendum and the signature page we discussed on the call last Tuesday afternoon";

const THREADS: readonly ThreadSpec[] = [
  {
    subject: "Q3 roadmap review: agenda and pre-reads",
    sender: PEOPLE[0],
    messageCount: 3,
    lastMessageHoursAgo: 2,
    opening:
      "Sharing the agenda for Thursday. Please skim the roadmap draft before we meet so we can spend the time on trade-offs.",
    unread: true,
    starred: true,
    labels: ["Work"],
    attachments: [pdf("roadmap-draft.pdf", 482_113)],
    category: "important",
    score: 92,
    tags: ["work", "action-required"],
  },
  {
    subject: "Lunch on Thursday?",
    sender: PEOPLE[1],
    messageCount: 1,
    lastMessageHoursAgo: 1,
    opening:
      "Are you free around noon on Thursday? There is a new place two blocks from the office I have been meaning to try.",
    unread: true,
    labels: ["Personal"],
    category: "social",
    score: 40,
  },
  {
    subject: "Invoice 4821 is ready",
    sender: PEOPLE[2],
    messageCount: 1,
    lastMessageHoursAgo: 20,
    opening:
      "Attached is invoice 4821 for the March engagement. Payment terms are net 30. Let me know if anything needs to change.",
    labels: ["Finance"],
    attachments: [pdf("invoice-4821.pdf", 96_204)],
    category: "important",
    score: 70,
    tags: ["finance"],
  },
  {
    subject: LONG_SUBJECT,
    sender: PEOPLE[3],
    messageCount: 4,
    lastMessageHoursAgo: 30,
    opening:
      "Following up with the revised pricing tiers and the onboarding timeline. The data processing addendum is attached for legal to review.",
    labels: ["Work"],
    attachments: [pdf("partnership-agreement-v4.pdf", 1_204_552)],
    category: "important",
    score: 78,
  },
  {
    subject: "Your flight to Lisbon is confirmed",
    sender: PEOPLE[4],
    messageCount: 1,
    lastMessageHoursAgo: 52,
    opening:
      "Your booking is confirmed. Departure is on the 14th at 09:40. Your boarding pass is attached.",
    starred: true,
    labels: ["Travel"],
    attachments: [pdf("boarding-pass.pdf", 58_330)],
    category: "updates",
    score: 55,
  },
  {
    subject: "Weekly digest: 12 things worth reading",
    sender: PEOPLE[5],
    messageCount: 1,
    lastMessageHoursAgo: 5,
    opening:
      "This week: a long read on small teams, three new open source tools, and a short piece on writing better status updates.",
    unread: true,
    labels: ["Newsletters"],
    category: "promotions",
    score: 15,
  },
  {
    subject: "Design feedback on the onboarding flow",
    sender: PEOPLE[6],
    messageCount: 5,
    lastMessageHoursAgo: 3,
    opening:
      "I went through the new onboarding screens and wrote up notes. The spacing on step two feels tight and the call to action could be clearer.",
    unread: true,
    labels: ["Work"],
    attachments: [
      image("onboarding-step-2.jpg", 214_880),
      image("onboarding-step-3.jpg", 198_410),
    ],
    category: "important",
    score: 84,
    tags: ["work", "design"],
  },
  {
    subject: "Can you review my pull request?",
    sender: PEOPLE[7],
    messageCount: 1,
    lastMessageHoursAgo: 7,
    opening:
      "The change is small but touches the export path. A second pair of eyes would help before I merge it.",
    unread: true,
    labels: ["Work", "Follow up"],
    category: "important",
    score: 81,
    tags: ["work", "urgent"],
  },
  {
    subject: "Welcome to the team",
    sender: PEOPLE[8],
    messageCount: 1,
    lastMessageHoursAgo: 96,
    opening:
      "Glad to have you on board. Your first week is mostly meeting people, and there is a short reading list in the shared folder.",
    labels: ["Work"],
    category: "updates",
    score: 45,
  },
  {
    subject: "Expense report approved",
    sender: PEOPLE[9],
    messageCount: 1,
    lastMessageHoursAgo: 120,
    opening:
      "Your expense report for the March trip has been approved and will be paid with the next cycle.",
    labels: ["Finance"],
    category: "updates",
    score: 35,
  },
  {
    subject: "Photos from the weekend",
    sender: PEOPLE[10],
    messageCount: 1,
    lastMessageHoursAgo: 9,
    opening:
      "Finally sorted the photos from the hike. A few of the summit came out really well.",
    unread: true,
    starred: true,
    labels: ["Personal"],
    attachments: [
      image("summit-1.jpg", 2_204_110),
      image("summit-2.jpg", 1_998_730),
      image("trailhead.jpg", 1_540_220),
    ],
    category: "social",
    score: 30,
  },
  {
    subject: "Standup notes for Monday",
    sender: PEOPLE[11],
    messageCount: 1,
    lastMessageHoursAgo: 28,
    opening:
      "Notes from standup: the export fix is in review, the onboarding copy is final, and the demo moved to Friday.",
    labels: ["Work"],
    category: "updates",
    score: 50,
  },
  {
    subject: "Quick question about the contract",
    sender: PEOPLE[0],
    messageCount: 2,
    lastMessageHoursAgo: 14,
    opening:
      "Does clause 7 cover the renewal window, or is that handled in the order form? Trying to get the dates straight.",
    labels: ["Follow up"],
    category: "important",
    score: 66,
    snoozedDays: 2,
  },
  {
    subject: "Sale ends tonight: 40% off everything",
    sender: PROMO_SENDER,
    messageCount: 1,
    lastMessageHoursAgo: 6,
    opening:
      "Last chance to save. Use the code at checkout before midnight to get 40% off your order.",
    labels: ["Newsletters"],
    category: "promotions",
    score: 5,
    mutedDays: 30,
  },
  {
    subject: "Reminder: dentist appointment tomorrow",
    sender: PEOPLE[2],
    messageCount: 1,
    lastMessageHoursAgo: 11,
    opening:
      "This is a reminder of your appointment tomorrow at 10:15. Please arrive ten minutes early.",
    unread: true,
    labels: ["Personal"],
    category: "updates",
    score: 60,
  },
  {
    subject: "Verify your new device",
    sender: PEOPLE[3],
    messageCount: 1,
    lastMessageHoursAgo: 40,
    opening:
      "We noticed a sign-in from a new device. If this was you, no action is needed.",
    category: "updates",
    score: 58,
  },
  {
    subject: "Meeting notes: customer interview 7",
    sender: PEOPLE[3],
    messageCount: 2,
    lastMessageHoursAgo: 72,
    opening:
      "Notes attached. The main theme was how long it takes to find an old thread; they would pay for faster search.",
    labels: ["Work"],
    attachments: [
      {
        filename: "interview-7-notes.docx",
        mimeType:
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        size: 40_221,
      },
    ],
    category: "important",
    score: 62,
  },
  {
    subject: "Re: Budget for next quarter",
    sender: PEOPLE[4],
    messageCount: 3,
    lastMessageHoursAgo: 4,
    opening:
      "I pulled the numbers together. Headcount is flat, tooling goes up about eight percent, and travel is the open question.",
    unread: true,
    starred: true,
    labels: ["Finance", "Work"],
    category: "important",
    score: 88,
    tags: ["finance", "action-required"],
  },
  {
    subject: "Invitation: Team offsite planning",
    sender: PEOPLE[5],
    messageCount: 1,
    lastMessageHoursAgo: 18,
    opening:
      "We are planning the offsite for May. Could you add your availability to the shared sheet by the end of the week?",
    unread: true,
    labels: ["Work", "Travel"],
    category: "forums",
    score: 52,
  },
  {
    subject: "Thanks!",
    sender: PEOPLE[6],
    messageCount: 1,
    lastMessageHoursAgo: 160,
    opening: "Thanks for the quick turnaround on this. It made a real difference.",
    category: "social",
    score: 20,
  },
  {
    subject: "Draft proposal for your review",
    sender: PEOPLE[7],
    messageCount: 2,
    lastMessageHoursAgo: 22,
    opening:
      "Here is the first draft of the proposal. I kept the scope narrow on purpose; tell me if it is too thin.",
    endsWithOwner: true,
    labels: ["Follow up"],
    attachments: [pdf("proposal-draft.pdf", 355_902)],
    category: "important",
    score: 64,
  },
  {
    subject: "Your order has shipped",
    sender: PEOPLE[8],
    messageCount: 1,
    lastMessageHoursAgo: 80,
    opening:
      "Good news: your order is on its way and should arrive within three to five business days. The receipt is attached.",
    attachments: [pdf("receipt-20931.pdf", 31_040)],
    category: "updates",
    score: 25,
  },
  {
    subject: "Reading list for the weekend",
    sender: PEOPLE[9],
    messageCount: 1,
    lastMessageHoursAgo: 12,
    opening:
      "Five pieces I kept coming back to this week, from product strategy to a surprisingly good essay on queues.",
    unread: true,
    labels: ["Newsletters"],
    category: "promotions",
    score: 12,
  },
  {
    subject: "Bug report: export fails on large files",
    sender: PEOPLE[10],
    messageCount: 6,
    lastMessageHoursAgo: 26,
    opening:
      "Exporting a mailbox over two gigabytes fails with a timeout. I can reproduce it every time with the sample archive.",
    labels: ["Work"],
    category: "important",
    score: 76,
    tags: ["work", "bug"],
  },
  {
    subject: "Happy birthday!",
    sender: PEOPLE[11],
    messageCount: 1,
    lastMessageHoursAgo: 200,
    opening: "Wishing you a great day. Dinner is on me next time we are in town.",
    starred: true,
    labels: ["Personal"],
    category: "social",
    score: 18,
  },
  {
    subject: "Old: conference registration",
    sender: PEOPLE[0],
    messageCount: 1,
    lastMessageHoursAgo: 500,
    opening:
      "Your registration is complete. Keep this email for your records.",
    archived: true,
    category: "updates",
    score: 10,
  },
];

const FOLLOW_UPS: readonly string[] = [
  "Thanks, that helps. I will take another look this afternoon and come back with questions.",
  "Agreed on the approach. Can we lock the details before the end of the day?",
  "One more thing: could you share the latest numbers so we are working from the same page?",
  "Looks good to me. I added a couple of comments inline.",
  "Sorry for the delay. Here is the update you asked for.",
  "Perfect, I will send the final version tomorrow morning.",
];

const OWNER_REPLIES: readonly string[] = [
  "Thanks for sending this over. I will review it today and reply with my notes.",
  "That works for me. Let me check a few details and confirm.",
  "Appreciate the quick response. I will follow up shortly.",
];

const LABELS: readonly { name: string; color: string }[] = [
  { name: "Work", color: "#3b82f6" },
  { name: "Personal", color: "#10b981" },
  { name: "Finance", color: "#f59e0b" },
  { name: "Travel", color: "#8b5cf6" },
  { name: "Follow up", color: "#ef4444" },
  { name: "Newsletters", color: "#64748b" },
];

const seedId = (kind: string, index: number | string): string =>
  `${PREFIX}${kind}-${index}`;

const hoursAgo = (now: number, hours: number): Date =>
  new Date(now - hours * HOUR);

const formatAddress = (person: Person): string =>
  `${person.name} <${person.address}>`;

const toHtml = (paragraphs: readonly string[]): string =>
  `<div>${paragraphs.map((paragraph) => `<p>${paragraph}</p>`).join("")}</div>`;

const toText = (paragraphs: readonly string[]): string =>
  paragraphs.join("\n\n");

interface BuiltMessage {
  id: string;
  data: Prisma.MessageCreateManyInput;
  isOwner: boolean;
}

interface BuiltThread {
  conversationId: string;
  conversation: Prisma.ConversationCreateManyInput;
  messages: BuiltMessage[];
  senderAddress: string;
  labelNames: string[];
}

function buildMessages(
  spec: ThreadSpec,
  index: number,
  userId: string,
  channelId: string,
  conversationId: string,
  now: number,
): BuiltMessage[] {
  const lastIsOwner = spec.endsWithOwner === true;
  return Array.from({ length: spec.messageCount }, (_, position) => {
    const fromEnd = spec.messageCount - 1 - position;
    const isOwner = lastIsOwner ? fromEnd % 2 === 0 : fromEnd % 2 === 1;
    const author = isOwner ? OWNER : spec.sender;
    const recipient = isOwner ? spec.sender : OWNER;
    const text =
      position === 0
        ? spec.opening
        : isOwner
          ? OWNER_REPLIES[position % OWNER_REPLIES.length]
          : FOLLOW_UPS[position % FOLLOW_UPS.length];
    const paragraphs =
      position === 0
        ? [
            `Hi ${recipient.name.split(" ")[0]},`,
            text,
            "Let me know what you think.",
            `${author.name.split(" ")[0]}`,
          ]
        : [text, `${author.name.split(" ")[0]}`];
    const isLast = fromEnd === 0;
    const sentAt = hoursAgo(
      now,
      spec.lastMessageHoursAgo + fromEnd * 5,
    );
    const attachments =
      !isOwner && isLast && spec.attachments
        ? spec.attachments
        : spec.endsWithOwner && position === 0 && spec.attachments
          ? spec.attachments
          : undefined;
    const messageIsUnread = spec.unread === true && !isOwner && isLast;
    const messageId = seedId("message", `${index}-${position}`);
    return {
      id: messageId,
      isOwner,
      data: {
        id: messageId,
        userId,
        channelId,
        conversationId,
        externalId: seedId("gmail-message", `${index}-${position}`),
        from: formatAddress(author),
        content: toText(paragraphs),
        htmlContent: toHtml(paragraphs),
        attachments,
        direction: isOwner
          ? MessageDirection.OUTBOUND
          : MessageDirection.INBOUND,
        isRead: !messageIsUnread,
        platformIsRead: !messageIsUnread,
        sentAt,
        metadata: {
          to: [recipient.address],
          cc: position === 0 && index % 4 === 0 ? [PEOPLE[11].address] : [],
        },
        aiProcessedAt: hoursAgo(now, 1),
        aiPriorityResult: JSON.stringify({
          priority: spec.score >= 75 ? 1 : spec.score >= 50 ? 2 : 3,
          score: spec.score,
          reason: "Sample data",
        }),
        aiCategory: spec.category,
        aiTags: spec.tags ?? [],
      },
    };
  });
}

function buildThread(
  spec: ThreadSpec,
  index: number,
  userId: string,
  channelId: string,
  now: number,
): BuiltThread {
  const conversationId = seedId("conversation", index);
  const messages = buildMessages(
    spec,
    index,
    userId,
    channelId,
    conversationId,
    now,
  );
  const lastSentAt = hoursAgo(now, spec.lastMessageHoursAgo);
  const hasUnread = messages.some((message) => message.data.isRead === false);
  const muted = spec.mutedDays !== undefined;
  const snoozed = spec.snoozedDays !== undefined;
  return {
    conversationId,
    senderAddress: spec.sender.address,
    labelNames: spec.labels ?? [],
    messages,
    conversation: {
      id: conversationId,
      userId,
      channelId,
      externalId: seedId("gmail-thread", index),
      title: spec.subject,
      lastMessageAt: lastSentAt,
      isArchived: spec.archived === true,
      isStarred: spec.starred === true,
      isRead: !hasUnread,
      metadata: {
        to: [OWN_ADDRESS],
        cc: index % 4 === 0 ? [PEOPLE[11].address] : [],
      },
      lastAiSummaryAt: hoursAgo(now, 1),
      snoozedUntil: snoozed
        ? new Date(now + (spec.snoozedDays ?? 0) * DAY)
        : undefined,
      snoozedAt: snoozed ? hoursAgo(now, 1) : undefined,
      reminderType: snoozed ? ReminderType.REGARDLESS : undefined,
      mutedUntil: muted ? new Date(now + (spec.mutedDays ?? 0) * DAY) : undefined,
      mutedType: muted ? MuteType.THREAD : undefined,
      mutedAt: muted ? hoursAgo(now, 2) : undefined,
    },
  };
}

type Tables = Readonly<Record<string, () => Promise<number>>>;

const startsWithPrefix = { id: { startsWith: PREFIX } } as const;

function countTables(prisma: PrismaClient): Tables {
  return {
    channel: () => prisma.channel.count({ where: startsWithPrefix }),
    conversation: () => prisma.conversation.count({ where: startsWithPrefix }),
    message: () => prisma.message.count({ where: startsWithPrefix }),
    contact: () => prisma.contact.count({ where: startsWithPrefix }),
    conversationContact: () =>
      prisma.conversationContact.count({
        where: { conversationId: { startsWith: PREFIX } },
      }),
    label: () => prisma.label.count({ where: startsWithPrefix }),
    conversationLabel: () =>
      prisma.conversationLabel.count({
        where: { conversationId: { startsWith: PREFIX } },
      }),
    snippet: () => prisma.snippet.count({ where: startsWithPrefix }),
    emailTemplate: () => prisma.emailTemplate.count({ where: startsWithPrefix }),
    emailSignature: () =>
      prisma.emailSignature.count({ where: startsWithPrefix }),
    splitInboxSection: () =>
      prisma.splitInboxSection.count({ where: startsWithPrefix }),
    autoReminder: () => prisma.autoReminder.count({ where: startsWithPrefix }),
    scheduledMessage: () =>
      prisma.scheduledMessage.count({ where: startsWithPrefix }),
    sharedDraft: () => prisma.sharedDraft.count({ where: startsWithPrefix }),
    draftComment: () => prisma.draftComment.count({ where: startsWithPrefix }),
    mutedSender: () => prisma.mutedSender.count({ where: startsWithPrefix }),
    emailTracking: () =>
      prisma.emailTracking.count({ where: startsWithPrefix }),
    emailOpen: () => prisma.emailOpen.count({ where: startsWithPrefix }),
    agentSettings: () => prisma.agentSettings.count(),
    agentFeatureSettings: () =>
      prisma.agentFeatureSettings.count({ where: startsWithPrefix }),
    agentPlatformSettings: () =>
      prisma.agentPlatformSettings.count({ where: startsWithPrefix }),
    agentContactRule: () =>
      prisma.agentContactRule.count({ where: startsWithPrefix }),
    agentPendingAction: () =>
      prisma.agentPendingAction.count({ where: startsWithPrefix }),
    agentActionHistory: () =>
      prisma.agentActionHistory.count({ where: startsWithPrefix }),
    agentLearningData: () =>
      prisma.agentLearningData.count({ where: startsWithPrefix }),
    userPreferences: () => prisma.userPreferences.count(),
  };
}

async function reportCounts(prisma: PrismaClient): Promise<number> {
  const tables = countTables(prisma);
  let total = 0;
  for (const [name, count] of Object.entries(tables)) {
    const rows = await count();
    total += rows;
    console.log(`${name.padEnd(24)} ${rows}`);
  }
  console.log(`${"TOTAL".padEnd(24)} ${total}`);
  return total;
}

async function removeSeededRows(
  prisma: PrismaClient,
  userId: string,
): Promise<void> {
  const agent = await prisma.agentSettings.findUnique({
    where: { userId },
    select: { id: true },
  });
  await prisma.$transaction([
    prisma.emailOpen.deleteMany({ where: startsWithPrefix }),
    prisma.emailTracking.deleteMany({ where: startsWithPrefix }),
    prisma.draftComment.deleteMany({ where: startsWithPrefix }),
    prisma.sharedDraft.deleteMany({ where: startsWithPrefix }),
    prisma.scheduledMessage.deleteMany({ where: startsWithPrefix }),
    prisma.autoReminder.deleteMany({ where: startsWithPrefix }),
    prisma.mutedSender.deleteMany({ where: startsWithPrefix }),
    prisma.snippet.deleteMany({ where: startsWithPrefix }),
    prisma.emailTemplate.deleteMany({ where: startsWithPrefix }),
    prisma.emailSignature.deleteMany({ where: startsWithPrefix }),
    prisma.splitInboxSection.deleteMany({ where: startsWithPrefix }),
    prisma.label.deleteMany({ where: startsWithPrefix }),
    prisma.agentContactRule.deleteMany({ where: startsWithPrefix }),
    prisma.contact.deleteMany({ where: startsWithPrefix }),
    prisma.channel.deleteMany({ where: startsWithPrefix }),
    ...(agent
      ? [
          prisma.agentPendingAction.deleteMany({ where: startsWithPrefix }),
          prisma.agentActionHistory.deleteMany({ where: startsWithPrefix }),
          prisma.agentLearningData.deleteMany({ where: startsWithPrefix }),
          prisma.agentFeatureSettings.deleteMany({ where: startsWithPrefix }),
          prisma.agentPlatformSettings.deleteMany({ where: startsWithPrefix }),
        ]
      : []),
  ]);
}

async function ensureAccount(prisma: PrismaClient): Promise<string> {
  const existing = await prisma.user.findUnique({
    where: { email: ACCOUNT_EMAIL },
    select: { id: true },
  });
  if (existing) return existing.id;
  const password = await bcrypt.hash(ACCOUNT_PASSWORD, 10);
  const created = await prisma.user.create({
    data: { email: ACCOUNT_EMAIL, name: ACCOUNT_NAME, password },
    select: { id: true },
  });
  return created.id;
}

interface ContactSeed {
  name: string;
  email: string | null;
  platforms: string[];
  phone?: string;
}

const NON_EMAIL_CONTACTS: readonly ContactSeed[] = [
  { name: "Avery Stone", email: null, platforms: ["SLACK"] },
  { name: "Harper Quinn", email: null, platforms: ["SLACK"] },
  { name: "Jordan Reed", email: null, platforms: ["DISCORD"] },
  { name: "Kai Bennett", email: null, platforms: ["DISCORD"] },
  {
    name: "Casey Morgan (iMessage)",
    email: null,
    platforms: ["IMESSAGE"],
    phone: "+15555550101",
  },
  {
    name: "Blake Rivera",
    email: null,
    platforms: ["WHATSAPP"],
    phone: "+15555550102",
  },
  { name: "Weekend Hike Group Chat", email: null, platforms: ["WHATSAPP"] },
];

async function seedMailbox(
  prisma: PrismaClient,
  userId: string,
  now: number,
): Promise<{ firstConversationId: string; messageIds: string[] }> {
  const channelId = seedId("channel", "gmail");
  await prisma.channel.create({
    data: {
      id: channelId,
      userId,
      type: ChannelType.GMAIL,
      name: "Gmail",
      accountId: OWN_ADDRESS,
      isActive: true,
      lastSyncAt: hoursAgo(now, 0.5),
    },
  });

  const threads = THREADS.map((spec, index) =>
    buildThread(spec, index, userId, channelId, now),
  );
  await prisma.conversation.createMany({
    data: threads.map((thread) => thread.conversation),
  });
  await prisma.message.createMany({
    data: threads.flatMap((thread) =>
      thread.messages.map((message) => message.data),
    ),
  });

  await prisma.label.createMany({
    data: LABELS.map((label, index) => ({
      id: seedId("label", index),
      userId,
      name: label.name,
      color: label.color,
    })),
  });
  const labelIdByName = new Map(
    LABELS.map((label, index) => [label.name, seedId("label", index)]),
  );
  const conversationLabels = threads.flatMap((thread) =>
    thread.labelNames.flatMap((name) => {
      const labelId = labelIdByName.get(name);
      return labelId
        ? [{ conversationId: thread.conversationId, labelId }]
        : [];
    }),
  );
  await prisma.conversationLabel.createMany({ data: conversationLabels });

  const contactEntries: ContactSeed[] = [
    ...PEOPLE.map((person) => ({
      name: person.name,
      email: person.address,
      platforms: ["GMAIL"],
    })),
    ...NON_EMAIL_CONTACTS,
  ];
  await prisma.contact.createMany({
    data: contactEntries.map((contact, index) => ({
      id: seedId("contact", index),
      userId,
      name: contact.name,
      email: contact.email,
      metadata: {
        platforms: contact.platforms,
        ...(contact.phone ? { phone: contact.phone } : {}),
      },
    })),
  });
  const contactIdByAddress = new Map(
    PEOPLE.map((person, index) => [person.address, seedId("contact", index)]),
  );
  await prisma.conversationContact.createMany({
    data: threads.flatMap((thread) => {
      const contactId = contactIdByAddress.get(thread.senderAddress);
      return contactId
        ? [
            {
              conversationId: thread.conversationId,
              contactId,
              role: ContactRole.SENDER,
            },
          ]
        : [];
    }),
  });

  return {
    firstConversationId: threads[0].conversationId,
    messageIds: threads.flatMap((thread) =>
      thread.messages.map((message) => message.id),
    ),
  };
}

async function seedProductivity(
  prisma: PrismaClient,
  userId: string,
  channelId: string,
  now: number,
): Promise<void> {
  await prisma.snippet.createMany({
    data: [
      {
        name: "Follow up",
        shortcut: "followup",
        category: "Work",
        content:
          "Hi {name},\n\nJust following up on my earlier note. Do you have a moment this week to talk it through?\n\nThanks,",
        usageCount: 14,
      },
      {
        name: "Meeting thanks",
        shortcut: "thanks",
        category: "Work",
        content:
          "Thanks for your time today, {name}. I will send the summary and next steps shortly.",
        usageCount: 9,
      },
      {
        name: "Out of office",
        shortcut: "ooo",
        category: "Personal",
        content:
          "I am out of the office until {date} with limited access to email. I will reply when I am back.",
        usageCount: 3,
      },
      {
        name: "Intro",
        shortcut: "intro",
        category: "Work",
        content:
          "Hi {name}, I would like to introduce you to a colleague who can help with this.",
        usageCount: 6,
      },
      {
        name: "Reschedule",
        shortcut: "resched",
        category: "Work",
        content:
          "Something has come up. Could we move our meeting to {date}? Sorry for the short notice.",
        usageCount: 2,
      },
    ].map((snippet, index) => ({
      ...snippet,
      id: seedId("snippet", index),
      userId,
    })),
  });

  await prisma.emailTemplate.createMany({
    data: [
      {
        name: "Project kickoff",
        subject: "Kickoff for {project}",
        body: "Hi {name},\n\nWe are kicking off {project} on {date}. Attached is the plan and the owners for each step.\n\nBest,",
        variables: ["name", "project", "date"],
        category: "Work",
        usageCount: 5,
      },
      {
        name: "Invoice reminder",
        subject: "Friendly reminder: invoice {number}",
        body: "Hi {name},\n\nA quick reminder that invoice {number} is due on {date}. Let me know if you need anything from my side.\n\nThanks,",
        variables: ["name", "number", "date"],
        category: "Finance",
        usageCount: 8,
      },
      {
        name: "Thank you",
        subject: "Thank you, {name}",
        body: "Hi {name},\n\nThank you for the help with {project}. It made a real difference.\n\nBest,",
        variables: ["name", "project"],
        category: "Personal",
        usageCount: 11,
      },
      {
        name: "Weekly update",
        subject: "Weekly update: {project}",
        body: "Hi team,\n\nThis week on {project}: progress, blockers and next steps are below.\n\nBest,",
        variables: ["project"],
        category: "Work",
        usageCount: 17,
      },
    ].map((template, index) => ({
      ...template,
      id: seedId("template", index),
      userId,
    })),
  });

  await prisma.emailSignature.createMany({
    data: [
      {
        name: "Default",
        content: "<p>Local UI<br/>Product lead<br/>local-ui@example.com</p>",
        isDefault: true,
      },
      {
        name: "Short",
        content: "<p>Local UI</p>",
        isDefault: false,
      },
    ].map((signature, index) => ({
      ...signature,
      id: seedId("signature", index),
      userId,
    })),
  });

  await prisma.splitInboxSection.createMany({
    data: [
      {
        name: "Unread",
        icon: "mail",
        color: "#3b82f6",
        rules: [{ field: "isUnread", operator: "equals", value: true }],
      },
      {
        name: "Starred",
        icon: "star",
        color: "#f59e0b",
        rules: [{ field: "starred", operator: "equals", value: true }],
      },
      {
        name: "Newsletters",
        icon: "newspaper",
        color: "#64748b",
        rules: [{ field: "label", operator: "equals", value: "Newsletters" }],
      },
    ].map((section, index) => ({
      ...section,
      id: seedId("section", index),
      userId,
      order: index,
    })),
  });

  await prisma.mutedSender.create({
    data: {
      id: seedId("muted-sender", 0),
      userId,
      senderEmail: PROMO_SENDER.address,
      senderPlatform: "gmail",
      reason: "Promotional mail",
    },
  });

  await prisma.scheduledMessage.createMany({
    data: [
      {
        to: [PEOPLE[0].address],
        subject: "Notes from today's review",
        body: "Hi Avery,\n\nSummary of today's review is below. Let me know if I missed anything.",
        scheduledAt: new Date(now + 20 * HOUR),
      },
      {
        to: [PEOPLE[4].address],
        cc: [PEOPLE[2].address],
        subject: "Budget follow-up",
        body: "Hi Emerson,\n\nHere are the revised numbers for next quarter.",
        scheduledAt: new Date(now + 3 * DAY),
      },
    ].map((message, index) => ({
      ...message,
      id: seedId("scheduled", index),
      userId,
      channelId,
      status: ScheduleStatus.PENDING,
      timezone: "America/Chicago",
    })),
  });

  await prisma.sharedDraft.createMany({
    data: [
      {
        id: seedId("shared-draft", 0),
        userId,
        channelId,
        to: [PEOPLE[3].address],
        cc: [],
        subject: "Revised timeline for the partnership",
        body: "Hi Devon,\n\nHere is a revised timeline for onboarding. I moved the data review earlier.\n",
        reviewers: [],
        status: DraftStatus.DRAFT,
      },
      {
        id: seedId("shared-draft", 1),
        userId,
        channelId,
        to: [PEOPLE[7].address],
        cc: [PEOPLE[6].address],
        subject: "Thoughts on the proposal",
        body: "Hi Harper,\n\nThanks for the draft. A few notes on scope and pricing follow.\n",
        reviewers: [],
        status: DraftStatus.REVIEWING,
      },
    ],
  });
  await prisma.draftComment.create({
    data: {
      id: seedId("draft-comment", 0),
      sharedDraftId: seedId("shared-draft", 1),
      userId,
      content: "Consider shortening the second paragraph.",
      lineNumber: 4,
    },
  });
}

async function seedAutomation(
  prisma: PrismaClient,
  userId: string,
  messageIds: readonly string[],
  now: number,
): Promise<void> {
  const reminders = [0, 3, 12].map((threadIndex, order) => ({
    id: seedId("reminder", order),
    userId,
    conversationId: seedId("conversation", threadIndex),
    messageId: seedId("message", `${threadIndex}-0`),
    remindAt: new Date(now + (order + 1) * DAY),
  }));
  await prisma.autoReminder.createMany({ data: reminders });

  const tracked = messageIds
    .filter((id) => id.endsWith("-1") || id.endsWith("-3"))
    .slice(0, 4);
  await prisma.emailTracking.createMany({
    data: tracked.map((messageId, index) => ({
      id: seedId("tracking", index),
      messageId,
      trackingId: seedId("tracking-pixel", index),
      openCount: index + 1,
      firstOpenAt: hoursAgo(now, 20 - index),
      lastOpenAt: hoursAgo(now, 2 + index),
    })),
  });
  await prisma.emailOpen.createMany({
    data: tracked.map((messageId, index) => ({
      id: seedId("open", index),
      messageId,
      trackingId: seedId("tracking-pixel", index),
      openedAt: hoursAgo(now, 2 + index),
      device: index % 2 === 0 ? "desktop" : "mobile",
      country: "US",
      region: "Illinois",
    })),
  });

  const settings = await prisma.agentSettings.upsert({
    where: { userId },
    create: {
      id: seedId("agent-settings", 0),
      userId,
      controlMode: ControlMode.SEMI_AUTO,
      operatingDays: [1, 2, 3, 4, 5],
    },
    update: { controlMode: ControlMode.SEMI_AUTO },
    select: { id: true },
  });
  const agentSettingsId = settings.id;

  const enabledActions: ReadonlySet<AgentAction> = new Set([
    AgentAction.AUTO_PRIORITIZE,
    AgentAction.AUTO_SUMMARIZE,
    AgentAction.AUTO_LABEL,
    AgentAction.AUTO_DRAFT,
    AgentAction.AUTO_REMINDER,
  ]);
  await prisma.agentFeatureSettings.createMany({
    data: Object.values(AgentAction).map((action, index) => ({
      id: seedId("agent-feature", index),
      agentSettingsId,
      action,
      enabled: enabledActions.has(action),
      requiresApproval: action !== AgentAction.AUTO_LABEL,
    })),
  });
  await prisma.agentPlatformSettings.create({
    data: {
      id: seedId("agent-platform", 0),
      agentSettingsId,
      platform: ChannelType.GMAIL,
      enabled: true,
    },
  });
  await prisma.agentContactRule.createMany({
    data: [
      {
        contactId: seedId("contact", 0),
        ruleType: ContactRuleType.VIP,
        contextNotes: "Manager. Always surface their mail first.",
      },
      {
        emailPattern: "*@promo.example.com",
        ruleType: ContactRuleType.BLOCKED,
        contextNotes: "Promotional senders.",
      },
      {
        contactId: seedId("contact", 4),
        ruleType: ContactRuleType.ALWAYS_MANUAL,
        contextNotes: "Finance. Reply by hand.",
      },
    ].map((rule, index) => ({
      ...rule,
      id: seedId("agent-rule", index),
      agentSettingsId,
    })),
  });

  const pendingSpecs: readonly {
    thread: number;
    action: AgentAction;
    content: string | null;
    reasoning: string;
    confidence: number;
    platform: ChannelType;
  }[] = [
    {
      thread: 0,
      action: AgentAction.AUTO_REPLY,
      content:
        "Thanks Avery. I have read the roadmap draft and will bring two questions about sequencing to Thursday.",
      reasoning: "A direct request with a clear deadline from a VIP contact.",
      confidence: 0.91,
      platform: ChannelType.GMAIL,
    },
    {
      thread: 7,
      action: AgentAction.AUTO_REMINDER,
      content: "Review the pull request before end of day.",
      reasoning: "The sender is waiting on a review before merging.",
      confidence: 0.88,
      platform: ChannelType.GMAIL,
    },
    {
      thread: 13,
      action: AgentAction.AUTO_ARCHIVE,
      content: null,
      reasoning: "Promotional mail from a muted sender.",
      confidence: 0.97,
      platform: ChannelType.GMAIL,
    },
    {
      thread: 17,
      action: AgentAction.AUTO_DRAFT,
      content:
        "Hi Emerson,\n\nThanks for pulling the numbers together. Can we discuss the travel line item on Friday?",
      reasoning: "The thread asks a question about travel that needs an answer.",
      confidence: 0.84,
      platform: ChannelType.GMAIL,
    },
  ];
  await prisma.agentPendingAction.createMany({
    data: pendingSpecs.map((pending, index) => ({
      id: seedId("agent-pending", index),
      agentSettingsId,
      action: pending.action,
      status: ApprovalStatus.PENDING,
      proposedContent: pending.content,
      reasoning: pending.reasoning,
      confidence: pending.confidence,
      expiresAt: new Date(now + 2 * DAY),
      createdAt: hoursAgo(now, 1 + index),
      conversationId: seedId("conversation", pending.thread),
      messageId: seedId("message", `${pending.thread}-0`),
      platform: pending.platform,
    })),
  });

  const historyActions: readonly AgentAction[] = [
    AgentAction.AUTO_PRIORITIZE,
    AgentAction.AUTO_LABEL,
    AgentAction.AUTO_SUMMARIZE,
    AgentAction.AUTO_REPLY,
    AgentAction.AUTO_ARCHIVE,
    AgentAction.AUTO_DRAFT,
  ];
  const historyStatuses: readonly ApprovalStatus[] = [
    ApprovalStatus.AUTO,
    ApprovalStatus.APPROVED,
    ApprovalStatus.REJECTED,
    ApprovalStatus.AUTO,
    ApprovalStatus.APPROVED,
    ApprovalStatus.EXPIRED,
  ];
  await prisma.agentActionHistory.createMany({
    data: Array.from({ length: 14 }, (_, index) => {
      const status = historyStatuses[index % historyStatuses.length];
      const executed =
        status === ApprovalStatus.AUTO || status === ApprovalStatus.APPROVED;
      const proposedAt = hoursAgo(now, 2 + index * 6);
      return {
        id: seedId("agent-history", index),
        agentSettingsId,
        action: historyActions[index % historyActions.length],
        status,
        proposedContent: "Sample proposed content for this action.",
        executedContent: executed
          ? "Sample proposed content for this action."
          : null,
        reasoning: "Matched an earlier pattern in this mailbox.",
        confidence: 0.7 + ((index * 7) % 30) / 100,
        wasModified: index % 5 === 0 && executed,
        proposedAt,
        executedAt: executed ? new Date(proposedAt.getTime() + 60_000) : null,
        conversationId: seedId("conversation", index % THREADS.length),
        messageId: seedId("message", `${index % THREADS.length}-0`),
        platform: ChannelType.GMAIL,
      };
    }),
  });

  const feedbackTypes: readonly FeedbackType[] = [
    FeedbackType.USED,
    FeedbackType.EDITED,
    FeedbackType.REJECTED,
    FeedbackType.RATED,
    FeedbackType.UNDO,
  ];
  await prisma.agentLearningData.createMany({
    data: feedbackTypes.map((feedbackType, index) => ({
      id: seedId("agent-learning", index),
      agentSettingsId,
      action: historyActions[index % historyActions.length],
      feedbackType,
      proposedContent: "Sample proposed content.",
      finalContent:
        feedbackType === FeedbackType.EDITED ? "Sample edited content." : null,
      confidence: 0.8,
      userRating: feedbackType === FeedbackType.RATED ? 4 : null,
      createdAt: hoursAgo(now, 10 + index * 12),
    })),
  });

  await prisma.userPreferences.upsert({
    where: { userId },
    create: {
      id: seedId("preferences", 0),
      userId,
      theme: "dark",
      timezone: "America/Chicago",
      language: "en",
      notificationPreferences: {
        enabled: true,
        soundEnabled: false,
        notifyFor: {
          allMessages: false,
          directMessages: true,
          mentions: true,
          priority: true,
        },
        doNotDisturb: { enabled: false, startTime: "22:00", endTime: "07:00" },
      },
      privacySettings: {
        readReceipts: false,
        dataCollection: false,
        messageHistory: 0,
      },
    },
    update: { theme: "dark" },
  });
}

async function main(): Promise<void> {
  assertLocalSeedTarget(process.env);

  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });
  try {
    const userId = await ensureAccount(prisma);
    await removeSeededRows(prisma, userId);
    const now = Date.now();
    const mailbox = await seedMailbox(prisma, userId, now);
    await seedProductivity(prisma, userId, seedId("channel", "gmail"), now);
    await seedAutomation(prisma, userId, mailbox.messageIds, now);
    console.log(`Seeded ${ACCOUNT_EMAIL}`);
    await reportCounts(prisma);
  } finally {
    await prisma.$disconnect();
    await pool.end();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
