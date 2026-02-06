"use client";

import { createContext, useContext, useCallback, type ReactNode } from "react";
import { useRouter, usePathname } from "next/navigation";
import { locales, type Locale } from "./config";
import type { Dictionary } from "./dictionaries";

// Type for the translation function
type TranslationFunction = (
  key: string,
  params?: Record<string, string | number>,
) => string;

interface I18nContextValue {
  locale: Locale;
  dictionary: Dictionary;
  t: TranslationFunction;
}

const I18nContext = createContext<I18nContextValue | null>(null);

// Get nested value from object using dot notation
function getNestedValue(
  obj: Record<string, unknown>,
  path: string,
): string | undefined {
  const keys = path.split(".");
  let current: unknown = obj;

  for (const key of keys) {
    if (
      current === null ||
      current === undefined ||
      typeof current !== "object"
    ) {
      return undefined;
    }
    current = (current as Record<string, unknown>)[key];
  }

  return typeof current === "string" ? current : undefined;
}

// Replace template variables {{name}} with values
function interpolate(
  template: string,
  params?: Record<string, string | number>,
): string {
  if (!params) return template;
  return template.replace(
    /\{\{(\w+)\}\}/g,
    (_, key) => params[key]?.toString() ?? `{{${key}}}`,
  );
}

interface I18nProviderProps {
  locale: Locale;
  dictionary: Dictionary;
  children: ReactNode;
}

export function I18nProvider({
  locale,
  dictionary,
  children,
}: I18nProviderProps) {
  // Translation function with nested key support and interpolation
  const t: TranslationFunction = useCallback(
    (key: string, params?: Record<string, string | number>) => {
      const value = getNestedValue(
        dictionary as unknown as Record<string, unknown>,
        key,
      );

      if (value === undefined) {
        // Return key as fallback for missing translations
        console.warn(
          `[i18n] Missing translation for key: "${key}" in locale: "${locale}"`,
        );
        return key;
      }

      return interpolate(value, params);
    },
    [dictionary, locale],
  );

  return (
    <I18nContext.Provider value={{ locale, dictionary, t }}>
      {children}
    </I18nContext.Provider>
  );
}

export function useI18n() {
  const context = useContext(I18nContext);
  if (!context) {
    throw new Error("useI18n must be used within an I18nProvider");
  }
  return context;
}

export function useTranslation() {
  const { t, dictionary } = useI18n();
  return { t, dictionary };
}

export function useLocale() {
  const { locale } = useI18n();
  return locale;
}

// Hook for switching locales with URL navigation
export function useLocaleSwitch() {
  const router = useRouter();
  const pathname = usePathname();
  const currentLocale = useLocale();

  const switchLocale = useCallback(
    (newLocale: Locale) => {
      if (newLocale === currentLocale) return;

      // Replace current locale prefix with new one
      // e.g., /en/app/settings -> /es/app/settings
      const currentLocalePrefix = `/${currentLocale}`;
      const newPath = pathname.startsWith(currentLocalePrefix)
        ? pathname.replace(currentLocalePrefix, `/${newLocale}`)
        : `/${newLocale}${pathname}`;

      // Store preference in cookie for future visits
      document.cookie = `NEXT_LOCALE=${newLocale};path=/;max-age=31536000`;

      router.push(newPath);
    },
    [router, pathname, currentLocale],
  );

  return {
    currentLocale,
    switchLocale,
    availableLocales: locales,
  };
}
