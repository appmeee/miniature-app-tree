"use client";

import { createContext, useContext } from "react";
import type { BridgeContextValue } from "../../types";

// Slack bridge context
export const SlackBridgeContext = createContext<BridgeContextValue | null>(
  null,
);

/**
 * Hook to access Slack bridge functionality
 *
 * @example
 * ```tsx
 * const { status, sendCommand, disconnect } = useSlackBridge();
 *
 * // Send a login command
 * const response = await sendCommand('login');
 *
 * // Check connection status
 * if (status?.connected) {
 *   console.log('Connected as:', status.username);
 * }
 * ```
 */
export function useSlackBridge(): BridgeContextValue {
  const context = useContext(SlackBridgeContext);
  if (!context) {
    throw new Error("useSlackBridge must be used within a SlackBridgeProvider");
  }
  return context;
}
