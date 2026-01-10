'use client'

import React from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  CuteKeyIcon,
  CutePlusIcon,
  CuteCopyIcon,
  CuteTrashIcon,
  CuteEyeIcon,
  CuteEyeOffIcon,
  CuteAlertIcon,
} from '@/components/icons/cute-icons'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'

interface ApiKey {
  id: string
  name: string
  keyPrefix: string
  scopes: string[]
  lastUsedAt: string | null
  expiresAt: string | null
  createdAt: string
}

interface CreateKeyResponse {
  id: string
  name: string
  key: string
  keyPrefix: string
  scopes: string[]
  expiresAt: string | null
  createdAt: string
  warning: string
}

const SCOPE_GROUPS = {
  Messages: [
    { scope: 'messages:read', label: 'Read messages' },
    { scope: 'messages:write', label: 'Send messages' },
    { scope: 'messages:delete', label: 'Delete messages' },
  ],
  Conversations: [
    { scope: 'conversations:read', label: 'List conversations' },
    { scope: 'conversations:write', label: 'Create conversations' },
  ],
  Contacts: [
    { scope: 'contacts:read', label: 'Read contacts' },
    { scope: 'contacts:write', label: 'Create/update contacts' },
  ],
  Agent: [
    { scope: 'agent:read', label: 'View pending actions' },
    { scope: 'agent:approve', label: 'Approve actions' },
    { scope: 'agent:reject', label: 'Reject actions' },
    { scope: 'agent:settings', label: 'Modify settings' },
  ],
  System: [
    { scope: 'sync:trigger', label: 'Trigger sync' },
    { scope: 'webhooks:manage', label: 'Manage webhooks' },
  ],
}

