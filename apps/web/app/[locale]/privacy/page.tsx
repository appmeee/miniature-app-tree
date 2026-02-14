"use client";

import Link from "next/link";
import { CuteArrowLeftIcon } from "@/components/icons/cute-icons";
import { AppLogo } from "@/components/icons/app-logo";
import { useTranslation } from "@/lib/i18n";
import { AtmosphericBackground } from "@/components/ui/atmospheric-background";

export default function PrivacyPage() {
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
        <h1 className="text-4xl font-bold mb-2">{t("legal.privacy.title")}</h1>
        <p className="text-muted-foreground mb-12">
          {t("legal.privacy.lastUpdated", { date: "February 2026" })}
        </p>

        <div className="prose prose dark:prose-invert max-w-none space-y-8">
          {/* Section 1: Introduction */}
          <section>
            <h2 className="text-2xl font-semibold mb-4 text-brand-600 dark:text-brand-400">
              {t("legal.privacy.sections.introduction.title")}
            </h2>
            <p className="text-muted-foreground leading-relaxed">
              {t("legal.privacy.sections.introduction.content")}
            </p>
          </section>

          {/* Section 2: Information We Collect */}
          <section>
            <h2 className="text-2xl font-semibold mb-4 text-brand-600 dark:text-brand-400">
              {t("legal.privacy.sections.informationWeCollect.title")}
            </h2>
            <div className="space-y-4 text-muted-foreground">
              <div>
                <h3 className="text-lg font-medium text-foreground mb-2">
                  {t(
                    "legal.privacy.sections.informationWeCollect.accountInfo.title",
                  )}
                </h3>
                <p className="leading-relaxed">
                  {t(
                    "legal.privacy.sections.informationWeCollect.accountInfo.content",
                  )}
                </p>
              </div>
              <div>
                <h3 className="text-lg font-medium text-foreground mb-2">
                  {t(
                    "legal.privacy.sections.informationWeCollect.connectedServices.title",
                  )}
                </h3>
                <p className="leading-relaxed">
                  {t(
                    "legal.privacy.sections.informationWeCollect.connectedServices.content",
                  )}
                </p>
                <ul className="list-disc list-inside space-y-1 mt-2 ml-4">
                  <li>
                    {t(
                      "legal.privacy.sections.informationWeCollect.connectedServices.items.oauthTokens",
                    )}
                  </li>
                  <li>
                    {t(
                      "legal.privacy.sections.informationWeCollect.connectedServices.items.contactInfo",
                    )}
                  </li>
                  <li>
                    {t(
                      "legal.privacy.sections.informationWeCollect.connectedServices.items.channelData",
                    )}
                  </li>
                </ul>
                <p className="leading-relaxed mt-3 text-sm bg-green-50 dark:bg-green-950/30 p-3 rounded-lg border border-green-200 dark:border-green-800">
                  <strong>Important:</strong>{" "}
                  {t(
                    "legal.privacy.sections.informationWeCollect.connectedServices.important",
                  )}
                </p>
              </div>
              <div>
                <h3 className="text-lg font-medium text-foreground mb-2">
                  {t(
                    "legal.privacy.sections.informationWeCollect.serverLogs.title",
                  )}
                </h3>
                <p className="leading-relaxed">
                  {t(
                    "legal.privacy.sections.informationWeCollect.serverLogs.content",
                  )}
                </p>
              </div>
              <div>
                <h3 className="text-lg font-medium text-foreground mb-2">
                  {t(
                    "legal.privacy.sections.informationWeCollect.imessageData.title",
                  )}
                </h3>
                <p className="leading-relaxed">
                  {t(
                    "legal.privacy.sections.informationWeCollect.imessageData.content",
                  )}
                </p>
              </div>
              <div>
                <h3 className="text-lg font-medium text-foreground mb-2">
                  {t(
                    "legal.privacy.sections.informationWeCollect.cookies.title",
                  )}
                </h3>
                <p className="leading-relaxed">
                  {t(
                    "legal.privacy.sections.informationWeCollect.cookies.content",
                  )}
                </p>
                <ul className="list-disc list-inside space-y-1 mt-2 ml-4">
                  <li>
                    <strong>
                      {t(
                        "legal.privacy.sections.informationWeCollect.cookies.labels.session",
                      )}
                    </strong>{" "}
                    {t(
                      "legal.privacy.sections.informationWeCollect.cookies.items.session",
                    )}
                  </li>
                  <li>
                    <strong>
                      {t(
                        "legal.privacy.sections.informationWeCollect.cookies.labels.locale",
                      )}
                    </strong>{" "}
                    {t(
                      "legal.privacy.sections.informationWeCollect.cookies.items.locale",
                    )}
                  </li>
                </ul>
                <p className="leading-relaxed mt-3 text-sm bg-green-50 dark:bg-green-950/30 p-3 rounded-lg border border-green-200 dark:border-green-800">
                  {t(
                    "legal.privacy.sections.informationWeCollect.cookies.note",
                  )}
                </p>
              </div>
            </div>
          </section>

          {/* Section 3: Google API Limited Use Disclosure */}
          <section className="bg-blue-50 dark:bg-blue-950/30 p-6 rounded-xl border border-blue-200 dark:border-blue-800">
            <h2 className="text-2xl font-semibold mb-4 text-blue-700 dark:text-blue-400">
              {t("legal.privacy.sections.googleApi.title")}
            </h2>
            <p className="text-foreground/80 dark:text-foreground/80 leading-relaxed mb-4">
              {t("legal.privacy.sections.googleApi.intro")}{" "}
              <a
                href="https://developers.google.com/terms/api-services-user-data-policy"
                className="text-blue-600 hover:underline font-medium"
                target="_blank"
                rel="noopener noreferrer"
              >
                Google API Services User Data Policy
              </a>
              .
            </p>
            <div className="space-y-3 text-foreground/80 dark:text-foreground/80">
              <p className="font-medium text-foreground">
                {t("legal.privacy.sections.googleApi.specifically")}
              </p>
              <ul className="list-disc list-inside space-y-2 ml-4">
                <li>
                  <strong>
                    {t("legal.privacy.sections.googleApi.items.onlyUse")}
                  </strong>
                </li>
                <li>
                  <strong>
                    {t("legal.privacy.sections.googleApi.items.noTransfer")}
                  </strong>
                </li>
                <li>
                  <strong>
                    {t("legal.privacy.sections.googleApi.items.noAds")}
                  </strong>
                </li>
                <li>
                  <strong>
                    {t("legal.privacy.sections.googleApi.items.noHumanRead")}
                  </strong>
                </li>
              </ul>
              <p className="mt-4 text-sm bg-blue-100 dark:bg-blue-900/50 p-3 rounded-lg">
                <strong>Gmail Access:</strong>{" "}
                {t("legal.privacy.sections.googleApi.gmailAccess")}
              </p>
            </div>
          </section>

          {/* Section 4: How We Use Your Information */}
          <section>
            <h2 className="text-2xl font-semibold mb-4 text-brand-600 dark:text-brand-400">
              {t("legal.privacy.sections.howWeUse.title")}
            </h2>
            <ul className="list-disc list-inside space-y-2 text-muted-foreground">
              <li>{t("legal.privacy.sections.howWeUse.items.provide")}</li>
              <li>{t("legal.privacy.sections.howWeUse.items.fetch")}</li>
              <li>{t("legal.privacy.sections.howWeUse.items.ai")}</li>
              <li>
                {t("legal.privacy.sections.howWeUse.items.notifications")}
              </li>
              <li>{t("legal.privacy.sections.howWeUse.items.security")}</li>
              <li>{t("legal.privacy.sections.howWeUse.items.legal")}</li>
            </ul>
          </section>

          {/* Section 5: Third-Party Data Processors */}
          <section>
            <h2 className="text-2xl font-semibold mb-4 text-brand-600 dark:text-brand-400">
              {t("legal.privacy.sections.thirdParty.title")}
            </h2>
            <p className="text-muted-foreground leading-relaxed mb-4">
              {t("legal.privacy.sections.thirdParty.intro")}
            </p>
            <div className="space-y-3 text-muted-foreground">
              <div className="bg-black/[0.02] dark:bg-white/5 p-4 rounded-lg">
                <h4 className="font-medium text-foreground">
                  {t("legal.privacy.sections.thirdParty.cloudInfra.title")}
                </h4>
                <p className="text-sm mt-1">
                  {t("legal.privacy.sections.thirdParty.cloudInfra.content")}
                </p>
              </div>
              <div className="bg-black/[0.02] dark:bg-white/5 p-4 rounded-lg">
                <h4 className="font-medium text-foreground">
                  {t("legal.privacy.sections.thirdParty.aiServices.title")}
                </h4>
                <p className="text-sm mt-1">
                  {t("legal.privacy.sections.thirdParty.aiServices.content")}
                </p>
              </div>
              <div className="bg-black/[0.02] dark:bg-white/5 p-4 rounded-lg">
                <h4 className="font-medium text-foreground">
                  {t("legal.privacy.sections.thirdParty.matrix.title")}
                </h4>
                <p className="text-sm mt-1">
                  {t("legal.privacy.sections.thirdParty.matrix.content")}
                </p>
              </div>
            </div>
          </section>

          {/* Section 6: Data Security */}
          <section>
            <h2 className="text-2xl font-semibold mb-4 text-brand-600 dark:text-brand-400">
              {t("legal.privacy.sections.dataSecurity.title")}
            </h2>
            <p className="text-muted-foreground leading-relaxed mb-4">
              {t("legal.privacy.sections.dataSecurity.intro")}
            </p>
            <ul className="list-disc list-inside space-y-2 text-muted-foreground">
              <li>
                <strong>
                  {t(
                    "legal.privacy.sections.dataSecurity.labels.encryptionAtRest",
                  )}
                </strong>{" "}
                {t(
                  "legal.privacy.sections.dataSecurity.items.encryptionAtRest",
                )}
              </li>
              <li>
                <strong>
                  {t(
                    "legal.privacy.sections.dataSecurity.labels.encryptionInTransit",
                  )}
                </strong>{" "}
                {t(
                  "legal.privacy.sections.dataSecurity.items.encryptionInTransit",
                )}
              </li>
              <li>
                <strong>
                  {t("legal.privacy.sections.dataSecurity.labels.e2e")}
                </strong>{" "}
                {t("legal.privacy.sections.dataSecurity.items.e2e")}
              </li>
              <li>
                <strong>
                  {t(
                    "legal.privacy.sections.dataSecurity.labels.recoveryKeys",
                  )}
                </strong>{" "}
                {t("legal.privacy.sections.dataSecurity.items.recoveryKeys")}
              </li>
              <li>
                <strong>
                  {t(
                    "legal.privacy.sections.dataSecurity.labels.selfHostedInfra",
                  )}
                </strong>{" "}
                {t(
                  "legal.privacy.sections.dataSecurity.items.selfHostedInfra",
                )}
              </li>
              <li>
                <strong>
                  {t(
                    "legal.privacy.sections.dataSecurity.labels.securityHeaders",
                  )}
                </strong>{" "}
                {t(
                  "legal.privacy.sections.dataSecurity.items.securityHeaders",
                )}
              </li>
              <li>
                <strong>
                  {t(
                    "legal.privacy.sections.dataSecurity.labels.accessControls",
                  )}
                </strong>{" "}
                {t("legal.privacy.sections.dataSecurity.items.accessControls")}
              </li>
              <li>
                <strong>
                  {t(
                    "legal.privacy.sections.dataSecurity.labels.securityReviews",
                  )}
                </strong>{" "}
                {t("legal.privacy.sections.dataSecurity.items.securityReviews")}
              </li>
            </ul>
          </section>

          {/* Section 7: Data Retention and Deletion */}
          <section>
            <h2 className="text-2xl font-semibold mb-4 text-brand-600 dark:text-brand-400">
              {t("legal.privacy.sections.dataRetention.title")}
            </h2>
            <div className="space-y-4 text-muted-foreground">
              <p className="leading-relaxed">
                <strong>
                  {t(
                    "legal.privacy.sections.dataRetention.labels.activeAccounts",
                  )}
                </strong>{" "}
                {t("legal.privacy.sections.dataRetention.activeAccounts")}
              </p>
              <p className="leading-relaxed">
                <strong>
                  {t(
                    "legal.privacy.sections.dataRetention.labels.accountDeletion",
                  )}
                </strong>{" "}
                {t("legal.privacy.sections.dataRetention.accountDeletion")}
              </p>
              <p className="leading-relaxed">
                <strong>
                  {t("legal.privacy.sections.dataRetention.labels.messageData")}
                </strong>{" "}
                {t("legal.privacy.sections.dataRetention.messageData")}
              </p>
            </div>
          </section>

          {/* Section 8: Data Sharing and Disclosure */}
          <section>
            <h2 className="text-2xl font-semibold mb-4 text-brand-600 dark:text-brand-400">
              {t("legal.privacy.sections.dataSharing.title")}
            </h2>
            <p className="text-muted-foreground leading-relaxed mb-4">
              {t("legal.privacy.sections.dataSharing.intro")}
            </p>
            <ul className="list-disc list-inside space-y-2 text-muted-foreground">
              <li>
                <strong>
                  {t("legal.privacy.sections.dataSharing.labels.consent")}
                </strong>{" "}
                {t("legal.privacy.sections.dataSharing.items.consent")}
              </li>
              <li>
                <strong>
                  {t(
                    "legal.privacy.sections.dataSharing.labels.serviceProviders",
                  )}
                </strong>{" "}
                {t("legal.privacy.sections.dataSharing.items.serviceProviders")}
              </li>
              <li>
                <strong>
                  {t("legal.privacy.sections.dataSharing.labels.legal")}
                </strong>{" "}
                {t("legal.privacy.sections.dataSharing.items.legal")}
              </li>
              <li>
                <strong>
                  {t("legal.privacy.sections.dataSharing.labels.safety")}
                </strong>{" "}
                {t("legal.privacy.sections.dataSharing.items.safety")}
              </li>
              <li>
                <strong>
                  {t(
                    "legal.privacy.sections.dataSharing.labels.businessTransfers",
                  )}
                </strong>{" "}
                {t(
                  "legal.privacy.sections.dataSharing.items.businessTransfers",
                )}
              </li>
            </ul>
          </section>

          {/* Section 9: International Data Transfers */}
          <section>
            <h2 className="text-2xl font-semibold mb-4 text-brand-600 dark:text-brand-400">
              {t("legal.privacy.sections.internationalTransfers.title")}
            </h2>
            <p className="text-muted-foreground leading-relaxed">
              {t("legal.privacy.sections.internationalTransfers.content")}
            </p>
          </section>

          {/* Section 10: Your Privacy Rights */}
          <section>
            <h2 className="text-2xl font-semibold mb-4 text-brand-600 dark:text-brand-400">
              {t("legal.privacy.sections.privacyRights.title")}
            </h2>
            <p className="text-muted-foreground leading-relaxed mb-4">
              {t("legal.privacy.sections.privacyRights.intro")}
            </p>
            <ul className="list-disc list-inside space-y-2 text-muted-foreground">
              <li>
                <strong>
                  {t("legal.privacy.sections.privacyRights.labels.access")}
                </strong>{" "}
                {t("legal.privacy.sections.privacyRights.items.access")}
              </li>
              <li>
                <strong>
                  {t("legal.privacy.sections.privacyRights.labels.correction")}
                </strong>{" "}
                {t("legal.privacy.sections.privacyRights.items.correction")}
              </li>
              <li>
                <strong>
                  {t("legal.privacy.sections.privacyRights.labels.deletion")}
                </strong>{" "}
                {t("legal.privacy.sections.privacyRights.items.deletion")}
              </li>
              <li>
                <strong>
                  {t("legal.privacy.sections.privacyRights.labels.portability")}
                </strong>{" "}
                {t("legal.privacy.sections.privacyRights.items.portability")}
              </li>
              <li>
                <strong>
                  {t("legal.privacy.sections.privacyRights.labels.restriction")}
                </strong>{" "}
                {t("legal.privacy.sections.privacyRights.items.restriction")}
              </li>
              <li>
                <strong>
                  {t("legal.privacy.sections.privacyRights.labels.objection")}
                </strong>{" "}
                {t("legal.privacy.sections.privacyRights.items.objection")}
              </li>
              <li>
                <strong>
                  {t(
                    "legal.privacy.sections.privacyRights.labels.withdrawConsent",
                  )}
                </strong>{" "}
                {t(
                  "legal.privacy.sections.privacyRights.items.withdrawConsent",
                )}
              </li>
            </ul>
            <p className="text-muted-foreground mt-4">
              {t("legal.privacy.sections.privacyRights.contact")}{" "}
              <a
                href="mailto:privacy@appmeee.com"
                className="text-brand-600 dark:text-brand-400 hover:underline"
              >
                privacy@appmeee.com
              </a>
              .
            </p>
          </section>

          {/* Section 11: California Privacy Rights (CCPA) */}
          <section className="bg-amber-50 dark:bg-amber-950/30 p-6 rounded-xl border border-amber-200 dark:border-amber-800">
            <h2 className="text-2xl font-semibold mb-4 text-amber-700 dark:text-amber-400">
              {t("legal.privacy.sections.ccpa.title")}
            </h2>
            <p className="text-foreground/80 dark:text-foreground/80 leading-relaxed mb-4">
              {t("legal.privacy.sections.ccpa.intro")}
            </p>
            <ul className="list-disc list-inside space-y-2 text-foreground/80 dark:text-foreground/80">
              <li>
                <strong>
                  {t("legal.privacy.sections.ccpa.labels.rightToKnow")}
                </strong>{" "}
                {t("legal.privacy.sections.ccpa.items.rightToKnow")}
              </li>
              <li>
                <strong>
                  {t("legal.privacy.sections.ccpa.labels.rightToDelete")}
                </strong>{" "}
                {t("legal.privacy.sections.ccpa.items.rightToDelete")}
              </li>
              <li>
                <strong>
                  {t("legal.privacy.sections.ccpa.labels.rightToOptOut")}
                </strong>{" "}
                {t("legal.privacy.sections.ccpa.items.rightToOptOut")}
              </li>
              <li>
                <strong>
                  {t(
                    "legal.privacy.sections.ccpa.labels.rightToNonDiscrimination",
                  )}
                </strong>{" "}
                {t(
                  "legal.privacy.sections.ccpa.items.rightToNonDiscrimination",
                )}
              </li>
            </ul>
            <p className="text-foreground/80 dark:text-foreground/80 mt-4 text-sm">
              {t("legal.privacy.sections.ccpa.submitRequest", { email: "" })}
              <a
                href="mailto:privacy@appmeee.com"
                className="text-amber-600 hover:underline"
              >
                privacy@appmeee.com
              </a>
            </p>
          </section>

          {/* Section 12: Children's Privacy */}
          <section>
            <h2 className="text-2xl font-semibold mb-4 text-brand-600 dark:text-brand-400">
              {t("legal.privacy.sections.childrensPrivacy.title")}
            </h2>
            <p className="text-muted-foreground leading-relaxed">
              {t("legal.privacy.sections.childrensPrivacy.content", {
                email: "",
              })}
              <a
                href="mailto:privacy@appmeee.com"
                className="text-brand-600 dark:text-brand-400 hover:underline"
              >
                privacy@appmeee.com
              </a>
            </p>
          </section>

          {/* Section 13: Security Incident Response */}
          <section>
            <h2 className="text-2xl font-semibold mb-4 text-brand-600 dark:text-brand-400">
              {t("legal.privacy.sections.securityIncident.title")}
            </h2>
            <p className="text-muted-foreground leading-relaxed">
              {t("legal.privacy.sections.securityIncident.content")}
            </p>
          </section>

          {/* Section 14: Changes to This Policy */}
          <section>
            <h2 className="text-2xl font-semibold mb-4 text-brand-600 dark:text-brand-400">
              {t("legal.privacy.sections.changesToPolicy.title")}
            </h2>
            <p className="text-muted-foreground leading-relaxed">
              {t("legal.privacy.sections.changesToPolicy.content")}
            </p>
          </section>

          {/* Section 15: Contact Us */}
          <section>
            <h2 className="text-2xl font-semibold mb-4 text-brand-600 dark:text-brand-400">
              {t("legal.privacy.sections.contactUs.title")}
            </h2>
            <div className="text-muted-foreground space-y-2">
              <p className="leading-relaxed">
                {t("legal.privacy.sections.contactUs.intro")}
              </p>
              <div className="bg-black/[0.02] dark:bg-white/5 p-4 rounded-lg mt-4">
                <p>
                  <strong>
                    {t("legal.privacy.sections.contactUs.companyName")}
                  </strong>
                </p>
                <p>
                  {t("legal.privacy.sections.contactUs.privacyLabel")}{" "}
                  <a
                    href={`mailto:${t("legal.privacy.sections.contactUs.privacyEmail")}`}
                    className="text-brand-600 dark:text-brand-400 hover:underline"
                  >
                    {t("legal.privacy.sections.contactUs.privacyEmail")}
                  </a>
                </p>
                <p>
                  {t("legal.privacy.sections.contactUs.dpoLabel")}{" "}
                  <a
                    href={`mailto:${t("legal.privacy.sections.contactUs.dpoEmail")}`}
                    className="text-brand-600 dark:text-brand-400 hover:underline"
                  >
                    {t("legal.privacy.sections.contactUs.dpoEmail")}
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
