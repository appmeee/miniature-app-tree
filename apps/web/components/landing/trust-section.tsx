'use client';

import { useState } from 'react';
import { motion } from 'framer-motion';
import { CuteCheckCircleIcon, CuteGithubIcon } from '@/components/icons/cute-icons';
import { SlackIcon, GmailIcon, DiscordIcon, WhatsAppIcon, IMessageIcon } from '@/components/icons/channel-icons';
import {
    CuteEyeIcon,
    CuteSuggestIcon,
    CuteDelegateIcon
} from '@/components/icons/pricing-icons';

const controlLevels = [
    {
        level: 'Observe',
        desc: 'AI reads and flags urgent items. You react.',
        icon: CuteEyeIcon,
        color: 'text-blue-400',
        bg: 'bg-blue-500/10',
        border: 'border-blue-500/20'
    },
    {
        level: 'Suggest',
        desc: 'AI drafts responses for your approval.',
        icon: CuteSuggestIcon,
        color: 'text-teal-400',
        bg: 'bg-teal-500/10',
        border: 'border-teal-500/20'
    },
    {
        level: 'Delegate',
        desc: 'AI handles routine chats autonomously.',
        icon: CuteDelegateIcon,
        color: 'text-amber-400',
        bg: 'bg-amber-500/10',
        border: 'border-amber-500/20'
    }
];

export function StarLightTrust() {
    const [activeLevel, setActiveLevel] = useState(1);

    return (
        <section className="py-24 px-4 bg-white dark:bg-slate-950 text-slate-900 dark:text-white relative transition-colors duration-300">
            <div className="max-w-4xl mx-auto text-center mb-16">
                <h2 className="text-3xl md:text-5xl font-bold mb-6 text-slate-900 dark:text-white">You're Always in Control</h2>
                <p className="text-xl text-slate-600 dark:text-slate-400 max-w-2xl mx-auto">
                    Trust is earned, not assumed. Dial the AI up or down instantly based on your comfort level.
                </p>
            </div>

            {/* Interactive Slider */}
            <div className="max-w-5xl mx-auto mb-24">
                <div className="relative bg-slate-50 dark:bg-slate-900/50 rounded-3xl border border-slate-200 dark:border-white/5 p-2 md:p-4 backdrop-blur-sm shadow-xl dark:shadow-none">
                    {/* Slider Track */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 relative z-10">
                        {controlLevels.map((level, i) => (
                            <button
                                key={level.level}
                                onClick={() => setActiveLevel(i)}
                                className={`
                  relative text-left p-6 rounded-2xl transition-all duration-300 group
                  ${activeLevel === i ? `${level.bg} ${level.border} border` : 'hover:bg-white dark:hover:bg-slate-800/50 border border-transparent'}
                `}
                            >
                                <div className="flex items-center justify-between mb-4">
                                    <div className={`p-3 rounded-xl ${level.bg}`}>
                                        <level.icon size={28} animated={activeLevel === i} />
                                    </div>
                                    {activeLevel === i && (
                                        <motion.div layoutId="check" transition={{ duration: 0.2 }}>
                                            <CuteCheckCircleIcon className={`w-5 h-5 ${level.color}`} />
                                        </motion.div>
                                    )}
                                </div>

                                <h3 className={`text-lg font-bold mb-1 ${activeLevel === i ? 'text-slate-900 dark:text-white' : 'text-slate-500 dark:text-slate-400 group-hover:text-slate-900 dark:group-hover:text-slate-200'}`}>
                                    {level.level}
                                </h3>
                                <p className="text-sm text-slate-500 leading-snug">{level.desc}</p>

                                {/* Active Border Glow */}
                                {activeLevel === i && (
                                    <motion.div
                                        layoutId="activeGlow"
                                        className={`absolute inset-0 rounded-2xl border-2 ${level.border.replace('border-', 'border-')} opacity-50`}
                                        transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
                                    />
                                )}
                            </button>
                        ))}
                    </div>
                </div>

                {/* Dynamic Preview Box based on level */}
                <div className="mt-8 p-6 md:p-8 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center min-h-[120px] flex items-center justify-center shadow-lg dark:shadow-none">
                    <motion.p
                        key={activeLevel}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="text-lg text-slate-700 dark:text-slate-300 font-medium"
                    >
                        {activeLevel === 0 && "\"Hey, FYI: The server is down (Urgent)\""}
                        {activeLevel === 1 && "Draft: \"Looking into it now, thanks for pinging...\" [Send?]"}
                        {activeLevel === 2 && "Auto-replied: \"I'm on it. Check status page for updates.\""}
                    </motion.p>
                </div>
            </div>

            {/* Footer / CTA Area */}
            <div className="max-w-4xl mx-auto text-center border-t border-slate-200 dark:border-white/5 pt-20">
                <h3 className="text-2xl font-bold mb-8 text-slate-900 dark:text-white">Ready to reclaim your time?</h3>

                <div className="flex flex-wrap justify-center gap-8 opacity-50 grayscale hover:grayscale-0 transition-all duration-500 mb-12 text-slate-700 dark:text-slate-300">
                    {/* Platform Icons */}
                    <div className="flex items-center gap-2"><SlackIcon size={24} /> Slack</div>
                    <div className="flex items-center gap-2"><GmailIcon size={24} /> Gmail</div>
                    <div className="flex items-center gap-2"><DiscordIcon size={24} /> Discord</div>
                    <div className="flex items-center gap-2"><WhatsAppIcon size={24} /> WhatsApp</div>
                    <div className="flex items-center gap-2"><IMessageIcon size={24} /> iMessage</div>
                    <div className="flex items-center gap-2"><CuteGithubIcon className="w-6 h-6" /> GitHub</div>
                </div>

                <p className="text-slate-500 text-sm mb-8">
                    Early Access • No Credit Card Required • Cancel Anytime
                </p>
            </div>

        </section>
    );
}
