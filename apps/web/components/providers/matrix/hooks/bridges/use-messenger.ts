"use client";

import { createContext, useContext } from "react";
import type { BridgeContextValue } from "../../types";

export const MessengerBridgeContext = createContext<BridgeContextValue | null>(
  null,
);

export function useMessengerBridge(): BridgeContextValue {
  const context = useContext(MessengerBridgeContext);
  if (!context) {
    throw new Error(
      "useMessengerBridge must be used within a MessengerBridgeProvider",
    );
  }
  return context;
}
