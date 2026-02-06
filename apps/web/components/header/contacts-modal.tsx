"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  CuteSearchIcon,
  CuteMessageIcon,
  CuteLoaderIcon,
  CuteClockIcon,
  CuteXIcon,
  CuteMailIcon,
  CutePhoneIcon,
  CuteChevronRightIcon,
  CuteStarIcon,
} from "@/components/icons/cute-icons";
import { ContactsIcon } from "@/components/icons/feature-icons";
import {
  GmailIcon,
  SlackIcon,
  DiscordIcon,
  IMessageIcon,
} from "@/components/icons/channel-icons";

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

interface ContactsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelectContact?: (contact: Contact) => void;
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

const platformNames: Record<string, string> = {
  GMAIL: "Email",
  SLACK: "Slack",
  DISCORD: "Discord",
  IMESSAGE: "iMessage",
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
  isSelected,
  onClick,
  onKeyDown,
}: {
  contact: Contact;
  index: number;
  isSelected?: boolean;
  onClick?: () => void;
  onKeyDown?: (e: React.KeyboardEvent) => void;
}) {
  const platforms =
    contact.metadata?.platforms?.filter(
      (p): p is string => typeof p === "string" && p.length > 0,
    ) || [];
  const itemRef = useRef<HTMLButtonElement>(null);

  // Auto-scroll selected item into view
  useEffect(() => {
    if (isSelected && itemRef.current) {
      itemRef.current.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
  }, [isSelected]);

  return (
    <motion.button
      ref={itemRef}
      initial={{ opacity: 0, x: -10 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: index * 0.02, duration: 0.15 }}
      onClick={onClick}
      onKeyDown={onKeyDown}
      className={cn(
        "w-full flex items-center gap-4 p-4 rounded-xl text-left transition-all duration-150",
        "hover:bg-gradient-to-r hover:from-cyan-500/10 hover:to-transparent",
        "focus:outline-none focus:ring-2 focus:ring-cyan-500/50 focus:ring-offset-2 focus:ring-offset-background",
        isSelected && "bg-cyan-500/10 ring-2 ring-cyan-500/50",
      )}
      role="option"
      aria-selected={isSelected}
      aria-label={`${contact.name || contact.email || "Unknown contact"}. ${platforms.map((p) => platformNames[p] || p).join(", ")}. Last active ${getTimeAgo(contact.updatedAt)}`}
      tabIndex={isSelected ? 0 : -1}
    >
      {/* Avatar with platform indicator */}
      <div className="relative flex-shrink-0">
        <Avatar className="h-12 w-12 ring-2 ring-background">
          {contact.avatarUrl && <AvatarImage src={contact.avatarUrl} alt="" />}
          <AvatarFallback className="bg-muted text-muted-foreground text-sm font-medium">
            {getInitials(contact.name, contact.email)}
          </AvatarFallback>
        </Avatar>
        {/* Primary platform badge */}
        {platforms[0] &&
          (() => {
            const PlatformIcon = platformIcons[platforms[0]] || CuteMessageIcon;
            const color = platformColors[platforms[0]] || "#888";
            return (
              <div
                className="absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full bg-background flex items-center justify-center ring-2 ring-background"
                style={{ color }}
                aria-hidden="true"
              >
                <PlatformIcon className="h-3 w-3" />
              </div>
            );
          })()}
      </div>

      {/* Info */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <p className="font-medium text-base truncate">
            {contact.name || contact.email || "Unknown"}
          </p>
          {contact.conversationCount > 10 && (
            <CuteStarIcon
              className="h-3.5 w-3.5 text-amber-400 fill-amber-400"
              aria-label="Frequent contact"
            />
          )}
        </div>

        <div className="flex items-center gap-3 mt-1 text-sm text-muted-foreground">
          {contact.email && (
            <span className="flex items-center gap-1 truncate max-w-[180px]">
              <CuteMailIcon className="h-3 w-3" aria-hidden="true" />
              {contact.email}
            </span>
          )}
          {contact.metadata?.phone && (
            <span className="flex items-center gap-1">
              <CutePhoneIcon className="h-3 w-3" aria-hidden="true" />
              {contact.metadata.phone}
            </span>
          )}
        </div>

        {/* Platforms & activity */}
        <div className="flex items-center gap-3 mt-2">
          {/* Platform badges */}
          {platforms.length > 0 && (
            <div className="flex items-center gap-1">
              {platforms.slice(0, 4).map((platform, idx) => {
                const PlatformIcon = platformIcons[platform] || CuteMessageIcon;
                const color = platformColors[platform] || "#888";
                return (
                  <div
                    key={`${platform}-${idx}`}
                    className="w-5 h-5 rounded-md bg-muted/50 flex items-center justify-center"
                    style={{ color }}
                    title={platformNames[platform] || platform}
                    aria-hidden="true"
                  >
                    <PlatformIcon className="h-3 w-3" />
                  </div>
                );
              })}
            </div>
          )}

          {/* Last active */}
          <span className="text-xs text-muted-foreground flex items-center gap-1">
            <CuteClockIcon className="h-3 w-3" aria-hidden="true" />
            {getTimeAgo(contact.updatedAt)}
          </span>

          {/* Conversation count */}
          {contact.conversationCount > 0 && (
            <span className="text-xs text-muted-foreground">
              {contact.conversationCount}{" "}
              {contact.conversationCount === 1 ? "chat" : "chats"}
            </span>
          )}
        </div>
      </div>

      {/* Action hint */}
      <CuteChevronRightIcon
        className="h-5 w-5 text-muted-foreground/50 flex-shrink-0"
        aria-hidden="true"
      />
    </motion.button>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// MAIN COMPONENT
// ═══════════════════════════════════════════════════════════════════════════

export function ContactsModal({
  open,
  onOpenChange,
  onSelectContact,
}: ContactsModalProps) {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [filteredContacts, setFilteredContacts] = useState<Contact[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [sortBy, setSortBy] = useState<"recent" | "name" | "frequent">(
    "recent",
  );
  const searchInputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  // Fetch contacts
  const fetchContacts = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const params = new URLSearchParams({
        sortBy,
        limit: "100",
      });

      const response = await fetch(`/api/contacts?${params}`);
      if (!response.ok) throw new Error("Failed to fetch");

      const data = await response.json();

      // Filter out system contacts
      const realContacts = (data.contacts || []).filter((c: Contact) => {
        const name = c.name || "";
        if (/@.*bot:/i.test(name)) return false;
        if (/^\d{4,6}$/.test(name)) return false;
        if (/^discord_\d{15,}$/i.test(name)) return false;
        if (name.startsWith("#")) return false;
        return true;
      });

      setContacts(realContacts);
      setFilteredContacts(realContacts);
    } catch {
      setError("Unable to load contacts");
      setContacts([]);
      setFilteredContacts([]);
    } finally {
      setIsLoading(false);
    }
  }, [sortBy]);

  useEffect(() => {
    if (open) {
      fetchContacts();
      setSearch("");
      setSelectedIndex(0);
      setTimeout(() => searchInputRef.current?.focus(), 100);
    }
  }, [open, fetchContacts]);

  // Filter contacts based on search
  useEffect(() => {
    if (!search.trim()) {
      setFilteredContacts(contacts);
      setSelectedIndex(0);
      return;
    }

    const searchLower = search.toLowerCase();
    const filtered = contacts.filter((contact) => {
      const name = contact.name?.toLowerCase() || "";
      const email = contact.email?.toLowerCase() || "";
      return name.includes(searchLower) || email.includes(searchLower);
    });
    setFilteredContacts(filtered);
    setSelectedIndex(0);
  }, [search, contacts]);

  // Keyboard navigation
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      const total = filteredContacts.length;
      if (total === 0) return;

      switch (e.key) {
        case "ArrowDown":
          e.preventDefault();
          setSelectedIndex((prev) => (prev + 1) % total);
          break;
        case "ArrowUp":
          e.preventDefault();
          setSelectedIndex((prev) => (prev - 1 + total) % total);
          break;
        case "Enter":
          e.preventDefault();
          if (filteredContacts[selectedIndex]) {
            handleSelectContact(filteredContacts[selectedIndex]);
          }
          break;
        case "Home":
          e.preventDefault();
          setSelectedIndex(0);
          break;
        case "End":
          e.preventDefault();
          setSelectedIndex(total - 1);
          break;
      }
    },
    [filteredContacts, selectedIndex],
  );

  const handleSelectContact = useCallback(
    (contact: Contact) => {
      onSelectContact?.(contact);
      onOpenChange(false);
    },
    [onSelectContact, onOpenChange],
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={cn(
          "w-[95vw] max-w-2xl max-h-[85vh] p-0 overflow-hidden",
          "bg-white dark:bg-gray-900",
          "border border-gray-200 dark:border-gray-800",
          "shadow-2xl",
        )}
        aria-describedby="contacts-modal-description"
        hideCloseButton
      >
        <DialogHeader className="sr-only">
          <DialogTitle>Contacts</DialogTitle>
          <DialogDescription id="contacts-modal-description">
            Browse and search your contacts. Use arrow keys to navigate, Enter
            to select.
          </DialogDescription>
        </DialogHeader>

        {/* Header with Search */}
        <div className="relative px-6 pt-6 pb-4 border-b border-gray-200 dark:border-gray-800">
          {/* Ambient glow */}
          <div
            className="absolute top-0 left-1/2 -translate-x-1/2 w-48 h-24 bg-cyan-500/5 dark:bg-cyan-500/10 blur-3xl pointer-events-none"
            aria-hidden="true"
          />

          <div className="relative flex items-center justify-between mb-4">
            <div className="flex items-center gap-4">
              <div className="p-2.5 bg-cyan-500/10 dark:bg-cyan-500/20 rounded-xl">
                <ContactsIcon
                  size={22}
                  className="text-cyan-500 dark:text-cyan-400"
                  aria-hidden="true"
                />
              </div>
              <div>
                <h2 className="text-xl font-semibold">Contacts</h2>
                <p className="text-sm text-muted-foreground">
                  {filteredContacts.length}{" "}
                  {filteredContacts.length === 1 ? "contact" : "contacts"}
                  {search && ` matching "${search}"`}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {/* Sort options */}
              <div
                className="flex items-center bg-gray-100 dark:bg-gray-800 rounded-lg p-1"
                role="tablist"
                aria-label="Sort contacts"
              >
                {(["recent", "name", "frequent"] as const).map((option) => (
                  <button
                    key={option}
                    onClick={() => setSortBy(option)}
                    className={cn(
                      "px-3 py-1.5 text-xs font-medium rounded-md transition-all capitalize",
                      "focus:outline-none focus:ring-2 focus:ring-cyan-500/50",
                      sortBy === option
                        ? "bg-white dark:bg-gray-700 shadow-sm text-gray-900 dark:text-white"
                        : "text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white",
                    )}
                    role="tab"
                    aria-selected={sortBy === option}
                  >
                    {option}
                  </button>
                ))}
              </div>

              {/* Close button */}
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 ml-2"
                onClick={() => onOpenChange(false)}
                aria-label="Close contacts"
              >
                <CuteXIcon className="h-4 w-4" />
              </Button>
            </div>
          </div>

          {/* Search input */}
          <div className="relative">
            <CuteSearchIcon
              className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400"
              aria-hidden="true"
            />
            <Input
              ref={searchInputRef}
              placeholder="Search contacts..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={handleKeyDown}
              className={cn(
                "h-10 pl-10 text-sm",
                "bg-gray-100 dark:bg-gray-800 border-gray-200 dark:border-gray-700",
                "focus-visible:ring-2 focus-visible:ring-cyan-500/50",
                "rounded-xl",
              )}
              aria-label="Search contacts"
              aria-describedby="search-hint"
              aria-controls="contacts-list"
              aria-activedescendant={
                filteredContacts[selectedIndex]
                  ? `contact-${filteredContacts[selectedIndex].id}`
                  : undefined
              }
              role="combobox"
              aria-expanded="true"
              aria-haspopup="listbox"
            />
            <span id="search-hint" className="sr-only">
              Use arrow keys to navigate contacts, Enter to select
            </span>
          </div>

          {/* Keyboard hints */}
          <div
            className="flex items-center gap-4 mt-3 text-xs text-gray-500 dark:text-gray-400"
            aria-hidden="true"
          >
            <span className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 bg-gray-200 dark:bg-gray-700 rounded text-[10px]">
                ↑↓
              </kbd>
              Navigate
            </span>
            <span className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 bg-gray-200 dark:bg-gray-700 rounded text-[10px]">
                Enter
              </kbd>
              Select
            </span>
            <span className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 bg-gray-200 dark:bg-gray-700 rounded text-[10px]">
                Esc
              </kbd>
              Close
            </span>
          </div>
        </div>

        {/* Contacts List */}
        <ScrollArea className="max-h-[calc(85vh-200px)]">
          <div
            ref={listRef}
            className="p-4"
            role="listbox"
            id="contacts-list"
            aria-label="Contacts list"
          >
            {isLoading ? (
              <div
                className="flex items-center justify-center py-16"
                aria-live="polite"
                aria-busy="true"
              >
                <CuteLoaderIcon
                  className="h-8 w-8 animate-spin text-cyan-400"
                  aria-hidden="true"
                />
                <span className="sr-only">Loading contacts</span>
              </div>
            ) : error ? (
              <div className="text-center py-12 px-4" role="alert">
                <ContactsIcon
                  size={48}
                  className="text-gray-300 dark:text-gray-600 mx-auto mb-3"
                  aria-hidden="true"
                />
                <p className="text-base text-gray-500 dark:text-gray-400">
                  {error}
                </p>
              </div>
            ) : filteredContacts.length === 0 ? (
              <div className="text-center py-12 px-4">
                <CuteSearchIcon
                  className="h-12 w-12 text-muted-foreground/40 mx-auto mb-3"
                  aria-hidden="true"
                />
                <p className="text-base font-medium">
                  {search ? "No matches found" : "No contacts yet"}
                </p>
                <p className="text-sm text-muted-foreground mt-1">
                  {search
                    ? "Try a different search term"
                    : "Start messaging to add contacts"}
                </p>
              </div>
            ) : (
              <div className="space-y-1" role="presentation">
                {filteredContacts.map((contact, index) => (
                  <ContactItem
                    key={contact.id || `contact-${index}`}
                    contact={contact}
                    index={index}
                    isSelected={index === selectedIndex}
                    onClick={() => handleSelectContact(contact)}
                    onKeyDown={handleKeyDown}
                  />
                ))}
              </div>
            )}
          </div>
        </ScrollArea>

        {/* Status bar */}
        <div
          className="px-4 py-3 border-t border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-900/50"
          aria-live="polite"
        >
          <p className="text-xs text-gray-500 dark:text-gray-400 text-center">
            {filteredContacts.length > 0 && (
              <>
                Showing {filteredContacts.length} of {contacts.length} contacts
                {selectedIndex >= 0 && filteredContacts[selectedIndex] && (
                  <>
                    {" "}
                    • Selected:{" "}
                    {filteredContacts[selectedIndex].name ||
                      filteredContacts[selectedIndex].email}
                  </>
                )}
              </>
            )}
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
