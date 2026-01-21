"use client"

import { useState, useRef, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  CuteSettingsIcon,
  CuteMailIcon,
  CuteTagIcon,
  CuteBellIcon,
  CuteEditIcon,
  CutePlusIcon,
  CuteXIcon,
  CuteLoaderIcon,
  CuteTrashIcon,
  CuteSparklesIcon,
} from '@/components/icons/cute-icons'
import { toast } from 'sonner'
import { usePreferences, type CustomLabel } from '@/hooks/use-preferences'

// ═══════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════

interface EmailAutomationSettingsProps {
  isOpen: boolean
  onClose: () => void
}

type Tab = 'auto-bcc' | 'auto-labels' | 'auto-reminders' | 'auto-drafts'

// ═══════════════════════════════════════════════════════════════════════════
// TABS CONFIGURATION
// ═══════════════════════════════════════════════════════════════════════════

const TABS = [
  { id: 'auto-bcc' as const, label: 'Auto Bcc', icon: CuteMailIcon, color: 'text-blue-400' },
  { id: 'auto-labels' as const, label: 'Auto Labels', icon: CuteTagIcon, color: 'text-purple-400' },
  { id: 'auto-reminders' as const, label: 'Auto Reminders', icon: CuteBellIcon, color: 'text-amber-400' },
  { id: 'auto-drafts' as const, label: 'Auto Drafts', icon: CuteEditIcon, color: 'text-teal-400' },
]

const LABEL_COLORS = [
  '#ef4444', '#f97316', '#eab308', '#22c55e',
  '#14b8a6', '#06b6d4', '#3b82f6', '#8b5cf6',
  '#ec4899', '#6b7280',
]

// ═══════════════════════════════════════════════════════════════════════════
// TOGGLE SWITCH COMPONENT
// ═══════════════════════════════════════════════════════════════════════════

function ToggleSwitch({
  enabled,
  onToggle,
  disabled,
}: {
  enabled: boolean
  onToggle: () => void
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      disabled={disabled}
      className={cn(
        "relative w-11 h-6 rounded-full transition-colors",
        enabled ? "bg-teal-500" : "bg-muted/50",
        disabled && "opacity-50 cursor-not-allowed"
      )}
    >
      <motion.div
        layout
        transition={{ type: "spring", stiffness: 500, damping: 30 }}
        className={cn(
          "absolute top-1 w-4 h-4 rounded-full bg-white shadow-sm",
          enabled ? "left-6" : "left-1"
        )}
      />
    </button>
  )
}

// ═══════════════════════════════════════════════════════════════════════════
// AUTO BCC TAB
// ═══════════════════════════════════════════════════════════════════════════

