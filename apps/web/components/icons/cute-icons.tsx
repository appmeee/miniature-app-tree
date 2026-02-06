/**
 * Cute Icons - Re-export barrel file for backwards compatibility
 *
 * This file re-exports all icons from the organized icon modules:
 * - cute-icons-core.tsx: Navigation, UI controls, actions, arrows (~40 icons)
 * - cute-icons-status.tsx: Status indicators, security, notifications (~35 icons)
 * - cute-icons-content.tsx: Messaging, media, brand, files (~48 icons)
 *
 * For new imports, prefer importing from the specific module:
 * import { CuteHomeIcon } from '@/components/icons/cute-icons-core'
 * import { CuteCheckIcon } from '@/components/icons/cute-icons-status'
 * import { CuteMailIcon } from '@/components/icons/cute-icons-content'
 */

// Re-export all icons for backwards compatibility
export * from "./cute-icons-core";
export * from "./cute-icons-status";
export * from "./cute-icons-content";

// Re-export types
export type { IconProps } from "./types";
