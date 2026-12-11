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

const join = async (email: string) => {
  requestNumber += 1;
  const { POST } = await import("../route");
  return POST(
    new NextRequest("http://localhost/api/waitlist", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-forwarded-for": `203.0.113.${requestNumber}`,
      },
      body: JSON.stringify({ email }),
    }),
  );
};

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

  it("counts every caller whose address is not available together, three an hour", async () => {
    vi.stubEnv("TRUST_PROXY", "false");
    for (let count = 0; count < 3; count += 1) {
      expect((await join(`person-${count}@example.test`)).status).toBe(200);
    }

    const fourth = await join("person-3@example.test");

    expect(fourth.status).toBe(429);
    expect(await fourth.json()).toMatchObject({
      error: "Too many requests. Please try again later.",
    });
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
