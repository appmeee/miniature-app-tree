import { describe, it, expect } from "vitest";
import {
  chapters,
  chapterIndexAt,
  events,
  stateAt,
  stillMsFor,
  totalDurationMs,
} from "../timeline";
import { CHANNEL_ORDER, ROWS } from "../story";

const endOf = (index: number) => chapters[index].endMs;
const rowById = (elapsedMs: number, id: string) =>
  stateAt(elapsedMs).rows.find((row) => row.id === id);

describe("chapters", () => {
  it("tells the six chapters in story order", () => {
    expect(chapters.map((chapter) => chapter.title)).toEqual([
      "Every platform lands in one inbox",
      "One person, every platform",
      "Your rules run first",
      "AI drafts, you approve",
      "Five checks before anything sends",
      "Promises get tracked",
    ]);
  });

  it("are contiguous and cover 0 to totalDurationMs", () => {
    expect(chapters[0].startMs).toBe(0);
    chapters.slice(1).forEach((chapter, index) => {
      expect(chapter.startMs).toBe(chapters[index].endMs);
    });
    expect(chapters[chapters.length - 1].endMs).toBe(totalDurationMs);
  });

  it("each run for roughly five to seven seconds", () => {
    chapters.forEach((chapter) => {
      const length = chapter.endMs - chapter.startMs;
      expect(length).toBeGreaterThanOrEqual(5000);
      expect(length).toBeLessThanOrEqual(7500);
    });
  });

  it("each carry one sentence for assistive technology", () => {
    chapters.forEach((chapter) => {
      expect(chapter.summary).toMatch(/^[A-Z].+\.$/);
    });
  });

  it("puts every event inside the loop, in time order", () => {
    events.forEach((event, index) => {
      expect(event.at).toBeGreaterThanOrEqual(0);
      expect(event.at).toBeLessThan(totalDurationMs);
      if (index > 0) expect(event.at).toBeGreaterThanOrEqual(events[index - 1].at);
    });
  });

  it("maps a time to the chapter that holds it, start inclusive and end exclusive", () => {
    expect(chapterIndexAt(0)).toBe(0);
    expect(chapterIndexAt(chapters[1].startMs - 1)).toBe(0);
    expect(chapterIndexAt(chapters[1].startMs)).toBe(1);
    expect(chapterIndexAt(totalDurationMs)).toBe(5);
  });

  it("holds each chapter's still frame just before it ends", () => {
    chapters.forEach((chapter, index) => {
      expect(stillMsFor(index)).toBe(chapter.endMs - 1);
      expect(chapterIndexAt(stillMsFor(index))).toBe(index);
    });
  });
});

