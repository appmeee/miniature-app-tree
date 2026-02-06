"use client";

import { cn } from "@/lib/utils";
import { useState, useEffect } from "react";

interface IconProps {
  className?: string;
  size?: number;
  seed?: string; // Optional seed for color randomization
}

// ═══════════════════════════════════════════════════════════════════════════
// COLOR THEMES - Playful pastel palettes that get randomly assigned per user
// ═══════════════════════════════════════════════════════════════════════════

const COLOR_THEMES = [
  {
    // Lavender Dream
    primary: "#9B7ED9",
    secondary: "#D4C4ED",
    accent1: "#FF8FAB",
    accent2: "#7EDDB5",
    accent3: "#FFE066",
    fill: "#FFF8F0",
  },
  {
    // Ocean Breeze
    primary: "#5B9BD5",
    secondary: "#B4D4F1",
    accent1: "#FF7F7F",
    accent2: "#7FD4B8",
    accent3: "#FFD97F",
    fill: "#F0F8FF",
  },
  {
    // Sunset Coral
    primary: "#E07B7B",
    secondary: "#F4BFBF",
    accent1: "#7B9FE0",
    accent2: "#7FD4A3",
    accent3: "#FFE599",
    fill: "#FFF5F5",
  },
  {
    // Mint Fresh
    primary: "#5BB5A6",
    secondary: "#B4E4DA",
    accent1: "#E07BC5",
    accent2: "#7B9FE0",
    accent3: "#FFD97F",
    fill: "#F0FFF8",
  },
  {
    // Golden Hour
    primary: "#D4A05A",
    secondary: "#F4DEB4",
    accent1: "#7B9FE0",
    accent2: "#7FD4B8",
    accent3: "#E07B9F",
    fill: "#FFFBF0",
  },
  {
    // Berry Bliss
    primary: "#9F7BC5",
    secondary: "#D4BFE4",
    accent1: "#5BB5A6",
    accent2: "#FFD97F",
    accent3: "#FF8FAB",
    fill: "#FAF5FF",
  },
];

// Default theme (index 0) for SSR - ensures hydration match
const DEFAULT_THEME = COLOR_THEMES[0];

// Generate a consistent theme index from a seed string
function getThemeFromSeed(seed: string): (typeof COLOR_THEMES)[0] {
  // Hash the seed to get a consistent index
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash << 5) - hash + seed.charCodeAt(i);
    hash = hash & hash;
  }
  return COLOR_THEMES[Math.abs(hash) % COLOR_THEMES.length];
}

// Hook to get consistent theme - handles SSR hydration safely
function useIconTheme(seed?: string) {
  // Start with default theme for SSR hydration
  const [theme, setTheme] = useState(DEFAULT_THEME);

  useEffect(() => {
    // Only randomize on client after hydration
    if (seed) {
      setTheme(getThemeFromSeed(seed));
    } else {
      // Use session-stable random index
      const stored = sessionStorage.getItem("appmeee-icon-theme");
      if (stored) {
        setTheme(COLOR_THEMES[parseInt(stored, 10) % COLOR_THEMES.length]);
      } else {
        const randomIndex = Math.floor(Math.random() * COLOR_THEMES.length);
        sessionStorage.setItem("appmeee-icon-theme", randomIndex.toString());
        setTheme(COLOR_THEMES[randomIndex]);
      }
    }
  }, [seed]);

  return theme;
}

// ═══════════════════════════════════════════════════════════════════════════
// HEADER ICONS - Colorful, illustrated icons inspired by modern app design
// Design philosophy: Playful fills, soft colors, memorable character
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Notification Bell Icon - Colorful illustrated bell
 */
export function NotificationIcon({ className, size = 24, seed }: IconProps) {
  const theme = useIconTheme(seed);

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("flex-shrink-0", className)}
    >
      {/* Bell body */}
      <path
        d="M12 3C8.5 3 6 5.5 6 9V13L4.5 16C4.2 16.5 4.5 17 5 17H19C19.5 17 19.8 16.5 19.5 16L18 13V9C18 5.5 15.5 3 12 3Z"
        fill={theme.fill}
        stroke={theme.primary}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Bell highlight */}
      <path
        d="M12 3C10 3 8 4 7 6"
        stroke={theme.secondary}
        strokeWidth="2"
        strokeLinecap="round"
      />
      {/* Clapper */}
      <path
        d="M10 17C10 18.7 10.9 20 12 20C13.1 20 14 18.7 14 17"
        fill={theme.accent1}
        stroke={theme.primary}
        strokeWidth="1.2"
        strokeLinecap="round"
      />
      {/* Top nub */}
      <circle
        cx="12"
        cy="3"
        r="1.5"
        fill={theme.accent2}
        stroke={theme.primary}
        strokeWidth="0.8"
      />
      {/* Notification dot */}
      <circle
        cx="17"
        cy="6"
        r="2.5"
        fill={theme.accent1}
        stroke={theme.fill}
        strokeWidth="1"
      />
    </svg>
  );
}

