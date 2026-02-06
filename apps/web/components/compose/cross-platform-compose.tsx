"use client";

import * as React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/lib/i18n/context";
import { SnippetAutocomplete } from "@/components/compose/snippet-autocomplete";

// Platform icon component
function PlatformIcon({
  platform,
  className,
}: {
  platform: string;
  className?: string;
}) {
  const iconMap: Record<string, React.ReactNode> = {
    gmail: (
      <svg className={className} viewBox="0 0 24 24" fill="currentColor">
        <path d="M24 5.457v13.909c0 .904-.732 1.636-1.636 1.636h-3.819V11.73L12 16.64l-6.545-4.91v9.273H1.636A1.636 1.636 0 0 1 0 19.366V5.457c0-2.023 2.309-3.178 3.927-1.964L5.455 4.64 12 9.548l6.545-4.91 1.528-1.145C21.69 2.28 24 3.434 24 5.457z" />
      </svg>
    ),
    slack: (
      <svg className={className} viewBox="0 0 24 24" fill="currentColor">
        <path d="M5.042 15.165a2.528 2.528 0 0 1-2.52 2.523A2.528 2.528 0 0 1 0 15.165a2.527 2.527 0 0 1 2.522-2.52h2.52v2.52zM6.313 15.165a2.527 2.527 0 0 1 2.521-2.52 2.527 2.527 0 0 1 2.521 2.52v6.313A2.528 2.528 0 0 1 8.834 24a2.528 2.528 0 0 1-2.521-2.522v-6.313zM8.834 5.042a2.528 2.528 0 0 1-2.521-2.52A2.528 2.528 0 0 1 8.834 0a2.528 2.528 0 0 1 2.521 2.522v2.52H8.834zM8.834 6.313a2.528 2.528 0 0 1 2.521 2.521 2.528 2.528 0 0 1-2.521 2.521H2.522A2.528 2.528 0 0 1 0 8.834a2.528 2.528 0 0 1 2.522-2.521h6.312zM18.956 8.834a2.528 2.528 0 0 1 2.522-2.521A2.528 2.528 0 0 1 24 8.834a2.528 2.528 0 0 1-2.522 2.521h-2.522V8.834zM17.688 8.834a2.528 2.528 0 0 1-2.523 2.521 2.527 2.527 0 0 1-2.52-2.521V2.522A2.527 2.527 0 0 1 15.165 0a2.528 2.528 0 0 1 2.523 2.522v6.312zM15.165 18.956a2.528 2.528 0 0 1 2.523 2.522A2.528 2.528 0 0 1 15.165 24a2.527 2.527 0 0 1-2.52-2.522v-2.522h2.52zM15.165 17.688a2.527 2.527 0 0 1-2.52-2.523 2.526 2.526 0 0 1 2.52-2.52h6.313A2.527 2.527 0 0 1 24 15.165a2.528 2.528 0 0 1-2.522 2.523h-6.313z" />
      </svg>
    ),
    discord: (
      <svg className={className} viewBox="0 0 24 24" fill="currentColor">
        <path d="M20.317 4.3698a19.7913 19.7913 0 00-4.8851-1.5152.0741.0741 0 00-.0785.0371c-.211.3753-.4447.8648-.6083 1.2495-1.8447-.2762-3.68-.2762-5.4868 0-.1636-.3933-.4058-.8742-.6177-1.2495a.077.077 0 00-.0785-.037 19.7363 19.7363 0 00-4.8852 1.515.0699.0699 0 00-.0321.0277C.5334 9.0458-.319 13.5799.0992 18.0578a.0824.0824 0 00.0312.0561c2.0528 1.5076 4.0413 2.4228 5.9929 3.0294a.0777.0777 0 00.0842-.0276c.4616-.6304.8731-1.2952 1.226-1.9942a.076.076 0 00-.0416-.1057c-.6528-.2476-1.2743-.5495-1.8722-.8923a.077.077 0 01-.0076-.1277c.1258-.0943.2517-.1923.3718-.2914a.0743.0743 0 01.0776-.0105c3.9278 1.7933 8.18 1.7933 12.0614 0a.0739.0739 0 01.0785.0095c.1202.099.246.1981.3728.2924a.077.077 0 01-.0066.1276 12.2986 12.2986 0 01-1.873.8914.0766.0766 0 00-.0407.1067c.3604.698.7719 1.3628 1.225 1.9932a.076.076 0 00.0842.0286c1.961-.6067 3.9495-1.5219 6.0023-3.0294a.077.077 0 00.0313-.0552c.5004-5.177-.8382-9.6739-3.5485-13.6604a.061.061 0 00-.0312-.0286zM8.02 15.3312c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9555-2.4189 2.157-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.9555 2.4189-2.1569 2.4189zm7.9748 0c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9554-2.4189 2.1569-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.946 2.4189-2.1568 2.4189Z" />
      </svg>
    ),
    imessage: (
      <svg className={className} viewBox="0 0 24 24" fill="currentColor">
        <path d="M12 2C6.477 2 2 6.477 2 12c0 1.89.525 3.66 1.438 5.168L2.546 20.2A1.5 1.5 0 0 0 4 22l3.032-.892A9.96 9.96 0 0 0 12 22c5.523 0 10-4.477 10-10S17.523 2 12 2z" />
      </svg>
    ),
    whatsapp: (
      <svg className={className} viewBox="0 0 24 24" fill="currentColor">
        <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
      </svg>
    ),
    matrix: (
      <svg className={className} viewBox="0 0 24 24" fill="currentColor">
        <path d="M.632.55v22.9H2.28V24H0V0h2.28v.55zm7.043 7.26v1.157h.033c.309-.443.683-.784 1.117-1.024.433-.245.936-.365 1.5-.365.54 0 1.033.107 1.481.314.448.208.785.582 1.02 1.108.254-.374.6-.706 1.034-.992.434-.287.95-.43 1.546-.43.453 0 .872.056 1.26.167.388.11.716.286.993.53.276.245.489.559.646.951.152.392.23.863.23 1.417v5.728h-2.349V11.52c0-.286-.01-.559-.032-.812a1.755 1.755 0 00-.18-.66 1.106 1.106 0 00-.438-.448c-.194-.11-.457-.166-.785-.166-.332 0-.6.064-.803.189a1.38 1.38 0 00-.48.499 1.946 1.946 0 00-.231.696 5.56 5.56 0 00-.06.785v4.768h-2.35v-4.8c0-.254-.004-.503-.018-.752a2.074 2.074 0 00-.143-.688 1.052 1.052 0 00-.415-.503c-.194-.125-.476-.19-.854-.19-.111 0-.259.024-.439.074a1.532 1.532 0 00-.51.255c-.16.122-.295.294-.41.52-.117.228-.174.52-.174.888v5.196h-2.35V7.81zm16.695 15.64V.55H22.72V0H25v24h-2.28v-.55z" />
      </svg>
    ),
  };

  return (
    iconMap[platform.toLowerCase()] || (
      <svg
        className={className}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      >
        <circle cx="12" cy="12" r="10" />
        <path d="M8 12h8M12 8v8" />
      </svg>
    )
  );
}

