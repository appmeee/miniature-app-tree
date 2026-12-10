import type { ReactNode } from "react";

interface LegalSectionProps {
  id: string;
  title: string;
  children: ReactNode;
}

export function LegalSection({ id, title, children }: LegalSectionProps) {
  return (
    <section className="space-y-4">
      <h2 id={id} className="scroll-mt-28 text-xl font-semibold text-foreground">
        {title}
      </h2>
      {children}
    </section>
  );
}
