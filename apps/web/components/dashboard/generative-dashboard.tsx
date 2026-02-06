'use client'

import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useInboxStore } from '@/stores/inbox-store'
import { CuteXIcon, CuteLayoutDashboardIcon, CuteSparklesIcon } from '@/components/icons/cute-icons'
import { Button } from '@/components/ui/button'
import { KanbanBoard } from './widgets/kanban-board'
import { MetricGrid } from './widgets/metric-grid'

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
                    className="fixed top-4 left-1/2 -translate-x-1/2 z-[60] bg-popover text-popover-foreground px-4 py-2 rounded-lg shadow-lg border border-border text-sm"
                >
                    {toast}
                </motion.div>
            )}
            <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 z-50 bg-background/95 backdrop-blur-xl flex flex-col overflow-hidden"
            >
                {/* Header */}
                <div className="flex-shrink-0 h-16 border-b border-border flex items-center justify-between px-6 bg-muted/30">
                    <div className="flex items-center gap-3">
                        <div className="bg-primary/10 p-2 rounded-lg">
                            <CuteSparklesIcon className="h-5 w-5 text-primary" />
                        </div>
                        <div>
                            <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
                                {dashboardConfig.title}
                                <span className="text-xs bg-muted text-muted-foreground px-2 py-0.5 rounded border border-border font-mono uppercase">
                                    GENERATED
                                </span>
                            </h2>
                            <p className="text-xs text-muted-foreground">
                                {dashboardConfig.description}
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-2">
                        <Button variant="ghost" className="text-muted-foreground hover:text-foreground" onClick={handleEditLayout}>
                            <CuteLayoutDashboardIcon className="h-4 w-4 mr-2" />
                            Edit Layout
                        </Button>
                        <div className="h-4 w-px bg-border mx-2" />
                        <Button
                            variant="ghost"
                            onClick={() => setDashboardOpen(false)}
                            className="text-muted-foreground hover:text-foreground"
                        >
                            <CuteXIcon className="h-5 w-5" />
                        </Button>
                    </div>
                </div>

                {/* Content */}
                <div className="flex-1 overflow-hidden p-6 bg-gradient-to-br from-background to-muted/20">
                    <motion.div
                        initial={{ opacity: 0, scale: 0.98 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ delay: 0.1 }}
                        className="h-full"
                    >
                        {dashboardConfig.type === 'kanban' && <KanbanBoard data={dashboardConfig.data} />}
                        {dashboardConfig.type === 'metrics' && <MetricGrid data={dashboardConfig.data} />}

                        {!['kanban', 'metrics'].includes(dashboardConfig.type) && (
                            <div className="h-full flex items-center justify-center text-muted-foreground">
                                Unknown Widget Type: {dashboardConfig.type}
                            </div>
                        )}
                    </motion.div>
                </div>
            </motion.div>
        </AnimatePresence>
    )
}
