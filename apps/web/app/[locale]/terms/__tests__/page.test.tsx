import { describe, it, expect } from "vitest";
import { render } from "@testing-library/react";
import { I18nProvider } from "@/lib/i18n";
import en from "@/lib/i18n/dictionaries/en.json";
import { legalStrings, missingStrings } from "@/components/legal/__tests__/legal-coverage";
import TermsPage from "../page";

const unrenderedBeforeTheLayoutChange = [
  "legal.terms.sections.aiFeatures.trustLevels.manual",
  "legal.terms.sections.aiFeatures.trustLevels.semiAuto",
  "legal.terms.sections.aiFeatures.trustLevels.fullAuto",
  "legal.terms.sections.aiFeatures.trustLevelsIntro",
  "legal.terms.sections.aiFeatures.acknowledgments",
  "legal.terms.sections.aiFeatures.items.youDecide",
  "legal.terms.sections.aiFeatures.items.fiveValidation",
];

describe("TermsPage", () => {
  it("renders every string of the terms text that was rendered before the layout change", () => {
    expect(legalStrings("terms").length).toBeGreaterThan(0);
    const unexpectedlyMissing = missingStrings("terms", <TermsPage />).filter(
      (path) => !unrenderedBeforeTheLayoutChange.includes(path),
    );
    expect(unexpectedlyMissing).toEqual([]);
  });

  it("shows the company legal address in the clauses and the contact block", () => {
    const { container } = render(
      <I18nProvider locale="en" dictionary={en}>
        <TermsPage />
      </I18nProvider>,
    );
    const text = container.textContent ?? "";
    const occurrences = text.split("legal@judgehuman.ai").length - 1;
    expect(occurrences).toBeGreaterThanOrEqual(3);
    expect(text).not.toContain("legal@appmeee.com");
    expect(container.innerHTML).not.toContain("@appmeee.com");
    const link = container.querySelector('a[href^="mailto:"]');
    expect(link?.getAttribute("href")).toBe("mailto:legal@judgehuman.ai");
  });
});
