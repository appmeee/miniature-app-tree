/**
 * Sad Wave Icon - A cute chibi character waving goodbye sadly
 * Used for the account deletion button to make it more user-friendly
 */

import { cn } from "@/lib/utils";

interface SadWaveIconProps {
  className?: string;
}

export function SadWaveIcon({ className }: SadWaveIconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("w-4 h-4", className)}
    >
      {/* Chibi face circle */}
      <circle cx="12" cy="12" r="9" fill="currentColor" opacity="0.15" />
      <circle
        cx="12"
        cy="12"
        r="9"
        stroke="currentColor"
        strokeWidth="1.5"
        fill="none"
      />

      {/* Sad eyebrows - angled down */}
      <path
        d="M7 9L9 8"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
      <path
        d="M17 9L15 8"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinecap="round"
      />

      {/* Sad eyes with tear drops */}
      <circle cx="9" cy="11" r="1" fill="currentColor" />
      <circle cx="15" cy="11" r="1" fill="currentColor" />

      {/* Tear drops */}
      <path
        d="M7.5 13C7.5 13 7 14.5 7.5 15C8 15.5 8.5 15 8.5 15C8.5 15 8 14 7.5 13Z"
        fill="currentColor"
        opacity="0.5"
      />

      {/* Sad mouth - frowning */}
      <path
        d="M9 16C9.5 15 10.5 14.5 12 14.5C13.5 14.5 14.5 15 15 16"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinecap="round"
      />

      {/* Little waving hand */}
      <path
        d="M19 7C19 7 20 6 21 7C22 8 21 9 21 9L20 10"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
      <circle cx="20.5" cy="6" r="0.8" fill="currentColor" opacity="0.3" />
    </svg>
  );
}
