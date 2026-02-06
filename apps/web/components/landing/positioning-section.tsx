"use client";

import { motion } from "framer-motion";

const pillars = [
  {
    title: "Unified Inbox",
    description:
      "Gmail, Slack, Discord, WhatsApp, Signal — all in one place. No more tab juggling.",
    icon: "📬",
  },
  {
    title: "AI That Assists, Not Annoys",
    description:
      "Smart replies that match your tone. Priority scoring that learns your patterns.",
    icon: "🧠",
  },
  {
    title: "End-to-End Encrypted",
    description:
      "Matrix protocol backbone with E2EE across all your conversations.",
    icon: "🔒",
  },
];

export function PositioningSection() {
  return (
    <section className="py-20 px-4 bg-slate-50 dark:bg-slate-900/50 relative overflow-hidden transition-colors duration-300">
      <div className="max-w-5xl mx-auto">
        {/* Headline */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-center mb-14"
        >
          <p className="text-2xl md:text-3xl font-bold text-slate-900 dark:text-white">
            Not a dumb inbox. Not a reckless agent.
          </p>
          <p className="mt-3 text-lg text-slate-600 dark:text-slate-400 max-w-2xl mx-auto">
            AppMeee sits at the intersection — a messaging hub that&apos;s fast
            enough for power users and smart enough to handle the noise.
          </p>
        </motion.div>

        {/* Pillars */}
        <div className="grid md:grid-cols-3 gap-6">
          {pillars.map((pillar, i) => (
            <motion.div
              key={pillar.title}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.1, duration: 0.4 }}
              className="rounded-2xl bg-white dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/50 p-6 text-center"
            >
              <span className="text-4xl block mb-3">{pillar.icon}</span>
              <h3 className="text-lg font-semibold text-slate-900 dark:text-white mb-2">
                {pillar.title}
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                {pillar.description}
              </p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
