"use client";

import { createContext, useContext } from "react";
import type { BridgeContextValue } from "../../types";

// WhatsApp bridge context
export const WhatsAppBridgeContext = createContext<BridgeContextValue | null>(
  null,
);

/**
 * Hook to access WhatsApp bridge functionality
 *
 * @example
 * ```tsx
 * const { status, sendCommand, disconnect } = useWhatsAppBridge();
 *
 * // Send a login command
 * const qrCode = await sendCommand('login');
 *
 * // Check connection status
 * if (status?.connected) {
 *   console.log('Connected as:', status.username);
 * }
 * ```
 */
export function useWhatsAppBridge(): BridgeContextValue {
  const context = useContext(WhatsAppBridgeContext);
  if (!context) {
    throw new Error(
      "useWhatsAppBridge must be used within a WhatsAppBridgeProvider",
    );
  }
  return context;
}
