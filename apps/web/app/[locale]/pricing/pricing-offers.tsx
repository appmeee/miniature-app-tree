"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { CuteCheckIcon } from "@/components/icons/cute-icons";
import { useTranslation } from "@/lib/i18n";
import { repositoryUrl } from "@/lib/site/links";
import { formatSetupServicePrice } from "@/lib/site/setup-service";

const cardClass =
  "flex flex-col rounded-2xl border border-border bg-card p-8 text-card-foreground";

const offerNameClass = "text-2xl font-bold text-foreground";

const priceClass = "mt-4 text-4xl font-bold text-foreground";

function Point({ children }: { children: string }) {
  return (
    <li className="flex items-start gap-3 text-sm text-muted-foreground">
      <CuteCheckIcon size={18} className="mt-0.5 shrink-0 text-brand-500" />
      <span>{children}</span>
    </li>
  );
}

export function PricingOffers({ priceUsd }: { priceUsd: number | null }) {
  const { t } = useTranslation();

  return (
    <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
      <article className={cardClass}>
        <h2 className={offerNameClass}>{t("pricing.selfHosted.name")}</h2>
        <p className={priceClass}>{t("pricing.selfHosted.price")}</p>
        <p className="mt-3 text-muted-foreground">
          {t("pricing.selfHosted.description")}
        </p>
        <ul className="mt-6 flex-1 space-y-3">
          <Point>{t("pricing.selfHosted.licence")}</Point>
          <Point>{t("pricing.selfHosted.data")}</Point>
          <Point>{t("pricing.selfHosted.assistant")}</Point>
        </ul>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <Button asChild>
            <Link href="/setup">{t("pricing.selfHosted.setupAction")}</Link>
          </Button>
          <Button asChild variant="outline">
            <a href={repositoryUrl}>{t("pricing.selfHosted.codeAction")}</a>
          </Button>
        </div>
      </article>
      <article className={cardClass}>
        <h2 className={offerNameClass}>{t("pricing.managed.name")}</h2>
        <p className={priceClass}>
          {priceUsd === null
            ? t("pricing.managed.priceOnRequest")
            : formatSetupServicePrice(priceUsd)}
        </p>
        {priceUsd === null ? null : (
          <p className="mt-1 text-sm text-muted-foreground">
            {t("pricing.managed.oneTime")}
          </p>
        )}
        <p className="mt-3 flex-1 text-muted-foreground">
          {t("pricing.managed.description")}
        </p>
        <div className="mt-8">
          <Button asChild>
            <Link href="/contact">{t("pricing.managed.action")}</Link>
          </Button>
        </div>
      </article>
    </div>
  );
}
