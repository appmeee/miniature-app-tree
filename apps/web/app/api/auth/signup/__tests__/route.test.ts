import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const { findUser, createUser, hashPassword } = vi.hoisted(() => ({
  findUser: vi.fn(),
  createUser: vi.fn(),
  hashPassword: vi.fn(),
}));

vi.mock("@/lib/db/prisma", () => ({
  prisma: { user: { findUnique: findUser, create: createUser } },
}));

vi.mock("bcryptjs", () => ({ default: { hash: hashPassword } }));

const tooLongEmail = `${"a".repeat(64)}@${"b".repeat(63)}.${"c".repeat(63)}.${"d".repeat(57)}.test`;

let callerNumber = 0;

const signUp = async (email: string) => {
  callerNumber += 1;
  const { POST } = await import("../route");
  return POST(
    new NextRequest("http://localhost/api/auth/signup", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-forwarded-for": `203.0.113.${callerNumber}`,
      },
      body: JSON.stringify({ name: "Person", email, password: "a-password" }),
    }),
  );
};

describe("POST /api/auth/signup", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    vi.stubEnv("RESEND_API_KEY", undefined);
    vi.stubEnv("TRUST_PROXY", undefined);
    findUser.mockResolvedValue(null);
    createUser.mockResolvedValue({ id: "user-1" });
    hashPassword.mockResolvedValue("stored-hash");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("refuses a sixth sign-up for one email from any address", async () => {
    for (const email of [
      "person@example.test",
      "Person@Example.test",
      "PERSON@example.test",
      "person@EXAMPLE.test",
      "Person@example.test",
    ]) {
      expect((await signUp(email)).status).toBe(200);
    }

    const sixth = await signUp("person@example.test");

    expect(sixth.status).toBe(429);
    const body = await sixth.json();
    expect(body.error).toBe("Too many requests. Please try again later.");
    expect(typeof body.retryAfter).toBe("number");
    expect(createUser).toHaveBeenCalledTimes(5);
  });

  it("keeps signing up another email", async () => {
    for (let count = 0; count < 6; count += 1) {
      await signUp("person@example.test");
    }

    expect((await signUp("someone-else@example.test")).status).toBe(200);
  });

  it("refuses an email longer than 254 characters", async () => {
    const response = await signUp(tooLongEmail);

    expect(response.status).toBe(400);
    expect(createUser).not.toHaveBeenCalled();
  });

  it("counts every sign-up whose address is not available together, five per 15 minutes", async () => {
    vi.stubEnv("TRUST_PROXY", "false");
    for (let count = 0; count < 5; count += 1) {
      expect((await signUp(`person-${count}@example.test`)).status).toBe(200);
    }

    const sixth = await signUp("person-5@example.test");

    expect(sixth.status).toBe(429);
    expect(createUser).toHaveBeenCalledTimes(5);
  });
});
