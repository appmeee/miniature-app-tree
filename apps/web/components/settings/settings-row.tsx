import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface SettingsRowProps {
  label: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  stacked?: boolean;
  className?: string;
}

export function SettingsRow({
  label,
  description,
  children,
  stacked = false,
  className,
}: SettingsRowProps) {
  return (
    <div
      data-settings-row
      className={cn(
        "flex flex-col gap-2 py-3",
        !stacked && "sm:flex-row sm:items-center sm:justify-between sm:gap-4",
        className,
      )}
    >
      <div className="min-w-0 flex-1 space-y-0.5">
        <p className="text-sm font-medium text-foreground">{label}</p>
        {description ? (
          <p className="text-sm text-muted-foreground">{description}</p>
        ) : null}
      </div>
      {children ? (
        <div
          className={cn(
            "flex min-w-0 flex-wrap items-center gap-2",
            stacked ? "w-full" : "shrink-0",
          )}
        >
          {children}
        </div>
      ) : null}
    </div>
  );
}
