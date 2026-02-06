"use client";

import { useState, useEffect, useCallback } from "react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  CuteSearchIcon,
  CuteMessageIcon,
  CuteChevronRightIcon,
  CuteLoaderIcon,
  CuteUserPlusIcon,
  CuteClockIcon,
  CuteSparklesIcon,
} from "@/components/icons/cute-icons";
import {
  GmailIcon,
  SlackIcon,
  DiscordIcon,
  IMessageIcon,
} from "@/components/icons/channel-icons";
import { ContactsIcon } from "@/components/icons/feature-icons";
import { useTranslation } from "@/lib/i18n/context";

// ═══════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════

interface Contact {
  id: string;
  name: string | null;
  email: string | null;
  avatarUrl: string | null;
  metadata: {
    platforms?: string[];
    phone?: string;
  } | null;
  conversationCount: number;
  updatedAt: string;
}

interface ContactsPeekProps {
  onOpenFullContacts?: () => void;
  onSelectContact?: (contact: Contact) => void;
  className?: string;
}

// ═══════════════════════════════════════════════════════════════════════════
// HELPERS
// ═══════════════════════════════════════════════════════════════════════════

const platformIcons: Record<
  string,
  React.ComponentType<{ className?: string }>
> = {
  GMAIL: GmailIcon,
  SLACK: SlackIcon,
  DISCORD: DiscordIcon,
  IMESSAGE: IMessageIcon,
};

const platformColors: Record<string, string> = {
  GMAIL: "#ea4335",
  SLACK: "#4a154b",
  DISCORD: "#5865f2",
  IMESSAGE: "#34c759",
};

function getInitials(name: string | null, email: string | null): string {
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
}

function getTimeAgo(dateStr: string): string {
  const date = new Date(dateStr);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 7) return `${diffDays}d ago`;
  return date.toLocaleDateString();
}

// ═══════════════════════════════════════════════════════════════════════════
// CONTACT ITEM
// ═══════════════════════════════════════════════════════════════════════════

