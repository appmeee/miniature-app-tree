import { evaluateRules, type EmailContext } from "./auto-bcc";

/**
 * Merge user-provided BCCs with rule-generated BCCs, deduplicating case-insensitively.
 */
export function mergeWithAutoBcc(
  userBcc: string[],
  ruleBcc: string[],
): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const addr of [...userBcc, ...ruleBcc]) {
    const lower = addr.toLowerCase();
    if (!seen.has(lower)) {
      seen.add(lower);
      result.push(addr);
    }
  }

  return result;
}

/**
 * Evaluate auto-BCC rules for a user and merge with any user-provided BCCs.
 * Gracefully falls back to user BCCs only if rule evaluation fails.
 */
export async function applyAutoBccRules(
  userId: string,
  emailContext: EmailContext,
  userBcc: string[] = [],
): Promise<string[]> {
  try {
    const ruleBcc = await evaluateRules(userId, emailContext);
    return mergeWithAutoBcc(userBcc, ruleBcc);
  } catch (error) {
    console.error(
      "[AutoBCC] Rule evaluation failed, using user BCCs only:",
      error,
    );
    return userBcc;
  }
}
