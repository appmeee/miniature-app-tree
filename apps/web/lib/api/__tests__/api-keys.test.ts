import { createHmac } from "crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db/prisma", () => ({
  prisma: {},
}));

const loadApiKeys = () => import("../api-keys");

const expectedHash = (secret: string, rawKey: string) =>
  createHmac("sha256", secret).update(rawKey).digest("hex");

describe("api key hashing secret", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv("API_KEY_HMAC_SECRET", undefined);
    vi.stubEnv("ENCRYPTION_KEY", undefined);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  describe("in production with neither secret set", () => {
    beforeEach(() => {
      vi.stubEnv("NODE_ENV", "production");
    });

    it("imports without throwing", async () => {
      await expect(loadApiKeys()).resolves.toHaveProperty("hashApiKey");
    });

    it("throws when a key is hashed", async () => {
      const { hashApiKey } = await loadApiKeys();
      expect(() => hashApiKey("apk_example")).toThrow(
        "API_KEY_HMAC_SECRET or ENCRYPTION_KEY must be set in production",
      );
    });
  });

  it("hashes with API_KEY_HMAC_SECRET first", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("API_KEY_HMAC_SECRET", "hmac-value-for-tests");
    vi.stubEnv("ENCRYPTION_KEY", "encryption-value-for-tests");
    const { hashApiKey } = await loadApiKeys();
    expect(hashApiKey("apk_example")).toBe(
      expectedHash("hmac-value-for-tests", "apk_example"),
    );
  });

  it("falls back to ENCRYPTION_KEY", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("ENCRYPTION_KEY", "encryption-value-for-tests");
    const { hashApiKey } = await loadApiKeys();
    expect(hashApiKey("apk_example")).toBe(
      expectedHash("encryption-value-for-tests", "apk_example"),
    );
  });

  it("uses the development key outside production", async () => {
    vi.stubEnv("NODE_ENV", "development");
    const { hashApiKey } = await loadApiKeys();
    expect(hashApiKey("apk_example")).toBe(
      expectedHash("dev-only-insecure-key", "apk_example"),
    );
  });
});
