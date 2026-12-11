import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const {
  findToken,
  updateUser,
  deleteToken,
  findUser,
  deleteTokens,
  createToken,
} = vi.hoisted(() => ({
  findToken: vi.fn(),
  updateUser: vi.fn(),
  deleteToken: vi.fn(),
  findUser: vi.fn(),
  deleteTokens: vi.fn(),
  createToken: vi.fn(),
}));

vi.mock("@/lib/db/prisma", () => ({
  prisma: {
    verificationToken: {
      findFirst: findToken,
      delete: deleteToken,
      deleteMany: deleteTokens,
      create: createToken,
    },
    user: { update: updateUser, findUnique: findUser },
  },
}));

const tooLongEmail = `${"a".repeat(64)}@${"b".repeat(63)}.${"c".repeat(63)}.${"d".repeat(57)}.test`;

let codeCallerNumber = 0;

const codeRequest = (email: string, code: string) => {
  codeCallerNumber += 1;
  return new NextRequest("http://localhost/api/auth/verify-email", {
    method: "PUT",
    headers: {
      "content-type": "application/json",
      "x-forwarded-for": `198.51.100.${codeCallerNumber}`,
    },
    body: JSON.stringify({ email, code }),
  });
};

const submitCode = async (email: string, code: string) => {
  const { PUT } = await import("../route");
  return PUT(codeRequest(email, code));
};

describe("PUT /api/auth/verify-email", () => {
  beforeEach(() => {
    vi.resetModules();
    findToken.mockReset();
    updateUser.mockReset();
    deleteToken.mockReset();
    vi.stubEnv("RESEND_API_KEY", undefined);
    vi.stubEnv("TRUST_PROXY", undefined);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("refuses the sixth wrong code for one email without looking it up", async () => {
    findToken.mockResolvedValue(null);

    for (let attempt = 0; attempt < 5; attempt += 1) {
      const response = await submitCode("person@example.test", "AAAAAA");
      expect(response.status).toBe(400);
    }
    const sixth = await submitCode("person@example.test", "AAAAAA");

    expect(sixth.status).toBe(429);
    expect(findToken).toHaveBeenCalledTimes(5);
  });

  it("keeps checking codes for another email after one email is limited", async () => {
    findToken.mockResolvedValue(null);
    for (let attempt = 0; attempt < 6; attempt += 1) {
      await submitCode("person@example.test", "AAAAAA");
    }

    const response = await submitCode("someone-else@example.test", "AAAAAA");

    expect(response.status).toBe(400);
  });

  it("verifies the email when the code is right", async () => {
    findToken.mockResolvedValue({ id: "token-1" });
    updateUser.mockResolvedValue({});
    deleteToken.mockResolvedValue({});

    const response = await submitCode("person@example.test", "ABC123");

    expect(response.status).toBe(200);
    expect(updateUser).toHaveBeenCalledWith({
      where: { email: "person@example.test" },
      data: { emailVerified: expect.any(Date) },
    });
  });
});

describe("POST /api/auth/verify-email", () => {
  let callerNumber = 0;

  const requestCode = async (email: string) => {
    callerNumber += 1;
    const { POST } = await import("../route");
    return POST(
      new NextRequest("http://localhost/api/auth/verify-email", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-forwarded-for": `203.0.113.${callerNumber}`,
        },
        body: JSON.stringify({ email }),
      }),
    );
  };

  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    vi.stubEnv("RESEND_API_KEY", undefined);
    vi.stubEnv("TRUST_PROXY", undefined);
    findUser.mockResolvedValue({ id: "user-1", emailVerified: null });
    deleteTokens.mockResolvedValue({ count: 0 });
    createToken.mockResolvedValue({});
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("refuses a fourth code request for one email from any address", async () => {
    for (const email of [
      "person@example.test",
      "Person@Example.test",
      "PERSON@example.test",
    ]) {
      expect((await requestCode(email)).status).toBe(200);
    }

    const fourth = await requestCode("person@example.test");

    expect(fourth.status).toBe(429);
    const body = await fourth.json();
    expect(body.error).toBe("Too many requests. Please try again later.");
    expect(typeof body.retryAfter).toBe("number");
    expect(createToken).toHaveBeenCalledTimes(3);
  });

  it("keeps sending codes for another email", async () => {
    for (let count = 0; count < 4; count += 1) {
      await requestCode("person@example.test");
    }

    expect((await requestCode("someone-else@example.test")).status).toBe(200);
  });

  it("refuses a code request for an email longer than 254 characters", async () => {
    const response = await requestCode(tooLongEmail);

    expect(response.status).toBe(400);
    expect(findUser).not.toHaveBeenCalled();
  });

  it("refuses a code for an email longer than 254 characters", async () => {
    const response = await submitCode(tooLongEmail, "ABC123");

    expect(response.status).toBe(400);
    expect(findToken).not.toHaveBeenCalled();
  });
});
