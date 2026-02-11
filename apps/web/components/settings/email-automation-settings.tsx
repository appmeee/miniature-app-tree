"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
} from "@/components/icons/cute-icons";
import { toast } from "sonner";
import { usePreferences, type CustomLabel } from "@/hooks/use-preferences";
import { useSignatures } from "@/hooks/use-signatures";
import { useTranslation } from "@/lib/i18n";

// ═══════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════

interface EmailAutomationSettingsProps {
  isOpen: boolean;
  onClose: () => void;
}

type Tab = "auto-bcc" | "auto-labels" | "auto-reminders" | "auto-drafts";

// ═══════════════════════════════════════════════════════════════════════════
// TABS CONFIGURATION
// ═══════════════════════════════════════════════════════════════════════════

const TABS_CONFIG = [
  {
    id: "auto-bcc" as const,
    labelKey: "autoBcc",
    icon: CuteMailIcon,
    color: "text-blue-400",
  },
  {
    id: "auto-labels" as const,
    labelKey: "autoLabels",
    icon: CuteTagIcon,
    color: "text-purple-400",
  },
  {
    id: "auto-reminders" as const,
    labelKey: "autoReminders",
    icon: CuteBellIcon,
    color: "text-amber-400",
  },
  {
    id: "auto-drafts" as const,
    labelKey: "autoDrafts",
    icon: CuteEditIcon,
    color: "text-brand-400",
  },
];

const LABEL_COLORS = [
  "#ef4444",
  "#f97316",
  "#eab308",
  "#22c55e",
  "#14b8a6",
  "#06b6d4",
  "#3b82f6",
  "#8b5cf6",
  "#ec4899",
  "#6b7280",
];

// ═══════════════════════════════════════════════════════════════════════════
// TOGGLE SWITCH COMPONENT
// ═══════════════════════════════════════════════════════════════════════════

