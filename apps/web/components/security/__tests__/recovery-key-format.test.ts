import { describe, it, expect } from "vitest";
import {
  decodeRecoveryKey,
  encodeRecoveryKey,
} from "matrix-js-sdk/lib/crypto-api/recovery-key";
import {
  classifyRestoreInput,
  isRecoveryKey,
  withPlainSpacesOnly,
} from "../recovery-key-format";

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

const BASE58_ALPHABET =
  "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";

const sdkAccepts = (text: string) => {
  try {
    decodeRecoveryKey(text);
    return true;
  } catch {
    return false;
  }
};

const spacedKey = () => encodeRecoveryKey(keyFromSeed(31)) ?? "";
const unspacedKey = () => spacedKey().replace(/ /g, "");

const keyLeads = () => {
  const encodedFrom = (fill: number) =>
    (encodeRecoveryKey(new Uint8Array(32).fill(fill)) ?? "").replace(/ /g, "");
  const lowest = encodedFrom(0x00);
  const highest = encodedFrom(0xff);
  const thirdCharacters = BASE58_ALPHABET.slice(
    BASE58_ALPHABET.indexOf(lowest[2]),
    BASE58_ALPHABET.indexOf(highest[2]) + 1,
  );
  return { lowest, highest, thirdCharacters };
};

const substitutionsAt = (text: string, position: number) =>
  [...BASE58_ALPHABET]
    .filter((character) => character !== text[position])
    .map(
      (character) =>
        text.slice(0, position) + character + text.slice(position + 1),
    );

describe("classifyRestoreInput", () => {
  it.each([
    ["line breaks", "\n"],
    ["carriage return line breaks", "\r\n"],
    ["tabs", "\t"],
    ["non-breaking spaces", "\u00a0"],
    ["narrow non-breaking spaces", "\u202f"],
    ["zero-width spaces", "\u200b"],
    ["word joiners", "\u2060"],
    ["byte order marks", "\ufeff"],
    ["double spaces", "  "],
  ])("treats a key with %s between its groups as a recovery key", (_, gap) => {
    const variant = spacedKey().split(" ").join(gap);
    expect(classifyRestoreInput(variant)).toBe("recovery-key");
    expect(isRecoveryKey(variant)).toBe(true);
  });

  it.each([
    ["a zero-width space", "\u200b"],
    ["a zero-width joiner", "\u200d"],
    ["a non-breaking space", "\u00a0"],
  ])("treats a key with %s inside a group as a recovery key", (_, gap) => {
    const key = unspacedKey();
    const variant = key.slice(0, 10) + gap + key.slice(10);
    expect(classifyRestoreInput(variant)).toBe("recovery-key");
  });

  it("treats a key wrapped in odd whitespace as a recovery key", () => {
    const variant = `\u00a0\t${spacedKey()}\u200b\n`;
    expect(classifyRestoreInput(variant)).toBe("recovery-key");
  });

  it.each([
    ["line breaks", "\n"],
    ["tabs", "\t"],
    ["non-breaking spaces", "\u00a0"],
    ["zero-width spaces", "\u200b"],
  ])(
    "hands the matrix decoder a value it accepts when a key has %s",
    (_, gap) => {
      const variant = spacedKey().split(" ").join(` ${gap}`);
      expect(sdkAccepts(variant)).toBe(false);
      expect(sdkAccepts(withPlainSpacesOnly(variant))).toBe(true);
      expect(
        decodeRecoveryKey(withPlainSpacesOnly(variant)).every(
          (byte, index) => byte === keyFromSeed(31)[index],
        ),
      ).toBe(true);
    },
  );

  it("keeps the plain spaces of a key it hands to the matrix decoder", () => {
    const key = spacedKey();
    expect(withPlainSpacesOnly(key) === key).toBe(true);
  });

  it.each(Array.from({ length: 45 }, (_, index) => index + 3))(
    "calls every one-character change at position %i a mistyped key",
    (position) => {
      const variants = substitutionsAt(unspacedKey(), position);
      const mistyped = variants.filter((variant) => !sdkAccepts(variant));
      expect(mistyped.length).toBeGreaterThan(0);
      for (const variant of variants) {
        expect(classifyRestoreInput(variant)).toBe(
          sdkAccepts(variant) ? "recovery-key" : "mistyped-recovery-key",
        );
      }
    },
  );

  it("starts every key with Es and a third character between the lowest and highest key", () => {
    const leads = keyLeads();
    expect(leads.lowest.slice(0, 2)).toBe("Es");
    expect(leads.highest.slice(0, 2)).toBe("Es");
    expect(leads.thirdCharacters.length).toBeGreaterThan(0);
  });

  it("calls a change at position 2 a mistyped key only when a real key could have that character there", () => {
    const { thirdCharacters } = keyLeads();
    const key = unspacedKey();
    for (const variant of substitutionsAt(key, 2)) {
      const expected = sdkAccepts(variant)
        ? "recovery-key"
        : thirdCharacters.includes(variant[2])
          ? "mistyped-recovery-key"
          : "passphrase";
      expect(classifyRestoreInput(variant)).toBe(expected);
    }
  });

  it.each([0, 1])(
    "leaves a change in the leading Es at position %i to the passphrase path",
    (position) => {
      const variants = substitutionsAt(unspacedKey(), position);
      for (const variant of variants) {
        expect(classifyRestoreInput(variant)).toBe("passphrase");
      }
    },
  );

  it("calls a key with one character dropped or doubled a mistyped key", () => {
    const key = unspacedKey();
    const dropped = key.slice(0, 20) + key.slice(21);
    const doubled = key.slice(0, 20) + key[20] + key.slice(20);
    expect(classifyRestoreInput(dropped)).toBe("mistyped-recovery-key");
    expect(classifyRestoreInput(doubled)).toBe("mistyped-recovery-key");
  });

  it("treats a long sentence passphrase starting with E as a passphrase", () => {
    const passphrase =
      "Eat more greens and drink water every day for a happy heart";
    expect(passphrase.replace(/ /g, "").length).toBe(48);
    expect(
      [...passphrase.replace(/ /g, "")].every((character) =>
        BASE58_ALPHABET.includes(character),
      ),
    ).toBe(true);
    expect(classifyRestoreInput(passphrase)).toBe("passphrase");
  });

  it("treats a sentence passphrase starting with Es as a passphrase", () => {
    const passphrase =
      "Escape the city and run north with seven wise dogs at dawn";
    const joined = passphrase.replace(/ /g, "");
    expect(joined.length).toBe(47);
    expect(
      [...joined].every((character) => BASE58_ALPHABET.includes(character)),
    ).toBe(true);
    expect(classifyRestoreInput(passphrase)).toBe("passphrase");
  });

  it("still calls a made-up sentence shaped like a key a mistyped key", () => {
    const sentence = "EsTonia is where we went for our honeymoon in the summer";
    const joined = sentence.replace(/ /g, "");
    expect(joined.length).toBe(46);
    expect(classifyRestoreInput(sentence)).toBe("mistyped-recovery-key");
  });

  it("treats long text that only starts with E as a passphrase", () => {
    expect(classifyRestoreInput("E" + "a".repeat(50))).toBe("passphrase");
  });

  it("treats ordinary passphrases as passphrases", () => {
    expect(classifyRestoreInput("correct horse battery staple")).toBe(
      "passphrase",
    );
    expect(classifyRestoreInput("my-passphrase")).toBe("passphrase");
  });
});
