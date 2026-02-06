"use client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useLocaleSwitch, localeNames, type Locale } from "@/lib/i18n";
import { CuteGlobeIcon } from "@/components/icons/cute-icons";

interface LocaleSwitcherProps {
  showIcon?: boolean;
  className?: string;
}

export function LocaleSwitcher({
  showIcon = true,
  className,
}: LocaleSwitcherProps) {
  const { currentLocale, switchLocale, availableLocales } = useLocaleSwitch();

  return (
    <Select
      value={currentLocale}
      onValueChange={(value) => switchLocale(value as Locale)}
    >
      <SelectTrigger className={className ?? "w-40"}>
        {showIcon && <CuteGlobeIcon className="h-4 w-4 mr-2" />}
        <SelectValue>{localeNames[currentLocale]}</SelectValue>
      </SelectTrigger>
      <SelectContent>
        {availableLocales.map((locale) => (
          <SelectItem key={locale} value={locale}>
            {localeNames[locale]}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