/**
 * Agent/Bot Icon - Colorful friendly robot face
 */
export function AgentIcon({ className, size = 24, seed }: IconProps) {
  const theme = useIconTheme(seed);

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("flex-shrink-0", className)}
    >
      {/* Head */}
      <rect
        x="4"
        y="6"
        width="16"
        height="13"
        rx="4"
        fill={theme.fill}
        stroke={theme.primary}
        strokeWidth="1.5"
      />
      {/* Face plate */}
      <rect x="6" y="8" width="12" height="9" rx="2" fill={theme.secondary} />
      {/* Antenna */}
      <path
        d="M12 6V3"
        stroke={theme.primary}
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <circle
        cx="12"
        cy="2"
        r="1.5"
        fill={theme.accent3}
        stroke={theme.primary}
        strokeWidth="0.8"
      />
      {/* Eyes - colorful */}
      <circle cx="9" cy="11.5" r="1.8" fill={theme.accent2} />
      <circle cx="15" cy="11.5" r="1.8" fill={theme.accent2} />
      {/* Eye shine */}
      <circle cx="9.5" cy="11" r="0.6" fill={theme.fill} />
      <circle cx="15.5" cy="11" r="0.6" fill={theme.fill} />
      {/* Smile */}
      <path
        d="M9 15C9 15 10.5 16.5 12 16.5C13.5 16.5 15 15 15 15"
        stroke={theme.accent1}
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      {/* Ear decorations */}
      <circle cx="3" cy="12" r="1.5" fill={theme.accent1} />
      <circle cx="21" cy="12" r="1.5" fill={theme.accent1} />
    </svg>
  );
}

/**
 * Theme Toggle Icon - Sun/Moon hybrid that works for both modes
 */
export function ThemeIcon({
  className,
  size = 24,
  isDark = false,
}: IconProps & { isDark?: boolean }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("flex-shrink-0", className)}
    >
      {isDark ? (
        // Moon with stars
        <>
          <path
            d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="currentColor"
            fillOpacity="0.1"
          />
          <circle cx="18" cy="6" r="1" fill="currentColor" />
          <circle cx="20" cy="10" r="0.5" fill="currentColor" />
        </>
      ) : (
        // Sun with rays
        <>
          <circle
            cx="12"
            cy="12"
            r="5"
            stroke="currentColor"
            strokeWidth="1.8"
            fill="currentColor"
            fillOpacity="0.15"
          />
          <path
            d="M12 2V4M12 20V22M4 12H2M22 12H20M5.64 5.64L7.05 7.05M16.95 16.95L18.36 18.36M5.64 18.36L7.05 16.95M16.95 7.05L18.36 5.64"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </>
      )}
    </svg>
  );
}

/**
 * Custom Calendar Icon - Colorful illustrated calendar
 * Features playful fills and randomized color theme per user
 */
export function CalendarIcon({ className, size = 24, seed }: IconProps) {
  const theme = useIconTheme(seed);

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("flex-shrink-0", className)}
    >
      {/* Calendar body - main page */}
      <rect
        x="3"
        y="5"
        width="18"
        height="16"
        rx="2.5"
        fill={theme.fill}
        stroke={theme.primary}
        strokeWidth="1.5"
      />

      {/* Header bar */}
      <rect x="3" y="5" width="18" height="5" rx="2.5" fill={theme.secondary} />
      <rect x="3" y="8" width="18" height="2" fill={theme.secondary} />

      {/* Calendar rings */}
      <rect x="7" y="3" width="2" height="4" rx="1" fill={theme.primary} />
      <rect x="15" y="3" width="2" height="4" rx="1" fill={theme.primary} />

      {/* Date grid - colorful dots */}
      <circle cx="7.5" cy="13" r="1.3" fill={theme.accent1} />
      <circle cx="12" cy="13" r="1.3" fill={theme.accent2} />
      <circle cx="16.5" cy="13" r="1.3" fill={theme.accent3} />
      <circle cx="7.5" cy="17" r="1.3" fill={theme.primary} fillOpacity="0.4" />
      <circle cx="12" cy="17" r="1.3" fill={theme.primary} fillOpacity="0.4" />
      <circle
        cx="16.5"
        cy="17"
        r="1.3"
        fill={theme.accent1}
        fillOpacity="0.6"
      />
    </svg>
  );
}

/**
 * Custom Contacts Icon - Address book style like the inspiration
 * Features binding spine, colorful tabs, and person silhouette
 */
