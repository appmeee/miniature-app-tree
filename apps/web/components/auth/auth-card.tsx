"use client";

import type { ReactNode } from "react";
import { motion } from "framer-motion";
import { AppMeeeIcon } from "@/components/icons/channel-icons";
import { AtmosphericBackground } from "@/components/ui/atmospheric-background";
import { ThemeSwitch } from "@/components/public/theme-switch";

const pageClassName =
  "relative flex min-h-dvh flex-col items-center justify-center overflow-hidden bg-brand-50 px-4 py-10 dark:bg-background";

interface AuthCardProps {
  title: string;
  subtitle: string;
  note?: string;
  footer?: ReactNode;
  children: ReactNode;
}

export function AuthCard({
  title,
  subtitle,
  note,
  footer,
  children,
}: AuthCardProps) {
  return (
    <div className={pageClassName}>
      <AtmosphericBackground />
      <div className="relative z-20 mb-2 flex w-full max-w-md justify-end sm:absolute sm:top-4 sm:right-4 sm:mb-0 sm:w-auto sm:max-w-none">
        <ThemeSwitch />
      </div>
      <motion.div
        className="relative z-10 w-full max-w-md"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
      >
        <div className="rounded-2xl border border-border bg-card/80 shadow-lg backdrop-blur-sm">
          <div className="space-y-4 p-8 pb-6 text-center">
            <div className="flex justify-center">
              <div className="rounded-2xl border border-brand-500/20 bg-brand-500/10 p-4">
                <AppMeeeIcon size={48} />
              </div>
            </div>
            <div className="space-y-2">
              <h1 className="text-2xl font-bold text-foreground">{title}</h1>
              <p className="text-sm text-muted-foreground">{subtitle}</p>
              {note && <p className="text-xs text-muted-foreground">{note}</p>}
            </div>
          </div>
          <div className="space-y-6 px-8 pb-8">{children}</div>
          {footer && (
            <div
              data-auth-footer
              className="border-t border-border px-8 py-6 text-center text-xs text-muted-foreground"
            >
              {footer}
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
}

export function AuthCardFallback() {
  return (
    <div className={pageClassName}>
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-brand-500 border-t-transparent" />
    </div>
  );
}
