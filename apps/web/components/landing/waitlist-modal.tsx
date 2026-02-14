"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  CuteCheckCircleIcon,
  CuteLoaderIcon,
  CuteMailIcon,
  CuteXIcon,
  CuteUsersIcon,
} from "@/components/icons/cute-icons";
import { Button } from "@/components/ui/button";

interface WaitlistModalProps {
  isOpen: boolean;
  onClose: () => void;
  source?: string;
}

export function WaitlistModal({
  isOpen,
  onClose,
  source = "landing_page",
}: WaitlistModalProps) {
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [error, setError] = useState("");
  const [position, setPosition] = useState<number | null>(null);

  // Lock body scroll when modal is open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError("");

    try {
      const res = await fetch("/api/waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, name: name || undefined, source }),
      });

      const data = await res.json();

      if (res.ok) {
        setIsSubmitted(true);
        setPosition(data.position || null);
      } else {
        setError(data.error || "Something went wrong. Please try again.");
      }
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleClose = () => {
    onClose();
    // Reset state after animation completes
    setTimeout(() => {
      setIsSubmitted(false);
      setEmail("");
      setName("");
      setError("");
      setPosition(null);
    }, 300);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={handleClose}
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
          />

          {/* Modal */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ type: "spring", duration: 0.3, bounce: 0.1 }}
            className="relative w-full max-w-md mx-4"
          >
            <div className="bg-background rounded-2xl shadow-2xl shadow-black/20 overflow-hidden border border-border">
              {/* Header */}
              <div className="flex items-center justify-between px-6 py-4 border-b border-border">
                <h2 className="text-lg font-semibold text-foreground">
                  Desktop App Waitlist
                </h2>
                <button
                  onClick={handleClose}
                  className="p-2 -mr-2 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                >
                  <CuteXIcon className="w-5 h-5" />
                </button>
              </div>

              {/* Content */}
              <div className="p-6">
                {!isSubmitted ? (
                  <>
                    <p className="text-sm text-muted-foreground mb-6">
                      Get notified when the desktop app launches. Web app
                      available now.
                    </p>

                    <form onSubmit={handleSubmit} className="space-y-4">
                      <div>
                        <label
                          htmlFor="modal-email"
                          className="block text-sm font-medium text-foreground mb-2"
                        >
                          Email
                        </label>
                        <input
                          id="modal-email"
                          type="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="you@company.com"
                          required
                          autoFocus
                          className="w-full px-4 py-3 rounded-xl bg-muted/50 border border-border text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-transparent transition-all"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="modal-name"
                          className="block text-sm font-medium text-foreground mb-2"
                        >
                          Name{" "}
                          <span className="text-muted-foreground font-normal">
                            (optional)
                          </span>
                        </label>
                        <input
                          id="modal-name"
                          type="text"
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          placeholder="Your name"
                          className="w-full px-4 py-3 rounded-xl bg-muted/50 border border-border text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-transparent transition-all"
                        />
                      </div>

                      {error && <p className="text-sm text-red-500">{error}</p>}

                      <Button
                        type="submit"
                        disabled={isSubmitting || !email.trim()}
                        className="w-full h-12 bg-brand-600 hover:bg-brand-500 text-white font-semibold disabled:opacity-50 transition-colors"
                      >
                        {isSubmitting ? (
                          <>
                            <CuteLoaderIcon className="h-4 w-4 animate-spin mr-2" />
                            Joining...
                          </>
                        ) : (
                          <>
                            <CuteMailIcon className="h-4 w-4 mr-2" />
                            Join Waitlist
                          </>
                        )}
                      </Button>
                    </form>

                    <p className="mt-4 text-xs text-muted-foreground/60 text-center">
                      No spam. We only email about access.
                    </p>
                  </>
                ) : (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="text-center py-4"
                  >
                    <div className="w-16 h-16 mx-auto mb-6 rounded-full bg-emerald-500/20 flex items-center justify-center">
                      <CuteCheckCircleIcon className="h-8 w-8 text-emerald-400" />
                    </div>
                    <h3 className="text-xl font-semibold mb-2 text-foreground">
                      You&apos;re on the list!
                    </h3>
                    <p className="text-sm text-muted-foreground mb-4">
                      We&apos;ll reach out when it&apos;s your turn.
                    </p>
                    {position && (
                      <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-brand-500/20 text-brand-400 text-sm font-medium">
                        <CuteUsersIcon className="h-4 w-4" />
                        Position #{position}
                      </div>
                    )}
                    <Button
                      onClick={handleClose}
                      className="mt-6 w-full h-12 bg-muted hover:bg-muted/80 text-foreground font-medium"
                    >
                      Done
                    </Button>
                  </motion.div>
                )}
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
