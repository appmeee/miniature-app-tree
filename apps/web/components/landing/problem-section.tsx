"use client";

import { motion } from "framer-motion";
import { displayHeadingClass } from "@/components/public/display-heading";

const platforms = [
  {
    platform: "Slack",
    handle: "@alex.chen",
    context: '"Project update?"',
    gradient: "from-purple-500/[0.06] dark:from-purple-500/[0.08] to-transparent",
    border: "border-purple-200/40 dark:border-purple-500/10",
    dot: "bg-purple-500",
    glow: "shadow-purple-500/5",
  },
  {
    platform: "Gmail",
    handle: "alex@compa...",
    context: '"Report by Friday"',
    gradient: "from-red-500/[0.06] dark:from-red-500/[0.08] to-transparent",
    border: "border-red-200/40 dark:border-red-500/10",
    dot: "bg-red-500",
    glow: "shadow-red-500/5",
  },
  {
    platform: "Discord",
    handle: "alex_chen",
    context: '"Meeting notes?"',
    gradient: "from-indigo-500/[0.06] dark:from-indigo-500/[0.08] to-transparent",
    border: "border-indigo-200/40 dark:border-indigo-500/10",
    dot: "bg-indigo-500",
    glow: "shadow-indigo-500/5",
  },
  {
    platform: "WhatsApp",
    handle: "Alex C.",
    context: '"Quick question..."',
    gradient: "from-green-500/[0.06] dark:from-green-500/[0.08] to-transparent",
    border: "border-green-200/40 dark:border-green-500/10",
    dot: "bg-green-500",
    glow: "shadow-green-500/5",
  },
  {
    platform: "iMessage",
    handle: "Alex Chen",
    context: '"Running late"',
    gradient: "from-blue-500/[0.06] dark:from-blue-500/[0.08] to-transparent",
    border: "border-blue-200/40 dark:border-blue-500/10",
    dot: "bg-blue-500",
    glow: "shadow-blue-500/5",
  },
  {
    platform: "Telegram",
    handle: "Alex Chen",
    context: '"Forwarded a file"',
    gradient: "from-sky-500/[0.06] dark:from-sky-500/[0.08] to-transparent",
    border: "border-sky-200/40 dark:border-sky-500/10",
    dot: "bg-sky-500",
    glow: "shadow-sky-500/5",
  },
  {
    platform: "Signal",
    handle: "Alex C.",
    context: '"Can we talk?"',
    gradient: "from-blue-600/[0.06] dark:from-blue-600/[0.08] to-transparent",
    border: "border-blue-300/40 dark:border-blue-600/10",
    dot: "bg-blue-600",
    glow: "shadow-blue-600/5",
  },
  {
    platform: "Outlook",
    handle: "alex@work...",
    context: '"RE: Q1 budget"',
    gradient: "from-blue-500/[0.06] dark:from-blue-500/[0.08] to-transparent",
    border: "border-blue-200/40 dark:border-blue-500/10",
    dot: "bg-blue-500",
    glow: "shadow-blue-500/5",
  },
  {
    platform: "Instagram",
    handle: "@alexchen",
    context: '"Replied to your story"',
    gradient: "from-pink-500/[0.06] dark:from-pink-500/[0.08] to-transparent",
    border: "border-pink-200/40 dark:border-pink-500/10",
    dot: "bg-pink-500",
    glow: "shadow-pink-500/5",
  },
  {
    platform: "Messenger",
    handle: "Alex Chen",
    context: '"Sent a photo"',
    gradient: "from-violet-500/[0.06] dark:from-violet-500/[0.08] to-transparent",
    border: "border-violet-200/40 dark:border-violet-500/10",
    dot: "bg-violet-500",
    glow: "shadow-violet-500/5",
  },
];

export function ProblemSection() {
  return (
    <section className="py-24 md:py-32 px-4 bg-background relative overflow-hidden transition-colors duration-300">

      <div className="max-w-5xl mx-auto relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-center mb-16"
        >
          <h2 className={`${displayHeadingClass} text-foreground`}>
            Same person.{" "}
            <span className="bg-gradient-to-r from-brand-500 to-brand-400 dark:from-brand-400 dark:to-brand-300 bg-clip-text text-transparent">
              Ten apps.
            </span>
          </h2>
        </motion.div>

        {/* Platform cards */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true }}
          className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3 md:gap-4"
        >
          {platforms.map((item, i) => (
            <motion.div
              key={item.platform}
              initial={{ opacity: 0, y: 30, rotateX: 15 }}
              whileInView={{ opacity: 1, y: 0, rotateX: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.1 + i * 0.08, duration: 0.5 }}
              className={`
                group relative p-5 md:p-6 rounded-2xl border ${item.border}
                bg-gradient-to-b ${item.gradient}
                backdrop-blur-sm shadow-sm dark:shadow-none ${item.glow}
                hover:scale-[1.03] transition-transform duration-300
              `}
            >
              {/* Platform label with dot */}
              <div className="flex items-center gap-2 mb-3">
                <div className={`w-1.5 h-1.5 rounded-full ${item.dot}`} />
                <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-[0.15em]">
                  {item.platform}
                </span>
              </div>
              <div className="text-base md:text-lg font-bold text-foreground mb-1 truncate">
                {item.handle}
              </div>
              <div className="text-xs md:text-sm text-muted-foreground/70 italic">
                {item.context}
              </div>
            </motion.div>
          ))}
        </motion.div>

        <motion.div
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          transition={{ delay: 0.5 }}
          className="text-center mt-10"
        >
          {/* Connecting line visual */}
          <div className="flex items-center justify-center gap-3 mb-4">
            <div className="h-px w-16 bg-gradient-to-r from-transparent to-border" />
            <div className="w-2 h-2 rounded-full border border-border" />
            <div className="h-px w-16 bg-gradient-to-l from-transparent to-border" />
          </div>
          <p className="text-sm text-muted-foreground/60 font-mono tracking-wider">
            One relationship. Fragmented context. Missed commitments.
          </p>
        </motion.div>
      </div>
    </section>
  );
}
