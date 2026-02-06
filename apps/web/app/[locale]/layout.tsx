import { notFound } from "next/navigation";
import { isValidLocale, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries"; // Server-only import
import { I18nProvider } from "@/lib/i18n/context";

interface LocaleLayoutProps {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}

export default async function LocaleLayout({
  children,
  params,
}: LocaleLayoutProps) {
  const { locale } = await params;

  // Validate locale - return 404 for invalid locales
  if (!isValidLocale(locale)) {
    notFound();
  }

  // Load dictionary for this locale
  const dictionary = await getDictionary(locale as Locale);

  return (
    <I18nProvider locale={locale as Locale} dictionary={dictionary}>
      {children}
    </I18nProvider>
  );
}
