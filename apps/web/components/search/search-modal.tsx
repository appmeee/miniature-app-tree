"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  CuteSearchIcon,
  CuteUserIcon,
  CuteMessageIcon,
  CuteCalendarIcon,
  CuteHashIcon,
  CuteAtSignIcon,
  CuteFilterIcon,
  CuteXIcon,
  CuteChevronRightIcon,
  CuteLoaderIcon,
  CutePhoneIcon,
} from "@/components/icons/cute-icons";
import {
  GmailIcon,
  SlackIcon,
  DiscordIcon,
  IMessageIcon,
  WhatsAppIcon,
} from "@/components/icons/channel-icons";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { useMatrixCore } from "@/components/providers/matrix/core-provider";
import { useModifierSymbol } from "@/hooks/use-keyboard-navigation";
import { formatDistanceToNow } from "date-fns";
import { useDebounce } from "@/hooks/use-debounce";
import { useTranslation } from "@/lib/i18n/context";

interface SearchModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelectConversation?: (conversationId: string) => void;
}

interface SearchResult {
  id: string;
  content: string;
  author: string;
  channel: string;
  channelName: string;
  conversationId?: string;
  timestamp: Date;
  hasAttachment?: boolean;
}

interface ConversationResult {
  id: string;
  title: string;
  platform: string;
  description: string;
  lastActivity: Date;
  externalId?: string;
}

interface ContactResult {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  avatar?: string;
  lastActive?: Date;
}

interface SearchResults {
  messages: SearchResult[];
  conversations: ConversationResult[];
  contacts: ContactResult[];
}

