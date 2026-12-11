import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { createHash } from "crypto";

const { sendEmail, tokenStore, userStore, logAudit, runTransaction } =
  vi.hoisted(() => {
    const tokens = {
      findFirst: vi.fn(),
      deleteMany: vi.fn(),
      create: vi.fn(),
      delete: vi.fn(),
    };
    const users = { findUnique: vi.fn(), update: vi.fn() };
    return {
      sendEmail: vi.fn(),
      tokenStore: tokens,
      userStore: users,
      logAudit: vi.fn(),
      runTransaction: vi.fn(
        async <T>(
          work: (transaction: {
            verificationToken: typeof tokens;
            user: typeof users;
          }) => Promise<T>,
        ) => work({ verificationToken: tokens, user: users }),
      ),
    };
  });

vi.mock("resend", () => ({
  Resend: class {
    emails = { send: sendEmail };
  },
}));

vi.mock("@/lib/db/prisma", () => ({
  prisma: {
    verificationToken: tokenStore,
    user: userStore,
    $transaction: runTransaction,
  },
}));

vi.mock("@/auth", () => ({ auth: vi.fn() }));

vi.mock("@/lib/monitoring/audit-logger", () => ({
  auditLogger: { log: logAudit },
}));

const hashOf = (value: string) =>
  createHash("sha256").update(value).digest("hex");

const issuedToken = "a".repeat(64);

const jsonRequest = (method: "POST" | "PUT", body: unknown) =>
  new NextRequest("http://localhost/api/auth/reset-password", {
    method,
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });

const loadRoute = () => import("../route");

const tooLongEmail = `${"a".repeat(64)}@${"b".repeat(63)}.${"c".repeat(63)}.${"d".repeat(57)}.test`;

let callerNumber = 0;

const requestResetFrom = async (email: string, address?: string) => {
  callerNumber += 1;
  const { POST } = await loadRoute();
  return POST(
    new NextRequest("http://localhost/api/auth/reset-password", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-forwarded-for": address ?? `203.0.113.${callerNumber}`,
      },
      body: JSON.stringify({ email }),
    }),
  );
};

const expectTooManyRequests = async (response: Response) => {
  expect(response.status).toBe(429);
  expect(response.headers.get("Retry-After")).not.toBeNull();
  const body = await response.json();
  expect(Object.keys(body).sort()).toEqual(["error", "retryAfter"]);
  expect(body.error).toBe("Too many requests. Please try again later.");
};

const resetWith = async (token: string) => {
  const { PUT } = await loadRoute();
  return PUT(
    jsonRequest("PUT", {
      email: "person@example.test",
      token,
      password: "a-new-password",
    }),
  );
};

