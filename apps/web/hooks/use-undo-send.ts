"use client";

import { useState, useRef, useCallback, useEffect } from "react";

interface PendingSend {
  id: string;
  label: string;
  execute: () => Promise<void>;
  timeRemaining: number;
  enqueuedAt: number;
}

interface QueueSendParams {
  id: string;
  execute: () => Promise<void>;
  label: string;
}

interface PendingSendInfo {
  id: string;
  label: string;
  timeRemaining: number;
}

interface UseUndoSendResult {
  queueSend: (params: QueueSendParams) => void;
  cancelSend: (id: string) => void;
  pendingSends: PendingSendInfo[];
}

export function useUndoSend(delayMs: number = 5000): UseUndoSendResult {
  const [sends, setSends] = useState<PendingSend[]>([]);
  const timersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(
    new Map(),
  );
  const tickRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const removeSend = useCallback((id: string) => {
    const timer = timersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setSends((prev) => prev.filter((s) => s.id !== id));
  }, []);

  const queueSend = useCallback(
    (params: QueueSendParams) => {
      const { id, execute, label } = params;

      // Clear existing timer for this id if re-queued
      if (timersRef.current.has(id)) {
        clearTimeout(timersRef.current.get(id));
        timersRef.current.delete(id);
      }

      const enqueuedAt = Date.now();

      setSends((prev) => [
        ...prev.filter((s) => s.id !== id),
        { id, label, execute, timeRemaining: delayMs, enqueuedAt },
      ]);

      const timer = setTimeout(() => {
        timersRef.current.delete(id);
        setSends((prev) => prev.filter((s) => s.id !== id));
        execute().catch((err) =>
          console.error(`[useUndoSend] Send failed for "${id}":`, err),
        );
      }, delayMs);

      timersRef.current.set(id, timer);
    },
    [delayMs],
  );

  const cancelSend = useCallback(
    (id: string) => {
      removeSend(id);
    },
    [removeSend],
  );

  // Tick every 100ms to update timeRemaining for active sends
  useEffect(() => {
    if (sends.length === 0) {
      if (tickRef.current) {
        clearInterval(tickRef.current);
        tickRef.current = null;
      }
      return;
    }

    if (!tickRef.current) {
      tickRef.current = setInterval(() => {
        setSends((prev) =>
          prev.map((s) => ({
            ...s,
            timeRemaining: Math.max(
              0,
              delayMs - (Date.now() - s.enqueuedAt),
            ),
          })),
        );
      }, 100);
    }

    return () => {
      if (tickRef.current) {
        clearInterval(tickRef.current);
        tickRef.current = null;
      }
    };
  }, [sends.length, delayMs]);

  // Cleanup all timers on unmount
  useEffect(() => {
    return () => {
      timersRef.current.forEach((timer) => clearTimeout(timer));
      timersRef.current.clear();
      if (tickRef.current) {
        clearInterval(tickRef.current);
      }
    };
  }, []);

  const pendingSends: PendingSendInfo[] = sends.map(
    ({ id, label, timeRemaining }) => ({
      id,
      label,
      timeRemaining,
    }),
  );

  return { queueSend, cancelSend, pendingSends };
}
