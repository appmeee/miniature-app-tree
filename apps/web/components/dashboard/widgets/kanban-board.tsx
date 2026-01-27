'use client'

import { motion, AnimatePresence } from 'framer-motion'
import { UnifiedMessage } from '@/stores/inbox-store'
import { CuteMoreHorizontalIcon, CutePlusIcon, CuteCopyIcon, CuteChevronUpIcon } from '@/components/icons/cute-icons'
import { useState, useRef, useEffect, useMemo, useCallback } from 'react'
import { cn } from '@/lib/utils'

// Simple Kanban Props
export interface KanbanData {
    columns: {
        id: string;
        title: string;
        messageIds: string[];
    }[];
    messages: UnifiedMessage[];
}

interface ColumnMenuProps {
    isOpen: boolean;
    columnId: string;
    messageIds: string[];
    onAction: (columnId: string, action: 'close' | 'collapse' | 'copyIds', messageIds?: string[]) => void;
    columnTitle: string;
}

function ColumnMenu({ isOpen, columnId, messageIds, onAction, columnTitle }: ColumnMenuProps) {
    const menuRef = useRef<HTMLDivElement>(null)

    const handleClose = useCallback(() => {
        onAction(columnId, 'close')
    }, [columnId, onAction])

    const handleCollapse = useCallback(() => {
        onAction(columnId, 'collapse')
    }, [columnId, onAction])

    const handleCopyIds = useCallback(() => {
        onAction(columnId, 'copyIds', messageIds)
    }, [columnId, messageIds, onAction])

    useEffect(() => {
        function handleClickOutside(event: MouseEvent) {
            if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
                handleClose()
            }
        }
        if (isOpen) {
            document.addEventListener('mousedown', handleClickOutside)
        }
        return () => document.removeEventListener('mousedown', handleClickOutside)
    }, [isOpen, handleClose])

    if (!isOpen) return null

    return (
        <motion.div
            ref={menuRef}
            initial={{ opacity: 0, scale: 0.95, y: -5 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: -5 }}
            className="absolute right-0 top-full mt-1 z-50 bg-popover border border-border rounded-lg shadow-xl py-1 min-w-[160px]"
        >
            <button
                onClick={handleCollapse}
                className="w-full px-3 py-2 text-left text-sm text-popover-foreground hover:bg-accent hover:text-accent-foreground flex items-center gap-2 transition-colors"
            >
                <CuteChevronUpIcon className="h-4 w-4" />
                Collapse Column
            </button>
            <button
                onClick={handleCopyIds}
                className="w-full px-3 py-2 text-left text-sm text-popover-foreground hover:bg-accent hover:text-accent-foreground flex items-center gap-2 transition-colors"
            >
                <CuteCopyIcon className="h-4 w-4" />
                Copy Message IDs
            </button>
        </motion.div>
    )
}

