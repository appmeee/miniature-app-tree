import type { ReactNode } from "react";

interface LegalNoteProps {
  children: ReactNode;
}

export function LegalNote({ children }: LegalNoteProps) {
  return (
    <p className="rounded-lg border border-border bg-muted/40 p-4 text-sm leading-6">
      {children}
    </p>
  );
}
