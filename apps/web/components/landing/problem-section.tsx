'use client';

import { motion } from 'framer-motion';

export function ProblemSection() {
    return (
        <section className="py-20 px-4 bg-white dark:bg-slate-950 relative overflow-hidden transition-colors duration-300">
            <div className="max-w-4xl mx-auto relative z-10">
                {/* Header - punchy, minimal */}
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    className="text-center mb-12"
                >
                    <h2 className="text-3xl md:text-4xl font-bold text-slate-900 dark:text-white">
                        Same person. <span className="text-red-500">Five apps.</span>
                    </h2>
                </motion.div>

                {/* Visual: Split screen metaphor - let the visual tell the story */}
                <motion.div
                    initial={{ opacity: 0, scale: 0.95 }}
                    whileInView={{ opacity: 1, scale: 1 }}
                    viewport={{ once: true }}
                    className="grid grid-cols-2 md:grid-cols-5 gap-3"
                >
                    {[
                        { platform: 'Slack', handle: '@alex.chen', context: '"Project update?"', color: 'border-purple-500/30 bg-purple-500/5' },
                        { platform: 'Gmail', handle: 'alex@company.com', context: '"Report by Friday"', color: 'border-red-500/30 bg-red-500/5' },
                        { platform: 'Discord', handle: 'alex_chen', context: '"Meeting notes?"', color: 'border-indigo-500/30 bg-indigo-500/5' },
                        { platform: 'WhatsApp', handle: 'Alex C.', context: '"Quick question..."', color: 'border-green-500/30 bg-green-500/5' },
                        { platform: 'iMessage', handle: 'Alex Chen', context: '"Running late"', color: 'border-blue-500/30 bg-blue-500/5' },
                    ].map((item, i) => (
                        <motion.div
                            key={item.platform}
                            initial={{ opacity: 0, y: 20 }}
                            whileInView={{ opacity: 1, y: 0 }}
                            viewport={{ once: true }}
                            transition={{ delay: 0.1 + i * 0.1 }}
                            className={`p-6 rounded-2xl border ${item.color}`}
                        >
                            <div className="text-xs font-medium text-slate-500 uppercase tracking-wider mb-2">
                                {item.platform}
                            </div>
                            <div className="text-lg font-semibold text-slate-900 dark:text-white mb-1 truncate">
                                {item.handle}
                            </div>
                            <div className="text-sm text-slate-500 italic">
                                {item.context}
                            </div>
                        </motion.div>
                    ))}
                </motion.div>

                <motion.p
                    initial={{ opacity: 0 }}
                    whileInView={{ opacity: 1 }}
                    viewport={{ once: true }}
                    transition={{ delay: 0.4 }}
                    className="text-center mt-6 text-sm text-slate-500 font-mono"
                >
                    One relationship. Fragmented context. Missed commitments.
                </motion.p>
            </div>
        </section>
    );
}
