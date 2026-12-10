import { describe, it, expect } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const dictionariesDirectory = join(__dirname, "..", "dictionaries");
const dictionaryFiles = readdirSync(dictionariesDirectory).filter((name) => name.endsWith(".json"));
const retiredAddresses = ["privacy@appmeee.com", "dpo@appmeee.com", "legal@appmeee.com"];

describe("dictionary legal addresses", () => {
  it("covers all seven dictionaries", () => {
    expect(dictionaryFiles).toHaveLength(7);
  });

  it.each(dictionaryFiles)("%s holds none of the retired legal addresses", (file) => {
    const content = readFileSync(join(dictionariesDirectory, file), "utf8");
    const found = retiredAddresses.filter((address) => content.includes(address));
    expect(found).toEqual([]);
  });
});
