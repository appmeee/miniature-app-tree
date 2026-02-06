/**
 * Design Tokens for Tailwind CSS
 *
 * This file bridges the comprehensive design-system.ts with Tailwind's configuration.
 * Import these tokens in tailwind.config.ts to ensure consistency between
 * the design system documentation and actual Tailwind utilities.
 *
 * Usage in components:
 * - Platform colors: `text-platform-discord`, `bg-platform-slack/10`
 * - Semantic colors: `text-semantic-success`, `bg-semantic-error`
 * - Brand colors: `bg-brand-500`, `text-brand-600`
 */

import {
  colors,
  typography,
  borders,
  shadows,
  animation,
} from "./design-system";

// ============================================
// PLATFORM COLORS
// For channel/integration-specific styling
// ============================================

/**
 * Platform brand colors for Tailwind
 * Usage: text-platform-discord, bg-platform-slack, border-platform-gmail
 */
export const platformColors = {
  discord: colors.platforms.discord.base,
  slack: colors.platforms.slack.base,
  gmail: colors.platforms.gmail.base,
  imessage: colors.platforms.imessage.base,
  whatsapp: colors.platforms.whatsapp.base,
  signal: colors.platforms.signal.base,
  matrix: colors.platforms.matrix.base,
} as const;

/**
 * Platform background colors (subtle, for badges/indicators)
 * These include transparency for overlays
 */
export const platformBgColors = {
  discord: colors.platforms.discord.bg,
  slack: colors.platforms.slack.bg,
  gmail: colors.platforms.gmail.bg,
  imessage: colors.platforms.imessage.bg,
  whatsapp: colors.platforms.whatsapp.bg,
  signal: colors.platforms.signal.bg,
  matrix: colors.platforms.matrix.bg,
} as const;

// ============================================
// SEMANTIC COLORS
// For status, feedback, and meaning
// ============================================

/**
 * Semantic colors for Tailwind
 * Usage: text-semantic-success, bg-semantic-warning, border-semantic-error
 */
export const semanticColors = {
  success: colors.semantic.success.base,
  "success-light": colors.semantic.success.light,
  "success-dark": colors.semantic.success.dark,
  warning: colors.semantic.warning.base,
  "warning-light": colors.semantic.warning.light,
  "warning-dark": colors.semantic.warning.dark,
  error: colors.semantic.error.base,
  "error-light": colors.semantic.error.light,
  "error-dark": colors.semantic.error.dark,
  info: colors.semantic.info.base,
  "info-light": colors.semantic.info.light,
  "info-dark": colors.semantic.info.dark,
} as const;

// ============================================
// BRAND COLORS
// Teal/cyan palette - primary brand identity
// ============================================

/**
 * Brand color palette for Tailwind
 * Usage: bg-brand-500, text-brand-600, border-brand-400
 */
export const brandColors = {
  50: colors.brand[50],
  100: colors.brand[100],
  200: colors.brand[200],
  300: colors.brand[300],
  400: colors.brand[400],
  500: colors.brand[500],
  600: colors.brand[600],
  700: colors.brand[700],
  800: colors.brand[800],
  900: colors.brand[900],
  950: colors.brand[950],
} as const;

// ============================================
// NEUTRAL COLORS
// Gray and slate palettes
// ============================================

export const grayColors = colors.gray;
export const slateColors = colors.slate;

// ============================================
// DARK THEME COLORS
// Semantic color tokens for dark mode
// ============================================

/**
 * Dark theme semantic colors
 * These are the actual values used in dark mode
 */
export const darkThemeColors = {
  bg: {
    base: colors.theme.dark.bg.primary, // #0a1a1a
    elevated: colors.theme.dark.surface.elevated, // #27272a
    surface: colors.theme.dark.surface.secondary, // #18181b
  },
  text: {
    primary: colors.theme.dark.text.primary, // #ffffff
    secondary: colors.theme.dark.text.secondary, // #d4d4d8
    muted: colors.theme.dark.text.muted, // #71717a
  },
  border: {
    DEFAULT: colors.theme.dark.border.primary,
    muted: colors.theme.dark.border.muted,
  },
} as const;

