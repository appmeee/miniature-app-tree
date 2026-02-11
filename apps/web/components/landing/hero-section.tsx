"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { motion, AnimatePresence } from "framer-motion";
import {
  CuteBrainIcon,
  CuteSparklesIcon,
  CuteArrowRightIcon,
} from "@/components/icons/cute-icons";
import {
  GmailIcon,
  SlackIcon,
  DiscordIcon,
  WhatsAppIcon,
  IMessageIcon,
  OutlookIcon,
  SignalIcon,
  TeamsIcon,
  LinkedInIcon,
  GoogleMessagesIcon,
  GoogleVoiceIcon,
} from "@/components/icons/channel-icons";
import Link from "next/link";

const allRules = [
  { label: "Auto-archive newsletters", dot: "bg-brand-500 dark:bg-brand-400" },
  { label: "Priority: family messages", dot: "bg-amber-500 dark:bg-amber-400" },
  { label: "Snooze work after 6pm", dot: "bg-violet-500 dark:bg-violet-400" },
  { label: "Flag urgent from boss", dot: "bg-rose-500 dark:bg-rose-400" },
  { label: "Auto-reply when busy", dot: "bg-sky-500 dark:bg-sky-400" },
  { label: "Mute group chats at night", dot: "bg-emerald-500 dark:bg-emerald-400" },
  { label: "Star messages with links", dot: "bg-amber-500 dark:bg-amber-400" },
  { label: "Route support to folder", dot: "bg-brand-500 dark:bg-brand-400" },
  { label: "Digest: LinkedIn weekly", dot: "bg-blue-500 dark:bg-blue-400" },
];

