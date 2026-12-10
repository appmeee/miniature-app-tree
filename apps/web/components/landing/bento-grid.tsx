"use client";

import { motion } from "framer-motion";
import {
  CuteLightningIcon,
  CuteEncryptionIcon,
  CuteMessageIcon,
  CuteEyeIcon,
  CuteSuggestIcon,
  CuteDelegateIcon,
} from "@/components/icons/pricing-icons";
import {
  GmailIcon,
  SlackIcon,
  DiscordIcon,
} from "@/components/icons/channel-icons";
import { displayHeadingClass } from "@/components/public/display-heading";

const features = [
  {
    key: "identity",
    title: "Unified Identity",
    desc: "One person across all platforms.",
    icon: CuteLightningIcon,
    colSpan: "md:col-span-2",
    text: "text-brand-400",
    isCuteIcon: true,
    visual: "identity",
    accent: "brand",
  },
  {
    key: "extract",
    title: "Commitment Extraction",
    desc: "Finds promises you forgot to log.",
    icon: CuteMessageIcon,
    colSpan: "md:col-span-1",
    text: "text-amber-400",
    isCuteIcon: true,
    accent: "amber",
  },
  {
    key: "control",
    title: "Control Spectrum",
    desc: "Manual → Semi-Auto → Full-Auto.",
    icon: CuteSuggestIcon,
    colSpan: "md:col-span-1",
    text: "text-blue-400",
    isCuteIcon: true,
    visual: "control",
    accent: "blue",
  },
  {
    key: "safety",
    title: "5 Safety Layers",
    desc: "Validators enforced in code.",
    icon: CuteEncryptionIcon,
    colSpan: "md:col-span-2",
    text: "text-emerald-400",
    isCuteIcon: true,
    visual: "safety",
    accent: "emerald",
  },
];

const accentStyles: Record<string, { gradient: string; border: string; hoverGlow: string; iconBg: string }> = {
  brand: {
    gradient: "from-brand-500/[0.04] dark:from-brand-500/[0.06] to-transparent",
    border: "border-brand-200/30 dark:border-brand-500/10 hover:border-brand-300/50 dark:hover:border-brand-500/20",
    hoverGlow: "bg-brand-500/10 dark:bg-brand-500/10",
    iconBg: "bg-brand-50 dark:bg-white/[0.04]",
  },
  amber: {
    gradient: "from-amber-500/[0.04] dark:from-amber-500/[0.06] to-transparent",
    border: "border-amber-200/30 dark:border-amber-500/10 hover:border-amber-300/50 dark:hover:border-amber-500/20",
    hoverGlow: "bg-amber-500/10 dark:bg-amber-500/10",
    iconBg: "bg-amber-50 dark:bg-white/[0.04]",
  },
  blue: {
    gradient: "from-blue-500/[0.04] dark:from-blue-500/[0.06] to-transparent",
    border: "border-blue-200/30 dark:border-blue-500/10 hover:border-blue-300/50 dark:hover:border-blue-500/20",
    hoverGlow: "bg-blue-500/10 dark:bg-blue-500/10",
    iconBg: "bg-blue-50 dark:bg-white/[0.04]",
  },
  emerald: {
    gradient: "from-emerald-500/[0.04] dark:from-emerald-500/[0.06] to-transparent",
    border: "border-emerald-200/30 dark:border-emerald-500/10 hover:border-emerald-300/50 dark:hover:border-emerald-500/20",
    hoverGlow: "bg-emerald-500/10 dark:bg-emerald-500/10",
    iconBg: "bg-emerald-50 dark:bg-white/[0.04]",
  },
};

