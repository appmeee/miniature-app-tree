import { describe, it, expect } from "vitest";
import {
  waitlistConfirmationEmail,
  waitlistInviteEmail,
  verifyEmailTemplate,
  welcomeEmail,
  passwordResetEmail,
  passwordChangedEmail,
  contactSalesConfirmationEmail,
} from "../templates";

const year = new Date().getFullYear();
const copyrightLine = `© ${year} Judge Human, Inc. All rights reserved.`;

const emails: Array<[string, string]> = [
  ["waitlist confirmation", waitlistConfirmationEmail(3)],
  ["waitlist invite", waitlistInviteEmail("Sam")],
  ["verify email", verifyEmailTemplate("123456", "https://example.com/verify")],
  ["welcome", welcomeEmail("Sam")],
  ["password reset", passwordResetEmail("https://example.com/reset")],
  ["password changed", passwordChangedEmail()],
  ["contact sales confirmation", contactSalesConfirmationEmail("Sam")],
];

describe("email footers", () => {
  it.each(emails)("%s carries the one copyright line", (_name, html) => {
    expect(html).toContain(copyrightLine);
  });

  it.each(emails)("%s names no other company", (_name, html) => {
    expect(html).not.toMatch(/© 2025|Vox Match/);
  });
});
