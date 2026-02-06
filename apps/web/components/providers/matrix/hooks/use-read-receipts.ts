/**
 * Hook for Matrix read receipts functionality
 */

import { useCallback, useState, useEffect } from "react";
import type { MatrixClient, ReadReceipt } from "../types";

export interface UseReadReceiptsOptions {
  client: MatrixClient | null;
}

export interface UseReadReceiptsReturn {
  readReceiptPrivacy: boolean;
  setReadReceiptPrivacy: (isPrivate: boolean) => void;
  sendReadReceipt: (roomId: string, eventId: string) => Promise<void>;
  getReadReceipts: (roomId: string, eventId: string) => ReadReceipt[];
}

export function useReadReceipts({
  client,
}: UseReadReceiptsOptions): UseReadReceiptsReturn {
  // Initialize with false to avoid hydration mismatch, then load from localStorage in useEffect
  const [readReceiptPrivacy, setReadReceiptPrivacyState] =
    useState<boolean>(false);

  // Load read receipt privacy from localStorage after hydration
  useEffect(() => {
    const stored = localStorage.getItem("matrix-read-receipt-privacy");
    if (stored === "true") {
      setReadReceiptPrivacyState(true);
    }
  }, []);

  const setReadReceiptPrivacy = useCallback((isPrivate: boolean) => {
    setReadReceiptPrivacyState(isPrivate);
    if (typeof window !== "undefined") {
      localStorage.setItem("matrix-read-receipt-privacy", String(isPrivate));
    }
    console.log(
      `[Matrix] Read receipt privacy set to: ${isPrivate ? "private" : "public"}`,
    );
  }, []);

  const sendReadReceipt = useCallback(
    async (roomId: string, eventId: string) => {
      if (!client) {
        console.warn("[Matrix] Cannot send read receipt: not connected");
        return;
      }

      try {
        const room = client.getRoom(roomId);
        if (!room) {
          console.warn("[Matrix] Cannot send read receipt: room not found");
          return;
        }

        const event = room.findEventById(eventId);
        if (!event) {
          console.warn("[Matrix] Cannot send read receipt: event not found");
          return;
        }

        const receiptType = readReceiptPrivacy ? "m.read.private" : "m.read";
        await client.sendReadReceipt(event, receiptType);
        console.log(
          `[Matrix] Sent ${receiptType} receipt for event ${eventId}`,
        );
      } catch (err) {
        console.error("[Matrix] Failed to send read receipt:", err);
      }
    },
    [client, readReceiptPrivacy],
  );

  const getReadReceipts = useCallback(
    (roomId: string, eventId: string): ReadReceipt[] => {
      if (!client) return [];

      try {
        const room = client.getRoom(roomId);
        if (!room) return [];

        const event = room.findEventById(eventId);
        if (!event) return [];

        const receipts = room.getReceiptsForEvent(event);
        if (!receipts || !receipts.length) return [];

        return (
          receipts
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            .filter((r: any) => r.type === "m.read")
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            .map((r: any) => {
              const member = room.getMember(r.userId);
              return {
                userId: r.userId,
                displayName: member?.name,
                avatarUrl: member?.getAvatarUrl?.(
                  client.baseUrl,
                  24,
                  24,
                  "crop",
                  false,
                ),
                timestamp: r.data?.ts || Date.now(),
              };
            })
            .filter((r: ReadReceipt) => r.userId !== client.getUserId())
        );
      } catch (err) {
        console.error("[Matrix] Failed to get read receipts:", err);
        return [];
      }
    },
    [client],
  );

  return {
    readReceiptPrivacy,
    setReadReceiptPrivacy,
    sendReadReceipt,
    getReadReceipts,
  };
}
