"use client"

/**
 * Compose Email Modal
 *
 * Full-featured email composition with:
 * - Template picker integration
 * - Signature selector
 * - Rich formatting support
 * - Keyboard shortcuts (Cmd+Enter to send, Esc to close)
 *
 * Security: All HTML content is sanitized with DOMPurify before rendering.
 */

import { useState, useEffect, useRef, useCallback } from 'react'
import { createPortal } from 'react-dom'
import { motion } from 'framer-motion'
import DOMPurify from 'dompurify'
import { cn } from '@/lib/utils'
import { CuteFileTextIcon } from '@/components/icons'
import { CutePencilIcon } from '@/components/icons/cute-icons-core'
import type { SendNewEmailParams } from './types'

// ═══════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════

interface Signature {
  id: string
  name: string
  content: string
  isDefault: boolean
}

interface ComposeEmailModalProps {
  onClose: () => void
  onSend: (params: SendNewEmailParams) => Promise<{ success: boolean; error?: string }>
}

// ═══════════════════════════════════════════════════════════════════════════
// SIGNATURE SELECTOR COMPONENT
// ═══════════════════════════════════════════════════════════════════════════

interface SignatureSelectorProps {
  selectedId: string | null
  onSelect: (signature: Signature | null) => void
}

function SignatureSelector({ selectedId, onSelect }: SignatureSelectorProps) {
  const [signatures, setSignatures] = useState<Signature[]>([])
  const [isOpen, setIsOpen] = useState(false)
  const [isLoading, setIsLoading] = useState(false)

  // Fetch signatures on mount
  useEffect(() => {
    async function fetchSignatures() {
      setIsLoading(true)
      try {
        const response = await fetch('/api/settings/signatures')
        if (response.ok) {
          const data = await response.json()
          setSignatures(data.signatures || [])
          // Auto-select default signature if none selected
          if (!selectedId) {
            const defaultSig = data.signatures?.find((s: Signature) => s.isDefault)
            if (defaultSig) {
              onSelect(defaultSig)
            }
          }
        }
      } catch (error) {
        console.error('Failed to fetch signatures:', error)
      } finally {
        setIsLoading(false)
      }
    }
    fetchSignatures()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const selectedSignature = signatures.find(s => s.id === selectedId)

  if (signatures.length === 0 && !isLoading) {
    return null // Don't show if no signatures configured
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm text-gray-600 dark:text-white/50 hover:bg-gray-100 dark:hover:bg-white/5 transition-colors"
      >
        <CutePencilIcon className="w-4 h-4" />
        <span>{selectedSignature ? selectedSignature.name : 'Signature'}</span>
        <svg className={cn("w-3 h-3 transition-transform", isOpen && "rotate-180")} fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {isOpen && (
        <>
          <div
            className="fixed inset-0 z-10"
            onClick={() => setIsOpen(false)}
          />
          <div className="absolute bottom-full left-0 mb-1 w-48 py-1 bg-white dark:bg-[#1a1a1c] border border-gray-200 dark:border-white/10 rounded-lg shadow-lg z-20">
            <button
              onClick={() => {
                onSelect(null)
                setIsOpen(false)
              }}
              className={cn(
                "w-full px-3 py-2 text-left text-sm hover:bg-gray-50 dark:hover:bg-white/5 transition-colors",
                !selectedId && "bg-gray-50 dark:bg-white/5"
              )}
            >
              No signature
            </button>
            {signatures.map(sig => (
              <button
                key={sig.id}
                onClick={() => {
                  onSelect(sig)
                  setIsOpen(false)
                }}
                className={cn(
                  "w-full px-3 py-2 text-left text-sm hover:bg-gray-50 dark:hover:bg-white/5 transition-colors flex items-center justify-between",
                  selectedId === sig.id && "bg-gray-50 dark:bg-white/5"
                )}
              >
                <span>{sig.name}</span>
                {sig.isDefault && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-teal-500/10 text-teal-500">
                    Default
                  </span>
                )}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  )
}

// ═══════════════════════════════════════════════════════════════════════════
// TEMPLATE PICKER TRIGGER
// ═══════════════════════════════════════════════════════════════════════════

interface TemplatePickerTriggerProps {
  onSelect: (subject: string, body: string) => void
}

function TemplatePickerTrigger({ onSelect }: TemplatePickerTriggerProps) {
  const [isOpen, setIsOpen] = useState(false)

  const handleOpenPicker = useCallback(async () => {
    // Preload the template picker module
    await import('@/components/compose/template-picker')
    setIsOpen(true)
  }, [])

  return (
    <>
      <button
        type="button"
        onClick={handleOpenPicker}
        className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm text-gray-600 dark:text-white/50 hover:bg-gray-100 dark:hover:bg-white/5 transition-colors"
        title="Use template"
      >
        <CuteFileTextIcon className="w-4 h-4" />
        <span className="hidden sm:inline">Templates</span>
      </button>

      {/* Lazy-load the template picker dialog */}
      {isOpen && (
        <TemplatePickerDialog
          open={isOpen}
          onOpenChange={setIsOpen}
          onSelect={onSelect}
        />
      )}
    </>
  )
}

// Separate component for the dialog to enable code splitting
function TemplatePickerDialog({
  open,
  onOpenChange,
  onSelect,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSelect: (subject: string, body: string) => void
}) {
  const [Component, setComponent] = useState<React.ComponentType<{
    open: boolean
    onOpenChange: (open: boolean) => void
    onSelect: (subject: string, body: string) => void
  }> | null>(null)

  useEffect(() => {
    import('@/components/compose/template-picker').then(mod => {
      setComponent(() => mod.TemplatePicker)
    })
  }, [])

  if (!Component) return null

  return (
    <Component
      open={open}
      onOpenChange={onOpenChange}
      onSelect={(subject, body) => {
        onSelect(subject, body)
        onOpenChange(false)
      }}
    />
  )
}

// ═══════════════════════════════════════════════════════════════════════════
// SANITIZED HTML RENDERER
// ═══════════════════════════════════════════════════════════════════════════

function SanitizedHtml({ html, className }: { html: string; className?: string }) {
  // Sanitize HTML content with DOMPurify to prevent XSS attacks
  const sanitizedHtml = DOMPurify.sanitize(html, {
    ALLOWED_TAGS: ['p', 'br', 'strong', 'em', 'a', 'span', 'div'],
    ALLOWED_ATTR: ['href', 'target', 'style'],
  })

  return (
    <div
      className={className}
      dangerouslySetInnerHTML={{ __html: sanitizedHtml }}
    />
  )
}

// ═══════════════════════════════════════════════════════════════════════════
// MAIN COMPOSE MODAL COMPONENT
// ═══════════════════════════════════════════════════════════════════════════

export function ComposeEmailModal({ onClose, onSend }: ComposeEmailModalProps) {
  const [to, setTo] = useState('')
  const [cc, setCc] = useState('')
  const [bcc, setBcc] = useState('')
  const [showCcBcc, setShowCcBcc] = useState(false)
  const [subject, setSubject] = useState('')
  const [body, setBody] = useState('')
  const [selectedSignature, setSelectedSignature] = useState<Signature | null>(null)
  const [isSending, setIsSending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const toInputRef = useRef<HTMLInputElement>(null)

  // Auto-focus the To field on mount
  useEffect(() => {
    setTimeout(() => toInputRef.current?.focus(), 50)
  }, [])

  // Handle template selection
  const handleTemplateSelect = useCallback((templateSubject: string, templateBody: string) => {
    setSubject(templateSubject)
    setBody(templateBody)
  }, [])

  // Compose final body with signature
  const getBodyWithSignature = useCallback(() => {
    if (!selectedSignature) return body.trim()

    // Add signature with separator
    return `${body.trim()}\n\n--\n${selectedSignature.content}`
  }, [body, selectedSignature])

  const handleSend = async () => {
    if (!to.trim() || !subject.trim() || !body.trim() || isSending) return

    setError(null)
    setIsSending(true)

    try {
      const result = await onSend({
        to: to.trim(),
        cc: cc.trim() || undefined,
        bcc: bcc.trim() || undefined,
        subject: subject.trim(),
        body: getBodyWithSignature(),
        platform: 'gmail', // Default to Gmail for now
        signatureId: selectedSignature?.id,
      })

      if (result.success) {
        onClose()
      } else {
        setError(result.error || 'Failed to send email')
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send email')
    } finally {
      setIsSending(false)
    }
  }

  // Handle keyboard shortcuts
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault()
      onClose()
    } else if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
      e.preventDefault()
      handleSend()
    }
  }

  return createPortal(
    <>
      {/* Backdrop */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[9999]"
      />

      {/* Modal Container */}
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        transition={{ duration: 0.2, ease: 'easeOut' }}
        className="fixed inset-0 z-[9999] flex items-center justify-center p-4 pointer-events-none"
        onKeyDown={handleKeyDown}
      >
        <div className="w-full max-w-2xl pointer-events-auto">
          <div className="bg-white dark:bg-[#1a1a1c] border border-gray-200 dark:border-white/10 rounded-xl shadow-2xl overflow-hidden">
            {/* Header */}
            <div className="px-6 py-4 border-b border-gray-200 dark:border-white/5 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white">New Message</h2>
              <button
                onClick={onClose}
                className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-white/5 text-gray-500 dark:text-white/40 transition-colors"
              >
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Form */}
            <div className="p-6 space-y-4">
              {/* To field */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-medium text-gray-500 dark:text-white/40 font-mono uppercase tracking-wider">
                    To
                  </label>
                  {!showCcBcc && (
                    <button
                      type="button"
                      onClick={() => setShowCcBcc(true)}
                      className="text-xs text-teal-600 dark:text-teal-400 hover:text-teal-700 dark:hover:text-teal-300 transition-colors"
                    >
                      Cc/Bcc
                    </button>
                  )}
                </div>
                <input
                  ref={toInputRef}
                  type="email"
                  value={to}
                  onChange={(e) => setTo(e.target.value)}
                  placeholder="recipient@example.com"
                  className="w-full px-4 py-2.5 rounded-lg border border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-white/[0.02] text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-white/30 outline-none focus:border-teal-500 dark:focus:border-teal-500/50 focus:ring-1 focus:ring-teal-500/20 transition-colors"
                />
              </div>

              {/* CC/BCC fields - collapsible */}
              {showCcBcc && (
                <>
                  <div>
                    <label className="block text-xs font-medium text-gray-500 dark:text-white/40 mb-1.5 font-mono uppercase tracking-wider">
                      Cc
                    </label>
                    <input
                      type="email"
                      value={cc}
                      onChange={(e) => setCc(e.target.value)}
                      placeholder="cc@example.com"
                      className="w-full px-4 py-2.5 rounded-lg border border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-white/[0.02] text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-white/30 outline-none focus:border-teal-500 dark:focus:border-teal-500/50 focus:ring-1 focus:ring-teal-500/20 transition-colors"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-500 dark:text-white/40 mb-1.5 font-mono uppercase tracking-wider">
                      Bcc
                    </label>
                    <input
                      type="email"
                      value={bcc}
                      onChange={(e) => setBcc(e.target.value)}
                      placeholder="bcc@example.com"
                      className="w-full px-4 py-2.5 rounded-lg border border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-white/[0.02] text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-white/30 outline-none focus:border-teal-500 dark:focus:border-teal-500/50 focus:ring-1 focus:ring-teal-500/20 transition-colors"
                    />
                  </div>
                </>
              )}

              {/* Subject field */}
              <div>
                <label className="block text-xs font-medium text-gray-500 dark:text-white/40 mb-1.5 font-mono uppercase tracking-wider">
                  Subject
                </label>
                <input
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="What's this about?"
                  className="w-full px-4 py-2.5 rounded-lg border border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-white/[0.02] text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-white/30 outline-none focus:border-teal-500 dark:focus:border-teal-500/50 focus:ring-1 focus:ring-teal-500/20 transition-colors"
                />
              </div>

              {/* Body field */}
              <div>
                <label className="block text-xs font-medium text-gray-500 dark:text-white/40 mb-1.5 font-mono uppercase tracking-wider">
                  Message
                </label>
                <textarea
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  placeholder="Write your message..."
                  rows={8}
                  className="w-full px-4 py-3 rounded-lg border border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-white/[0.02] text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-white/30 outline-none focus:border-teal-500 dark:focus:border-teal-500/50 focus:ring-1 focus:ring-teal-500/20 transition-colors resize-none leading-relaxed"
                  style={{ fontFamily: "'IBM Plex Serif', Georgia, serif" }}
                />
              </div>

              {/* Signature preview (if selected) */}
              {selectedSignature && (
                <div className="p-3 rounded-lg bg-gray-50 dark:bg-white/[0.02] border border-gray-200 dark:border-white/10">
                  <div className="text-[10px] font-mono uppercase tracking-wider text-gray-400 dark:text-white/30 mb-2">
                    Signature Preview
                  </div>
                  <SanitizedHtml
                    html={selectedSignature.content}
                    className="text-sm text-gray-600 dark:text-white/50"
                  />
                </div>
              )}

              {/* Error message */}
              {error && (
                <div className="px-4 py-3 rounded-lg bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/20 text-red-600 dark:text-red-400 text-sm">
                  {error}
                </div>
              )}
            </div>

            {/* Footer with template/signature pickers */}
            <div className="px-6 py-4 border-t border-gray-200 dark:border-white/5 flex items-center justify-between">
              <div className="flex items-center gap-2">
                {/* Template picker */}
                <TemplatePickerTrigger onSelect={handleTemplateSelect} />

                {/* Signature selector */}
                <SignatureSelector
                  selectedId={selectedSignature?.id || null}
                  onSelect={setSelectedSignature}
                />

                <div className="flex items-center gap-2 text-xs text-gray-400 dark:text-white/30 ml-2">
                  <kbd className="px-1.5 py-0.5 rounded bg-gray-100 dark:bg-white/10 text-gray-500 dark:text-white/40 font-mono">
                    ⌘ Enter
                  </kbd>
                  <span>to send</span>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <button
                  onClick={onClose}
                  disabled={isSending}
                  className="px-4 py-2 text-sm text-gray-600 dark:text-white/50 hover:text-gray-800 dark:hover:text-white/70 transition-colors disabled:opacity-50"
                >
                  Discard
                </button>
                <button
                  onClick={handleSend}
                  disabled={isSending || !to.trim() || !subject.trim() || !body.trim()}
                  className={cn(
                    "px-5 py-2 rounded-lg text-white text-sm font-medium transition-colors",
                    isSending || !to.trim() || !subject.trim() || !body.trim()
                      ? "bg-teal-500/50 cursor-not-allowed"
                      : "bg-teal-500 hover:bg-teal-400"
                  )}
                >
                  {isSending ? (
                    <span className="flex items-center gap-2">
                      <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                      </svg>
                      Sending...
                    </span>
                  ) : (
                    'Send'
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      </motion.div>
    </>,
    document.body
  )
}
