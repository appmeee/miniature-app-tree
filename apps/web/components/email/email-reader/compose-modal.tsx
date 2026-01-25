"use client"

/**
 * Compose Email Modal
 *
 * Full-featured email composition with:
 * - Inline template picker (slides in from left)
 * - Signature selector
 * - Rich formatting support
 * - Keyboard shortcuts (Cmd+Enter to send, Esc to close)
 *
 * Security: All HTML content is sanitized with DOMPurify before rendering.
 */

import { useState, useEffect, useRef, useCallback, useMemo } from 'react'
import { createPortal } from 'react-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { format } from 'date-fns'
import DOMPurify from 'dompurify'
import { cn } from '@/lib/utils'
import { useTranslation } from '@/lib/i18n/context'
import {
  CuteFileTextIcon,
  CuteChevronLeftIcon,
  CuteClockIcon,
  CuteBellIcon,
  CuteCalendarIcon,
  CuteUsersIcon,
} from '@/components/icons'
import { CutePencilIcon } from '@/components/icons/cute-icons-core'
import { applyTemplate } from '@/lib/email/templates.shared'
import { SendLaterPicker } from '@/components/compose/send-later-picker'
import { SmartSendSuggestion } from '@/components/compose/smart-send-suggestion'
import { AutoReminderPicker } from '@/components/compose/auto-reminder-picker'
import { ShareAvailability } from '@/components/compose/share-availability'
import { InstantIntroDialog } from '@/components/compose/instant-intro-dialog'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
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