function AutoBccTab({
  preferences,
  isSaving,
  onUpdate,
}: {
  preferences: ReturnType<typeof usePreferences>['preferences']
  isSaving: boolean
  onUpdate: (updates: Parameters<ReturnType<typeof usePreferences>['updatePreferences']>[0]) => Promise<void>
}) {
  const [newDomain, setNewDomain] = useState('')
  const [newEmail, setNewEmail] = useState('')

  const handleAddDomain = () => {
    if (!newDomain.trim()) return
    const domain = newDomain.trim().toLowerCase().replace(/^@/, '')
    if (!domain.includes('.')) {
      toast.error('Please enter a valid domain')
      return
    }
    const current = preferences?.autoBccExcludeDomains || []
    if (current.includes(domain)) {
      toast.error('Domain already added')
      return
    }
    onUpdate({ autoBccExcludeDomains: [...current, domain] })
    setNewDomain('')
  }

  const handleRemoveDomain = (domain: string) => {
    const current = preferences?.autoBccExcludeDomains || []
    onUpdate({ autoBccExcludeDomains: current.filter(d => d !== domain) })
  }

  const handleAddEmail = () => {
    if (!newEmail.trim() || !newEmail.includes('@')) return
    const email = newEmail.trim().toLowerCase()
    const current = preferences?.autoBccExcludeEmails || []
    if (current.includes(email)) {
      toast.error('Email already added')
      return
    }
    onUpdate({ autoBccExcludeEmails: [...current, email] })
    setNewEmail('')
  }

  const handleRemoveEmail = (email: string) => {
    const current = preferences?.autoBccExcludeEmails || []
    onUpdate({ autoBccExcludeEmails: current.filter(e => e !== email) })
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-medium">Enable Auto Bcc</h3>
          <p className="text-sm text-muted-foreground">
            Automatically BCC your CRM on outgoing emails
          </p>
        </div>
        <ToggleSwitch
          enabled={preferences?.autoBccEnabled ?? false}
          onToggle={() => onUpdate({ autoBccEnabled: !preferences?.autoBccEnabled })}
          disabled={isSaving}
        />
      </div>

      <AnimatePresence>
        {preferences?.autoBccEnabled && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="space-y-5 overflow-hidden"
          >
            {/* CRM Email */}
            <div>
              <label className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium mb-1.5 block">
                CRM Email Address
              </label>
              <Input
                type="email"
                placeholder="crm@your-company.com"
                value={preferences?.autoBccEmail || ''}
                onChange={(e) => onUpdate({ autoBccEmail: e.target.value || null })}
                className="bg-transparent border-border/30 focus:border-teal-500/50"
              />
              <p className="text-xs text-muted-foreground mt-1">
                All outgoing emails will be BCC'd to this address
              </p>
            </div>

            {/* Exclude Domains */}
            <div>
              <label className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium mb-1.5 block">
                Exclude Domains
              </label>
              <div className="flex gap-2">
                <Input
                  placeholder="internal-domain.com"
                  value={newDomain}
                  onChange={(e) => setNewDomain(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleAddDomain()}
                  className="bg-transparent border-border/30 focus:border-teal-500/50"
                />
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={handleAddDomain}
                  disabled={!newDomain.trim()}
                >
                  <CutePlusIcon className="h-4 w-4" />
                </Button>
              </div>
              {(preferences?.autoBccExcludeDomains?.length ?? 0) > 0 && (
                <div className="flex flex-wrap gap-2 mt-2">
                  {preferences?.autoBccExcludeDomains?.map((domain) => (
                    <span
                      key={domain}
                      className="flex items-center gap-1 px-2 py-1 bg-muted/50 rounded-md text-xs"
                    >
                      @{domain}
                      <button
                        type="button"
                        onClick={() => handleRemoveDomain(domain)}
                        className="text-muted-foreground hover:text-foreground"
                      >
                        <CuteXIcon className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Exclude Emails */}
            <div>
              <label className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium mb-1.5 block">
                Exclude Specific Emails
              </label>
              <div className="flex gap-2">
                <Input
                  type="email"
                  placeholder="no-reply@example.com"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleAddEmail()}
                  className="bg-transparent border-border/30 focus:border-teal-500/50"
                />
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={handleAddEmail}
                  disabled={!newEmail.includes('@')}
                >
                  <CutePlusIcon className="h-4 w-4" />
                </Button>
              </div>
              {(preferences?.autoBccExcludeEmails?.length ?? 0) > 0 && (
                <div className="flex flex-wrap gap-2 mt-2">
                  {preferences?.autoBccExcludeEmails?.map((email) => (
                    <span
                      key={email}
                      className="flex items-center gap-1 px-2 py-1 bg-muted/50 rounded-md text-xs"
                    >
                      {email}
                      <button
                        type="button"
                        onClick={() => handleRemoveEmail(email)}
                        className="text-muted-foreground hover:text-foreground"
                      >
                        <CuteXIcon className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

// ═══════════════════════════════════════════════════════════════════════════
// AUTO LABELS TAB
// ═══════════════════════════════════════════════════════════════════════════

function AutoLabelsTab({
  preferences,
  isSaving,
  onUpdate,
}: {
  preferences: ReturnType<typeof usePreferences>['preferences']
  isSaving: boolean
  onUpdate: (updates: Parameters<ReturnType<typeof usePreferences>['updatePreferences']>[0]) => Promise<void>
}) {
  const [newLabel, setNewLabel] = useState<Partial<CustomLabel>>({
    name: '',
    prompt: '',
    color: LABEL_COLORS[0],
  })
  const [showNewLabel, setShowNewLabel] = useState(false)

  const builtInLabels = [
    { key: 'autoLabelMarketing' as const, name: 'Marketing', description: 'Newsletters, promotions, and marketing emails' },
    { key: 'autoLabelNews' as const, name: 'News', description: 'News updates, alerts, and digests' },
    { key: 'autoLabelPitch' as const, name: 'Pitch', description: 'Sales pitches and business proposals' },
    { key: 'autoLabelSocial' as const, name: 'Social', description: 'Social media notifications' },
  ]

  const handleAddCustomLabel = () => {
    if (!newLabel.name?.trim() || !newLabel.prompt?.trim()) {
      toast.error('Please fill in all fields')
      return
    }
    const current = (preferences?.customLabels as CustomLabel[] | null) || []
    onUpdate({
      customLabels: [...current, {
        name: newLabel.name.trim(),
        prompt: newLabel.prompt.trim(),
        color: newLabel.color || LABEL_COLORS[0],
      }],
    })
    setNewLabel({ name: '', prompt: '', color: LABEL_COLORS[0] })
    setShowNewLabel(false)
  }

  const handleRemoveCustomLabel = (index: number) => {
    const current = (preferences?.customLabels as CustomLabel[] | null) || []
    onUpdate({ customLabels: current.filter((_, i) => i !== index) })
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-medium">Enable Auto Labels</h3>
          <p className="text-sm text-muted-foreground">
            Automatically categorize incoming emails
          </p>
        </div>
        <ToggleSwitch
          enabled={preferences?.autoLabelsEnabled ?? true}
          onToggle={() => onUpdate({ autoLabelsEnabled: !preferences?.autoLabelsEnabled })}
          disabled={isSaving}
        />
      </div>

      <AnimatePresence>
        {preferences?.autoLabelsEnabled && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="space-y-5 overflow-hidden"
          >
            {/* Built-in Labels */}
            <div>
              <label className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium mb-3 block">
                Built-in Labels
              </label>
              <div className="space-y-2">
                {builtInLabels.map((label) => (
                  <div
                    key={label.key}
                    className="flex items-center justify-between p-3 rounded-lg bg-muted/20"
                  >
                    <div>
                      <span className="font-medium text-sm">{label.name}</span>
                      <p className="text-xs text-muted-foreground">{label.description}</p>
                    </div>
                    <ToggleSwitch
                      enabled={preferences?.[label.key] ?? true}
                      onToggle={() => onUpdate({ [label.key]: !preferences?.[label.key] })}
                      disabled={isSaving}
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* Custom Labels */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <label className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium flex items-center gap-1">
                  <CuteSparklesIcon className="h-3 w-3" />
                  Custom AI Labels
                </label>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowNewLabel(true)}
                  className="text-xs"
                >
                  <CutePlusIcon className="h-3 w-3 mr-1" />
                  Add Label
                </Button>
              </div>

              <div className="space-y-2">
                {((preferences?.customLabels as CustomLabel[] | null) || []).map((label, index) => (
                  <div
                    key={index}
                    className="flex items-start justify-between p-3 rounded-lg bg-muted/20"
                  >
                    <div className="flex items-start gap-3">
                      <div
                        className="w-3 h-3 rounded-full mt-1"
                        style={{ backgroundColor: label.color }}
                      />
                      <div>
                        <span className="font-medium text-sm">{label.name}</span>
                        <p className="text-xs text-muted-foreground line-clamp-2">
                          {label.prompt}
                        </p>
                      </div>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => handleRemoveCustomLabel(index)}
                      className="h-7 w-7 text-muted-foreground hover:text-red-400"
                    >
                      <CuteTrashIcon className="h-3 w-3" />
                    </Button>
                  </div>
                ))}

                {showNewLabel && (
                  <motion.div
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="p-4 rounded-lg border border-border/30 bg-background/50 space-y-3"
                  >
                    <div className="flex gap-3">
                      <div className="flex-1">
                        <Input
                          placeholder="Label name"
                          value={newLabel.name}
                          onChange={(e) => setNewLabel({ ...newLabel, name: e.target.value })}
                          className="bg-transparent border-border/30"
                        />
                      </div>
                      <div className="flex gap-1">
                        {LABEL_COLORS.map((color) => (
                          <button
                            key={color}
                            type="button"
                            onClick={() => setNewLabel({ ...newLabel, color })}
                            className={cn(
                              "w-6 h-6 rounded-full transition-transform",
                              newLabel.color === color && "ring-2 ring-white ring-offset-2 ring-offset-background scale-110"
                            )}
                            style={{ backgroundColor: color }}
                          />
                        ))}
                      </div>
                    </div>
                    <Textarea
                      placeholder="AI prompt: e.g., 'Apply this label to emails about invoices or billing'"
                      value={newLabel.prompt}
                      onChange={(e) => setNewLabel({ ...newLabel, prompt: e.target.value })}
                      rows={2}
                      className="bg-transparent border-border/30 resize-none"
                    />
                    <div className="flex justify-end gap-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setShowNewLabel(false)}
                      >
                        Cancel
                      </Button>
                      <Button
                        size="sm"
                        onClick={handleAddCustomLabel}
                        className="bg-teal-500 hover:bg-teal-600"
                      >
                        Add Label
                      </Button>
                    </div>
                  </motion.div>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

// ═══════════════════════════════════════════════════════════════════════════
// AUTO REMINDERS TAB
// ═══════════════════════════════════════════════════════════════════════════

function AutoRemindersTab({
  preferences,
  isSaving,
  onUpdate,
}: {
  preferences: ReturnType<typeof usePreferences>['preferences']
  isSaving: boolean
  onUpdate: (updates: Parameters<ReturnType<typeof usePreferences>['updatePreferences']>[0]) => Promise<void>
}) {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-medium">Enable Auto Reminders</h3>
          <p className="text-sm text-muted-foreground">
            Get reminded to follow up on sent emails
          </p>
        </div>
        <ToggleSwitch
          enabled={preferences?.autoRemindersEnabled ?? true}
          onToggle={() => onUpdate({ autoRemindersEnabled: !preferences?.autoRemindersEnabled })}
          disabled={isSaving}
        />
      </div>

      <AnimatePresence>
        {preferences?.autoRemindersEnabled && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="space-y-5 overflow-hidden"
          >
            <div>
              <label className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium mb-1.5 block">
                Default Reminder Time
              </label>
              <div className="flex items-center gap-3">
                <Input
                  type="number"
                  min={1}
                  max={30}
                  value={preferences?.defaultReminderDays ?? 3}
                  onChange={(e) => onUpdate({ defaultReminderDays: parseInt(e.target.value) || 3 })}
                  className="w-20 bg-transparent border-border/30 focus:border-teal-500/50"
                />
                <span className="text-sm text-muted-foreground">days after sending</span>
              </div>
              <p className="text-xs text-muted-foreground mt-2">
                If you don't receive a reply within this time, you'll get a reminder to follow up
              </p>
            </div>

            <div className="p-4 rounded-lg bg-amber-500/10 border border-amber-500/20">
              <p className="text-sm text-amber-200">
                <strong>Pro tip:</strong> You can override this for individual emails by using the
                "Remind me" option when composing.
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

// ═══════════════════════════════════════════════════════════════════════════
// AUTO DRAFTS TAB
// ═══════════════════════════════════════════════════════════════════════════

function AutoDraftsTab({
  preferences,
  isSaving,
  onUpdate,
}: {
  preferences: ReturnType<typeof usePreferences>['preferences']
  isSaving: boolean
  onUpdate: (updates: Parameters<ReturnType<typeof usePreferences>['updatePreferences']>[0]) => Promise<void>
}) {
  // Local state for signature to prevent lag from immediate API calls
  const [localSignature, setLocalSignature] = useState(preferences?.autoDraftSignature || '')
  const [signatureStyle, setSignatureStyle] = useState<'minimal' | 'professional' | 'creative'>(
    (preferences?.signatureStyle as 'minimal' | 'professional' | 'creative') || 'minimal'
  )
  const saveTimeoutRef = useRef<NodeJS.Timeout | undefined>(undefined)

  // Sync local state when preferences load
  useEffect(() => {
    if (preferences?.autoDraftSignature !== undefined) {
      setLocalSignature(preferences.autoDraftSignature || '')
    }
    if (preferences?.signatureStyle) {
      setSignatureStyle(preferences.signatureStyle as 'minimal' | 'professional' | 'creative')
    }
  }, [preferences?.autoDraftSignature, preferences?.signatureStyle])

  // Debounced save for signature
  const handleSignatureChange = (value: string) => {
    setLocalSignature(value)

    // Clear previous timeout
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current)
    }

    // Save after 500ms of no typing
    saveTimeoutRef.current = setTimeout(() => {
      onUpdate({ autoDraftSignature: value || null })
    }, 500)
  }

  // Save signature style immediately (it's a button click, not typing)
  const handleStyleChange = (style: 'minimal' | 'professional' | 'creative') => {
    setSignatureStyle(style)
    onUpdate({ signatureStyle: style })
  }

  // Cleanup timeout on unmount
  useEffect(() => {
    return () => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current)
      }
    }
  }, [])

  const writingStyles = [
    { value: 'professional' as const, label: 'Professional', description: 'Clear and business-appropriate' },
    { value: 'casual' as const, label: 'Casual', description: 'Friendly and conversational' },
    { value: 'formal' as const, label: 'Formal', description: 'Traditional and structured' },
  ]

  const signatureStyles = [
    { value: 'minimal' as const, label: 'Minimal', description: 'Simple text only' },
    { value: 'professional' as const, label: 'Professional', description: 'With divider line' },
    { value: 'creative' as const, label: 'Creative', description: 'With styled border' },
  ]

  // Render signature preview based on style
  const renderSignaturePreview = () => {
    if (!localSignature.trim()) {
      return (
        <div className="text-muted-foreground text-sm italic">
          Enter your signature above to see a preview
        </div>
      )
    }

    const lines = localSignature.split('\n')

    switch (signatureStyle) {
      case 'professional':
        return (
          <div className="border-t-2 border-muted-foreground/30 pt-3 mt-2">
            {lines.map((line, i) => (
              <div key={i} className="text-sm text-foreground">
                {line || <br />}
              </div>
            ))}
          </div>
        )
      case 'creative':
        return (
          <div className="border-l-4 border-teal-500 pl-4 py-2 bg-teal-500/5 rounded-r-lg">
            {lines.map((line, i) => (
              <div key={i} className="text-sm text-foreground">
                {line || <br />}
              </div>
            ))}
          </div>
        )
      case 'minimal':
      default:
        return (
          <div className="text-sm text-foreground">
            {lines.map((line, i) => (
              <div key={i}>{line || <br />}</div>
            ))}
          </div>
        )
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-medium">Enable Auto Drafts</h3>
          <p className="text-sm text-muted-foreground">
            AI-generated follow-up drafts
          </p>
        </div>
        <ToggleSwitch
          enabled={preferences?.autoDraftsEnabled ?? false}
          onToggle={() => onUpdate({ autoDraftsEnabled: !preferences?.autoDraftsEnabled })}
          disabled={isSaving}
        />
      </div>

      <AnimatePresence>
        {preferences?.autoDraftsEnabled && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="space-y-5 overflow-hidden"
          >
            {/* Writing Style */}
            <div>
              <label className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium mb-3 block">
                Writing Style
              </label>
              <div className="flex gap-2">
                {writingStyles.map((style) => (
                  <button
                    key={style.value}
                    type="button"
                    onClick={() => onUpdate({ autoDraftStyle: style.value })}
                    className={cn(
                      "flex-1 px-4 py-2 rounded-lg text-sm font-medium transition-colors",
                      preferences?.autoDraftStyle === style.value
                        ? "bg-foreground text-background"
                        : "bg-muted/30 text-foreground hover:bg-muted/50"
                    )}
                  >
                    {style.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Custom Signature */}
            <div>
              <label className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium mb-1.5 block">
                Custom Signature
              </label>
              <Textarea
                placeholder="Best regards,&#10;John Doe&#10;CEO, Company Inc.&#10;john@company.com"
                value={localSignature}
                onChange={(e) => handleSignatureChange(e.target.value)}
                rows={4}
                className="bg-transparent border-border/30 focus:border-teal-500/50 resize-none font-mono text-sm"
              />
              <p className="text-xs text-muted-foreground mt-1">
                Your signature will be added to auto-drafted emails
              </p>
            </div>

            {/* Signature Style */}
            {localSignature.trim() && (
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
              >
                <label className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium mb-2 block">
                  Signature Style
                </label>
                <div className="flex gap-2 mb-4">
                  {signatureStyles.map((style) => (
                    <button
                      key={style.value}
                      type="button"
                      onClick={() => handleStyleChange(style.value)}
                      className={cn(
                        "flex-1 px-3 py-1.5 rounded-md text-xs font-medium transition-colors",
                        signatureStyle === style.value
                          ? "bg-teal-500/20 border border-teal-500/50 text-teal-400"
                          : "bg-muted/20 border border-transparent text-muted-foreground hover:bg-muted/30"
                      )}
                    >
                      {style.label}
                    </button>
                  ))}
                </div>

                {/* Signature Preview */}
                <div className="p-4 rounded-lg bg-muted/20 border border-border/30">
                  <label className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium mb-2 block">
                    Preview
                  </label>
                  {renderSignaturePreview()}
                </div>
              </motion.div>
            )}

            <div className="p-4 rounded-lg bg-teal-500/10 border border-teal-500/20">
              <p className="text-sm text-teal-300">
                <strong>How it works:</strong> AI will draft follow-up emails for
                conversations without replies. You'll always review before sending.
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

// ═══════════════════════════════════════════════════════════════════════════
// MAIN COMPONENT
// ═══════════════════════════════════════════════════════════════════════════

export function EmailAutomationSettings({
  isOpen,
  onClose,
}: EmailAutomationSettingsProps) {
  const { preferences, isLoading, isSaving, updatePreferences } = usePreferences()
  const [activeTab, setActiveTab] = useState<Tab>('auto-bcc')

  const handleUpdate = async (updates: Parameters<typeof updatePreferences>[0]) => {
    try {
      await updatePreferences(updates)
      toast.success('Settings saved')
    } catch {
      toast.error('Failed to save settings')
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-[600px] p-0 gap-0 bg-background/95 backdrop-blur-xl border-border/50 max-h-[85vh] overflow-hidden">
        <DialogHeader className="px-6 pt-6 pb-4 border-b border-border/30">
          <DialogTitle className="flex items-center gap-2 text-lg">
            <CuteSettingsIcon className="h-5 w-5 text-teal-500" />
            Email Automation
          </DialogTitle>
          <DialogDescription className="sr-only">
            Configure automatic email labeling, draft writing style, and custom label rules.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-1 min-h-0">
          {/* Sidebar */}
          <div className="w-48 border-r border-border/30 p-2 space-y-1">
            {TABS.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  "w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm transition-colors text-left",
                  activeTab === tab.id
                    ? "bg-muted/50 text-foreground"
                    : "text-muted-foreground hover:bg-muted/30"
                )}
              >
                <tab.icon className={cn("h-4 w-4", tab.color)} />
                {tab.label}
              </button>
            ))}
          </div>

          {/* Content */}
          <div className="flex-1 p-6 overflow-y-auto max-h-[60vh]">
            {isLoading ? (
              <div className="flex items-center justify-center py-12">
                <CuteLoaderIcon className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : (
              <>
                {activeTab === 'auto-bcc' && (
                  <AutoBccTab
                    preferences={preferences}
                    isSaving={isSaving}
                    onUpdate={handleUpdate}
                  />
                )}
                {activeTab === 'auto-labels' && (
                  <AutoLabelsTab
                    preferences={preferences}
                    isSaving={isSaving}
                    onUpdate={handleUpdate}
                  />
                )}
                {activeTab === 'auto-reminders' && (
                  <AutoRemindersTab
                    preferences={preferences}
                    isSaving={isSaving}
                    onUpdate={handleUpdate}
                  />
                )}
                {activeTab === 'auto-drafts' && (
                  <AutoDraftsTab
                    preferences={preferences}
                    isSaving={isSaving}
                    onUpdate={handleUpdate}
                  />
                )}
              </>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
