"use client";

import { createContext, useContext } from "react";
import type { BridgeContextValue } from "../../types";

// Discord bridge context
export const DiscordBridgeContext = createContext<BridgeContextValue | null>(
  null,
);

/**
 * Hook to access Discord bridge functionality
 *
 * @example
 * ```tsx
 * const { status, sendCommand, disconnect } = useDiscordBridge();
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
export function useDiscordBridge(): BridgeContextValue {
  const context = useContext(DiscordBridgeContext);
  if (!context) {
    throw new Error(
      "useDiscordBridge must be used within a DiscordBridgeProvider",
    );
  }
  return context;
}
