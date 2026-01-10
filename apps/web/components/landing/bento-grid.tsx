'use client';

import { motion } from 'framer-motion';
import { CuteTerminalIcon, CuteClockIcon } from '@/components/icons/cute-icons';
import {
    CuteLightningIcon,
    CuteEncryptionIcon,
    CuteMessageIcon
} from '@/components/icons/pricing-icons';

const features = [
    {
        key: 'prioritize',
        title: 'Ruthless Prioritization',
        desc: 'The agent learns who matters. VIPs skip the line; noise gets muted.',
        icon: CuteLightningIcon,
        colSpan: 'md:col-span-2',
        gradient: 'from-amber-500/20 to-orange-600/20',
        border: 'border-amber-500/20',
        text: 'text-amber-400',
        isCuteIcon: true
    },
    {
        key: 'encryption',
        title: 'End-to-End Encrypted',
        desc: 'Your messages are private. Always.',
        icon: CuteEncryptionIcon,
        colSpan: 'md:col-span-1',
        gradient: 'from-emerald-500/20 to-teal-600/20',
        border: 'border-emerald-500/20',
        text: 'text-emerald-400',
        isCuteIcon: true
    },
    {
        key: 'reply',
        title: 'Drafts That Sound Like You',
        desc: 'AI that adapts to your tone, slang, and brevity.',
        icon: CuteMessageIcon,
        colSpan: 'md:col-span-1',
        gradient: 'from-blue-500/20 to-indigo-600/20',
        border: 'border-blue-500/20',
        text: 'text-blue-400',
        isCuteIcon: true
    },
    {
        key: 'summary',
        title: 'Thread Summarization',
        desc: 'Turn a 200-message Slack thread into 3 bullet points.',
        icon: CuteTerminalIcon,
        colSpan: 'md:col-span-2',
        gradient: 'from-purple-500/20 to-pink-600/20',
        border: 'border-purple-500/20',
        text: 'text-purple-400',
        isCuteIcon: true
    },
];

export function StarLightBento() {
    return (
        <section className="py-24 px-4 bg-slate-50 dark:bg-slate-950 relative overflow-hidden transition-colors duration-300">
            {/* Background Elements */}
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full h-full max-w-7xl">
                <div className="absolute top-0 right-0 w-96 h-96 bg-indigo-500/5 rounded-full blur-3xl mix-blend-multiply dark:mix-blend-normal" />
                <div className="absolute bottom-0 left-0 w-96 h-96 bg-teal-500/5 rounded-full blur-3xl mix-blend-multiply dark:mix-blend-normal" />
            </div>

            <div className="max-w-6xl mx-auto relative z-10">

                {/* Section Header */}
                <div className="mb-16 text-center">
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true }}
                        className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 mb-4 shadow-sm"
                    >
                        <CuteClockIcon className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                        <span className="text-sm font-medium text-slate-600 dark:text-slate-400">Time Reclaimed: 3h/day</span>
                    </motion.div>

                    <motion.h2
                        initial={{ opacity: 0, y: 20 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true }}
                        transition={{ delay: 0.1 }}
                        className="text-4xl md:text-5xl font-bold text-slate-900 dark:text-white mb-6"
                    >
                        Capabilities that feel like <span className="text-teal-600 dark:text-teal-400 font-serif italic">magic</span>
                    </motion.h2>
                </div>

                {/* Bento Grid */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-6">
                    {features.map((feature, i) => (
                        <motion.div
                            key={feature.key}
                            initial={{ opacity: 0, y: 20 }}
                            whileInView={{ opacity: 1, y: 0 }}
                            viewport={{ once: true }}
                            transition={{ delay: i * 0.1 }}
                            className={`
                group relative p-8 rounded-3xl border transition-all duration-500
                bg-white/80 dark:bg-slate-900/40 backdrop-blur-md overflow-hidden hover:bg-white dark:hover:bg-slate-900/60
                border-slate-200 dark:border-white/5 hover:border-slate-300 dark:hover:border-white/10
                shadow-lg shadow-slate-200/50 dark:shadow-none
                ${feature.colSpan}
              `}
                        >
                            {/* Hove Gradient */}
                            <div className={`absolute inset-0 bg-gradient-to-br ${feature.gradient} opacity-0 group-hover:opacity-100 transition-opacity duration-500`} />

                            <div className="relative z-10 h-full flex flex-col justify-between">
                                <div className={`w-12 h-12 rounded-2xl bg-white dark:bg-slate-950/50 border border-slate-100 dark:border-white/10 flex items-center justify-center mb-6 group-hover:scale-110 transition-transform duration-300 shadow-sm`}>
                                    {feature.isCuteIcon ? (
                                        <feature.icon size={32} animated />
                                    ) : (
                                        <feature.icon className={`w-6 h-6 ${feature.text}`} />
                                    )}
                                </div>

                                <div>
                                    <h3 className="text-xl font-bold text-slate-900 dark:text-white mb-2">{feature.title}</h3>
                                    <p className="text-slate-600 dark:text-slate-400 leading-relaxed font-light">{feature.desc}</p>
                                </div>
                            </div>
                        </motion.div>
                    ))}

                    {/* Stat Box */}
                    <motion.div
                        initial={{ opacity: 0, scale: 0.95 }}
                        whileInView={{ opacity: 1, scale: 1 }}
                        viewport={{ once: true }}
                        transition={{ delay: 0.4 }}
                        className="md:col-span-3 p-1 rounded-3xl bg-gradient-to-r from-teal-500/20 via-cyan-500/20 to-indigo-500/20"
                    >
                        <div className="bg-white dark:bg-slate-950 rounded-[22px] p-8 flex flex-col md:flex-row items-center justify-around gap-8 text-center h-full">
                            {[
                                { value: 'Real Time', label: 'Sync' },
                                { value: 'Zero', label: 'Data Sold' },
                                { value: 'Agentic', label: 'AI Native' },
                                { value: 'ZDR', label: 'Data Policy' },
                            ].map((stat) => (
                                <div key={stat.label}>
                                    <div className="text-3xl md:text-5xl font-bold text-slate-900 dark:text-white mb-2 tracking-tight">{stat.value}</div>
                                    <div className="text-sm text-slate-500 uppercase tracking-widest">{stat.label}</div>
                                </div>
                            ))}
                        </div>
                    </motion.div>

                </div>
            </div>
        </section>
    );
}
