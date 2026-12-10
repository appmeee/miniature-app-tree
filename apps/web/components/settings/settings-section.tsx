import { useId, type ReactNode } from "react";
import { cn } from "@/lib/utils";

interface SettingsSectionProps {
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  titleClassName?: string;
}

export function SettingsSection({
  title,
  description,
  action,
  children,
  className,
  titleClassName,
}: SettingsSectionProps) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className={cn("space-y-2", className)}>
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0 space-y-1">
          <h3
            id={headingId}
            className={cn(
              "text-base font-semibold text-foreground",
              titleClassName,
            )}
          >
            {title}
          </h3>
          {description ? (
            <p className="text-sm text-muted-foreground">{description}</p>
          ) : null}
        </div>
        {action ? <div className="shrink-0">{action}</div> : null}
      </div>
      <div className="divide-y divide-border">{children}</div>
    </section>
  );
}
