import { describe, it, expect, vi, beforeEach } from "vitest";
import type { TeamsMessage } from "../client";

type SavedRow = { externalId: string; content: string };

const graph = vi.hoisted((): { messages: TeamsMessage[] } => ({
  messages: [],
}));
const saved = vi.hoisted((): { rows: SavedRow[] } => ({ rows: [] }));

vi.mock("../client", () => ({
  TeamsClient: class {
    async initialize() {}
    async getTeams() {
      return [];
    }
    async getChannels() {
      return [];
    }
    async getMessages() {
      return graph.messages;
    }
  },
}));

vi.mock("@/lib/db/prisma", () => ({
  prisma: {
    channel: {
      findFirst: vi.fn(async () => ({
        id: "channel-1",
        accountId: "account-me",
      })),
    },
    conversation: {
      findMany: vi.fn(async () => [
        {
          id: "conversation-1",
          channelId: "channel-1",
          metadata: { teamId: "team-1", channelId: "teams-channel-1" },
        },
      ]),
    },
    message: {
      findMany: vi.fn(async () => []),
      createMany: vi.fn(async ({ data }: { data: SavedRow[] }) => {
        saved.rows.push(...data);
        return { count: data.length };
      }),
    },
  },
}));

import { TeamsSyncService } from "../sync";

const teamsMessage = (
  id: string,
  body: string,
  bodyContentType: "text" | "html",
): TeamsMessage => ({
  id,
  teamId: "team-1",
  channelId: "teams-channel-1",
  from: "Sam",
  fromUserId: "user-sam",
  body,
  bodyContentType,
  date: new Date("2026-12-01T10:00:00Z"),
});

const savedContent = (externalId: string): string | undefined =>
  saved.rows.find((row) => row.externalId === externalId)?.content;

const plainTextBodies = [
  {
    name: "a comparison with a letter after the less-than sign",
    text: "if a<b then c",
  },
  {
    name: "a code loop",
    text: "for (i=0; i<n; i++) {\n  total += i;\n}",
  },
  {
    name: "a numeric comparison",
    text: "5 < 10",
  },
  {
    name: "an address in angle brackets on a quoted reply line",
    text: "Thanks!\n\nOn Mon, Sam <name@example.com> wrote:\n> See you",
  },
];

describe("TeamsSyncService.syncMessages", () => {
  beforeEach(() => {
    graph.messages = [];
    saved.rows = [];
  });

  for (const [index, { name, text }] of plainTextBodies.entries()) {
    it(`stores a text message with ${name} as received`, async () => {
      graph.messages = [teamsMessage(`text-${index}`, text, "text")];

      const result = await new TeamsSyncService("user-1").syncMessages();

      expect(result).toMatchObject({ synced: 1, errors: 0 });
      expect(savedContent(`text-${index}`)).toBe(text);
    });
  }

  it("stores an HTML message as text", async () => {
    graph.messages = [
      teamsMessage(
        "html-1",
        "<div><p>Hello <b>team</b> &amp; friends</p><p>See you</p></div>",
        "html",
      ),
    ];

    const result = await new TeamsSyncService("user-1").syncMessages();

    expect(result).toMatchObject({ synced: 1, errors: 0 });
    expect(savedContent("html-1")).toBe("Hello team & friends\nSee you");
  });
});
