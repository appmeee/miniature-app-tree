"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import {
  CuteCheckCircleIcon,
  CuteArrowRightIcon,
} from "@/components/icons/cute-icons";
import {
  SlackIcon,
  GmailIcon,
  DiscordIcon,
  WhatsAppIcon,
  IMessageIcon,
  SignalIcon,
  OutlookIcon,
  TeamsIcon,
  GoogleMessagesIcon,
  LinkedInIcon,
  GoogleCalendarIcon,
  TelegramIcon,
  FacebookMessengerIcon,
  InstagramIcon,
  GoogleVoiceIcon,
  OpenClawIcon,
} from "@/components/icons/channel-icons";
import {
  CuteEyeIcon,
  CuteSuggestIcon,
  CuteDelegateIcon,
} from "@/components/icons/pricing-icons";
import { WaitlistModal } from "./waitlist-modal";
import { Button } from "@/components/ui/button";

const controlLevels = [
  {
    level: "Manual",
    desc: "/ai commands only",
    icon: CuteEyeIcon,
    color: "text-blue-400",
    bg: "bg-blue-500/10",
    border: "border-blue-500/20",
    activeBorder: "border-blue-400/40 dark:border-blue-500/40",
    glow: "dark:shadow-[0_0_20px_rgba(59,130,246,0.15)]",
    gradient: "from-blue-500/[0.04] dark:from-blue-500/[0.06] to-blue-500/0",
  },
  {
    level: "Semi-Auto",
    desc: "Approval gates",
    icon: CuteSuggestIcon,
    color: "text-brand-400",
    bg: "bg-brand-500/10",
    border: "border-brand-500/20",
    activeBorder: "border-brand-400/40 dark:border-brand-500/40",
    glow: "dark:shadow-[0_0_20px_rgba(74,137,104,0.15)]",
    gradient: "from-brand-500/[0.04] dark:from-brand-500/[0.06] to-brand-500/0",
  },
  {
    level: "Full-Auto",
    desc: "Confidence thresholds",
    icon: CuteDelegateIcon,
    color: "text-amber-400",
    bg: "bg-amber-500/10",
    border: "border-amber-500/20",
    activeBorder: "border-amber-400/40 dark:border-amber-500/40",
    glow: "dark:shadow-[0_0_20px_rgba(245,158,11,0.15)]",
    gradient: "from-amber-500/[0.04] dark:from-amber-500/[0.06] to-amber-500/0",
  },
];

