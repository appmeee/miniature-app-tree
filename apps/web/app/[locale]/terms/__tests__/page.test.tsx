import { describe, it, expect } from "vitest";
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
});
