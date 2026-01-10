'use client'

import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useInboxStore } from '@/stores/inbox-store'
import { CuteXIcon, CuteLayoutDashboardIcon, CuteSparklesIcon } from '@/components/icons/cute-icons'
import { Button } from '@/components/ui/button'
import { KanbanBoard } from './widgets/kanban-board'
import { MetricGrid } from './widgets/metric-grid'
import { cn } from '@/lib/utils'

export function GenerativeDashboard() {
    const { isDashboardOpen, dashboardConfig, setDashboardOpen } = useInboxStore()
    const [toast, setToast] = useState<string | null>(null)

    const handleEditLayout = () => {
        setToast('Layout editing coming soon')
        setTimeout(() => setToast(null), 2000)
    }

    if (!isDashboardOpen || !dashboardConfig) return null

    return (
        <AnimatePresence>
            {/* Toast notification */}
            {toast && (
                <motion.div
                    initial={{ opacity: 0, y: -20 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -20 }}
                    className="fixed top-4 left-1/2 -translate-x-1/2 z-[60] bg-gray-800 text-gray-200 px-4 py-2 rounded-lg shadow-lg border border-gray-700 text-sm"
                >
                    {toast}
                </motion.div>
            )}
            <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className={cn(
                    "fixed inset-0 z-50 bg-black/90 backdrop-blur-xl flex flex-col overflow-hidden",
                    // Future proofing: Add conditional classes here based on config
                    dashboardConfig.type === 'metrics' && "bg-gray-950/95"
                )}
            >
                {/* Header */}
                <div className="flex-shrink-0 h-16 border-b border-gray-800 flex items-center justify-between px-6 bg-gray-950/50">
                    <div className="flex items-center gap-3">
                        <div className="bg-purple-500/20 p-2 rounded-lg">
                            <CuteSparklesIcon className="h-5 w-5 text-purple-400" />
                        </div>
                        <div>
                            <h2 className="text-lg font-semibold text-white flex items-center gap-2">
                                {dashboardConfig.title}
                                <span className="text-xs bg-gray-800 text-gray-400 px-2 py-0.5 rounded border border-gray-700 font-mono uppercase">
                                    GENERATED
                                </span>
                            </h2>
                            <p className="text-xs text-gray-400">
                                {dashboardConfig.description}
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-2">
                        <Button variant="ghost" className="text-gray-400 hover:text-white" onClick={handleEditLayout}>
                            <CuteLayoutDashboardIcon className="h-4 w-4 mr-2" />
                            Edit Layout
                        </Button>
                        <div className="h-4 w-px bg-gray-800 mx-2" />
                        <Button
                            variant="ghost"
                            onClick={() => setDashboardOpen(false)}
                            className="text-gray-400 hover:text-white"
                        >
                            <CuteXIcon className="h-5 w-5" />
                        </Button>
                    </div>
                </div>

                {/* Content */}
                <div className="flex-1 overflow-hidden p-6 bg-gradient-to-br from-gray-950 to-gray-900">
                    <motion.div
                        initial={{ opacity: 0, scale: 0.98 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ delay: 0.1 }}
                        className="h-full"
                    >
                        {dashboardConfig.type === 'kanban' && <KanbanBoard data={dashboardConfig.data} />}
                        {dashboardConfig.type === 'metrics' && <MetricGrid data={dashboardConfig.data} />}

                        {!['kanban', 'metrics'].includes(dashboardConfig.type) && (
                            <div className="h-full flex items-center justify-center text-gray-500">
                                Unknown Widget Type: {dashboardConfig.type}
                            </div>
                        )}
                    </motion.div>
                </div>
            </motion.div>
        </AnimatePresence>
    )
}
