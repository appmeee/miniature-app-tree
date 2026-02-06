"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Send, Undo2, Check, AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { create } from "zustand";

// Store for managing pending sends
interface PendingSend {
  id: string;
  messageId: string;
  subject: string;
  recipients: string[];
  undoDelay: number; // seconds
  startedAt: number;
  status: "pending" | "cancelled" | "sent" | "failed";
}

interface UndoSendStore {
  pendingSends: PendingSend[];
  addPendingSend: (send: Omit<PendingSend, "startedAt" | "status">) => void;
  cancelSend: (id: string) => void;
  markSent: (id: string) => void;
  markFailed: (id: string) => void;
  removeSend: (id: string) => void;
}

export const useUndoSendStore = create<UndoSendStore>((set) => ({
  pendingSends: [],
  addPendingSend: (send) =>
    set((state) => ({
      pendingSends: [
        ...state.pendingSends,
        { ...send, startedAt: Date.now(), status: "pending" },
      ],
    })),
  cancelSend: (id) =>
    set((state) => ({
      pendingSends: state.pendingSends.map((s) =>
        s.id === id ? { ...s, status: "cancelled" } : s,
      ),
    })),
  markSent: (id) =>
    set((state) => ({
      pendingSends: state.pendingSends.map((s) =>
        s.id === id ? { ...s, status: "sent" } : s,
      ),
    })),
  markFailed: (id) =>
    set((state) => ({
      pendingSends: state.pendingSends.map((s) =>
        s.id === id ? { ...s, status: "failed" } : s,
      ),
    })),
  removeSend: (id) =>
    set((state) => ({
      pendingSends: state.pendingSends.filter((s) => s.id !== id),
    })),
}));

// Undo Toast Container - renders all pending sends
export function UndoToastContainer() {
  const { pendingSends, removeSend } = useUndoSendStore();

  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2">
      <AnimatePresence mode="popLayout">
        {pendingSends.map((send) => (
          <UndoToast
            key={send.id}
            send={send}
            onRemove={() => removeSend(send.id)}
          />
        ))}
      </AnimatePresence>
    </div>
  );
}

interface UndoToastProps {
  send: PendingSend;
  onRemove: () => void;
}