export function ContactsIcon({ className, size = 24, seed }: IconProps) {
  const theme = useIconTheme(seed);

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("flex-shrink-0", className)}
    >
      {/* Back page for depth */}
      <rect
        x="5"
        y="2"
        width="16"
        height="20"
        rx="2"
        fill={theme.secondary}
        stroke={theme.primary}
        strokeWidth="1.2"
      />

      {/* Colorful tabs on the side */}
      <rect x="20" y="5" width="3" height="4" rx="0.5" fill={theme.accent1} />
      <rect x="20" y="10" width="3" height="4" rx="0.5" fill={theme.accent2} />
      <rect x="20" y="15" width="3" height="4" rx="0.5" fill={theme.accent3} />

      {/* Main page */}
      <rect
        x="3"
        y="3"
        width="16"
        height="18"
        rx="2"
        fill={theme.fill}
        stroke={theme.primary}
        strokeWidth="1.5"
      />

      {/* Binding spine */}
      <rect x="3" y="3" width="4" height="18" rx="1" fill={theme.secondary} />

      {/* Binding holes */}
      <rect
        x="4.5"
        y="5"
        width="1.5"
        height="2"
        rx="0.5"
        fill={theme.primary}
        fillOpacity="0.6"
      />
      <rect
        x="4.5"
        y="8.5"
        width="1.5"
        height="2"
        rx="0.5"
        fill={theme.primary}
        fillOpacity="0.6"
      />
      <rect
        x="4.5"
        y="12"
        width="1.5"
        height="2"
        rx="0.5"
        fill={theme.primary}
        fillOpacity="0.6"
      />
      <rect
        x="4.5"
        y="15.5"
        width="1.5"
        height="2"
        rx="0.5"
        fill={theme.primary}
        fillOpacity="0.6"
      />

      {/* Person silhouette */}
      <circle
        cx="13"
        cy="9"
        r="2.5"
        fill={theme.primary}
        fillOpacity="0.2"
        stroke={theme.primary}
        strokeWidth="1.2"
      />
      <path
        d="M9 17C9 14.5 10.8 12.5 13 12.5C15.2 12.5 17 14.5 17 17"
        stroke={theme.primary}
        strokeWidth="1.2"
        strokeLinecap="round"
        fill="none"
      />

      {/* Text lines */}
      <rect x="10" y="18" width="6" height="1" rx="0.5" fill={theme.accent1} />
      <rect
        x="11"
        y="19.5"
        width="4"
        height="1"
        rx="0.5"
        fill={theme.accent1}
        fillOpacity="0.6"
      />
    </svg>
  );
}

/**
 * Custom Sparkle Calendar Icon - For empty states
 * A calendar with sparkle effects suggesting something special
 */
export function SparkleCalendarIcon({ className, size = 24 }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("flex-shrink-0", className)}
    >
      {/* Calendar base */}
      <rect
        x="3"
        y="6"
        width="16"
        height="14"
        rx="3"
        stroke="currentColor"
        strokeWidth="1.8"
        fill="none"
      />

      {/* Calendar rings */}
      <line
        x1="7"
        y1="3"
        x2="7"
        y2="7"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <line
        x1="14"
        y1="3"
        x2="14"
        y2="7"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />

      {/* Sparkle effects */}
      <path
        d="M20 4L20.5 5.5L22 6L20.5 6.5L20 8L19.5 6.5L18 6L19.5 5.5L20 4Z"
        fill="currentColor"
        fillOpacity="0.8"
      />
      <path
        d="M21 11L21.3 12L22.3 12.3L21.3 12.6L21 13.6L20.7 12.6L19.7 12.3L20.7 12L21 11Z"
        fill="currentColor"
        fillOpacity="0.5"
      />

      {/* Check mark - success indication */}
      <path
        d="M7.5 13.5L10 16L15 11"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * Custom Address Book Icon - Alternative contacts icon
 * More traditional book-style
 */
export function AddressBookIcon({ className, size = 24 }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("flex-shrink-0", className)}
    >
      {/* Book base */}
      <rect
        x="4"
        y="3"
        width="16"
        height="18"
        rx="2"
        stroke="currentColor"
        strokeWidth="1.8"
        fill="currentColor"
        fillOpacity="0.05"
      />

      {/* Book binding tabs */}
      <rect x="2" y="6" width="3" height="2" rx="0.5" fill="currentColor" />
      <rect x="2" y="11" width="3" height="2" rx="0.5" fill="currentColor" />
      <rect x="2" y="16" width="3" height="2" rx="0.5" fill="currentColor" />

      {/* Person silhouette in book */}
      <circle
        cx="12"
        cy="9"
        r="2.5"
        stroke="currentColor"
        strokeWidth="1.5"
        fill="none"
      />
      <path
        d="M8 17C8 14.7909 9.79086 13 12 13C14.2091 13 16 14.7909 16 17"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

/**
 * Custom Event Icon - For calendar events with time indicator
 */
export function EventIcon({ className, size = 24 }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("flex-shrink-0", className)}
    >
      {/* Clock face */}
      <circle
        cx="12"
        cy="12"
        r="9"
        stroke="currentColor"
        strokeWidth="1.8"
        fill="currentColor"
        fillOpacity="0.05"
      />

      {/* Clock hands */}
      <path
        d="M12 6V12L15.5 14"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Small notification dot */}
      <circle cx="18" cy="6" r="2.5" fill="currentColor" />
    </svg>
  );
}