export function StarLightTrust() {
  const [activeLevel, setActiveLevel] = useState(1);
  const [isWaitlistOpen, setIsWaitlistOpen] = useState(false);

  return (
    <section
      id="control-spectrum"
      className="py-24 md:py-32 px-4 bg-background text-foreground relative overflow-hidden scroll-mt-16 transition-colors duration-300"
    >

      <div className="max-w-4xl mx-auto text-center mb-14 relative z-10">
        <motion.h2
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-4xl md:text-6xl font-bold"
        >
          You control the{" "}
          <span className="bg-gradient-to-r from-brand-500 to-brand-400 dark:from-brand-400 dark:to-brand-300 bg-clip-text text-transparent">
            spectrum.
          </span>
        </motion.h2>
      </div>

      {/* Interactive control cards */}
      <div className="max-w-5xl mx-auto mb-20 relative z-10">
        <div className="relative rounded-2xl border border-border/50 dark:border-white/[0.06] bg-card/80 dark:bg-white/[0.02] p-3 md:p-4">
          {/* Top accent line */}
          <div className="absolute top-0 inset-x-0 h-px bg-gradient-to-r from-transparent via-brand-500/20 to-transparent" />

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 md:gap-4 relative z-10">
            {controlLevels.map((level, i) => (
              <motion.button
                key={level.level}
                onClick={() => setActiveLevel(i)}
                whileTap={{ scale: 0.98 }}
                className={`
                  relative text-left p-6 md:p-7 rounded-xl transition-all duration-300 group
                  ${
                    activeLevel === i
                      ? `bg-gradient-to-b ${level.gradient} ${level.activeBorder} border shadow-sm ${level.glow}`
                      : "hover:bg-muted/20 dark:hover:bg-white/[0.03] border border-transparent"
                  }
                `}
              >
                <div className="flex items-center justify-between mb-5">
                  <div
                    className={`p-3 rounded-xl ${level.bg} border ${level.border} transition-all duration-300 ${
                      activeLevel === i ? level.glow : ""
                    }`}
                  >
                    <level.icon size={28} animated={activeLevel === i} />
                  </div>
                  {activeLevel === i && (
                    <motion.div
                      layoutId="check"
                      transition={{ duration: 0.2 }}
                    >
                      <CuteCheckCircleIcon
                        className={`w-5 h-5 ${level.color}`}
                      />
                    </motion.div>
                  )}
                </div>

                <h3
                  className={`text-lg font-bold mb-1.5 transition-colors duration-200 ${
                    activeLevel === i
                      ? "text-foreground"
                      : "text-muted-foreground group-hover:text-foreground/80"
                  }`}
                >
                  {level.level}
                </h3>
                <p className="text-sm text-muted-foreground leading-snug">
                  {level.desc}
                </p>
              </motion.button>
            ))}
          </div>
        </div>

        {/* Preview box */}
        <motion.div
          layout
          className="mt-6 p-6 md:p-8 rounded-2xl bg-muted/20 dark:bg-white/[0.02] border border-border/50 text-center min-h-[100px] flex items-center justify-center relative overflow-hidden"
        >
          <div className="absolute inset-0 bg-gradient-to-b from-white/50 dark:from-white/[0.01] to-transparent" />

          <motion.p
            key={activeLevel}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="relative text-lg text-muted-foreground font-medium font-mono"
          >
            {activeLevel === 0 &&
              'You: "/ai draft a reply to Sarah\'s message"'}
            {activeLevel === 1 &&
              'AI proposal: "Looking into it now..." [Approve] [Edit] [Reject]'}
            {activeLevel === 2 &&
              'Auto-sent (92% confidence): "I\'m on it. Will update by EOD."'}
          </motion.p>
        </motion.div>
      </div>

      {/* Footer CTA */}
      <div className="max-w-4xl mx-auto text-center relative z-10">
        {/* Divider */}
        <div className="flex items-center justify-center gap-3 mb-12">
          <div className="h-px w-24 bg-gradient-to-r from-transparent to-border" />
          <div className="w-1.5 h-1.5 rounded-full bg-brand-500/40" />
          <div className="h-px w-24 bg-gradient-to-l from-transparent to-border" />
        </div>

        <div className="mb-10">
          <Button
            onClick={() => setIsWaitlistOpen(true)}
            size="lg"
            className="text-lg h-14 px-8 bg-foreground text-background rounded-full font-semibold hover:bg-slate-800 dark:hover:bg-white/90 transition-all duration-300 shadow-[0_0_30px_rgba(74,137,104,0.25)] hover:shadow-[0_0_50px_rgba(74,137,104,0.4)]"
          >
            Join Desktop Waitlist
            <CuteArrowRightIcon className="ml-2 w-5 h-5" />
          </Button>
        </div>

        {/* Platform icons */}
        <div className="flex flex-wrap justify-center gap-5 mb-8">
          {[
            SlackIcon,
            GmailIcon,
            DiscordIcon,
            WhatsAppIcon,
            IMessageIcon,
            SignalIcon,
            OutlookIcon,
            TeamsIcon,
            TelegramIcon,
            FacebookMessengerIcon,
            InstagramIcon,
            GoogleMessagesIcon,
            GoogleVoiceIcon,
            LinkedInIcon,
            GoogleCalendarIcon,
            OpenClawIcon,
          ].map((Icon, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0 }}
              whileInView={{ opacity: 1 }}
              viewport={{ once: true }}
              transition={{ delay: 0.05 * i }}
              className="opacity-30 hover:opacity-60 transition-opacity duration-300"
            >
              <Icon size={20} />
            </motion.div>
          ))}
        </div>

        <p className="text-muted-foreground/60 text-xs font-mono tracking-wider">
          15+ platforms • 5 safety layers • Free to start
        </p>
      </div>

      <WaitlistModal
        isOpen={isWaitlistOpen}
        onClose={() => setIsWaitlistOpen(false)}
        source="trust_section"
      />
    </section>
  );
}
