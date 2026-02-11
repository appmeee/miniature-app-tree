"use client";

import React, { useState, useCallback, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import {
  GmailIcon,
  OutlookIcon,
  SlackIcon,
  DiscordIcon,
  WhatsAppIcon,
  SignalIcon,
  IMessageIcon,
  GoogleMessagesIcon,
  GoogleVoiceIcon,
  LinkedInIcon,
  TelegramIcon,
  AppMeeeIcon,
} from "@/components/icons/channel-icons";
import {
  CuteCommandIcon,
  CuteSparklesIcon,
} from "@/components/icons/cute-icons";
import { useModifierSymbol } from "@/hooks/use-keyboard-navigation";

interface OnboardingGuideProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onComplete: () => void;
}

const TOTAL_STEPS = 4;

interface ChannelInfo {
  name: string;
  icon: React.ComponentType<{ className?: string; size?: number }>;
  method: string;
  color: string;
}

const cloudChannels: ChannelInfo[] = [
  { name: "Gmail", icon: GmailIcon, method: "Google OAuth", color: "text-red-500" },
  { name: "Outlook", icon: OutlookIcon, method: "Microsoft OAuth", color: "text-blue-500" },
  { name: "Discord", icon: DiscordIcon, method: "Sign in with Discord", color: "text-indigo-500" },
  { name: "Slack", icon: SlackIcon, method: "Sign in with Slack", color: "text-purple-500" },
  { name: "WhatsApp", icon: WhatsAppIcon, method: "Scan QR code", color: "text-green-500" },
  { name: "Signal", icon: SignalIcon, method: "Scan QR code", color: "text-blue-500" },
  { name: "Telegram", icon: TelegramIcon, method: "Scan QR code", color: "text-sky-500" },
  { name: "Google Voice", icon: GoogleVoiceIcon, method: "Google OAuth", color: "text-green-600" },
  { name: "LinkedIn", icon: LinkedInIcon, method: "Sign in", color: "text-blue-600" },
];

const desktopChannels: ChannelInfo[] = [
  { name: "iMessage", icon: IMessageIcon, method: "Desktop app + Full Disk Access", color: "text-green-500" },
  { name: "Google Messages", icon: GoogleMessagesIcon, method: "QR code pairing", color: "text-blue-500" },
];