function UndoToast({ send, onRemove }: UndoToastProps) {
  const [timeRemaining, setTimeRemaining] = useState(send.undoDelay);
  const [progress, setProgress] = useState(100);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const { cancelSend, markSent } = useUndoSendStore();

  // Countdown timer
  useEffect(() => {
    if (send.status !== "pending") return;

    const endTime = send.startedAt + send.undoDelay * 1000;

    intervalRef.current = setInterval(() => {
      const now = Date.now();
      const remaining = Math.max(0, endTime - now);
      const seconds = Math.ceil(remaining / 1000);

      setTimeRemaining(seconds);
      setProgress((remaining / (send.undoDelay * 1000)) * 100);

      if (remaining <= 0) {
        if (intervalRef.current) clearInterval(intervalRef.current);
        handleSend();
      }
    }, 50);

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [send.status, send.startedAt, send.undoDelay]);

  const handleUndo = useCallback(async () => {
    if (intervalRef.current) clearInterval(intervalRef.current);
    cancelSend(send.id);

    try {
      await fetch(`/api/messages/send/${send.messageId}/undo`, {
        method: "POST",
      });
    } catch (error) {
      console.error("Failed to cancel send:", error);
    }

    // Remove after showing cancelled state
    setTimeout(onRemove, 2000);
  }, [send.id, send.messageId, cancelSend, onRemove]);

  const handleSend = useCallback(async () => {
    markSent(send.id);
    // Remove after showing sent state
    setTimeout(onRemove, 2000);
  }, [send.id, markSent, onRemove]);

  const handleDismiss = () => {
    if (intervalRef.current) clearInterval(intervalRef.current);
    onRemove();
  };

  // Status-specific rendering
  if (send.status === "cancelled") {
    return (
      <StatusToast
        icon={<Undo2 className="w-5 h-5" />}
        message="Message cancelled"
        color="amber"
        onDismiss={handleDismiss}
      />
    );
  }

  if (send.status === "sent") {
    return (
      <StatusToast
        icon={<Check className="w-5 h-5" />}
        message="Message sent"
        color="brand"
        onDismiss={handleDismiss}
      />
    );
  }

  if (send.status === "failed") {
    return (
      <StatusToast
        icon={<AlertCircle className="w-5 h-5" />}
        message="Failed to send"
        color="red"
        onDismiss={handleDismiss}
      />
    );
  }

  // Main pending toast
  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 20, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -20, scale: 0.95 }}
      className={cn(
        "relative flex items-center gap-3 px-4 py-3 rounded-xl",
        "bg-zinc-900/95 backdrop-blur-xl",
        "border border-zinc-700/50",
        "shadow-[0_8px_32px_rgba(0,0,0,0.4)]",
        "min-w-[320px] max-w-[400px]",
      )}
    >
      {/* Circular progress timer */}
      <div className="relative flex-shrink-0">
        <svg className="w-12 h-12 -rotate-90" viewBox="0 0 48 48">
          {/* Background circle */}
          <circle
            cx="24"
            cy="24"
            r="20"
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            className="text-zinc-700/50"
          />
          {/* Progress circle */}
          <motion.circle
            cx="24"
            cy="24"
            r="20"
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
            className="text-brand-500"
            strokeDasharray={125.6}
            strokeDashoffset={125.6 * (1 - progress / 100)}
            style={{ transition: "stroke-dashoffset 50ms linear" }}
          />
        </svg>
        {/* Time remaining */}
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="text-sm font-bold text-brand-400 tabular-nums">
            {timeRemaining}
          </span>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-0.5">
          <Send className="w-4 h-4 text-brand-400" />
          <span className="text-sm font-medium text-zinc-200">Sending...</span>
        </div>
        <p className="text-xs text-zinc-500 truncate">
          To: {send.recipients.slice(0, 2).join(", ")}
          {send.recipients.length > 2 && ` +${send.recipients.length - 2}`}
        </p>
        {send.subject && (
          <p className="text-xs text-zinc-400 truncate mt-0.5">
            {send.subject}
          </p>
        )}
      </div>

      {/* Undo button */}
      <motion.button
        onClick={handleUndo}
        className={cn(
          "flex items-center gap-1.5 px-3 py-1.5 rounded-lg",
          "bg-zinc-800 hover:bg-zinc-700",
          "border border-zinc-600/50",
          "text-sm font-medium text-zinc-200",
          "transition-colors",
        )}
        whileHover={{ scale: 1.02 }}
        whileTap={{ scale: 0.98 }}
      >
        <Undo2 className="w-4 h-4" />
        Undo
      </motion.button>

      {/* Dismiss button */}
      <button
        onClick={handleDismiss}
        className={cn(
          "absolute -top-2 -right-2 p-1 rounded-full",
          "bg-zinc-800 hover:bg-zinc-700 border border-zinc-700",
          "text-zinc-500 hover:text-zinc-300",
          "transition-colors opacity-0 group-hover:opacity-100",
        )}
      >
        <X className="w-3 h-3" />
      </button>

      {/* Progress bar at bottom */}
      <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-zinc-800 rounded-b-xl overflow-hidden">
        <motion.div
          className="h-full bg-gradient-to-r from-brand-500 to-brand-400"
          style={{ width: `${progress}%`, transition: "width 50ms linear" }}
        />
      </div>
    </motion.div>
  );
}

// Status toast for completed states
function StatusToast({
  icon,
  message,
  color,
  onDismiss,
}: {
  icon: React.ReactNode;
  message: string;
  color: "brand" | "amber" | "red";
  onDismiss: () => void;
}) {
  const colorClasses = {
    brand: "text-brand-400 bg-brand-500/10 border-brand-500/30",
    amber: "text-amber-400 bg-amber-500/10 border-amber-500/30",
    red: "text-red-400 bg-red-500/10 border-red-500/30",
  };

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 20, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.9 }}
      className={cn(
        "flex items-center gap-3 px-4 py-3 rounded-xl",
        "bg-zinc-900/95 backdrop-blur-xl border",
        "shadow-[0_8px_32px_rgba(0,0,0,0.4)]",
        "min-w-[200px]",
        colorClasses[color],
      )}
      onClick={onDismiss}
    >
      {icon}
      <span className="text-sm font-medium">{message}</span>
    </motion.div>
  );
}

// Hook for using undo send
export function useUndoSend() {
  const { addPendingSend, pendingSends } = useUndoSendStore();

  const sendWithUndo = useCallback(
    async (options: {
      channelId: string;
      to: string[];
      cc?: string[];
      bcc?: string[];
      subject?: string;
      body: string;
      htmlBody?: string;
      undoDelay?: number;
    }) => {
      const { undoDelay = 5, ...messageData } = options;

      try {
        const res = await fetch("/api/messages/send", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...messageData, undoDelay }),
        });

        if (!res.ok) {
          throw new Error("Failed to send message");
        }

        const data = await res.json();

        if (data.undoAvailable) {
          addPendingSend({
            id: data.messageId,
            messageId: data.messageId,
            subject: options.subject || "No Subject",
            recipients: options.to,
            undoDelay,
          });
        }

        return data;
      } catch (error) {
        console.error("Send error:", error);
        throw error;
      }
    },
    [addPendingSend],
  );

  return {
    sendWithUndo,
    hasPendingSends: pendingSends.some((s) => s.status === "pending"),
    pendingCount: pendingSends.filter((s) => s.status === "pending").length,
  };
}
