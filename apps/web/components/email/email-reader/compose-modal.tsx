"use client";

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

import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import { format } from "date-fns";
import DOMPurify from "dompurify";
import { cn, htmlToText } from "@/lib/utils";
import { useTranslation } from "@/lib/i18n/context";
import {
  CuteFileTextIcon,
  CuteChevronLeftIcon,
  CuteClockIcon,
  CuteBellIcon,
  CuteCalendarIcon,
  CuteUsersIcon,
} from "@/components/icons";
import { CutePencilIcon } from "@/components/icons/cute-icons-core";
import { SnippetAutocomplete } from "@/components/compose/snippet-autocomplete";
import {
  CompletionDropdown,
  useDisplayCandidates,
} from "@/components/compose/completion-dropdown";
import { useAutocomplete } from "@/hooks/use-autocomplete";
import { applyTemplate } from "@/lib/email/templates.shared";
import {
  extractBodyAndSignature,
  buildPlainTextWithSignature,
  buildHtmlBody,
} from "@/lib/email/signature-helpers";
import { SendLaterPicker } from "@/components/compose/send-later-picker";
import { SmartSendSuggestion } from "@/components/compose/smart-send-suggestion";
import { AutoReminderPicker } from "@/components/compose/auto-reminder-picker";
import { ShareAvailability } from "@/components/compose/share-availability";
import { InstantIntroDialog } from "@/components/compose/instant-intro-dialog";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { SaveAsTemplateDialog } from "@/components/compose/save-as-template-dialog";
import type { SendNewEmailParams } from "./types";

// ═══════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════

interface Signature {
  id: string;
  name: string;
  content: string;
  isDefault: boolean;
}

interface EmailTemplate {
  id: string;
  name: string;
  subject: string;
  body: string;
  variables: string[];
  category: string | null;
}

interface Draft {
  id: string;
  to: string;
  cc?: string;
  bcc?: string;
  subject: string;
  body: string;
  htmlBody?: string;
  createdAt: string;
  updatedAt: string;
}

interface ReplyContext {
  mode: "reply" | "reply-all" | "forward";
  threadId: string;
  messageId?: string;
  from: string;
  to?: string[];
  cc?: string[];
  subject: string;
  body: string;
}

interface ComposeEmailModalProps {
  onClose: () => void;
  onSend: (
    params: SendNewEmailParams,
  ) => Promise<{ success: boolean; error?: string }>;
  initialDraft?: Draft | null;
  replyContext?: ReplyContext | null;
}

// ═══════════════════════════════════════════════════════════════════════════
// SIGNATURE SELECTOR COMPONENT
// ═══════════════════════════════════════════════════════════════════════════

interface SignatureSelectorProps {
  selectedId: string | null;
  onSelect: (signature: Signature | null) => void;
}

