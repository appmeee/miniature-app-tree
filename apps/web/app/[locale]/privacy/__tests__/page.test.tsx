import { describe, it, expect } from "vitest";
import { render } from "@testing-library/react";
import { I18nProvider } from "@/lib/i18n";
import en from "@/lib/i18n/dictionaries/en.json";
import { legalStrings, missingStrings } from "@/components/legal/__tests__/legal-coverage";
import PrivacyPage from "../page";

const unrenderedBeforeTheLayoutChange = [
  "legal.privacy.sections.informationWeCollect.connectedServices.items.messageSnippets",
  "legal.privacy.sections.informationWeCollect.connectedServices.items.labels",
  "legal.privacy.sections.informationWeCollect.connectedServices.items.recoveryKeys",
  "legal.privacy.sections.informationWeCollect.connectedServices.items.smartReplies",
  "legal.privacy.sections.dataSecurity.items.validationLayers",
  "legal.privacy.sections.dataSecurity.items.oauthAuth",
  "legal.privacy.sections.dataSecurity.labels.validationLayers",
  "legal.privacy.sections.dataSecurity.labels.oauthAuth",
  "legal.privacy.footer.copyright",
];

describe("PrivacyPage", () => {
  it("renders every string of the privacy text that was rendered before the layout change", () => {
    expect(legalStrings("privacy").length).toBeGreaterThan(0);
    const unexpectedlyMissing = missingStrings("privacy", <PrivacyPage />).filter(
      (path) => !unrenderedBeforeTheLayoutChange.includes(path),
    );
    expect(unexpectedlyMissing).toEqual([]);
  });

  it("links every contact to the company privacy address", () => {
    const { container } = render(
      <I18nProvider locale="en" dictionary={en}>
        <PrivacyPage />
      </I18nProvider>,
    );
    const mailLinks = Array.from(container.querySelectorAll('a[href^="mailto:"]'));
    expect(mailLinks.length).toBeGreaterThanOrEqual(4);
    mailLinks.forEach((link) => {
      expect(link.getAttribute("href")).toBe("mailto:privacy@judgehuman.ai");
      expect(link.textContent).toBe("privacy@judgehuman.ai");
    });
    expect(container.innerHTML).not.toContain("@appmeee.com");
  });
});
