"use client"

import React from 'react'
import DOMPurify from 'dompurify'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Separator } from '@/components/ui/separator'
import { motion, AnimatePresence } from 'framer-motion'
import { cn } from '@/lib/utils'
import { toast } from 'sonner'
import {
  CuteEditIcon,
  CutePlusIcon,
  CuteTrashIcon,
  CuteCheckIcon,
  CuteEyeIcon,
  CuteStarIcon,
} from '@/components/icons/cute-icons'
import { useSignatures, type EmailSignature, type CreateSignatureInput } from '@/hooks/use-signatures'
import { useTranslation } from '@/lib/i18n'

interface Channel {
  id: string
  name: string
  type: string
}

interface SignatureEditorProps {
  channels?: Channel[]
}

/**
 * Sanitizes HTML content using DOMPurify to prevent XSS attacks.
 * Only allows safe HTML tags and attributes for email signatures.
 */
function sanitizeHtml(html: string): string {
  return DOMPurify.sanitize(html, {
    ALLOWED_TAGS: ['div', 'p', 'span', 'a', 'br', 'strong', 'b', 'em', 'i', 'u', 'img', 'table', 'tr', 'td', 'th', 'tbody', 'thead'],
    ALLOWED_ATTR: ['href', 'src', 'alt', 'style', 'class', 'target', 'rel', 'width', 'height'],
    ALLOW_DATA_ATTR: false,
  })
}

