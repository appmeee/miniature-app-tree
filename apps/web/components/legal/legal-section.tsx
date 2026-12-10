import type { ReactNode } from "react";

interface LegalSectionProps {
  id: string;
  number: number;
  title: string;
  children: ReactNode;
}

export function LegalSection({ id, number, title, children }: LegalSectionProps) {
  return (
    <section className="space-y-4">
      <h2 id={id} className="scroll-mt-28 text-xl font-semibold text-foreground">
        {number}. {title}
      </h2>
      {children}
    </section>
  );
}
