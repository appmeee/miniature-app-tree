"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { CuteArrowLeftIcon } from "@/components/icons/cute-icons";
import { useTranslation } from "@/lib/i18n";
import { AtmosphericBackground } from "@/components/ui/atmospheric-background";
import { PublicNav } from "@/components/public/public-nav";
import { PublicFooter } from "@/components/public/public-footer";
import { displayHeadingClass } from "@/components/public/display-heading";
import { LegalSection } from "./legal-section";

export interface LegalSectionDefinition {
  id: string;
  title: string;
  body: ReactNode;
}

interface LegalPageProps {
  title: string;
  lastUpdated: string;
  sections: LegalSectionDefinition[];
  intro?: ReactNode;
}

export function LegalPage({ title, lastUpdated, sections, intro }: LegalPageProps) {
  const { t } = useTranslation();

  return (
    <div className="min-h-screen bg-background text-foreground">
      <AtmosphericBackground />
      <PublicNav />

      <main className="mx-auto max-w-5xl px-4 pt-32 pb-24">
        <Link
          href="/"
          className="mb-8 inline-flex items-center gap-2 text-muted-foreground transition-colors hover:text-foreground"
        >
          <CuteArrowLeftIcon className="h-4 w-4" />
          <span className="text-sm">{t("legal.backToApp")}</span>
        </Link>
        <h1 className={`${displayHeadingClass} mb-2`}>{title}</h1>
        <p className="mb-8 text-muted-foreground">{lastUpdated}</p>

        <div className="lg:grid lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-12">
          <nav
            aria-label="On this page"
            className="mb-12 text-sm lg:sticky lg:top-28 lg:mb-0 lg:self-start"
          >
            <ol className="space-y-2">
              {sections.map((section, index) => (
                <li key={section.id}>
                  <a
                    href={`#${section.id}`}
                    className="text-muted-foreground transition-colors hover:text-foreground"
                  >
                    {index + 1}. {section.title}
                  </a>
                </li>
              ))}
            </ol>
          </nav>

          <div className="max-w-[68ch] space-y-12 break-words text-base leading-7 text-foreground/80 [&_a]:text-foreground [&_a]:underline [&_a]:underline-offset-4 [&_strong]:font-semibold [&_strong]:text-foreground">
            {intro}
            {sections.map((section, index) => (
              <LegalSection
                key={section.id}
                id={section.id}
                number={index + 1}
                title={section.title}
              >
                {section.body}
              </LegalSection>
            ))}
          </div>
        </div>
      </main>

      <PublicFooter />
    </div>
  );
}
