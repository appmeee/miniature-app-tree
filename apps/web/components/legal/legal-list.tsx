import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface LegalListProps {
  children: ReactNode;
  className?: string;
}

export function LegalList({ children, className }: LegalListProps) {
  return <ul className={cn("list-disc pl-5 space-y-2", className)}>{children}</ul>;
}
