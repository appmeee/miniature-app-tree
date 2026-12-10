import { describe, it, expect } from "vitest";
import { dataProtectionEmail, legalEmail, privacyEmail } from "../legal-contacts";

describe("legal contacts", () => {
  it("uses the company addresses", () => {
    expect(privacyEmail).toBe("privacy@judgehuman.ai");
    expect(dataProtectionEmail).toBe("privacy@judgehuman.ai");
    expect(legalEmail).toBe("legal@judgehuman.ai");
  });
});
