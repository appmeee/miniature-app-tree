"use client";

import { useTranslation } from "@/lib/i18n";
import { PublicNav } from "@/components/public/public-nav";
import { PublicFooter } from "@/components/public/public-footer";
import { displayHeadingClass } from "@/components/public/display-heading";
import { setupServicePriceUsd } from "@/lib/site/setup-service";
import { PricingOffers } from "./pricing-offers";

export default function PricingPage() {
  const { t } = useTranslation();

  return (
    <div className="min-h-screen bg-background text-foreground">
      <PublicNav />
      <main className="mx-auto max-w-5xl px-4 pb-24 pt-32">
        <header className="mb-12 text-center">
          <h1 className={`${displayHeadingClass} text-foreground`}>
            {t("pricing.hero.title")}
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-lg text-muted-foreground">
            {t("pricing.hero.subtitle")}
          </p>
        </header>
        <PricingOffers priceUsd={setupServicePriceUsd} />
      </main>
      <PublicFooter />
    </div>
  );
}
