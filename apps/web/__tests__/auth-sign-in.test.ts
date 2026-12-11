import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import type { CredentialsConfig } from "next-auth/providers/credentials";

const { credentialsConfigs, findUser, comparePassword, CredentialsSignin } =
  vi.hoisted(() => {
    const configs: Partial<CredentialsConfig>[] = [];
    return {
      credentialsConfigs: configs,
      findUser: vi.fn(),
      comparePassword: vi.fn(),
      CredentialsSignin: class CredentialsSignin extends Error {
        code = "credentials";
      },
    };
  });

vi.mock("next-auth", () => ({
  CredentialsSignin,
  default: () => ({
    handlers: {},
    auth: vi.fn(),
    signIn: vi.fn(),
    signOut: vi.fn(),
  }),
}));

vi.mock("next-auth/providers/credentials", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("next-auth/providers/credentials")>();
  return {
    ...actual,
    default: (config: Partial<CredentialsConfig>) => {
      credentialsConfigs.push(config);
      return actual.default(config);
    },
  };
});

vi.mock("@auth/prisma-adapter", () => ({ PrismaAdapter: () => ({}) }));

vi.mock("@/lib/db/prisma", () => ({
  prisma: { user: { findUnique: findUser } },
}));

vi.mock("bcryptjs", () => ({ default: { compare: comparePassword } }));

const signInRequest = (headers: Record<string, string> = {}) =>
  new NextRequest("http://localhost/api/auth/callback/credentials", {
    method: "POST",
    headers,
  });

const loadAuthorize = async () => {
  await import("../auth");
  const authorize = credentialsConfigs.at(-1)?.authorize;
  if (!authorize) {
    throw new Error("auth.ts set up no credentials authorize");
  }
  return authorize;
};

const tooLongEmail = `${"a".repeat(64)}@${"b".repeat(63)}.${"c".repeat(63)}.${"d".repeat(57)}.test`;

const loadAuthLimiter = async () => {
  const { rateLimiters } = await import("@/lib/security/rate-limit");
  return rateLimiters.auth;
};

const loadAddressLimiter = async () => {
  const { rateLimiters } = await import("@/lib/security/rate-limit");
  return rateLimiters.signInByAddress;
};

const fromAddress = (address: string) =>
  signInRequest({ "x-forwarded-for": address });

const outcome = (attempt: unknown) =>
  Promise.resolve(attempt).catch((error: unknown) => error);

const expectRateLimited = async (attempt: unknown) => {
  const error = await outcome(attempt);
  expect(error).toBeInstanceOf(CredentialsSignin);
  expect(error).toMatchObject({ code: "rate_limited" });
};

const storedUser = {
  id: "user-1",
  email: "person@example.test",
  name: "Person",
  password: "stored-hash",
};

