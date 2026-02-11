"use client";

import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";

interface PendingSendInfo {
  id: string;
  label: string;
  timeRemaining: number;
}

interface UndoSendToastProps {
  pendingSends: PendingSendInfo[];
  onCancel: (id: string) => void;
}

export function UndoSendToast({ pendingSends, onCancel }: UndoSendToastProps) {
  return (
    <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 flex flex-col gap-2">
      <AnimatePresence mode="popLayout">
        {pendingSends.map((send) => {
          const seconds = Math.ceil(send.timeRemaining / 1000);
          const maxMs = 5000;
          const progress = Math.min(send.timeRemaining / maxMs, 1);

          return (
            <motion.div
              key={send.id}
              layout
              initial={{ opacity: 0, y: 40, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 20, scale: 0.95 }}
              transition={{ type: "spring", stiffness: 400, damping: 30 }}
              className={cn(
                "flex items-center gap-3 px-4 py-3 rounded-xl",
                "bg-gray-900 dark:bg-gray-800 text-white shadow-2xl",
                "max-w-md w-[360px]",
              )}
            >
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">{send.label}</p>
                <div className="mt-1.5 h-1 w-full rounded-full bg-white/10 overflow-hidden">
                  <motion.div
                    className="h-full rounded-full bg-brand-400"
                    initial={{ width: "100%" }}
                    animate={{ width: `${progress * 100}%` }}
                    transition={{ duration: 0.15, ease: "linear" }}
                  />
                </div>
              </div>

              <span className="text-xs tabular-nums text-white/60 shrink-0">
                {seconds}s
              </span>

              <button
                onClick={() => onCancel(send.id)}
                className={cn(
                  "shrink-0 px-3 py-1.5 rounded-lg text-sm font-semibold",
                  "bg-brand-500 hover:bg-brand-400 text-white",
                  "transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400",
                )}
              >
                Undo
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