describe("stateAt", () => {
  it("starts on an empty inbox with no pointer, in the first chapter", () => {
    const state = stateAt(0);
    expect(state.chapterIndex).toBe(0);
    expect(state.chapterTitle).toBe("Every platform lands in one inbox");
    expect(state.rows).toEqual([]);
    expect(state.unreadCount).toBe(0);
    expect(state.pointer.visible).toBe(false);
    expect(state.controlMode).toBe("Semi-Auto");
  });

  it("lands one message from every listed platform in one list during chapter 1", () => {
    const state = stateAt(chapters[1].startMs);
    expect(state.chapterIndex).toBe(1);
    expect(state.rows).toHaveLength(CHANNEL_ORDER.length);
    expect(new Set(state.rows.map((row) => row.platform))).toEqual(new Set(CHANNEL_ORDER));
    expect(state.rows[0].id).toBe("priya-whatsapp");
    expect(state.unreadCount).toBe(CHANNEL_ORDER.length);
  });

  it("lights every platform in the grid and the list by the end of chapter 1", () => {
    const state = stateAt(endOf(0) - 1);
    expect(state.channels.map((channel) => channel.platform)).toEqual(CHANNEL_ORDER);
    state.channels.forEach((channel) => {
      expect(channel.count).toBeGreaterThan(0);
    });
  });

  it("lights each platform exactly when its first message lands", () => {
    CHANNEL_ORDER.forEach((platform) => {
      const first = events.find(
        (event) => event.type === "arrive" && ROWS[event.rowId].platform === platform,
      );
      if (!first) throw new Error(`no message for ${platform}`);
      const countAt = (elapsedMs: number) =>
        stateAt(elapsedMs).channels.find((channel) => channel.platform === platform)?.count;
      expect(countAt(first.at - 1)).toBe(0);
      expect(countAt(first.at)).toBe(1);
      expect(stateAt(first.at).latestPlatform).toBe(platform);
    });
  });

  it("ticks the unread count up one arrival at a time", () => {
    const counts: number[] = [];
    for (let at = 0; at < endOf(0); at += 50) counts.push(stateAt(at).unreadCount);
    const changes = counts.filter((count, index) => index > 0 && count !== counts[index - 1]);
    expect(changes).toEqual(CHANNEL_ORDER.map((_, index) => index + 1));
  });

  it("counts each arrival against its platform in the channel list", () => {
    const channels = stateAt(endOf(0)).channels;
    const count = (platform: string) =>
      channels.find((channel) => channel.platform === platform)?.count;
    expect(count("whatsapp")).toBe(1);
    expect(count("gmail")).toBe(1);
    expect(count("signal")).toBe(1);
  });

  it("after chapter 2 the three rows from Priya resolve to one contact", () => {
    const state = stateAt(endOf(1));
    const priyaRows = state.rows.filter((row) => row.id.startsWith("priya-"));
    expect(priyaRows).toHaveLength(3);
    priyaRows.forEach((row) => {
      expect(row.identity).toBe("linked");
      expect(row.sender).toBe("Priya Shah");
    });
    expect(state.identity.merged).toBe(true);
    expect(state.identity.name).toBe("Priya Shah");
    expect(state.identity.revealed.map((identity) => identity.platform)).toEqual([
      "gmail",
      "slack",
      "whatsapp",
    ]);
  });

  it("shows each Priya row under its own platform handle before chapter 2 matches them", () => {
    const state = stateAt(endOf(0));
    expect(state.rows.find((row) => row.id === "priya-gmail")?.sender).toBe("priya@example.com");
    expect(state.rows.find((row) => row.id === "priya-slack")?.sender).toBe("@priya.s");
    expect(state.rows.find((row) => row.id === "priya-whatsapp")?.sender).toBe("+1 555 0134");
    expect(state.identity.merged).toBe(false);
  });

  it("after chapter 3 the noisy group is muted and the urgent VIP message is flagged into Priority", () => {
    const state = stateAt(endOf(2));
    const crew = state.rows.find((row) => row.id === "crew");
    const dana = state.rows.find((row) => row.id === "dana");
    expect(state.rows.slice(0, 2).map((row) => row.id)).toEqual(["dana", "crew"]);
    expect(dana?.preview).toMatch(/^Urgent: /);
    expect(crew?.muted).toBe(true);
    expect(crew?.note).toBe("Muted until 8:00 AM");
    expect(dana?.flagged).toBe(true);
    expect(state.priority.map((item) => item.rowId)).toEqual(["dana"]);
    expect(state.rules.every((rule) => rule.fired)).toBe(true);
  });

  it("puts the three rows from Priya on top before chapter 2 links them", () => {
    expect(
      new Set(stateAt(endOf(0)).rows.slice(0, 3).map((row) => row.id)),
    ).toEqual(new Set(["priya-gmail", "priya-slack", "priya-whatsapp"]));
  });

  it("flags Dana's urgent message where it lands, at the top of the list", () => {
    const vip = events.find((event) => event.type === "fire-rule" && event.rule === "vip");
    if (!vip) throw new Error("vip rule missing");
    expect(rowById(chapters[2].startMs, "dana")?.preview).not.toMatch(/Urgent/);
    const before = stateAt(vip.at - 1);
    expect(before.rows[0].id).toBe("dana");
    expect(before.rows[0].flagged).toBe(false);
    expect(stateAt(vip.at).rows[0].flagged).toBe(true);
  });

  it("brings Lena's request in on top at the start of chapter 5", () => {
    expect(rowById(endOf(3), "lena")?.preview).not.toMatch(/bank account/);
    const state = stateAt(chapters[4].startMs + 500);
    expect(state.rows[0].id).toBe("lena");
    expect(state.rows[0].preview).toBe("Can you send the bank account details for the deposit?");
  });

  it("only ever points at a row within the first four of the list", () => {
    const pointed = events.filter(
      (event) => event.type === "pointer" && event.target.startsWith("row:"),
    );
    expect(pointed.length).toBeGreaterThan(0);
    pointed.forEach((event) => {
      if (event.type !== "pointer") return;
      const id = event.target.slice("row:".length);
      const position = stateAt(event.at).rows.findIndex((row) => row.id === id);
      expect(position).toBeGreaterThanOrEqual(0);
      expect(position).toBeLessThan(4);
    });
  });

  it("starts the pointer moving only after the arrival it points at has landed", () => {
    const arrivals = events.filter((event) => event.type === "arrive");
    events.forEach((event) => {
      if (event.type !== "pointer") return;
      arrivals.forEach((arrival) => {
        expect(Math.abs(arrival.at - event.at) >= 400).toBe(true);
      });
    });
  });

  it("mutes the group before it flags the VIP, one rule at a time", () => {
    const muteAt = events.find((event) => event.type === "fire-rule" && event.rule === "mute");
    const vipAt = events.find((event) => event.type === "fire-rule" && event.rule === "vip");
    expect(muteAt && vipAt && muteAt.at < vipAt.at).toBe(true);
  });

  it("types the reply a character at a time in chapter 4", () => {
    const chapter = chapters[3];
    const lengths: number[] = [];
    for (let at = chapter.startMs; at < chapter.endMs; at += 40) {
      lengths.push(stateAt(at).reply.text.length);
    }
    const full = stateAt(chapter.endMs - 1).reply.fullText.length;
    expect(lengths[0]).toBe(0);
    expect(Math.max(...lengths)).toBe(full);
    lengths.forEach((length, index) => {
      if (index > 0) expect(length).toBeGreaterThanOrEqual(lengths[index - 1]);
    });
    expect(new Set(lengths).size).toBeGreaterThan(10);
  });

  it("ticks the confidence up to its score before asking for approval", () => {
    const chapter = chapters[3];
    const scores = new Set<number>();
    for (let at = chapter.startMs; at < chapter.endMs; at += 40) scores.add(stateAt(at).reply.confidence);
    expect(Math.max(...scores)).toBe(92);
    expect(scores.size).toBeGreaterThan(5);
  });

  it("presses Approve with the pointer before the reply sends", () => {
    const sendAt = events.find((event) => event.type === "send");
    expect(sendAt).toBeDefined();
    const before = stateAt((sendAt?.at ?? 0) - 1);
    expect(before.pointer.visible).toBe(true);
    expect(before.pointer.target).toBe("approve");
    expect(before.pointer.pressed).toBe(true);
    expect(before.reply.awaitingApproval).toBe(true);
    expect(before.reply.sent).toBe(false);
  });

  it("after chapter 4 the reply is sent and marked with the platform it went out on", () => {
    const state = stateAt(endOf(3));
    expect(state.reply.sent).toBe(true);
    expect(state.reply.sentVia).toBe("whatsapp");
    expect(state.reply.text).toBe("Happy to. I'll send the deck by Friday.");
    expect(state.reply.checksPassed).toBe(true);
    expect(rowById(endOf(3), "priya-whatsapp")?.outcome).toBe("sent");
  });

  it("after chapter 5 one draft is stopped by the content safety check and nothing is sent", () => {
    const state = stateAt(endOf(4));
    expect(state.guard.checks.map((check) => [check.id, check.status])).toEqual([
      ["contact-rules", "passed"],
      ["confidence", "passed"],
      ["operating-hours", "passed"],
      ["rate-limit", "passed"],
      ["content-safety", "stopped"],
    ]);
    expect(state.guard.stoppedBy).toBe("content-safety");
    expect(state.guard.stopReason).toBe("Content contains potentially sensitive information");
    expect(rowById(endOf(4), "lena")?.outcome).toBe("stopped");
    expect(state.guard.text).toMatch(/bank account/);
  });

  it("runs the five checks one at a time in the guard's order", () => {
    const checkEvents = events.filter((event) => event.type === "check");
    expect(checkEvents.map((event) => (event.type === "check" ? event.check : null))).toEqual([
      "contact-rules",
      "confidence",
      "operating-hours",
      "rate-limit",
      "content-safety",
    ]);
    const midway = stateAt(checkEvents[2].at);
    expect(midway.guard.checks.map((check) => check.status)).toEqual([
      "passed",
      "passed",
      "passed",
      "waiting",
      "waiting",
    ]);
  });

  it("after chapter 6 the promise is tracked with its date in the message's own words", () => {
    const state = stateAt(totalDurationMs);
    expect(state.chapterIndex).toBe(5);
    expect(state.commitments).toEqual([
      { kind: "Promise", who: "You", text: "Send Priya the deck", due: "by Friday" },
    ]);
    expect(state.reply.promiseHighlighted).toBe(true);
    expect(state.pointer.visible).toBe(false);
  });

  it("has no commitment before chapter 6 picks one out", () => {
    expect(stateAt(chapters[5].startMs).commitments).toEqual([]);
  });

  it("reports progress through the current chapter", () => {
    const chapter = chapters[2];
    expect(stateAt(chapter.startMs).chapterProgress).toBe(0);
    expect(stateAt((chapter.startMs + chapter.endMs) / 2).chapterProgress).toBeCloseTo(0.5, 2);
  });

  it("is pure: the same time gives the same state whatever was asked before", () => {
    const fresh = stateAt(21000);
    stateAt(35000);
    stateAt(3000);
    expect(stateAt(21000)).toEqual(fresh);
  });

  it("clamps times before the start and after the end", () => {
    expect(stateAt(-500)).toEqual(stateAt(0));
    expect(stateAt(totalDurationMs + 10000)).toEqual(stateAt(totalDurationMs));
    expect(stateAt(Number.NaN)).toEqual(stateAt(0));
  });

  it("keeps the inbox rows the same object between events", () => {
    const sendAt = events.find((event) => event.type === "send")?.at ?? 0;
    expect(stateAt(sendAt + 10).rows).toBe(stateAt(sendAt + 20).rows);
  });
});
