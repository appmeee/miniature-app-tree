"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import type {
  RealtimeChannel,
  RealtimePostgresChangesPayload,
} from "@supabase/supabase-js";

interface UseRealtimeOptions {
  event?: "INSERT" | "UPDATE" | "DELETE" | "*";
  schema?: string;
  table?: string;
  filter?: string;
}

export function useRealtime<T extends { [key: string]: any } = any>(
  channelName: string,
  options: UseRealtimeOptions = {},
  callback: (payload: RealtimePostgresChangesPayload<T>) => void,
) {
  const [channel, setChannel] = useState<RealtimeChannel | null>(null);
  const [isConnected, setIsConnected] = useState(false);

  useEffect(() => {
    const { event = "*", schema = "public", table = "*", filter } = options;

    // Create channel
    const newChannel = supabase
      .channel(channelName)
      .on(
        "postgres_changes" as any,
        {
          event,
          schema,
          table,
          filter,
        },
        (payload) => {
          callback(payload as unknown as RealtimePostgresChangesPayload<T>);
        },
      )
      .subscribe((status) => {
        setIsConnected(status === "SUBSCRIBED");
      });

    setChannel(newChannel);

    // Cleanup
    return () => {
      if (newChannel) {
        supabase.removeChannel(newChannel);
      }
    };
  }, [
    channelName,
    options.event,
    options.schema,
    options.table,
    options.filter,
  ]);

  return { channel, isConnected };
}

// Hook for real-time messages
export function useRealtimeMessages(conversationId?: string) {
  const [messages, setMessages] = useState<any[]>([]);

  const filter = conversationId
    ? `conversation_id=eq.${conversationId}`
    : undefined;

  useRealtime(
    "messages",
    {
      event: "*",
      table: "messages",
      filter,
    },
    (payload) => {
      if (payload.eventType === "INSERT") {
        setMessages((prev) => [...prev, payload.new]);
      } else if (payload.eventType === "UPDATE") {
        setMessages((prev) =>
          prev.map((msg) => (msg.id === payload.new.id ? payload.new : msg)),
        );
      } else if (payload.eventType === "DELETE") {
        setMessages((prev) => prev.filter((msg) => msg.id !== payload.old.id));
      }
    },
  );

  return messages;
}

// Hook for presence (online users)
export function usePresence(channelName: string, userId: string) {
  const [presenceState, setPresenceState] = useState<any>({});

  useEffect(() => {
    const channel = supabase.channel(channelName);

    channel
      .on("presence", { event: "sync" }, () => {
        const newState = channel.presenceState();
        setPresenceState(newState);
      })
      .on("presence", { event: "join" }, ({ key, newPresences }) => {
        setPresenceState((prev: any) => ({ ...prev, [key]: newPresences }));
      })
      .on("presence", { event: "leave" }, ({ key, leftPresences }) => {
        setPresenceState((prev: any) => {
          const newState = { ...prev };
          delete newState[key];
          return newState;
        });
      })
      .subscribe(async (status) => {
        if (status === "SUBSCRIBED") {
          await channel.track({
            user_id: userId,
            online_at: new Date().toISOString(),
          });
        }
      });

    return () => {
      channel.untrack();
      supabase.removeChannel(channel);
    };
  }, [channelName, userId]);

  return Object.values(presenceState).flat();
}
