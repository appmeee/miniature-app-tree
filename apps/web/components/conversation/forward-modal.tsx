"use client";

import { useState, useCallback, useMemo } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { CuteForwardIcon } from "@/components/icons";
import { CuteSendIcon, CuteLoaderIcon } from "@/components/icons/cute-icons";
import { toast } from "sonner";

type ForwardTarget = "chat" | "email";

interface ForwardMessage {
  id: string;
  from: string;
  content: string;
  platform?: string;
}

interface MatrixRoom {
  roomId: string;
  name: string;
  bridgeType?: string;
}

const BRIDGE_LABELS: Record<string, string> = {
  DISCORD: "Discord",
  WHATSAPP: "WhatsApp",
  SIGNAL: "Signal",
  TELEGRAM: "Telegram",
  IMESSAGE: "iMessage",
  LINKEDIN: "LinkedIn",
  SLACK: "Slack",
  GOOGLEMESSAGES: "Messages",
  GOOGLEVOICE: "Voice",
  GMAIL: "Gmail",
};

interface ForwardModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  message: ForwardMessage | null;
  rooms: MatrixRoom[];
  onForwardToRoom: (roomId: string, text: string) => Promise<void>;
  onForwardToEmail?: (params: {
    threadId: string;
    body: string;
  }) => Promise<{ success: boolean; error?: string }>;
}

