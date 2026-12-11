import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const { sendEmail, waitlistStore } = vi.hoisted(() => ({
  sendEmail: vi.fn(),
  waitlistStore: { findUnique: vi.fn(), create: vi.fn(), count: vi.fn() },
}));

vi.mock("resend", () => ({
  Resend: class {
    emails = { send: sendEmail };
  },
}));

vi.mock("@/lib/db/prisma", () => ({ prisma: { waitlist: waitlistStore } }));

let requestNumber = 0;

const post = async (body: string, address?: string) => {
  requestNumber += 1;
  const { POST } = await import("../route");
  return POST(
    new NextRequest("http://localhost/api/waitlist", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-forwarded-for": address ?? `203.0.113.${requestNumber}`,
      },
      body,
    }),
  );
};

const join = (email: string, address?: string) =>
  post(JSON.stringify({ email }), address);

const unvalidatedBodies = [
  ["malformed JSON", "{"],
  ["an empty body", ""],
  ["a body that fails validation", JSON.stringify({ email: "person" })],
];

describe("POST /api/waitlist", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    vi.stubEnv("RESEND_API_KEY", "mail-key-for-tests");
    vi.stubEnv("WAITLIST_NOTIFICATION_EMAIL", undefined);
    vi.stubEnv("ADMIN_EMAIL", undefined);
    vi.stubEnv("TRUST_PROXY", undefined);
    sendEmail.mockResolvedValue({ data: { id: "email_1" }, error: null });
    waitlistStore.findUnique.mockResolvedValue(null);
    waitlistStore.create.mockResolvedValue({ createdAt: new Date() });
    waitlistStore.count.mockResolvedValue(1);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("counts every caller whose address is not available together, twenty an hour", async () => {
    vi.stubEnv("TRUST_PROXY", "false");
    for (let count = 0; count < 20; count += 1) {
      expect((await join(`person-${count}@example.test`)).status).toBe(200);
    }

    const twentyFirst = await join("person-20@example.test");

    expect(twentyFirst.status).toBe(429);
    expect(await twentyFirst.json()).toMatchObject({
      error: "Too many requests. Please try again later.",
    });
  });

  it.each(unvalidatedBodies)(
    "uses none of the shared count for requests with %s",
    async (_label, body) => {
      vi.stubEnv("TRUST_PROXY", "false");
      vi.spyOn(console, "error").mockImplementation(() => undefined);
      for (let count = 0; count < 40; count += 1) {
        expect((await post(body)).status).not.toBe(429);
      }

      for (let count = 0; count < 20; count += 1) {
        expect((await join(`person-${count}@example.test`)).status).toBe(200);
      }
      expect((await join("person-20@example.test")).status).toBe(429);
    },
  );

  it("keeps three requests an hour from one address", async () => {
    for (let count = 0; count < 3; count += 1) {
      expect(
        (await join(`person-${count}@example.test`, "198.51.100.7")).status,
      ).toBe(200);
    }

    expect((await join("person-3@example.test", "198.51.100.7")).status).toBe(
      429,
    );
  });

  it("rejects an email longer than 254 characters", async () => {
    const response = await join(
      `${"a".repeat(64)}@${"b".repeat(63)}.${"c".repeat(63)}.${"d".repeat(57)}.test`,
    );

    expect(response.status).toBe(400);
    expect(waitlistStore.create).not.toHaveBeenCalled();
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it("sends the confirmation at most twice a day to one recipient", async () => {
    for (const email of [
      "person@example.test",
      "Person@Example.test",
      "PERSON@EXAMPLE.TEST",
    ]) {
      const response = await join(email);
      expect(response.status).toBe(200);
    }

    expect(sendEmail).toHaveBeenCalledTimes(2);
  });

  it("still sends the confirmation to another recipient", async () => {
    for (let count = 0; count < 3; count += 1) {
      await join("person@example.test");
    }

    await join("someone-else@example.test");

    expect(sendEmail).toHaveBeenCalledTimes(3);
    expect(sendEmail.mock.calls.at(-1)?.[0].to).toBe(
      "someone-else@example.test",
    );
  });
});
