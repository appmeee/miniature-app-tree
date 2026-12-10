import { render } from "@testing-library/react";
import type { ReactElement } from "react";
import { vi } from "vitest";
import { I18nProvider } from "@/lib/i18n";
import en from "@/lib/i18n/dictionaries/en.json";

vi.mock("next/link", () => ({
  default: ({
    children,
    href,
    ...props
  }: {
    children: React.ReactNode;
    href: string;
    [key: string]: unknown;
  }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

const collapse = (text: string) => text.replace(/\s+/g, " ").trim();

const collectStrings = (value: JsonValue, path: string): Array<[string, string]> => {
  if (typeof value === "string") return [[path, value]];
  if (Array.isArray(value)) {
    return value.flatMap((item, index) => collectStrings(item, `${path}.${index}`));
  }
  if (value !== null && typeof value === "object") {
    return Object.entries(value).flatMap(([key, child]) =>
      collectStrings(child, `${path}.${key}`),
    );
  }
  return [];
};

const fragmentsOf = (text: string) =>
  text
    .split(/\{\{[^}]*\}\}/)
    .map(collapse)
    .filter((fragment) => fragment.length > 0);

export const legalStrings = (section: "privacy" | "terms") =>
  collectStrings(en.legal[section] as JsonValue, `legal.${section}`);

export const missingStrings = (
  section: "privacy" | "terms",
  page: ReactElement,
): string[] => {
  const { container } = render(
    <I18nProvider locale="en" dictionary={en}>
      {page}
    </I18nProvider>,
  );
  const rendered = collapse(container.textContent ?? "");
  return legalStrings(section)
    .filter(([, text]) => !fragmentsOf(text).every((fragment) => rendered.includes(fragment)))
    .map(([path]) => path);
};
