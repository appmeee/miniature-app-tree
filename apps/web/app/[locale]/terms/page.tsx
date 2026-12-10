"use client";

import { useTranslation } from "@/lib/i18n";
import { LegalPage, type LegalSectionDefinition } from "@/components/legal/legal-page";
import { LegalList } from "@/components/legal/legal-list";
import { LegalNote } from "@/components/legal/legal-note";
import { legalEmail } from "@/lib/site/legal-contacts";

const userAccountItemKeys = ["credentials", "activities", "notify", "accuracy"];

const connectedServiceItemKeys = [
  "authorize",
  "boundByTerms",
  "disconnect",
  "notResponsible",
  "notLiable",
  "googleApi",
];

const connectedServiceBoldItemKeys = ["notResponsible", "notLiable"];

const connectedServiceDisclaimers = [
  { label: "Apple/iMessage:", key: "appleDisclaimer" },
  { label: "Meta (WhatsApp, Instagram, Messenger):", key: "metaDisclaimer" },
  { label: "Google (Gmail, Google Messages, Google Voice):", key: "googleDisclaimer" },
  { label: "Microsoft (LinkedIn, Outlook, Teams):", key: "microsoftDisclaimer" },
  { label: "Discord:", key: "discordDisclaimer" },
  { label: "Slack:", key: "slackDisclaimer" },
  { label: "Signal:", key: "signalDisclaimer" },
  { label: "Telegram:", key: "telegramDisclaimer" },
];

const acceptableUseKeys = [
  "violateLaws",
  "spam",
  "unauthorized",
  "interfere",
  "reverseEngineer",
  "bots",
  "harass",
  "malware",
  "circumvent",
  "fraudulent",
];

const aiFeatureItemKeys = [
  "errors",
  "responsible",
  "modified",
  "thirdParty",
  "noGuarantee",
  "notLiable",
];

const aiFeatureBoldItemKeys = ["responsible", "notLiable"];

const thirdPartyAgentItemKeys = [
  "userResponsibility",
  "noEndorsement",
  "securityGuidance",
  "agentActions",
  "dataAccess",
  "noLiability",
  "terminationRight",
  "noGuarantee",
];

const thirdPartyAgentBoldItemKeys = ["noEndorsement", "noLiability"];

const intellectualPropertyKeys = ["ourProperty", "yourContent", "feedback"];

const terminationReasonKeys = [
  "violation",
  "fraudulent",
  "inactivity",
  "discontinuation",
];

const liabilityItemKeys = [
  "access",
  "conduct",
  "content",
  "unauthorized",
  "errors",
  "injury",
  "interruption",
  "bugs",
  "thirdParty",
];

const generalProvisionKeys = [
  "entireAgreement",
  "severability",
  "waiver",
  "assignment",
  "notices",
  "noThirdParty",
];

