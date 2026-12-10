"use client";

import Link from "next/link";
import { useTranslation } from "@/lib/i18n";

const linkClassName =
  "font-medium text-brand-600 hover:underline dark:text-brand-400";

export function AuthLegal({ prefix }: { prefix: string }) {
  const { t } = useTranslation();

  return (
    <p className="text-pretty">
      {prefix}{" "}
      <Link href="/terms" className={linkClassName}>
        {t("auth.signUp.termsLink")}
      </Link>{" "}
      {t("auth.footer.and")}{" "}
      <Link href="/privacy" className={linkClassName}>
        {t("auth.signUp.privacyLink")}
      </Link>
    </p>
  );
}
