"use client";

import { createContext, useContext } from "react";
import type { BridgeContextValue } from "../../types";

// iMessage bridge context
export const IMessageBridgeContext = createContext<BridgeContextValue | null>(
  null,
);

/**
 * Hook to access iMessage bridge functionality
 *
 * @example
 * ```tsx
 * const { status, sendCommand, disconnect } = useIMessageBridge();
 *
 * // Send a status command
 * const response = await sendCommand('status');
 *
 * // Check connection status
 * if (status?.connected) {
 *   console.log('Connected as:', status.username);
 * }
 * ```
 */
export function useIMessageBridge(): BridgeContextValue {
  const context = useContext(IMessageBridgeContext);
  if (!context) {
    throw new Error(
      "useIMessageBridge must be used within an IMessageBridgeProvider",
    );
  }
  return context;
}
