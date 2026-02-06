/**
 * AppMeee Custom Icons
 *
 * Icon System Architecture:
 * - cute-icons-core.tsx: Navigation, UI controls, actions, arrows (~40 icons)
 * - cute-icons-status.tsx: Status indicators, security, notifications (~35 icons)
 * - cute-icons-content.tsx: Messaging, media, brand, files (~48 icons)
 *
 * Style guidelines:
 * - Rounded, friendly shapes with cute personality
 * - Support currentColor for theming
 * - Consistent stroke width (1.5)
 * - 24x24 viewBox standard
 */

// Shared types
export type { IconProps, IconComponent } from "./types";

// Cute icon system (organized by category)
export * from "./cute-icons-core";
export * from "./cute-icons-status";
export * from "./cute-icons-content";

// Channel/Platform icons
export * from "./channel-icons";

// App branding
export * from "./app-logo";

// Custom styled icons
export * from "./custom-icons";
export * from "./sad-wave-icon";

// Landing page specific
export * from "./landing-icons";
export * from "./feature-icons";

// Pricing icons - export only unique animated icons (avoid conflicts with cute-icons)
export {
  FreePlanIcon,
  ProPlanIcon,
  BusinessPlanIcon,
  EnterprisePlanIcon,
  CuteAIIcon,
  CuteLightningIcon,
  CuteEncryptionIcon,
  CuteSuggestIcon,
  CuteDelegateIcon,
  // Note: CuteShieldIcon, CuteClockIcon, CuteMessageIcon, CuteEyeIcon, CuteUsersIcon
  // are intentionally NOT exported here to avoid conflicts with cute-icons-*.tsx
  // Import directly from pricing-icons.tsx if you need the animated versions
} from "./pricing-icons";
