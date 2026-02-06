"use client";

import React, { useEffect, useState, useCallback, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import {
  CuteUsersIcon,
  CuteSearchIcon,
  CuteRefreshIcon,
  CuteChevronLeftIcon,
  CuteChevronDownIcon,
  CuteChevronRightIcon,
  CuteMessageIcon,
  CuteMoreHorizontalIcon,
  CuteSortAscIcon,
  CuteClockIcon,
  CuteLoaderIcon,
  CutePhoneIcon,
  CuteUsersRoundIcon,
  CuteBotIcon,
} from "@/components/icons/cute-icons";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  GmailIcon,
  SlackIcon,
  DiscordIcon,
  IMessageIcon,
  WhatsAppIcon,
} from "@/components/icons/channel-icons";

interface Contact {
  id: string;
  name: string | null;
  email: string | null;
  avatarUrl: string | null;
  metadata: {
    platforms?: string[];
    phone?: string;
    autoCreated?: boolean;
  } | null;
  conversationCount: number;
  createdAt: string;
  updatedAt: string;
}

interface ContactsPanelProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectContact?: (contact: Contact) => void;
  className?: string;
}

// Category definitions - Email removed since emails aren't messaging contacts
type CategoryKey = "phone" | "slack" | "discord" | "groups" | "system";

interface Category {
  key: CategoryKey;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  color: string;
  description: string;
}

const CATEGORIES: Category[] = [
  {
    key: "phone",
    label: "Phone",
    icon: CutePhoneIcon,
    color: "#34c759",
    description: "iMessage, WhatsApp & SMS contacts",
  },
  {
    key: "slack",
    label: "Slack",
    icon: SlackIcon,
    color: "#4a154b",
    description: "Slack DM contacts",
  },
  {
    key: "discord",
    label: "Discord",
    icon: DiscordIcon,
    color: "#5865f2",
    description: "Discord DM contacts",
  },
  {
    key: "groups",
    label: "Groups",
    icon: CuteUsersRoundIcon,
    color: "#f59e0b",
    description: "Group chats",
  },
];

const platformIcons: Record<
  string,
  React.ComponentType<{ className?: string }>
> = {
  GMAIL: GmailIcon,
  SLACK: SlackIcon,
  DISCORD: DiscordIcon,
  IMESSAGE: IMessageIcon,
  WHATSAPP: WhatsAppIcon,
  MATRIX: CuteMessageIcon,
};

const platformColors: Record<string, string> = {
  GMAIL: "#ea4335",
  SLACK: "#4a154b",
  DISCORD: "#5865f2",
  IMESSAGE: "#34c759",
  WHATSAPP: "#25d366",
  MATRIX: "#0dbd8b",
};

// Compiled regex patterns at module level for O(1) system contact detection
// Combined into single regex to avoid O(n*m) pattern matching
const COMBINED_SYSTEM_PATTERN = new RegExp(
  [
    // Bridge bots
    "@.*bot:",
    "^bridge$",
    "^system$",
    "bridge bot$",
    "bridgebot$",
    // Generic platform names (not actual contacts)
    "^discord$",
    "^whatsapp$",
    "^slack$",
    "^imessage$",
    "^direct messages$",
    // Matrix system users
    "^appmeee_[a-f0-9]+$",
    // Generic group names
    "^the house bunch",
  ].join("|"),
  "i",
);
const SHORT_CODE_PATTERN = /^\d{4,6}$/;
const DISCORD_ID_PATTERN = /^discord_\d{15,}$/i;

// Phone detection patterns - compiled once at module level
const PHONE_PATTERN = /^\+?\d[\d\s\-()]{7,}/;
const PHONE_FALLBACK_PATTERN = /^\+?\d[\d\s-]{7,}$/;
const IMESSAGE_HINT_PATTERN = /\(imessage\)/i;
const WHATSAPP_HINT_PATTERN = /\(whatsapp\)/i;
const WA_HINT_PATTERN = /\(wa\)/i;