export function ApiKeysSection() {
  const [keys, setKeys] = React.useState<ApiKey[]>([])
  const [isLoading, setIsLoading] = React.useState(true)
  const [isCreateOpen, setIsCreateOpen] = React.useState(false)
  const [newKey, setNewKey] = React.useState<CreateKeyResponse | null>(null)
  const [showKey, setShowKey] = React.useState(false)
  const [formData, setFormData] = React.useState({
    name: '',
    scopes: [] as string[],
    expiresIn: 'never' as 'never' | '30d' | '90d' | '1y',
  })
  const [isCreating, setIsCreating] = React.useState(false)
  const [deletingId, setDeletingId] = React.useState<string | null>(null)

  // Fetch keys on mount
  React.useEffect(() => {
    fetchKeys()
  }, [])

  const fetchKeys = async () => {
    try {
      const res = await fetch('/api/v1/keys')
      if (res.ok) {
        const data = await res.json()
        setKeys(data.keys)
      }
    } catch (error) {
      console.error('Failed to fetch API keys:', error)
    } finally {
      setIsLoading(false)
    }
  }

  const handleCreate = async () => {
    if (!formData.name.trim()) {
      toast.error('Please enter a name for the key')
      return
    }
    if (formData.scopes.length === 0) {
      toast.error('Please select at least one scope')
      return
    }

    setIsCreating(true)
    try {
      const res = await fetch('/api/v1/keys', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      })

      if (res.ok) {
        const data = await res.json()
        setNewKey(data)
        fetchKeys()
        toast.success('API key created')
      } else {
        const error = await res.json()
        toast.error(error.error || 'Failed to create API key')
      }
    } catch {
      toast.error('Failed to create API key')
    } finally {
      setIsCreating(false)
    }
  }

  const handleDelete = async (keyId: string) => {
    setDeletingId(keyId)
    try {
      const res = await fetch(`/api/v1/keys/${keyId}`, { method: 'DELETE' })
      if (res.ok) {
        setKeys((prev) => prev.filter((k) => k.id !== keyId))
        toast.success('API key revoked')
      } else {
        toast.error('Failed to revoke API key')
      }
    } catch {
      toast.error('Failed to revoke API key')
    } finally {
      setDeletingId(null)
    }
  }

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text)
    toast.success('Copied to clipboard')
  }

  const toggleScope = (scope: string) => {
    setFormData((prev) => ({
      ...prev,
      scopes: prev.scopes.includes(scope)
        ? prev.scopes.filter((s) => s !== scope)
        : [...prev.scopes, scope],
    }))
  }

  const resetForm = () => {
    setFormData({ name: '', scopes: [], expiresIn: 'never' })
    setNewKey(null)
    setShowKey(false)
  }

  const formatDate = (dateStr: string | null) => {
    if (!dateStr) return 'Never'
    return new Date(dateStr).toLocaleDateString()
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-8">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <CuteKeyIcon className="h-5 w-5 text-muted-foreground" />
          <h3 className="text-lg font-medium">API Keys</h3>
        </div>
        <Button size="sm" onClick={() => setIsCreateOpen(true)}>
          <CutePlusIcon className="h-4 w-4 mr-1" />
          Create Key
        </Button>
      </div>

      <p className="text-sm text-muted-foreground">
        API keys allow external services like n8n and Zapier to access your account.
      </p>

      {keys.length === 0 ? (
        <div className="text-center py-8 text-muted-foreground">
          <CuteKeyIcon className="h-8 w-8 mx-auto mb-2 opacity-50" />
          <p>No API keys yet</p>
          <p className="text-xs">Create one to enable external integrations</p>
        </div>
      ) : (
        <div className="space-y-2">
          {keys.map((key) => (
            <div
              key={key.id}
              className="flex items-center justify-between p-3 rounded-lg border bg-card"
            >
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <p className="font-medium truncate">{key.name}</p>
                  <code className="text-xs bg-muted px-1.5 py-0.5 rounded">
                    {key.keyPrefix}...
                  </code>
                </div>
                <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground">
                  <span>{key.scopes.length} scopes</span>
                  <span>•</span>
                  <span>
                    {key.lastUsedAt
                      ? `Last used ${formatDate(key.lastUsedAt)}`
                      : 'Never used'}
                  </span>
                  {key.expiresAt && (
                    <>
                      <span>•</span>
                      <span>Expires {formatDate(key.expiresAt)}</span>
                    </>
                  )}
                </div>
              </div>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-destructive hover:text-destructive hover:bg-destructive/10"
                disabled={deletingId === key.id}
                onClick={() => handleDelete(key.id)}
              >
                {deletingId === key.id ? (
                  <div className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                ) : (
                  <CuteTrashIcon className="h-4 w-4" />
                )}
              </Button>
            </div>
          ))}
        </div>
      )}

      {/* Create Key Dialog */}
      <Dialog
        open={isCreateOpen}
        onOpenChange={(open) => {
          setIsCreateOpen(open)
          if (!open) resetForm()
        }}
      >
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {newKey ? 'API Key Created' : 'Create API Key'}
            </DialogTitle>
            <DialogDescription>
              {newKey
                ? 'Copy your key now. You won\'t be able to see it again.'
                : 'Create a new API key for external integrations.'}
            </DialogDescription>
          </DialogHeader>

          {newKey ? (
            <div className="space-y-4">
              <div className="p-4 rounded-lg border bg-amber-500/10 border-amber-500/20">
                <div className="flex items-start gap-2">
                  <CuteAlertIcon className="h-5 w-5 text-amber-500 mt-0.5" />
                  <div>
                    <p className="font-medium text-amber-500">Save this key</p>
                    <p className="text-sm text-muted-foreground mt-1">
                      This is the only time you'll see this key. Store it securely.
                    </p>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">Your API Key</label>
                <div className="flex gap-2">
                  <div className="flex-1 relative">
                    <Input
                      readOnly
                      value={showKey ? newKey.key : '•'.repeat(40)}
                      className="pr-10 font-mono text-sm"
                    />
                    <Button
                      variant="ghost"
                      size="icon"
                      className="absolute right-1 top-1/2 -translate-y-1/2 h-7 w-7"
                      onClick={() => setShowKey(!showKey)}
                    >
                      {showKey ? (
                        <CuteEyeOffIcon className="h-4 w-4" />
                      ) : (
                        <CuteEyeIcon className="h-4 w-4" />
                      )}
                    </Button>
                  </div>
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={() => handleCopy(newKey.key)}
                  >
                    <CuteCopyIcon className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              <DialogFooter>
                <Button onClick={() => setIsCreateOpen(false)}>Done</Button>
              </DialogFooter>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">Key Name</label>
                <Input
                  placeholder="e.g., n8n Production"
                  value={formData.name}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, name: e.target.value }))
                  }
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">Expiration</label>
                <Select
                  value={formData.expiresIn}
                  onValueChange={(value) =>
                    setFormData((prev) => ({
                      ...prev,
                      expiresIn: value as typeof formData.expiresIn,
                    }))
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="never">Never expires</SelectItem>
                    <SelectItem value="30d">30 days</SelectItem>
                    <SelectItem value="90d">90 days</SelectItem>
                    <SelectItem value="1y">1 year</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-3">
                <label className="text-sm font-medium">Permissions</label>
                {Object.entries(SCOPE_GROUPS).map(([group, scopes]) => (
                  <div key={group} className="space-y-2">
                    <p className="text-xs text-muted-foreground uppercase tracking-wide">
                      {group}
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      {scopes.map(({ scope, label }) => (
                        <label
                          key={scope}
                          className={cn(
                            'flex items-center gap-2 p-2 rounded-md border cursor-pointer transition-colors',
                            formData.scopes.includes(scope)
                              ? 'border-primary bg-primary/5'
                              : 'hover:bg-muted/50'
                          )}
                        >
                          <Checkbox
                            checked={formData.scopes.includes(scope)}
                            onCheckedChange={() => toggleScope(scope)}
                          />
                          <span className="text-sm">{label}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              <DialogFooter>
                <Button variant="outline" onClick={() => setIsCreateOpen(false)}>
                  Cancel
                </Button>
                <Button onClick={handleCreate} disabled={isCreating}>
                  {isCreating ? 'Creating...' : 'Create Key'}
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
