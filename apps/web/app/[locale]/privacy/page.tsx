"use client";

import { useTranslation } from "@/lib/i18n";
import { LegalPage, type LegalSectionDefinition } from "@/components/legal/legal-page";
import { LegalSubsection } from "@/components/legal/legal-subsection";
import { LegalList } from "@/components/legal/legal-list";
import { LegalNote } from "@/components/legal/legal-note";
import { dataProtectionEmail, privacyEmail } from "@/lib/site/legal-contacts";

const dataSecurityKeys = [
  "encryptionAtRest",
  "encryptionInTransit",
  "e2e",
  "recoveryKeys",
  "selfHostedInfra",
  "securityHeaders",
  "accessControls",
  "securityReviews",
];

const dataSharingKeys = [
  "consent",
  "serviceProviders",
  "legal",
  "safety",
  "businessTransfers",
];

const privacyRightsKeys = [
  "access",
  "correction",
  "deletion",
  "portability",
  "restriction",
  "objection",
  "withdrawConsent",
];

const ccpaKeys = [
  "rightToKnow",
  "rightToDelete",
  "rightToOptOut",
  "rightToNonDiscrimination",
];

const howWeUseKeys = [
  "provide",
  "fetch",
  "ai",
  "notifications",
  "security",
  "legal",
];

const connectedServiceItemKeys = ["oauthTokens", "contactInfo", "channelData"];