// Loading spinner
function Spinner({ className }: { className?: string }) {
  return (
    <motion.div
      animate={{ rotate: 360 }}
      transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
      className={cn(
        "border-2 border-current/30 border-t-current rounded-full",
        className,
      )}
    />
  );
}

// Action type icons
function ActionIcon({
  action,
  className,
}: {
  action: string;
  className?: string;
}) {
  switch (action) {
    case "reply":
      return (
        <svg
          className={className}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <polyline points="9 17 4 12 9 7" />
          <path d="M20 18v-2a4 4 0 0 0-4-4H4" />
        </svg>
      );
    case "forward":
      return (
        <svg
          className={className}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <polyline points="15 17 20 12 15 7" />
          <path d="M4 18v-2a4 4 0 0 1 4-4h12" />
        </svg>
      );
    case "share":
      return (
        <svg
          className={className}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="18" cy="5" r="3" />
          <circle cx="6" cy="12" r="3" />
          <circle cx="18" cy="19" r="3" />
          <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
          <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
        </svg>
      );
    case "summarize":
      return (
        <svg
          className={className}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <line x1="21" y1="10" x2="3" y2="10" />
          <line x1="21" y1="6" x2="3" y2="6" />
          <line x1="21" y1="14" x2="3" y2="14" />
          <line x1="21" y1="18" x2="3" y2="18" />
        </svg>
      );
    default:
      return (
        <svg
          className={className}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="12" cy="12" r="10" />
          <polyline points="12 16 16 12 12 8" />
          <line x1="8" y1="12" x2="16" y2="12" />
        </svg>
      );
  }
}

// Send icon
function SendIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <line x1="22" y1="2" x2="11" y2="13" />
      <polygon points="22 2 15 22 11 13 2 9 22 2" />
    </svg>
  );
}

// Close icon
function CloseIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  );
}

// Sparkles icon for AI
function SparklesIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z" />
      <path d="M5 3v4" />
      <path d="M19 17v4" />
      <path d="M3 5h4" />
      <path d="M17 19h4" />
    </svg>
  );
}