function IdentityVisual() {
  return (
    <div className="flex items-center gap-3 mt-6 p-4 rounded-xl bg-muted/50 dark:bg-white/[0.04] border border-border/50">
      <div className="flex -space-x-2.5">
        {[GmailIcon, SlackIcon, DiscordIcon].map((Icon, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, x: -10 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.3 + i * 0.1 }}
            className="w-9 h-9 rounded-full bg-card dark:bg-white/[0.06] border border-border flex items-center justify-center"
          >
            <Icon size={16} />
          </motion.div>
        ))}
      </div>

      <motion.div
        initial={{ opacity: 0, scaleX: 0 }}
        whileInView={{ opacity: 1, scaleX: 1 }}
        viewport={{ once: true }}
        transition={{ delay: 0.6 }}
        className="h-px w-8 bg-gradient-to-r from-border to-brand-500/40 origin-left"
      />

      <motion.div
        initial={{ opacity: 0, scale: 0.8 }}
        whileInView={{ opacity: 1, scale: 1 }}
        viewport={{ once: true }}
        transition={{ delay: 0.8 }}
        className="relative"
      >
        <div className="absolute inset-[-3px] rounded-full bg-brand-500/20 blur-md" />
        <div className="relative w-11 h-11 rounded-full bg-gradient-to-br from-brand-400 to-brand-600 flex items-center justify-center text-white text-sm font-bold shadow-[0_0_15px_rgba(74,137,104,0.3)]">
          JS
        </div>
      </motion.div>

      <span className="text-xs text-muted-foreground ml-1 font-medium">
        John Smith
      </span>
    </div>
  );
}

function ControlVisual() {
  return (
    <div className="flex items-center gap-1.5 mt-6">
      <div className="flex-1 flex items-center gap-1.5">
        <div className="p-2 rounded-lg bg-blue-50 dark:bg-blue-500/10 border border-blue-200 dark:border-blue-500/20 shadow-sm dark:shadow-[0_0_8px_rgba(59,130,246,0.15)]">
          <CuteEyeIcon size={16} />
        </div>
        <div className="h-[2px] flex-1 bg-gradient-to-r from-blue-500/60 via-brand-500/60 to-amber-500/20 rounded-full" />
        <div className="p-2 rounded-lg bg-brand-50 dark:bg-brand-500/10 border border-brand-200 dark:border-brand-500/20 shadow-sm dark:shadow-[0_0_8px_rgba(74,137,104,0.15)]">
          <CuteSuggestIcon size={16} />
        </div>
        <div className="h-[2px] flex-1 bg-gradient-to-r from-brand-500/40 to-amber-500/60 rounded-full" />
        <div className="p-2 rounded-lg bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/20 shadow-sm dark:shadow-[0_0_8px_rgba(245,158,11,0.15)]">
          <CuteDelegateIcon size={16} />
        </div>
      </div>
    </div>
  );
}