function SignatureSelector({ selectedId, onSelect }: SignatureSelectorProps) {
  const { t } = useTranslation();
  const [signatures, setSignatures] = useState<Signature[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true); // Start as loading
  const hasAutoSelected = useRef(false);
  const hasFetched = useRef(false);

  // Stable refs for callbacks to avoid stale closures
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;

  // Fetch signatures on mount only
  useEffect(() => {
    // Prevent double-fetch in StrictMode
    if (hasFetched.current) return;
    hasFetched.current = true;

    let isMounted = true;
    const controller = new AbortController();

    async function fetchSignatures() {
      try {
        const response = await fetch("/api/settings/signatures", {
          signal: controller.signal,
        });
        if (response.ok && isMounted) {
          const data = await response.json();
          const fetchedSignatures = data.signatures || [];
          setSignatures(fetchedSignatures);

          // Auto-select default signature only once
          if (!hasAutoSelected.current && fetchedSignatures.length > 0) {
            hasAutoSelected.current = true;
            const defaultSig = fetchedSignatures.find(
              (s: Signature) => s.isDefault,
            );
            if (defaultSig) {
              // Use setTimeout to ensure state update happens after render
              setTimeout(() => {
                onSelectRef.current(defaultSig);
              }, 0);
            }
          }
        }
      } catch (error) {
        if (error instanceof Error && error.name !== "AbortError") {
          console.error("Failed to fetch signatures:", error);
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }
    fetchSignatures();

    return () => {
      isMounted = false;
      controller.abort();
    };
  }, []); // Only run on mount

  const selectedSignature = signatures.find((s) => s.id === selectedId);

  if (signatures.length === 0 && !isLoading) {
    return null; // Don't show if no signatures configured
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm text-gray-600 dark:text-white/50 hover:bg-gray-100 dark:hover:bg-white/5 transition-colors"
      >
        <CutePencilIcon className="w-4 h-4" />
        <span>
          {selectedSignature
            ? selectedSignature.name
            : t("email.signature.title")}
        </span>
        <svg
          className={cn("w-3 h-3 transition-transform", isOpen && "rotate-180")}
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M19 9l-7 7-7-7"
          />
        </svg>
      </button>

      {isOpen && (
        <>
          <div
            className="fixed inset-0 z-10"
            onClick={() => setIsOpen(false)}
          />
          <div className="absolute bottom-full left-0 mb-1 w-48 py-1 bg-white dark:bg-card border border-gray-200 dark:border-white/10 rounded-lg shadow-lg z-20">
            <button
              onClick={() => {
                onSelect(null);
                setIsOpen(false);
              }}
              className={cn(
                "w-full px-3 py-2 text-left text-sm hover:bg-gray-50 dark:hover:bg-white/5 transition-colors",
                !selectedId && "bg-gray-50 dark:bg-white/5",
              )}
            >
              {t("email.signature.noSignature")}
            </button>
            {signatures.map((sig) => (
              <button
                key={sig.id}
                onClick={() => {
                  onSelect(sig);
                  setIsOpen(false);
                }}
                className={cn(
                  "w-full px-3 py-2 text-left text-sm hover:bg-gray-50 dark:hover:bg-white/5 transition-colors flex items-center justify-between",
                  selectedId === sig.id && "bg-gray-50 dark:bg-white/5",
                )}
              >
                <span>{sig.name}</span>
                {sig.isDefault && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-brand-500/10 text-brand-500">
                    {t("email.signature.default")}
                  </span>
                )}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// INLINE TEMPLATE PICKER PANEL
// ═══════════════════════════════════════════════════════════════════════════

interface InlineTemplatePickerProps {
  onSelect: (subject: string, body: string) => void;
  onClose: () => void;
}

function InlineTemplatePicker({
  onSelect,
  onClose,
}: InlineTemplatePickerProps) {
  const { t } = useTranslation();
  const [templates, setTemplates] = useState<EmailTemplate[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState("all");
  const [selectedTemplate, setSelectedTemplate] =
    useState<EmailTemplate | null>(null);
  const [variableValues, setVariableValues] = useState<Record<string, string>>(
    {},
  );

  // Fetch templates when search or category changes
  useEffect(() => {
    let isMounted = true;
    const controller = new AbortController();

    async function fetchTemplates() {
      try {
        const params = new URLSearchParams();
        if (search) params.set("search", search);
        if (activeCategory !== "all") params.set("category", activeCategory);

        const response = await fetch(`/api/templates?${params}`, {
          signal: controller.signal,
        });
        if (!response.ok) throw new Error("Failed to fetch templates");

        const data = await response.json();
        if (isMounted) {
          setTemplates(data.templates || []);
          setCategories(data.categories || []);
        }
      } catch (err) {
        if (err instanceof Error && err.name !== "AbortError") {
          console.error("Failed to fetch templates:", err);
          if (isMounted) {
            setError(t("email.templates.failedToLoad"));
          }
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }
    fetchTemplates();

    return () => {
      isMounted = false;
      controller.abort();
    };
  }, [search, activeCategory, t]);

  // Initialize variable values when template is selected
  useEffect(() => {
    if (selectedTemplate) {
      const initial: Record<string, string> = {};
      selectedTemplate.variables.forEach((v) => {
        initial[v] = "";
      });
      setVariableValues(initial);
    }
  }, [selectedTemplate]);

  const handleApply = () => {
    if (!selectedTemplate) return;
    const result = applyTemplate(selectedTemplate, variableValues);
    onSelect(result.subject, result.body);
  };

  const filteredTemplates = templates.filter((t) => {
    if (!search) return true;
    const lowerSearch = search.toLowerCase();
    return (
      t.name.toLowerCase().includes(lowerSearch) ||
      t.subject.toLowerCase().includes(lowerSearch)
    );
  });

  return (
    <div className="h-full flex flex-col bg-gray-50 dark:bg-muted border-r border-gray-200 dark:border-white/10">
      {/* Header */}
      <div className="px-4 py-3 border-b border-gray-200 dark:border-white/10 flex items-center justify-between">
        <h3 className="font-medium text-sm text-gray-900 dark:text-white">
          {t("email.templates.title")}
        </h3>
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
          placeholder={t("email.templates.searchPlaceholder")}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full px-3 py-2 text-sm rounded-lg border border-gray-200 dark:border-white/10 bg-white dark:bg-white/5 text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-white/30 outline-none focus:border-brand-500"
        />
      </div>

      {/* Category tabs */}
      <div className="px-3 py-2 border-b border-gray-200 dark:border-white/10 flex gap-1 overflow-x-auto">
        <button
          onClick={() => setActiveCategory("all")}
          className={cn(
            "px-2 py-1 text-xs rounded-md whitespace-nowrap transition-colors",
            activeCategory === "all"
              ? "bg-brand-500 text-white"
              : "text-gray-600 dark:text-white/50 hover:bg-gray-200 dark:hover:bg-white/10",
          )}
        >
          {t("email.templates.all")}
        </button>
        {categories.map((cat) => (
          <button
            key={cat}
            onClick={() => setActiveCategory(cat)}
            className={cn(
              "px-2 py-1 text-xs rounded-md whitespace-nowrap capitalize transition-colors",
              activeCategory === cat
                ? "bg-brand-500 text-white"
                : "text-gray-600 dark:text-white/50 hover:bg-gray-200 dark:hover:bg-white/10",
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
            <div className="w-5 h-5 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : error ? (
          <div className="text-center py-8 text-sm text-red-500">{error}</div>
        ) : filteredTemplates.length === 0 ? (
          <div className="text-center py-8 text-sm text-gray-500 dark:text-white/40">
            {search
              ? t("email.templates.noTemplatesMatch")
              : t("email.templates.noTemplatesYet")}
          </div>
        ) : (
          <div className="p-2 space-y-1">
            {filteredTemplates.map((template) => (
              <button
                key={template.id}
                onClick={() => setSelectedTemplate(template)}
                className={cn(
                  "w-full px-3 py-2 text-left rounded-lg transition-colors",
                  selectedTemplate?.id === template.id
                    ? "bg-brand-500/10 border border-brand-500/30"
                    : "hover:bg-gray-200 dark:hover:bg-white/5",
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
          <div className="text-xs font-medium text-gray-500 dark:text-white/40">
            {t("email.templates.fillInVariables")}
          </div>
          {selectedTemplate.variables.map((variable) => (
            <div key={variable} className="flex items-center gap-2">
              <span className="text-xs text-gray-500 dark:text-white/40 w-20 truncate">{`{${variable}}`}</span>
              <input
                type="text"
                value={variableValues[variable] || ""}
                onChange={(e) =>
                  setVariableValues((prev) => ({
                    ...prev,
                    [variable]: e.target.value,
                  }))
                }
                placeholder={variable}
                className="flex-1 px-2 py-1 text-xs rounded border border-gray-200 dark:border-white/10 bg-white dark:bg-white/5 text-gray-900 dark:text-white outline-none focus:border-brand-500"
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
            className="w-full py-2 rounded-lg bg-brand-500 hover:bg-brand-400 text-white text-sm font-medium transition-colors"
          >
            {t("email.templates.useTemplate")}
          </button>
        </div>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// SANITIZED HTML RENDERER
// ═══════════════════════════════════════════════════════════════════════════

function SanitizedHtml({
  html,
  className,
}: {
  html: string;
  className?: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);

  // Sanitize HTML content with DOMPurify to prevent XSS attacks
  const sanitizedHtml = DOMPurify.sanitize(html, {
    ALLOWED_TAGS: ["p", "br", "strong", "em", "a", "span", "div"],
    ALLOWED_ATTR: ["href", "target", "style", "rel"],
  });

  // Force all links to open in new tab and prevent navigation within the app
  useEffect(() => {
    if (!containerRef.current) return;

    const links = containerRef.current.querySelectorAll("a");
    links.forEach((link) => {
      link.setAttribute("target", "_blank");
      link.setAttribute("rel", "noopener noreferrer");
      // Prevent click from bubbling up and causing navigation issues
      link.addEventListener("click", (e) => {
        e.stopPropagation();
      });
    });
  }, [sanitizedHtml]);

  return (
    <div
      ref={containerRef}
      className={className}
      dangerouslySetInnerHTML={{ __html: sanitizedHtml }}
    />
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// MAIN COMPOSE MODAL COMPONENT
// ═══════════════════════════════════════════════════════════════════════════

// Email validation helper
function isValidEmail(email: string): boolean {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email.trim());
}

// Parse and validate comma-separated emails
function parseAndValidateEmails(input: string): {
  valid: string[];
  invalid: string[];
} {
  if (!input.trim()) return { valid: [], invalid: [] };

  const emails = input
    .split(",")
    .map((e) => e.trim())
    .filter((e) => e.length > 0);
  const valid: string[] = [];
  const invalid: string[] = [];

  emails.forEach((email) => {
    if (isValidEmail(email)) {
      valid.push(email);
    } else {
      invalid.push(email);
    }
  });

  return { valid, invalid };
}

export function ComposeEmailModal({
  onClose,
  onSend,
  initialDraft,
  replyContext,
}: ComposeEmailModalProps) {
  const { t } = useTranslation();

  // Derive initial values from reply context or draft
  const replyDefaults = useMemo(() => {
    if (!replyContext) return null;
    const { mode, from, to: originalTo, subject: originalSubject, body: originalBody } = replyContext;
    const subjectPrefix = mode === "forward" ? "Fwd: " : "Re: ";
    const prefixedSubject = originalSubject.startsWith(subjectPrefix) ? originalSubject : `${subjectPrefix}${originalSubject}`;
    const quotedBody = `\n\n---------- Original message ----------\nFrom: ${from}\nSubject: ${originalSubject}\n\n${originalBody}`;

    if (mode === "forward") {
      return { to: "", cc: "", subject: prefixedSubject, body: quotedBody };
    }
    if (mode === "reply-all") {
      const allRecipients = [...(originalTo || []), from].filter(Boolean);
      return { to: from, cc: allRecipients.filter(r => r !== from).join(", "), subject: prefixedSubject, body: quotedBody };
    }
    return { to: from, cc: "", subject: prefixedSubject, body: quotedBody };
  }, [replyContext]);

  const [to, setTo] = useState(initialDraft?.to || replyDefaults?.to || "");
  const [cc, setCc] = useState(initialDraft?.cc || replyDefaults?.cc || "");
  const [bcc, setBcc] = useState(initialDraft?.bcc || "");
  const [showCcBcc, setShowCcBcc] = useState(
    Boolean(initialDraft?.cc || initialDraft?.bcc || replyDefaults?.cc),
  );
  const [subject, setSubject] = useState(initialDraft?.subject || replyDefaults?.subject || "");
  const [body, setBody] = useState(
    initialDraft?.htmlBody || initialDraft?.body || replyDefaults?.body || "",
  );
  const [selectedSignature, setSelectedSignature] = useState<Signature | null>(
    null,
  );
  const previousSignatureRef = useRef<string | null>(null); // Track previously inserted signature content
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showTemplates, setShowTemplates] = useState(false);
  const [showSaveAsTemplate, setShowSaveAsTemplate] = useState(false);
  const toInputRef = useRef<HTMLInputElement>(null);

  // Email validation state
  const [toError, setToError] = useState<string | null>(null);
  const [ccError, setCcError] = useState<string | null>(null);
  const [bccError, setBccError] = useState<string | null>(null);

  // New feature states
  const [scheduledAt, setScheduledAt] = useState<Date | null>(null);
  const [reminderAt, setReminderAt] = useState<Date | null>(null);
  const [showSendLater, setShowSendLater] = useState(false);
  const [showInstantIntro, setShowInstantIntro] = useState(false);
  const [isScheduling, setIsScheduling] = useState(false);
  const [gmailChannelId, setGmailChannelId] = useState<string | null>(null);

  // Draft state
  const [isSavingDraft, setIsSavingDraft] = useState(false);
  const [draftId, setDraftId] = useState<string | null>(
    initialDraft?.id || null,
  );
  const [draftSaved, setDraftSaved] = useState(Boolean(initialDraft));

  // Email autocomplete with ghost text + dropdown
  const bodyTextareaRef = useRef<HTMLTextAreaElement>(null);
  const emailAutocomplete = useAutocomplete({
    threadId: replyContext?.threadId || draftId || "new-email",
    channel: "email",
    recipientIds: to ? to.split(",").map((e: string) => e.trim()) : [],
    enabled: true,
  });
  const displayCandidates = useDisplayCandidates(
    emailAutocomplete.dropdownCandidates,
  );

  // Validate email fields on blur
  const validateToField = useCallback(() => {
    if (!to.trim()) {
      setToError(null);
      return;
    }
    const { invalid } = parseAndValidateEmails(to);
    if (invalid.length > 0) {
      setToError(
        t("email.compose.invalidEmails", { emails: invalid.join(", ") }),
      );
    } else {
      setToError(null);
    }
  }, [to, t]);

  const validateCcField = useCallback(() => {
    if (!cc.trim()) {
      setCcError(null);
      return;
    }
    const { invalid } = parseAndValidateEmails(cc);
    if (invalid.length > 0) {
      setCcError(
        t("email.compose.invalidEmails", { emails: invalid.join(", ") }),
      );
    } else {
      setCcError(null);
    }
  }, [cc, t]);

  const validateBccField = useCallback(() => {
    if (!bcc.trim()) {
      setBccError(null);
      return;
    }
    const { invalid } = parseAndValidateEmails(bcc);
    if (invalid.length > 0) {
      setBccError(
        t("email.compose.invalidEmails", { emails: invalid.join(", ") }),
      );
    } else {
      setBccError(null);
    }
  }, [bcc, t]);

  // Parse recipient emails for Smart Send Time
  const recipientEmails = useMemo(() => {
    const { valid } = parseAndValidateEmails(to);
    return valid;
  }, [to]);

  // Auto-focus the To field on mount
  useEffect(() => {
    setTimeout(() => toInputRef.current?.focus(), 50);
  }, []);

  // Fetch Gmail channel ID for scheduled messages
  useEffect(() => {
    let isMounted = true;
    const controller = new AbortController();

    fetch("/api/integrations/gmail/status", { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (isMounted && data?.channelId) {
          setGmailChannelId(data.channelId);
        }
      })
      .catch((error) => {
        // Ignore abort errors
        if (error?.name !== "AbortError") {
          console.error("Failed to fetch Gmail status:", error);
        }
      });

    return () => {
      isMounted = false;
      controller.abort();
    };
  }, []);

  // Auto-insert signature into body when signature is selected or changed
  // Uses single setBody call to avoid state batching race conditions
  useEffect(() => {
    const SIGNATURE_SEPARATOR = "\n\n--\n";
    const previousContent = previousSignatureRef.current;
    const rawContent = selectedSignature?.content ?? null;
    const newContent = rawContent ? htmlToText(rawContent) : null;

    // Update ref first
    previousSignatureRef.current = newContent;

    // Single atomic update to handle both removal and addition
    setBody((currentBody) => {
      let workingBody = currentBody;

      // Step 1: Remove previous signature only if we can verify it's there
      if (previousContent) {
        const previousSignatureBlock = SIGNATURE_SEPARATOR + previousContent;
        // Only remove if the exact previous signature block is at the end
        if (workingBody.endsWith(previousSignatureBlock)) {
          workingBody = workingBody.slice(0, -previousSignatureBlock.length);
        }
        // Don't use lastIndexOf fallback - it destroys user content
      }

      // Step 2: Add new signature if one is selected
      if (newContent) {
        const trimmedBody = workingBody.trim();
        // Don't add if this exact signature is already at the end
        if (!trimmedBody.endsWith(newContent)) {
          workingBody = trimmedBody + SIGNATURE_SEPARATOR + newContent;
        }
      }

      return workingBody;
    });
  }, [selectedSignature]);

  // Handle template selection - include signature if one is selected
  const handleTemplateSelect = useCallback(
    (templateSubject: string, templateBody: string) => {
      setSubject(templateSubject);
      // If a signature is selected, append it to the template body
      if (selectedSignature) {
        setBody(templateBody.trim() + "\n\n--\n" + htmlToText(selectedSignature.content));
      } else {
        setBody(templateBody);
      }
      setShowTemplates(false);
    },
    [selectedSignature],
  );

  // Extract body text without signature, then build plain text and HTML parts separately.
  // This prevents the duplication bug where signature was left in body AND re-appended.
  const getBodyWithSignature = useCallback(() => {
    const trimmedBody = body.trim();
    if (!selectedSignature) return trimmedBody;

    const { body: messageBody, signatureFound } = extractBodyAndSignature(
      trimmedBody,
      selectedSignature.content,
    );

    if (!signatureFound) {
      // Signature was modified or can't be cleanly extracted.
      // Body already contains it in some form — return as-is to avoid duplication.
      return trimmedBody;
    }

    return buildPlainTextWithSignature(messageBody, selectedSignature.content);
  }, [body, selectedSignature]);

  const generateHtmlBody = useCallback(() => {
    if (!selectedSignature) return undefined;

    const trimmedBody = body.trim();
    const { body: messageBody, signatureFound } = extractBodyAndSignature(
      trimmedBody,
      selectedSignature.content,
    );

    if (!signatureFound) {
      // Can't cleanly separate body from signature for HTML formatting.
      // Skip HTML body — plain text part will be used by email client.
      return undefined;
    }

    return buildHtmlBody(messageBody, selectedSignature.content);
  }, [body, selectedSignature]);

  const handleSend = async () => {
    if (!to.trim() || !subject.trim() || !body.trim() || isSending) return;

    // Validate all email fields before sending
    const toValidation = parseAndValidateEmails(to);
    const ccValidation = parseAndValidateEmails(cc);
    const bccValidation = parseAndValidateEmails(bcc);

    // Check for invalid emails
    if (toValidation.invalid.length > 0) {
      setToError(
        t("email.compose.invalidEmails", {
          emails: toValidation.invalid.join(", "),
        }),
      );
      return;
    }
    if (ccValidation.invalid.length > 0) {
      setCcError(
        t("email.compose.invalidEmails", {
          emails: ccValidation.invalid.join(", "),
        }),
      );
      return;
    }
    if (bccValidation.invalid.length > 0) {
      setBccError(
        t("email.compose.invalidEmails", {
          emails: bccValidation.invalid.join(", "),
        }),
      );
      return;
    }

    // Check that we have at least one valid recipient
    if (toValidation.valid.length === 0) {
      setToError(t("email.compose.noValidRecipients"));
      return;
    }

    setError(null);
    setToError(null);
    setCcError(null);
    setBccError(null);
    setIsSending(true);

    try {
      const result = await onSend({
        to: toValidation.valid.join(", "),
        cc:
          ccValidation.valid.length > 0
            ? ccValidation.valid.join(", ")
            : undefined,
        bcc:
          bccValidation.valid.length > 0
            ? bccValidation.valid.join(", ")
            : undefined,
        subject: subject.trim(),
        body: getBodyWithSignature(),
        htmlBody: generateHtmlBody(),
        platform: "gmail", // Default to Gmail for now
        signatureId: selectedSignature?.id,
      });

      if (result.success) {
        onClose();
      } else {
        setError(result.error || t("email.compose.failedToSend"));
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : t("email.compose.failedToSend"),
      );
    } finally {
      setIsSending(false);
    }
  };

  // Handle scheduled send
  const handleScheduleSend = async (scheduledTime: Date) => {
    if (!to.trim() || !subject.trim() || !body.trim()) return;

    if (!gmailChannelId) {
      setError(t("email.compose.noEmailChannel"));
      return;
    }

    setError(null);
    setIsScheduling(true);

    try {
      const response = await fetch("/api/messages/scheduled", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          channelId: gmailChannelId,
          to: to
            .split(",")
            .map((e) => e.trim())
            .filter((e) => e.includes("@")),
          cc: cc
            ? cc
                .split(",")
                .map((e) => e.trim())
                .filter((e) => e.includes("@"))
            : [],
          bcc: bcc
            ? bcc
                .split(",")
                .map((e) => e.trim())
                .filter((e) => e.includes("@"))
            : [],
          subject: subject.trim(),
          body: getBodyWithSignature(),
          htmlBody: generateHtmlBody(),
          scheduledAt: scheduledTime.toISOString(),
        }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || t("email.compose.failedToSchedule"));
      }

      setScheduledAt(scheduledTime);
      setShowSendLater(false);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t("email.compose.failedToSchedule"),
      );
    } finally {
      setIsScheduling(false);
    }
  };

  // Handle Smart Send Time suggestion
  const handleSmartSendSchedule = async (suggestedTime: Date) => {
    await handleScheduleSend(suggestedTime);
  };

  // Handle saving draft
  const handleSaveDraft = async () => {
    if (isSavingDraft) return;
    setIsSavingDraft(true);
    setError(null);
    try {
      const response = await fetch(
        draftId ? `/api/drafts/${draftId}` : "/api/drafts",
        {
          method: draftId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            to,
            cc: cc || undefined,
            bcc: bcc || undefined,
            subject,
            body: getBodyWithSignature(),
            htmlBody: generateHtmlBody(),
          }),
        },
      );
      if (response.ok) {
        const data = await response.json();
        setDraftId(data.draftId);
        setDraftSaved(true);
        setTimeout(() => setDraftSaved(false), 2000);
      } else {
        const data = await response.json().catch(() => ({}));
        setError(data.error || t("email.compose.failedToSaveDraft"));
      }
    } catch (err) {
      console.error("Failed to save draft:", err);
      setError(
        err instanceof Error
          ? err.message
          : t("email.compose.failedToSaveDraft"),
      );
    } finally {
      setIsSavingDraft(false);
    }
  };

  // Insert availability text into body (before signature if present)
  const handleInsertAvailability = (text: string) => {
    const SIGNATURE_SEPARATOR = "\n\n--\n";
    setBody((prev) => {
      if (!prev) return text;

      // Check if there's a signature at the end
      const signatureContent = previousSignatureRef.current;
      if (signatureContent) {
        const signatureBlock = SIGNATURE_SEPARATOR + signatureContent;
        if (prev.endsWith(signatureBlock)) {
          // Insert availability before the signature
          const bodyWithoutSignature = prev
            .slice(0, -signatureBlock.length)
            .trim();
          return bodyWithoutSignature + "\n\n" + text + signatureBlock;
        }
      }

      // No signature found, just append
      return `${prev}\n\n${text}`;
    });
  };

  // Handle keyboard shortcuts
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      e.preventDefault();
      if (showTemplates) {
        setShowTemplates(false);
      } else {
        onClose();
      }
    } else if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      handleSend();
    }
  };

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
        transition={{ duration: 0.2, ease: "easeOut" }}
        className="fixed inset-0 z-[9999] flex items-center justify-center p-4 pointer-events-none"
        onKeyDown={handleKeyDown}
      >
        <div
          className={cn(
            "pointer-events-auto transition-all duration-300",
            showTemplates ? "w-full max-w-4xl" : "w-full max-w-2xl",
          )}
        >
          <div className="bg-white dark:bg-card border border-gray-200 dark:border-white/10 rounded-xl shadow-2xl overflow-hidden flex">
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
                <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
                  {replyContext?.mode === "reply" ? t("email.reader.reply") : replyContext?.mode === "reply-all" ? t("email.reader.replyAll") : replyContext?.mode === "forward" ? t("email.reader.forward") : t("email.compose.newMessage")}
                </h2>
                <button
                  onClick={onClose}
                  className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-white/5 text-gray-500 dark:text-white/40 transition-colors"
                >
                  <svg
                    className="w-5 h-5"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M6 18L18 6M6 6l12 12"
                    />
                  </svg>
                </button>
              </div>

              {/* Form */}
              <div className="flex-1 overflow-y-auto p-6 space-y-4 max-h-[60vh]">
                {/* TO Field - Standalone */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-medium text-gray-500 dark:text-white/40 font-mono uppercase tracking-wider">
                      {t("email.compose.to")}
                    </label>
                    {!showCcBcc && (
                      <button
                        type="button"
                        onClick={() => setShowCcBcc(true)}
                        className="text-xs text-brand-600 dark:text-brand-400 hover:text-brand-700 dark:hover:text-brand-300 transition-colors"
                      >
                        {t("email.compose.ccBcc")}
                      </button>
                    )}
                  </div>
                  <input
                    ref={toInputRef}
                    type="text"
                    value={to}
                    onChange={(e) => {
                      setTo(e.target.value);
                      if (toError) setToError(null); // Clear error on change
                    }}
                    onBlur={validateToField}
                    placeholder={t("email.compose.recipientPlaceholder")}
                    className={cn(
                      "w-full px-4 py-2.5 rounded-lg border bg-gray-50 dark:bg-white/[0.02] text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-white/30 outline-none transition-colors",
                      toError
                        ? "border-red-500 dark:border-red-500 focus:border-red-500 focus:ring-1 focus:ring-red-500/20"
                        : "border-gray-200 dark:border-white/10 focus:border-brand-500 dark:focus:border-brand-500/50 focus:ring-1 focus:ring-brand-500/20",
                    )}
                  />
                  {toError && (
                    <p className="mt-1 text-xs text-red-500 dark:text-red-400">
                      {toError}
                    </p>
                  )}
                </div>

                {/* CC/BCC Fields - Compact Side-by-Side */}
                <AnimatePresence>
                  {showCcBcc && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.2, ease: "easeOut" }}
                      className="overflow-hidden"
                    >
                      <div className="space-y-2">
                        <div className="flex gap-3">
                          {/* CC Field */}
                          <div className="flex-1 min-w-0">
                            <label className="block text-xs font-medium text-gray-500 dark:text-white/40 font-mono uppercase tracking-wider mb-1.5">
                              {t("email.compose.cc")}
                            </label>
                            <input
                              type="text"
                              value={cc}
                              onChange={(e) => {
                                setCc(e.target.value);
                                if (ccError) setCcError(null);
                              }}
                              onBlur={validateCcField}
                              placeholder={t("email.compose.ccPlaceholder")}
                              className={cn(
                                "w-full px-3 py-2 rounded-lg border bg-gray-50 dark:bg-white/[0.02] text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-white/30 outline-none transition-colors text-sm",
                                ccError
                                  ? "border-red-500 dark:border-red-500 focus:border-red-500 focus:ring-1 focus:ring-red-500/20"
                                  : "border-gray-200 dark:border-white/10 focus:border-brand-500 dark:focus:border-brand-500/50 focus:ring-1 focus:ring-brand-500/20",
                              )}
                            />
                          </div>
                          {/* BCC Field */}
                          <div className="flex-1 min-w-0">
                            <label className="block text-xs font-medium text-gray-500 dark:text-white/40 font-mono uppercase tracking-wider mb-1.5">
                              {t("email.compose.bcc")}
                            </label>
                            <input
                              type="text"
                              value={bcc}
                              onChange={(e) => {
                                setBcc(e.target.value);
                                if (bccError) setBccError(null);
                              }}
                              onBlur={validateBccField}
                              placeholder={t("email.compose.bccPlaceholder")}
                              className={cn(
                                "w-full px-3 py-2 rounded-lg border bg-gray-50 dark:bg-white/[0.02] text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-white/30 outline-none transition-colors text-sm",
                                bccError
                                  ? "border-red-500 dark:border-red-500 focus:border-red-500 focus:ring-1 focus:ring-red-500/20"
                                  : "border-gray-200 dark:border-white/10 focus:border-brand-500 dark:focus:border-brand-500/50 focus:ring-1 focus:ring-brand-500/20",
                              )}
                            />
                          </div>
                          {/* Close button */}
                          <button
                            type="button"
                            onClick={() => setShowCcBcc(false)}
                            className="self-end mb-0.5 p-2 text-gray-400 dark:text-white/30 hover:text-gray-600 dark:hover:text-white/50 transition-colors"
                            title="Hide Cc/Bcc"
                          >
                            <svg
                              className="w-4 h-4"
                              fill="none"
                              viewBox="0 0 24 24"
                              stroke="currentColor"
                              strokeWidth={2}
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                d="M6 18L18 6M6 6l12 12"
                              />
                            </svg>
                          </button>
                        </div>
                        {/* Error messages for CC/BCC */}
                        {(ccError || bccError) && (
                          <div className="flex gap-3">
                            <div className="flex-1 min-w-0">
                              {ccError && (
                                <p className="text-xs text-red-500 dark:text-red-400">
                                  {ccError}
                                </p>
                              )}
                            </div>
                            <div className="flex-1 min-w-0">
                              {bccError && (
                                <p className="text-xs text-red-500 dark:text-red-400">
                                  {bccError}
                                </p>
                              )}
                            </div>
                            <div className="w-10" />{" "}
                            {/* Spacer for close button */}
                          </div>
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Subject field */}
                <div>
                  <label className="block text-xs font-medium text-gray-500 dark:text-white/40 mb-1.5 font-mono uppercase tracking-wider">
                    {t("email.compose.subject")}
                  </label>
                  <input
                    type="text"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder={t("email.compose.whatsThisAbout")}
                    className="w-full px-4 py-2.5 rounded-lg border border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-white/[0.02] text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-white/30 outline-none focus:border-brand-500 dark:focus:border-brand-500/50 focus:ring-1 focus:ring-brand-500/20 transition-colors"
                  />
                </div>

                {/* Body field with snippet autocomplete + ghost text + completion dropdown */}
                <div className="relative">
                  <label className="block text-xs font-medium text-gray-500 dark:text-white/40 mb-1.5 font-mono uppercase tracking-wider">
                    {t("email.compose.message")}
                  </label>
                  <SnippetAutocomplete
                    value={body}
                    onChange={(val: string) => {
                      setBody(val);
                      emailAutocomplete.updateDraft(val, val.length);
                    }}
                  >
                    <textarea
                      ref={bodyTextareaRef}
                      value={body}
                      onChange={(e) => {
                        setBody(e.target.value);
                        emailAutocomplete.updateDraft(
                          e.target.value,
                          e.target.selectionStart ?? e.target.value.length,
                        );
                      }}
                      onKeyDown={(e) => {
                        if (emailAutocomplete.handleKeyDown(e.nativeEvent)) {
                          e.preventDefault();
                          if (emailAutocomplete.ghostText) {
                            const accepted = emailAutocomplete.acceptGhostText();
                            if (accepted) {
                              setBody((prev) => prev + accepted);
                            }
                          }
                        }
                      }}
                      placeholder={t("email.compose.writeYourMessage")}
                      rows={5}
                      className="w-full px-4 py-3 rounded-lg border border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-white/[0.02] text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-white/30 outline-none focus:border-brand-500 dark:focus:border-brand-500/50 focus:ring-1 focus:ring-brand-500/20 transition-colors resize-none leading-relaxed"
                      style={{ fontFamily: "'IBM Plex Serif', Georgia, serif" }}
                    />
                  </SnippetAutocomplete>

                  {/* Ghost text hint */}
                  {emailAutocomplete.ghostText && (
                    <div className="px-4 py-1 text-xs text-gray-400 dark:text-white/30">
                      {emailAutocomplete.ghostText}
                      <span className="ml-2 text-[10px] text-gray-300 dark:text-white/20">
                        Tab to accept
                      </span>
                    </div>
                  )}

                  {/* AI completion dropdown for email replies */}
                  <CompletionDropdown
                    variant="options"
                    isOpen={emailAutocomplete.showDropdown && displayCandidates.length > 0}
                    candidates={displayCandidates}
                    onSelect={(candidate, index) => {
                      setBody(candidate.original.text);
                      emailAutocomplete.selectCandidate(candidate);
                    }}
                    onClose={() => emailAutocomplete.closeDropdown()}
                    anchorRef={bodyTextareaRef as React.RefObject<HTMLElement>}
                    maxCandidates={3}
                  />
                </div>

                {/* Signature preview (if selected) */}
                {selectedSignature && (
                  <div className="p-3 rounded-lg bg-gray-50 dark:bg-white/[0.02] border border-gray-200 dark:border-white/10">
                    <div className="text-[10px] font-mono uppercase tracking-wider text-gray-400 dark:text-white/30 mb-2">
                      {t("email.signature.preview")}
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
                        ? "bg-brand-500/10 text-brand-600 dark:text-brand-400"
                        : "text-gray-600 dark:text-white/50 hover:bg-gray-100 dark:hover:bg-white/5",
                    )}
                    title={t("email.compose.useTemplate")}
                    aria-label={t("email.compose.useTemplate")}
                    aria-expanded={showTemplates}
                  >
                    <CuteFileTextIcon
                      className="w-3.5 h-3.5"
                      aria-hidden="true"
                    />
                    <span>{t("email.compose.templates")}</span>
                  </button>

                  {/* Save as template */}
                  {(subject.trim() || body.trim()) && (
                    <button
                      type="button"
                      onClick={() => setShowSaveAsTemplate(true)}
                      className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs text-gray-600 dark:text-white/50 hover:bg-gray-100 dark:hover:bg-white/5 transition-colors"
                      title="Save current email as template"
                    >
                      <CuteFileTextIcon className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Save as Template</span>
                    </button>
                  )}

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
                            : "text-gray-600 dark:text-white/50 hover:bg-gray-100 dark:hover:bg-white/5",
                        )}
                        title={t("email.compose.setReminder")}
                        aria-label={t("email.compose.setReminder")}
                      >
                        <CuteBellIcon
                          className="w-3.5 h-3.5"
                          aria-hidden="true"
                        />
                        <span>
                          {reminderAt
                            ? format(reminderAt, "MMM d")
                            : t("email.compose.remind")}
                        </span>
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
                        title={t("email.compose.shareAvailability")}
                        aria-label={t("email.compose.shareAvailability")}
                      >
                        <CuteCalendarIcon
                          className="w-3.5 h-3.5"
                          aria-hidden="true"
                        />
                        <span>{t("email.compose.availability")}</span>
                      </button>
                    }
                  />

                  {/* Instant Intro */}
                  <button
                    type="button"
                    onClick={() => setShowInstantIntro(true)}
                    className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs text-gray-600 dark:text-white/50 hover:bg-gray-100 dark:hover:bg-white/5 transition-colors"
                    title={t("email.compose.makeIntro")}
                    aria-label={t("email.compose.makeIntro")}
                  >
                    <CuteUsersIcon className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{t("email.compose.intro")}</span>
                  </button>
                </div>

                {/* Action buttons row */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs text-gray-400 dark:text-white/30">
                    <kbd className="px-1.5 py-0.5 rounded bg-gray-100 dark:bg-white/10 text-gray-500 dark:text-white/40 font-mono">
                      ⌘ Enter
                    </kbd>
                    <span>{t("email.compose.toSend")}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    {/* Save Draft Button */}
                    <button
                      onClick={handleSaveDraft}
                      disabled={
                        isSavingDraft ||
                        (!to.trim() && !subject.trim() && !body.trim())
                      }
                      className="px-3 py-1.5 text-sm text-gray-600 dark:text-white/50 hover:text-gray-800 dark:hover:text-white/70 transition-colors disabled:opacity-50"
                    >
                      {isSavingDraft
                        ? "Saving..."
                        : draftSaved
                          ? "Saved!"
                          : t("email.compose.saveDraft")}
                    </button>

                    <button
                      onClick={onClose}
                      disabled={isSending || isScheduling}
                      className="px-3 py-1.5 text-sm text-gray-600 dark:text-white/50 hover:text-gray-800 dark:hover:text-white/70 transition-colors disabled:opacity-50"
                      title={t("email.compose.discardDraft")}
                      aria-label={t("email.compose.discardDraft")}
                    >
                      {t("email.compose.discard")}
                    </button>

                    {/* Send Later Popover */}
                    <Popover
                      open={showSendLater}
                      onOpenChange={setShowSendLater}
                    >
                      <PopoverTrigger asChild>
                        <button
                          type="button"
                          disabled={
                            !to.trim() || !subject.trim() || !body.trim()
                          }
                          className={cn(
                            "flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm transition-colors",
                            !to.trim() || !subject.trim() || !body.trim()
                              ? "bg-gray-100 dark:bg-white/5 text-gray-400 dark:text-white/30 cursor-not-allowed"
                              : "bg-gray-100 dark:bg-white/10 text-gray-700 dark:text-white/70 hover:bg-gray-200 dark:hover:bg-white/15",
                          )}
                          title={t("email.compose.scheduleSend")}
                          aria-label={t("email.compose.scheduleSend")}
                        >
                          <CuteClockIcon
                            className="w-3.5 h-3.5"
                            aria-hidden="true"
                          />
                          <span>{t("email.compose.later")}</span>
                        </button>
                      </PopoverTrigger>
                      <PopoverContent
                        align="end"
                        className="w-80 p-0 z-[10000]"
                      >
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
                      disabled={
                        isSending ||
                        isScheduling ||
                        !to.trim() ||
                        !subject.trim() ||
                        !body.trim()
                      }
                      className={cn(
                        "px-5 py-1.5 rounded-lg text-white text-sm font-medium transition-colors",
                        isSending ||
                          isScheduling ||
                          !to.trim() ||
                          !subject.trim() ||
                          !body.trim()
                          ? "bg-brand-500/50 cursor-not-allowed"
                          : "bg-brand-500 hover:bg-brand-400",
                      )}
                      title={t("email.compose.sendEmail")}
                      aria-label={t("email.compose.sendEmail")}
                      aria-busy={isSending}
                    >
                      {isSending ? (
                        <span className="flex items-center gap-2">
                          <svg
                            className="animate-spin h-4 w-4"
                            viewBox="0 0 24 24"
                          >
                            <circle
                              className="opacity-25"
                              cx="12"
                              cy="12"
                              r="10"
                              stroke="currentColor"
                              strokeWidth="4"
                              fill="none"
                            />
                            <path
                              className="opacity-75"
                              fill="currentColor"
                              d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                            />
                          </svg>
                          {t("email.compose.sending")}
                        </span>
                      ) : (
                        t("email.compose.send")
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

      <SaveAsTemplateDialog
        open={showSaveAsTemplate}
        onOpenChange={setShowSaveAsTemplate}
        initialSubject={subject}
        initialBody={body}
      />
    </>,
    document.body,
  );
}