export interface ComposeData {
  to?: string[];
  cc?: string[];
  subject?: string;
  body?: string;
  replyToMessageId?: string;
  replyToThreadId?: string;
  attachments?: Array<{ id: string; filename: string }>;
  targetPlatform: string;
  sourcePlatform?: string;
}

export interface BridgeResult {
  intent: {
    actionType: string;
    sourcePlatform: string | null;
    targetPlatform: string | null;
    referencedPeople: string[];
    topics: string[];
    confidence: number;
  };
  sourceContent?: {
    message?: {
      id: string;
      content: string;
      sender: string;
      platform: string;
      conversationId: string;
      conversationTitle?: string;
      timestamp: string;
    };
    threadContext?: Array<{
      id: string;
      content: string;
      sender: string;
      timestamp: string;
    }>;
    attachments?: Array<{
      id: string;
      filename: string;
      mimeType: string;
    }>;
  };
  composeData?: ComposeData;
  summary?: string;
  suggestedActions: Array<{
    label: string;
    actionType: string;
    metadata?: Record<string, unknown>;
  }>;
  confidence: number;
  warnings?: string[];
}

interface CrossPlatformComposeProps {
  initialQuery?: string;
  onClose?: () => void;
  onSend?: (data: ComposeData) => Promise<void>;
  className?: string;
}

