"use client";

import Link from "next/link";
import { CuteArrowLeftIcon } from "@/components/icons/cute-icons";
import { AppLogo } from "@/components/icons/app-logo";
import { useTranslation } from "@/lib/i18n";
import { AtmosphericBackground } from "@/components/ui/atmospheric-background";

export default function TermsPage() {
  const { t } = useTranslation();

  return (
    <div className="min-h-screen bg-background text-foreground">
      <AtmosphericBackground />
      {/* Header */}
      <header className="border-b border-black/5 dark:border-white/5">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center justify-between">
          <Link
            href="/"
            className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors"
          >
            <CuteArrowLeftIcon className="h-4 w-4" />
            <span className="text-sm">{t("legal.backToApp")}</span>
          </Link>
          <AppLogo size="sm" />
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-16">
        <h1 className="text-4xl font-bold mb-2">{t("legal.terms.title")}</h1>
        <p className="text-muted-foreground mb-12">
          {t("legal.terms.lastUpdated", { date: "February 2026" })}
        </p>

        <div className="prose prose dark:prose-invert max-w-none space-y-8">
          {/* Important Notice Banner */}
          <div className="bg-red-50 dark:bg-red-950/30 p-6 rounded-xl border border-red-200 dark:border-red-800">
            <p className="text-red-800 dark:text-red-300 font-medium text-sm">
              {t("legal.terms.importantNotice")}
            </p>
          </div>

          {/* Section 1: Acceptance of Terms */}
          <section>
            <h2 className="text-2xl font-semibold mb-4 text-brand-600 dark:text-brand-400">
              {t("legal.terms.sections.acceptance.title")}
            </h2>
            <p className="text-muted-foreground leading-relaxed">
              {t("legal.terms.sections.acceptance.content")}
            </p>
          </section>

          {/* Section 2: Description of Service */}
          <section>
            <h2 className="text-2xl font-semibold mb-4 text-brand-600 dark:text-brand-400">
              {t("legal.terms.sections.descriptionOfService.title")}
            </h2>
            <p className="text-muted-foreground leading-relaxed">
              {t("legal.terms.sections.descriptionOfService.content")}
            </p>
          </section>

          {/* Section 3: Eligibility */}
          <section>
            <h2 className="text-2xl font-semibold mb-4 text-brand-600 dark:text-brand-400">
              {t("legal.terms.sections.eligibility.title")}
            </h2>
            <p className="text-muted-foreground leading-relaxed">
              {t("legal.terms.sections.eligibility.content")}
            </p>
          </section>

          {/* Section 4: User Accounts */}
          <section>
            <h2 className="text-2xl font-semibold mb-4 text-brand-600 dark:text-brand-400">
              {t("legal.terms.sections.userAccounts.title")}
            </h2>
            <div className="space-y-4 text-muted-foreground">
              <p className="leading-relaxed">
                {t("legal.terms.sections.userAccounts.intro")}
              </p>
              <ul className="list-disc list-inside space-y-2">
                <li>
                  {t("legal.terms.sections.userAccounts.items.credentials")}
                </li>
                <li>
                  {t("legal.terms.sections.userAccounts.items.activities")}
                </li>
                <li>{t("legal.terms.sections.userAccounts.items.notify")}</li>
                <li>{t("legal.terms.sections.userAccounts.items.accuracy")}</li>
              </ul>
              <p className="leading-relaxed mt-4">
                {t("legal.terms.sections.userAccounts.termination")}
              </p>
            </div>
          </section>

          {/* Section 5: Connected Third-Party Services */}
          <section>
            <h2 className="text-2xl font-semibold mb-4 text-brand-600 dark:text-brand-400">
              {t("legal.terms.sections.connectedServices.title")}
            </h2>
            <p className="text-muted-foreground leading-relaxed mb-4">
              {t("legal.terms.sections.connectedServices.intro")}
            </p>
            <ul className="list-disc list-inside space-y-2 text-muted-foreground">
              <li>
                {t("legal.terms.sections.connectedServices.items.authorize")}
              </li>
              <li>
                {t("legal.terms.sections.connectedServices.items.boundByTerms")}
              </li>
              <li>
                {t("legal.terms.sections.connectedServices.items.disconnect")}
              </li>
              <li>
                <strong>
                  {t(
                    "legal.terms.sections.connectedServices.items.notResponsible",
                  )}
                </strong>
              </li>
              <li>
                <strong>
                  {t("legal.terms.sections.connectedServices.items.notLiable")}
                </strong>
              </li>
              <li>
                {t("legal.terms.sections.connectedServices.items.googleApi")}
              </li>
            </ul>
            <div className="bg-black/[0.02] dark:bg-white/5 p-4 rounded-lg mt-4 text-sm space-y-3">
              <p>
                <strong>Apple/iMessage:</strong>{" "}
                {t("legal.terms.sections.connectedServices.appleDisclaimer")}
              </p>
              <p>
                <strong>Meta (WhatsApp, Instagram, Messenger):</strong>{" "}
                {t("legal.terms.sections.connectedServices.metaDisclaimer")}
              </p>
              <p>
                <strong>Google (Gmail, Google Messages, Google Voice):</strong>{" "}
                {t("legal.terms.sections.connectedServices.googleDisclaimer")}
              </p>
              <p>
                <strong>Microsoft (LinkedIn, Outlook, Teams):</strong>{" "}
                {t("legal.terms.sections.connectedServices.microsoftDisclaimer")}
              </p>
              <p>
                <strong>Discord:</strong>{" "}
                {t("legal.terms.sections.connectedServices.discordDisclaimer")}
              </p>
              <p>
                <strong>Slack:</strong>{" "}
                {t("legal.terms.sections.connectedServices.slackDisclaimer")}
              </p>
              <p>
                <strong>Signal:</strong>{" "}
                {t("legal.terms.sections.connectedServices.signalDisclaimer")}
              </p>
              <p>
                <strong>Telegram:</strong>{" "}
                {t("legal.terms.sections.connectedServices.telegramDisclaimer")}
              </p>
            </div>
          </section>

          {/* Section 6: Acceptable Use Policy */}
          <section>
            <h2 className="text-2xl font-semibold mb-4 text-brand-600 dark:text-brand-400">
              {t("legal.terms.sections.acceptableUse.title")}
            </h2>
            <p className="text-muted-foreground leading-relaxed mb-4">
              {t("legal.terms.sections.acceptableUse.intro")}
            </p>
            <ul className="list-disc list-inside space-y-2 text-muted-foreground">
              <li>
                {t("legal.terms.sections.acceptableUse.items.violateLaws")}
              </li>
              <li>{t("legal.terms.sections.acceptableUse.items.spam")}</li>
              <li>
                {t("legal.terms.sections.acceptableUse.items.unauthorized")}
              </li>
              <li>{t("legal.terms.sections.acceptableUse.items.interfere")}</li>
              <li>
                {t("legal.terms.sections.acceptableUse.items.reverseEngineer")}
              </li>
              <li>{t("legal.terms.sections.acceptableUse.items.bots")}</li>
              <li>{t("legal.terms.sections.acceptableUse.items.harass")}</li>
              <li>{t("legal.terms.sections.acceptableUse.items.malware")}</li>
              <li>
                {t("legal.terms.sections.acceptableUse.items.circumvent")}
              </li>
              <li>
                {t("legal.terms.sections.acceptableUse.items.fraudulent")}
              </li>
            </ul>
            <p className="text-muted-foreground mt-4">
              {t("legal.terms.sections.acceptableUse.violation")}
            </p>
          </section>

          {/* Section 7: AI Features and Generated Content */}
          <section>
            <h2 className="text-2xl font-semibold mb-4 text-brand-600 dark:text-brand-400">
              {t("legal.terms.sections.aiFeatures.title")}
            </h2>
            <p className="text-muted-foreground leading-relaxed mb-4">
              {t("legal.terms.sections.aiFeatures.intro")}
            </p>
            <ul className="list-disc list-inside space-y-2 text-muted-foreground">
              <li>{t("legal.terms.sections.aiFeatures.items.errors")}</li>
              <li>
                <strong>
                  {t("legal.terms.sections.aiFeatures.items.responsible")}
                </strong>
              </li>
              <li>{t("legal.terms.sections.aiFeatures.items.modified")}</li>
              <li>{t("legal.terms.sections.aiFeatures.items.thirdParty")}</li>
              <li>{t("legal.terms.sections.aiFeatures.items.noGuarantee")}</li>
              <li>
                <strong>
                  {t("legal.terms.sections.aiFeatures.items.notLiable")}
                </strong>
              </li>
            </ul>
          </section>

          {/* Section 8: Third-Party Agents (OpenClaw) */}
          <section className="bg-amber-50 dark:bg-amber-950/30 p-6 rounded-xl border border-amber-200 dark:border-amber-800">
            <h2 className="text-2xl font-semibold mb-4 text-amber-700 dark:text-amber-400">
              {t("legal.terms.sections.thirdPartyAgents.title")}
            </h2>
            <p className="text-foreground/80 dark:text-foreground/80 leading-relaxed mb-4">
              {t("legal.terms.sections.thirdPartyAgents.intro")}
            </p>
            <ul className="list-disc list-inside space-y-2 text-foreground/80 dark:text-foreground/80">
              <li>{t("legal.terms.sections.thirdPartyAgents.items.userResponsibility")}</li>
              <li>
                <strong>{t("legal.terms.sections.thirdPartyAgents.items.noEndorsement")}</strong>
              </li>
              <li>{t("legal.terms.sections.thirdPartyAgents.items.securityGuidance")}</li>
              <li>{t("legal.terms.sections.thirdPartyAgents.items.agentActions")}</li>
              <li>{t("legal.terms.sections.thirdPartyAgents.items.dataAccess")}</li>
              <li>
                <strong>{t("legal.terms.sections.thirdPartyAgents.items.noLiability")}</strong>
              </li>
              <li>{t("legal.terms.sections.thirdPartyAgents.items.terminationRight")}</li>
              <li>{t("legal.terms.sections.thirdPartyAgents.items.noGuarantee")}</li>
            </ul>
            <div className="mt-4 p-4 bg-red-100 dark:bg-red-950/50 rounded-lg border border-red-300 dark:border-red-800">
              <p className="text-red-800 dark:text-red-300 text-sm font-medium">
                {t("legal.terms.sections.thirdPartyAgents.warning")}
              </p>
            </div>
          </section>

          {/* Section 9: Intellectual Property */}
          <section>
            <h2 className="text-2xl font-semibold mb-4 text-brand-600 dark:text-brand-400">
              {t("legal.terms.sections.intellectualProperty.title")}
            </h2>
            <div className="space-y-4 text-muted-foreground">
              <p className="leading-relaxed">
                <strong>
                  {t(
                    "legal.terms.sections.intellectualProperty.ourProperty.label",
                  )}
                </strong>{" "}
                {t(
                  "legal.terms.sections.intellectualProperty.ourProperty.content",
                )}
              </p>
              <p className="leading-relaxed">
                <strong>
                  {t(
                    "legal.terms.sections.intellectualProperty.yourContent.label",
                  )}
                </strong>{" "}
                {t(
                  "legal.terms.sections.intellectualProperty.yourContent.content",
                )}
              </p>
              <p className="leading-relaxed">
                <strong>
                  {t(
                    "legal.terms.sections.intellectualProperty.feedback.label",
                  )}
                </strong>{" "}
                {t(
                  "legal.terms.sections.intellectualProperty.feedback.content",
                )}
              </p>
            </div>
          </section>

          {/* Section 9: Beta/Pre-Release Software */}
          <section>
            <h2 className="text-2xl font-semibold mb-4 text-brand-600 dark:text-brand-400">
              {t("legal.terms.sections.betaSoftware.title")}
            </h2>
            <div className="bg-amber-50 dark:bg-amber-950/30 p-4 rounded-lg border border-amber-200 dark:border-amber-800">
              <p className="text-foreground/80 dark:text-foreground/80 leading-relaxed">
                {t("legal.terms.sections.betaSoftware.content")}
              </p>
            </div>
          </section>

          {/* Section 10: Account Termination */}
          <section>
            <h2 className="text-2xl font-semibold mb-4 text-brand-600 dark:text-brand-400">
              {t("legal.terms.sections.accountTermination.title")}
            </h2>
            <div className="space-y-4 text-muted-foreground">
              <p className="leading-relaxed">
                <strong>
                  {t("legal.terms.sections.accountTermination.byYou.label")}
                </strong>{" "}
                {t("legal.terms.sections.accountTermination.byYou.content")}
              </p>
              <p className="leading-relaxed">
                <strong>
                  {t("legal.terms.sections.accountTermination.byUs.label")}
                </strong>{" "}
                {t("legal.terms.sections.accountTermination.byUs.content")}
              </p>
              <ul className="list-disc list-inside space-y-1 ml-4">
                <li>
                  {t(
                    "legal.terms.sections.accountTermination.reasons.violation",
                  )}
                </li>
                <li>
                  {t(
                    "legal.terms.sections.accountTermination.reasons.fraudulent",
                  )}
                </li>
                <li>
                  {t(
                    "legal.terms.sections.accountTermination.reasons.inactivity",
                  )}
                </li>
                <li>
                  {t(
                    "legal.terms.sections.accountTermination.reasons.discontinuation",
                  )}
                </li>
              </ul>
              <p className="leading-relaxed mt-4">
                {t("legal.terms.sections.accountTermination.effect")}
              </p>
            </div>
          </section>

          {/* Section 11: DISCLAIMER OF WARRANTIES */}
          <section className="bg-black/[0.03] dark:bg-white/[0.03] p-6 rounded-xl border border-black/10 dark:border-white/10">
            <h2 className="text-2xl font-semibold mb-4 text-foreground">
              {t("legal.terms.sections.disclaimerOfWarranties.title")}
            </h2>
            <p className="text-foreground/80 dark:text-foreground/80 leading-relaxed uppercase text-sm">
              {t("legal.terms.sections.disclaimerOfWarranties.content")}
            </p>
          </section>

          {/* Section 12: LIMITATION OF LIABILITY */}
          <section className="bg-black/[0.03] dark:bg-white/[0.03] p-6 rounded-xl border border-black/10 dark:border-white/10">
            <h2 className="text-2xl font-semibold mb-4 text-foreground">
              {t("legal.terms.sections.limitationOfLiability.title")}
            </h2>
            <p className="text-foreground/80 dark:text-foreground/80 leading-relaxed uppercase text-sm mb-4">
              {t("legal.terms.sections.limitationOfLiability.intro")}
            </p>
            <ul className="list-disc list-inside space-y-2 text-foreground/80 dark:text-foreground/80 text-sm uppercase">
              <li>
                {t("legal.terms.sections.limitationOfLiability.items.access")}
              </li>
              <li>
                {t("legal.terms.sections.limitationOfLiability.items.conduct")}
              </li>
              <li>
                {t("legal.terms.sections.limitationOfLiability.items.content")}
              </li>
              <li>
                {t(
                  "legal.terms.sections.limitationOfLiability.items.unauthorized",
                )}
              </li>
              <li>
                {t("legal.terms.sections.limitationOfLiability.items.errors")}
              </li>
              <li>
                {t("legal.terms.sections.limitationOfLiability.items.injury")}
              </li>
              <li>
                {t(
                  "legal.terms.sections.limitationOfLiability.items.interruption",
                )}
              </li>
              <li>
                {t("legal.terms.sections.limitationOfLiability.items.bugs")}
              </li>
              <li>
                {t(
                  "legal.terms.sections.limitationOfLiability.items.thirdParty",
                )}
              </li>
            </ul>
            <p className="text-foreground/80 dark:text-foreground/80 leading-relaxed uppercase text-sm mt-4">
              {t("legal.terms.sections.limitationOfLiability.cap")}
            </p>
            <p className="text-foreground/80 dark:text-foreground/80 leading-relaxed text-sm mt-4 normal-case">
              {t("legal.terms.sections.limitationOfLiability.jurisdictionNote")}
            </p>
          </section>

          {/* Section 13: Indemnification */}
          <section>
            <h2 className="text-2xl font-semibold mb-4 text-brand-600 dark:text-brand-400">
              {t("legal.terms.sections.indemnification.title")}
            </h2>
            <p className="text-muted-foreground leading-relaxed">
              {t("legal.terms.sections.indemnification.content")}
            </p>
          </section>

          {/* Section 14: Force Majeure */}
          <section>
            <h2 className="text-2xl font-semibold mb-4 text-brand-600 dark:text-brand-400">
              {t("legal.terms.sections.forceMajeure.title")}
            </h2>
            <p className="text-muted-foreground leading-relaxed">
              {t("legal.terms.sections.forceMajeure.content")}
            </p>
          </section>

          {/* Section 15: Dispute Resolution and Arbitration */}
          <section className="bg-red-50 dark:bg-red-950/30 p-6 rounded-xl border border-red-200 dark:border-red-800">
            <h2 className="text-2xl font-semibold mb-4 text-red-700 dark:text-red-400">
              {t("legal.terms.sections.disputeResolution.title")}
            </h2>
            <div className="space-y-4 text-foreground/80 dark:text-foreground/80">
              <p className="leading-relaxed">
                <strong>
                  {t("legal.terms.sections.disputeResolution.informal.label")}
                </strong>{" "}
                {t("legal.terms.sections.disputeResolution.informal.content", {
                  email: "legal@appmeee.com",
                })}
              </p>
              <p className="leading-relaxed">
                <strong>
                  {t(
                    "legal.terms.sections.disputeResolution.arbitration.label",
                  )}
                </strong>{" "}
                {t(
                  "legal.terms.sections.disputeResolution.arbitration.content",
                )}
              </p>
              <p className="leading-relaxed font-bold text-red-800 dark:text-red-300">
                {t("legal.terms.sections.disputeResolution.classActionWaiver")}
              </p>
              <p className="leading-relaxed text-sm">
                <strong>
                  {t("legal.terms.sections.disputeResolution.exceptions.label")}
                </strong>{" "}
                {t("legal.terms.sections.disputeResolution.exceptions.content")}
              </p>
              <p className="leading-relaxed text-sm">
                <strong>
                  {t("legal.terms.sections.disputeResolution.optOut.label")}
                </strong>{" "}
                {t("legal.terms.sections.disputeResolution.optOut.content", {
                  email: "legal@appmeee.com",
                })}
              </p>
            </div>
          </section>

          {/* Section 16: Governing Law and Jurisdiction */}
          <section>
            <h2 className="text-2xl font-semibold mb-4 text-brand-600 dark:text-brand-400">
              {t("legal.terms.sections.governingLaw.title")}
            </h2>
            <p className="text-muted-foreground leading-relaxed">
              {t("legal.terms.sections.governingLaw.content")}
            </p>
          </section>

          {/* Section 17: Export Compliance */}
          <section>
            <h2 className="text-2xl font-semibold mb-4 text-brand-600 dark:text-brand-400">
              {t("legal.terms.sections.exportCompliance.title")}
            </h2>
            <p className="text-muted-foreground leading-relaxed">
              {t("legal.terms.sections.exportCompliance.content")}
            </p>
          </section>

          {/* Section 18: General Provisions */}
          <section>
            <h2 className="text-2xl font-semibold mb-4 text-brand-600 dark:text-brand-400">
              {t("legal.terms.sections.generalProvisions.title")}
            </h2>
            <div className="space-y-4 text-muted-foreground">
              <p className="leading-relaxed">
                <strong>
                  {t(
                    "legal.terms.sections.generalProvisions.entireAgreement.label",
                  )}
                </strong>{" "}
                {t(
                  "legal.terms.sections.generalProvisions.entireAgreement.content",
                )}
              </p>
              <p className="leading-relaxed">
                <strong>
                  {t(
                    "legal.terms.sections.generalProvisions.severability.label",
                  )}
                </strong>{" "}
                {t(
                  "legal.terms.sections.generalProvisions.severability.content",
                )}
              </p>
              <p className="leading-relaxed">
                <strong>
                  {t("legal.terms.sections.generalProvisions.waiver.label")}
                </strong>{" "}
                {t("legal.terms.sections.generalProvisions.waiver.content")}
              </p>
              <p className="leading-relaxed">
                <strong>
                  {t("legal.terms.sections.generalProvisions.assignment.label")}
                </strong>{" "}
                {t("legal.terms.sections.generalProvisions.assignment.content")}
              </p>
              <p className="leading-relaxed">
                <strong>
                  {t("legal.terms.sections.generalProvisions.notices.label")}
                </strong>{" "}
                {t("legal.terms.sections.generalProvisions.notices.content")}
              </p>
              <p className="leading-relaxed">
                <strong>
                  {t(
                    "legal.terms.sections.generalProvisions.noThirdParty.label",
                  )}
                </strong>{" "}
                {t(
                  "legal.terms.sections.generalProvisions.noThirdParty.content",
                )}
              </p>
            </div>
          </section>

          {/* Section 19: Changes to Terms */}
          <section>
            <h2 className="text-2xl font-semibold mb-4 text-brand-600 dark:text-brand-400">
              {t("legal.terms.sections.changesToTerms.title")}
            </h2>
            <p className="text-muted-foreground leading-relaxed">
              {t("legal.terms.sections.changesToTerms.content")}
            </p>
          </section>

          {/* Section 20: Contact Information */}
          <section>
            <h2 className="text-2xl font-semibold mb-4 text-brand-600 dark:text-brand-400">
              {t("legal.terms.sections.contactInformation.title")}
            </h2>
            <div className="text-muted-foreground space-y-2">
              <p className="leading-relaxed">
                {t("legal.terms.sections.contactInformation.intro")}
              </p>
              <div className="bg-black/[0.02] dark:bg-white/5 p-4 rounded-lg mt-4">
                <p>
                  <strong>
                    {t("legal.terms.sections.contactInformation.companyName")}
                  </strong>
                </p>
                <p>{t("legal.terms.sections.contactInformation.department")}</p>
                <p>
                  {t("legal.terms.sections.contactInformation.emailLabel")}{" "}
                  <a
                    href={`mailto:${t("legal.terms.sections.contactInformation.email")}`}
                    className="text-brand-600 dark:text-brand-400 hover:underline"
                  >
                    {t("legal.terms.sections.contactInformation.email")}
                  </a>
                </p>
              </div>
            </div>
          </section>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-black/5 dark:border-white/5 py-8 mt-12">
        <div className="max-w-4xl mx-auto px-4 text-center text-sm text-muted-foreground">
          <p>
            {t("legal.footer.copyright", {
              year: new Date().getFullYear().toString(),
            })}
          </p>
        </div>
      </footer>
    </div>
  );
}
