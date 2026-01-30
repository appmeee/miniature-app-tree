'use client';

import { motion } from 'framer-motion';

export function PositioningSection() {
    return (
        <section className="py-16 px-4 bg-slate-50 dark:bg-slate-900/50 relative overflow-hidden transition-colors duration-300">
            <div className="max-w-4xl mx-auto text-center">
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                >
                    <p className="text-2xl md:text-3xl font-bold text-slate-900 dark:text-white">
                        Not a dumb inbox. Not a reckless agent.
                    </p>
                </motion.div>
            </div>
        </section>
    );
}