export function SearchModal({
  open,
  onOpenChange,
  onSelectConversation,
}: SearchModalProps) {
  const { t } = useTranslation();
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 300);
  const [activeTab, setActiveTab] = useState("all");
  const [filters, setFilters] = useState({
    channel: "all",
    dateRange: "all",
    hasAttachment: false,
  });
  const [showFilters, setShowFilters] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [results, setResults] = useState<SearchResults>({
    messages: [],
    conversations: [],
    contacts: [],
  });
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const inputRef = React.useRef<HTMLInputElement>(null);

  // Matrix context for searching rooms
  const { rooms, isConnected: matrixConnected } = useMatrixCore();

  // Platform-specific modifier symbols
  const { cmd } = useModifierSymbol();

  // Load recent searches from localStorage
  useEffect(() => {
    const saved = localStorage.getItem("recentSearches");
    if (saved) {
      try {
        setRecentSearches(JSON.parse(saved));
      } catch {
        // Ignore parse errors
      }
    }
  }, []);

  // Save search to recent searches
  const saveRecentSearch = useCallback((term: string) => {
    if (!term.trim()) return;
    setRecentSearches((prev) => {
      const updated = [term, ...prev.filter((s) => s !== term)].slice(0, 5);
      localStorage.setItem("recentSearches", JSON.stringify(updated));
      return updated;
    });
  }, []);

  // Clear all recent searches
  const clearAllRecentSearches = useCallback(() => {
    setRecentSearches([]);
    localStorage.removeItem("recentSearches");
  }, []);

  // Remove a single recent search
  const removeRecentSearch = useCallback((term: string) => {
    setRecentSearches((prev) => {
      const updated = prev.filter((s) => s !== term);
      localStorage.setItem("recentSearches", JSON.stringify(updated));
      return updated;
    });
  }, []);

  useEffect(() => {
    if (open) {
      setSearch("");
      setActiveTab("all");
      setResults({ messages: [], conversations: [], contacts: [] });
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [open]);

  // Client-side search (Matrix rooms) - primary search method for privacy
  // Server API is optional fallback for any server-stored data
  useEffect(() => {
    if (!debouncedSearch.trim()) {
      setResults({ messages: [], conversations: [], contacts: [] });
      return;
    }

    const performSearch = async () => {
      setIsLoading(true);

      try {
        const searchLower = debouncedSearch.toLowerCase();
        const isPhoneSearch = /^[\d+\-\s()]+$/.test(
          debouncedSearch.replace(/\s/g, ""),
        );

        // Primary: Client-side Matrix search (privacy-first)
        let matrixMessages: SearchResult[] = [];
        const matrixConversations: ConversationResult[] = [];

        if (matrixConnected && rooms?.length > 0) {
          for (const room of rooms) {
            const roomName = room.name || "";
            const roomId = room.roomId || "";

            // Detect platform from room members
            let platform = "matrix";
            const members = room.getJoinedMembers?.() || [];
            for (const member of members) {
              const userId = member.userId?.toLowerCase() || "";
              if (userId.includes("discord")) platform = "discord";
              else if (userId.includes("whatsapp")) platform = "whatsapp";
              else if (userId.includes("slack")) platform = "slack";
              else if (userId.includes("imessage")) platform = "imessage";
            }

            // Filter by channel if specified
            if (
              filters.channel !== "all" &&
              platform !== filters.channel &&
              filters.channel !== "matrix"
            ) {
              continue;
            }

            // Check if room matches search (name or room ID for phone numbers)
            const nameMatches = roomName.toLowerCase().includes(searchLower);
            const idMatches =
              isPhoneSearch &&
              roomId
                .toLowerCase()
                .includes(
                  debouncedSearch.replace(/[\s\-()]/g, "").toLowerCase(),
                );

            if (nameMatches || idMatches) {
              matrixConversations.push({
                id: `matrix:${roomId}`,
                title: roomName || "Matrix Room",
                platform,
                description: `${members.length} members`,
                lastActivity: new Date(),
                externalId: roomId,
              });
            }

            // Search in room timeline
            const timeline = room.getLiveTimeline?.();
            const events = timeline?.getEvents?.() || [];

            // Get date filter
            let dateFilter: Date | undefined;
            if (filters.dateRange !== "all") {
              const now = new Date();
              switch (filters.dateRange) {
                case "today":
                  dateFilter = new Date(now.setHours(0, 0, 0, 0));
                  break;
                case "week":
                  dateFilter = new Date(now.setDate(now.getDate() - 7));
                  break;
                case "month":
                  dateFilter = new Date(now.setMonth(now.getMonth() - 1));
                  break;
              }
            }

            for (const event of events.slice(-200)) {
              // Search last 200 events per room
              if (event.getType?.() !== "m.room.message") continue;

              const content = event.getContent?.();
              const body = content?.body || "";
              const eventDate = event.getDate?.();

              // Apply date filter
              if (dateFilter && eventDate && eventDate < dateFilter) continue;

              // Apply attachment filter
              const hasAttachment =
                content?.msgtype === "m.file" || content?.msgtype === "m.image";
              if (filters.hasAttachment && !hasAttachment) continue;

              // Check if message matches search
              const sender = event.getSender?.();
              const senderMember = room.getMember?.(sender);
              const displayName =
                senderMember?.name ||
                sender?.split(":")[0]?.replace("@", "") ||
                "Unknown";

              const bodyMatches = body.toLowerCase().includes(searchLower);
              const senderMatches = displayName
                .toLowerCase()
                .includes(searchLower);

              if (bodyMatches || senderMatches) {
                matrixMessages.push({
                  id:
                    event.getId?.() || `matrix-${Date.now()}-${Math.random()}`,
                  content: body,
                  author: displayName,
                  channel: platform,
                  channelName: roomName || "Matrix Room",
                  conversationId: `matrix:${roomId}`,
                  timestamp: eventDate || new Date(),
                  hasAttachment,
                });
              }
            }
          }
        }

        // Sort messages by timestamp (newest first)
        matrixMessages.sort(
          (a, b) =>
            new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
        );

        // Limit results
        matrixMessages = matrixMessages.slice(0, 100);

        setResults({
          messages: matrixMessages,
          conversations: matrixConversations,
          contacts: [], // Contacts would come from server if needed
        });

        // Save to recent searches
        saveRecentSearch(debouncedSearch);
      } catch (error) {
        console.error("[Search] Error:", error);
      } finally {
        setIsLoading(false);
      }
    };

    performSearch();
  }, [debouncedSearch, filters, matrixConnected, rooms, saveRecentSearch]);

  const getChannelIcon = (channel: string) => {
    switch (channel.toLowerCase()) {
      case "gmail":
        return GmailIcon;
      case "slack":
        return SlackIcon;
      case "discord":
        return DiscordIcon;
      case "imessage":
        return IMessageIcon;
      case "whatsapp":
        return WhatsAppIcon;
      default:
        return CuteMessageIcon;
    }
  };

  const highlightMatch = (text: string, query: string) => {
    if (!query) return text;
    try {
      const escapedQuery = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const parts = text.split(new RegExp(`(${escapedQuery})`, "gi"));
      return (
        <>
          {parts.map((part, i) =>
            part.toLowerCase() === query.toLowerCase() ? (
              <mark
                key={i}
                className="bg-yellow-200 dark:bg-yellow-900/50 text-inherit rounded-sm px-0.5"
              >
                {part}
              </mark>
            ) : (
              part
            ),
          )}
        </>
      );
    } catch {
      return text;
    }
  };

  const handleSelectResult = (conversationId: string | undefined) => {
    if (conversationId) {
      onSelectConversation?.(conversationId);
      onOpenChange(false);
    }
  };

  const totalResults =
    results.messages.length +
    results.conversations.length +
    results.contacts.length;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl h-[85vh] p-0 !grid-rows-[auto_1fr_auto] overflow-hidden">
        <DialogTitle className="sr-only">{t("search.title")}</DialogTitle>
        <DialogDescription className="sr-only">
          {t("accessibility.searchAndCommands")}
        </DialogDescription>

        {/* Search Header */}
        <div className="p-4 border-b">
          <div className="relative">
            <CuteSearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              ref={inputRef}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t("search.placeholderFull")}
              className="pl-10 pr-10 h-11"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                <CuteXIcon className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* Filter Toggle */}
          <Button
            variant="outline"
            size="sm"
            className="mt-3 gap-2"
            onClick={() => setShowFilters(!showFilters)}
          >
            <CuteFilterIcon className="h-3 w-3" />
            Filters
            {(filters.channel !== "all" ||
              filters.dateRange !== "all" ||
              filters.hasAttachment) && (
              <Badge variant="secondary" className="ml-1 h-5 px-1">
                {
                  Object.values(filters).filter(
                    (v) => v !== "all" && v !== false,
                  ).length
                }
              </Badge>
            )}
          </Button>

          {/* Filters */}
          {showFilters && (
            <div className="mt-3 p-3 bg-muted/50 rounded-lg space-y-3">
              <div className="flex gap-3">
                <select
                  className="flex-1 px-3 py-1.5 text-sm rounded-md border bg-background"
                  value={filters.channel}
                  onChange={(e) =>
                    setFilters({ ...filters, channel: e.target.value })
                  }
                >
                  <option value="all">{t("search.channels.all")}</option>
                  <option value="gmail">{t("search.channels.gmail")}</option>
                  <option value="slack">{t("search.channels.slack")}</option>
                  <option value="discord">
                    {t("search.channels.discord")}
                  </option>
                  <option value="imessage">
                    {t("search.channels.imessage")}
                  </option>
                  <option value="whatsapp">
                    {t("search.channels.whatsapp")}
                  </option>
                  <option value="matrix">{t("search.channels.matrix")}</option>
                </select>

                <select
                  className="flex-1 px-3 py-1.5 text-sm rounded-md border bg-background"
                  value={filters.dateRange}
                  onChange={(e) =>
                    setFilters({ ...filters, dateRange: e.target.value })
                  }
                >
                  <option value="all">{t("search.dateRange.anyTime")}</option>
                  <option value="today">{t("search.dateRange.today")}</option>
                  <option value="week">{t("search.dateRange.thisWeek")}</option>
                  <option value="month">
                    {t("search.dateRange.thisMonth")}
                  </option>
                </select>
              </div>

              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  className="rounded"
                  checked={filters.hasAttachment}
                  onChange={(e) =>
                    setFilters({ ...filters, hasAttachment: e.target.checked })
                  }
                />
                {t("search.hasAttachments")}
              </label>
            </div>
          )}
        </div>

        {/* Search Results */}
        {search ? (
          <Tabs
            value={activeTab}
            onValueChange={setActiveTab}
            className="overflow-hidden flex flex-col"
          >
            <div className="px-4 pt-2">
              <TabsList className="w-full justify-start">
                <TabsTrigger value="all" className="gap-2">
                  {t("search.filters.all")}
                  {!isLoading && totalResults > 0 && (
                    <Badge variant="secondary" className="h-5 px-1">
                      {totalResults}
                    </Badge>
                  )}
                </TabsTrigger>
                <TabsTrigger value="messages" className="gap-2">
                  {t("search.filters.messages")}
                  {!isLoading && results.messages.length > 0 && (
                    <Badge variant="secondary" className="h-5 px-1">
                      {results.messages.length}
                    </Badge>
                  )}
                </TabsTrigger>
                <TabsTrigger value="conversations" className="gap-2">
                  {t("search.filters.conversations")}
                  {!isLoading && results.conversations.length > 0 && (
                    <Badge variant="secondary" className="h-5 px-1">
                      {results.conversations.length}
                    </Badge>
                  )}
                </TabsTrigger>
                <TabsTrigger value="contacts" className="gap-2">
                  {t("search.filters.contacts")}
                  {!isLoading && results.contacts.length > 0 && (
                    <Badge variant="secondary" className="h-5 px-1">
                      {results.contacts.length}
                    </Badge>
                  )}
                </TabsTrigger>
              </TabsList>
            </div>

            <ScrollArea className="flex-1 overflow-auto">
              <div className="p-4 pb-6">
                {isLoading ? (
                  <div className="flex items-center justify-center py-12">
                    <CuteLoaderIcon className="h-6 w-6 animate-spin text-muted-foreground" />
                  </div>
                ) : (
                  <>
                    {/* All Results */}
                    <TabsContent value="all" className="mt-0 space-y-6">
                      {totalResults === 0 ? (
                        <div className="text-center py-8 text-muted-foreground">
                          {t("search.noResultsFor", { query: search })}
                        </div>
                      ) : (
                        <>
                          {results.messages.length > 0 && (
                            <ResultSection
                              title={t("search.filters.messages")}
                              count={results.messages.length}
                              items={results.messages.slice(0, 5)}
                              search={search}
                              type="messages"
                              onViewAll={() => setActiveTab("messages")}
                              onSelect={handleSelectResult}
                              getChannelIcon={getChannelIcon}
                              highlightMatch={highlightMatch}
                              viewAllLabel={t("search.viewAllMessages", {
                                count: results.messages.length,
                              })}
                            />
                          )}

                          {results.conversations.length > 0 && (
                            <ConversationSection
                              title={t("search.filters.conversations")}
                              count={results.conversations.length}
                              items={results.conversations.slice(0, 5)}
                              search={search}
                              onViewAll={() => setActiveTab("conversations")}
                              onSelect={handleSelectResult}
                              getChannelIcon={getChannelIcon}
                              highlightMatch={highlightMatch}
                              viewAllLabel={t("search.viewAllConversations", {
                                count: results.conversations.length,
                              })}
                            />
                          )}

                          {results.contacts.length > 0 && (
                            <ContactSection
                              title={t("search.filters.contacts")}
                              count={results.contacts.length}
                              items={results.contacts.slice(0, 5)}
                              search={search}
                              onViewAll={() => setActiveTab("contacts")}
                              highlightMatch={highlightMatch}
                              viewAllLabel={t("search.viewAllContacts", {
                                count: results.contacts.length,
                              })}
                            />
                          )}
                        </>
                      )}
                    </TabsContent>

                    {/* Messages Tab */}
                    <TabsContent value="messages" className="mt-0">
                      {results.messages.length === 0 ? (
                        <div className="text-center py-8 text-muted-foreground">
                          {t("search.noMessagesFor", { query: search })}
                        </div>
                      ) : (
                        <div className="space-y-2">
                          {results.messages.map((msg) => (
                            <MessageResultItem
                              key={msg.id}
                              message={msg}
                              search={search}
                              onSelect={handleSelectResult}
                              getChannelIcon={getChannelIcon}
                              highlightMatch={highlightMatch}
                            />
                          ))}
                        </div>
                      )}
                    </TabsContent>

                    {/* Conversations Tab */}
                    <TabsContent value="conversations" className="mt-0">
                      {results.conversations.length === 0 ? (
                        <div className="text-center py-8 text-muted-foreground">
                          {t("search.noConversationsFor", { query: search })}
                        </div>
                      ) : (
                        <div className="space-y-2">
                          {results.conversations.map((conv) => (
                            <ConversationResultItem
                              key={conv.id}
                              conversation={conv}
                              search={search}
                              onSelect={handleSelectResult}
                              getChannelIcon={getChannelIcon}
                              highlightMatch={highlightMatch}
                            />
                          ))}
                        </div>
                      )}
                    </TabsContent>

                    {/* Contacts Tab */}
                    <TabsContent value="contacts" className="mt-0">
                      {results.contacts.length === 0 ? (
                        <div className="text-center py-8 text-muted-foreground">
                          {t("search.noContactsFor", { query: search })}
                        </div>
                      ) : (
                        <div className="space-y-2">
                          {results.contacts.map((contact) => (
                            <ContactResultItem
                              key={contact.id}
                              contact={contact}
                              search={search}
                              highlightMatch={highlightMatch}
                            />
                          ))}
                        </div>
                      )}
                    </TabsContent>
                  </>
                )}
              </div>
            </ScrollArea>
          </Tabs>
        ) : (
          /* Recent Searches / Quick Access */
          <ScrollArea className="overflow-auto">
            <div className="p-4 space-y-4">
              {recentSearches.length > 0 && (
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-sm font-medium text-muted-foreground">
                      {t("search.recentSearches")}
                    </h3>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={clearAllRecentSearches}
                      className="h-6 px-2 text-xs text-muted-foreground hover:text-foreground"
                    >
                      {t("search.clearAll")}
                    </Button>
                  </div>
                  <div className="space-y-1">
                    {recentSearches.map((term) => (
                      <div
                        key={term}
                        className="group flex items-center gap-2 px-3 py-2 rounded-md hover:bg-accent transition-colors"
                      >
                        <button
                          type="button"
                          onClick={() => setSearch(term)}
                          className="flex-1 text-sm text-left flex items-center gap-2"
                        >
                          <CuteSearchIcon className="h-3 w-3 text-muted-foreground" />
                          {term}
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            removeRecentSearch(term);
                          }}
                          className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-muted transition-opacity"
                          aria-label={`Remove "${term}" from recent searches`}
                        >
                          <CuteXIcon className="h-3 w-3 text-muted-foreground" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <h3 className="text-sm font-medium text-muted-foreground mb-3">
                  {t("search.searchTips")}
                </h3>
                <div className="space-y-2 text-sm text-muted-foreground">
                  <div className="flex items-center gap-2">
                    <CutePhoneIcon className="h-4 w-4" />
                    <span>{t("search.tips.phone")}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CuteAtSignIcon className="h-4 w-4" />
                    <span>{t("search.tips.people")}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CuteHashIcon className="h-4 w-4" />
                    <span>{t("search.tips.conversations")}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CuteCalendarIcon className="h-4 w-4" />
                    <span>{t("search.tips.dateFilter")}</span>
                  </div>
                </div>
              </div>
            </div>
          </ScrollArea>
        )}

        {/* Footer Shortcuts */}
        <div className="p-4 border-t bg-muted/30">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-1">
                <kbd className="px-1.5 py-0.5 bg-background border rounded text-[10px]">
                  ↑↓
                </kbd>
                <span>{t("search.keyboard.navigate")}</span>
              </div>
              <div className="flex items-center gap-1">
                <kbd className="px-1.5 py-0.5 bg-background border rounded text-[10px]">
                  ↵
                </kbd>
                <span>{t("search.keyboard.open")}</span>
              </div>
              <div className="flex items-center gap-1">
                <kbd className="px-1.5 py-0.5 bg-background border rounded text-[10px]">
                  ESC
                </kbd>
                <span>{t("search.keyboard.close")}</span>
              </div>
            </div>
            <div className="flex items-center gap-1">
              {t("search.keyboard.searchAnytime", { key: `${cmd}F` })}
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// Sub-components for cleaner code

interface ResultSectionProps {
  title: string;
  count: number;
  items: SearchResult[];
  search: string;
  type: string;
  onViewAll: () => void;
  onSelect: (id: string | undefined) => void;
  getChannelIcon: (
    channel: string,
  ) => React.ComponentType<{ size?: number; className?: string }>;
  highlightMatch: (text: string, query: string) => React.ReactNode;
  viewAllLabel?: string;
}

function ResultSection({
  title,
  count,
  items,
  search,
  onViewAll,
  onSelect,
  getChannelIcon,
  highlightMatch,
  viewAllLabel,
}: ResultSectionProps) {
  const { t } = useTranslation();
  return (
    <div>
      <h3 className="text-sm font-medium text-muted-foreground mb-3 flex items-center justify-between">
        {title}
        <span className="text-xs">{t("search.results", { count })}</span>
      </h3>
      <div className="space-y-2">
        {items.map((msg) => (
          <MessageResultItem
            key={msg.id}
            message={msg}
            search={search}
            onSelect={onSelect}
            getChannelIcon={getChannelIcon}
            highlightMatch={highlightMatch}
            compact
          />
        ))}
      </div>
      {count > 5 && (
        <button
          type="button"
          onClick={onViewAll}
          className="text-sm text-primary hover:underline mt-2"
        >
          {viewAllLabel}
        </button>
      )}
    </div>
  );
}

interface MessageResultItemProps {
  message: SearchResult;
  search: string;
  onSelect: (id: string | undefined) => void;
  getChannelIcon: (
    channel: string,
  ) => React.ComponentType<{ size?: number; className?: string }>;
  highlightMatch: (text: string, query: string) => React.ReactNode;
  compact?: boolean;
}

function MessageResultItem({
  message,
  search,
  onSelect,
  getChannelIcon,
  highlightMatch,
  compact,
}: MessageResultItemProps) {
  const { t } = useTranslation();
  const Icon = getChannelIcon(message.channel);
  return (
    <button
      type="button"
      className={cn(
        "w-full rounded-lg border hover:bg-accent/50 transition-colors text-left group",
        compact ? "p-3" : "p-4",
      )}
      onClick={() => onSelect(message.conversationId)}
    >
      <div className="flex items-start gap-3">
        <Icon
          size={compact ? 16 : 20}
          className="mt-0.5 text-muted-foreground flex-shrink-0"
        />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <span className="font-medium text-sm">{message.author}</span>
            <span className="text-xs text-muted-foreground">
              {message.channelName}
            </span>
            <span className="text-xs text-muted-foreground">
              {formatDistanceToNow(new Date(message.timestamp), {
                addSuffix: true,
              })}
            </span>
            {message.hasAttachment && (
              <Badge variant="outline" className="text-xs">
                {t("search.attachment")}
              </Badge>
            )}
          </div>
          <p
            className={cn(
              "text-sm text-muted-foreground",
              compact ? "line-clamp-2" : "",
            )}
          >
            {highlightMatch(message.content, search)}
          </p>
        </div>
        <CuteChevronRightIcon className="h-4 w-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0" />
      </div>
    </button>
  );
}

interface ConversationSectionProps {
  title: string;
  count: number;
  items: ConversationResult[];
  search: string;
  onViewAll: () => void;
  onSelect: (id: string) => void;
  getChannelIcon: (
    channel: string,
  ) => React.ComponentType<{ size?: number; className?: string }>;
  highlightMatch: (text: string, query: string) => React.ReactNode;
  viewAllLabel?: string;
}

function ConversationSection({
  title,
  count,
  items,
  search,
  onViewAll,
  onSelect,
  getChannelIcon,
  highlightMatch,
  viewAllLabel,
}: ConversationSectionProps) {
  const { t } = useTranslation();
  return (
    <div>
      <h3 className="text-sm font-medium text-muted-foreground mb-3 flex items-center justify-between">
        {title}
        <span className="text-xs">{t("search.results", { count })}</span>
      </h3>
      <div className="space-y-2">
        {items.map((conv) => (
          <ConversationResultItem
            key={conv.id}
            conversation={conv}
            search={search}
            onSelect={onSelect}
            getChannelIcon={getChannelIcon}
            highlightMatch={highlightMatch}
          />
        ))}
      </div>
      {count > 5 && (
        <button
          type="button"
          onClick={onViewAll}
          className="text-sm text-primary hover:underline mt-2"
        >
          {viewAllLabel}
        </button>
      )}
    </div>
  );
}

interface ConversationResultItemProps {
  conversation: ConversationResult;
  search: string;
  onSelect: (id: string) => void;
  getChannelIcon: (
    channel: string,
  ) => React.ComponentType<{ size?: number; className?: string }>;
  highlightMatch: (text: string, query: string) => React.ReactNode;
}

function ConversationResultItem({
  conversation,
  search,
  onSelect,
  getChannelIcon,
  highlightMatch,
}: ConversationResultItemProps) {
  const Icon = getChannelIcon(conversation.platform);
  // Check if title looks like a phone number
  const isPhoneNumber = /^[\d+\-\s()]+$/.test(
    conversation.title.replace(/\s/g, ""),
  );

  return (
    <button
      type="button"
      className="w-full p-3 rounded-lg border hover:bg-accent/50 transition-colors text-left group"
      onClick={() => onSelect(conversation.id)}
    >
      <div className="flex items-center gap-3">
        <div className="h-10 w-10 rounded-lg bg-accent flex items-center justify-center flex-shrink-0">
          <Icon size={20} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <p className="font-medium text-sm truncate">
              {highlightMatch(conversation.title, search)}
            </p>
            {isPhoneNumber && (
              <CutePhoneIcon className="h-3 w-3 text-muted-foreground flex-shrink-0" />
            )}
          </div>
          <p className="text-xs text-muted-foreground">
            {conversation.description}
          </p>
        </div>
        <div className="text-right flex-shrink-0">
          <p className="text-xs text-muted-foreground">
            {formatDistanceToNow(new Date(conversation.lastActivity), {
              addSuffix: true,
            })}
          </p>
        </div>
        <CuteChevronRightIcon className="h-4 w-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0" />
      </div>
    </button>
  );
}

interface ContactSectionProps {
  title: string;
  count: number;
  items: ContactResult[];
  search: string;
  onViewAll: () => void;
  highlightMatch: (text: string, query: string) => React.ReactNode;
  viewAllLabel?: string;
}

function ContactSection({
  title,
  count,
  items,
  search,
  onViewAll,
  highlightMatch,
  viewAllLabel,
}: ContactSectionProps) {
  const { t } = useTranslation();
  return (
    <div>
      <h3 className="text-sm font-medium text-muted-foreground mb-3 flex items-center justify-between">
        {title}
        <span className="text-xs">{t("search.results", { count })}</span>
      </h3>
      <div className="space-y-2">
        {items.map((contact) => (
          <ContactResultItem
            key={contact.id}
            contact={contact}
            search={search}
            highlightMatch={highlightMatch}
          />
        ))}
      </div>
      {count > 5 && (
        <button
          type="button"
          onClick={onViewAll}
          className="text-sm text-primary hover:underline mt-2"
        >
          {viewAllLabel}
        </button>
      )}
    </div>
  );
}

interface ContactResultItemProps {
  contact: ContactResult;
  search: string;
  highlightMatch: (text: string, query: string) => React.ReactNode;
}

function ContactResultItem({
  contact,
  search,
  highlightMatch,
}: ContactResultItemProps) {
  return (
    <button
      type="button"
      className="w-full p-3 rounded-lg border hover:bg-accent/50 transition-colors text-left group"
    >
      <div className="flex items-center gap-3">
        <Avatar className="h-10 w-10">
          {contact.avatar && (
            <AvatarImage src={contact.avatar} alt={contact.name || ""} />
          )}
          <AvatarFallback>
            {contact.name?.[0]?.toUpperCase() || (
              <CuteUserIcon className="h-5 w-5" />
            )}
          </AvatarFallback>
        </Avatar>
        <div className="flex-1 min-w-0">
          <p className="font-medium text-sm">
            {highlightMatch(contact.name, search)}
          </p>
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            {contact.email && (
              <span>{highlightMatch(contact.email, search)}</span>
            )}
            {contact.phone && (
              <span className="flex items-center gap-1">
                <CutePhoneIcon className="h-3 w-3" />
                {highlightMatch(contact.phone, search)}
              </span>
            )}
          </div>
        </div>
        {contact.lastActive && (
          <span className="text-xs text-muted-foreground">
            {formatDistanceToNow(new Date(contact.lastActive), {
              addSuffix: true,
            })}
          </span>
        )}
        <CuteChevronRightIcon className="h-4 w-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
      </div>
    </button>
  );
}
