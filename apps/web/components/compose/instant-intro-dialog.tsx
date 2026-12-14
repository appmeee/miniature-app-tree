"use client";

/**
 * Instant Intro Dialog
 *
 * Select two contacts and generate an AI-powered introduction email.
 * Features:
 * - Contact search and selection
 * - AI-generated intro preview
 * - Customizable tone and context
 * - Edit before sending
 */

import { useState, useCallback, useMemo, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Edit3, Mail, Building2, Briefcase } from "lucide-react";
import {
  CuteUsersIcon,
  CuteSparklesIcon,
  CuteSendIcon,
  CuteArrowRightIcon,
  CuteSearchIcon,
  CuteXIcon,
  CuteCheckIcon,
  CuteCopyIcon,
  CuteRefreshCwIcon,
  CuteLoaderIcon,
  CuteChevronDownIcon,
} from "@/components/icons";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/lib/i18n/context";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import {
  aiConnectionFailureIn,
  useAIConnectionNotice,
} from "@/hooks/use-ai-connection-notice";

/**
 * Contact type matching the API response
 */
interface Contact {
  id: string;
  name: string | null;
  email: string | null;
  avatarUrl: string | null;
  metadata?: {
    company?: string;
    role?: string;
    title?: string;
    platforms?: string[];
    [key: string]: unknown;
  } | null;
  conversationCount?: number;
}

/**
 * Generated intro response
 */
interface GeneratedIntro {
  subject: string;
  body: string;
  htmlBody?: string;
  confidence: number;
  reasoning?: string;
}

type IntroTone = "professional" | "friendly" | "casual" | "formal";

interface InstantIntroDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Pre-selected first contact */
  initialContact1?: Contact;
  /** Pre-selected second contact */
  initialContact2?: Contact;
  /** Callback when intro is sent */
  onSend?: (data: {
    recipients: string[];
    subject: string;
    body: string;
  }) => Promise<void>;
  /** User's name for signing off */
  senderName?: string;
}

type Step = "select" | "generate" | "preview";

// Tone options will be populated with translations in component
function getToneOptions(
  t: (key: string) => string,
): { value: IntroTone; label: string; description: string }[] {
  return [
    {
      value: "professional",
      label: t("compose.tones.professional"),
      description: t("compose.tones.professionalDesc"),
    },
    {
      value: "friendly",
      label: t("compose.tones.friendly"),
      description: t("compose.tones.friendlyDesc"),
    },
    {
      value: "casual",
      label: t("compose.tones.casual"),
      description: t("compose.tones.casualDesc"),
    },
    {
      value: "formal",
      label: t("compose.tones.formal"),
      description: t("compose.tones.formalDesc"),
    },
  ];
}

