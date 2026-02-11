"use client";

/**
 * Shared Conversation View Page
 *
 * Displays a shared conversation with messages in read-only view
 * and a comments panel for team discussions.
 *
 * URL: app.appmeee.com/shared/[shareUrl]
 */

import { useState, useEffect, useCallback } from "react";
import { useParams } from "next/navigation";
import { format, formatDistanceToNow } from "date-fns";
import { motion, AnimatePresence } from "framer-motion";
import {
  MessageSquare,
  Mail,
  Clock,
  User,
  AlertCircle,
  Loader2,
  Share2,
  MessageCircle,
  ChevronLeft,
  Link2Off,
  Shield,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { EmailCommentsPanel } from "@/components/email/email-comments-panel";

// Types based on API response
interface SharedConversationMessage {
  id: string;
  content: string;
  from: string;
  sentAt: string | null;
  direction: "INBOUND" | "OUTBOUND";
  hasAttachments: boolean;
}

interface SharedConversationData {
  share: {
    id: string;
    shareUrl: string;
    sharedBy: {
      id: string;
      name: string | null;
      image: string | null;
    };
    allowComments: boolean;
    allowEdits: boolean;
    createdAt: string;
    expiresAt: string | null;
  };
  conversation: {
    id: string;
    title: string | null;
    platform: string;
    channelName: string | null;
    messages: SharedConversationMessage[];
  };
  comments: Array<{
    id: string;
    content: string;
    author: {
      id: string;
      name: string | null;
      image: string | null;
    };
    mentions: string[];
    createdAt: string;
    updatedAt: string;
    replies: Array<{
      id: string;
      content: string;
      author: {
        id: string;
        name: string | null;
        image: string | null;
      };
      mentions: string[];
      createdAt: string;
    }>;
  }>;
  isOwner: boolean;
  currentUserId: string;
}

type LoadingState = "loading" | "loaded" | "error" | "not-found" | "expired";

interface ErrorInfo {
  message: string;
  status: number;
}

// Platform icon mapping
function getPlatformIcon(platform: string) {
  switch (platform.toLowerCase()) {
    case "gmail":
    case "email":
      return <Mail className="w-4 h-4" />;
    case "discord":
      return (
        <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
          <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028 14.09 14.09 0 0 0 1.226-1.994.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03z" />
        </svg>
      );
    case "slack":
      return (
        <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
          <path d="M5.042 15.165a2.528 2.528 0 0 1-2.52 2.523A2.528 2.528 0 0 1 0 15.165a2.527 2.527 0 0 1 2.522-2.52h2.52v2.52zm1.271 0a2.527 2.527 0 0 1 2.521-2.52 2.527 2.527 0 0 1 2.521 2.52v6.313A2.528 2.528 0 0 1 8.834 24a2.528 2.528 0 0 1-2.521-2.522v-6.313zM8.834 5.042a2.528 2.528 0 0 1-2.521-2.52A2.528 2.528 0 0 1 8.834 0a2.528 2.528 0 0 1 2.521 2.522v2.52H8.834zm0 1.271a2.528 2.528 0 0 1 2.521 2.521 2.528 2.528 0 0 1-2.521 2.521H2.522A2.528 2.528 0 0 1 0 8.834a2.528 2.528 0 0 1 2.522-2.521h6.312zm10.124 2.521a2.528 2.528 0 0 1 2.522-2.521A2.528 2.528 0 0 1 24 8.834a2.528 2.528 0 0 1-2.52 2.521h-2.522V8.834zm-1.268 0a2.528 2.528 0 0 1-2.523 2.521 2.527 2.527 0 0 1-2.52-2.521V2.522A2.527 2.527 0 0 1 15.165 0a2.528 2.528 0 0 1 2.523 2.522v6.312zm-2.523 10.124a2.528 2.528 0 0 1 2.523 2.522A2.528 2.528 0 0 1 15.165 24a2.527 2.527 0 0 1-2.52-2.52v-2.522h2.52zm0-1.268a2.527 2.527 0 0 1-2.52-2.523 2.526 2.526 0 0 1 2.52-2.52h6.313A2.527 2.527 0 0 1 24 15.165a2.528 2.528 0 0 1-2.522 2.523h-6.313z" />
        </svg>
      );
    case "imessage":
      return <MessageCircle className="w-4 h-4" />;
    default:
      return <MessageSquare className="w-4 h-4" />;
  }
}

// Platform color mapping
function getPlatformColor(platform: string) {
  switch (platform.toLowerCase()) {
    case "gmail":
    case "email":
      return "bg-red-500/10 text-red-600 dark:text-red-400";
    case "discord":
      return "bg-indigo-500/10 text-indigo-600 dark:text-indigo-400";
    case "slack":
      return "bg-purple-500/10 text-purple-600 dark:text-purple-400";
    case "imessage":
      return "bg-green-500/10 text-green-600 dark:text-green-400";
    default:
      return "bg-brand-500/10 text-brand-600 dark:text-brand-400";
  }
}

export default function SharedConversationPage() {
  const params = useParams();
  const shareUrl = params?.shareUrl as string;

  const [data, setData] = useState<SharedConversationData | null>(null);
  const [loadingState, setLoadingState] = useState<LoadingState>("loading");
  const [errorInfo, setErrorInfo] = useState<ErrorInfo | null>(null);
  const [commentsPanelOpen, setCommentsPanelOpen] = useState(false);

  // Fetch shared conversation data
  const fetchData = useCallback(async () => {
    if (!shareUrl) return;

    setLoadingState("loading");
    setErrorInfo(null);

    try {
      const response = await fetch(`/api/shared/${shareUrl}`);
      const result = await response.json();

      if (!response.ok) {
        if (response.status === 404) {
          setLoadingState("not-found");
          setErrorInfo({
            message: result.error || "Share not found",
            status: 404,
          });
        } else if (response.status === 410) {
          setLoadingState("expired");
          setErrorInfo({
            message: result.error || "Share has expired",
            status: 410,
          });
        } else if (response.status === 401) {
          // Redirect to sign in
          window.location.href = `/auth/signin?callbackUrl=${encodeURIComponent(window.location.href)}`;
          return;
        } else {
          setLoadingState("error");
          setErrorInfo({
            message: result.error || "Failed to load",
            status: response.status,
          });
        }
        return;
      }

      setData(result);
      setLoadingState("loaded");
    } catch (error) {
      console.error("Failed to fetch shared conversation:", error);
      setLoadingState("error");
      setErrorInfo({ message: "Network error. Please try again.", status: 0 });
    }
  }, [shareUrl]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Mock team members for mentions (in production, fetch from API)
  const teamMembers = data
    ? [
        {
          id: data.share.sharedBy.id,
          name: data.share.sharedBy.name || "Unknown",
          email: "",
          avatar: data.share.sharedBy.image || undefined,
        },
      ]
    : [];

  // Render loading state
  if (loadingState === "loading") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-zinc-950">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="flex flex-col items-center gap-4"
        >
          <div className="w-16 h-16 rounded-full bg-brand-500/10 flex items-center justify-center">
            <Loader2 className="w-8 h-8 text-brand-500 animate-spin" />
          </div>
          <p className="text-gray-600 dark:text-zinc-400">
            Loading shared conversation...
          </p>
        </motion.div>
      </div>
    );
  }

  // Render not found state
  if (loadingState === "not-found") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-zinc-950 p-4">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center max-w-md"
        >
          <div className="w-20 h-20 mx-auto mb-6 rounded-full bg-gray-200 dark:bg-zinc-800 flex items-center justify-center">
            <Link2Off className="w-10 h-10 text-gray-400 dark:text-zinc-600" />
          </div>
          <h1 className="text-2xl font-semibold text-gray-900 dark:text-zinc-100 mb-2">
            Share Not Found
          </h1>
          <p className="text-gray-600 dark:text-zinc-400 mb-6">
            This shared conversation link is invalid or has been removed.
          </p>
          <Button
            variant="outline"
            onClick={() => (window.location.href = "/")}
          >
            <ChevronLeft className="w-4 h-4 mr-2" />
            Go Home
          </Button>
        </motion.div>
      </div>
    );
  }

  // Render expired state
  if (loadingState === "expired") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-zinc-950 p-4">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center max-w-md"
        >
          <div className="w-20 h-20 mx-auto mb-6 rounded-full bg-amber-100 dark:bg-amber-900/20 flex items-center justify-center">
            <Clock className="w-10 h-10 text-amber-600 dark:text-amber-400" />
          </div>
          <h1 className="text-2xl font-semibold text-gray-900 dark:text-zinc-100 mb-2">
            Share Expired
          </h1>
          <p className="text-gray-600 dark:text-zinc-400 mb-6">
            This shared conversation link has expired. Please ask the owner to
            share it again.
          </p>
          <Button
            variant="outline"
            onClick={() => (window.location.href = "/")}
          >
            <ChevronLeft className="w-4 h-4 mr-2" />
            Go Home
          </Button>
        </motion.div>
      </div>
    );
  }

  // Render error state
  if (loadingState === "error" || !data) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-zinc-950 p-4">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center max-w-md"
        >
          <div className="w-20 h-20 mx-auto mb-6 rounded-full bg-red-100 dark:bg-red-900/20 flex items-center justify-center">
            <AlertCircle className="w-10 h-10 text-red-600 dark:text-red-400" />
          </div>
          <h1 className="text-2xl font-semibold text-gray-900 dark:text-zinc-100 mb-2">
            Something Went Wrong
          </h1>
          <p className="text-gray-600 dark:text-zinc-400 mb-6">
            {errorInfo?.message || "Failed to load the shared conversation."}
          </p>
          <div className="flex gap-3 justify-center">
            <Button
              variant="outline"
              onClick={() => (window.location.href = "/")}
            >
              <ChevronLeft className="w-4 h-4 mr-2" />
              Go Home
            </Button>
            <Button onClick={fetchData}>Try Again</Button>
          </div>
        </motion.div>
      </div>
    );
  }

  const { share, conversation, comments, currentUserId } = data;

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-zinc-950">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-gray-200 dark:border-zinc-800 bg-white/80 dark:bg-zinc-900/80 backdrop-blur-sm">
        <div className="max-w-5xl mx-auto px-4 py-3">
          <div className="flex items-center justify-between">
            {/* Left: Conversation info */}
            <div className="flex items-center gap-3">
              <div
                className={cn(
                  "w-10 h-10 rounded-xl flex items-center justify-center",
                  getPlatformColor(conversation.platform),
                )}
              >
                {getPlatformIcon(conversation.platform)}
              </div>
              <div>
                <h1 className="text-lg font-semibold text-gray-900 dark:text-zinc-100 line-clamp-1">
                  {conversation.title || "Untitled Conversation"}
                </h1>
                <div className="flex items-center gap-2 text-sm text-gray-500 dark:text-zinc-500">
                  <Badge variant="outline" className="text-xs capitalize">
                    {conversation.platform}
                  </Badge>
                  {conversation.channelName && (
                    <span className="truncate max-w-[200px]">
                      {conversation.channelName}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Right: Share info and actions */}
            <div className="flex items-center gap-3">
              <div className="hidden sm:flex items-center gap-2 text-sm text-gray-500 dark:text-zinc-500">
                <Share2 className="w-4 h-4" />
                <span>Shared by</span>
                <Avatar className="w-5 h-5">
                  <AvatarImage
                    src={share.sharedBy.image || undefined}
                    alt={share.sharedBy.name || "User"}
                  />
                  <AvatarFallback className="text-[10px]">
                    {(share.sharedBy.name || "U").charAt(0).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <span className="font-medium text-gray-700 dark:text-zinc-300">
                  {share.sharedBy.name || "Unknown"}
                </span>
              </div>

              {/* Comments button */}
              {share.allowComments && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setCommentsPanelOpen(true)}
                  className="gap-2"
                >
                  <MessageSquare className="w-4 h-4" />
                  <span className="hidden sm:inline">Comments</span>
                  {comments.length > 0 && (
                    <Badge variant="secondary" className="ml-1 h-5 px-1.5">
                      {comments.length}
                    </Badge>
                  )}
                </Button>
              )}
            </div>
          </div>

          {/* Expiration notice */}
          {share.expiresAt && (
            <div className="mt-2 flex items-center gap-2 text-xs text-amber-600 dark:text-amber-400">
              <Clock className="w-3 h-3" />
              <span>
                Expires{" "}
                {formatDistanceToNow(new Date(share.expiresAt), {
                  addSuffix: true,
                })}
              </span>
            </div>
          )}
        </div>
      </header>

      {/* Main content */}
      <main className={cn("max-w-5xl mx-auto", commentsPanelOpen && "mr-80")}>
        <div className="p-4">
          {/* Security notice */}
          <div className="mb-6 p-3 rounded-lg bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800">
            <div className="flex items-start gap-2">
              <Shield className="w-4 h-4 text-blue-600 dark:text-blue-400 mt-0.5 flex-shrink-0" />
              <div className="text-sm text-blue-700 dark:text-blue-300">
                <p className="font-medium">Shared Conversation (Read Only)</p>
                <p className="text-blue-600 dark:text-blue-400 mt-0.5">
                  You are viewing a shared copy of this conversation. Comments
                  are {share.allowComments ? "enabled" : "disabled"} for this
                  share.
                </p>
              </div>
            </div>
          </div>

          {/* Messages */}
          <ScrollArea className="h-[calc(100vh-220px)]">
            <div className="space-y-4 pb-8">
              {conversation.messages.length === 0 ? (
                <div className="text-center py-12">
                  <MessageSquare className="w-12 h-12 mx-auto text-gray-300 dark:text-zinc-700 mb-4" />
                  <p className="text-gray-500 dark:text-zinc-500">
                    No messages in this conversation
                  </p>
                </div>
              ) : (
                <AnimatePresence mode="popLayout">
                  {conversation.messages.map((message, index) => (
                    <motion.div
                      key={message.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: index * 0.02 }}
                      className={cn(
                        "flex",
                        message.direction === "OUTBOUND"
                          ? "justify-end"
                          : "justify-start",
                      )}
                    >
                      <div
                        className={cn(
                          "max-w-[80%] lg:max-w-[70%]",
                          message.direction === "OUTBOUND" && "items-end",
                        )}
                      >
                        {/* Sender name for inbound messages */}
                        {message.direction === "INBOUND" && (
                          <div className="flex items-center gap-2 mb-1 px-1">
                            <User className="w-3 h-3 text-gray-400 dark:text-zinc-600" />
                            <span className="text-xs text-gray-500 dark:text-zinc-500">
                              {message.from}
                            </span>
                          </div>
                        )}

                        {/* Message bubble */}
                        <div
                          className={cn(
                            "px-4 py-2.5 rounded-2xl text-sm",
                            message.direction === "OUTBOUND"
                              ? "bg-brand-500 text-white rounded-br-md"
                              : "bg-white dark:bg-zinc-800 text-gray-900 dark:text-zinc-100 rounded-bl-md border border-gray-200 dark:border-zinc-700",
                          )}
                        >
                          <p className="whitespace-pre-wrap break-words">
                            {message.content}
                          </p>
                          {message.hasAttachments && (
                            <div className="mt-2 flex items-center gap-1 text-xs opacity-70">
                              <svg
                                className="w-3 h-3"
                                fill="none"
                                stroke="currentColor"
                                viewBox="0 0 24 24"
                              >
                                <path
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  strokeWidth={2}
                                  d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13"
                                />
                              </svg>
                              <span>Has attachments</span>
                            </div>
                          )}
                        </div>

                        {/* Timestamp */}
                        {message.sentAt && (
                          <div
                            className={cn(
                              "px-1 mt-1 text-[10px] text-gray-400 dark:text-zinc-600",
                              message.direction === "OUTBOUND" && "text-right",
                            )}
                          >
                            {format(new Date(message.sentAt), "MMM d, h:mm a")}
                          </div>
                        )}
                      </div>
                    </motion.div>
                  ))}
                </AnimatePresence>
              )}
            </div>
          </ScrollArea>
        </div>
      </main>

      {/* Comments Panel */}
      {share.allowComments && (
        <EmailCommentsPanel
          emailId={conversation.id}
          shareUrl={shareUrl}
          isOpen={commentsPanelOpen}
          onClose={() => setCommentsPanelOpen(false)}
          currentUserId={currentUserId}
          teamMembers={teamMembers}
        />
      )}

      {/* Footer attribution */}
      <footer className="fixed bottom-0 left-0 right-0 p-3 bg-gradient-to-t from-gray-50 dark:from-zinc-950 to-transparent pointer-events-none">
        <div className="max-w-5xl mx-auto flex justify-center">
          <a
            href="https://appmeee.com"
            target="_blank"
            rel="noopener noreferrer"
            className="pointer-events-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white dark:bg-zinc-800 border border-gray-200 dark:border-zinc-700 text-xs text-gray-500 dark:text-zinc-400 hover:text-gray-700 dark:hover:text-zinc-300 transition-colors shadow-sm"
          >
            <svg className="w-3 h-3" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
            </svg>
            Shared via AppMeee
          </a>
        </div>
      </footer>
    </div>
  );
}
