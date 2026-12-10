"use client";

import { useSyncExternalStore } from "react";
import { useTheme } from "next-themes";
import { Button, buttonVariants } from "@/components/ui/button";
import { CuteMoonIcon, CuteSunIcon } from "@/components/icons/cute-icons";
import { useTranslation } from "@/lib/i18n";

const subscribeToNothing = () => () => {};
const mountedOnClient = () => true;
const notMountedOnServer = () => false;

interface ThemeSwitchProps {
  className?: string;
}

export function ThemeSwitch({ className }: ThemeSwitchProps) {
  const mounted = useSyncExternalStore(
    subscribeToNothing,
    mountedOnClient,
    notMountedOnServer,
  );
  const { resolvedTheme, setTheme } = useTheme();
  const { t } = useTranslation();

  if (!mounted) {
    return (
      <span
        aria-hidden="true"
        className={buttonVariants({ variant: "ghost", size: "icon", className })}
      />
    );
  }

  const isDark = resolvedTheme === "dark";
  const Icon = isDark ? CuteSunIcon : CuteMoonIcon;

  return (
    <Button
      variant="ghost"
      size="icon"
      className={className}
      onClick={() => setTheme(isDark ? "light" : "dark")}
      aria-label={
        isDark ? t("common.switchToLightTheme") : t("common.switchToDarkTheme")
      }
    >
      <Icon className="h-5 w-5" />
    </Button>
  );
}