export function OnboardingGuide({ open, onOpenChange, onComplete }: OnboardingGuideProps) {
  const [step, setStep] = useState(0);
  const { cmd } = useModifierSymbol();

  const handleNext = useCallback(() => {
    if (step < TOTAL_STEPS - 1) {
      setStep((s) => s + 1);
    } else {
      onComplete();
      onOpenChange(false);
      setStep(0);
    }
  }, [step, onComplete, onOpenChange]);

  const handleBack = useCallback(() => {
    setStep((s) => Math.max(0, s - 1));
  }, []);

  const handleClose = useCallback(() => {
    onComplete();
    onOpenChange(false);
    setStep(0);
  }, [onComplete, onOpenChange]);

  // Keyboard navigation
  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't intercept if user is in an input
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

      switch (e.key) {
        case "Enter":
        case "ArrowRight":
          e.preventDefault();
          handleNext();
          break;
        case "Backspace":
        case "ArrowLeft":
          e.preventDefault();
          handleBack();
          break;
        case "Escape":
          e.preventDefault();
          handleClose();
          break;
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, handleNext, handleBack, handleClose]);

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) handleClose(); }}>
      <DialogContent className="sm:max-w-lg p-0 gap-0 overflow-hidden">
        {/* Step content */}
        <div className="p-6 pb-4">
          {step === 0 && (
            <>
              <DialogHeader className="text-center pb-4">
                <div className="flex justify-center mb-4">
                  <div className="rounded-2xl bg-gradient-to-br from-brand-500/20 to-cyan-500/20 p-4">
                    <AppMeeeIcon size={48} />
                  </div>
                </div>
                <DialogTitle className="text-xl">Welcome to AppMeee</DialogTitle>
                <DialogDescription className="text-sm text-muted-foreground mt-2">
                  All your messages in one place. Connect your platforms and start
                  managing conversations from a single inbox.
                </DialogDescription>
              </DialogHeader>
              <div className="mt-4 space-y-3">
                <div className="flex items-start gap-3 p-3 rounded-lg bg-muted/50">
                  <span className="text-lg mt-0.5">1</span>
                  <div>
                    <p className="text-sm font-medium">Connect your channels</p>
                    <p className="text-xs text-muted-foreground">
                      Link Gmail, Discord, WhatsApp, and more from the sidebar
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3 p-3 rounded-lg bg-muted/50">
                  <span className="text-lg mt-0.5">2</span>
                  <div>
                    <p className="text-sm font-medium">Messages sync automatically</p>
                    <p className="text-xs text-muted-foreground">
                      New messages appear in your unified inbox as they arrive
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3 p-3 rounded-lg bg-muted/50">
                  <span className="text-lg mt-0.5">3</span>
                  <div>
                    <p className="text-sm font-medium">Reply from anywhere</p>
                    <p className="text-xs text-muted-foreground">
                      Send replies directly — they go through the original platform
                    </p>
                  </div>
                </div>
              </div>
            </>
          )}

          {step === 1 && (
            <>
              <DialogHeader className="pb-3">
                <DialogTitle className="text-lg">Cloud Integrations</DialogTitle>
                <DialogDescription className="text-sm text-muted-foreground">
                  These connect through your browser. Click a channel in the sidebar
                  to get started.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-2 mt-2">
                {cloudChannels.map((ch) => {
                  const Icon = ch.icon;
                  return (
                    <div
                      key={ch.name}
                      className="flex items-center gap-3 p-2.5 rounded-lg border border-border/50 bg-muted/30"
                    >
                      <Icon className={cn("h-5 w-5 shrink-0", ch.color)} size={20} />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium">{ch.name}</p>
                      </div>
                      <Badge variant="outline" className="text-[10px] shrink-0">
                        {ch.method}
                      </Badge>
                    </div>
                  );
                })}
              </div>
              <p className="text-xs text-muted-foreground mt-3">
                Messages are encrypted end-to-end across all platforms via Matrix.
              </p>
            </>
          )}

          {step === 2 && (
            <>
              <DialogHeader className="pb-3">
                <DialogTitle className="text-lg">Desktop Integrations</DialogTitle>
                <DialogDescription className="text-sm text-muted-foreground">
                  Some platforms require the AppMeee desktop app.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-2 mt-2">
                {desktopChannels.map((ch) => {
                  const Icon = ch.icon;
                  return (
                    <div
                      key={ch.name}
                      className="flex items-center gap-3 p-3 rounded-lg border border-border/50 bg-muted/30"
                    >
                      <Icon className={cn("h-5 w-5 shrink-0", ch.color)} size={20} />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium">{ch.name}</p>
                        <p className="text-xs text-muted-foreground">{ch.method}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="mt-4 p-3 rounded-lg bg-amber-500/10 border border-amber-500/20">
                <p className="text-sm font-medium text-amber-600 dark:text-amber-400">
                  iMessage setup
                </p>
                <ol className="text-xs text-muted-foreground mt-1.5 space-y-1 list-decimal list-inside">
                  <li>Download the AppMeee desktop app for macOS</li>
                  <li>Grant Full Disk Access in System Settings &rarr; Privacy &amp; Security</li>
                  <li>Sign in and the bridge connects automatically</li>
                </ol>
              </div>
            </>
          )}

          {step === 3 && (
            <>
              <DialogHeader className="pb-3">
                <DialogTitle className="text-lg">Tips &amp; Shortcuts</DialogTitle>
                <DialogDescription className="text-sm text-muted-foreground">
                  Work faster with keyboard shortcuts and AI features.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-2.5 mt-2">
                <div className="flex items-start gap-3 p-3 rounded-lg border border-border/50 bg-muted/30">
                  <CuteCommandIcon className="h-5 w-5 shrink-0 text-brand-500 mt-0.5" />
                  <div>
                    <p className="text-sm font-medium">Command Palette</p>
                    <p className="text-xs text-muted-foreground">
                      Press <kbd className="px-1.5 py-0.5 rounded bg-muted text-[10px] font-mono border">{cmd}K</kbd> to
                      search messages, switch channels, run AI commands, or open this guide again
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3 p-3 rounded-lg border border-border/50 bg-muted/30">
                  <CuteSparklesIcon className="h-5 w-5 shrink-0 text-amber-500 mt-0.5" />
                  <div>
                    <p className="text-sm font-medium">AI Smart Replies</p>
                    <p className="text-xs text-muted-foreground">
                      Open a conversation and AI will suggest contextual replies.
                      Type <kbd className="px-1.5 py-0.5 rounded bg-muted text-[10px] font-mono border">/</kbd> in
                      the command palette for AI actions.
                    </p>
                  </div>
                </div>

                {/* Essential keyboard shortcuts */}
                <div className="rounded-lg border border-border/50 bg-muted/30 p-3">
                  <p className="text-sm font-medium mb-2">Essential Shortcuts</p>
                  <div className="grid grid-cols-2 gap-x-6 gap-y-1.5">
                    {[
                      { keys: `${cmd}K`, label: "Search / Commands" },
                      { keys: "C", label: "Compose new" },
                      { keys: "J / K", label: "Next / Previous" },
                      { keys: "R", label: "Reply" },
                      { keys: "E", label: "Archive" },
                      { keys: `${cmd}Enter`, label: "Send" },
                      { keys: `${cmd}L`, label: "All shortcuts" },
                      { keys: `${cmd},`, label: "Settings" },
                    ].map((s) => (
                      <div key={s.keys} className="flex items-center justify-between gap-2">
                        <span className="text-xs text-muted-foreground truncate">{s.label}</span>
                        <kbd className="px-1.5 py-0.5 rounded bg-muted text-[10px] font-mono border shrink-0">{s.keys}</kbd>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex items-start gap-3 p-3 rounded-lg border border-border/50 bg-muted/30">
                  <span className="text-base mt-0.5 shrink-0 w-5 text-center">?</span>
                  <div>
                    <p className="text-sm font-medium">Need this guide again?</p>
                    <p className="text-xs text-muted-foreground">
                      Press <kbd className="px-1.5 py-0.5 rounded bg-muted text-[10px] font-mono border">{cmd}K</kbd> then
                      type <kbd className="px-1.5 py-0.5 rounded bg-muted text-[10px] font-mono border">&gt;help</kbd> to reopen it anytime.
                    </p>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Footer with navigation */}
        <div className="flex items-center justify-between p-4 border-t bg-muted/30">
          {/* Step dots */}
          <div className="flex gap-1.5">
            {Array.from({ length: TOTAL_STEPS }).map((_, i) => (
              <button
                key={i}
                type="button"
                onClick={() => setStep(i)}
                className={cn(
                  "h-1.5 rounded-full transition-all",
                  i === step
                    ? "w-6 bg-brand-500"
                    : "w-1.5 bg-muted-foreground/30 hover:bg-muted-foreground/50",
                )}
                aria-label={`Go to step ${i + 1}`}
              />
            ))}
          </div>

          {/* Buttons */}
          <div className="flex gap-2">
            {step > 0 && (
              <Button variant="ghost" size="sm" onClick={handleBack}>
                Back
              </Button>
            )}
            {step === 0 && (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleClose}
                className="text-muted-foreground"
              >
                Skip
              </Button>
            )}
            <Button size="sm" onClick={handleNext}>
              {step === TOTAL_STEPS - 1 ? "Get Started" : "Next"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
