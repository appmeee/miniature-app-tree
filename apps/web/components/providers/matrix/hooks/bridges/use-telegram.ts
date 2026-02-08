"use client";

import { createContext, useContext } from "react";
import type { BridgeContextValue } from "../../types";

export const TelegramBridgeContext = createContext<BridgeContextValue | null>(
  null,
);

export function useTelegramBridge(): BridgeContextValue {
  const context = useContext(TelegramBridgeContext);
  if (!context) {
    throw new Error(
      "useTelegramBridge must be used within a TelegramBridgeProvider",
    );
  }
  return context;
}
