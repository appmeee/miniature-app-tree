'use client';

import { motion } from 'framer-motion';
import {
    CuteLightningIcon,
    CuteEncryptionIcon,
    CuteMessageIcon,
    CuteEyeIcon,
    CuteSuggestIcon,
    CuteDelegateIcon
} from '@/components/icons/pricing-icons';
import {
    GmailIcon,
    SlackIcon,
    DiscordIcon,
} from '@/components/icons/channel-icons';

const features = [
    {
        key: 'identity',
        title: 'Unified Identity',
        desc: 'One person across all platforms.',
        icon: CuteLightningIcon,
        colSpan: 'md:col-span-2',
        gradient: 'from-teal-500/20 to-cyan-600/20',
        border: 'border-teal-500/20',
        text: 'text-teal-400',
        isCuteIcon: true,
        visual: 'identity'
    },
    {
        key: 'extract',
        title: 'Commitment Extraction',
        desc: 'Finds promises you forgot to log.',
        icon: CuteMessageIcon,
        colSpan: 'md:col-span-1',
        gradient: 'from-amber-500/20 to-orange-600/20',
        border: 'border-amber-500/20',
        text: 'text-amber-400',
        isCuteIcon: true
    },
    {
        key: 'control',
        title: 'Control Spectrum',
        desc: 'Manual → Semi-Auto → Full-Auto.',
        icon: CuteSuggestIcon,
        colSpan: 'md:col-span-1',
        gradient: 'from-blue-500/20 to-indigo-600/20',
        border: 'border-blue-500/20',
        text: 'text-blue-400',
        isCuteIcon: true,
        visual: 'control'
    },
    {
        key: 'safety',
        title: '5 Safety Layers',
        desc: 'Validators enforced in code.',
        icon: CuteEncryptionIcon,
        colSpan: 'md:col-span-2',
        gradient: 'from-emerald-500/20 to-teal-600/20',
        border: 'border-emerald-500/20',
        text: 'text-emerald-400',
        isCuteIcon: true,
        visual: 'safety'
    },
];

// Mini visual for identity merge
function IdentityVisual() {
    return (
        <div className="flex items-center gap-2 mt-4 p-3 rounded-xl bg-slate-100/50 dark:bg-slate-800/30">
            <div className="flex -space-x-2">
                <div className="w-8 h-8 rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center">
                    <GmailIcon size={16} />
                </div>
                <div className="w-8 h-8 rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center">
                    <SlackIcon size={16} />
                </div>
                <div className="w-8 h-8 rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center">
                    <DiscordIcon size={16} />
                </div>
            </div>
            <span className="text-slate-400 mx-2">→</span>
            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-teal-500 to-cyan-500 flex items-center justify-center text-white text-sm font-bold">
                JS
            </div>
            <span className="text-xs text-slate-500 dark:text-slate-400 ml-2">John Smith</span>
        </div>
    );
}

// Mini visual for control spectrum
function ControlVisual() {
    return (
        <div className="flex items-center gap-1 mt-4">
            <div className="flex-1 flex items-center gap-1">
                <div className="p-1.5 rounded-lg bg-blue-500/10 border border-blue-500/20">
                    <CuteEyeIcon size={16} />
                </div>
                <div className="h-0.5 flex-1 bg-gradient-to-r from-blue-500 via-teal-500 to-amber-500 rounded-full" />
                <div className="p-1.5 rounded-lg bg-teal-500/10 border border-teal-500/20">
                    <CuteSuggestIcon size={16} />
                </div>
                <div className="h-0.5 flex-1 bg-gradient-to-r from-teal-500 to-amber-500 rounded-full" />
                <div className="p-1.5 rounded-lg bg-amber-500/10 border border-amber-500/20">
                    <CuteDelegateIcon size={16} />
                </div>
            </div>
        </div>
    );
}

// Mini visual for safety layers
function SafetyVisual() {
    const layers = [
        { name: 'Contact Rules', color: 'bg-purple-500' },
        { name: '85% Confidence', color: 'bg-blue-500' },
        { name: 'Hours', color: 'bg-teal-500' },
        { name: 'Rate Limits', color: 'bg-amber-500' },
        { name: 'PII Filter', color: 'bg-red-500' },
    ];

    return (
        <div className="flex flex-wrap gap-2 mt-4">
            {layers.map((layer, i) => (
                <div
                    key={layer.name}
                    className="flex items-center gap-1.5 px-2 py-1 rounded-full bg-slate-100/50 dark:bg-slate-800/30 text-[10px] font-medium text-slate-600 dark:text-slate-400"
                >
                    <div className={`w-2 h-2 rounded-full ${layer.color}`} />
                    {layer.name}
                </div>
            ))}
        </div>
    );
}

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
                <div className="mb-12 text-center">
                    <motion.h2
                        initial={{ opacity: 0, y: 20 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true }}
                        className="text-3xl md:text-4xl font-bold text-slate-900 dark:text-white"
                    >
                        How it works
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
                            {/* Hover Gradient */}
                            <div className={`absolute inset-0 bg-gradient-to-br ${feature.gradient} opacity-0 group-hover:opacity-100 transition-opacity duration-500`} />

                            <div className="relative z-10 h-full flex flex-col">
                                <div className={`w-12 h-12 rounded-2xl bg-white dark:bg-slate-950/50 border border-slate-100 dark:border-white/10 flex items-center justify-center mb-6 group-hover:scale-110 transition-transform duration-300 shadow-sm`}>
                                    {feature.isCuteIcon ? (
                                        <feature.icon size={32} animated />
                                    ) : (
                                        <feature.icon className={`w-6 h-6 ${feature.text}`} />
                                    )}
                                </div>

                                <div className="flex-1">
                                    <h3 className="text-xl font-bold text-slate-900 dark:text-white mb-2">{feature.title}</h3>
                                    <p className="text-slate-600 dark:text-slate-400 leading-relaxed font-light">{feature.desc}</p>
                                </div>

                                {/* Visual elements */}
                                {feature.visual === 'identity' && <IdentityVisual />}
                                {feature.visual === 'control' && <ControlVisual />}
                                {feature.visual === 'safety' && <SafetyVisual />}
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
                                { value: '11', label: 'Platforms' },
                                { value: '5', label: 'Safety Layers' },
                                { value: '85%', label: 'Default Confidence' },
                                { value: 'Zero', label: 'Data Sold' },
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
