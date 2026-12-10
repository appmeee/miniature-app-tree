import { readFileSync } from "fs";
import { join } from "path";

export const repositoryRoot = join(process.cwd(), "..", "..");

export const setupPromptPath = join(repositoryRoot, "docs", "setup-prompt.md");

export function readSetupPrompt(): string {
  return readFileSync(setupPromptPath, "utf8");
}
