import { Button } from '@/components/ui/button';
import { motion } from 'framer-motion';
import { CuteBrainIcon, CuteSparklesIcon, CuteArrowRightIcon } from '@/components/icons/cute-icons';
import { GmailIcon, SlackIcon, DiscordIcon, WhatsAppIcon, IMessageIcon, OutlookIcon, SignalIcon, TeamsIcon, LinkedInIcon, GoogleMessagesIcon, GoogleVoiceIcon } from '@/components/icons/channel-icons';
import Link from 'next/link';


export function StarLightHero() {
    return (
        <section className="relative min-h-[90vh] flex items-center justify-center overflow-hidden bg-white dark:bg-slate-950 text-slate-900 dark:text-white selection:bg-teal-500/30">
            {/* Dynamic Background */}
            <div className="absolute inset-0 z-0 overflow-hidden">
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-teal-50/50 via-white to-white dark:from-teal-900/20 dark:via-slate-950 dark:to-slate-950" />
                <div className="absolute top-0 left-0 w-full h-full bg-[url('/grid.svg')] opacity-[0.03] dark:invert" />

                {/* Animated Orbs */}
                <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-teal-500/10 rounded-full blur-3xl animate-pulse-glow" />
                <div className="absolute bottom-1/4 right-1/4 w-[500px] h-[500px] bg-cyan-600/10 rounded-full blur-[100px] animate-float-slow" />
            </div>

            <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-20">
                <div className="flex flex-col items-center text-center">

                    {/* Badge */}
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.5 }}
                        className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-teal-500/20 bg-teal-500/5 dark:bg-teal-500/10 backdrop-blur-sm mb-8"
                    >
                        <CuteSparklesIcon className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                        <span className="text-sm font-medium text-teal-700 dark:text-teal-300 tracking-wide">
                            POWER. GOVERNED.
                        </span>
                    </motion.div>

                    {/* Headline */}
                    <motion.h1
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.5, delay: 0.1 }}
                        className="text-5xl md:text-7xl font-bold tracking-tight mb-6 leading-[1.1] text-slate-900 dark:text-white"
                    >
                        All your messages.
                        <br />
                        <span className="text-transparent bg-clip-text bg-gradient-to-r from-teal-600 via-cyan-600 to-emerald-600 dark:from-teal-400 dark:via-cyan-400 dark:to-emerald-400 animate-shimmer bg-[length:200%_auto]">
                            Under your rules.
                        </span>
                    </motion.h1>

                    <motion.p
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.5, delay: 0.2 }}
                        className="max-w-xl text-lg md:text-xl text-slate-600 dark:text-slate-400 mb-10"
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
                                className="w-full sm:w-auto text-lg h-14 px-8 bg-teal-600 hover:bg-teal-500 dark:bg-teal-500 dark:hover:bg-teal-400 text-white dark:text-slate-950 font-semibold shadow-[0_0_20px_rgba(20,184,166,0.3)] hover:shadow-[0_0_30px_rgba(20,184,166,0.5)] transition-all duration-300"
                            >
                                Get Started
                                <CuteArrowRightIcon className="ml-2 w-5 h-5" />
                            </Button>
                        </Link>
                        <Button
                            size="lg"
                            variant="outline"
                            onClick={() => {
                                document.getElementById('how-it-works')?.scrollIntoView({ behavior: 'smooth' });
                            }}
                            className="w-full sm:w-auto text-lg h-14 px-8 border-slate-200 dark:border-slate-700 bg-white dark:bg-transparent hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-900 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
                        >
                            See How It Works
                        </Button>
                    </motion.div>

                    {/* Visual Demo - Chaos to Order */}
                    <motion.div
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ duration: 0.8, delay: 0.5 }}
                        className="mt-20 w-full max-w-5xl relative"
                    >
                        {/* Glass Container */}
                        <div className="relative rounded-2xl border border-slate-200 dark:border-white/10 bg-white/50 dark:bg-white/5 backdrop-blur-xl p-2 md:p-4 shadow-2xl overflow-hidden aspect-[16/9] md:aspect-[21/9]">

                            {/* Inner Grid */}
                            <div className="absolute inset-0 bg-[linear-gradient(rgba(0,0,0,0.03)_1px,transparent_1px),linear-gradient(90deg,rgba(0,0,0,0.03)_1px,transparent_1px)] dark:bg-[linear-gradient(rgba(255,255,255,0.03)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.03)_1px,transparent_1px)] bg-[size:32px_32px] [mask-image:radial-gradient(ellipse_at_center,black_50%,transparent_100%)]" />

                            <div className="relative h-full w-full flex items-center justify-between px-4 md:px-12 gap-4 md:gap-12">

                                {/* Left Side: Chaos (Stack of icons) */}
                                <div className="flex-1 h-32 md:h-64 relative">
                                    {[
                                        { Icon: GmailIcon, top: '0%', left: '5%', delay: 0 },
                                        { Icon: SlackIcon, top: '55%', left: '0%', delay: 1 },
                                        { Icon: WhatsAppIcon, top: '10%', left: '50%', delay: 1.5 },
                                        { Icon: IMessageIcon, top: '40%', left: '75%', delay: 0.5 },
                                        { Icon: DiscordIcon, top: '25%', left: '20%', delay: 2 },
                                        { Icon: OutlookIcon, top: '70%', left: '35%', delay: 0.8 },
                                        { Icon: SignalIcon, top: '50%', left: '25%', delay: 1.2 },
                                        { Icon: TeamsIcon, top: '15%', left: '75%', delay: 0.3 },
                                        { Icon: LinkedInIcon, top: '75%', left: '60%', delay: 1.8 },
                                        { Icon: GoogleMessagesIcon, top: '35%', left: '45%', delay: 0.6 },
                                        { Icon: GoogleVoiceIcon, top: '65%', left: '70%', delay: 1.4 },
                                    ].map((item, i) => (
                                        <motion.div
                                            key={i}
                                            animate={{
                                                y: [0, -6, 0],
                                                opacity: [0.5, 1, 0.5]
                                            }}
                                            transition={{
                                                duration: 3,
                                                repeat: Infinity,
                                                delay: item.delay,
                                                ease: "easeInOut"
                                            }}
                                            className="absolute p-1.5 md:p-2 rounded-lg bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700 shadow-md"
                                            style={{ top: item.top, left: item.left }}
                                        >
                                            <item.Icon size={20} className="md:w-6 md:h-6" />
                                        </motion.div>
                                    ))}
                                    <div className="text-center text-xs md:text-sm text-slate-500 font-mono uppercase tracking-wider mt-4">
                                        11 Platforms
                                    </div>
                                </div>

                                {/* Center: The Processor (Brain) */}
                                <div className="relative z-10">
                                    <div className="w-16 h-16 md:w-24 md:h-24 rounded-full bg-white dark:bg-slate-900 border border-teal-500/50 flex items-center justify-center shadow-[0_0_40px_rgba(20,184,166,0.2)] dark:shadow-[0_0_40px_rgba(20,184,166,0.3)]">
                                        <CuteBrainIcon className="w-8 h-8 md:w-12 md:h-12 text-teal-600 dark:text-teal-400 animate-pulse" />
                                    </div>
                                    {/* Connection Lines */}
                                    <div className="absolute top-1/2 left-0 w-full h-0.5 bg-gradient-to-r from-transparent via-teal-500/50 to-transparent -z-10" />
                                </div>

                                {/* Right Side: Order (Clean List) */}
                                <div className="flex-1 h-32 md:h-64 flex flex-col justify-center gap-3 relative">
                                    {[1, 2, 3].map((_, i) => (
                                        <motion.div
                                            key={i}
                                            initial={{ opacity: 0, x: -20 }}
                                            animate={{ opacity: 1, x: 0 }}
                                            transition={{ delay: 0.8 + (i * 0.2) }}
                                            className="flex items-center gap-3 p-3 rounded-lg bg-white/50 dark:bg-slate-900/50 border border-teal-500/20 shadow-sm"
                                        >
                                            <div className="w-2 h-2 rounded-full bg-teal-500" />
                                            <div className="h-2 w-24 bg-slate-200 dark:bg-slate-800 rounded-full" />
                                            <div className="h-2 w-12 bg-slate-200 dark:bg-slate-800 rounded-full opacity-50" />
                                        </motion.div>
                                    ))}
                                    <div className="text-center text-xs md:text-sm text-slate-500 font-mono uppercase tracking-wider mt-4">
                                        Your Rules
                                    </div>
                                </div>

                            </div>
                        </div>

                        {/* Reflection Effect */}
                        <div className="absolute -bottom-4 left-4 right-4 h-full bg-gradient-to-t from-transparent to-teal-500/5 blur-2xl -z-10 opacity-30 transform scale-y-[-0.2]" />
                    </motion.div>

                </div>
            </div>
        </section>
    );
}