export function InstantIntroDialog({
  open,
  onOpenChange,
  initialContact1,
  initialContact2,
  onSend,
  senderName,
}: InstantIntroDialogProps) {
  const { t } = useTranslation();
  const TONE_OPTIONS = getToneOptions(t);
  const aiConnectionNotice = useAIConnectionNotice();

  // State
  const [step, setStep] = useState<Step>("select");
  const [contact1, setContact1] = useState<Contact | null>(
    initialContact1 || null,
  );
  const [contact2, setContact2] = useState<Contact | null>(
    initialContact2 || null,
  );
  const [context, setContext] = useState("");
  const [tone, setTone] = useState<IntroTone>("professional");
  const [intro, setIntro] = useState<GeneratedIntro | null>(null);
  const [editedBody, setEditedBody] = useState("");
  const [editedSubject, setEditedSubject] = useState("");
  const [isEditing, setIsEditing] = useState(false);

  // Loading states
  const [isLoading, setIsLoading] = useState(false);
  const [isSending, setIsSending] = useState(false);

  // Contact search
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [loadingContacts, setLoadingContacts] = useState(false);
  const [selectingFor, setSelectingFor] = useState<1 | 2 | null>(null);
  const [copied, setCopied] = useState(false);

  // Reset state when dialog closes
  useEffect(() => {
    if (!open) {
      setStep("select");
      setContact1(initialContact1 || null);
      setContact2(initialContact2 || null);
      setContext("");
      setTone("professional");
      setIntro(null);
      setEditedBody("");
      setEditedSubject("");
      setIsEditing(false);
      setSearchQuery("");
      setSelectingFor(null);
    }
  }, [open, initialContact1, initialContact2]);

  // Fetch contacts
  const fetchContacts = useCallback(async (query: string) => {
    setLoadingContacts(true);
    try {
      const params = new URLSearchParams({
        search: query,
        limit: "20",
        sortBy: "recent",
      });
      const response = await fetch(`/api/contacts?${params}`);
      if (!response.ok) throw new Error("Failed to fetch contacts");
      const data = await response.json();
      // Filter contacts that have email addresses
      setContacts(data.contacts.filter((c: Contact) => c.email));
    } catch (error) {
      console.error("Error fetching contacts:", error);
      toast.error(t("compose.instantIntro.errors.failedToLoad"));
    } finally {
      setLoadingContacts(false);
    }
  }, []);

  // Debounced search
  useEffect(() => {
    if (selectingFor === null) return;
    const timer = setTimeout(() => {
      fetchContacts(searchQuery);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery, selectingFor, fetchContacts]);

  // Filter out already selected contacts
  const availableContacts = useMemo(() => {
    const selectedIds = [contact1?.id, contact2?.id].filter(Boolean);
    return contacts.filter((c) => !selectedIds.includes(c.id));
  }, [contacts, contact1, contact2]);

  // Generate intro
  const handleGenerate = async () => {
    if (!contact1 || !contact2) return;

    setIsLoading(true);
    try {
      // Check if either contact is a manual entry (not from database)
      const isContact1Manual = contact1.id.startsWith("manual-");
      const isContact2Manual = contact2.id.startsWith("manual-");

      // If either contact is manual, use inline contact mode
      // The API supports inline contacts for non-database contacts
      const requestBody =
        isContact1Manual || isContact2Manual
          ? {
              contact1: {
                name: contact1.name || contact1.email || "",
                email: contact1.email!,
                company: contact1.metadata?.company,
                role: contact1.metadata?.role,
              },
              contact2: {
                name: contact2.name || contact2.email || "",
                email: contact2.email!,
                company: contact2.metadata?.company,
                role: contact2.metadata?.role,
              },
              context: context || undefined,
              tone,
              senderName,
            }
          : {
              contactId1: contact1.id,
              contactId2: contact2.id,
              context: context || undefined,
              tone,
              senderName,
              includeConversationContext: true,
            };

      const response = await fetch("/api/ai/instant-intro", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(requestBody),
      });

      if (!response.ok) {
        const error = await response.json();
        const connectionFailure = aiConnectionFailureIn(error);
        if (connectionFailure) {
          aiConnectionNotice.show(connectionFailure);
          return;
        }
        throw new Error(error.error || "Failed to generate intro");
      }

      const data = await response.json();
      setIntro(data.intro);
      setEditedBody(data.intro.body);
      setEditedSubject(data.intro.subject);
      setStep("preview");
    } catch (error) {
      console.error("Generate intro error:", error);
      toast.error(
        error instanceof Error
          ? error.message
          : t("compose.instantIntro.errors.failedToGenerate"),
      );
    } finally {
      setIsLoading(false);
    }
  };

  // Regenerate intro
  const handleRegenerate = async () => {
    setIsEditing(false);
    await handleGenerate();
  };

  // Send intro
  const handleSend = async () => {
    if (!contact1?.email || !contact2?.email) return;

    setIsSending(true);
    try {
      if (onSend) {
        await onSend({
          recipients: [contact1.email, contact2.email],
          subject: isEditing ? editedSubject : intro?.subject || "",
          body: isEditing ? editedBody : intro?.body || "",
        });
      } else {
        // Default: send via email API
        const response = await fetch("/api/messages/send", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            to: [contact1.email, contact2.email],
            subject: isEditing ? editedSubject : intro?.subject,
            body: isEditing ? editedBody : intro?.body,
            targetPlatform: "gmail",
          }),
        });

        if (!response.ok) {
          throw new Error("Failed to send email");
        }
      }

      toast.success(t("compose.instantIntro.success.introSent"), {
        description: t("compose.instantIntro.success.emailSentTo", {
          name1: contact1.name || contact1.email,
          name2: contact2.name || contact2.email,
        }),
      });
      onOpenChange(false);
    } catch (error) {
      console.error("Send intro error:", error);
      toast.error(t("compose.instantIntro.errors.failedToSend"));
    } finally {
      setIsSending(false);
    }
  };

  // Copy to clipboard
  const handleCopy = () => {
    const text = isEditing ? editedBody : intro?.body || "";
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    toast.success(t("compose.instantIntro.success.copiedToClipboard"));
  };

  // Select contact
  const handleSelectContact = (contact: Contact) => {
    if (selectingFor === 1) {
      setContact1(contact);
    } else if (selectingFor === 2) {
      setContact2(contact);
    }
    setSelectingFor(null);
    setSearchQuery("");
  };

  // Get initials
  const getInitials = (name: string | null, email: string | null) => {
    if (name) {
      return name
        .split(" ")
        .map((n) => n[0])
        .join("")
        .substring(0, 2)
        .toUpperCase();
    }
    if (email) {
      return email.substring(0, 2).toUpperCase();
    }
    return "?";
  };

  // Can proceed to generate
  const canGenerate = contact1 && contact2 && contact1.email && contact2.email;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl bg-white dark:bg-zinc-900 border-gray-200 dark:border-zinc-800 max-h-[90vh] overflow-hidden flex flex-col z-[10001]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-gray-900 dark:text-zinc-100">
            <div className="p-1.5 rounded-lg bg-brand-500/10">
              <CuteUsersIcon className="w-5 h-5 text-brand-500" />
            </div>
            {t("compose.instantIntro.title")}
          </DialogTitle>
          <DialogDescription className="text-gray-500 dark:text-zinc-500">
            {step === "select" && t("compose.instantIntro.selectContacts")}
            {step === "generate" && t("compose.instantIntro.addContext")}
            {step === "preview" && t("compose.instantIntro.reviewAndSend")}
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-hidden">
          <AnimatePresence mode="wait">
            {/* Step 1: Select Contacts */}
            {step === "select" && (
              <motion.div
                key="select"
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                className="space-y-4"
              >
                {/* Contact Selection */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Contact 1 */}
                  <ContactSelector
                    label={t("compose.instantIntro.firstContact")}
                    contact={contact1}
                    isSelecting={selectingFor === 1}
                    onStartSelect={() => {
                      setSelectingFor(1);
                      fetchContacts("");
                    }}
                    onClear={() => setContact1(null)}
                    getInitials={getInitials}
                  />

                  {/* Arrow */}
                  <div className="hidden sm:flex items-center justify-center absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-10">
                    <div className="w-10 h-10 rounded-full bg-brand-500/10 flex items-center justify-center">
                      <CuteArrowRightIcon className="w-5 h-5 text-brand-500" />
                    </div>
                  </div>

                  {/* Contact 2 */}
                  <ContactSelector
                    label={t("compose.instantIntro.secondContact")}
                    contact={contact2}
                    isSelecting={selectingFor === 2}
                    onStartSelect={() => {
                      setSelectingFor(2);
                      fetchContacts("");
                    }}
                    onClear={() => setContact2(null)}
                    getInitials={getInitials}
                  />
                </div>

                {/* Contact Search Dropdown */}
                <AnimatePresence>
                  {selectingFor !== null && (
                    <motion.div
                      initial={{ opacity: 0, y: -10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                      className="border border-gray-200 dark:border-zinc-700 rounded-lg overflow-hidden"
                    >
                      {/* Search Input */}
                      <div className="p-2 border-b border-gray-200 dark:border-zinc-700">
                        <div className="relative">
                          <CuteSearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                          <Input
                            placeholder={t(
                              "compose.instantIntro.searchContacts",
                            )}
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="pl-9"
                            autoFocus
                          />
                          <button
                            onClick={() => setSelectingFor(null)}
                            className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded hover:bg-gray-100 dark:hover:bg-zinc-800"
                          >
                            <CuteXIcon className="w-4 h-4 text-gray-400" />
                          </button>
                        </div>
                      </div>

                      {/* Contact List */}
                      <ScrollArea className="h-48">
                        {/* Manual email entry option - show when valid email is typed */}
                        {(() => {
                          const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
                          const isValidEmail = emailRegex.test(
                            searchQuery.trim(),
                          );
                          const emailAlreadyExists = availableContacts.some(
                            (c) =>
                              c.email?.toLowerCase() ===
                              searchQuery.trim().toLowerCase(),
                          );

                          if (isValidEmail && !emailAlreadyExists) {
                            return (
                              <button
                                onClick={() => {
                                  const manualContact: Contact = {
                                    id: `manual-${Date.now()}`,
                                    name: null,
                                    email: searchQuery.trim(),
                                    avatarUrl: null,
                                    metadata: null,
                                  };
                                  handleSelectContact(manualContact);
                                }}
                                className="w-full flex items-center gap-3 p-3 hover:bg-brand-50 dark:hover:bg-brand-500/10 transition-colors text-left border-b border-gray-100 dark:border-zinc-800 bg-brand-50/50 dark:bg-brand-500/5"
                              >
                                <div className="h-9 w-9 rounded-full bg-brand-100 dark:bg-brand-500/20 flex items-center justify-center">
                                  <Mail className="w-4 h-4 text-brand-600 dark:text-brand-400" />
                                </div>
                                <div className="flex-1 min-w-0">
                                  <p className="text-sm font-medium text-brand-700 dark:text-brand-300">
                                    {t("compose.instantIntro.useEmail")}
                                  </p>
                                  <p className="text-xs text-brand-600 dark:text-brand-400 truncate">
                                    {searchQuery.trim()}
                                  </p>
                                </div>
                                <CuteArrowRightIcon className="w-4 h-4 text-brand-500" />
                              </button>
                            );
                          }
                          return null;
                        })()}

                        {loadingContacts ? (
                          <div className="flex items-center justify-center py-8">
                            <CuteLoaderIcon className="w-5 h-5 animate-spin text-gray-400" />
                          </div>
                        ) : availableContacts.length === 0 &&
                          !searchQuery.trim() ? (
                          <div className="flex flex-col items-center justify-center py-8 text-gray-500">
                            <Mail className="w-8 h-8 mb-2 opacity-50" />
                            <p className="text-sm">
                              {t("compose.instantIntro.noContactsWithEmail")}
                            </p>
                          </div>
                        ) : availableContacts.length === 0 &&
                          searchQuery.trim() ? (
                          <div className="flex flex-col items-center justify-center py-8 text-gray-500">
                            <Mail className="w-8 h-8 mb-2 opacity-50" />
                            <p className="text-sm">
                              {t("compose.instantIntro.noMatchingContacts")}
                            </p>
                            <p className="text-xs mt-1">
                              {t("compose.instantIntro.typeEmailDirectly")}
                            </p>
                          </div>
                        ) : (
                          <div className="divide-y divide-gray-100 dark:divide-zinc-800">
                            {availableContacts.map((contact) => (
                              <button
                                key={contact.id}
                                onClick={() => handleSelectContact(contact)}
                                className="w-full flex items-center gap-3 p-3 hover:bg-gray-50 dark:hover:bg-zinc-800/50 transition-colors text-left"
                              >
                                <Avatar className="h-9 w-9">
                                  {contact.avatarUrl && (
                                    <AvatarImage
                                      src={contact.avatarUrl}
                                      alt={contact.name || ""}
                                    />
                                  )}
                                  <AvatarFallback className="bg-brand-100 dark:bg-brand-500/20 text-brand-600 dark:text-brand-400 text-xs">
                                    {getInitials(contact.name, contact.email)}
                                  </AvatarFallback>
                                </Avatar>
                                <div className="flex-1 min-w-0">
                                  <p className="text-sm font-medium text-gray-900 dark:text-zinc-100 truncate">
                                    {contact.name ||
                                      t("compose.instantIntro.unknown")}
                                  </p>
                                  <p className="text-xs text-gray-500 dark:text-zinc-500 truncate">
                                    {contact.email}
                                  </p>
                                </div>
                                {(contact.metadata?.company ||
                                  contact.metadata?.role) && (
                                  <div className="flex items-center gap-1 text-xs text-gray-400">
                                    {contact.metadata?.role && (
                                      <span className="flex items-center gap-0.5">
                                        <Briefcase className="w-3 h-3" />
                                        {contact.metadata.role}
                                      </span>
                                    )}
                                    {contact.metadata?.company && (
                                      <span className="flex items-center gap-0.5">
                                        <Building2 className="w-3 h-3" />
                                        {contact.metadata.company}
                                      </span>
                                    )}
                                  </div>
                                )}
                              </button>
                            ))}
                          </div>
                        )}
                      </ScrollArea>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Next Button */}
                <div className="flex justify-end pt-4">
                  <Button
                    onClick={() => setStep("generate")}
                    disabled={!canGenerate}
                    className="gap-2"
                  >
                    {t("compose.instantIntro.continue")}
                    <CuteArrowRightIcon className="w-4 h-4" />
                  </Button>
                </div>
              </motion.div>
            )}

            {/* Step 2: Generate Options */}
            {step === "generate" && (
              <motion.div
                key="generate"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="space-y-4"
              >
                {/* Selected Contacts Summary */}
                <div className="flex items-center justify-center gap-4 p-4 rounded-lg bg-gray-50 dark:bg-zinc-800/50">
                  <ContactBadge contact={contact1!} getInitials={getInitials} />
                  <div className="flex items-center gap-2 text-gray-400">
                    <CuteArrowRightIcon className="w-4 h-4" />
                    <CuteArrowRightIcon className="w-4 h-4 rotate-180" />
                  </div>
                  <ContactBadge contact={contact2!} getInitials={getInitials} />
                </div>

                {/* Context Input */}
                <div>
                  <label className="text-sm font-medium text-gray-700 dark:text-zinc-300 mb-1.5 block">
                    {t("compose.instantIntro.whyIntroducing")}
                  </label>
                  <Textarea
                    placeholder={t(
                      "compose.instantIntro.whyIntroducingPlaceholder",
                    )}
                    value={context}
                    onChange={(e) => setContext(e.target.value)}
                    rows={3}
                    className="resize-none"
                  />
                </div>

                {/* Tone Selection */}
                <div>
                  <label className="text-sm font-medium text-gray-700 dark:text-zinc-300 mb-1.5 block">
                    {t("compose.instantIntro.tone")}
                  </label>
                  <Select
                    value={tone}
                    onValueChange={(v) => setTone(v as IntroTone)}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="z-[10002]">
                      {TONE_OPTIONS.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          <div className="flex flex-col">
                            <span>{option.label}</span>
                            <span className="text-xs text-gray-500">
                              {option.description}
                            </span>
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Actions */}
                <div className="flex justify-between pt-4">
                  <Button variant="outline" onClick={() => setStep("select")}>
                    {t("compose.instantIntro.back")}
                  </Button>
                  <Button
                    onClick={handleGenerate}
                    disabled={isLoading}
                    className="gap-2"
                  >
                    {isLoading ? (
                      <>
                        <CuteLoaderIcon className="w-4 h-4 animate-spin" />
                        {t("compose.instantIntro.generating")}
                      </>
                    ) : (
                      <>
                        <CuteSparklesIcon className="w-4 h-4" />
                        {t("compose.instantIntro.generateIntroduction")}
                      </>
                    )}
                  </Button>
                </div>
              </motion.div>
            )}

            {/* Step 3: Preview */}
            {step === "preview" && intro && (
              <motion.div
                key="preview"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="space-y-4"
              >
                {/* Recipients */}
                <div className="flex items-center gap-2 text-sm text-gray-500 dark:text-zinc-500">
                  <Mail className="w-4 h-4" />
                  <span>{t("compose.instantIntro.toLabel")}</span>
                  <span className="text-gray-900 dark:text-zinc-100">
                    {contact1?.email}, {contact2?.email}
                  </span>
                </div>

                {/* Subject */}
                <div>
                  <label className="text-xs font-medium text-gray-500 dark:text-zinc-500 uppercase tracking-wide">
                    {t("compose.instantIntro.subjectLabel")}
                  </label>
                  {isEditing ? (
                    <Input
                      value={editedSubject}
                      onChange={(e) => setEditedSubject(e.target.value)}
                      className="mt-1"
                    />
                  ) : (
                    <p className="mt-1 text-sm text-gray-900 dark:text-zinc-100 font-medium">
                      {intro.subject}
                    </p>
                  )}
                </div>

                {/* Body */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-medium text-gray-500 dark:text-zinc-500 uppercase tracking-wide">
                      {t("compose.instantIntro.messageLabel")}
                    </label>
                    {intro.confidence && (
                      <span className="text-xs text-gray-400">
                        {Math.round(intro.confidence * 100)}% confidence
                      </span>
                    )}
                  </div>
                  {isEditing ? (
                    <Textarea
                      value={editedBody}
                      onChange={(e) => setEditedBody(e.target.value)}
                      rows={10}
                      className="mt-1 font-mono text-sm"
                    />
                  ) : (
                    <div className="mt-1 p-4 rounded-lg bg-gray-50 dark:bg-zinc-800/50 border border-gray-200 dark:border-zinc-700">
                      <pre className="whitespace-pre-wrap text-sm text-gray-700 dark:text-zinc-300 font-sans">
                        {intro.body}
                      </pre>
                    </div>
                  )}
                </div>

                {/* Reasoning */}
                {intro.reasoning && !isEditing && (
                  <p className="text-xs text-gray-500 dark:text-zinc-500 italic">
                    {t("compose.instantIntro.aiReasoning", {
                      reasoning: intro.reasoning,
                    })}
                  </p>
                )}

                {/* Actions */}
                <div className="flex items-center justify-between pt-4 border-t border-gray-200 dark:border-zinc-700">
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setStep("generate")}
                    >
                      {t("compose.instantIntro.back")}
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleRegenerate}
                      disabled={isLoading}
                      className="gap-1.5"
                    >
                      <CuteRefreshCwIcon
                        className={cn(
                          "w-3.5 h-3.5",
                          isLoading && "animate-spin",
                        )}
                      />
                      {t("compose.instantIntro.regenerate")}
                    </Button>
                  </div>

                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleCopy}
                      className="gap-1.5"
                    >
                      {copied ? (
                        <>
                          <CuteCheckIcon className="w-3.5 h-3.5 text-green-500" />
                          {t("compose.instantIntro.copied")}
                        </>
                      ) : (
                        <>
                          <CuteCopyIcon className="w-3.5 h-3.5" />
                          {t("compose.instantIntro.copy")}
                        </>
                      )}
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setIsEditing(!isEditing)}
                      className="gap-1.5"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      {isEditing
                        ? t("compose.instantIntro.done")
                        : t("compose.instantIntro.edit")}
                    </Button>
                    <Button
                      onClick={handleSend}
                      disabled={isSending}
                      className="gap-1.5"
                    >
                      {isSending ? (
                        <>
                          <CuteLoaderIcon className="w-4 h-4 animate-spin" />
                          {t("compose.instantIntro.sending")}
                        </>
                      ) : (
                        <>
                          <CuteSendIcon className="w-4 h-4" />
                          {t("compose.instantIntro.sendIntroduction")}
                        </>
                      )}
                    </Button>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/**
 * Contact selection card
 */
function ContactSelector({
  label,
  contact,
  isSelecting,
  onStartSelect,
  onClear,
  getInitials,
}: {
  label: string;
  contact: Contact | null;
  isSelecting: boolean;
  onStartSelect: () => void;
  onClear: () => void;
  getInitials: (name: string | null, email: string | null) => string;
}) {
  return (
    <div className="relative">
      <label className="text-xs font-medium text-gray-500 dark:text-zinc-500 uppercase tracking-wide mb-1.5 block">
        {label}
      </label>
      {contact ? (
        <div className="flex items-center gap-3 p-3 rounded-lg border border-brand-200 dark:border-brand-500/30 bg-brand-50/50 dark:bg-brand-500/10">
          <Avatar className="h-10 w-10">
            {contact.avatarUrl && (
              <AvatarImage src={contact.avatarUrl} alt={contact.name || ""} />
            )}
            <AvatarFallback className="bg-brand-100 dark:bg-brand-500/20 text-brand-600 dark:text-brand-400">
              {getInitials(contact.name, contact.email)}
            </AvatarFallback>
          </Avatar>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-gray-900 dark:text-zinc-100 truncate">
              {contact.name || "Unknown"}
            </p>
            <p className="text-xs text-gray-500 dark:text-zinc-500 truncate">
              {contact.email}
            </p>
          </div>
          <button
            onClick={onClear}
            className="p-1 rounded hover:bg-brand-100 dark:hover:bg-brand-500/20 transition-colors"
          >
            <CuteXIcon className="w-4 h-4 text-gray-400" />
          </button>
        </div>
      ) : (
        <button
          onClick={onStartSelect}
          className={cn(
            "w-full flex items-center justify-center gap-2 p-4 rounded-lg border-2 border-dashed transition-colors",
            isSelecting
              ? "border-brand-500 bg-brand-50/50 dark:bg-brand-500/10"
              : "border-gray-200 dark:border-zinc-700 hover:border-gray-300 dark:hover:border-zinc-600",
          )}
        >
          <CuteUsersIcon className="w-5 h-5 text-gray-400" />
          <span className="text-sm text-gray-500 dark:text-zinc-500">
            {label}
          </span>
          <CuteChevronDownIcon className="w-4 h-4 text-gray-400" />
        </button>
      )}
    </div>
  );
}

/**
 * Small contact badge for summary display
 */
function ContactBadge({
  contact,
  getInitials,
}: {
  contact: Contact;
  getInitials: (name: string | null, email: string | null) => string;
}) {
  return (
    <div className="flex items-center gap-2">
      <Avatar className="h-8 w-8">
        {contact.avatarUrl && (
          <AvatarImage src={contact.avatarUrl} alt={contact.name || ""} />
        )}
        <AvatarFallback className="bg-brand-100 dark:bg-brand-500/20 text-brand-600 dark:text-brand-400 text-xs">
          {getInitials(contact.name, contact.email)}
        </AvatarFallback>
      </Avatar>
      <div className="text-left">
        <p className="text-sm font-medium text-gray-900 dark:text-zinc-100">
          {contact.name || "Unknown"}
        </p>
        {(contact.metadata?.company || contact.metadata?.role) && (
          <p className="text-xs text-gray-500 dark:text-zinc-500">
            {contact.metadata?.role}
            {contact.metadata?.role && contact.metadata?.company && " at "}
            {contact.metadata?.company}
          </p>
        )}
      </div>
    </div>
  );
}

/**
 * Hook for using instant intro functionality
 */
export function useInstantIntro() {
  const [isOpen, setIsOpen] = useState(false);
  const [selectedContacts, setSelectedContacts] = useState<{
    contact1?: Contact;
    contact2?: Contact;
  }>({});

  const openIntroDialog = useCallback(
    (contact1?: Contact, contact2?: Contact) => {
      setSelectedContacts({ contact1, contact2 });
      setIsOpen(true);
    },
    [],
  );

  const closeIntroDialog = useCallback(() => {
    setIsOpen(false);
    setSelectedContacts({});
  }, []);

  return {
    isOpen,
    setIsOpen,
    openIntroDialog,
    closeIntroDialog,
    selectedContacts,
  };
}
