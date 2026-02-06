"use client";

import Image from "next/image";
import { cn } from "@/lib/utils";

interface AppLogoProps {
  className?: string;
  size?: "sm" | "md" | "lg" | "xl";
  variant?: "full" | "icon";
}

const sizeMap = {
  sm: 24,
  md: 32,
  lg: 48,
  xl: 64,
};

/**
 * AppMeee Logo - Modern unified messaging icon
 * Three overlapping speech bubbles representing multi-platform messaging
 * Uses the shared icon.svg from public folder
 */
export function AppLogo({ className, size = "md" }: AppLogoProps) {
  const dimension = sizeMap[size];

  return (
    <Image
      src="/icon.svg"
      alt="AppMeee"
      width={dimension}
      height={dimension}
      className={cn("flex-shrink-0 rounded-[22%]", className)}
      unoptimized
    />
  );
}

/**
 * AppMeee Wordmark Logo with icon
 */
export function AppLogoFull({ className, size = "md" }: AppLogoProps) {
  const dimension = sizeMap[size];

  return (
    <div className={cn("flex items-center gap-2", className)}>
      <AppLogo size={size} />
      <span
        className="font-bold tracking-tight"
        style={{ fontSize: dimension * 0.625 }}
      >
        AppMeee
      </span>
    </div>
  );
}

/**
 * Simplified logo for small sizes (favicon, tiny icons)
 * Also uses the shared icon.svg
 */
export function AppLogoSimple({ className, size = "sm" }: AppLogoProps) {
  const dimension = sizeMap[size];

  return (
    <Image
      src="/icon.svg"
      alt="AppMeee"
      width={dimension}
      height={dimension}
      className={cn("flex-shrink-0 rounded-[22%]", className)}
      unoptimized
    />
  );
}

export default AppLogo;
