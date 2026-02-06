// Internationalization Configuration
// Supported locales and default locale for the application

export const locales = ["en", "es", "fr", "de", "jpn", "zh", "hi"] as const;
export type Locale = (typeof locales)[number];

export const defaultLocale: Locale = "en";

// Locale display names for UI
export const localeNames: Record<Locale, string> = {
  en: "English",
  es: "Español",
  fr: "Français",
  de: "Deutsch",
  jpn: "日本語",
  zh: "中文",
  hi: "हिन्दी",
};

// Type guard to check if a string is a valid locale
export function isValidLocale(locale: string): locale is Locale {
  return locales.includes(locale as Locale);
}
