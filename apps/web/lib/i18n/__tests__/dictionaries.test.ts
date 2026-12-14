import { describe, it, expect } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { AI_CONNECTION_FAILURES } from "@/lib/ai/connection-errors";

const dictionaryDirectory = path.join(__dirname, "..", "dictionaries");
const dictionaryFiles = readdirSync(dictionaryDirectory).filter((file) => file.endsWith(".json"));

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const collectKeys = (value: unknown, prefix = ""): string[] => {
  if (!isRecord(value)) return [prefix];
  return Object.entries(value).flatMap(([key, child]) =>
    collectKeys(child, prefix ? `${prefix}.${key}` : key),
  );
};

const loadDictionary = (file: string): unknown =>
  JSON.parse(readFileSync(path.join(dictionaryDirectory, file), "utf8"));

const loadPricingKeys = (file: string): string[] => {
  const dictionary = loadDictionary(file);
  if (!isRecord(dictionary)) return [];
  return collectKeys(dictionary.pricing).sort();
};

const loadAIConnectionSection = (file: string): unknown => {
  const dictionary = loadDictionary(file);
  if (!isRecord(dictionary) || !isRecord(dictionary.settings)) return undefined;
  return dictionary.settings.ai;
};

const collectValues = (value: unknown): string[] => {
  if (typeof value === "string") return [value];
  if (!isRecord(value)) return [];
  return Object.values(value).flatMap(collectValues);
};

describe("dictionaries", () => {
  it("has seven dictionary files", () => {
    expect(dictionaryFiles).toHaveLength(7);
  });

  it.each(dictionaryFiles)("%s parses", (file) => {
    expect(() => loadDictionary(file)).not.toThrow();
  });

  it.each(dictionaryFiles.filter((file) => file !== "en.json"))(
    "%s has the same pricing keys as en.json",
    (file) => {
      expect(loadPricingKeys(file)).toEqual(loadPricingKeys("en.json"));
    },
  );

  it.each(dictionaryFiles)("%s has no subscription plan pricing keys", (file) => {
    const keys = loadPricingKeys(file);
    expect(keys.length).toBeGreaterThan(0);
    for (const removed of ["billing", "plans", "comparison", "features", "categories", "timeValues", "cta"]) {
      expect(keys.some((key) => key.startsWith(`${removed}.`))).toBe(false);
    }
  });

  it.each(dictionaryFiles.filter((file) => file !== "en.json"))(
    "%s has the same AI connection keys as en.json",
    (file) => {
      expect(collectKeys(loadAIConnectionSection(file)).sort()).toEqual(
        collectKeys(loadAIConnectionSection("en.json")).sort(),
      );
    },
  );

  it("en.json explains every reason the server gives for a failed AI connection", () => {
    const keys = collectKeys(loadAIConnectionSection("en.json"));
    for (const reason of AI_CONNECTION_FAILURES) {
      expect(keys).toContain(`errors.${reason}`);
    }
  });

  it.each(dictionaryFiles)(
    "%s words connecting an AI without plan or hosting terms",
    (file) => {
      const values = collectValues(loadAIConnectionSection(file));
      expect(values.length).toBeGreaterThan(0);
      for (const value of values) {
        expect(value).not.toMatch(/\b(pro|plan|plans|upgrade|cloud)\b/i);
      }
    },
  );

  it.each(dictionaryFiles)("%s has the contact form failure lines", (file) => {
    const dictionary = loadDictionary(file);
    const contact = isRecord(dictionary) ? dictionary.contact : undefined;
    expect(collectKeys(contact).sort()).toEqual(
      [
        "eyebrow",
        "intro",
        "interests.setup",
        "interests.setupTeam",
        "interests.partnership",
        "interests.other",
        "sendFailed",
        "sendFailedWriteTo",
        "sentMessage",
        "sentSetupAction",
      ].sort(),
    );
    if (!isRecord(contact)) return;
    expect(contact.sendFailed).toEqual(expect.any(String));
    expect(contact.sendFailedWriteTo).toEqual(expect.stringContaining("{{email}}"));
  });

  it.each(dictionaryFiles)("%s has the exit focus mode label", (file) => {
    const dictionary = loadDictionary(file);
    const common = isRecord(dictionary) ? dictionary.common : undefined;
    const label = isRecord(common) ? common.exitFocusMode : undefined;
    expect(label).toBe("Exit Focus Mode");
  });

  it("has the English contact page text in every dictionary", () => {
    for (const file of dictionaryFiles) {
      const dictionary = loadDictionary(file);
      const contact = isRecord(dictionary) ? dictionary.contact : undefined;
      expect(contact).toMatchObject({
        sentMessage:
          "Thanks for reaching out. We will get back to you within 1 business day. We've sent a confirmation to your email.",
        sentSetupAction: "Set it up yourself",
        eyebrow: "Setup & contact",
        intro:
          "Tell us what you want set up, or ask us anything about running AppMeee yourself.",
        interests: {
          setup: "Set it up for me",
          setupTeam: "Set it up for my team",
          partnership: "Partnership",
          other: "Something else",
        },
      });
    }
  });

  it.each(dictionaryFiles)("%s says when sign-in attempts are over the limit", (file) => {
    const dictionary = loadDictionary(file);
    const auth = isRecord(dictionary) ? dictionary.auth : undefined;
    const errors = isRecord(auth) ? auth.errors : undefined;

    expect(isRecord(errors) ? errors.tooManyAttempts : undefined).toBe(
      "Too many sign-in attempts. Wait a few minutes and try again.",
    );
  });
});