export function CrossPlatformCompose({
  initialQuery = "",
  onClose,
  onSend,
  className,
}: CrossPlatformComposeProps) {
  const { t } = useTranslation();
  const [query, setQuery] = React.useState(initialQuery);
  const [loading, setLoading] = React.useState(false);
  const [result, setResult] = React.useState<BridgeResult | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [sending, setSending] = React.useState(false);

  // Editable compose fields
  const [to, setTo] = React.useState<string[]>([]);
  const [cc, setCc] = React.useState<string[]>([]);
  const [subject, setSubject] = React.useState("");
  const [body, setBody] = React.useState("");

  const inputRef = React.useRef<HTMLInputElement>(null);

  // Focus input on mount
  React.useEffect(() => {
    inputRef.current?.focus();
  }, []);

  // Update editable fields when result changes
  React.useEffect(() => {
    if (result?.composeData) {
      setTo(result.composeData.to || []);
      setCc(result.composeData.cc || []);
      setSubject(result.composeData.subject || "");
      setBody(result.composeData.body || "");
    }
  }, [result]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim() || loading) return;

    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const response = await fetch("/api/ai/context-bridge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: query.trim() }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Failed to process request");
      }

      const data: BridgeResult = await response.json();
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred");
    } finally {
      setLoading(false);
    }
  };

  const handleSend = async () => {
    if (!result?.composeData || sending) return;

    setSending(true);
    try {
      const composeData: ComposeData = {
        ...result.composeData,
        to,
        cc,
        subject,
        body,
      };

      if (onSend) {
        await onSend(composeData);
      } else {
        // Default: send via messages API
        const response = await fetch("/api/messages/send", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(composeData),
        });

        if (!response.ok) {
          throw new Error("Failed to send message");
        }
      }

      // Reset state
      setQuery("");
      setResult(null);
      onClose?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send");
    } finally {
      setSending(false);
    }
  };

  const handleActionClick = (action: BridgeResult["suggestedActions"][0]) => {
    if (action.metadata?.composeData) {
      const newComposeData = action.metadata.composeData as ComposeData;
      setTo(newComposeData.to || []);
      setCc(newComposeData.cc || []);
      setSubject(newComposeData.subject || "");
      setBody(newComposeData.body || "");
    }
  };

  return (
    <div
      className={cn(
        "flex flex-col bg-background border border-border rounded-xl shadow-lg overflow-hidden",
        className,
      )}
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-border/50 bg-muted/30">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-brand-500/10">
            <SparklesIcon className="w-4 h-4 text-brand-500" />
          </div>
          <div>
            <h3 className="text-sm font-medium">
              {t("compose.crossPlatform.title")}
            </h3>
            <p className="text-xs text-muted-foreground">
              {t("compose.crossPlatform.subtitle")}
            </p>
          </div>
        </div>
        {onClose && (
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-accent transition-colors"
          >
            <CloseIcon className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Query Input */}
      <form onSubmit={handleSubmit} className="p-4 border-b border-border/50">
        <div className="flex gap-2">
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("compose.crossPlatform.placeholder")}
            className={cn(
              "flex-1 px-4 py-2.5 rounded-lg",
              "bg-muted/50 border border-border/50",
              "text-sm placeholder:text-muted-foreground",
              "focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500/50",
              "transition-all",
            )}
            disabled={loading}
          />
          <Button
            type="submit"
            disabled={!query.trim() || loading}
            className="px-4"
          >
            {loading ? (
              <Spinner className="w-4 h-4" />
            ) : (
              t("compose.crossPlatform.go")
            )}
          </Button>
        </div>

        {/* Example queries */}
        <div className="mt-2 flex flex-wrap gap-1.5">
          {[
            t("compose.crossPlatform.examples.replyToJohn"),
            t("compose.crossPlatform.examples.summarizeSlack"),
            t("compose.crossPlatform.examples.forwardToSarah"),
          ].map((example) => (
            <button
              key={example}
              type="button"
              onClick={() => setQuery(example)}
              className="px-2 py-1 text-xs rounded-md bg-muted/50 text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
            >
              {example}
            </button>
          ))}
        </div>
      </form>

      {/* Content Area */}
      <div className="flex-1 overflow-auto">
        <AnimatePresence mode="wait">
          {loading && (
            <motion.div
              key="loading"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex flex-col items-center justify-center py-12 text-muted-foreground"
            >
              <Spinner className="w-8 h-8 mb-3" />
              <p className="text-sm">{t("compose.crossPlatform.analyzing")}</p>
            </motion.div>
          )}

          {error && (
            <motion.div
              key="error"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="p-4"
            >
              <div className="p-4 rounded-lg bg-destructive/10 border border-destructive/20 text-destructive">
                <p className="text-sm font-medium">
                  {t("compose.crossPlatform.error")}
                </p>
                <p className="text-sm mt-1">{error}</p>
              </div>
            </motion.div>
          )}

          {result && (
            <motion.div
              key="result"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="p-4 space-y-4"
            >
              {/* Intent Card */}
              <div className="p-3 rounded-lg bg-brand-500/5 border border-brand-500/20">
                <div className="flex items-center gap-2 mb-2">
                  <ActionIcon
                    action={result.intent.actionType}
                    className="w-4 h-4 text-brand-500"
                  />
                  <span className="text-sm font-medium capitalize">
                    {result.intent.actionType}
                  </span>
                  {result.intent.sourcePlatform && (
                    <>
                      <span className="text-muted-foreground">
                        {t("compose.crossPlatform.from")}
                      </span>
                      <div className="flex items-center gap-1">
                        <PlatformIcon
                          platform={result.intent.sourcePlatform}
                          className="w-4 h-4"
                        />
                        <span className="text-sm capitalize">
                          {result.intent.sourcePlatform}
                        </span>
                      </div>
                    </>
                  )}
                </div>
                <div className="flex items-center gap-4 text-xs text-muted-foreground">
                  <span>
                    {t("compose.crossPlatform.confidence", {
                      percentage: Math.round(result.confidence * 100),
                    })}
                  </span>
                  {result.intent.referencedPeople.length > 0 && (
                    <span>
                      {t("compose.crossPlatform.people", {
                        names: result.intent.referencedPeople.join(", "),
                      })}
                    </span>
                  )}
                </div>
              </div>

              {/* Warnings */}
              {result.warnings && result.warnings.length > 0 && (
                <div className="p-3 rounded-lg bg-semantic-warning/10 border border-semantic-warning/20">
                  {result.warnings.map((warning, i) => (
                    <p key={i} className="text-sm text-semantic-warning">
                      {warning}
                    </p>
                  ))}
                </div>
              )}

              {/* Summary (for summarize action) */}
              {result.summary && (
                <div className="p-4 rounded-lg bg-muted/50 border border-border/50">
                  <h4 className="text-sm font-medium mb-2">
                    {t("compose.crossPlatform.summary")}
                  </h4>
                  <p className="text-sm text-muted-foreground">
                    {result.summary}
                  </p>
                </div>
              )}

              {/* Source Content Preview */}
              {result.sourceContent?.message && (
                <div className="p-3 rounded-lg bg-muted/30 border border-border/50">
                  <div className="flex items-center gap-2 mb-2">
                    <PlatformIcon
                      platform={result.sourceContent.message.platform}
                      className="w-4 h-4 text-muted-foreground"
                    />
                    <span className="text-xs font-medium">
                      {result.sourceContent.message.sender}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {new Date(
                        result.sourceContent.message.timestamp,
                      ).toLocaleDateString()}
                    </span>
                  </div>
                  <p className="text-sm text-muted-foreground line-clamp-3">
                    {result.sourceContent.message.content}
                  </p>
                </div>
              )}

              {/* Compose Form */}
              {result.composeData && (
                <div className="space-y-3">
                  <div className="flex items-center gap-2 text-xs text-muted-foreground mb-2">
                    <span>{t("compose.crossPlatform.composeOn")}</span>
                    <div className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-muted">
                      <PlatformIcon
                        platform={result.composeData.targetPlatform}
                        className="w-3 h-3"
                      />
                      <span className="capitalize">
                        {result.composeData.targetPlatform}
                      </span>
                    </div>
                  </div>

                  {/* To Field */}
                  <div>
                    <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                      {t("compose.crossPlatform.toLabel")}
                    </label>
                    <input
                      type="text"
                      value={to.join(", ")}
                      onChange={(e) =>
                        setTo(e.target.value.split(",").map((s) => s.trim()))
                      }
                      className={cn(
                        "mt-1 w-full px-3 py-2 rounded-lg",
                        "bg-muted/50 border border-border/50",
                        "text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/30",
                      )}
                      placeholder="recipient@example.com"
                    />
                  </div>

                  {/* Subject Field (for email) */}
                  {(result.composeData.targetPlatform === "gmail" ||
                    result.composeData.targetPlatform === "outlook") && (
                    <div>
                      <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                        {t("compose.crossPlatform.subjectLabel")}
                      </label>
                      <input
                        type="text"
                        value={subject}
                        onChange={(e) => setSubject(e.target.value)}
                        className={cn(
                          "mt-1 w-full px-3 py-2 rounded-lg",
                          "bg-muted/50 border border-border/50",
                          "text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/30",
                        )}
                      />
                    </div>
                  )}

                  {/* Body Field */}
                  <div>
                    <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                      {t("compose.crossPlatform.messageLabel")}
                    </label>
                    <SnippetAutocomplete
                      value={body}
                      onChange={setBody}
                    >
                      <textarea
                        value={body}
                        onChange={(e) => setBody(e.target.value)}
                        rows={5}
                        placeholder="Type ; for snippets..."
                        className={cn(
                          "mt-1 w-full px-3 py-2 rounded-lg resize-none",
                          "bg-muted/50 border border-border/50",
                          "text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/30",
                        )}
                      />
                    </SnippetAutocomplete>
                  </div>

                  {/* Attachments */}
                  {result.composeData.attachments &&
                    result.composeData.attachments.length > 0 && (
                      <div>
                        <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                          {t("compose.crossPlatform.attachmentsLabel")}
                        </label>
                        <div className="mt-1 flex flex-wrap gap-2">
                          {result.composeData.attachments.map((att) => (
                            <div
                              key={att.id}
                              className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-muted/50 border border-border/50"
                            >
                              <svg
                                className="w-4 h-4 text-muted-foreground"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2"
                              >
                                <path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48" />
                              </svg>
                              <span className="text-sm">{att.filename}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                </div>
              )}

              {/* Suggested Actions */}
              {result.suggestedActions.length > 0 && !result.composeData && (
                <div>
                  <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-2">
                    {t("compose.crossPlatform.actionsLabel")}
                  </h4>
                  <div className="flex flex-wrap gap-2">
                    {result.suggestedActions.map((action, i) => (
                      <button
                        key={i}
                        onClick={() => handleActionClick(action)}
                        className={cn(
                          "flex items-center gap-2 px-3 py-2 rounded-lg",
                          "bg-muted/50 border border-border/50",
                          "text-sm hover:bg-accent hover:border-accent transition-colors",
                        )}
                      >
                        <ActionIcon
                          action={action.actionType}
                          className="w-4 h-4"
                        />
                        {action.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Footer with Send Button */}
      {result?.composeData && (
        <div className="px-4 py-3 border-t border-border/50 bg-muted/30">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <PlatformIcon
                platform={result.composeData.targetPlatform}
                className="w-4 h-4"
              />
              <span>
                {t("compose.crossPlatform.sendingVia", {
                  platform: result.composeData.targetPlatform,
                })}
              </span>
            </div>
            <Button onClick={handleSend} disabled={sending || to.length === 0}>
              {sending ? (
                <Spinner className="w-4 h-4" />
              ) : (
                <>
                  <SendIcon className="w-4 h-4 mr-2" />
                  {t("compose.crossPlatform.send")}
                </>
              )}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Hook for using context bridge functionality
 */
export function useContextBridge() {
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const executeBridge = React.useCallback(
    async (query: string): Promise<BridgeResult | null> => {
      setLoading(true);
      setError(null);

      try {
        const response = await fetch("/api/ai/context-bridge", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ query }),
        });

        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.error || "Failed to process request");
        }

        return await response.json();
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "An error occurred";
        setError(message);
        return null;
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  return { executeBridge, loading, error };
}