describe("credentials sign-in limits", () => {
  beforeEach(() => {
    vi.resetModules();
    credentialsConfigs.length = 0;
    findUser.mockReset();
    comparePassword.mockReset();
    findUser.mockResolvedValue(storedUser);
    vi.stubEnv("TRUST_PROXY", undefined);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("refuses the sixth failed sign-in for one email as rate limited without checking the password", async () => {
    comparePassword.mockResolvedValue(false);
    const authorize = await loadAuthorize();
    const attempt = () =>
      authorize(
        { email: "person@example.test", password: "wrong" },
        signInRequest(),
      );

    for (let count = 0; count < 5; count += 1) {
      expect(await attempt()).toBeNull();
    }
    expect(comparePassword).toHaveBeenCalledTimes(5);

    await expectRateLimited(attempt());
    expect(comparePassword).toHaveBeenCalledTimes(5);
    expect(findUser).toHaveBeenCalledTimes(5);
  });

  it("checks every person's password when the address is not available", async () => {
    vi.stubEnv("TRUST_PROXY", "false");
    comparePassword.mockResolvedValue(false);
    const authorize = await loadAuthorize();

    for (let count = 0; count < 8; count += 1) {
      await authorize(
        { email: `person-${count}@example.test`, password: "wrong" },
        signInRequest({ "x-forwarded-for": "198.51.100.4" }),
      );
    }

    expect(comparePassword).toHaveBeenCalledTimes(8);
  });

  const callersWithNoAddress: [string, string | undefined, Record<string, string>][] = [
    ["no forwarding header", undefined, {}],
    ["a forwarding header that is not an address", undefined, { "x-forwarded-for": "not an address" }],
    ["the word unknown as the address", undefined, { "x-forwarded-for": "unknown" }],
    ["an x-real-ip that is not an address", undefined, { "x-real-ip": "unknown" }],
    ["a cf-connecting-ip that is not an address", undefined, { "cf-connecting-ip": "rubbish" }],
    ["forwarding headers switched off", "false", { "x-forwarded-for": "198.51.100.4" }],
  ];

  it.each(callersWithNoAddress)(
    "lets a person sign in after many strangers fail with %s",
    async (_label, trustProxy, headers) => {
      vi.stubEnv("TRUST_PROXY", trustProxy);
      const authorize = await loadAuthorize();
      comparePassword.mockImplementation(
        async (password: string) => password === "right",
      );

      for (let count = 0; count < 25; count += 1) {
        expect(
          await authorize(
            { email: `stranger-${count}@example.test`, password: "wrong" },
            signInRequest(headers),
          ),
        ).toBeNull();
      }

      expect(
        await authorize(
          { email: "person@example.test", password: "right" },
          signInRequest(headers),
        ),
      ).toMatchObject({ id: "user-1" });
      expect(comparePassword).toHaveBeenCalledTimes(26);
    },
  );

  it.each(callersWithNoAddress)(
    "still refuses the sixth failed sign-in for one email with %s",
    async (_label, trustProxy, headers) => {
      vi.stubEnv("TRUST_PROXY", trustProxy);
      comparePassword.mockResolvedValue(false);
      const authorize = await loadAuthorize();
      const attempt = () =>
        authorize(
          { email: "person@example.test", password: "wrong" },
          signInRequest(headers),
        );

      for (let count = 0; count < 5; count += 1) {
        expect(await attempt()).toBeNull();
      }

      await expectRateLimited(attempt());
      expect(comparePassword).toHaveBeenCalledTimes(5);
    },
  );

  it.each(callersWithNoAddress)(
    "keeps no address count for sign-ins with %s",
    async (_label, trustProxy, headers) => {
      vi.stubEnv("TRUST_PROXY", trustProxy);
      comparePassword.mockResolvedValue(false);
      const authorize = await loadAuthorize();
      const emailCheck = vi.spyOn(await loadAuthLimiter(), "check");
      const addressCheck = vi.spyOn(await loadAddressLimiter(), "check");

      await authorize(
        { email: "person@example.test", password: "wrong" },
        signInRequest(headers),
      );

      expect(emailCheck.mock.calls.map(([key]) => key)).toEqual([
        "signin:email:person@example.test",
      ]);
      expect(addressCheck).not.toHaveBeenCalled();
    },
  );

  it("refuses the twenty-first failed sign-in from one trusted address as rate limited without checking the password", async () => {
    vi.stubEnv("TRUST_PROXY", "true");
    comparePassword.mockResolvedValue(false);
    const authorize = await loadAuthorize();

    for (let count = 0; count < 20; count += 1) {
      expect(
        await authorize(
          { email: `person-${count}@example.test`, password: "wrong" },
          signInRequest({ "x-forwarded-for": "198.51.100.4" }),
        ),
      ).toBeNull();
    }
    await expectRateLimited(
      authorize(
        { email: "person-20@example.test", password: "wrong" },
        signInRequest({ "x-forwarded-for": "198.51.100.4" }),
      ),
    );

    expect(comparePassword).toHaveBeenCalledTimes(20);
  });

  it("lets a sixth person sign in from an address where five others failed", async () => {
    comparePassword.mockImplementation(
      async (password: string) => password === "right",
    );
    const authorize = await loadAuthorize();

    for (let count = 0; count < 5; count += 1) {
      await authorize(
        { email: `person-${count}@example.test`, password: "wrong" },
        fromAddress("198.51.100.4"),
      );
    }

    expect(
      await authorize(
        { email: "own@example.test", password: "right" },
        fromAddress("198.51.100.4"),
      ),
    ).toMatchObject({ id: "user-1" });
  });

  it("counts failed sign-ins per address apart from the per-email count", async () => {
    comparePassword.mockResolvedValue(false);
    const authorize = await loadAuthorize();
    const emailCheck = vi.spyOn(await loadAuthLimiter(), "check");
    const addressCheck = vi.spyOn(await loadAddressLimiter(), "check");

    await authorize(
      { email: "person@example.test", password: "wrong" },
      fromAddress("198.51.100.4"),
    );

    expect(addressCheck.mock.calls.map(([key]) => key)).toEqual([
      "signin:address:198.51.100.4",
    ]);
    expect(emailCheck.mock.calls.map(([key]) => key)).toEqual([
      "signin:email:person@example.test",
    ]);
  });

  it("still signs in with the right password", async () => {
    comparePassword.mockResolvedValue(true);
    const authorize = await loadAuthorize();

    const user = await authorize(
      { email: "person@example.test", password: "right" },
      signInRequest(),
    );

    expect(user).toEqual({
      id: "user-1",
      email: "person@example.test",
      name: "Person",
    });
  });

  it("lets one email sign in with the right password ten times in a row", async () => {
    comparePassword.mockResolvedValue(true);
    const authorize = await loadAuthorize();

    for (let count = 0; count < 10; count += 1) {
      const user = await authorize(
        { email: "person@example.test", password: "right" },
        signInRequest(),
      );
      expect(user).toMatchObject({ id: "user-1" });
    }
  });

  it("gives back only the count a correct password took", async () => {
    const authorize = await loadAuthorize();
    const attempt = (password: string) =>
      authorize({ email: "person@example.test", password }, signInRequest());
    comparePassword.mockImplementation(
      async (password: string) => password === "right",
    );

    for (let count = 0; count < 4; count += 1) {
      await attempt("wrong");
    }
    expect(await attempt("right")).toMatchObject({ id: "user-1" });
    expect(await attempt("wrong")).toBeNull();
    expect(comparePassword).toHaveBeenCalledTimes(6);

    await expectRateLimited(attempt("wrong"));
    expect(comparePassword).toHaveBeenCalledTimes(6);
  });

  it("closes a trusted address after twenty failures even with successes between them", async () => {
    vi.stubEnv("TRUST_PROXY", "true");
    const authorize = await loadAuthorize();
    comparePassword.mockImplementation(
      async (password: string) => password === "right",
    );
    const fromAddress = (email: string, password: string) =>
      authorize(
        { email, password },
        signInRequest({ "x-forwarded-for": "198.51.100.4" }),
      );

    await fromAddress("person-0@example.test", "wrong");
    await fromAddress("own@example.test", "right");
    await fromAddress("person-1@example.test", "wrong");
    await fromAddress("own@example.test", "right");
    for (let count = 2; count < 20; count += 1) {
      await fromAddress(`person-${count}@example.test`, "wrong");
    }
    expect(comparePassword).toHaveBeenCalledTimes(22);

    await expectRateLimited(fromAddress("person-20@example.test", "wrong"));
    expect(comparePassword).toHaveBeenCalledTimes(22);
  });

  it("counts one email however it is cased or padded", async () => {
    comparePassword.mockResolvedValue(false);
    const authorize = await loadAuthorize();
    const spellings = [
      "person@example.test",
      " Person@Example.test",
      "PERSON@EXAMPLE.TEST ",
      "person@Example.test",
      "\tperson@example.test",
    ];

    for (const [index, email] of spellings.entries()) {
      await authorize(
        { email, password: "wrong" },
        fromAddress(`203.0.113.${index + 1}`),
      );
    }
    expect(comparePassword).toHaveBeenCalledTimes(5);

    await expectRateLimited(
      authorize(
        { email: "Person@example.test", password: "wrong" },
        fromAddress("203.0.113.6"),
      ),
    );

    expect(comparePassword).toHaveBeenCalledTimes(5);
  });

  it("looks the account up by the email as it was typed", async () => {
    comparePassword.mockResolvedValue(true);
    const authorize = await loadAuthorize();

    await authorize(
      { email: "Person@Example.test", password: "right" },
      fromAddress("203.0.113.1"),
    );

    expect(findUser).toHaveBeenCalledWith({
      where: { email: "Person@Example.test" },
    });
  });

  it.each([
    ["not an email", "not-an-email"],
    ["longer than 254 characters", tooLongEmail],
    ["not a string", 42],
    ["missing", undefined],
  ])(
    "counts an email that is %s against the address only",
    async (_label, email) => {
      const authorize = await loadAuthorize();
      const emailCheck = vi.spyOn(await loadAuthLimiter(), "check");
      const addressCheck = vi.spyOn(await loadAddressLimiter(), "check");

      for (let count = 0; count < 20; count += 1) {
        expect(
          await authorize({ email, password: "wrong" }, fromAddress("203.0.113.7")),
        ).toBeNull();
      }

      expect(findUser).not.toHaveBeenCalled();
      expect(addressCheck.mock.calls.map(([key]) => key)).toEqual(
        Array(20).fill("signin:address:203.0.113.7"),
      );
      expect(emailCheck).not.toHaveBeenCalled();
      comparePassword.mockResolvedValue(true);
      await expectRateLimited(
        authorize(
          { email: "person@example.test", password: "right" },
          fromAddress("203.0.113.7"),
        ),
      );
      expect(comparePassword).not.toHaveBeenCalled();
    },
  );

  it("stores nothing under any email once the address is refused", async () => {
    comparePassword.mockResolvedValue(false);
    const authorize = await loadAuthorize();
    const limiter = await loadAuthLimiter();

    for (let count = 0; count < 20; count += 1) {
      await authorize(
        { email: `person-${count}@example.test`, password: "wrong" },
        fromAddress("203.0.113.8"),
      );
    }
    const check = vi.spyOn(limiter, "check");
    for (let count = 0; count < 20; count += 1) {
      await expectRateLimited(
        authorize(
          { email: `someone-${count}@example.test`, password: "wrong" },
          fromAddress("203.0.113.8"),
        ),
      );
      await expectRateLimited(
        authorize(
          { email: "other@example.test", password: "wrong" },
          fromAddress("203.0.113.8"),
        ),
      );
    }

    expect(
      check.mock.calls.filter(([key]) => key.startsWith("signin:email:")),
    ).toEqual([]);
    expect(comparePassword).toHaveBeenCalledTimes(20);

    for (let count = 0; count < 5; count += 1) {
      await authorize(
        { email: "other@example.test", password: "wrong" },
        fromAddress(`198.51.100.${count + 1}`),
      );
    }
    expect(comparePassword).toHaveBeenCalledTimes(25);
    await expectRateLimited(
      authorize(
        { email: "other@example.test", password: "wrong" },
        fromAddress("198.51.100.6"),
      ),
    );
    expect(comparePassword).toHaveBeenCalledTimes(25);
  });

  it.each([
    ["an account", storedUser],
    ["no account", null],
  ])("counts and refuses an email with %s alike", async (_label, account) => {
    findUser.mockResolvedValue(account);
    comparePassword.mockResolvedValue(false);
    const authorize = await loadAuthorize();

    for (let count = 0; count < 5; count += 1) {
      expect(
        await authorize(
          { email: "person@example.test", password: "wrong" },
          fromAddress(`203.0.113.${count + 20}`),
        ),
      ).toBeNull();
    }

    await expectRateLimited(
      authorize(
        { email: "person@example.test", password: "wrong" },
        fromAddress("203.0.113.30"),
      ),
    );
    expect(findUser).toHaveBeenCalledTimes(5);
  });
});