function isSystemContact(contact: Contact): boolean {
  const name = contact.name || "";
  const email = contact.email || "";

  // Single regex test for all system patterns - O(1) instead of O(n)
  if (COMBINED_SYSTEM_PATTERN.test(name) || COMBINED_SYSTEM_PATTERN.test(email))
    return true;

  // Check for short codes (e.g., 22000, 242733)
  if (SHORT_CODE_PATTERN.test(name)) return true;

  // Discord IDs without real names (discord_1234567890)
  if (DISCORD_ID_PATTERN.test(name)) return true;

  return false;
}

function categorizeContact(contact: Contact): CategoryKey {
  const platforms = contact.metadata?.platforms || [];
  const name = contact.name || "";
  const phone = contact.metadata?.phone;

  // System contacts (including email-only contacts since we removed email category)
  if (isSystemContact(contact)) return "system";

  // Email-only contacts go to system (hidden) since email isn't a messaging platform
  if (contact.email && !phone && platforms.length === 0) return "system";
  if (platforms.length === 1 && platforms.includes("GMAIL")) return "system";

  // Check if name looks like a phone number (e.g., "+12012561564", "+1 201 256 1564")
  // Using module-level compiled pattern for performance
  const looksLikePhone = PHONE_PATTERN.test(name);

  // Check if name contains platform hint (e.g., "(iMessage)", "(WhatsApp)", "(WA)")
  // Using module-level compiled patterns for performance
  const hasIMessageHint = IMESSAGE_HINT_PATTERN.test(name);
  const hasWhatsAppHint =
    WHATSAPP_HINT_PATTERN.test(name) || WA_HINT_PATTERN.test(name);

  // Phone-based contacts - check this FIRST before other categories
  // This catches contacts like "+12012561564 (iMessage)" that might not have metadata.phone
  if (
    phone ||
    looksLikePhone ||
    hasIMessageHint ||
    hasWhatsAppHint ||
    platforms.includes("IMESSAGE") ||
    platforms.includes("WHATSAPP")
  ) {
    return "phone";
  }

  // Slack/Discord channels (names starting with #) - these are NOT people
  // Hide them with system contacts since they shouldn't be in contacts at all
  if (name.startsWith("#")) return "system";

  // Groups (explicit group chats)
  if (
    name.toLowerCase().includes("group chat") ||
    name.toLowerCase().includes("group dm")
  ) {
    return "groups";
  }

  // Discord contacts (people, not servers/channels)
  if (platforms.includes("DISCORD")) return "discord";

  // Slack contacts (people from DMs)
  if (platforms.includes("SLACK")) return "slack";

  // Fallback based on name pattern - if looks like phone number
  // Using module-level compiled pattern for performance
  if (PHONE_FALLBACK_PATTERN.test(name)) return "phone";

  // Everything else goes to system (hidden by default)
  return "system";
}

interface ConversationMatch {
  id: string;
  title: string;
  platform: string;
  channelName: string;
  messageCount: number;
  lastMessageAt: string | null;
}