function ContactItem({
  contact,
  index,
  onClick,
}: {
  contact: Contact;
  index: number;
  onClick?: () => void;
}) {
  const { t } = useTranslation();
  const platforms =
    contact.metadata?.platforms?.filter(
      (p): p is string => typeof p === "string" && p.length > 0,
    ) || [];
  const primaryPlatform = platforms[0];
  const PlatformIcon = primaryPlatform
    ? platformIcons[primaryPlatform]
    : CuteMessageIcon;
  const platformColor = primaryPlatform
    ? platformColors[primaryPlatform]
    : "#888";

  return (
    <motion.button
      initial={{ opacity: 0, x: -10 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: index * 0.04, duration: 0.2 }}
      onClick={onClick}
      className={cn(
        "w-full flex items-center gap-3 p-2.5 rounded-xl",
        "hover:bg-gradient-to-r hover:from-teal-500/10 hover:to-transparent",
        "transition-all duration-200 text-left group",
      )}
    >
      {/* Avatar with platform indicator */}
      <div className="relative flex-shrink-0">
        <Avatar className="h-10 w-10 ring-2 ring-background">
          {contact.avatarUrl && <AvatarImage src={contact.avatarUrl} alt="" />}
          <AvatarFallback className="bg-muted text-muted-foreground text-xs font-medium">
            {getInitials(contact.name, contact.email)}
          </AvatarFallback>
        </Avatar>
        {/* Platform badge */}
        {PlatformIcon && (
          <div
            className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-background flex items-center justify-center ring-2 ring-background"
            style={{ color: platformColor }}
          >
            <PlatformIcon className="h-2.5 w-2.5" />
          </div>
        )}
      </div>

      {/* Info */}
      <div className="flex-1 min-w-0">
        <p className="font-medium text-sm truncate">
          {contact.name || contact.email || t("header.contacts.unknown")}
        </p>
        <div className="flex items-center gap-2 mt-0.5">
          <span className="text-[11px] text-muted-foreground flex items-center gap-1">
            <CuteClockIcon className="h-2.5 w-2.5" />
            {getTimeAgo(contact.updatedAt)}
          </span>
          {contact.conversationCount > 0 && (
            <span className="text-[11px] text-muted-foreground">
              • {contact.conversationCount}{" "}
              {contact.conversationCount === 1
                ? t("header.contacts.chat")
                : t("header.contacts.chats")}
            </span>
          )}
        </div>
      </div>

      {/* Action hint */}
      <CuteChevronRightIcon className="h-4 w-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
    </motion.button>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// MAIN COMPONENT
// ═══════════════════════════════════════════════════════════════════════════

export function ContactsPeek({
  onOpenFullContacts,
  onSelectContact,
  className,
}: ContactsPeekProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  const fetchContacts = useCallback(
    async (searchQuery?: string) => {
      setIsLoading(true);
      setError(null);

      try {
        const params = new URLSearchParams({
          sortBy: "recent",
          limit: "8",
          ...(searchQuery && { search: searchQuery }),
        });

        const response = await fetch(`/api/contacts?${params}`);
        if (!response.ok) throw new Error("Failed to fetch");

        const data = await response.json();

        // Filter out system contacts and get real people
        const realContacts = (data.contacts || [])
          .filter((c: Contact) => {
            const name = c.name || "";
            // Skip bots, system entries, short codes
            if (/@.*bot:/i.test(name)) return false;
            if (/^\d{4,6}$/.test(name)) return false;
            if (/^discord_\d{15,}$/i.test(name)) return false;
            if (name.startsWith("#")) return false;
            return true;
          })
          .slice(0, 6);

        setContacts(realContacts);
      } catch {
        setError(t("header.contacts.unableToLoad"));
        setContacts([]);
      } finally {
        setIsLoading(false);
      }
    },
    [t],
  );

  useEffect(() => {
    if (open) {
      fetchContacts();
    }
  }, [open, fetchContacts]);

  // Debounced search
  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(() => {
      fetchContacts(search || undefined);
    }, 300);
    return () => clearTimeout(timer);
  }, [search, open, fetchContacts]);

  const handleContactClick = (contact: Contact) => {
    setOpen(false);
    onSelectContact?.(contact);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className={cn("hidden sm:flex h-9 w-9", className)}
          aria-label={t("header.contacts.title")}
        >
          <ContactsIcon size={20} />
        </Button>
      </PopoverTrigger>

      <PopoverContent
        align="end"
        sideOffset={8}
        className={cn(
          "w-80 p-0 overflow-hidden",
          "bg-background/95 backdrop-blur-xl",
          "border border-border/50",
          "shadow-2xl shadow-black/20",
          "rounded-2xl",
        )}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: -10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
        >
          {/* Header with search */}
          <div className="relative px-4 pt-4 pb-3 border-b border-border/30">
            {/* Ambient glow */}
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-32 h-16 bg-cyan-500/20 blur-3xl pointer-events-none" />

            <div className="relative">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <ContactsIcon size={16} className="text-cyan-400" />
                  <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                    {t("header.contacts.title")}
                  </span>
                </div>
                <span className="text-xs text-muted-foreground tabular-nums">
                  {t("header.contacts.recentContacts", {
                    count: contacts.length,
                  })}
                </span>
              </div>

              {/* Compact search */}
              <div className="relative">
                <CuteSearchIcon className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                <Input
                  placeholder={t("search.placeholderPeople")}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className={cn(
                    "h-8 pl-8 text-sm",
                    "bg-muted/50 border-border/50",
                    "focus-visible:ring-1 focus-visible:ring-cyan-500/50",
                    "rounded-lg",
                  )}
                />
              </div>
            </div>
          </div>

          {/* Contacts list */}
          <div className="p-2 max-h-[300px] overflow-y-auto">
            {isLoading ? (
              <div className="flex items-center justify-center py-8">
                <CuteLoaderIcon className="h-5 w-5 animate-spin text-cyan-400" />
              </div>
            ) : error ? (
              <div className="text-center py-6 px-4">
                <ContactsIcon
                  size={32}
                  className="text-muted-foreground/40 mx-auto mb-2"
                />
                <p className="text-sm text-muted-foreground">{error}</p>
              </div>
            ) : contacts.length === 0 ? (
              <div className="text-center py-6 px-4">
                <div className="w-12 h-12 rounded-full bg-cyan-500/10 flex items-center justify-center mx-auto mb-3">
                  {search ? (
                    <CuteSearchIcon className="h-5 w-5 text-cyan-400" />
                  ) : (
                    <CuteUserPlusIcon className="h-5 w-5 text-cyan-400" />
                  )}
                </div>
                <p className="text-sm font-medium">
                  {search
                    ? t("search.noMatches")
                    : t("header.contacts.noContactsYet")}
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  {search
                    ? t("search.noMatchesTip")
                    : t("header.contacts.noContactsTip")}
                </p>
              </div>
            ) : (
              <div className="space-y-0.5">
                {contacts.map((contact, index) => (
                  <ContactItem
                    key={contact.id || `contact-${index}`}
                    contact={contact}
                    index={index}
                    onClick={() => handleContactClick(contact)}
                  />
                ))}
              </div>
            )}
          </div>

          {/* Footer */}
          {onOpenFullContacts && (
            <div className="px-3 pb-3">
              <Button
                variant="ghost"
                size="sm"
                className={cn(
                  "w-full h-9 justify-between text-xs",
                  "text-muted-foreground hover:text-foreground",
                  "bg-muted/30 hover:bg-muted/50",
                  "rounded-xl",
                )}
                onClick={() => {
                  setOpen(false);
                  onOpenFullContacts();
                }}
              >
                <span className="flex items-center gap-2">
                  <CuteSparklesIcon className="h-3.5 w-3.5" />
                  {t("header.contacts.viewAllContacts")}
                </span>
                <CuteChevronRightIcon className="h-3.5 w-3.5" />
              </Button>
            </div>
          )}
        </motion.div>
      </PopoverContent>
    </Popover>
  );
}
