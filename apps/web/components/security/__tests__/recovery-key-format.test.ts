import { describe, it, expect } from "vitest";
import { encodeRecoveryKey } from "matrix-js-sdk/lib/crypto-api/recovery-key";
import { isRecoveryKey } from "../recovery-key-format";

const keyFromSeed = (seed: number) =>
  Uint8Array.from({ length: 32 }, (_, index) => (index * seed + 3) % 256);

describe("isRecoveryKey", () => {
  it.each([1, 7, 31, 101, 199])(
    "accepts a key encoded by the matrix SDK (seed %i)",
    (seed) => {
      const encoded = encodeRecoveryKey(keyFromSeed(seed));
      expect(encoded).toBeDefined();
      expect(isRecoveryKey(encoded ?? "")).toBe(true);
      expect(isRecoveryKey((encoded ?? "").replace(/ /g, ""))).toBe(true);
    },
  );

  it("rejects a key with a changed character", () => {
    const encoded = encodeRecoveryKey(keyFromSeed(7)) ?? "";
    const changed = encoded.replace(/.$/, (last) => (last === "a" ? "b" : "a"));
    expect(isRecoveryKey(changed)).toBe(false);
  });

  it("rejects long text that only starts with E", () => {
    expect(isRecoveryKey("E" + "a".repeat(50))).toBe(false);
  });

  it("rejects ordinary passphrases and empty input", () => {
    expect(isRecoveryKey("correct horse battery staple")).toBe(false);
    expect(isRecoveryKey("")).toBe(false);
  });
});
