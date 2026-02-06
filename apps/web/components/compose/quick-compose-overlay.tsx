"use client";

import * as React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  useQuickCompose,
  Platform,
  RecentContact,
} from "@/hooks/use-quick-compose";
import { SnippetAutocomplete } from "@/components/compose/snippet-autocomplete";

// Platform configuration
const PLATFORMS: { value: Platform; label: string; color: string }[] = [
  { value: "gmail", label: "Gmail", color: "#EA4335" },
  { value: "slack", label: "Slack", color: "#4A154B" },
  { value: "discord", label: "Discord", color: "#5865F2" },
  { value: "imessage", label: "iMessage", color: "#34C759" },
  { value: "whatsapp", label: "WhatsApp", color: "#25D366" },
  { value: "matrix", label: "Matrix", color: "#0DBD8B" },
];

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

// Icons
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

function UserIcon({ className }: { className?: string }) {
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
      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
      <circle cx="12" cy="7" r="4" />
    </svg>
  );
}

function CommandIcon({ className }: { className?: string }) {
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
      <path d="M18 3a3 3 0 0 0-3 3v12a3 3 0 0 0 3 3 3 3 0 0 0 3-3 3 3 0 0 0-3-3H6a3 3 0 0 0-3 3 3 3 0 0 0 3 3 3 3 0 0 0 3-3V6a3 3 0 0 0-3-3 3 3 0 0 0-3 3 3 3 0 0 0 3 3h12a3 3 0 0 0 3-3 3 3 0 0 0-3-3z" />
    </svg>
  );
}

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

// Contact suggestion item
function ContactItem({
  contact,
  onSelect,
}: {
  contact: RecentContact;
  onSelect: (contact: RecentContact) => void;
}) {
  return (
    <button
      onClick={() => onSelect(contact)}
      className={cn(
        "flex items-center gap-3 w-full px-3 py-2 rounded-lg",
        "hover:bg-accent transition-colors text-left",
      )}
    >
      <div className="flex-shrink-0 w-8 h-8 rounded-full bg-muted flex items-center justify-center overflow-hidden">
        {contact.avatarUrl ? (
          <img
            src={contact.avatarUrl}
            alt={contact.name}
            className="w-full h-full object-cover"
          />
        ) : (
          <UserIcon className="w-4 h-4 text-muted-foreground" />
        )}
      </div>
      <div className="flex-1 min-w-0">
        <div className="text-sm font-medium truncate">{contact.name}</div>
        {contact.email && (
          <div className="text-xs text-muted-foreground truncate">
            {contact.email}
          </div>
        )}
      </div>
      {contact.platform && (
        <PlatformIcon
          platform={contact.platform}
          className="w-4 h-4 text-muted-foreground flex-shrink-0"
        />
      )}
    </button>
  );
}

interface QuickComposeOverlayProps {
  className?: string;
}

/**
 * Quick Compose Overlay - Opens via Cmd+Shift+M (Mac) / Ctrl+Shift+M (Windows)
 * Only renders in Electron environment
 */