describe("/api/auth/reset-password", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.stubEnv("RESEND_API_KEY", "re_test");
    vi.stubEnv("TRUST_PROXY", undefined);
    sendEmail.mockResolvedValue({ data: { id: "email_1" }, error: null });
    userStore.findUnique.mockResolvedValue({
      id: "user-1",
      password: "stored-hash",
    });
    userStore.update.mockResolvedValue({});
    tokenStore.deleteMany.mockResolvedValue({ count: 1 });
    tokenStore.create.mockResolvedValue({});
    tokenStore.delete.mockResolvedValue({});
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("stores a hash of the reset token and mails the token itself", async () => {
    const { POST } = await loadRoute();

    const response = await POST(
      jsonRequest("POST", { email: "person@example.test" }),
    );

    expect(response.status).toBe(200);
    const mailedHtml: string = sendEmail.mock.calls[0][0].html;
    const mailedToken = mailedHtml.match(/token=([0-9a-f]{64})/)?.[1];
    expect(mailedToken).toBeDefined();
    const storedToken: string = tokenStore.create.mock.calls[0][0].data.token;
    expect(storedToken).not.toBe(mailedToken);
    expect(storedToken).toBe(hashOf(mailedToken ?? ""));
  });

  it("accepts the mailed token when its hash is stored", async () => {
    tokenStore.findFirst.mockResolvedValue({
      id: "token-1",
      email: "person@example.test",
      token: hashOf(issuedToken),
    });

    const response = await resetWith(issuedToken);

    expect(response.status).toBe(200);
  });

  it("refuses the stored hash used as a token", async () => {
    tokenStore.findFirst.mockResolvedValue({
      id: "token-1",
      email: "person@example.test",
      token: hashOf(issuedToken),
    });

    const response = await resetWith(hashOf(issuedToken));

    expect(response.status).toBe(400);
    expect(userStore.update).not.toHaveBeenCalled();
  });

  it("refuses a token stored in the old form", async () => {
    tokenStore.findFirst.mockResolvedValue({
      id: "token-1",
      email: "person@example.test",
      token: issuedToken,
    });

    const response = await resetWith(issuedToken);

    expect(response.status).toBe(400);
    expect(userStore.update).not.toHaveBeenCalled();
  });

  it("ends every session of the person whose password was reset", async () => {
    tokenStore.findFirst.mockResolvedValue({
      id: "token-1",
      email: "person@example.test",
      token: hashOf(issuedToken),
    });

    const response = await resetWith(issuedToken);

    expect(response.status).toBe(200);
    expect(userStore.update).toHaveBeenCalledWith({
      where: { id: "user-1" },
      data: expect.objectContaining({ tokenVersion: { increment: 1 } }),
    });
  });

  it("leaves sessions alone when the reset is refused", async () => {
    tokenStore.findFirst.mockResolvedValue(null);

    const response = await resetWith(issuedToken);

    expect(response.status).toBe(400);
    expect(userStore.update).not.toHaveBeenCalled();
  });

  it("refuses a fourth reset request for one email from any address", async () => {
    for (const email of [
      "person@example.test",
      "Person@Example.test",
      "PERSON@example.test",
    ]) {
      expect((await requestResetFrom(email)).status).toBe(200);
    }

    await expectTooManyRequests(await requestResetFrom("person@example.test"));
    expect(userStore.findUnique).toHaveBeenCalledTimes(3);
  });

  it("answers the same for an email with no account", async () => {
    userStore.findUnique.mockResolvedValue(null);
    for (let count = 0; count < 3; count += 1) {
      expect((await requestResetFrom("nobody@example.test")).status).toBe(200);
    }

    await expectTooManyRequests(await requestResetFrom("nobody@example.test"));
    expect(userStore.findUnique).toHaveBeenCalledTimes(3);
  });

  it("answers an email limit the way it answers an address limit", async () => {
    for (let count = 0; count < 3; count += 1) {
      await requestResetFrom(`person-${count}@example.test`, "198.51.100.7");
    }
    const addressLimited = await requestResetFrom(
      "person-3@example.test",
      "198.51.100.7",
    );
    for (let count = 0; count < 3; count += 1) {
      await requestResetFrom("person@example.test");
    }
    const emailLimited = await requestResetFrom("person@example.test");

    await expectTooManyRequests(addressLimited);
    await expectTooManyRequests(emailLimited);
  });

  it("keeps sending for another email", async () => {
    for (let count = 0; count < 4; count += 1) {
      await requestResetFrom("person@example.test");
    }

    expect((await requestResetFrom("someone-else@example.test")).status).toBe(
      200,
    );
  });

  it("refuses a reset request for an email longer than 254 characters", async () => {
    const response = await requestResetFrom(tooLongEmail);

    expect(response.status).toBe(400);
    expect(userStore.findUnique).not.toHaveBeenCalled();
  });

  it("refuses a new password for an email longer than 254 characters", async () => {
    const { PUT } = await loadRoute();
    const response = await PUT(
      jsonRequest("PUT", {
        email: tooLongEmail,
        token: issuedToken,
        password: "a-new-password",
      }),
    );

    expect(response.status).toBe(400);
    expect(tokenStore.findFirst).not.toHaveBeenCalled();
  });

  it("clears the failed sign-in count for the email once the password is reset", async () => {
    tokenStore.findFirst.mockResolvedValue({
      id: "token-1",
      email: "person@example.test",
      token: hashOf(issuedToken),
    });
    const { PUT } = await loadRoute();
    const { rateLimiters } = await import("@/lib/security/rate-limit");
    const { signInEmailKey } = await import("@/lib/security/sign-in-limit");
    const signInKey = signInEmailKey("Person@Example.test");
    for (let count = 0; count < 5; count += 1) {
      await rateLimiters.auth.check(signInKey);
    }

    const response = await PUT(
      jsonRequest("PUT", {
        email: "person@example.test",
        token: issuedToken,
        password: "a-new-password",
      }),
    );

    expect(response.status).toBe(200);
    expect((await rateLimiters.auth.check(signInKey)).allowed).toBe(true);
  });

  it("keeps the failed sign-in count when the reset is refused", async () => {
    tokenStore.findFirst.mockResolvedValue(null);
    const { PUT } = await loadRoute();
    const { rateLimiters } = await import("@/lib/security/rate-limit");
    const { signInEmailKey } = await import("@/lib/security/sign-in-limit");
    const signInKey = signInEmailKey("person@example.test");
    for (let count = 0; count < 5; count += 1) {
      await rateLimiters.auth.check(signInKey);
    }

    await PUT(
      jsonRequest("PUT", {
        email: "person@example.test",
        token: issuedToken,
        password: "a-new-password",
      }),
    );

    expect((await rateLimiters.auth.check(signInKey)).allowed).toBe(false);
  });

  describe("using up a reset link", () => {
    const storedLink = {
      id: "token-1",
      email: "person@example.test",
      token: hashOf(issuedToken),
    };

    beforeEach(() => {
      tokenStore.findFirst.mockResolvedValue(storedLink);
    });

    it("uses up the link, stores the password and moves the version on in one transaction", async () => {
      const response = await resetWith(issuedToken);

      expect(response.status).toBe(200);
      expect(runTransaction).toHaveBeenCalledTimes(1);
      expect(tokenStore.deleteMany).toHaveBeenCalledWith({
        where: {
          id: "token-1",
          token: hashOf(issuedToken),
          expires: { gt: expect.any(Date) },
        },
      });
      expect(userStore.update).toHaveBeenCalledTimes(1);
      expect(userStore.update).toHaveBeenCalledWith({
        where: { id: "user-1" },
        data: {
          password: expect.any(String),
          tokenVersion: { increment: 1 },
        },
      });
      expect(tokenStore.delete).not.toHaveBeenCalled();
    });

    it("refuses a second request with the same link", async () => {
      tokenStore.deleteMany
        .mockResolvedValueOnce({ count: 1 })
        .mockResolvedValueOnce({ count: 0 });

      const first = await resetWith(issuedToken);
      const second = await resetWith(issuedToken);

      expect(first.status).toBe(200);
      expect(second.status).toBe(400);
      expect(await second.json()).toEqual({
        error: "Invalid or expired reset link",
      });
      expect(userStore.update).toHaveBeenCalledTimes(1);
    });

    it("stores nothing when the link was used up in the meantime", async () => {
      tokenStore.deleteMany.mockResolvedValue({ count: 0 });

      const response = await resetWith(issuedToken);

      expect(response.status).toBe(400);
      expect(userStore.update).not.toHaveBeenCalled();
      expect(sendEmail).not.toHaveBeenCalled();
    });

    it("forgets the cached version only after the change is stored", async () => {
      const { versionBumpTimestamps } = await import(
        "@/lib/security/session-guard"
      );
      userStore.update.mockRejectedValue(new Error("database unavailable"));

      const failed = await resetWith(issuedToken);

      expect(failed.status).toBe(500);
      expect(versionBumpTimestamps.has("user-1")).toBe(false);

      userStore.update.mockResolvedValue({});
      const stored = await resetWith(issuedToken);

      expect(stored.status).toBe(200);
      expect(versionBumpTimestamps.has("user-1")).toBe(true);
    });
  });
});
