"use client";

/**
 * Email Reader Concept
 *
 * This file re-exports from the modularized email-reader directory
 * to maintain backward compatibility with existing imports.
 *
 * The actual implementation is now split across:
 * - email-reader/types.ts - Type definitions
 * - email-reader/tokens.ts - Design tokens
 * - email-reader/utils.ts - Utility functions
 * - email-reader/email-list.tsx - List components
 * - email-reader/email-detail.tsx - Reading pane
 * - email-reader/compose-modal.tsx - Compose with templates/signatures
 * - email-reader/command-palette.tsx - Keyboard command interface
 * - email-reader/keyboard-hints.tsx - Shortcut hints
 * - email-reader/action-buttons.tsx - Action button components
 * - email-reader/demo-data.ts - Demo emails
 * - email-reader/index.tsx - Main component
 */

// Re-export everything from the modular implementation
export {
  EmailReaderConcept,
  demoEmails,
  type EmailThread,
  type EmailMessage,
  type SendReplyParams,
  type SendNewEmailParams,
  type EmailReaderConceptProps,
} from "./email-reader";

// Default export for convenience
export { default } from "./email-reader";