export function SignatureEditor({ channels = [] }: SignatureEditorProps) {
  const { t } = useTranslation()
  const {
    signatures,
    isLoading,
    isSaving,
    createSignature,
    updateSignature,
    deleteSignature,
  } = useSignatures()

  const [editingSignature, setEditingSignature] = React.useState<EmailSignature | null>(null)
  const [isCreating, setIsCreating] = React.useState(false)
  const [showPreview, setShowPreview] = React.useState(false)
  const [formData, setFormData] = React.useState<CreateSignatureInput>({
    name: '',
    content: '',
    isDefault: false,
    channelId: null,
  })

  // Reset form when dialog closes
  const resetForm = () => {
    setFormData({
      name: '',
      content: '',
      isDefault: false,
      channelId: null,
    })
    setEditingSignature(null)
    setIsCreating(false)
    setShowPreview(false)
  }

  // Open create dialog
  const handleCreate = () => {
    resetForm()
    setIsCreating(true)
  }

  // Open edit dialog
  const handleEdit = (signature: EmailSignature) => {
    setFormData({
      name: signature.name,
      content: signature.content,
      isDefault: signature.isDefault,
      channelId: signature.channelId,
    })
    setEditingSignature(signature)
  }

  // Save signature (create or update)
  const handleSave = async () => {
    if (!formData.name.trim()) {
      toast.error(t('settings.signatures.toast.enterName'))
      return
    }
    if (!formData.content.trim()) {
      toast.error(t('settings.signatures.toast.enterContent'))
      return
    }

    try {
      if (editingSignature) {
        await updateSignature(editingSignature.id, formData)
        toast.success(t('settings.signatures.toast.updated'))
      } else {
        await createSignature(formData)
        toast.success(t('settings.signatures.toast.created'))
      }
      resetForm()
    } catch {
      // Error already handled in hook
    }
  }

  // Delete signature
  const handleDelete = async (id: string) => {
    try {
      await deleteSignature(id)
      toast.success(t('settings.signatures.toast.deleted'))
      if (editingSignature?.id === id) {
        resetForm()
      }
    } catch {
      // Error already handled in hook
    }
  }

  // Set signature as default
  const handleSetDefault = async (signature: EmailSignature) => {
    try {
      await updateSignature(signature.id, { isDefault: true })
      toast.success(t('settings.signatures.toast.defaultUpdated'))
    } catch {
      // Error already handled in hook
    }
  }

  const dialogOpen = isCreating || editingSignature !== null

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-8">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <CuteEditIcon className="h-5 w-5 text-emerald-400" />
          <h3 className="text-lg font-medium">{t('settings.signatures.title')}</h3>
        </div>
        <Button size="sm" onClick={handleCreate}>
          <CutePlusIcon className="h-4 w-4 mr-1" />
          {t('settings.signatures.newSignature')}
        </Button>
      </div>

      <p className="text-sm text-muted-foreground">
        {t('settings.signatures.description')}
      </p>

      {/* Signatures List */}
      <AnimatePresence mode="popLayout">
        {signatures.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-lg border border-dashed p-8 text-center"
          >
            <CuteEditIcon className="h-10 w-10 mx-auto text-muted-foreground/50" />
            <p className="mt-2 text-muted-foreground">{t('settings.signatures.noSignaturesYet')}</p>
            <Button variant="outline" size="sm" className="mt-4" onClick={handleCreate}>
              <CutePlusIcon className="h-4 w-4 mr-1" />
              {t('settings.signatures.createFirstSignature')}
            </Button>
          </motion.div>
        ) : (
          <div className="space-y-2">
            {signatures.map((signature) => (
              <motion.div
                key={signature.id}
                layout
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className={cn(
                  'group flex items-center justify-between p-3 rounded-lg border bg-card transition-colors',
                  signature.isDefault && 'ring-1 ring-primary/30 bg-primary/5'
                )}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex-shrink-0">
                    {signature.isDefault ? (
                      <CuteStarIcon className="h-5 w-5 text-amber-400" />
                    ) : (
                      <CuteEditIcon className="h-5 w-5 text-muted-foreground" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="font-medium truncate">{signature.name}</p>
                      {signature.isDefault && (
                        <span className="text-xs px-1.5 py-0.5 bg-primary/10 text-primary rounded">
                          {t('settings.signatures.default')}
                        </span>
                      )}
                    </div>
                    {signature.channelId && (
                      <p className="text-xs text-muted-foreground">
                        {t('settings.signatures.channel', { name: channels.find((c) => c.id === signature.channelId)?.name || signature.channelId })}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  {!signature.isDefault && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      onClick={() => handleSetDefault(signature)}
                      title={t('settings.signatures.setAsDefault')}
                    >
                      <CuteStarIcon className="h-4 w-4" />
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8"
                    onClick={() => handleEdit(signature)}
                  >
                    <CuteEditIcon className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-destructive hover:text-destructive"
                    onClick={() => handleDelete(signature.id)}
                  >
                    <CuteTrashIcon className="h-4 w-4" />
                  </Button>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </AnimatePresence>

      {/* Create/Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={(open) => !open && resetForm()}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {editingSignature ? t('settings.signatures.editSignature') : t('settings.signatures.createSignature')}
            </DialogTitle>
            <DialogDescription>
              {editingSignature
                ? t('settings.signatures.updateDescription')
                : t('settings.signatures.createDescription')}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            {/* Name */}
            <div className="space-y-2">
              <Label htmlFor="sig-name">{t('settings.signatures.signatureName')}</Label>
              <Input
                id="sig-name"
                placeholder={t('settings.signatures.signatureNamePlaceholder')}
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              />
            </div>

            {/* Channel Selector */}
            <div className="space-y-2">
              <Label>{t('settings.signatures.applyToChannel')}</Label>
              <Select
                value={formData.channelId || 'all'}
                onValueChange={(value) =>
                  setFormData({ ...formData, channelId: value === 'all' ? null : value })
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder={t('settings.signatures.allChannelsGlobal')} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t('settings.signatures.allChannelsGlobal')}</SelectItem>
                  {channels.map((channel) => (
                    <SelectItem key={channel.id} value={channel.id}>
                      {channel.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                {t('settings.signatures.channelOverrideNote')}
              </p>
            </div>

            {/* Content */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="sig-content">{t('settings.signatures.signatureContent')}</Label>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowPreview(!showPreview)}
                >
                  <CuteEyeIcon className="h-4 w-4 mr-1" />
                  {showPreview ? t('common.edit') : t('settings.signatures.preview')}
                </Button>
              </div>

              {showPreview ? (
                <div className="min-h-[150px] p-4 rounded-lg border bg-white dark:bg-zinc-900">
                  {/* Content is sanitized using DOMPurify before rendering */}
                  <div
                    dangerouslySetInnerHTML={{ __html: sanitizeHtml(formData.content) }}
                    className="prose prose-sm dark:prose-invert max-w-none"
                  />
                </div>
              ) : (
                <Textarea
                  id="sig-content"
                  placeholder={t('settings.signatures.enterHtmlPlaceholder')}
                  value={formData.content}
                  onChange={(e) => setFormData({ ...formData, content: e.target.value })}
                  rows={6}
                  className="font-mono text-sm"
                />
              )}
              <p className="text-xs text-muted-foreground">
                {t('settings.signatures.htmlSupported')}
              </p>
            </div>

            <Separator />

            {/* Set as Default */}
            <div className="flex items-center justify-between">
              <div>
                <Label htmlFor="sig-default">{t('settings.signatures.setDefault')}</Label>
                <p className="text-xs text-muted-foreground">
                  {formData.channelId
                    ? t('settings.signatures.defaultForChannel')
                    : t('settings.signatures.defaultForAll')}
                </p>
              </div>
              <Switch
                id="sig-default"
                checked={formData.isDefault}
                onCheckedChange={(checked) => setFormData({ ...formData, isDefault: checked })}
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={resetForm}>
              {t('common.cancel')}
            </Button>
            <Button onClick={handleSave} disabled={isSaving}>
              {isSaving ? (
                <span className="flex items-center gap-2">
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                  {t('settings.signatures.saving')}
                </span>
              ) : (
                <span className="flex items-center gap-1">
                  <CuteCheckIcon className="h-4 w-4" />
                  {editingSignature ? t('settings.signatures.update') : t('settings.signatures.create')}
                </span>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
