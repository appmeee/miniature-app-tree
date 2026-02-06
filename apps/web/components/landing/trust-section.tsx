'use client';

import { useState } from 'react';
import { motion } from 'framer-motion';
import { CuteCheckCircleIcon, CuteArrowRightIcon } from '@/components/icons/cute-icons';
import { SlackIcon, GmailIcon, DiscordIcon, WhatsAppIcon, IMessageIcon, SignalIcon, OutlookIcon, TeamsIcon, GoogleMessagesIcon, LinkedInIcon, GoogleCalendarIcon } from '@/components/icons/channel-icons';
import {
    CuteEyeIcon,
    CuteSuggestIcon,
    CuteDelegateIcon
} from '@/components/icons/pricing-icons';
import { WaitlistModal } from './waitlist-modal';
import { Button } from '@/components/ui/button';

const controlLevels = [
    {
        level: 'Manual',
        desc: '/ai commands only',
        icon: CuteEyeIcon,
        color: 'text-blue-400',
        bg: 'bg-blue-500/10',
        border: 'border-blue-500/20'
    },
    {
        level: 'Semi-Auto',
        desc: 'Approval gates',
        icon: CuteSuggestIcon,
        color: 'text-teal-400',
        bg: 'bg-teal-500/10',
        border: 'border-teal-500/20'
    },
    {
        level: 'Full-Auto',
        desc: 'Confidence thresholds',
        icon: CuteDelegateIcon,
        color: 'text-amber-400',
        bg: 'bg-amber-500/10',
        border: 'border-amber-500/20'
    }
];

export function StarLightTrust() {
    const [activeLevel, setActiveLevel] = useState(1);
    const [isWaitlistOpen, setIsWaitlistOpen] = useState(false);

    return (
        <section id="control-spectrum" className="py-24 px-4 bg-white dark:bg-slate-950 text-slate-900 dark:text-white relative transition-colors duration-300 scroll-mt-16">
            <div className="max-w-4xl mx-auto text-center mb-12">
                <h2 className="text-3xl md:text-4xl font-bold text-slate-900 dark:text-white">You control the spectrum.</h2>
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
                        {activeLevel === 0 && "You: \"/ai draft a reply to Sarah's message\""}
                        {activeLevel === 1 && "AI proposal: \"Looking into it now...\" [Approve] [Edit] [Reject]"}
                        {activeLevel === 2 && "Auto-sent (92% confidence): \"I'm on it. Will update by EOD.\""}
                    </motion.p>
                </div>
            </div>

            {/* Footer / CTA Area */}
            <div className="max-w-4xl mx-auto text-center border-t border-slate-200 dark:border-white/5 pt-16">
                {/* CTA Button */}
                <div className="mb-8">
                    <Button
                        onClick={() => setIsWaitlistOpen(true)}
                        size="lg"
                        className="text-lg h-14 px-8 bg-teal-600 hover:bg-teal-500 dark:bg-teal-500 dark:hover:bg-teal-400 text-white dark:text-slate-950 font-semibold shadow-[0_0_20px_rgba(20,184,166,0.3)] hover:shadow-[0_0_30px_rgba(20,184,166,0.5)] transition-all duration-300"
                    >
                        Join Desktop Waitlist
                        <CuteArrowRightIcon className="ml-2 w-5 h-5" />
                    </Button>
                </div>

                <div className="flex flex-wrap justify-center gap-4 opacity-50 mb-6">
                    <SlackIcon size={20} />
                    <GmailIcon size={20} />
                    <DiscordIcon size={20} />
                    <WhatsAppIcon size={20} />
                    <IMessageIcon size={20} />
                    <SignalIcon size={20} />
                    <OutlookIcon size={20} />
                    <TeamsIcon size={20} />
                    <GoogleMessagesIcon size={20} />
                    <LinkedInIcon size={20} />
                    <GoogleCalendarIcon size={20} />
                </div>

                <p className="text-slate-500 text-xs font-mono">
                    11 platforms • 5 safety layers • Free to start
                </p>
            </div>

            {/* Waitlist Modal */}
            <WaitlistModal
                isOpen={isWaitlistOpen}
                onClose={() => setIsWaitlistOpen(false)}
                source="trust_section"
            />
        </section>
    );
}
