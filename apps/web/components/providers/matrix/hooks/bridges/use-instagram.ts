"use client";

import { createContext, useContext } from "react";
import type { BridgeContextValue } from "../../types";

export const InstagramBridgeContext = createContext<BridgeContextValue | null>(
  null,
);

export function useInstagramBridge(): BridgeContextValue {
  const context = useContext(InstagramBridgeContext);
  if (!context) {
    throw new Error(
      "useInstagramBridge must be used within a InstagramBridgeProvider",
    );
  }
  return context;
}