function ToggleSwitch({
  enabled,
  onToggle,
  disabled,
}: {
  enabled: boolean;
  onToggle: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      disabled={disabled}
      className={cn(
        "relative w-11 h-6 rounded-full transition-colors",
        enabled ? "bg-brand-500" : "bg-muted/50",
        disabled && "opacity-50 cursor-not-allowed",
      )}
    >
      <motion.div
        layout
        transition={{ type: "spring", stiffness: 500, damping: 30 }}
        className={cn(
          "absolute top-1 w-4 h-4 rounded-full bg-white shadow-sm",
          enabled ? "left-6" : "left-1",
        )}
      />
    </button>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// AUTO BCC TAB
// ═══════════════════════════════════════════════════════════════════════════

function AutoBccTab({
  preferences,
  isSaving,
  onUpdate,
}: {
  preferences: ReturnType<typeof usePreferences>["preferences"];
  isSaving: boolean;
  onUpdate: (
    updates: Parameters<
      ReturnType<typeof usePreferences>["updatePreferences"]
    >[0],
  ) => Promise<void>;
}) {
  const { t } = useTranslation();
  const [newDomain, setNewDomain] = useState("");
  const [newEmail, setNewEmail] = useState("");

  const handleAddDomain = () => {
    if (!newDomain.trim()) return;
    const domain = newDomain.trim().toLowerCase().replace(/^@/, "");
    if (!domain.includes(".")) {
      toast.error(t("settings.autoBcc.toast.validDomain"));
      return;
    }
    const current = preferences?.autoBccExcludeDomains || [];
    if (current.includes(domain)) {
      toast.error(t("settings.autoBcc.toast.domainAdded"));
      return;
    }
    onUpdate({ autoBccExcludeDomains: [...current, domain] });
    setNewDomain("");
  };

  const handleRemoveDomain = (domain: string) => {
    const current = preferences?.autoBccExcludeDomains || [];
    onUpdate({ autoBccExcludeDomains: current.filter((d) => d !== domain) });
  };

  const handleAddEmail = () => {
    if (!newEmail.trim() || !newEmail.includes("@")) return;
    const email = newEmail.trim().toLowerCase();
    const current = preferences?.autoBccExcludeEmails || [];
    if (current.includes(email)) {
      toast.error(t("settings.autoBcc.toast.emailAdded"));
      return;
    }
    onUpdate({ autoBccExcludeEmails: [...current, email] });
    setNewEmail("");
  };

  const handleRemoveEmail = (email: string) => {
    const current = preferences?.autoBccExcludeEmails || [];
    onUpdate({ autoBccExcludeEmails: current.filter((e) => e !== email) });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-medium">{t("settings.autoBcc.enableAutoBcc")}</h3>
          <p className="text-sm text-muted-foreground">
            {t("settings.autoBcc.fullDescription")}
          </p>
        </div>
        <ToggleSwitch
          enabled={preferences?.autoBccEnabled ?? false}
          onToggle={() =>
            onUpdate({ autoBccEnabled: !preferences?.autoBccEnabled })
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
            className="space-y-5 overflow-hidden"
          >
            {/* CRM Email */}
            <div>
              <label className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium mb-1.5 block">
                {t("settings.autoBcc.crmEmailAddress")}
              </label>
              <Input
                type="email"
                placeholder={t("settings.autoBcc.crmEmailPlaceholder")}
                value={preferences?.autoBccEmail || ""}
                onChange={(e) =>
                  onUpdate({ autoBccEmail: e.target.value || null })
                }
                className="bg-transparent border-border/30 focus:border-brand-500/50"
              />
              <p className="text-xs text-muted-foreground mt-1">
                {t("settings.autoBcc.allOutgoingBcc")}
              </p>
            </div>

            {/* Exclude Domains */}
            <div>
              <label className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium mb-1.5 block">
                {t("settings.autoBcc.excludeDomains")}
              </label>
              <div className="flex gap-2">
                <Input
                  placeholder={t("settings.autoBcc.excludeDomainsPlaceholder")}
                  value={newDomain}
                  onChange={(e) => setNewDomain(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleAddDomain()}
                  className="bg-transparent border-border/30 focus:border-brand-500/50"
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
                {t("settings.autoBcc.excludeEmails")}
              </label>
              <div className="flex gap-2">
                <Input
                  type="email"
                  placeholder={t("settings.autoBcc.excludeEmailsPlaceholder")}
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleAddEmail()}
                  className="bg-transparent border-border/30 focus:border-brand-500/50"
                />
                <Button
                  variant="ghost"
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
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// AUTO LABELS TAB
// ═══════════════════════════════════════════════════════════════════════════

function AutoLabelsTab({
  preferences,
  isSaving,
  onUpdate,
}: {
  preferences: ReturnType<typeof usePreferences>["preferences"];
  isSaving: boolean;
  onUpdate: (
    updates: Parameters<
      ReturnType<typeof usePreferences>["updatePreferences"]
    >[0],
  ) => Promise<void>;
}) {
  const { t } = useTranslation();
  const [newLabel, setNewLabel] = useState<Partial<CustomLabel>>({
    name: "",
    prompt: "",
    color: LABEL_COLORS[0],
  });
  const [showNewLabel, setShowNewLabel] = useState(false);

  const builtInLabels = [
    {
      key: "autoLabelMarketing" as const,
      nameKey: "marketing",
      descKey: "marketingDesc",
    },
    { key: "autoLabelNews" as const, nameKey: "news", descKey: "newsDesc" },
    { key: "autoLabelPitch" as const, nameKey: "pitch", descKey: "pitchDesc" },
    {
      key: "autoLabelSocial" as const,
      nameKey: "social",
      descKey: "socialDesc",
    },
  ];

  const handleAddCustomLabel = () => {
    if (!newLabel.name?.trim() || !newLabel.prompt?.trim()) {
      toast.error(t("settings.autoLabels.toast.fillAllFields"));
      return;
    }
    const current = (preferences?.customLabels as CustomLabel[] | null) || [];
    onUpdate({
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

  const handleRemoveCustomLabel = (index: number) => {
    const current = (preferences?.customLabels as CustomLabel[] | null) || [];
    onUpdate({ customLabels: current.filter((_, i) => i !== index) });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-medium">
            {t("settings.autoLabels.enableAutoLabels")}
          </h3>
          <p className="text-sm text-muted-foreground">
            {t("settings.autoLabels.fullDescription")}
          </p>
        </div>
        <ToggleSwitch
          enabled={preferences?.autoLabelsEnabled ?? true}
          onToggle={() =>
            onUpdate({ autoLabelsEnabled: !preferences?.autoLabelsEnabled })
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
            className="space-y-5 overflow-hidden"
          >
            {/* Built-in Labels */}
            <div>
              <label className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium mb-3 block">
                {t("settings.autoLabels.builtInLabels")}
              </label>
              <div className="space-y-2">
                {builtInLabels.map((label) => (
                  <div
                    key={label.key}
                    className="flex items-center justify-between p-3 rounded-lg bg-muted/20"
                  >
                    <div>
                      <span className="font-medium text-sm">
                        {t(`settings.autoLabels.labels.${label.nameKey}`)}
                      </span>
                      <p className="text-xs text-muted-foreground">
                        {t(`settings.autoLabels.labels.${label.descKey}`)}
                      </p>
                    </div>
                    <ToggleSwitch
                      enabled={preferences?.[label.key] ?? true}
                      onToggle={() =>
                        onUpdate({ [label.key]: !preferences?.[label.key] })
                      }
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
                  {t("settings.autoLabels.customAiLabels")}
                </label>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowNewLabel(true)}
                  className="text-xs"
                >
                  <CutePlusIcon className="h-3 w-3 mr-1" />
                  {t("settings.autoLabels.addLabel")}
                </Button>
              </div>

              <div className="space-y-2">
                {(
                  (preferences?.customLabels as CustomLabel[] | null) || []
                ).map((label, index) => (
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
                        <span className="font-medium text-sm">
                          {label.name}
                        </span>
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
                          placeholder={t(
                            "settings.autoLabels.labelNamePlaceholder",
                          )}
                          value={newLabel.name}
                          onChange={(e) =>
                            setNewLabel({ ...newLabel, name: e.target.value })
                          }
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
                              newLabel.color === color &&
                                "ring-2 ring-white ring-offset-2 ring-offset-background scale-110",
                            )}
                            style={{ backgroundColor: color }}
                          />
                        ))}
                      </div>
                    </div>
                    <Textarea
                      placeholder={t("settings.autoLabels.aiPromptPlaceholder")}
                      value={newLabel.prompt}
                      onChange={(e) =>
                        setNewLabel({ ...newLabel, prompt: e.target.value })
                      }
                      rows={2}
                      className="bg-transparent border-border/30 resize-none"
                    />
                    <div className="flex justify-end gap-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setShowNewLabel(false)}
                      >
                        {t("common.cancel")}
                      </Button>
                      <Button
                        size="sm"
                        onClick={handleAddCustomLabel}
                        className="bg-brand-500 hover:bg-brand-600"
                      >
                        {t("settings.autoLabels.addLabel")}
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
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// AUTO REMINDERS TAB
// ═══════════════════════════════════════════════════════════════════════════

function AutoRemindersTab({
  preferences,
  isSaving,
  onUpdate,
}: {
  preferences: ReturnType<typeof usePreferences>["preferences"];
  isSaving: boolean;
  onUpdate: (
    updates: Parameters<
      ReturnType<typeof usePreferences>["updatePreferences"]
    >[0],
  ) => Promise<void>;
}) {
  const { t } = useTranslation();
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-medium">
            {t("settings.autoReminders.enableAutoReminders")}
          </h3>
          <p className="text-sm text-muted-foreground">
            {t("settings.autoReminders.fullDescription")}
          </p>
        </div>
        <ToggleSwitch
          enabled={preferences?.autoRemindersEnabled ?? true}
          onToggle={() =>
            onUpdate({
              autoRemindersEnabled: !preferences?.autoRemindersEnabled,
            })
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
            className="space-y-5 overflow-hidden"
          >
            <div>
              <label className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium mb-1.5 block">
                {t("settings.autoReminders.defaultReminderTime")}
              </label>
              <div className="flex items-center gap-3">
                <Input
                  type="number"
                  min={1}
                  max={30}
                  value={preferences?.defaultReminderDays ?? 3}
                  onChange={(e) =>
                    onUpdate({
                      defaultReminderDays: parseInt(e.target.value) || 3,
                    })
                  }
                  className="w-20 bg-transparent border-border/30 focus:border-brand-500/50"
                />
                <span className="text-sm text-muted-foreground">
                  {t("settings.autoReminders.daysAfterSending")}
                </span>
              </div>
              <p className="text-xs text-muted-foreground mt-2">
                {t("settings.autoReminders.reminderExplanation")}
              </p>
            </div>

            <div className="p-4 rounded-lg bg-amber-500/10 border border-amber-500/20">
              <p className="text-sm text-amber-200">
                <strong>{t("settings.autoReminders.proTip")}</strong>{" "}
                {t("settings.autoReminders.proTipText")}
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// AUTO DRAFTS TAB
// ═══════════════════════════════════════════════════════════════════════════

function AutoDraftsTab({
  preferences,
  isSaving,
  onUpdate,
}: {
  preferences: ReturnType<typeof usePreferences>["preferences"];
  isSaving: boolean;
  onUpdate: (
    updates: Parameters<
      ReturnType<typeof usePreferences>["updatePreferences"]
    >[0],
  ) => Promise<void>;
}) {
  const { t } = useTranslation();
  const { signatures, isLoading: signaturesLoading } = useSignatures();
  const [selectedSignatureId, setSelectedSignatureId] = useState<string | null>(
    preferences?.autoDraftSignatureId || null,
  );

  // Sync selected signature when preferences load
  useEffect(() => {
    if (preferences?.autoDraftSignatureId !== undefined) {
      setSelectedSignatureId(preferences.autoDraftSignatureId || null);
    }
  }, [preferences?.autoDraftSignatureId]);

  // Auto-select default signature if none selected and signatures exist
  useEffect(() => {
    if (!selectedSignatureId && signatures.length > 0) {
      const defaultSig = signatures.find((s) => s.isDefault);
      if (defaultSig) {
        setSelectedSignatureId(defaultSig.id);
        onUpdate({ autoDraftSignatureId: defaultSig.id });
      }
    }
  }, [signatures, selectedSignatureId, onUpdate]);

  const handleSignatureSelect = (signatureId: string | null) => {
    setSelectedSignatureId(signatureId);
    onUpdate({ autoDraftSignatureId: signatureId });
  };

  const selectedSignature = signatures.find(
    (s) => s.id === selectedSignatureId,
  );

  const writingStyles = [
    { value: "professional" as const, labelKey: "professional" },
    { value: "casual" as const, labelKey: "casual" },
    { value: "formal" as const, labelKey: "formal" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-medium">
            {t("settings.autoDrafts.enableAutoDrafts")}
          </h3>
          <p className="text-sm text-muted-foreground">
            {t("settings.autoDrafts.description")}
          </p>
        </div>
        <ToggleSwitch
          enabled={preferences?.autoDraftsEnabled ?? false}
          onToggle={() =>
            onUpdate({ autoDraftsEnabled: !preferences?.autoDraftsEnabled })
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
            className="space-y-5 overflow-hidden"
          >
            {/* Writing Style */}
            <div>
              <label className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium mb-3 block">
                {t("settings.autoDrafts.writingStyle")}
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
                        : "bg-muted/30 text-foreground hover:bg-muted/50",
                    )}
                  >
                    {t(`settings.autoDrafts.styles.${style.labelKey}`)}
                  </button>
                ))}
              </div>
            </div>

            {/* Signature Selector */}
            <div>
              <label className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium mb-2 block">
                {t("settings.autoDrafts.emailSignature")}
              </label>

              {signaturesLoading ? (
                <div className="flex items-center gap-2 py-3 text-muted-foreground">
                  <CuteLoaderIcon className="w-4 h-4 animate-spin" />
                  <span className="text-sm">
                    {t("settings.autoDrafts.loadingSignatures")}
                  </span>
                </div>
              ) : signatures.length === 0 ? (
                <div className="p-4 rounded-lg border border-dashed border-border/50 bg-muted/10">
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-full bg-muted/30 flex items-center justify-center shrink-0">
                      <CuteEditIcon className="w-5 h-5 text-muted-foreground" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-foreground">
                        {t("settings.autoDrafts.noSignaturesYet")}
                      </p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {t("settings.autoDrafts.noSignaturesDescription")}
                      </p>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  {/* Signature dropdown buttons */}
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => handleSignatureSelect(null)}
                      className={cn(
                        "px-3 py-2 rounded-lg text-sm font-medium transition-all",
                        !selectedSignatureId
                          ? "bg-foreground text-background"
                          : "bg-muted/30 text-muted-foreground hover:bg-muted/50",
                      )}
                    >
                      {t("settings.autoDrafts.noSignature")}
                    </button>
                    {signatures.map((sig) => (
                      <button
                        key={sig.id}
                        type="button"
                        onClick={() => handleSignatureSelect(sig.id)}
                        className={cn(
                          "px-3 py-2 rounded-lg text-sm font-medium transition-all flex items-center gap-2",
                          selectedSignatureId === sig.id
                            ? "bg-foreground text-background"
                            : "bg-muted/30 text-muted-foreground hover:bg-muted/50",
                        )}
                      >
                        {sig.name}
                        {sig.isDefault && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-brand-500/20 text-brand-400">
                            {t("settings.signatures.default")}
                          </span>
                        )}
                      </button>
                    ))}
                  </div>

                  {/* Selected signature preview */}
                  {selectedSignature && (
                    <motion.div
                      initial={{ opacity: 0, y: -8 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="p-4 rounded-lg bg-muted/20 border border-border/30"
                    >
                      <label className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium mb-2 block">
                        {t("settings.signatures.preview")}
                      </label>
                      <div className="text-sm text-foreground whitespace-pre-wrap">
                        {selectedSignature.content}
                      </div>
                    </motion.div>
                  )}
                </div>
              )}
            </div>

            <div className="p-4 rounded-lg bg-brand-500/10 border border-brand-500/20">
              <p className="text-sm text-brand-300">
                <strong>{t("settings.autoDrafts.howItWorks")}</strong>{" "}
                {t("settings.autoDrafts.howItWorksText")}
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// MAIN COMPONENT
// ═══════════════════════════════════════════════════════════════════════════

export function EmailAutomationSettings({
  isOpen,
  onClose,
}: EmailAutomationSettingsProps) {
  const { t } = useTranslation();
  const { preferences, isLoading, isSaving, updatePreferences } =
    usePreferences();
  const [activeTab, setActiveTab] = useState<Tab>("auto-bcc");

  const handleUpdate = async (
    updates: Parameters<typeof updatePreferences>[0],
  ) => {
    try {
      await updatePreferences(updates);
      toast.success(t("settings.toast.settingsSaved"));
    } catch {
      toast.error(t("settings.toast.failedToSave"));
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-[600px] p-0 gap-0 bg-background/95 backdrop-blur-xl border-border/50 max-h-[85vh] overflow-hidden">
        <DialogHeader className="px-6 pt-6 pb-4 border-b border-border/30">
          <DialogTitle className="flex items-center gap-2 text-lg">
            <CuteSettingsIcon className="h-5 w-5 text-brand-500" />
            {t("settings.emailAutomation.title")}
          </DialogTitle>
          <DialogDescription className="sr-only">
            {t("settings.emailAutomation.description")}
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-1 min-h-0">
          {/* Sidebar */}
          <div className="w-48 border-r border-border/30 p-2 space-y-1">
            {TABS_CONFIG.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  "w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm transition-colors text-left",
                  activeTab === tab.id
                    ? "bg-muted/50 text-foreground"
                    : "text-muted-foreground hover:bg-muted/30",
                )}
              >
                <tab.icon className={cn("h-4 w-4", tab.color)} />
                {t(`settings.emailAutomation.tabs.${tab.labelKey}`)}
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
                {activeTab === "auto-bcc" && (
                  <AutoBccTab
                    preferences={preferences}
                    isSaving={isSaving}
                    onUpdate={handleUpdate}
                  />
                )}
                {activeTab === "auto-labels" && (
                  <AutoLabelsTab
                    preferences={preferences}
                    isSaving={isSaving}
                    onUpdate={handleUpdate}
                  />
                )}
                {activeTab === "auto-reminders" && (
                  <AutoRemindersTab
                    preferences={preferences}
                    isSaving={isSaving}
                    onUpdate={handleUpdate}
                  />
                )}
                {activeTab === "auto-drafts" && (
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
  );
}