export default function TermsPage() {
  const { t } = useTranslation();
  const p = "legal.terms.sections";

  const sections: LegalSectionDefinition[] = [
    {
      id: "acceptance-of-terms",
      title: t(`${p}.acceptance.title`),
      body: <p>{t(`${p}.acceptance.content`)}</p>,
    },
    {
      id: "description-of-service",
      title: t(`${p}.descriptionOfService.title`),
      body: <p>{t(`${p}.descriptionOfService.content`)}</p>,
    },
    {
      id: "eligibility",
      title: t(`${p}.eligibility.title`),
      body: <p>{t(`${p}.eligibility.content`)}</p>,
    },
    {
      id: "user-accounts",
      title: t(`${p}.userAccounts.title`),
      body: (
        <>
          <p>{t(`${p}.userAccounts.intro`)}</p>
          <LegalList>
            {userAccountItemKeys.map((key) => (
              <li key={key}>{t(`${p}.userAccounts.items.${key}`)}</li>
            ))}
          </LegalList>
          <p>{t(`${p}.userAccounts.termination`)}</p>
        </>
      ),
    },
    {
      id: "connected-third-party-services",
      title: t(`${p}.connectedServices.title`),
      body: (
        <>
          <p>{t(`${p}.connectedServices.intro`)}</p>
          <LegalList>
            {connectedServiceItemKeys.map((key) => (
              <li key={key}>
                {connectedServiceBoldItemKeys.includes(key) ? (
                  <strong>{t(`${p}.connectedServices.items.${key}`)}</strong>
                ) : (
                  t(`${p}.connectedServices.items.${key}`)
                )}
              </li>
            ))}
          </LegalList>
          {connectedServiceDisclaimers.map(({ label, key }) => (
            <p key={key}>
              <strong>{label}</strong> {t(`${p}.connectedServices.${key}`)}
            </p>
          ))}
        </>
      ),
    },
    {
      id: "acceptable-use",
      title: t(`${p}.acceptableUse.title`),
      body: (
        <>
          <p>{t(`${p}.acceptableUse.intro`)}</p>
          <LegalList>
            {acceptableUseKeys.map((key) => (
              <li key={key}>{t(`${p}.acceptableUse.items.${key}`)}</li>
            ))}
          </LegalList>
          <p>{t(`${p}.acceptableUse.violation`)}</p>
        </>
      ),
    },
    {
      id: "ai-features",
      title: t(`${p}.aiFeatures.title`),
      body: (
        <>
          <p>{t(`${p}.aiFeatures.intro`)}</p>
          <LegalList>
            {aiFeatureItemKeys.map((key) => (
              <li key={key}>
                {aiFeatureBoldItemKeys.includes(key) ? (
                  <strong>{t(`${p}.aiFeatures.items.${key}`)}</strong>
                ) : (
                  t(`${p}.aiFeatures.items.${key}`)
                )}
              </li>
            ))}
          </LegalList>
        </>
      ),
    },
    {
      id: "third-party-agents",
      title: t(`${p}.thirdPartyAgents.title`),
      body: (
        <>
          <p>{t(`${p}.thirdPartyAgents.intro`)}</p>
          <LegalList>
            {thirdPartyAgentItemKeys.map((key) => (
              <li key={key}>
                {thirdPartyAgentBoldItemKeys.includes(key) ? (
                  <strong>{t(`${p}.thirdPartyAgents.items.${key}`)}</strong>
                ) : (
                  t(`${p}.thirdPartyAgents.items.${key}`)
                )}
              </li>
            ))}
          </LegalList>
          <LegalNote>{t(`${p}.thirdPartyAgents.warning`)}</LegalNote>
        </>
      ),
    },
    {
      id: "intellectual-property",
      title: t(`${p}.intellectualProperty.title`),
      body: (
        <>
          {intellectualPropertyKeys.map((key) => (
            <p key={key}>
              <strong>{t(`${p}.intellectualProperty.${key}.label`)}</strong>{" "}
              {t(`${p}.intellectualProperty.${key}.content`)}
            </p>
          ))}
        </>
      ),
    },
    {
      id: "beta-software",
      title: t(`${p}.betaSoftware.title`),
      body: <LegalNote>{t(`${p}.betaSoftware.content`)}</LegalNote>,
    },
    {
      id: "account-termination",
      title: t(`${p}.accountTermination.title`),
      body: (
        <>
          <p>
            <strong>{t(`${p}.accountTermination.byYou.label`)}</strong>{" "}
            {t(`${p}.accountTermination.byYou.content`)}
          </p>
          <p>
            <strong>{t(`${p}.accountTermination.byUs.label`)}</strong>{" "}
            {t(`${p}.accountTermination.byUs.content`)}
          </p>
          <LegalList>
            {terminationReasonKeys.map((key) => (
              <li key={key}>{t(`${p}.accountTermination.reasons.${key}`)}</li>
            ))}
          </LegalList>
          <p>{t(`${p}.accountTermination.effect`)}</p>
        </>
      ),
    },
    {
      id: "disclaimer-of-warranties",
      title: t(`${p}.disclaimerOfWarranties.title`),
      body: <p className="uppercase">{t(`${p}.disclaimerOfWarranties.content`)}</p>,
    },
    {
      id: "limitation-of-liability",
      title: t(`${p}.limitationOfLiability.title`),
      body: (
        <>
          <p className="uppercase">{t(`${p}.limitationOfLiability.intro`)}</p>
          <LegalList className="uppercase">
            {liabilityItemKeys.map((key) => (
              <li key={key}>{t(`${p}.limitationOfLiability.items.${key}`)}</li>
            ))}
          </LegalList>
          <p className="uppercase">{t(`${p}.limitationOfLiability.cap`)}</p>
          <p>{t(`${p}.limitationOfLiability.jurisdictionNote`)}</p>
        </>
      ),
    },
    {
      id: "indemnification",
      title: t(`${p}.indemnification.title`),
      body: <p>{t(`${p}.indemnification.content`)}</p>,
    },
    {
      id: "force-majeure",
      title: t(`${p}.forceMajeure.title`),
      body: <p>{t(`${p}.forceMajeure.content`)}</p>,
    },
    {
      id: "dispute-resolution",
      title: t(`${p}.disputeResolution.title`),
      body: (
        <>
          <p>
            <strong>{t(`${p}.disputeResolution.informal.label`)}</strong>{" "}
            {t(`${p}.disputeResolution.informal.content`, { email: legalEmail })}
          </p>
          <p>
            <strong>{t(`${p}.disputeResolution.arbitration.label`)}</strong>{" "}
            {t(`${p}.disputeResolution.arbitration.content`)}
          </p>
          <p className="font-bold text-foreground">
            {t(`${p}.disputeResolution.classActionWaiver`)}
          </p>
          <p>
            <strong>{t(`${p}.disputeResolution.exceptions.label`)}</strong>{" "}
            {t(`${p}.disputeResolution.exceptions.content`)}
          </p>
          <p>
            <strong>{t(`${p}.disputeResolution.optOut.label`)}</strong>{" "}
            {t(`${p}.disputeResolution.optOut.content`, { email: legalEmail })}
          </p>
        </>
      ),
    },
    {
      id: "governing-law",
      title: t(`${p}.governingLaw.title`),
      body: <p>{t(`${p}.governingLaw.content`)}</p>,
    },
    {
      id: "export-compliance",
      title: t(`${p}.exportCompliance.title`),
      body: <p>{t(`${p}.exportCompliance.content`)}</p>,
    },
    {
      id: "general-provisions",
      title: t(`${p}.generalProvisions.title`),
      body: (
        <>
          {generalProvisionKeys.map((key) => (
            <p key={key}>
              <strong>{t(`${p}.generalProvisions.${key}.label`)}</strong>{" "}
              {t(`${p}.generalProvisions.${key}.content`)}
            </p>
          ))}
        </>
      ),
    },
    {
      id: "changes-to-terms",
      title: t(`${p}.changesToTerms.title`),
      body: <p>{t(`${p}.changesToTerms.content`)}</p>,
    },
    {
      id: "contact-information",
      title: t(`${p}.contactInformation.title`),
      body: (
        <>
          <p>{t(`${p}.contactInformation.intro`)}</p>
          <div className="space-y-1">
            <p>
              <strong>{t(`${p}.contactInformation.companyName`)}</strong>
            </p>
            <p>{t(`${p}.contactInformation.department`)}</p>
            <p>
              {t(`${p}.contactInformation.emailLabel`)}{" "}
              <a href={`mailto:${legalEmail}`}>
                {t(`${p}.contactInformation.email`, { email: legalEmail })}
              </a>
            </p>
          </div>
        </>
      ),
    },
  ];

  return (
    <LegalPage
      title={t("legal.terms.title")}
      lastUpdated={t("legal.terms.lastUpdated", { date: "December 2026" })}
      sections={sections}
      intro={<LegalNote>{t("legal.terms.importantNotice")}</LegalNote>}
    />
  );
}
