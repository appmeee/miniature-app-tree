
import React from 'react'
import { motion } from 'framer-motion'
import { UnifiedMessage } from '@/stores/inbox-store'
import { MoreHorizontal, Plus } from 'lucide-react'

// Simple Kanban Props
export interface KanbanData {
    columns: {
        id: string;
        title: string;
        messageIds: string[];
    }[];
    messages: UnifiedMessage[];
}

export function KanbanBoard({ data }: { data: KanbanData }) {
    // Helper to find message object by ID
    const getMessage = (id: string) => data.messages.find(m => m.id === id)

    return (
        <div className="flex gap-4 h-full overflow-x-auto pb-4">
            {data.columns.map((col, colIndex) => (
                <div key={col.id} className="min-w-[300px] flex flex-col bg-gray-900/50 rounded-xl border border-gray-800 h-full">
                    <div className="p-4 border-b border-gray-800 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <h3 className="font-semibold text-gray-200">{col.title}</h3>
                            <span className="text-xs bg-gray-800 text-gray-400 px-2 py-0.5 rounded-full">
                                {col.messageIds.length}
                            </span>
                        </div>
                        <button className="text-gray-500 hover:text-white">
                            <MoreHorizontal className="h-4 w-4" />
                        </button>
                    </div>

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
                                    className="bg-gray-800 rounded-lg p-3 shadow-sm border border-gray-700 hover:border-gray-500 cursor-grab"
                                >
                                    <div className="text-sm font-medium text-gray-200 mb-1 leading-snug">
                                        {msg.subject || msg.content.substring(0, 50)}
                                    </div>
                                    <div className="flex items-center justify-between mt-2">
                                        <div className="flex items-center gap-1">
                                            <div className="w-5 h-5 rounded-full bg-teal-900/50 flex items-center justify-center text-[10px] text-teal-400 font-medium">
                                                {msg.from.name.charAt(0)}
                                            </div>
                                            <span className="text-xs text-gray-500 truncate max-w-[100px]">
                                                {msg.from.name}
                                            </span>
                                        </div>
                                        {msg.priority <= 2 && (
                                            <div className="w-2 h-2 rounded-full bg-red-500" title="High Priority" />
                                        )}
                                    </div>
                                </motion.div>
                            )
                        })}
                        <button className="w-full py-2 flex items-center justify-center text-sm text-gray-500 hover:text-gray-300 hover:bg-gray-800/50 rounded-lg border border-dashed border-gray-800 hover:border-gray-700 transition-all">
                            <Plus className="h-4 w-4 mr-1" />
                            Add Item
                        </button>
                    </div>
                </div>
            ))}
        </div>
    )
}
