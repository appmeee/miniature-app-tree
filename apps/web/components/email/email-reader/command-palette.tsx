"use client"

/**
 * Email Reader Command Palette
 *
 * Spotlight-style command interface for quick actions.
 */

import { motion } from 'framer-motion'
import {
  CuteReplyIcon,
  CuteReplyAllIcon,
  CuteForwardIcon,
  CuteArchiveIcon,
  CuteMailOpenIcon,
  CuteTagIcon,
} from '@/components/icons/cute-icons-content'
import { CuteTrashIcon } from '@/components/icons/cute-icons-core'
import { CuteStarIcon } from '@/components/icons/cute-icons-status'

interface CommandPaletteProps {
  onClose: () => void
}

export function CommandPalette({ onClose }: CommandPaletteProps) {
  const commands = [
    { key: 'r', label: 'Reply', icon: <CuteReplyIcon className="w-4 h-4" /> },
    { key: 'a', label: 'Reply All', icon: <CuteReplyAllIcon className="w-4 h-4" /> },
    { key: 'f', label: 'Forward', icon: <CuteForwardIcon className="w-4 h-4" /> },
    { key: 'e', label: 'Archive', icon: <CuteArchiveIcon className="w-4 h-4" /> },
    { key: 's', label: 'Star', icon: <CuteStarIcon className="w-4 h-4" /> },
    { key: 'd', label: 'Delete', icon: <CuteTrashIcon className="w-4 h-4" /> },
    { key: 'm', label: 'Mark unread', icon: <CuteMailOpenIcon className="w-4 h-4" /> },
    { key: 'l', label: 'Add label', icon: <CuteTagIcon className="w-4 h-4" /> },
  ]

  return (
    <>
      {/* Backdrop */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="absolute inset-0 bg-black/60 backdrop-blur-sm z-50"
      />

      {/* Palette */}
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: -20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: -20 }}
        transition={{ duration: 0.15 }}
        className="absolute top-1/4 left-1/2 -translate-x-1/2 w-full max-w-md z-50"
      >
        <div className="bg-[#1a1a1c] border border-white/10 rounded-xl shadow-2xl overflow-hidden">
          {/* Search input */}
          <div className="px-4 py-3 border-b border-white/5">
            <input
              type="text"
              placeholder="Type a command..."
              autoFocus
              className="w-full bg-transparent text-white placeholder:text-white/30 outline-none text-sm"
            />
          </div>

          {/* Commands */}
          <div className="py-2 max-h-64 overflow-y-auto">
            {commands.map((cmd) => (
              <button
                key={cmd.key}
                className="w-full px-4 py-2.5 flex items-center gap-3 hover:bg-white/5 transition-colors text-white/50 hover:text-white/80"
              >
                <span className="w-5 flex justify-center">{cmd.icon}</span>
                <span className="text-sm flex-1 text-left">{cmd.label}</span>
                <kbd className="px-1.5 py-0.5 rounded bg-white/10 text-white/40 font-mono text-[10px]">
                  {cmd.key}
                </kbd>
              </button>
            ))}
          </div>

          {/* Footer */}
          <div className="px-4 py-2 border-t border-white/5 flex items-center justify-between text-[10px] text-white/30">
            <span>/ to toggle</span>
            <span>Esc to close</span>
          </div>
        </div>
      </motion.div>
    </>
  )
}
