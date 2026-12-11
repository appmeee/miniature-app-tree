import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import type { CredentialsConfig } from "next-auth/providers/credentials";

const { credentialsConfigs, findUser, comparePassword } = vi.hoisted(() => {
  const configs: Partial<CredentialsConfig>[] = [];
  return {
    credentialsConfigs: configs,
    findUser: vi.fn(),
    comparePassword: vi.fn(),
  };
});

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

const loadAuthorize = async () => {
  await import("../auth");
  const authorize = credentialsConfigs.at(-1)?.authorize;
  if (!authorize) {
    throw new Error("auth.ts set up no credentials authorize");
  }
  return authorize;
};

describe("a refused sign-in", () => {
  beforeEach(() => {
    vi.resetModules();
    credentialsConfigs.length = 0;
    findUser.mockResolvedValue({
      id: "user-1",
      email: "person@example.test",
      name: "Person",
      password: "stored-hash",
    });
    comparePassword.mockResolvedValue(false);
  });

  it("is the CredentialsSignin error from next-auth with the rate-limited code", async () => {
    const { CredentialsSignin } = await import("next-auth");
    const authorize = await loadAuthorize();
    const attempt = () =>
      authorize(
        { email: "person@example.test", password: "wrong" },
        new NextRequest("http://localhost/api/auth/callback/credentials", {
          method: "POST",
          headers: { "x-forwarded-for": "198.51.100.4" },
        }),
      );

    for (let count = 0; count < 5; count += 1) {
      expect(await attempt()).toBeNull();
    }
    const refusal = await Promise.resolve(attempt()).catch(
      (error: unknown) => error,
    );

    expect(refusal).toBeInstanceOf(CredentialsSignin);
    expect(refusal).toMatchObject({
      code: "rate_limited",
      type: "CredentialsSignin",
    });
  });
});