export default function PrivacyPage() {
  const { t } = useTranslation();
  const p = "legal.privacy.sections";

  const sections: LegalSectionDefinition[] = [
    {
      id: "introduction",
      title: t(`${p}.introduction.title`),
      body: <p>{t(`${p}.introduction.content`)}</p>,
    },
    {
      id: "information-we-collect",
      title: t(`${p}.informationWeCollect.title`),
      body: (
        <>
          <LegalSubsection title={t(`${p}.informationWeCollect.accountInfo.title`)}>
            <p>{t(`${p}.informationWeCollect.accountInfo.content`)}</p>
          </LegalSubsection>
          <LegalSubsection
            title={t(`${p}.informationWeCollect.connectedServices.title`)}
          >
            <p>{t(`${p}.informationWeCollect.connectedServices.content`)}</p>
            <LegalList>
              {connectedServiceItemKeys.map((key) => (
                <li key={key}>
                  {t(`${p}.informationWeCollect.connectedServices.items.${key}`)}
                </li>
              ))}
            </LegalList>
            <LegalNote>
              <strong>Important:</strong>{" "}
              {t(`${p}.informationWeCollect.connectedServices.important`)}
            </LegalNote>
          </LegalSubsection>
          <LegalSubsection title={t(`${p}.informationWeCollect.serverLogs.title`)}>
            <p>{t(`${p}.informationWeCollect.serverLogs.content`)}</p>
          </LegalSubsection>
          <LegalSubsection title={t(`${p}.informationWeCollect.imessageData.title`)}>
            <p>{t(`${p}.informationWeCollect.imessageData.content`)}</p>
          </LegalSubsection>
          <LegalSubsection title={t(`${p}.informationWeCollect.cookies.title`)}>
            <p>{t(`${p}.informationWeCollect.cookies.content`)}</p>
            <LegalList>
              <li>
                <strong>{t(`${p}.informationWeCollect.cookies.labels.session`)}</strong>{" "}
                {t(`${p}.informationWeCollect.cookies.items.session`)}
              </li>
              <li>
                <strong>{t(`${p}.informationWeCollect.cookies.labels.locale`)}</strong>{" "}
                {t(`${p}.informationWeCollect.cookies.items.locale`)}
              </li>
            </LegalList>
            <LegalNote>{t(`${p}.informationWeCollect.cookies.note`)}</LegalNote>
          </LegalSubsection>
        </>
      ),
    },
    {
      id: "google-api-limited-use",
      title: t(`${p}.googleApi.title`),
      body: (
        <>
          <p>
            {t(`${p}.googleApi.intro`)}{" "}
            <a
              href="https://developers.google.com/terms/api-services-user-data-policy"
              target="_blank"
              rel="noopener noreferrer"
            >
              Google API Services User Data Policy
            </a>
            .
          </p>
          <p className="font-medium text-foreground">{t(`${p}.googleApi.specifically`)}</p>
          <LegalList>
            <li>
              <strong>{t(`${p}.googleApi.items.onlyUse`)}</strong>
            </li>
            <li>
              <strong>{t(`${p}.googleApi.items.noTransfer`)}</strong>
            </li>
            <li>
              <strong>{t(`${p}.googleApi.items.noAds`)}</strong>
            </li>
            <li>
              <strong>{t(`${p}.googleApi.items.noHumanRead`)}</strong>
            </li>
          </LegalList>
          <LegalNote>
            <strong>Gmail Access:</strong> {t(`${p}.googleApi.gmailAccess`)}
          </LegalNote>
        </>
      ),
    },
    {
      id: "how-we-use-your-information",
      title: t(`${p}.howWeUse.title`),
      body: (
        <LegalList>
          {howWeUseKeys.map((key) => (
            <li key={key}>{t(`${p}.howWeUse.items.${key}`)}</li>
          ))}
        </LegalList>
      ),
    },
    {
      id: "third-party-data-processors",
      title: t(`${p}.thirdParty.title`),
      body: (
        <>
          <p>{t(`${p}.thirdParty.intro`)}</p>
          <LegalSubsection title={t(`${p}.thirdParty.cloudInfra.title`)}>
            <p>{t(`${p}.thirdParty.cloudInfra.content`)}</p>
          </LegalSubsection>
          <LegalSubsection title={t(`${p}.thirdParty.aiServices.title`)}>
            <p>{t(`${p}.thirdParty.aiServices.content`)}</p>
          </LegalSubsection>
          <LegalSubsection title={t(`${p}.thirdParty.matrix.title`)}>
            <p>{t(`${p}.thirdParty.matrix.content`)}</p>
          </LegalSubsection>
        </>
      ),
    },
    {
      id: "data-security",
      title: t(`${p}.dataSecurity.title`),
      body: (
        <>
          <p>{t(`${p}.dataSecurity.intro`)}</p>
          <LegalList>
            {dataSecurityKeys.map((key) => (
              <li key={key}>
                <strong>{t(`${p}.dataSecurity.labels.${key}`)}</strong>{" "}
                {t(`${p}.dataSecurity.items.${key}`)}
              </li>
            ))}
          </LegalList>
        </>
      ),
    },
    {
      id: "data-retention-and-deletion",
      title: t(`${p}.dataRetention.title`),
      body: (
        <>
          <p>
            <strong>{t(`${p}.dataRetention.labels.activeAccounts`)}</strong>{" "}
            {t(`${p}.dataRetention.activeAccounts`)}
          </p>
          <p>
            <strong>{t(`${p}.dataRetention.labels.accountDeletion`)}</strong>{" "}
            {t(`${p}.dataRetention.accountDeletion`)}
          </p>
          <p>
            <strong>{t(`${p}.dataRetention.labels.messageData`)}</strong>{" "}
            {t(`${p}.dataRetention.messageData`)}
          </p>
        </>
      ),
    },
    {
      id: "data-sharing-and-disclosure",
      title: t(`${p}.dataSharing.title`),
      body: (
        <>
          <p>{t(`${p}.dataSharing.intro`)}</p>
          <LegalList>
            {dataSharingKeys.map((key) => (
              <li key={key}>
                <strong>{t(`${p}.dataSharing.labels.${key}`)}</strong>{" "}
                {t(`${p}.dataSharing.items.${key}`)}
              </li>
            ))}
          </LegalList>
        </>
      ),
    },
    {
      id: "international-data-transfers",
      title: t(`${p}.internationalTransfers.title`),
      body: <p>{t(`${p}.internationalTransfers.content`)}</p>,
    },
    {
      id: "your-privacy-rights",
      title: t(`${p}.privacyRights.title`),
      body: (
        <>
          <p>{t(`${p}.privacyRights.intro`)}</p>
          <LegalList>
            {privacyRightsKeys.map((key) => (
              <li key={key}>
                <strong>{t(`${p}.privacyRights.labels.${key}`)}</strong>{" "}
                {t(`${p}.privacyRights.items.${key}`)}
              </li>
            ))}
          </LegalList>
          <p>
            {t(`${p}.privacyRights.contact`)}{" "}
            <a href={`mailto:${privacyEmail}`}>{privacyEmail}</a>.
          </p>
        </>
      ),
    },
    {
      id: "california-privacy-rights",
      title: t(`${p}.ccpa.title`),
      body: (
        <>
          <p>{t(`${p}.ccpa.intro`)}</p>
          <LegalList>
            {ccpaKeys.map((key) => (
              <li key={key}>
                <strong>{t(`${p}.ccpa.labels.${key}`)}</strong> {t(`${p}.ccpa.items.${key}`)}
              </li>
            ))}
          </LegalList>
          <p>
            {t(`${p}.ccpa.submitRequest`, { email: "" })}
            <a href={`mailto:${privacyEmail}`}>{privacyEmail}</a>
          </p>
        </>
      ),
    },
    {
      id: "childrens-privacy",
      title: t(`${p}.childrensPrivacy.title`),
      body: (
        <p>
          {t(`${p}.childrensPrivacy.content`, { email: "" })}
          <a href={`mailto:${privacyEmail}`}>{privacyEmail}</a>
        </p>
      ),
    },
    {
      id: "security-incident-response",
      title: t(`${p}.securityIncident.title`),
      body: <p>{t(`${p}.securityIncident.content`)}</p>,
    },
    {
      id: "changes-to-this-policy",
      title: t(`${p}.changesToPolicy.title`),
      body: <p>{t(`${p}.changesToPolicy.content`)}</p>,
    },
    {
      id: "contact-us",
      title: t(`${p}.contactUs.title`),
      body: (
        <>
          <p>{t(`${p}.contactUs.intro`)}</p>
          <div className="space-y-1">
            <p>
              <strong>{t(`${p}.contactUs.companyName`)}</strong>
            </p>
            <p>
              {t(`${p}.contactUs.privacyLabel`)}{" "}
              <a href={`mailto:${privacyEmail}`}>
                {t(`${p}.contactUs.privacyEmail`, { email: privacyEmail })}
              </a>
            </p>
            <p>
              {t(`${p}.contactUs.dpoLabel`)}{" "}
              <a href={`mailto:${dataProtectionEmail}`}>
                {t(`${p}.contactUs.dpoEmail`, { email: dataProtectionEmail })}
              </a>
            </p>
          </div>
        </>
      ),
    },
  ];

  return (
    <LegalPage
      title={t("legal.privacy.title")}
      lastUpdated={t("legal.privacy.lastUpdated", { date: "December 2026" })}
      sections={sections}
    />
  );
}
