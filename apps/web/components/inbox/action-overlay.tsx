'use client'

import React from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useInboxStore } from '@/stores/inbox-store'
import {
  CuteCheckIcon,
  CuteXIcon,
  CuteCalendarIcon,
  CuteUserIcon,
  CuteMessageIcon,
} from '@/components/icons/cute-icons'
import { Button } from '@/components/ui/button'
import { GmailIcon, SlackIcon, DiscordIcon, WhatsAppIcon } from '@/components/icons/channel-icons'
import { useTranslation } from '@/lib/i18n'

const PlatformIcons: Record<string, React.ComponentType<{ className?: string }>> = {
    gmail: GmailIcon,
    slack: SlackIcon,
    discord: DiscordIcon,
    whatsapp: WhatsAppIcon,
    default: CuteMessageIcon,
}

export function ActionOverlay() {
    const { t } = useTranslation()
    const { isActionMode, actionItems, setActionMode } = useInboxStore()

    if (!isActionMode) return null

    return (
        <AnimatePresence>
            <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="absolute inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-8"
            >
                <div className="w-full max-w-5xl h-full flex flex-col">
                    <div className="flex items-center justify-between mb-8">
                        <div>
                            <h2 className="text-3xl font-bold text-white mb-2 flex items-center gap-3">
                                <span className="bg-teal-500/20 text-teal-400 p-2 rounded-lg">
                                    <CuteCheckIcon className="h-6 w-6" />
                                </span>
                                {t('inbox.actionOverlay.title')}
                            </h2>
                            <p className="text-gray-400 max-w-xl">
                                {t('inbox.actionOverlay.description', { count: actionItems.length })}
                            </p>
                        </div>
                        <Button
                            variant="ghost"
                            onClick={() => setActionMode(false)}
                            aria-label={t('common.close')}
                            className="text-gray-400 hover:text-white hover:bg-white/10 rounded-full h-12 w-12 p-0"
                        >
                            <CuteXIcon className="h-6 w-6" />
                        </Button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 overflow-y-auto pb-8 pr-2 custom-scrollbar">
                        {actionItems.map((item, index) => {
                            const PlatformIcon = PlatformIcons[item.platform?.toLowerCase() || 'default'] || PlatformIcons.default

                            return (
                                <motion.div
                                    key={index}
                                    initial={{ opacity: 0, y: 20 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ delay: index * 0.05 }}
                                    className="bg-gray-900 border border-gray-800 rounded-2xl p-6 flex flex-col shadow-2xl hover:border-gray-700 transition-colors group"
                                >
                                    <div className="flex items-start justify-between mb-4">
                                        <div className="p-2 bg-gray-800 rounded-lg text-gray-400 group-hover:text-white transition-colors">
                                            <PlatformIcon className="h-5 w-5" />
                                        </div>
                                        {item.deadline && (
                                            <span className="text-xs font-medium text-orange-400 bg-orange-400/10 px-2 py-1 rounded-full border border-orange-400/20 flex items-center gap-1">
                                                <CuteCalendarIcon className="h-3 w-3" />
                                                {t('inbox.actionOverlay.due', { deadline: item.deadline })}
                                            </span>
                                        )}
                                    </div>

                                    <div className="flex-1 mb-6">
                                        <h3 className="text-lg font-semibold text-gray-100 mb-2 leading-relaxed">
                                            {item.task}
                                        </h3>
                                        <p className="text-sm text-gray-500 line-clamp-2 italic">
                                            "{item.source}"
                                        </p>
                                    </div>

                                    {item.assignee && (
                                        <div className="flex items-center gap-2 text-sm text-gray-400 mb-6 bg-gray-800/50 p-2 rounded-lg">
                                            <CuteUserIcon className="h-4 w-4 text-teal-500" />
                                            <span>{t('inbox.actionOverlay.assignee', { name: item.assignee })}</span>
                                        </div>
                                    )}

                                    <div className="flex items-center gap-3 pt-4 border-t border-gray-800/50 mt-auto">
                                        <Button
                                            className="flex-1 bg-teal-600 hover:bg-teal-500 text-white font-medium"
                                        >
                                            {t('inbox.actionOverlay.accept')}
                                        </Button>
                                        <Button
                                            variant="outline"
                                            className="px-3 border-gray-700 text-gray-400 hover:text-white hover:bg-gray-800"
                                        >
                                            {t('inbox.actionOverlay.dismiss')}
                                        </Button>
                                    </div>
                                </motion.div>
                            )
                        })}
                    </div>
                </div>
            </motion.div>
        </AnimatePresence>
    )
}
