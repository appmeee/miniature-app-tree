import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { JWT } from "next-auth/jwt";

type SessionTokenCallback = (params: { token: JWT }) => Promise<JWT | null>;

const { captured, findUser, logAudit } = vi.hoisted(() => {
  const callbacks: { jwt?: SessionTokenCallback } = {};
  return { captured: callbacks, findUser: vi.fn(), logAudit: vi.fn() };
});

vi.mock("next-auth", () => ({
  CredentialsSignin: class CredentialsSignin extends Error {
    code = "credentials";
  },
  default: (config: { callbacks: { jwt: SessionTokenCallback } }) => {
    captured.jwt = config.callbacks.jwt;
    return {
      handlers: {},
      auth: vi.fn(),
      signIn: vi.fn(),
      signOut: vi.fn(),
    };
  },
}));

vi.mock("@auth/prisma-adapter", () => ({ PrismaAdapter: () => ({}) }));

vi.mock("@/lib/db/prisma", () => ({
  prisma: { user: { findUnique: findUser } },
}));

vi.mock("@/lib/monitoring/audit-logger", () => ({
  auditLogger: { log: logAudit },
}));

const capturedJwt = (): SessionTokenCallback => {
  if (!captured.jwt) {
    throw new Error("auth.ts set up no jwt callback");
  }
  return captured.jwt;
};

const refreshToken = async (token: JWT) => {
  await import("../auth");
  return capturedJwt()({ token });
};

describe("session version check in the Node-side jwt callback", () => {
  beforeEach(() => {
    vi.resetModules();
    captured.jwt = undefined;
    findUser.mockReset();
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.stubEnv("DATABASE_URL", "postgresql://app@db.example.test:5432/app");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("yields no session when the token's version is behind the stored one", async () => {
    findUser.mockResolvedValue({ tokenVersion: 2 });

    const token = await refreshToken({ id: "user-1", tokenVersion: 1 });

    expect(token).toBeNull();
    expect(findUser).toHaveBeenCalledWith({
      where: { id: "user-1" },
      select: { tokenVersion: true },
    });
  });

  it("keeps the session when the token's version is current", async () => {
    findUser.mockResolvedValue({ tokenVersion: 2 });

    const token = await refreshToken({ id: "user-1", tokenVersion: 2 });

    expect(token).toMatchObject({ id: "user-1", tokenVersion: 2 });
  });

  it("yields no session when the person no longer exists", async () => {
    findUser.mockResolvedValue(null);

    const token = await refreshToken({ id: "user-1", tokenVersion: 0 });

    expect(token).toBeNull();
  });

  it("never looks the version up on a site with no database", async () => {
    vi.stubEnv("DATABASE_URL", undefined);

    const token = await refreshToken({ id: "user-1", tokenVersion: 1 });

    expect(findUser).not.toHaveBeenCalled();
    expect(token).toMatchObject({ id: "user-1" });
  });

  it("keeps the session when the version lookup fails", async () => {
    findUser.mockRejectedValue(new Error("database unavailable"));

    const token = await refreshToken({ id: "user-1", tokenVersion: 1 });

    expect(token).toMatchObject({ id: "user-1", tokenVersion: 1 });
  });

  it("keeps a session whose token carries no version while the stored version is 0", async () => {
    findUser.mockResolvedValue({ tokenVersion: 0 });

    const token = await refreshToken({ id: "user-1" });

    expect(findUser).toHaveBeenCalledWith({
      where: { id: "user-1" },
      select: { tokenVersion: true },
    });
    expect(token).toMatchObject({ id: "user-1" });
  });

  it("ends a session whose token carries no version once the stored version has moved on", async () => {
    findUser.mockResolvedValue({ tokenVersion: 1 });

    const token = await refreshToken({ id: "user-1" });

    expect(token).toBeNull();
  });
});