interface EmailTemplate {
  id: string
  name: string
  subject: string
  body: string
  variables: string[]
  category: string | null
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
  const { t } = useTranslation()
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
        <span>{selectedSignature ? selectedSignature.name : t('email.signature.title')}</span>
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
              {t('email.signature.noSignature')}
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
                    {t('email.signature.default')}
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
// INLINE TEMPLATE PICKER PANEL
// ═══════════════════════════════════════════════════════════════════════════

interface InlineTemplatePickerProps {
  onSelect: (subject: string, body: string) => void
  onClose: () => void
}

function InlineTemplatePicker({ onSelect, onClose }: InlineTemplatePickerProps) {
  const { t } = useTranslation()
  const [templates, setTemplates] = useState<EmailTemplate[]>([])
  const [categories, setCategories] = useState<string[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [activeCategory, setActiveCategory] = useState('all')
  const [selectedTemplate, setSelectedTemplate] = useState<EmailTemplate | null>(null)
  const [variableValues, setVariableValues] = useState<Record<string, string>>({})

  // Fetch templates on mount
  useEffect(() => {
    async function fetchTemplates() {
      try {
        const params = new URLSearchParams()
        if (search) params.set('search', search)
        if (activeCategory !== 'all') params.set('category', activeCategory)

        const response = await fetch(`/api/templates?${params}`)
        if (!response.ok) throw new Error('Failed to fetch templates')

        const data = await response.json()
        setTemplates(data.templates || [])
        setCategories(data.categories || [])
      } catch (err) {
        console.error('Failed to fetch templates:', err)
        setError(t('email.templates.failedToLoad'))
      } finally {
        setIsLoading(false)
      }
    }
    fetchTemplates()
  }, [search, activeCategory])

  // Initialize variable values when template is selected
  useEffect(() => {
    if (selectedTemplate) {
      const initial: Record<string, string> = {}
      selectedTemplate.variables.forEach(v => {
        initial[v] = ''
      })
      setVariableValues(initial)
    }
  }, [selectedTemplate])

  const handleApply = () => {
    if (!selectedTemplate) return
    const result = applyTemplate(selectedTemplate, variableValues)
    onSelect(result.subject, result.body)
  }

  const filteredTemplates = templates.filter(t => {
    if (!search) return true
    const lowerSearch = search.toLowerCase()
    return (
      t.name.toLowerCase().includes(lowerSearch) ||
      t.subject.toLowerCase().includes(lowerSearch)
    )
  })

  return (
    <div className="h-full flex flex-col bg-gray-50 dark:bg-[#141415] border-r border-gray-200 dark:border-white/10">
      {/* Header */}
      <div className="px-4 py-3 border-b border-gray-200 dark:border-white/10 flex items-center justify-between">
        <h3 className="font-medium text-sm text-gray-900 dark:text-white">{t('email.templates.title')}</h3>
        <button
          onClick={onClose}
          className="p-1 rounded hover:bg-gray-200 dark:hover:bg-white/10 text-gray-500 dark:text-white/50"
        >
          <CuteChevronLeftIcon className="w-4 h-4" />
        </button>
      </div>

      {/* Search */}
      <div className="p-3 border-b border-gray-200 dark:border-white/10">
        <input
          type="text"
          placeholder={t('email.templates.searchPlaceholder')}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full px-3 py-2 text-sm rounded-lg border border-gray-200 dark:border-white/10 bg-white dark:bg-white/5 text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-white/30 outline-none focus:border-teal-500"
        />
      </div>

      {/* Category tabs */}
      <div className="px-3 py-2 border-b border-gray-200 dark:border-white/10 flex gap-1 overflow-x-auto">
        <button
          onClick={() => setActiveCategory('all')}
          className={cn(
            "px-2 py-1 text-xs rounded-md whitespace-nowrap transition-colors",
            activeCategory === 'all'
              ? "bg-teal-500 text-white"
              : "text-gray-600 dark:text-white/50 hover:bg-gray-200 dark:hover:bg-white/10"
          )}
        >
          {t('email.templates.all')}
        </button>
        {categories.map(cat => (
          <button
            key={cat}
            onClick={() => setActiveCategory(cat)}
            className={cn(
              "px-2 py-1 text-xs rounded-md whitespace-nowrap capitalize transition-colors",
              activeCategory === cat
                ? "bg-teal-500 text-white"
                : "text-gray-600 dark:text-white/50 hover:bg-gray-200 dark:hover:bg-white/10"
            )}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Template list */}
      <div className="flex-1 overflow-y-auto">
        {isLoading ? (
          <div className="flex items-center justify-center py-8">
            <div className="w-5 h-5 border-2 border-teal-500 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : error ? (
          <div className="text-center py-8 text-sm text-red-500">{error}</div>
        ) : filteredTemplates.length === 0 ? (
          <div className="text-center py-8 text-sm text-gray-500 dark:text-white/40">
            {search ? t('email.templates.noTemplatesMatch') : t('email.templates.noTemplatesYet')}
          </div>
        ) : (
          <div className="p-2 space-y-1">
            {filteredTemplates.map(template => (
              <button
                key={template.id}
                onClick={() => setSelectedTemplate(template)}
                className={cn(
                  "w-full px-3 py-2 text-left rounded-lg transition-colors",
                  selectedTemplate?.id === template.id
                    ? "bg-teal-500/10 border border-teal-500/30"
                    : "hover:bg-gray-200 dark:hover:bg-white/5"
                )}
              >
                <div className="font-medium text-sm text-gray-900 dark:text-white truncate">
                  {template.name}
                </div>
                {template.subject && (
                  <div className="text-xs text-gray-500 dark:text-white/40 truncate mt-0.5">
                    {template.subject}
                  </div>
                )}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Variable inputs (when template selected) */}
      {selectedTemplate && selectedTemplate.variables.length > 0 && (
        <div className="border-t border-gray-200 dark:border-white/10 p-3 space-y-2 max-h-40 overflow-y-auto">
          <div className="text-xs font-medium text-gray-500 dark:text-white/40">{t('email.templates.fillInVariables')}</div>
          {selectedTemplate.variables.map(variable => (
            <div key={variable} className="flex items-center gap-2">
              <span className="text-xs text-gray-500 dark:text-white/40 w-20 truncate">{`{${variable}}`}</span>
              <input
                type="text"
                value={variableValues[variable] || ''}
                onChange={(e) => setVariableValues(prev => ({ ...prev, [variable]: e.target.value }))}
                placeholder={variable}
                className="flex-1 px-2 py-1 text-xs rounded border border-gray-200 dark:border-white/10 bg-white dark:bg-white/5 text-gray-900 dark:text-white outline-none focus:border-teal-500"
              />
            </div>
          ))}
        </div>
      )}

      {/* Apply button */}
      {selectedTemplate && (
        <div className="p-3 border-t border-gray-200 dark:border-white/10">
          <button
            onClick={handleApply}
            className="w-full py-2 rounded-lg bg-teal-500 hover:bg-teal-400 text-white text-sm font-medium transition-colors"
          >
            {t('email.templates.useTemplate')}
          </button>
        </div>
      )}
    </div>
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
  const { t } = useTranslation()
  const [to, setTo] = useState('')
  const [cc, setCc] = useState('')
  const [bcc, setBcc] = useState('')
  const [showCcBcc, setShowCcBcc] = useState<false | 'cc' | 'bcc' | 'both'>(false)
  const [subject, setSubject] = useState('')
  const [body, setBody] = useState('')
  const [selectedSignature, setSelectedSignature] = useState<Signature | null>(null)
  const [isSending, setIsSending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [showTemplates, setShowTemplates] = useState(false)
  const toInputRef = useRef<HTMLInputElement>(null)

  // New feature states
  const [scheduledAt, setScheduledAt] = useState<Date | null>(null)
  const [reminderAt, setReminderAt] = useState<Date | null>(null)
  const [showSendLater, setShowSendLater] = useState(false)
  const [showInstantIntro, setShowInstantIntro] = useState(false)
  const [isScheduling, setIsScheduling] = useState(false)

  // Parse recipient emails for Smart Send Time
  const recipientEmails = useMemo(() => {
    const emails: string[] = []
    if (to.trim()) {
      // Simple email parsing - handles comma-separated emails
      to.split(',').forEach(email => {
        const trimmed = email.trim()
        if (trimmed.includes('@')) {
          emails.push(trimmed)
        }
      })
    }
    return emails
  }, [to])

  // Auto-focus the To field on mount
  useEffect(() => {
    setTimeout(() => toInputRef.current?.focus(), 50)
  }, [])

  // Handle template selection
  const handleTemplateSelect = useCallback((templateSubject: string, templateBody: string) => {
    setSubject(templateSubject)
    setBody(templateBody)
    setShowTemplates(false)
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
        setError(result.error || t('email.compose.failedToSend'))
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t('email.compose.failedToSend'))
    } finally {
      setIsSending(false)
    }
  }

  // Handle scheduled send
  const handleScheduleSend = async (scheduledTime: Date) => {
    if (!to.trim() || !subject.trim() || !body.trim()) return

    setError(null)
    setIsScheduling(true)

    try {
      const response = await fetch('/api/messages/scheduled', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: to.split(',').map(e => e.trim()).filter(e => e.includes('@')),
          cc: cc ? cc.split(',').map(e => e.trim()).filter(e => e.includes('@')) : [],
          bcc: bcc ? bcc.split(',').map(e => e.trim()).filter(e => e.includes('@')) : [],
          subject: subject.trim(),
          body: getBodyWithSignature(),
          scheduledAt: scheduledTime.toISOString(),
        }),
      })

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error || t('email.compose.failedToSchedule'))
      }

      setScheduledAt(scheduledTime)
      setShowSendLater(false)
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : t('email.compose.failedToSchedule'))
    } finally {
      setIsScheduling(false)
    }
  }

  // Handle Smart Send Time suggestion
  const handleSmartSendSchedule = async (suggestedTime: Date) => {
    await handleScheduleSend(suggestedTime)
  }

  // Insert availability text into body
  const handleInsertAvailability = (text: string) => {
    setBody(prev => prev ? `${prev}\n\n${text}` : text)
  }

  // Handle keyboard shortcuts
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault()
      if (showTemplates) {
        setShowTemplates(false)
      } else {
        onClose()
      }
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
        <div className={cn(
          "pointer-events-auto transition-all duration-300",
          showTemplates ? "w-full max-w-4xl" : "w-full max-w-2xl"
        )}>
          <div className="bg-white dark:bg-[#1a1a1c] border border-gray-200 dark:border-white/10 rounded-xl shadow-2xl overflow-hidden flex">
            {/* Template picker panel (slides in from left) */}
            <AnimatePresence>
              {showTemplates && (
                <motion.div
                  initial={{ width: 0, opacity: 0 }}
                  animate={{ width: 280, opacity: 1 }}
                  exit={{ width: 0, opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  className="h-[600px] overflow-hidden"
                >
                  <InlineTemplatePicker
                    onSelect={handleTemplateSelect}
                    onClose={() => setShowTemplates(false)}
                  />
                </motion.div>
              )}
            </AnimatePresence>

            {/* Main compose area */}
            <div className="flex-1 flex flex-col min-w-0">
              {/* Header */}
              <div className="px-6 py-4 border-b border-gray-200 dark:border-white/5 flex items-center justify-between">
                <h2 className="text-lg font-semibold text-gray-900 dark:text-white">{t('email.compose.newMessage')}</h2>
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
              <div className="flex-1 overflow-y-auto p-6 space-y-4">
                {/* Recipients Section - Unified TO/CC/BCC */}
                <div className="space-y-0">
                  {/* TO field with inline CC/BCC toggles */}
                  <div className="relative">
                    <div className="flex items-center gap-2 rounded-t-lg border border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-white/[0.02] focus-within:border-teal-500 dark:focus-within:border-teal-500/50 focus-within:ring-1 focus-within:ring-teal-500/20 transition-all overflow-hidden">
                      <span className="pl-4 text-xs font-medium text-gray-400 dark:text-white/30 uppercase tracking-wider shrink-0 select-none">
                        {t('email.compose.to')}
                      </span>
                      <input
                        ref={toInputRef}
                        type="email"
                        value={to}
                        onChange={(e) => setTo(e.target.value)}
                        placeholder={t('email.compose.recipientPlaceholder')}
                        className="flex-1 py-2.5 pr-2 bg-transparent text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-white/30 outline-none"
                      />
                      {/* Inline CC/BCC toggles */}
                      <div className="flex items-center gap-0.5 pr-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => setShowCcBcc(prev => prev === 'cc' || prev === 'both' ? (prev === 'both' ? 'bcc' : false) : (prev === 'bcc' ? 'both' : 'cc'))}
                          className={cn(
                            "px-2 py-1 text-[10px] font-medium uppercase tracking-wider rounded transition-all",
                            (showCcBcc === 'cc' || showCcBcc === 'both')
                              ? "bg-teal-500/15 text-teal-600 dark:text-teal-400"
                              : "text-gray-400 dark:text-white/30 hover:text-gray-600 dark:hover:text-white/50 hover:bg-gray-100 dark:hover:bg-white/5"
                          )}
                        >
                          Cc
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowCcBcc(prev => prev === 'bcc' || prev === 'both' ? (prev === 'both' ? 'cc' : false) : (prev === 'cc' ? 'both' : 'bcc'))}
                          className={cn(
                            "px-2 py-1 text-[10px] font-medium uppercase tracking-wider rounded transition-all",
                            (showCcBcc === 'bcc' || showCcBcc === 'both')
                              ? "bg-teal-500/15 text-teal-600 dark:text-teal-400"
                              : "text-gray-400 dark:text-white/30 hover:text-gray-600 dark:hover:text-white/50 hover:bg-gray-100 dark:hover:bg-white/5"
                          )}
                        >
                          Bcc
                        </button>
                      </div>
                    </div>

                    {/* Expandable CC field */}
                    <AnimatePresence>
                      {(showCcBcc === 'cc' || showCcBcc === 'both') && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.15, ease: 'easeOut' }}
                          className="overflow-hidden"
                        >
                          <div className="flex items-center gap-2 border-x border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-white/[0.02]">
                            <span className="pl-4 text-xs font-medium text-gray-400 dark:text-white/30 uppercase tracking-wider shrink-0 select-none">
                              {t('email.compose.cc')}
                            </span>
                            <input
                              type="email"
                              value={cc}
                              onChange={(e) => setCc(e.target.value)}
                              placeholder={t('email.compose.ccPlaceholder')}
                              className="flex-1 py-2 pr-4 bg-transparent text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-white/30 outline-none text-sm"
                            />
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>

                    {/* Expandable BCC field */}
                    <AnimatePresence>
                      {(showCcBcc === 'bcc' || showCcBcc === 'both') && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.15, ease: 'easeOut' }}
                          className="overflow-hidden"
                        >
                          <div className="flex items-center gap-2 border-x border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-white/[0.02]">
                            <span className="pl-4 text-xs font-medium text-gray-400 dark:text-white/30 uppercase tracking-wider shrink-0 select-none">
                              {t('email.compose.bcc')}
                            </span>
                            <input
                              type="email"
                              value={bcc}
                              onChange={(e) => setBcc(e.target.value)}
                              placeholder={t('email.compose.bccPlaceholder')}
                              className="flex-1 py-2 pr-4 bg-transparent text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-white/30 outline-none text-sm"
                            />
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>

                    {/* Bottom border connector */}
                    <div className={cn(
                      "h-px transition-colors",
                      showCcBcc ? "bg-gray-200 dark:bg-white/10" : "bg-transparent"
                    )} />
                  </div>
                </div>

                {/* Subject field */}
                <div>
                  <label className="block text-xs font-medium text-gray-500 dark:text-white/40 mb-1.5 font-mono uppercase tracking-wider">
                    {t('email.compose.subject')}
                  </label>
                  <input
                    type="text"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder={t('email.compose.whatsThisAbout')}
                    className="w-full px-4 py-2.5 rounded-lg border border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-white/[0.02] text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-white/30 outline-none focus:border-teal-500 dark:focus:border-teal-500/50 focus:ring-1 focus:ring-teal-500/20 transition-colors"
                  />
                </div>

                {/* Body field */}
                <div>
                  <label className="block text-xs font-medium text-gray-500 dark:text-white/40 mb-1.5 font-mono uppercase tracking-wider">
                    {t('email.compose.message')}
                  </label>
                  <textarea
                    value={body}
                    onChange={(e) => setBody(e.target.value)}
                    placeholder={t('email.compose.writeYourMessage')}
                    rows={8}
                    className="w-full px-4 py-3 rounded-lg border border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-white/[0.02] text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-white/30 outline-none focus:border-teal-500 dark:focus:border-teal-500/50 focus:ring-1 focus:ring-teal-500/20 transition-colors resize-none leading-relaxed"
                    style={{ fontFamily: "'IBM Plex Serif', Georgia, serif" }}
                  />
                </div>

                {/* Signature preview (if selected) */}
                {selectedSignature && (
                  <div className="p-3 rounded-lg bg-gray-50 dark:bg-white/[0.02] border border-gray-200 dark:border-white/10">
                    <div className="text-[10px] font-mono uppercase tracking-wider text-gray-400 dark:text-white/30 mb-2">
                      {t('email.signature.preview')}
                    </div>
                    <SanitizedHtml
                      html={selectedSignature.content}
                      className="text-sm text-gray-600 dark:text-white/50"
                    />
                  </div>
                )}

                {/* Smart Send Time Suggestion */}
                {recipientEmails.length > 0 && (
                  <SmartSendSuggestion
                    recipientEmails={recipientEmails}
                    onSchedule={handleSmartSendSchedule}
                    compact
                    className="mt-2"
                  />
                )}

                {/* Error message */}
                {error && (
                  <div className="px-4 py-3 rounded-lg bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/20 text-red-600 dark:text-red-400 text-sm">
                    {error}
                  </div>
                )}
              </div>

              {/* Footer with feature toolbar */}
              <div className="px-6 py-4 border-t border-gray-200 dark:border-white/5 space-y-3">
                {/* Feature toolbar row */}
                <div className="flex items-center gap-1 flex-wrap">
                  {/* Template picker toggle */}
                  <button
                    type="button"
                    onClick={() => setShowTemplates(!showTemplates)}
                    className={cn(
                      "flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs transition-colors",
                      showTemplates
                        ? "bg-teal-500/10 text-teal-600 dark:text-teal-400"
                        : "text-gray-600 dark:text-white/50 hover:bg-gray-100 dark:hover:bg-white/5"
                    )}
                    title={t('email.compose.useTemplate')}
                  >
                    <CuteFileTextIcon className="w-3.5 h-3.5" />
                    <span>{t('email.compose.templates')}</span>
                  </button>

                  {/* Signature selector */}
                  <SignatureSelector
                    selectedId={selectedSignature?.id || null}
                    onSelect={setSelectedSignature}
                  />

                  {/* Divider */}
                  <div className="w-px h-4 bg-gray-200 dark:bg-white/10 mx-1" />

                  {/* Auto Reminder */}
                  <AutoReminderPicker
                    value={reminderAt}
                    onSelect={setReminderAt}
                    trigger={
                      <button
                        type="button"
                        className={cn(
                          "flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs transition-colors",
                          reminderAt
                            ? "bg-amber-500/10 text-amber-600 dark:text-amber-400"
                            : "text-gray-600 dark:text-white/50 hover:bg-gray-100 dark:hover:bg-white/5"
                        )}
                        title="Set follow-up reminder"
                      >
                        <CuteBellIcon className="w-3.5 h-3.5" />
                        <span>{reminderAt ? format(reminderAt, 'MMM d') : t('email.compose.remind')}</span>
                      </button>
                    }
                  />

                  {/* Share Availability */}
                  <ShareAvailability
                    onInsert={handleInsertAvailability}
                    trigger={
                      <button
                        type="button"
                        className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs text-gray-600 dark:text-white/50 hover:bg-gray-100 dark:hover:bg-white/5 transition-colors"
                        title="Share calendar availability"
                      >
                        <CuteCalendarIcon className="w-3.5 h-3.5" />
                        <span>{t('email.compose.availability')}</span>
                      </button>
                    }
                  />

                  {/* Instant Intro */}
                  <button
                    type="button"
                    onClick={() => setShowInstantIntro(true)}
                    className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs text-gray-600 dark:text-white/50 hover:bg-gray-100 dark:hover:bg-white/5 transition-colors"
                    title="Make an introduction"
                  >
                    <CuteUsersIcon className="w-3.5 h-3.5" />
                    <span>{t('email.compose.intro')}</span>
                  </button>
                </div>

                {/* Action buttons row */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs text-gray-400 dark:text-white/30">
                    <kbd className="px-1.5 py-0.5 rounded bg-gray-100 dark:bg-white/10 text-gray-500 dark:text-white/40 font-mono">
                      ⌘ Enter
                    </kbd>
                    <span>{t('email.compose.toSend')}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={onClose}
                      disabled={isSending || isScheduling}
                      className="px-3 py-1.5 text-sm text-gray-600 dark:text-white/50 hover:text-gray-800 dark:hover:text-white/70 transition-colors disabled:opacity-50"
                    >
                      {t('email.compose.discard')}
                    </button>

                    {/* Send Later Popover */}
                    <Popover open={showSendLater} onOpenChange={setShowSendLater}>
                      <PopoverTrigger asChild>
                        <button
                          type="button"
                          disabled={!to.trim() || !subject.trim() || !body.trim()}
                          className={cn(
                            "flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm transition-colors",
                            !to.trim() || !subject.trim() || !body.trim()
                              ? "bg-gray-100 dark:bg-white/5 text-gray-400 dark:text-white/30 cursor-not-allowed"
                              : "bg-gray-100 dark:bg-white/10 text-gray-700 dark:text-white/70 hover:bg-gray-200 dark:hover:bg-white/15"
                          )}
                        >
                          <CuteClockIcon className="w-3.5 h-3.5" />
                          <span>{t('email.compose.later')}</span>
                        </button>
                      </PopoverTrigger>
                      <PopoverContent align="end" className="w-80 p-0">
                        <div className="p-2">
                          <SendLaterPicker
                            onSelect={handleScheduleSend}
                            loading={isScheduling}
                            selectedTime={scheduledAt}
                          />
                        </div>
                      </PopoverContent>
                    </Popover>

                    {/* Send Button */}
                    <button
                      onClick={handleSend}
                      disabled={isSending || isScheduling || !to.trim() || !subject.trim() || !body.trim()}
                      className={cn(
                        "px-5 py-1.5 rounded-lg text-white text-sm font-medium transition-colors",
                        isSending || isScheduling || !to.trim() || !subject.trim() || !body.trim()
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
                          {t('email.compose.sending')}
                        </span>
                      ) : (
                        t('email.compose.send')
                      )}
                    </button>
                  </div>
                </div>
              </div>

              {/* Instant Intro Dialog */}
              <InstantIntroDialog
                open={showInstantIntro}
                onOpenChange={setShowInstantIntro}
              />
            </div>
          </div>
        </div>
      </motion.div>
    </>,
    document.body
  )
}