// ============================================
// TYPOGRAPHY TOKENS
// Font families aligned with actual usage
// ============================================

/**
 * Font family tokens for Tailwind
 * These reference CSS variables set in layout.tsx with comprehensive accessibility fallbacks
 */
export const fontFamily = {
  sans: [
    "var(--font-geist-sans)",
    "-apple-system",
    "BlinkMacSystemFont",
    "Segoe UI",
    "Roboto",
    "Oxygen",
    "Ubuntu",
    "Cantarell",
    "Fira Sans",
    "Droid Sans",
    "Helvetica Neue",
    "sans-serif",
  ],
  mono: [
    "var(--font-geist-mono)",
    "SF Mono",
    "Monaco",
    "Inconsolata",
    "Fira Code",
    "Fira Mono",
    "Roboto Mono",
    "Courier New",
    "monospace",
  ],
  display: typography.fonts.display.split(",").map((f) => f.trim()),
};

// ============================================
// ANIMATION TOKENS
// For custom Tailwind animations
// ============================================

/**
 * Animation timing functions for Tailwind
 */
export const transitionTimingFunction = {
  bounce: animation.timing.bounce,
  smooth: animation.timing.smooth,
  sharp: animation.timing.sharp,
  elastic: animation.timing.elastic,
  overshoot: animation.timing.overshoot,
} as const;

/**
 * Animation durations for Tailwind
 */
export const transitionDuration = {
  instant: animation.duration.instant,
  fast: animation.duration.fast,
  normal: animation.duration.normal,
  slow: animation.duration.slow,
  slower: animation.duration.slower,
  lazy: animation.duration.lazy,
} as const;

// ============================================
// SHADOW TOKENS
// For custom box-shadow utilities
// ============================================

/**
 * Glow shadow effects for Tailwind
 */
export const glowShadows = {
  sm: shadows.glow.sm,
  DEFAULT: shadows.glow.base,
  lg: shadows.glow.lg,
} as const;

/**
 * Brutal (hard-edge) shadows for Tailwind
 */
export const brutalShadows = {
  sm: shadows.brutal.sm,
  DEFAULT: shadows.brutal.base,
  md: shadows.brutal.md,
  lg: shadows.brutal.lg,
  xl: shadows.brutal.xl,
} as const;

// ============================================
// BORDER RADIUS TOKENS
// Extended radius options
// ============================================

export const borderRadius = {
  none: borders.radius.none,
  xs: borders.radius.xs,
  sm: borders.radius.sm,
  DEFAULT: borders.radius.base,
  md: borders.radius.md,
  lg: borders.radius.lg,
  xl: borders.radius.xl,
  "2xl": borders.radius["2xl"],
  "3xl": borders.radius["3xl"],
  full: borders.radius.full,
  blob: borders.radius.blob,
  squircle: borders.radius.squircle,
} as const;

// ============================================
// COMPLETE TAILWIND EXTENSION
// Ready to spread into tailwind.config.ts
// ============================================

/**
 * Complete Tailwind theme extension object
 * Use: theme.extend = { ...tailwindExtension }
 */
export const tailwindExtension = {
  colors: {
    platform: platformColors,
    "platform-bg": platformBgColors,
    semantic: semanticColors,
    brand: brandColors,
  },
  fontFamily,
  transitionTimingFunction,
  transitionDuration,
  boxShadow: {
    glow: glowShadows.DEFAULT,
    "glow-sm": glowShadows.sm,
    "glow-lg": glowShadows.lg,
    brutal: brutalShadows.DEFAULT,
    "brutal-sm": brutalShadows.sm,
    "brutal-md": brutalShadows.md,
    "brutal-lg": brutalShadows.lg,
    "brutal-xl": brutalShadows.xl,
  },
} as const;

// ============================================
// TYPE EXPORTS
// ============================================

export type PlatformName = keyof typeof platformColors;
export type SemanticColorName = keyof typeof semanticColors;
export type BrandColorScale = keyof typeof brandColors;