export function ForwardModal({
  open,
  onOpenChange,
  message,
  rooms,
  onForwardToRoom,
  onForwardToEmail,
}: ForwardModalProps) {
  const [target, setTarget] = useState<ForwardTarget>("chat");
  const [roomSearch, setRoomSearch] = useState("");
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null);
  const [emailTo, setEmailTo] = useState("");
  const [comment, setComment] = useState("");
  const [sending, setSending] = useState(false);
  const [visibleCount, setVisibleCount] = useState(20);

  const sortedRooms = useMemo(() => {
    // Sort: bridged rooms first (they're actual conversations), then by name
    return [...rooms].sort((a, b) => {
      const aHasBridge = a.bridgeType ? 1 : 0;
      const bHasBridge = b.bridgeType ? 1 : 0;
      if (aHasBridge !== bHasBridge) return bHasBridge - aHasBridge;
      return (a.name || "").localeCompare(b.name || "");
    });
  }, [rooms]);

  const allFilteredRooms = useMemo(() => {
    if (!roomSearch.trim()) return sortedRooms;
    const lower = roomSearch.toLowerCase();
    return sortedRooms.filter((r) => {
      const nameMatch = r.name.toLowerCase().includes(lower);
      const bridgeMatch = r.bridgeType
        ? (BRIDGE_LABELS[r.bridgeType] || r.bridgeType)
            .toLowerCase()
            .includes(lower)
        : false;
      return nameMatch || bridgeMatch;
    });
  }, [sortedRooms, roomSearch]);

  const filteredRooms = useMemo(
    () => allFilteredRooms.slice(0, visibleCount),
    [allFilteredRooms, visibleCount],
  );
  const hasMore = allFilteredRooms.length > visibleCount;

  const formatForwardBody = useCallback(
    (msg: ForwardMessage, extraComment: string) => {
      const platform = msg.platform || "Chat";
      const header = `Forwarded from ${platform} — ${msg.from}:`;
      const parts = [header, "", msg.content];
      if (extraComment.trim()) {
        parts.unshift(extraComment.trim(), "");
      }
      return parts.join("\n");
    },
    [],
  );

  const handleSend = useCallback(async () => {
    if (!message) return;

    setSending(true);
    try {
      if (target === "chat") {
        if (!selectedRoomId) {
          toast.error("Select a conversation to forward to");
          return;
        }
        const body = formatForwardBody(message, comment);
        await onForwardToRoom(selectedRoomId, body);
        toast.success("Message forwarded");
      } else {
        if (!emailTo.trim()) {
          toast.error("Enter an email address");
          return;
        }
        if (!onForwardToEmail) {
          toast.error("Email forwarding not available");
          return;
        }
        const body = formatForwardBody(message, comment);
        const result = await onForwardToEmail({
          threadId: emailTo,
          body,
        });
        if (!result.success) {
          toast.error(result.error || "Failed to forward");
          return;
        }
        toast.success("Message forwarded via email");
      }
      onOpenChange(false);
      resetState();
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : "Failed to forward";
      toast.error(errMsg);
    } finally {
      setSending(false);
    }
  }, [
    message,
    target,
    selectedRoomId,
    emailTo,
    comment,
    onForwardToRoom,
    onForwardToEmail,
    onOpenChange,
    formatForwardBody,
  ]);

  const resetState = useCallback(() => {
    setRoomSearch("");
    setSelectedRoomId(null);
    setEmailTo("");
    setComment("");
    setTarget("chat");
    setVisibleCount(20);
  }, []);

  if (!message) return null;

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        onOpenChange(v);
        if (!v) resetState();
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CuteForwardIcon className="h-4 w-4" />
            Forward message
          </DialogTitle>
        </DialogHeader>

        {/* Original message preview */}
        <div className="rounded-lg bg-muted/50 p-3 text-sm">
          <p className="text-xs font-medium text-muted-foreground mb-1">
            From {message.from}
            {message.platform && (
              <span className="ml-1 text-xs opacity-60">
                via {message.platform}
              </span>
            )}
          </p>
          <p className="line-clamp-3">{message.content}</p>
        </div>

        {/* Target picker */}
        <div className="flex gap-2">
          <Button
            variant={target === "chat" ? "default" : "outline"}
            size="sm"
            onClick={() => setTarget("chat")}
            className="flex-1"
          >
            Chat
          </Button>
          <Button
            variant={target === "email" ? "default" : "outline"}
            size="sm"
            onClick={() => setTarget("email")}
            className="flex-1"
          >
            Email
          </Button>
        </div>

        {/* Target input */}
        {target === "chat" ? (
          <div className="space-y-2">
            <Input
              placeholder="Search conversations..."
              value={roomSearch}
              onChange={(e) => {
                setRoomSearch(e.target.value);
                setVisibleCount(20);
              }}
              className="text-sm"
            />
            <div className="max-h-48 overflow-y-auto rounded-lg border">
              {filteredRooms.length === 0 ? (
                <p className="p-3 text-xs text-muted-foreground text-center">
                  No conversations found
                </p>
              ) : (
                <>
                  {filteredRooms.map((room) => (
                    <button
                      key={room.roomId}
                      className={cn(
                        "w-full text-left px-3 py-2 text-sm hover:bg-muted/50 transition-colors flex items-center gap-2",
                        selectedRoomId === room.roomId && "bg-brand-50 dark:bg-brand-950/30",
                      )}
                      onClick={() => setSelectedRoomId(room.roomId)}
                    >
                      {room.bridgeType && (
                        <span className="shrink-0 text-[10px] font-medium px-1.5 py-0.5 rounded bg-muted text-muted-foreground">
                          {BRIDGE_LABELS[room.bridgeType] || room.bridgeType}
                        </span>
                      )}
                      <span className="truncate">{room.name || room.roomId}</span>
                    </button>
                  ))}
                  {hasMore && (
                    <button
                      className="w-full px-3 py-2 text-xs text-center text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors"
                      onClick={() => setVisibleCount((c) => c + 20)}
                    >
                      Load more ({allFilteredRooms.length - visibleCount} remaining)
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        ) : (
          <Input
            type="email"
            placeholder="Recipient email address"
            value={emailTo}
            onChange={(e) => setEmailTo(e.target.value)}
            className="text-sm"
          />
        )}

        {/* Optional comment */}
        <Textarea
          placeholder="Add a comment (optional)"
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          className="text-sm resize-none"
          rows={2}
        />

        {/* Send */}
        <div className="flex justify-end">
          <Button onClick={handleSend} disabled={sending} size="sm">
            {sending ? (
              <CuteLoaderIcon className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <CuteSendIcon className="h-4 w-4 mr-2" />
            )}
            Forward
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
