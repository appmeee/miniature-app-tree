"use client";

import { createContext, useContext } from "react";
import type { BridgeContextValue } from "../../types";

// Signal bridge context
export const SignalBridgeContext = createContext<BridgeContextValue | null>(
  null,
);

/**
 * Hook to access Signal bridge functionality
 *
 * @example
 * ```tsx
 * const { status, sendCommand, disconnect } = useSignalBridge();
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
export function useSignalBridge(): BridgeContextValue {
  const context = useContext(SignalBridgeContext);
  if (!context) {
    throw new Error(
      "useSignalBridge must be used within a SignalBridgeProvider",
    );
  }
  return context;
}