export function ContactsPanel({
  isOpen,
  onClose,
  onSelectContact,
  className,
}: ContactsPanelProps) {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [loading, setLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [hasAttemptedAutoSync, setHasAttemptedAutoSync] = useState(false);
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState<"name" | "recent">("name");
  const [collapsedCategories, setCollapsedCategories] = useState<
    Set<CategoryKey>
  >(new Set());
  const [activeFilter, setActiveFilter] = useState<CategoryKey | "all">("all");
  const [showSystem, setShowSystem] = useState(false);

  // Conversation selection state
  const [selectedContactForConversation, setSelectedContactForConversation] =
    useState<Contact | null>(null);
  const [contactConversations, setContactConversations] = useState<
    ConversationMatch[]
  >([]);
  const [loadingConversations, setLoadingConversations] = useState(false);

  // Categorize and group contacts
  const categorizedContacts = useMemo(() => {
    const groups: Record<CategoryKey, Contact[]> = {
      phone: [],
      slack: [],
      discord: [],
      groups: [],
      system: [],
    };

    contacts.forEach((contact) => {
      const category = categorizeContact(contact);
      groups[category].push(contact);
    });

    return groups;
  }, [contacts]);

  // Filter contacts based on active filter and search
  const filteredCategories = useMemo(() => {
    return CATEGORIES.filter((cat) => {
      if (activeFilter !== "all" && cat.key !== activeFilter) return false;
      const categoryContacts = categorizedContacts[cat.key];
      return categoryContacts.length > 0;
    });
  }, [categorizedContacts, activeFilter]);

  // Total visible contacts (excluding system unless shown)
  const visibleTotal = useMemo(() => {
    return Object.entries(categorizedContacts)
      .filter(([key]) => key !== "system" || showSystem)
      .reduce((sum, [, contacts]) => sum + contacts.length, 0);
  }, [categorizedContacts, showSystem]);

  const toggleCategory = (key: CategoryKey) => {
    setCollapsedCategories((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  };

  const fetchContacts = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        sortBy,
        limit: "100",
        ...(search && { search }),
      });
      const response = await fetch(`/api/contacts?${params}`);
      if (!response.ok) throw new Error("Failed to fetch contacts");

      const data = await response.json();
      setContacts(data.contacts);
    } catch (error) {
      console.error("Error fetching contacts:", error);
      toast.error("Failed to load contacts");
    } finally {
      setLoading(false);
    }
  }, [search, sortBy]);

  // Fetch contacts when panel opens or filters change
  useEffect(() => {
    if (isOpen) {
      fetchContacts();
    }
  }, [isOpen, fetchContacts]);

  // Auto-sync contacts if panel opens with 0 contacts (first time only)
  useEffect(() => {
    if (
      isOpen &&
      !loading &&
      !syncing &&
      contacts.length === 0 &&
      !hasAttemptedAutoSync &&
      !search
    ) {
      setHasAttemptedAutoSync(true);
      // Automatically trigger sync when no contacts found
      const autoSync = async () => {
        setSyncing(true);
        try {
          const response = await fetch("/api/contacts/sync", {
            method: "POST",
          });
          if (response.ok) {
            const data = await response.json();
            if (data.stats.created > 0) {
              toast.success(`Found ${data.stats.created} contacts`, {
                description: "Contacts synced from your messages",
              });
            }
            fetchContacts();
          }
        } catch {
          // Silent fail for auto-sync
        } finally {
          setSyncing(false);
        }
      };
      autoSync();
    }
  }, [
    isOpen,
    loading,
    contacts.length,
    hasAttemptedAutoSync,
    search,
    syncing,
    fetchContacts,
  ]);

  // Debounced search
  useEffect(() => {
    if (!isOpen) return;
    const timer = setTimeout(() => {
      fetchContacts();
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  const handleSync = async () => {
    setSyncing(true);
    try {
      const response = await fetch("/api/contacts/sync", { method: "POST" });
      if (!response.ok) throw new Error("Sync failed");

      const data = await response.json();
      toast.success(`Synced contacts`, {
        description: `${data.stats.created} new, ${data.stats.updated} updated`,
      });
      fetchContacts();
    } catch (error) {
      console.error("Sync error:", error);
      toast.error("Failed to sync contacts");
    } finally {
      setSyncing(false);
    }
  };

  // Handle contact click - find conversations for this contact
  const handleContactClick = useCallback(
    async (contact: Contact) => {
      setSelectedContactForConversation(contact);
      setLoadingConversations(true);
      setContactConversations([]);

      try {
        const response = await fetch(
          `/api/contacts/conversations?contactId=${contact.id}`,
        );
        if (!response.ok) throw new Error("Failed to find conversations");

        const data = await response.json();
        setContactConversations(data.conversations || []);

        // If only one conversation, select it directly
        if (data.conversations?.length === 1) {
          onSelectContact?.(contact);
          // The parent will need to handle navigation with the conversation ID
          // For now, close the dialog and let them click in inbox
          setSelectedContactForConversation(null);
          toast.success(
            `Opening conversation with ${contact.name || "contact"}`,
          );
        } else if (data.conversations?.length === 0) {
          toast("No existing conversations", {
            description: `No conversations found with ${contact.name || "this contact"}. Start a new message from their platform.`,
          });
          setSelectedContactForConversation(null);
        }
      } catch (error) {
        console.error("Error finding conversations:", error);
        toast.error("Failed to find conversations");
        setSelectedContactForConversation(null);
      } finally {
        setLoadingConversations(false);
      }
    },
    [onSelectContact],
  );

  // Handle selecting a specific conversation
  const handleSelectConversation = useCallback(
    (conversationId: string) => {
      if (selectedContactForConversation) {
        // Pass conversation ID through the contact metadata for parent to use
        const contactWithConversation = {
          ...selectedContactForConversation,
          metadata: {
            ...selectedContactForConversation.metadata,
            selectedConversationId: conversationId,
          },
        };
        onSelectContact?.(contactWithConversation);
      }
      setSelectedContactForConversation(null);
    },
    [selectedContactForConversation, onSelectContact],
  );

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

  return (
    <>
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: 360, opacity: 1 }}
            exit={{ width: 0, opacity: 0 }}
            transition={{ type: "spring", damping: 20 }}
            className={cn(
              "relative border-l border-border bg-background flex-shrink-0 overflow-hidden h-full",
              className,
            )}
          >
            <div className="h-full flex flex-col">
              {/* Header */}
              <div className="flex-shrink-0 p-4 border-b border-border">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <CuteUsersIcon
                      className="h-5 w-5 text-teal-500"
                      aria-hidden="true"
                    />
                    <h2 className="font-semibold" id="contacts-panel-title">
                      Contacts
                    </h2>
                    <span
                      className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded-full"
                      aria-label={`${visibleTotal} contacts`}
                    >
                      {visibleTotal}
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={handleSync}
                      disabled={syncing}
                      className="h-8 w-8"
                      aria-label="Sync contacts from messages"
                    >
                      <CuteRefreshIcon
                        className={cn("h-4 w-4", syncing && "animate-spin")}
                        aria-hidden="true"
                      />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={onClose}
                      className="h-8 w-8"
                      aria-label="Close contacts panel"
                    >
                      <CuteChevronLeftIcon
                        className="h-4 w-4"
                        aria-hidden="true"
                      />
                    </Button>
                  </div>
                </div>

                {/* Search */}
                <div className="relative">
                  <CuteSearchIcon
                    className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <Input
                    placeholder="Search contacts..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="pl-9 bg-muted/50 border-border"
                    aria-label="Search contacts"
                  />
                </div>

                {/* Filter tabs */}
                <div
                  className="flex items-center gap-1 mt-3 overflow-x-auto pb-1"
                  role="tablist"
                  aria-label="Filter contacts by category"
                >
                  <Button
                    variant={activeFilter === "all" ? "secondary" : "ghost"}
                    size="sm"
                    onClick={() => setActiveFilter("all")}
                    className="h-7 px-2 text-xs flex-shrink-0"
                    role="tab"
                    aria-selected={activeFilter === "all"}
                  >
                    All
                  </Button>
                  {CATEGORIES.map((cat) => {
                    const count = categorizedContacts[cat.key].length;
                    if (count === 0) return null;
                    const Icon = cat.icon;
                    return (
                      <Button
                        key={cat.key}
                        variant={
                          activeFilter === cat.key ? "secondary" : "ghost"
                        }
                        size="sm"
                        onClick={() => setActiveFilter(cat.key)}
                        className="h-7 px-2 text-xs flex-shrink-0 gap-1"
                        role="tab"
                        aria-selected={activeFilter === cat.key}
                        title={cat.description}
                      >
                        <span style={{ color: cat.color }} aria-hidden="true">
                          <Icon className="h-3 w-3" />
                        </span>
                        <span>{cat.label}</span>
                        <span className="text-muted-foreground">({count})</span>
                      </Button>
                    );
                  })}
                </div>

                {/* Sort & System toggle */}
                <div className="flex items-center justify-between mt-3">
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">Sort:</span>
                    <div className="flex gap-1">
                      {[
                        { value: "name", label: "Name", icon: CuteSortAscIcon },
                        {
                          value: "recent",
                          label: "Recent",
                          icon: CuteClockIcon,
                        },
                      ].map(({ value, label, icon: Icon }) => (
                        <Button
                          key={value}
                          variant={sortBy === value ? "secondary" : "ghost"}
                          size="sm"
                          onClick={() => setSortBy(value as typeof sortBy)}
                          className="h-6 px-2 text-xs"
                        >
                          <Icon className="h-3 w-3 mr-1" aria-hidden="true" />
                          {label}
                        </Button>
                      ))}
                    </div>
                  </div>
                  {categorizedContacts.system.length > 0 && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setShowSystem(!showSystem)}
                      className={cn(
                        "h-6 px-2 text-xs",
                        showSystem && "text-amber-500",
                      )}
                      title="Show system contacts (bots, short codes)"
                    >
                      <CuteBotIcon
                        className="h-3 w-3 mr-1"
                        aria-hidden="true"
                      />
                      {showSystem ? "Hide" : "Show"} system (
                      {categorizedContacts.system.length})
                    </Button>
                  )}
                </div>
              </div>

              {/* Contact List */}
              <ScrollArea className="flex-1">
                {loading ? (
                  <div className="flex items-center justify-center py-12">
                    <CuteLoaderIcon
                      className="h-6 w-6 animate-spin text-muted-foreground"
                      aria-label="Loading contacts"
                    />
                  </div>
                ) : visibleTotal === 0 ? (
                  <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
                    <CuteUsersIcon
                      className="h-12 w-12 text-muted-foreground/50 mb-3"
                      aria-hidden="true"
                    />
                    <p className="text-sm text-muted-foreground mb-2">
                      {search
                        ? "No contacts match your search"
                        : "No contacts yet"}
                    </p>
                    {!search && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={handleSync}
                        disabled={syncing}
                        className="mt-2"
                      >
                        <CuteRefreshIcon
                          className={cn(
                            "h-4 w-4 mr-2",
                            syncing && "animate-spin",
                          )}
                          aria-hidden="true"
                        />
                        Sync from messages
                      </Button>
                    )}
                  </div>
                ) : (
                  <div
                    className="py-2"
                    role="list"
                    aria-label="Contacts grouped by category"
                  >
                    {filteredCategories.map((category) => {
                      const categoryContacts =
                        categorizedContacts[category.key];
                      const isCollapsed = collapsedCategories.has(category.key);
                      const Icon = category.icon;

                      return (
                        <div key={category.key} className="mb-2">
                          {/* Category Header */}
                          <button
                            onClick={() => toggleCategory(category.key)}
                            className="w-full flex items-center gap-2 px-4 py-2 hover:bg-muted/50 transition-colors"
                            aria-expanded={!isCollapsed}
                            aria-controls={`category-${category.key}`}
                          >
                            {isCollapsed ? (
                              <CuteChevronRightIcon
                                className="h-4 w-4 text-muted-foreground"
                                aria-hidden="true"
                              />
                            ) : (
                              <CuteChevronDownIcon
                                className="h-4 w-4 text-muted-foreground"
                                aria-hidden="true"
                              />
                            )}
                            <span
                              style={{ color: category.color }}
                              aria-hidden="true"
                            >
                              <Icon className="h-4 w-4" />
                            </span>
                            <h3 className="text-sm font-medium">
                              {category.label}
                            </h3>
                            <span className="text-xs text-muted-foreground ml-auto">
                              {categoryContacts.length}
                            </span>
                          </button>

                          {/* Category Contacts */}
                          <AnimatePresence>
                            {!isCollapsed && (
                              <motion.div
                                id={`category-${category.key}`}
                                initial={{ height: 0, opacity: 0 }}
                                animate={{ height: "auto", opacity: 1 }}
                                exit={{ height: 0, opacity: 0 }}
                                transition={{ duration: 0.2 }}
                                className="overflow-hidden"
                                role="group"
                                aria-label={`${category.label} contacts`}
                              >
                                <div className="divide-y divide-border/30">
                                  {categoryContacts.map((contact, index) => (
                                    <motion.div
                                      key={
                                        contact.id ||
                                        `contact-${category.key}-${index}`
                                      }
                                      initial={{ opacity: 0, x: -10 }}
                                      animate={{ opacity: 1, x: 0 }}
                                      transition={{ delay: index * 0.02 }}
                                      className="px-4 py-2 pl-10 hover:bg-muted/50 cursor-pointer group"
                                      onClick={() =>
                                        handleContactClick(contact)
                                      }
                                      role="listitem"
                                      tabIndex={0}
                                      onKeyDown={(e) => {
                                        if (
                                          e.key === "Enter" ||
                                          e.key === " "
                                        ) {
                                          e.preventDefault();
                                          handleContactClick(contact);
                                        }
                                      }}
                                    >
                                      <div className="flex items-center gap-3">
                                        <Avatar className="h-9 w-9">
                                          {contact.avatarUrl && (
                                            <AvatarImage
                                              src={contact.avatarUrl}
                                              alt=""
                                            />
                                          )}
                                          <AvatarFallback className="bg-muted text-muted-foreground text-xs">
                                            {getInitials(
                                              contact.name,
                                              contact.email,
                                            )}
                                          </AvatarFallback>
                                        </Avatar>

                                        <div className="flex-1 min-w-0">
                                          <div className="flex items-center gap-2">
                                            <p className="font-medium text-sm truncate">
                                              {contact.name ||
                                                contact.email ||
                                                "Unknown"}
                                            </p>
                                            {/* Platform badges */}
                                            {contact.metadata?.platforms &&
                                              contact.metadata.platforms
                                                .length > 1 && (
                                                <div
                                                  className="flex -space-x-1"
                                                  aria-label="Available on multiple platforms"
                                                >
                                                  {contact.metadata.platforms
                                                    .filter(
                                                      (p): p is string =>
                                                        typeof p === "string" &&
                                                        p.length > 0,
                                                    )
                                                    .slice(0, 3)
                                                    .map((platform, idx) => {
                                                      const PlatformIcon =
                                                        platformIcons[
                                                          platform
                                                        ] || CuteMessageIcon;
                                                      const color =
                                                        platformColors[
                                                          platform
                                                        ] || "#888";
                                                      return (
                                                        <div
                                                          key={`${platform}-${idx}`}
                                                          className="w-4 h-4 rounded-full bg-muted flex items-center justify-center"
                                                          title={platform}
                                                          style={{ color }}
                                                        >
                                                          <PlatformIcon
                                                            className="h-2.5 w-2.5"
                                                            aria-hidden="true"
                                                          />
                                                        </div>
                                                      );
                                                    })}
                                                </div>
                                              )}
                                          </div>
                                          {contact.conversationCount > 0 && (
                                            <p className="text-xs text-muted-foreground/70">
                                              {contact.conversationCount}{" "}
                                              conversation
                                              {contact.conversationCount !== 1
                                                ? "s"
                                                : ""}
                                            </p>
                                          )}
                                        </div>

                                        <DropdownMenu>
                                          <DropdownMenuTrigger asChild>
                                            <Button
                                              variant="ghost"
                                              size="icon"
                                              className="h-7 w-7 opacity-0 group-hover:opacity-100 focus:opacity-100"
                                              onClick={(e) =>
                                                e.stopPropagation()
                                              }
                                              aria-label={`Actions for ${contact.name || contact.email || "contact"}`}
                                            >
                                              <CuteMoreHorizontalIcon
                                                className="h-4 w-4"
                                                aria-hidden="true"
                                              />
                                            </Button>
                                          </DropdownMenuTrigger>
                                          <DropdownMenuContent align="end">
                                            <DropdownMenuItem>
                                              <CuteMessageIcon
                                                className="h-4 w-4 mr-2"
                                                aria-hidden="true"
                                              />
                                              Start conversation
                                            </DropdownMenuItem>
                                            <DropdownMenuSeparator />
                                            <DropdownMenuItem className="text-red-400">
                                              Delete contact
                                            </DropdownMenuItem>
                                          </DropdownMenuContent>
                                        </DropdownMenu>
                                      </div>
                                    </motion.div>
                                  ))}
                                </div>
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>
                      );
                    })}

                    {/* System contacts (hidden by default) */}
                    {showSystem && categorizedContacts.system.length > 0 && (
                      <div className="mb-2 opacity-60">
                        <button
                          onClick={() => toggleCategory("system")}
                          className="w-full flex items-center gap-2 px-4 py-2 hover:bg-muted/50 transition-colors"
                          aria-expanded={!collapsedCategories.has("system")}
                          aria-controls="category-system"
                        >
                          {collapsedCategories.has("system") ? (
                            <CuteChevronRightIcon
                              className="h-4 w-4 text-muted-foreground"
                              aria-hidden="true"
                            />
                          ) : (
                            <CuteChevronDownIcon
                              className="h-4 w-4 text-muted-foreground"
                              aria-hidden="true"
                            />
                          )}
                          <CuteBotIcon
                            className="h-4 w-4 text-amber-500"
                            aria-hidden="true"
                          />
                          <h3 className="text-sm font-medium text-muted-foreground">
                            System
                          </h3>
                          <span className="text-xs text-muted-foreground ml-auto">
                            {categorizedContacts.system.length}
                          </span>
                        </button>

                        <AnimatePresence>
                          {!collapsedCategories.has("system") && (
                            <motion.div
                              id="category-system"
                              initial={{ height: 0, opacity: 0 }}
                              animate={{ height: "auto", opacity: 1 }}
                              exit={{ height: 0, opacity: 0 }}
                              transition={{ duration: 0.2 }}
                              className="overflow-hidden"
                            >
                              <div className="divide-y divide-border/30">
                                {categorizedContacts.system.map(
                                  (contact, index) => (
                                    <div
                                      key={contact.id || `system-${index}`}
                                      className="px-4 py-2 pl-10 text-muted-foreground"
                                    >
                                      <div className="flex items-center gap-3">
                                        <Avatar className="h-8 w-8">
                                          <AvatarFallback className="bg-muted text-muted-foreground text-xs">
                                            <CuteBotIcon className="h-4 w-4" />
                                          </AvatarFallback>
                                        </Avatar>
                                        <p className="text-sm truncate">
                                          {contact.name ||
                                            contact.email ||
                                            "Unknown"}
                                        </p>
                                      </div>
                                    </div>
                                  ),
                                )}
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    )}
                  </div>
                )}
              </ScrollArea>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Conversation Selection Dialog - Outside AnimatePresence since Dialog handles its own animations */}
      <Dialog
        open={
          selectedContactForConversation !== null &&
          contactConversations.length > 1
        }
        onOpenChange={(open) =>
          !open && setSelectedContactForConversation(null)
        }
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CuteMessageIcon className="h-5 w-5 text-teal-500" />
              Select Conversation
            </DialogTitle>
            <DialogDescription>
              {selectedContactForConversation?.name || "This contact"} has{" "}
              {contactConversations.length} conversations. Choose which one to
              open.
            </DialogDescription>
          </DialogHeader>

          {loadingConversations ? (
            <div className="flex items-center justify-center py-8">
              <CuteLoaderIcon className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : (
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {contactConversations.map((conv, index) => {
                const PlatformIcon =
                  platformIcons[conv.platform] || CuteMessageIcon;
                const platformColor = platformColors[conv.platform] || "#888";

                return (
                  <button
                    key={conv.id || `conv-${index}`}
                    onClick={() => handleSelectConversation(conv.id)}
                    className="w-full flex items-center gap-3 p-3 rounded-lg hover:bg-muted/50 transition-colors text-left"
                  >
                    <div
                      className="w-8 h-8 rounded-full flex items-center justify-center"
                      style={{
                        backgroundColor: `${platformColor}20`,
                        color: platformColor,
                      }}
                    >
                      <PlatformIcon className="h-4 w-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">
                        {conv.title}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {conv.platform} • {conv.messageCount} messages
                        {conv.lastMessageAt &&
                          ` • ${new Date(conv.lastMessageAt).toLocaleDateString()}`}
                      </p>
                    </div>
                    <CuteChevronRightIcon className="h-4 w-4 text-muted-foreground" />
                  </button>
                );
              })}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
