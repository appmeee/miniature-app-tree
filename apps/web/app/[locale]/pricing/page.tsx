"use client";

import React, { useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import {
  CuteCheckIcon,
  CuteXIcon,
  CuteSparklesIcon,
  CuteArrowRightIcon,
  CuteChevronDownIcon,
} from "@/components/icons/cute-icons";
import { AppLogo } from "@/components/icons/app-logo";
import {
  FreePlanIcon,
  ProPlanIcon,
  BusinessPlanIcon,
  EnterprisePlanIcon,
  CuteShieldIcon,
  CuteAIIcon,
  CuteUsersIcon,
  CuteClockIcon, // Animated version with rotating hands
} from "@/components/icons/pricing-icons";
import { PLANS, Plan, calculateYearlySavings } from "@/lib/billing/plans";
import { useTranslation } from "@/lib/i18n";

// Feature comparison data
// comingSoon: true marks features that are planned but not yet implemented
const featureCategories = [
  {
    name: "Platform Connections",
    features: [
      {
        name: "Total connections",
        free: "3",
        pro: "15",
        business: "50",
        enterprise: "Unlimited",
      },
      {
        name: "Accounts per platform",
        free: "1",
        pro: "3",
        business: "10",
        enterprise: "Unlimited",
      },
      {
        name: "Discord servers",
        free: "2",
        pro: "10",
        business: "50",
        enterprise: "Unlimited",
      },
    ],
  },
  {
    name: "Messaging",
    features: [
      {
        name: "Discord accounts",
        free: "1",
        pro: "3",
        business: "10",
        enterprise: "Unlimited",
      },
      {
        name: "WhatsApp accounts",
        free: "1",
        pro: "2",
        business: "5",
        enterprise: "Unlimited",
      },
      {
        name: "Signal accounts",
        free: "1",
        pro: "2",
        business: "5",
        enterprise: "Unlimited",
      },
      {
        name: "iMessage (macOS only)",
        free: "1",
        pro: "1",
        business: "2",
        enterprise: "Unlimited",
      },
      {
        name: "Slack workspaces",
        free: "1",
        pro: "3",
        business: "10",
        enterprise: "Unlimited",
      },
      {
        name: "Teams accounts",
        free: false,
        pro: "3",
        business: "10",
        enterprise: "Unlimited",
      },
      {
        name: "Google Messages",
        free: false,
        pro: "2",
        business: "5",
        enterprise: "Unlimited",
      },
      {
        name: "Google Voice",
        free: false,
        pro: "2",
        business: "5",
        enterprise: "Unlimited",
      },
      {
        name: "LinkedIn messaging",
        free: false,
        pro: "2",
        business: "5",
        enterprise: "Unlimited",
      },
    ],
  },
  {
    name: "Calendar & Scheduling",
    features: [
      {
        name: "Google Calendar",
        free: "1",
        pro: "3",
        business: "10",
        enterprise: "Unlimited",
      },
      {
        name: "Cal.com",
        free: "1",
        pro: "2",
        business: "5",
        enterprise: "Unlimited",
        comingSoon: true,
      },
      {
        name: "Meeting scheduling from inbox",
        free: false,
        pro: true,
        business: true,
        enterprise: true,
        comingSoon: true,
      },
      {
        name: "Calendar availability in replies",
        free: false,
        pro: true,
        business: true,
        enterprise: true,
        comingSoon: true,
      },
    ],
  },
  {
    name: "Email (Gmail & Outlook)",
    features: [
      {
        name: "Unified email inbox",
        free: true,
        pro: true,
        business: true,
        enterprise: true,
      },
      {
        name: "Unified search across accounts",
        free: true,
        pro: true,
        business: true,
        enterprise: true,
      },
      {
        name: "Auto-labels & smart categorization",
        free: false,
        pro: true,
        business: true,
        enterprise: true,
        comingSoon: true,
      },
      {
        name: "Auto-archive & auto-reminders",
        free: false,
        pro: true,
        business: true,
        enterprise: true,
        comingSoon: true,
      },
      {
        name: "Split inbox views",
        free: false,
        pro: true,
        business: true,
        enterprise: true,
        comingSoon: true,
      },
      {
        name: "Snooze & follow-up reminders",
        free: false,
        pro: true,
        business: true,
        enterprise: true,
        comingSoon: true,
      },
      {
        name: "Send later / scheduling",
        free: false,
        pro: true,
        business: true,
        enterprise: true,
        comingSoon: true,
      },
      {
        name: "Email templates & snippets",
        free: "3",
        pro: "20",
        business: "100",
        enterprise: "Unlimited",
        comingSoon: true,
      },
      {
        name: "Read receipts & open tracking",
        free: false,
        pro: true,
        business: true,
        enterprise: true,
        comingSoon: true,
      },
      {
        name: "One-click unsubscribe",
        free: true,
        pro: true,
        business: true,
        enterprise: true,
        comingSoon: true,
      },
      {
        name: "Thread summarization (AI)",
        free: false,
        pro: true,
        business: true,
        enterprise: true,
      },
      {
        name: "Smart BCC tracking",
        free: false,
        pro: false,
        business: true,
        enterprise: true,
        comingSoon: true,
      },
    ],
  },
  {
    name: "AI Features",
    features: [
      {
        name: "AI analyses per day",
        free: "50",
        pro: "500",
        business: "2,000",
        enterprise: "10,000+",
      },
      {
        name: "Smart replies per day",
        free: "10",
        pro: "100",
        business: "500",
        enterprise: "Unlimited",
      },
      {
        name: "Auto-reply",
        free: false,
        pro: true,
        business: true,
        enterprise: true,
      },
      {
        name: "Conversation summaries",
        free: false,
        pro: true,
        business: true,
        enterprise: true,
      },
      {
        name: "Custom rules & filters",
        free: false,
        pro: true,
        business: true,
        enterprise: true,
        comingSoon: true,
      },
    ],
  },
  {
    name: "Data & History",
    features: [
      {
        name: "Message history",
        free: "30 days",
        pro: "90 days",
        business: "1 year",
        enterprise: "Unlimited",
      },
      {
        name: "Discord sync history",
        free: "7 days",
        pro: "30 days",
        business: "90 days",
        enterprise: "1 year",
      },
    ],
  },
  {
    name: "Team & Integrations",
    features: [
      {
        name: "Team members",
        free: "1",
        pro: "1",
        business: "5",
        enterprise: "Unlimited",
        comingSoon: true,
      },
      {
        name: "Webhooks (n8n, Zapier)",
        free: false,
        pro: false,
        business: true,
        enterprise: true,
      },
      {
        name: "API access",
        free: false,
        pro: false,
        business: true,
        enterprise: true,
      },
      {
        name: "SSO/SAML",
        free: false,
        pro: false,
        business: false,
        enterprise: true,
        comingSoon: true,
      },
      {
        name: "On-premise deployment",
        free: false,
        pro: false,
        business: false,
        enterprise: true,
        comingSoon: true,
      },
    ],
  },
  {
    name: "Desktop App",
    features: [
      {
        name: "Premium themes",
        free: false,
        pro: true,
        business: true,
        enterprise: true,
        comingSoon: true,
      },
      {
        name: "Custom accent colors",
        free: false,
        pro: true,
        business: true,
        enterprise: true,
        comingSoon: true,
      },
      {
        name: "Focus mode",
        free: false,
        pro: true,
        business: true,
        enterprise: true,
        comingSoon: true,
      },
      {
        name: "Message scheduling",
        free: false,
        pro: true,
        business: true,
        enterprise: true,
        comingSoon: true,
      },
      {
        name: "Message templates",
        free: "3",
        pro: "20",
        business: "100",
        enterprise: "Unlimited",
        comingSoon: true,
      },
      {
        name: "Quick compose hotkey",
        free: false,
        pro: true,
        business: true,
        enterprise: true,
        comingSoon: true,
      },
      {
        name: "Multi-window mode",
        free: false,
        pro: false,
        business: true,
        enterprise: true,
        comingSoon: true,
      },
      {
        name: "Priority sync",
        free: false,
        pro: true,
        business: true,
        enterprise: true,
      },
    ],
  },
  {
    name: "Support",
    features: [
      {
        name: "Community support",
        free: true,
        pro: true,
        business: true,
        enterprise: true,
      },
      {
        name: "Email support",
        free: false,
        pro: true,
        business: true,
        enterprise: true,
      },
      {
        name: "Priority support",
        free: false,
        pro: false,
        business: true,
        enterprise: true,
      },
      {
        name: "Dedicated account manager",
        free: false,
        pro: false,
        business: false,
        enterprise: true,
      },
      {
        name: "Custom SLAs",
        free: false,
        pro: false,
        business: false,
        enterprise: true,
      },
      {
        name: "Feature prioritization",
        free: false,
        pro: false,
        business: false,
        enterprise: true,
      },
    ],
  },
];

const planIcons = {
  free: FreePlanIcon,
  pro: ProPlanIcon,
  business: BusinessPlanIcon,
  enterprise: EnterprisePlanIcon,
};

const planColors = {
  free: {
    gradient: "from-slate-500 to-slate-600",
    bg: "bg-slate-500/10",
    border: "border-slate-500/20",
    text: "text-slate-500 dark:text-slate-400",
    glow: "shadow-slate-500/20",
  },
  pro: {
    gradient: "from-teal-500 to-cyan-500",
    bg: "bg-teal-500/10",
    border: "border-teal-500/30",
    text: "text-teal-600 dark:text-teal-400",
    glow: "shadow-teal-500/30",
  },
  business: {
    gradient: "from-violet-500 to-purple-500",
    bg: "bg-violet-500/10",
    border: "border-violet-500/20",
    text: "text-violet-600 dark:text-violet-400",
    glow: "shadow-violet-500/20",
  },
  enterprise: {
    gradient: "from-amber-500 to-orange-500",
    bg: "bg-amber-500/10",
    border: "border-amber-500/20",
    text: "text-amber-600 dark:text-amber-400",
    glow: "shadow-amber-500/20",
  },
};

function PricingCard({
  plan,
  isYearly,
  index,
  t,
}: {
  plan: Plan;
  isYearly: boolean;
  index: number;
  t: (key: string, params?: Record<string, string | number>) => string;
}) {
  const Icon = planIcons[plan.id];
  const colors = planColors[plan.id];
  const savings = calculateYearlySavings(plan);
  const displayPrice = isYearly
    ? Math.round(plan.priceYearly / 12)
    : plan.priceMonthly;
  const isEnterprise = plan.id === "enterprise";
  const isHighlighted = plan.highlighted;

  return (
    <motion.div
      initial={{ opacity: 0, y: 30 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.1, duration: 0.5 }}
      className={`
        relative rounded-3xl p-1 transition-all duration-500
        ${
          isHighlighted
            ? `bg-gradient-to-b ${colors.gradient} shadow-2xl ${colors.glow} scale-[1.02]`
            : "bg-slate-200/50 dark:bg-white/5 hover:bg-slate-300/50 dark:hover:bg-white/10"
        }
      `}
    >
      {/* Badge */}
      {plan.badge && (
        <div className="absolute -top-4 left-1/2 -translate-x-1/2 z-10">
          <div
            className={`px-4 py-1.5 rounded-full bg-gradient-to-r ${colors.gradient} text-white text-sm font-semibold shadow-lg`}
          >
            {plan.badge}
          </div>
        </div>
      )}

      <div
        className={`
        relative h-full rounded-[22px] p-8 flex flex-col
        ${
          isHighlighted
            ? "bg-white dark:bg-slate-950"
            : "bg-white/80 dark:bg-slate-900/80"
        }
      `}
      >
        {/* Plan Icon & Name */}
        <div className="flex items-center gap-3 mb-4">
          <div className={`p-2 rounded-xl ${colors.bg}`}>
            <Icon size={28} className={colors.text} animated />
          </div>
          <div>
            <h3 className="text-xl font-bold text-slate-900 dark:text-white">
              {plan.name}
            </h3>
          </div>
        </div>

        <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">
          {plan.description}
        </p>

        {/* Pricing */}
        <div className="mb-6">
          {isEnterprise ? (
            <div className="text-3xl font-bold text-slate-900 dark:text-white">
              {t("pricing.plans.custom")}
            </div>
          ) : plan.priceMonthly === 0 ? (
            <div className="text-4xl font-bold text-slate-900 dark:text-white">
              {t("pricing.plans.free")}
            </div>
          ) : (
            <div className="flex items-baseline gap-1">
              <span className="text-4xl font-bold text-slate-900 dark:text-white">
                ${displayPrice}
              </span>
              <span className="text-slate-500">
                {t("pricing.billing.perMonth")}
              </span>
            </div>
          )}
          {isYearly && plan.priceYearly > 0 && !isEnterprise && (
            <div className="mt-1 text-sm text-teal-600 dark:text-teal-400 font-medium">
              {t("pricing.billing.saveYearly", {
                percentage: savings.percentage,
              })}
            </div>
          )}
          {isYearly && plan.priceYearly > 0 && !isEnterprise && (
            <div className="text-xs text-slate-400 mt-0.5">
              {t("pricing.billing.billedYearly", { amount: plan.priceYearly })}
            </div>
          )}
        </div>

        {/* CTA Button */}
        {isEnterprise ? (
          <Link href="/contact" className="block mb-8">
            <Button
              variant="outline"
              className={`w-full h-12 ${colors.border} ${colors.text} hover:${colors.bg} font-semibold`}
            >
              {t("pricing.plans.contactSales")}
              <CuteArrowRightIcon className="w-4 h-4 ml-2" />
            </Button>
          </Link>
        ) : plan.priceMonthly === 0 ? (
          <Link href="/auth/signup" className="block mb-8">
            <Button className="w-full h-12 font-semibold bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-100">
              {t("pricing.plans.getStartedFree")}
            </Button>
          </Link>
        ) : (
          <div className="mb-8">
            <Button
              disabled
              className={`w-full h-12 font-semibold opacity-70 cursor-not-allowed ${
                isHighlighted
                  ? `bg-gradient-to-r ${colors.gradient} text-white`
                  : "bg-slate-900 dark:bg-white text-white dark:text-slate-900"
              }`}
            >
              {t("pricing.plans.comingSoon")}
            </Button>
            <p className="text-xs text-slate-400 text-center mt-2">
              {t("pricing.plans.releaseDate")}
            </p>
          </div>
        )}

        {/* Features List */}
        <div className="space-y-3 flex-1">
          {plan.features.map((feature, i) => (
            <div key={i} className="flex items-start gap-3">
              <div className={`mt-0.5 p-0.5 rounded-full ${colors.bg}`}>
                <CuteCheckIcon className={`w-3.5 h-3.5 ${colors.text}`} />
              </div>
              <span className="text-sm text-slate-600 dark:text-slate-300">
                {feature}
              </span>
            </div>
          ))}
        </div>
      </div>
    </motion.div>
  );
}

function FeatureComparisonTable({
  t,
}: {
  t: (key: string, params?: Record<string, string | number>) => string;
}) {
  const [expandedCategory, setExpandedCategory] = useState<string | null>(
    "Platform Connections",
  );
  const plans: Plan[] = Object.values(PLANS);

  return (
    <div className="w-full overflow-x-auto">
      <table className="w-full min-w-[800px]">
        <thead>
          <tr>
            <th className="text-left py-4 px-4 text-sm font-semibold text-slate-500 dark:text-slate-400 w-1/3">
              {t("pricing.comparison.features")}
            </th>
            {plans.map((plan) => {
              const colors = planColors[plan.id];
              return (
                <th key={plan.id} className="text-center py-4 px-4">
                  <div className={`text-sm font-bold ${colors.text}`}>
                    {plan.name}
                  </div>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {featureCategories.map((category) => (
            <React.Fragment key={category.name}>
              <tr
                onClick={() =>
                  setExpandedCategory(
                    expandedCategory === category.name ? null : category.name,
                  )
                }
                className="cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-900/50 transition-colors"
              >
                <td colSpan={5} className="py-3 px-4">
                  <div className="flex items-center gap-2">
                    <CuteChevronDownIcon
                      className={`w-4 h-4 text-slate-400 transition-transform ${
                        expandedCategory === category.name ? "rotate-180" : ""
                      }`}
                    />
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {category.name}
                    </span>
                  </div>
                </td>
              </tr>
              <AnimatePresence>
                {expandedCategory === category.name &&
                  category.features.map((feature, idx) => (
                    <motion.tr
                      key={feature.name}
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ delay: idx * 0.02 }}
                      className="border-t border-slate-100 dark:border-slate-800"
                    >
                      <td className="py-3 px-4 pl-10 text-sm text-slate-600 dark:text-slate-400">
                        <span className="flex items-center gap-2">
                          {feature.name}
                          {"comingSoon" in feature && feature.comingSoon && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400">
                              <CuteClockIcon className="w-2.5 h-2.5" />
                              {t("pricing.comparison.soon")}
                            </span>
                          )}
                        </span>
                      </td>
                      {(["free", "pro", "business", "enterprise"] as const).map(
                        (planId) => {
                          const value = feature[planId];
                          const colors = planColors[planId];
                          return (
                            <td key={planId} className="py-3 px-4 text-center">
                              {typeof value === "boolean" ? (
                                value ? (
                                  <div className="flex justify-center">
                                    <div
                                      className={`p-1 rounded-full ${colors.bg}`}
                                    >
                                      <CuteCheckIcon
                                        className={`w-4 h-4 ${colors.text}`}
                                      />
                                    </div>
                                  </div>
                                ) : (
                                  <CuteXIcon className="w-4 h-4 text-slate-300 dark:text-slate-600 mx-auto" />
                                )
                              ) : (
                                <span
                                  className={`text-sm font-medium ${
                                    value === "Unlimited"
                                      ? colors.text
                                      : "text-slate-700 dark:text-slate-300"
                                  }`}
                                >
                                  {value === "Unlimited"
                                    ? t("pricing.comparison.unlimited")
                                    : value}
                                </span>
                              )}
                            </td>
                          );
                        },
                      )}
                    </motion.tr>
                  ))}
              </AnimatePresence>
            </React.Fragment>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function PricingPage() {
  const { t } = useTranslation();
  const [isYearly, setIsYearly] = useState(false);
  const plans: Plan[] = Object.values(PLANS);

  // Trust badges with translations
  const trustBadges = [
    {
      Icon: CuteShieldIcon,
      labelKey: "pricing.trustBadges.encrypted.label",
      descKey: "pricing.trustBadges.encrypted.desc",
    },
    {
      Icon: CuteClockIcon,
      labelKey: "pricing.trustBadges.realtime.label",
      descKey: "pricing.trustBadges.realtime.desc",
    },
    {
      Icon: CuteAIIcon,
      labelKey: "pricing.trustBadges.ai.label",
      descKey: "pricing.trustBadges.ai.desc",
    },
    {
      Icon: CuteUsersIcon,
      labelKey: "pricing.trustBadges.zdr.label",
      descKey: "pricing.trustBadges.zdr.desc",
    },
  ];

  return (
    <div className="min-h-screen bg-white dark:bg-slate-950 text-slate-900 dark:text-white transition-colors duration-300">
      {/* Navigation */}
      <nav className="fixed w-full z-50 bg-white/80 dark:bg-slate-950/80 backdrop-blur-md border-b border-slate-200 dark:border-white/5">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16 items-center">
            <Link href="/" className="flex items-center gap-3 group">
              <AppLogo size="md" className="relative z-10" />
              <span className="font-bold text-xl tracking-tight text-slate-900 dark:text-white">
                {t("common.appName")}
              </span>
            </Link>
            <div className="flex items-center gap-4">
              <Link href="/auth/signin">
                <Button
                  variant="ghost"
                  className="text-slate-600 dark:text-slate-300"
                >
                  {t("pricing.nav.signIn")}
                </Button>
              </Link>
              <Link href="/auth/signup">
                <Button className="bg-slate-900 dark:bg-white text-white dark:text-slate-900">
                  {t("pricing.nav.getStarted")}
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="pt-32 pb-16 px-4 relative overflow-hidden">
        {/* Background Elements */}
        <div className="absolute inset-0 z-0">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,_var(--tw-gradient-stops))] from-teal-50/50 via-transparent to-transparent dark:from-teal-900/20" />
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_70%_80%,_var(--tw-gradient-stops))] from-cyan-50/30 via-transparent to-transparent dark:from-cyan-900/10" />
        </div>

        <div className="max-w-4xl mx-auto text-center relative z-10">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-teal-500/20 bg-teal-500/5 dark:bg-teal-500/10 backdrop-blur-sm mb-8"
          >
            <CuteSparklesIcon className="w-4 h-4 text-teal-600 dark:text-teal-400" />
            <span className="text-sm font-medium text-teal-700 dark:text-teal-300">
              {t("pricing.hero.badge")}
            </span>
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="text-4xl md:text-6xl font-bold tracking-tight mb-6"
          >
            {t("pricing.hero.title")}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-teal-600 via-cyan-600 to-emerald-600 dark:from-teal-400 dark:via-cyan-400 dark:to-emerald-400">
              {t("pricing.hero.titleHighlight")}
            </span>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="text-lg md:text-xl text-slate-600 dark:text-slate-400 max-w-2xl mx-auto mb-10"
          >
            {t("pricing.hero.subtitle")}
          </motion.p>

          {/* Billing Toggle */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="inline-flex items-center gap-4 p-1.5 rounded-full bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
          >
            <button
              onClick={() => setIsYearly(false)}
              className={`px-6 py-2.5 rounded-full text-sm font-semibold transition-all ${
                !isYearly
                  ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-md"
                  : "text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
              }`}
            >
              {t("pricing.billing.monthly")}
            </button>
            <button
              onClick={() => setIsYearly(true)}
              className={`px-6 py-2.5 rounded-full text-sm font-semibold transition-all flex items-center gap-2 ${
                isYearly
                  ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-md"
                  : "text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
              }`}
            >
              {t("pricing.billing.yearly")}
              <span className="text-xs px-2 py-0.5 rounded-full bg-teal-500/10 text-teal-600 dark:text-teal-400 font-bold">
                {t("pricing.billing.discount")}
              </span>
            </button>
          </motion.div>
        </div>
      </section>

      {/* Pricing Cards */}
      <section className="pb-24 px-4">
        <div className="max-w-7xl mx-auto">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {plans.map((plan, index) => (
              <PricingCard
                key={plan.id}
                plan={plan}
                isYearly={isYearly}
                index={index}
                t={t}
              />
            ))}
          </div>
        </div>
      </section>

      {/* Trust Badges */}
      <section className="py-16 px-4 bg-slate-50 dark:bg-slate-900/50 border-y border-slate-200 dark:border-slate-800">
        <div className="max-w-5xl mx-auto">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 text-center">
            {trustBadges.map((item, i) => (
              <motion.div
                key={item.labelKey}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1 }}
                className="flex flex-col items-center"
              >
                <div className="w-16 h-16 rounded-2xl bg-teal-500/10 flex items-center justify-center mb-3">
                  <item.Icon
                    size={40}
                    className="text-teal-600 dark:text-teal-400"
                    animated
                  />
                </div>
                <div className="font-semibold text-slate-900 dark:text-white">
                  {t(item.labelKey)}
                </div>
                <div className="text-sm text-slate-500">{t(item.descKey)}</div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Feature Comparison */}
      <section className="py-24 px-4">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-bold mb-4 text-slate-900 dark:text-white">
              {t("pricing.comparison.title")}
            </h2>
            <p className="text-slate-500 dark:text-slate-400">
              {t("pricing.comparison.subtitle")}
            </p>
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xl">
            <FeatureComparisonTable t={t} />
          </div>
        </div>
      </section>

      {/* FAQ / CTA Section */}
      <section className="py-24 px-4 bg-gradient-to-b from-transparent to-slate-50 dark:to-slate-900/50">
        <div className="max-w-4xl mx-auto text-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            <h2 className="text-3xl md:text-4xl font-bold mb-6 text-slate-900 dark:text-white">
              {t("pricing.cta.title")}
            </h2>
            <p className="text-lg text-slate-600 dark:text-slate-400 mb-10 max-w-2xl mx-auto">
              {t("pricing.cta.subtitle")}
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Link href="/auth/signup">
                <Button
                  size="lg"
                  className="w-full sm:w-auto bg-gradient-to-r from-teal-500 to-cyan-500 text-white hover:from-teal-600 hover:to-cyan-600 font-semibold shadow-lg shadow-teal-500/25 h-14 px-8"
                >
                  {t("pricing.cta.startFreeTrial")}
                  <CuteArrowRightIcon className="w-5 h-5 ml-2" />
                </Button>
              </Link>
              <Link href="/contact">
                <Button
                  size="lg"
                  variant="outline"
                  className="w-full sm:w-auto border-slate-300 dark:border-slate-700 h-14 px-8"
                >
                  {t("pricing.cta.talkToSales")}
                </Button>
              </Link>
            </div>
            <p className="text-sm text-slate-400 mt-6">
              {t("pricing.cta.disclaimer")}
            </p>
          </motion.div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200 dark:border-slate-800 py-12 px-4">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row justify-between items-center gap-6">
          <div className="flex items-center gap-2">
            <AppLogo size="sm" />
            <span className="text-sm text-slate-500">
              &copy; {new Date().getFullYear()} {t("common.appName")} Inc.
            </span>
          </div>
          <div className="flex gap-4 text-sm text-slate-500">
            <Link
              href="/privacy"
              className="min-h-[44px] px-2 flex items-center hover:text-slate-900 dark:hover:text-white transition-colors"
            >
              {t("pricing.footer.privacy")}
            </Link>
            <Link
              href="/terms"
              className="min-h-[44px] px-2 flex items-center hover:text-slate-900 dark:hover:text-white transition-colors"
            >
              {t("pricing.footer.terms")}
            </Link>
            <Link
              href="/"
              className="min-h-[44px] px-2 flex items-center hover:text-slate-900 dark:hover:text-white transition-colors"
            >
              {t("pricing.footer.home")}
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