function SafetyVisual() {
  const layers = [
    { name: "Contact Rules", color: "bg-purple-500", glow: "shadow-purple-500/20" },
    { name: "85% Confidence", color: "bg-blue-500", glow: "shadow-blue-500/20" },
    { name: "Hours", color: "bg-brand-500", glow: "shadow-brand-500/20" },
    { name: "Rate Limits", color: "bg-amber-500", glow: "shadow-amber-500/20" },
    { name: "PII Filter", color: "bg-red-500", glow: "shadow-red-500/20" },
  ];

  return (
    <div className="flex flex-wrap gap-2 mt-6">
      {layers.map((layer, i) => (
        <motion.div
          key={layer.name}
          initial={{ opacity: 0, scale: 0.9 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true }}
          transition={{ delay: 0.2 + i * 0.06 }}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-muted/50 dark:bg-white/[0.03] border border-border/50 text-[10px] font-medium text-muted-foreground shadow-sm ${layer.glow}`}
        >
          <div className={`w-2 h-2 rounded-full ${layer.color} shadow-sm ${layer.glow}`} />
          {layer.name}
        </motion.div>
      ))}
    </div>
  );
}

export function StarLightBento() {
  return (
    <section
      id="how-it-works"
      className="py-24 md:py-32 px-4 bg-background relative overflow-hidden transition-colors duration-300"
    >

      <div className="max-w-6xl mx-auto relative z-10">
        {/* Section header */}
        <div className="mb-16 text-center">
          <motion.p
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
            className="text-[10px] font-semibold uppercase tracking-[0.25em] text-brand-600 dark:text-brand-400/60 mb-4 font-mono"
          >
            FEATURES
          </motion.p>
          <motion.h2
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className={`${displayHeadingClass} text-foreground`}
          >
            How it{" "}
            <span className="bg-gradient-to-r from-brand-500 to-brand-400 dark:from-brand-400 dark:to-brand-300 bg-clip-text text-transparent">
              works
            </span>
          </motion.h2>
        </div>

        {/* Bento grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-5">
          {features.map((feature, i) => {
            const styles = accentStyles[feature.accent || "brand"];
            return (
              <motion.div
                key={feature.key}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1, duration: 0.5 }}
                className={`
                  group relative p-7 md:p-8 rounded-2xl border transition-all duration-300
                  bg-gradient-to-b ${styles.gradient}
                  ${styles.border}
                  overflow-hidden
                  bg-card/80 dark:bg-white/[0.02]
                  shadow-sm dark:shadow-none
                  ${feature.colSpan}
                `}
              >
                {/* Corner glow on hover */}
                <div
                  className={`absolute top-0 right-0 w-32 h-32 ${styles.hoverGlow} rounded-full blur-[60px] opacity-0 group-hover:opacity-100 transition-opacity duration-500 -translate-y-1/2 translate-x-1/2`}
                />

                <div className="relative z-10 h-full flex flex-col">
                  {/* Icon container */}
                  <div className={`w-14 h-14 rounded-2xl ${styles.iconBg} border border-border/50 flex items-center justify-center mb-6 group-hover:scale-105 transition-transform duration-300`}>
                    {feature.isCuteIcon ? (
                      <feature.icon size={32} animated />
                    ) : (
                      <feature.icon className={`w-7 h-7 ${feature.text}`} />
                    )}
                  </div>

                  <div className="flex-1">
                    <h3 className="text-xl font-bold text-foreground mb-2">
                      {feature.title}
                    </h3>
                    <p className="text-muted-foreground leading-relaxed text-sm">
                      {feature.desc}
                    </p>
                  </div>

                  {feature.visual === "identity" && <IdentityVisual />}
                  {feature.visual === "control" && <ControlVisual />}
                  {feature.visual === "safety" && <SafetyVisual />}
                </div>
              </motion.div>
            );
          })}

          {/* Stats strip */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.4 }}
            className="md:col-span-3 rounded-2xl border border-border/50 dark:border-white/[0.06] bg-card/80 dark:bg-white/[0.02] relative overflow-hidden shadow-sm dark:shadow-none"
          >
            {/* Subtle gradient line at top */}
            <div className="absolute top-0 inset-x-0 h-px bg-gradient-to-r from-transparent via-brand-500/30 to-transparent" />

            <div className="p-8 md:p-10 flex flex-col md:flex-row items-center justify-around gap-8 text-center">
              {[
                { value: "15+", label: "Platforms", accent: "text-brand-600 dark:text-brand-400" },
                { value: "5", label: "Safety Layers", accent: "text-emerald-600 dark:text-emerald-400" },
                { value: "85%", label: "Default Confidence", accent: "text-blue-600 dark:text-blue-400" },
                { value: "Zero", label: "Data Sold", accent: "text-foreground" },
              ].map((stat, i) => (
                <motion.div
                  key={stat.label}
                  initial={{ opacity: 0, y: 10 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: 0.5 + i * 0.08 }}
                >
                  <div className={`text-4xl md:text-5xl font-bold ${stat.accent} mb-2 tracking-tight`}>
                    {stat.value}
                  </div>
                  <div className="text-[10px] text-muted-foreground/60 uppercase tracking-[0.2em] font-mono">
                    {stat.label}
                  </div>
                </motion.div>
              ))}
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
