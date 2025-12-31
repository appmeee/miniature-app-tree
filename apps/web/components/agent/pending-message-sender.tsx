'use client';

import { usePendingAgentMessages } from '@/hooks/use-pending-agent-messages';

/**
 * Invisible component that handles sending pending agent messages
 * via the Matrix SDK (required for encrypted bridge rooms).
 *
 * Must be rendered inside MatrixCoreProvider.
 */
export function PendingMessageSender() {
  // This hook polls for pending messages and sends them via Matrix
  usePendingAgentMessages(true);

  // No UI - just background functionality
  return null;
}