export function KanbanBoard({ data }: { data: KanbanData }) {
    const [collapsedColumns, setCollapsedColumns] = useState<Set<string>>(new Set())
    const [openMenu, setOpenMenu] = useState<string | null>(null)
    const [toast, setToast] = useState<string | null>(null)

    // Build O(1) lookup map for messages - prevents O(n²) when rendering columns
    // Was: getMessage called in .map() = O(columns * messageIds * messages)
    // Now: O(messages) to build map, O(1) per lookup
    const messageMap = useMemo(() => {
        const map = new Map<string, UnifiedMessage>()
        for (const msg of data.messages) {
            map.set(msg.id, msg)
        }
        return map
    }, [data.messages])

    // Helper to find message object by ID - O(1) lookup
    const getMessage = (id: string) => messageMap.get(id)

    const handleAddItem = () => {
        setToast('This is a read-only generated dashboard')
        setTimeout(() => setToast(null), 2000)
    }

    // Memoized handler for all menu actions - avoids inline arrow functions per column
    const handleMenuAction = useCallback((columnId: string, action: 'close' | 'collapse' | 'copyIds', messageIds?: string[]) => {
        if (action === 'close') {
            setOpenMenu(null)
        } else if (action === 'collapse') {
            setCollapsedColumns(prev => {
                const next = new Set(prev)
                if (next.has(columnId)) {
                    next.delete(columnId)
                } else {
                    next.add(columnId)
                }
                return next
            })
            setOpenMenu(null)
        } else if (action === 'copyIds' && messageIds) {
            navigator.clipboard.writeText(messageIds.join('\n'))
            setToast('Message IDs copied to clipboard')
            setOpenMenu(null)
            setTimeout(() => setToast(null), 2000)
        }
    }, [])

    return (
        <div className="relative flex gap-4 h-full overflow-x-auto pb-4">
            {/* Toast notification */}
            <AnimatePresence>
                {toast && (
                    <motion.div
                        initial={{ opacity: 0, y: -20 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -20 }}
                        className="fixed top-4 left-1/2 -translate-x-1/2 z-50 bg-popover text-popover-foreground px-4 py-2 rounded-lg shadow-lg border border-border text-sm"
                    >
                        {toast}
                    </motion.div>
                )}
            </AnimatePresence>

            {data.columns.map((col, colIndex) => {
                const isCollapsed = collapsedColumns.has(col.id)

                return (
                    <div
                        key={col.id}
                        className={cn(
                            'flex flex-col bg-card/50 rounded-xl border border-border h-full transition-all',
                            isCollapsed ? 'min-w-[60px] w-[60px]' : 'min-w-[300px]'
                        )}
                    >
                        <div className="p-4 border-b border-border flex items-center justify-between relative">
                            {isCollapsed ? (
                                <button
                                    onClick={() => handleMenuAction(col.id, 'collapse')}
                                    className="w-full flex flex-col items-center gap-2 text-muted-foreground hover:text-foreground transition-colors"
                                >
                                    <span className="text-xs font-medium writing-mode-vertical rotate-180" style={{ writingMode: 'vertical-rl' }}>
                                        {col.title}
                                    </span>
                                    <span className="text-xs bg-muted px-1.5 py-0.5 rounded-full">
                                        {col.messageIds.length}
                                    </span>
                                </button>
                            ) : (
                                <>
                                    <div className="flex items-center gap-2">
                                        <h3 className="font-semibold text-foreground">{col.title}</h3>
                                        <span className="text-xs bg-muted text-muted-foreground px-2 py-0.5 rounded-full">
                                            {col.messageIds.length}
                                        </span>
                                    </div>
                                    <button
                                        onClick={() => setOpenMenu(openMenu === col.id ? null : col.id)}
                                        className="text-muted-foreground hover:text-foreground transition-colors"
                                    >
                                        <CuteMoreHorizontalIcon className="h-4 w-4" />
                                    </button>
                                    <AnimatePresence>
                                        <ColumnMenu
                                            isOpen={openMenu === col.id}
                                            columnId={col.id}
                                            messageIds={col.messageIds}
                                            onAction={handleMenuAction}
                                            columnTitle={col.title}
                                        />
                                    </AnimatePresence>
                                </>
                            )}
                        </div>

                        {!isCollapsed && (
                            <div className="flex-1 overflow-y-auto p-3 space-y-3 custom-scrollbar">
                                {col.messageIds.map((msgId, index) => {
                                    const msg = getMessage(msgId)
                                    if (!msg) return null

                                    return (
                                        <motion.div
                                            key={msgId}
                                            initial={{ opacity: 0, y: 10 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            transition={{ delay: index * 0.05 + colIndex * 0.1 }}
                                            className="bg-card rounded-lg p-3 shadow-sm border border-border hover:border-primary/50 cursor-grab transition-colors"
                                        >
                                            <div className="text-sm font-medium text-card-foreground mb-1 leading-snug">
                                                {msg.subject || msg.content.substring(0, 50)}
                                            </div>
                                            <div className="flex items-center justify-between mt-2">
                                                <div className="flex items-center gap-1">
                                                    <div className="w-5 h-5 rounded-full bg-primary/10 flex items-center justify-center text-[10px] text-primary font-medium">
                                                        {msg.from.name.charAt(0)}
                                                    </div>
                                                    <span className="text-xs text-muted-foreground truncate max-w-[100px]">
                                                        {msg.from.name}
                                                    </span>
                                                </div>
                                                {msg.priority <= 2 && (
                                                    <div className="w-2 h-2 rounded-full bg-destructive" title="High Priority" />
                                                )}
                                            </div>
                                        </motion.div>
                                    )
                                })}
                                <button
                                    onClick={handleAddItem}
                                    className="w-full py-2 flex items-center justify-center text-sm text-muted-foreground hover:text-foreground hover:bg-muted/50 rounded-lg border border-dashed border-border hover:border-primary/30 transition-all"
                                >
                                    <CutePlusIcon className="h-4 w-4 mr-1" />
                                    Add Item
                                </button>
                            </div>
                        )}
                    </div>
                )
            })}
        </div>
    )
}