function CyclingRules() {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setIndex((prev) => (prev + 1) % allRules.length);
    }, 2000);
    return () => clearInterval(interval);
  }, []);

  const visible = [
    allRules[index % allRules.length],
    allRules[(index + 1) % allRules.length],
    allRules[(index + 2) % allRules.length],
  ];

  return (
    <div className="flex-1 h-32 md:h-64 flex flex-col justify-center gap-3 relative overflow-hidden">
      <div className="flex flex-col gap-3">
        <AnimatePresence mode="popLayout">
          {visible.map((rule, i) => (
            <motion.div
              key={rule.label}
              layout
              initial={{ opacity: 0, x: 30 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -30 }}
              transition={{ duration: 0.35, ease: "easeInOut" }}
              className="flex items-center gap-3 p-3 rounded-xl bg-muted/50 dark:bg-white/[0.04] border border-brand-200/50 dark:border-brand-500/10"
            >
              <div className={`w-2 h-2 shrink-0 rounded-full ${rule.dot} shadow-[0_0_8px_rgba(20,184,166,0.4)]`} />
              <span className="text-[10px] md:text-xs text-muted-foreground truncate">
                {rule.label}
              </span>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
      <div className="absolute bottom-0 inset-x-0 text-center text-[10px] md:text-xs text-muted-foreground/60 font-mono uppercase tracking-[0.2em]">
        Your Rules
      </div>
    </div>
  );
}

export function StarLightHero() {
  return (
    <section className="relative min-h-[90vh] flex items-center justify-center overflow-hidden bg-background text-foreground selection:bg-brand-500/30 transition-colors duration-300">

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-20">
        <div className="flex flex-col items-center text-center">
          {/* Badge */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="inline-flex items-center gap-2 px-5 py-2 rounded-full border border-brand-500/20 bg-brand-500/5 backdrop-blur-sm mb-8"
          >
            <CuteSparklesIcon className="w-4 h-4 text-brand-500 dark:text-brand-400" />
            <span className="text-sm font-medium text-brand-600 dark:text-brand-300/90 tracking-widest uppercase">
              Power. Governed.
            </span>
          </motion.div>

          {/* Headline */}
          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.1 }}
            className="text-5xl md:text-8xl font-bold tracking-tight mb-6 leading-[1.05]"
          >
            All your messages.
            <br />
            <span className="bg-gradient-to-r from-brand-500 dark:from-brand-300 via-brand-500 to-brand-400 dark:to-brand-300 bg-clip-text text-transparent bg-[length:200%_auto] animate-shimmer">
              Under your rules.
            </span>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.2 }}
            className="max-w-xl text-lg md:text-xl text-muted-foreground mb-12"
          >
            11 platforms. One inbox. AI with safety rails.
          </motion.p>

          {/* CTA Buttons */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.3 }}
            className="flex flex-col sm:flex-row gap-4 w-full sm:w-auto"
          >
            <Link href="/auth/signup">
              <Button
                size="lg"
                className="w-full sm:w-auto text-lg h-14 px-8 bg-foreground text-background rounded-full font-semibold hover:bg-foreground/90 transition-all duration-300 shadow-[0_0_30px_rgba(20,184,166,0.25)] hover:shadow-[0_0_50px_rgba(20,184,166,0.4)]"
              >
                Get Started
                <CuteArrowRightIcon className="ml-2 w-5 h-5" />
              </Button>
            </Link>
            <Button
              size="lg"
              variant="outline"
              onClick={() => {
                document
                  .getElementById("how-it-works")
                  ?.scrollIntoView({ behavior: "smooth" });
              }}
              className="w-full sm:w-auto text-lg h-14 px-8 rounded-full border-border bg-white/50 dark:bg-white/5 backdrop-blur-sm hover:bg-slate-100 dark:hover:bg-white/10 text-muted-foreground hover:text-slate-900 dark:hover:text-white transition-all cursor-pointer"
            >
              See How It Works
            </Button>
          </motion.div>

          {/* Visual Demo */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.8, delay: 0.5 }}
            className="mt-20 w-full max-w-5xl relative"
          >
            {/* Glow behind container */}
            <div className="absolute -inset-4 bg-gradient-to-b from-brand-500/10 via-brand-500/5 to-transparent rounded-3xl blur-xl" />

            <div className="relative rounded-2xl border border-border backdrop-blur-xl bg-card/70 p-2 md:p-4 shadow-2xl shadow-black/10 dark:shadow-black/50 overflow-hidden aspect-[16/9] md:aspect-[21/9]">
              {/* Subtle grid */}
              <div className="absolute inset-0 bg-[linear-gradient(rgba(0,0,0,0.02)_1px,transparent_1px),linear-gradient(90deg,rgba(0,0,0,0.02)_1px,transparent_1px)] dark:bg-[linear-gradient(rgba(255,255,255,0.02)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.02)_1px,transparent_1px)] bg-[size:32px_32px] [mask-image:radial-gradient(ellipse_at_center,black_40%,transparent_80%)]" />

              <div className="relative h-full w-full flex items-center justify-between px-4 md:px-12 gap-4 md:gap-12">
                {/* Left Side: Chaos */}
                <div className="flex-1 h-32 md:h-64 relative">
                  {[
                    { Icon: GmailIcon, top: "0%", left: "5%", delay: 0 },
                    { Icon: SlackIcon, top: "55%", left: "0%", delay: 1 },
                    { Icon: WhatsAppIcon, top: "10%", left: "50%", delay: 1.5 },
                    { Icon: IMessageIcon, top: "40%", left: "75%", delay: 0.5 },
                    { Icon: DiscordIcon, top: "25%", left: "20%", delay: 2 },
                    { Icon: OutlookIcon, top: "70%", left: "35%", delay: 0.8 },
                    { Icon: SignalIcon, top: "50%", left: "25%", delay: 1.2 },
                    { Icon: TeamsIcon, top: "15%", left: "75%", delay: 0.3 },
                    { Icon: LinkedInIcon, top: "75%", left: "60%", delay: 1.8 },
                    { Icon: GoogleMessagesIcon, top: "35%", left: "45%", delay: 0.6 },
                    { Icon: GoogleVoiceIcon, top: "65%", left: "70%", delay: 1.4 },
                  ].map((item, i) => (
                    <motion.div
                      key={i}
                      animate={{
                        y: [0, -8, 0],
                        opacity: [0.4, 0.9, 0.4],
                      }}
                      transition={{
                        duration: 3,
                        repeat: Infinity,
                        delay: item.delay,
                        ease: "easeInOut",
                      }}
                      className="absolute p-1.5 md:p-2.5 rounded-xl bg-muted/80 dark:bg-white/[0.06] border border-border shadow-lg shadow-black/5 dark:shadow-black/20"
                      style={{ top: item.top, left: item.left }}
                    >
                      <item.Icon size={20} className="md:w-6 md:h-6" />
                    </motion.div>
                  ))}
                  <div className="absolute bottom-0 inset-x-0 text-center text-[10px] md:text-xs text-muted-foreground/60 font-mono uppercase tracking-[0.2em]">
                    11 Platforms
                  </div>
                </div>

                {/* Center: The Processor */}
                <div className="relative z-10">
                  <div className="absolute inset-[-12px] rounded-full bg-brand-500/10 blur-xl" />
                  <div className="relative w-16 h-16 md:w-24 md:h-24 rounded-full bg-gradient-to-br from-brand-400/20 to-brand-600/20 border border-brand-500/30 flex items-center justify-center backdrop-blur-sm">
                    <CuteBrainIcon className="w-8 h-8 md:w-12 md:h-12 text-brand-500 dark:text-brand-400" />
                  </div>
                  <div className="absolute top-1/2 -left-[200%] w-[500%] h-px bg-gradient-to-r from-transparent via-brand-500/20 to-transparent -z-10" />
                </div>

                {/* Right Side: Order */}
                <CyclingRules />
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