export function QuickComposeOverlay({ className }: QuickComposeOverlayProps) {
  const {
    isOpen,
    recipient,
    platform,
    message,
    subject,
    recentContacts,
    isSending,
    error,
    isElectron,
    close,
    setRecipient,
    setPlatform,
    setMessage,
    setSubject,
    fetchContacts,
    send,
    clearError,
  } = useQuickCompose();

  const [searchResults, setSearchResults] = React.useState<RecentContact[]>([]);
  const [showSuggestions, setShowSuggestions] = React.useState(false);
  const recipientInputRef = React.useRef<HTMLInputElement>(null);
  const messageInputRef = React.useRef<HTMLTextAreaElement>(null);

  // Memoized platform click handler
  const handlePlatformClick = React.useCallback(
    (platformValue: Platform) => {
      setPlatform(platformValue);
      clearError();
    },
    [setPlatform, clearError],
  );

  // Focus recipient input when opened
  React.useEffect(() => {
    if (isOpen && recipientInputRef.current) {
      setTimeout(() => recipientInputRef.current?.focus(), 100);
    }
  }, [isOpen]);

  // Search contacts as user types
  React.useEffect(() => {
    if (!recipient.trim()) {
      setSearchResults([]);
      return;
    }

    const searchTimeout = setTimeout(async () => {
      const results = await fetchContacts(recipient);
      setSearchResults(results);
    }, 200);

    return () => clearTimeout(searchTimeout);
  }, [recipient, fetchContacts]);

  // Handle keyboard shortcuts
  React.useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      // Escape to close
      if (e.key === "Escape") {
        e.preventDefault();
        close();
      }
      // Cmd/Ctrl+Enter to send
      if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
        e.preventDefault();
        send();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, close, send]);

  // Handle contact selection
  const handleSelectContact = React.useCallback(
    (contact: RecentContact) => {
      setRecipient(contact.email || contact.name);
      if (contact.platform) {
        setPlatform(contact.platform as Platform);
      }
      setShowSuggestions(false);
      clearError();
      messageInputRef.current?.focus();
    },
    [setRecipient, setPlatform, clearError],
  );

  // Memoized contact list rendering
  const renderedSearchResults = React.useMemo(
    () =>
      searchResults.map((contact) => (
        <ContactItem
          key={contact.id}
          contact={contact}
          onSelect={handleSelectContact}
        />
      )),
    [searchResults, handleSelectContact],
  );

  const renderedRecentContacts = React.useMemo(
    () =>
      recentContacts.map((contact) => (
        <ContactItem
          key={contact.id}
          contact={contact}
          onSelect={handleSelectContact}
        />
      )),
    [recentContacts, handleSelectContact],
  );

  // Memoized platform buttons rendering
  const renderedPlatformButtons = React.useMemo(
    () =>
      PLATFORMS.map((p) => (
        <button
          key={p.value}
          onClick={() => handlePlatformClick(p.value)}
          className={cn(
            "flex items-center gap-2 px-3 py-2 rounded-lg border transition-all",
            platform === p.value
              ? "border-brand-500 bg-brand-500/10 text-brand-500"
              : "border-border/50 bg-muted/30 hover:bg-muted/50 text-muted-foreground hover:text-foreground",
          )}
        >
          <PlatformIcon platform={p.value} className="w-4 h-4" />
          <span className="text-sm">{p.label}</span>
        </button>
      )),
    [platform, handlePlatformClick],
  );

  // Only render in Electron
  if (!isElectron) {
    return null;
  }

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm"
            onClick={close}
          />

          {/* Overlay */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: -20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: -20 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className={cn(
              "fixed left-1/2 top-[15%] -translate-x-1/2 z-50",
              "w-full max-w-lg",
              className,
            )}
          >
            <div className="bg-background border border-border rounded-xl shadow-2xl overflow-hidden">
              {/* Header */}
              <div className="flex items-center justify-between px-4 py-3 border-b border-border/50 bg-muted/30">
                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-1 px-2 py-1 rounded bg-muted text-xs text-muted-foreground">
                    <CommandIcon className="w-3 h-3" />
                    <span>+ Shift + M</span>
                  </div>
                  <h3 className="text-sm font-medium">Quick Compose</h3>
                </div>
                <button
                  onClick={close}
                  className="p-1.5 rounded-lg hover:bg-accent transition-colors"
                >
                  <CloseIcon className="w-4 h-4" />
                </button>
              </div>

              {/* Content */}
              <div className="p-4 space-y-4">
                {/* Error message */}
                {error && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    className="p-3 rounded-lg bg-destructive/10 border border-destructive/20 text-destructive text-sm"
                  >
                    {error}
                    <button
                      onClick={clearError}
                      className="ml-2 underline hover:no-underline"
                    >
                      Dismiss
                    </button>
                  </motion.div>
                )}

                {/* Recipient field */}
                <div className="relative">
                  <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                    To
                  </label>
                  <input
                    ref={recipientInputRef}
                    type="text"
                    value={recipient}
                    onChange={(e) => {
                      setRecipient(e.target.value);
                      setShowSuggestions(true);
                      clearError();
                    }}
                    onFocus={() => setShowSuggestions(true)}
                    placeholder="Name, email, or phone number"
                    className={cn(
                      "mt-1 w-full px-3 py-2.5 rounded-lg",
                      "bg-muted/50 border border-border/50",
                      "text-sm placeholder:text-muted-foreground",
                      "focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500/50",
                      "transition-all",
                    )}
                  />

                  {/* Contact suggestions */}
                  <AnimatePresence>
                    {showSuggestions &&
                      (recentContacts.length > 0 ||
                        searchResults.length > 0) && (
                        <motion.div
                          initial={{ opacity: 0, y: -10 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -10 }}
                          className="absolute top-full left-0 right-0 mt-1 py-2 bg-background border border-border rounded-lg shadow-lg z-10 max-h-48 overflow-auto"
                        >
                          {searchResults.length > 0 ? (
                            renderedSearchResults
                          ) : (
                            <>
                              <div className="px-3 py-1 text-xs text-muted-foreground font-medium">
                                Recent
                              </div>
                              {renderedRecentContacts}
                            </>
                          )}
                        </motion.div>
                      )}
                  </AnimatePresence>
                </div>

                {/* Platform selector */}
                <div>
                  <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                    Platform
                  </label>
                  <div className="mt-1 flex flex-wrap gap-2">
                    {renderedPlatformButtons}
                  </div>
                </div>

                {/* Subject field (for email platforms) */}
                {platform === "gmail" && (
                  <div>
                    <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                      Subject
                    </label>
                    <input
                      type="text"
                      value={subject}
                      onChange={(e) => {
                        setSubject(e.target.value);
                        clearError();
                      }}
                      placeholder="Email subject"
                      className={cn(
                        "mt-1 w-full px-3 py-2.5 rounded-lg",
                        "bg-muted/50 border border-border/50",
                        "text-sm placeholder:text-muted-foreground",
                        "focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500/50",
                        "transition-all",
                      )}
                    />
                  </div>
                )}

                {/* Message field */}
                <div>
                  <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                    Message
                  </label>
                  <SnippetAutocomplete
                    value={message}
                    onChange={(val) => {
                      setMessage(val);
                      clearError();
                    }}
                  >
                    <textarea
                      ref={messageInputRef}
                      value={message}
                      onChange={(e) => {
                        setMessage(e.target.value);
                        clearError();
                      }}
                      placeholder="Type ; for snippets..."
                      rows={4}
                      className={cn(
                        "mt-1 w-full px-3 py-2.5 rounded-lg resize-none",
                        "bg-muted/50 border border-border/50",
                        "text-sm placeholder:text-muted-foreground",
                        "focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500/50",
                        "transition-all",
                      )}
                    />
                  </SnippetAutocomplete>
                </div>
              </div>

              {/* Footer */}
              <div className="px-4 py-3 border-t border-border/50 bg-muted/30 flex items-center justify-between">
                <div className="text-xs text-muted-foreground">
                  <kbd className="px-1.5 py-0.5 rounded bg-muted border border-border/50 text-[10px]">
                    {typeof window !== "undefined" &&
                    navigator.platform.includes("Mac")
                      ? "Cmd"
                      : "Ctrl"}
                  </kbd>
                  {" + "}
                  <kbd className="px-1.5 py-0.5 rounded bg-muted border border-border/50 text-[10px]">
                    Enter
                  </kbd>
                  {" to send"}
                </div>
                <Button
                  onClick={send}
                  disabled={
                    !recipient.trim() ||
                    !message.trim() ||
                    !platform ||
                    isSending
                  }
                  className="gap-2"
                >
                  {isSending ? (
                    <>
                      <Spinner className="w-4 h-4" />
                      Sending...
                    </>
                  ) : (
                    <>
                      <SendIcon className="w-4 h-4" />
                      Send
                    </>
                  )}
                </Button>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}

export default QuickComposeOverlay;
