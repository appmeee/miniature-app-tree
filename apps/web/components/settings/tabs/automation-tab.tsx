"use client";

import React from "react";
import { TabsContent } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import {
  CuteMailIcon,
  CuteTagIcon,
  CuteBellIcon,
  CuteEditIcon,
  CuteSparklesIcon,
  CutePlusIcon,
  CuteXIcon,
  CutePencilIcon,
} from "@/components/icons/cute-icons";
import { usePreferences, type CustomLabel } from "@/hooks/use-preferences";
import { LABEL_COLORS, builtInLabels, draftStyles } from "../constants";
import { SignatureEditor } from "../signature-editor";
import { AutoBccRules } from "../auto-bcc-rules";

export function AutomationTab() {
  const { preferences, isLoading, isSaving, updatePreferences } =
    usePreferences();
  const [newDomain, setNewDomain] = React.useState("");
  const [newEmail, setNewEmail] = React.useState("");
  const [newLabel, setNewLabel] = React.useState<Partial<CustomLabel>>({
    name: "",
    prompt: "",
    color: LABEL_COLORS[0],
  });
  const [showNewLabel, setShowNewLabel] = React.useState(false);

  const handleUpdate = async (
    updates: Parameters<typeof updatePreferences>[0],
  ) => {
    try {
      await updatePreferences(updates);
      toast.success("Settings saved");
    } catch {
      toast.error("Failed to save settings");
    }
  };

  const handleAddDomain = () => {
    if (!newDomain.trim()) return;
    const domain = newDomain.trim().toLowerCase().replace(/^@/, "");
    if (!domain.includes(".")) {
      toast.error("Please enter a valid domain");
      return;
    }
    const current = preferences?.autoBccExcludeDomains || [];
    if (current.includes(domain)) {
      toast.error("Domain already added");
      return;
    }
    handleUpdate({ autoBccExcludeDomains: [...current, domain] });
    setNewDomain("");
  };

  const handleAddEmail = () => {
    if (!newEmail.trim() || !newEmail.includes("@")) return;
    const email = newEmail.trim().toLowerCase();
    const current = preferences?.autoBccExcludeEmails || [];
    if (current.includes(email)) {
      toast.error("Email already added");
      return;
    }
    handleUpdate({ autoBccExcludeEmails: [...current, email] });
    setNewEmail("");
  };

  const handleAddCustomLabel = () => {
    if (!newLabel.name?.trim() || !newLabel.prompt?.trim()) {
      toast.error("Please fill in all fields");
      return;
    }
    const current = (preferences?.customLabels as CustomLabel[] | null) || [];
    const nameExists = current.some(
      (l) => l.name.toLowerCase() === newLabel.name!.trim().toLowerCase(),
    );
    if (nameExists) {
      toast.error("A label with this name already exists");
      return;
    }
    handleUpdate({
      customLabels: [
        ...current,
        {
          name: newLabel.name.trim(),
          prompt: newLabel.prompt.trim(),
          color: newLabel.color || LABEL_COLORS[0],
        },
      ],
    });
    setNewLabel({ name: "", prompt: "", color: LABEL_COLORS[0] });
    setShowNewLabel(false);
  };

  if (isLoading) {
    return (
      <TabsContent value="automation" className="space-y-6">
        <div className="flex items-center justify-center py-12">
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        </div>
      </TabsContent>
    );
  }

  return (
    <TabsContent value="automation" className="space-y-6">
      {/* Auto Bcc */}
      <div>
        <div className="flex items-center gap-2 mb-4">
          <CuteMailIcon className="h-5 w-5 text-blue-400" />
          <h3 className="text-lg font-medium">Auto Bcc</h3>
        </div>
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-medium">Enable Auto Bcc</p>
              <p className="text-sm text-muted-foreground">
                BCC your CRM on outgoing emails
              </p>
            </div>
            <Switch
              checked={preferences?.autoBccEnabled ?? false}
              onCheckedChange={(checked) =>
                handleUpdate({ autoBccEnabled: checked })
              }
              disabled={isSaving}
            />
          </div>

          <AnimatePresence>
            {preferences?.autoBccEnabled && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden"
              >
                <div className="space-y-4 p-1 -m-1">
                  <div>
                    <p className="text-sm font-medium mb-1">
                      CRM Email Address
                    </p>
                    <Input
                      type="email"
                      placeholder="crm@your-company.com"
                      value={preferences?.autoBccEmail || ""}
                      onChange={(e) =>
                        handleUpdate({ autoBccEmail: e.target.value || null })
                      }
                      className="max-w-sm"
                    />
                  </div>

                  <div>
                    <p className="text-sm font-medium mb-1">Exclude Domains</p>
                    <div className="flex gap-2 max-w-sm">
                      <Input
                        placeholder="internal-domain.com"
                        value={newDomain}
                        onChange={(e) => setNewDomain(e.target.value)}
                        onKeyDown={(e) =>
                          e.key === "Enter" && handleAddDomain()
                        }
                      />
                      <Button
                        variant="outline"
                        size="icon"
                        onClick={handleAddDomain}
                      >
                        <CutePlusIcon className="h-4 w-4" />
                      </Button>
                    </div>
                    {(preferences?.autoBccExcludeDomains?.length ?? 0) > 0 && (
                      <div className="flex flex-wrap gap-2 mt-2">
                        {preferences?.autoBccExcludeDomains?.map((domain) => (
                          <span
                            key={domain}
                            className="flex items-center gap-1 px-2 py-1 bg-muted rounded-md text-xs"
                          >
                            @{domain}
                            <button
                              onClick={() =>
                                handleUpdate({
                                  autoBccExcludeDomains:
                                    preferences.autoBccExcludeDomains.filter(
                                      (d) => d !== domain,
                                    ),
                                })
                              }
                            >
                              <CuteXIcon className="h-3 w-3" />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div>
                    <p className="text-sm font-medium mb-1">
                      Exclude Specific Emails
                    </p>
                    <div className="flex gap-2 max-w-sm">
                      <Input
                        type="email"
                        placeholder="no-reply@example.com"
                        value={newEmail}
                        onChange={(e) => setNewEmail(e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && handleAddEmail()}
                      />
                      <Button
                        variant="outline"
                        size="icon"
                        onClick={handleAddEmail}
                        disabled={!newEmail.includes("@")}
                      >
                        <CutePlusIcon className="h-4 w-4" />
                      </Button>
                    </div>
                    {(preferences?.autoBccExcludeEmails?.length ?? 0) > 0 && (
                      <div className="flex flex-wrap gap-2 mt-2">
                        {preferences?.autoBccExcludeEmails?.map((email) => (
                          <span
                            key={email}
                            className="flex items-center gap-1 px-2 py-1 bg-muted rounded-md text-xs"
                          >
                            {email}
                            <button
                              onClick={() =>
                                handleUpdate({
                                  autoBccExcludeEmails:
                                    preferences.autoBccExcludeEmails.filter(
                                      (e) => e !== email,
                                    ),
                                })
                              }
                            >
                              <CuteXIcon className="h-3 w-3" />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      <Separator />

      {/* Advanced Auto-BCC Rules */}
      <div>
        <AutoBccRules />
      </div>

      <Separator />

      {/* Auto Labels */}
      <div>
        <div className="flex items-center gap-2 mb-4">
          <CuteTagIcon className="h-5 w-5 text-purple-400" />
          <h3 className="text-lg font-medium">Auto Labels</h3>
        </div>
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-medium">Enable Auto Labels</p>
              <p className="text-sm text-muted-foreground">
                Automatically categorize emails
              </p>
            </div>
            <Switch
              checked={preferences?.autoLabelsEnabled ?? true}
              onCheckedChange={(checked) =>
                handleUpdate({ autoLabelsEnabled: checked })
              }
              disabled={isSaving}
            />
          </div>

          <AnimatePresence>
            {preferences?.autoLabelsEnabled && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden"
              >
                <div className="space-y-3 p-1 -m-1">
                  <p className="text-sm font-medium">Built-in Labels</p>
                  <div className="grid grid-cols-2 gap-2">
                    {builtInLabels.map((label) => (
                      <div
                        key={label.key}
                        className="flex items-center justify-between p-2 rounded-lg bg-muted/30"
                      >
                        <span className="text-sm">{label.name}</span>
                        <Switch
                          checked={preferences?.[label.key] ?? true}
                          onCheckedChange={(checked) =>
                            handleUpdate({ [label.key]: checked })
                          }
                          disabled={isSaving}
                        />
                      </div>
                    ))}
                  </div>

                  <div className="flex items-center justify-between mt-4">
                    <p className="text-sm font-medium flex items-center gap-1">
                      <CuteSparklesIcon className="h-3 w-3" />
                      Custom AI Labels
                    </p>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setShowNewLabel(true)}
                    >
                      <CutePlusIcon className="h-3 w-3 mr-1" />
                      Add
                    </Button>
                  </div>

                  {(
                    (preferences?.customLabels as CustomLabel[] | null) || []
                  ).map((label, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between p-2 rounded-lg bg-muted/30"
                    >
                      <div className="flex items-center gap-2">
                        <div
                          className="w-3 h-3 rounded-full"
                          style={{ backgroundColor: label.color }}
                        />
                        <span className="text-sm">{label.name}</span>
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7"
                        onClick={() =>
                          handleUpdate({
                            customLabels: (
                              (preferences?.customLabels as
                                | CustomLabel[]
                                | null) || []
                            ).filter((_, i) => i !== idx),
                          })
                        }
                      >
                        <CuteXIcon className="h-3 w-3" />
                      </Button>
                    </div>
                  ))}

                  {showNewLabel && (
                    <div className="p-3 rounded-lg border bg-background/50 space-y-2">
                      <div className="flex gap-2">
                        <Input
                          placeholder="Label name"
                          value={newLabel.name}
                          onChange={(e) =>
                            setNewLabel({ ...newLabel, name: e.target.value })
                          }
                          className="flex-1"
                        />
                        <div className="flex gap-1">
                          {LABEL_COLORS.slice(0, 5).map((color) => (
                            <button
                              key={color}
                              onClick={() =>
                                setNewLabel({ ...newLabel, color })
                              }
                              className={cn(
                                "w-6 h-6 rounded-full",
                                newLabel.color === color &&
                                  "ring-2 ring-white ring-offset-1 ring-offset-background",
                              )}
                              style={{ backgroundColor: color }}
                            />
                          ))}
                        </div>
                      </div>
                      <Textarea
                        placeholder="AI prompt: e.g., 'Apply to emails about invoices'"
                        value={newLabel.prompt}
                        onChange={(e) =>
                          setNewLabel({ ...newLabel, prompt: e.target.value })
                        }
                        rows={2}
                      />
                      <div className="flex justify-end gap-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setShowNewLabel(false)}
                        >
                          Cancel
                        </Button>
                        <Button size="sm" onClick={handleAddCustomLabel}>
                          Add Label
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      <Separator />

      {/* Auto Reminders */}
      <div>
        <div className="flex items-center gap-2 mb-4">
          <CuteBellIcon className="h-5 w-5 text-amber-400" />
          <h3 className="text-lg font-medium">Auto Reminders</h3>
        </div>
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-medium">Enable Auto Reminders</p>
              <p className="text-sm text-muted-foreground">
                Get reminded to follow up
              </p>
            </div>
            <Switch
              checked={preferences?.autoRemindersEnabled ?? true}
              onCheckedChange={(checked) =>
                handleUpdate({ autoRemindersEnabled: checked })
              }
              disabled={isSaving}
            />
          </div>

          <AnimatePresence>
            {preferences?.autoRemindersEnabled && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden"
              >
                <div className="space-y-2 p-1 -m-1">
                  <div className="flex items-center gap-2">
                    <p className="text-sm">Remind after</p>
                    <Input
                      type="number"
                      min={1}
                      max={30}
                      value={preferences?.defaultReminderDays ?? 3}
                      onChange={(e) =>
                        handleUpdate({
                          defaultReminderDays: parseInt(e.target.value) || 3,
                        })
                      }
                      className="w-16"
                    />
                    <p className="text-sm text-muted-foreground">
                      days without reply
                    </p>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      <Separator />

      {/* Auto Drafts */}
      <div>
        <div className="flex items-center gap-2 mb-4">
          <CuteEditIcon className="h-5 w-5 text-brand-400" />
          <h3 className="text-lg font-medium">Auto Drafts</h3>
        </div>
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-medium">Enable Auto Drafts</p>
              <p className="text-sm text-muted-foreground">
                AI-generated follow-up drafts
              </p>
            </div>
            <Switch
              checked={preferences?.autoDraftsEnabled ?? false}
              onCheckedChange={(checked) =>
                handleUpdate({ autoDraftsEnabled: checked })
              }
              disabled={isSaving}
            />
          </div>

          <AnimatePresence>
            {preferences?.autoDraftsEnabled && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden"
              >
                <div className="space-y-3 p-1 -m-1">
                  <div>
                    <p className="text-sm font-medium mb-2">Writing Style</p>
                    <div className="flex gap-2">
                      {draftStyles.map((style) => (
                        <Button
                          key={style.value}
                          variant={
                            preferences?.autoDraftStyle === style.value
                              ? "default"
                              : "outline"
                          }
                          size="sm"
                          onClick={() =>
                            handleUpdate({ autoDraftStyle: style.value })
                          }
                        >
                          {style.label}
                        </Button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <p className="text-sm font-medium mb-1">Custom Signature</p>
                    <Textarea
                      placeholder="Your signature for auto-drafted emails..."
                      value={preferences?.autoDraftSignature || ""}
                      onChange={(e) =>
                        handleUpdate({
                          autoDraftSignature: e.target.value || null,
                        })
                      }
                      rows={2}
                      spellCheck={false}
                      className="max-w-sm resize-none min-h-0 py-2 focus-visible:ring-0 focus-visible:ring-offset-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    />
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      <Separator />

      {/* Email Signatures */}
      <div>
        <div className="flex items-center gap-2 mb-4">
          <CutePencilIcon className="h-5 w-5 text-indigo-400" />
          <h3 className="text-lg font-medium">Email Signatures</h3>
        </div>
        <p className="text-sm text-muted-foreground mb-4">
          Create and manage signatures for your email accounts. Set defaults per
          channel.
        </p>
        <SignatureEditor />
      </div>
    </TabsContent>
  );
}
