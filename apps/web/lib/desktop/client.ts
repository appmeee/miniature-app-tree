"use client";

import { io, Socket } from "socket.io-client";

interface DesktopClientOptions {
  url?: string;
  apiKey: string;
  onConnect?: () => void;
  onDisconnect?: () => void;
  onNewMessage?: (message: any) => void;
}

export class AppMeeeDesktopClient {
  private socket: Socket | null = null;
  private apiKey: string;
  private url: string;
  private connected: boolean = false;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;

  constructor(options: DesktopClientOptions) {
    this.apiKey = options.apiKey;
    this.url = options.url || "http://localhost:3456";

    // Connect to desktop companion
    this.connect(options);
  }

  private connect(options: DesktopClientOptions) {
    this.socket = io(this.url, {
      auth: {
        token: this.apiKey,
      },
      transports: ["websocket"],
      reconnection: true,
      reconnectionAttempts: this.maxReconnectAttempts,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
    });

    this.socket.on("connect", () => {
      console.log("Connected to AppMeee Desktop");
      this.connected = true;
      this.reconnectAttempts = 0;
      options.onConnect?.();
    });

    this.socket.on("disconnect", () => {
      console.log("Disconnected from AppMeee Desktop");
      this.connected = false;
      options.onDisconnect?.();
    });

    this.socket.on("connect_error", (error) => {
      console.error("Connection error:", error.message);
      this.reconnectAttempts++;

      if (this.reconnectAttempts >= this.maxReconnectAttempts) {
        console.error("Max reconnection attempts reached");
        this.disconnect();
      }
    });

    // Listen for new messages
    this.socket.on("new-message", (message) => {
      console.log("New message received:", message);
      options.onNewMessage?.(message);
    });

    // Listen for sent message confirmations
    this.socket.on("message-sent", (data) => {
      console.log("Message sent:", data);
    });
  }

  isConnected(): boolean {
    return this.connected && this.socket?.connected === true;
  }

  async getMessages(limit = 50): Promise<any> {
    if (!this.isConnected()) {
      throw new Error("Not connected to desktop companion");
    }

    return new Promise((resolve, reject) => {
      this.socket!.emit("get-messages", limit, (response: any) => {
        if (response.success) {
          resolve(response.messages);
        } else {
          reject(new Error(response.error || "Failed to get messages"));
        }
      });
    });
  }

  async getConversations(limit = 20): Promise<any> {
    if (!this.isConnected()) {
      throw new Error("Not connected to desktop companion");
    }

    return new Promise((resolve, reject) => {
      this.socket!.emit("get-conversations", limit, (response: any) => {
        if (response.success) {
          resolve(response.conversations);
        } else {
          reject(new Error(response.error || "Failed to get conversations"));
        }
      });
    });
  }

  async sendMessage(recipient: string, message: string): Promise<boolean> {
    if (!this.isConnected()) {
      throw new Error("Not connected to desktop companion");
    }

    return new Promise((resolve, reject) => {
      this.socket!.emit(
        "send-message",
        { recipient, message },
        (response: any) => {
          if (response.success) {
            resolve(true);
          } else {
            reject(new Error(response.error || "Failed to send message"));
          }
        },
      );
    });
  }

  // REST API fallback methods
  async checkPermissions(): Promise<any> {
    const response = await fetch(`${this.url}/api/permissions`, {
      headers: {
        "X-API-Key": this.apiKey,
      },
    });

    if (!response.ok) {
      throw new Error("Failed to check permissions");
    }

    return response.json();
  }

  async getMessagesREST(limit = 50): Promise<any> {
    const response = await fetch(`${this.url}/api/messages?limit=${limit}`, {
      headers: {
        "X-API-Key": this.apiKey,
      },
    });

    if (!response.ok) {
      throw new Error("Failed to get messages");
    }

    const data = await response.json();
    return data.messages;
  }

  async sendMessageREST(recipient: string, message: string): Promise<boolean> {
    const response = await fetch(`${this.url}/api/messages/send`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-API-Key": this.apiKey,
      },
      body: JSON.stringify({ recipient, message }),
    });

    if (!response.ok) {
      throw new Error("Failed to send message");
    }

    const data = await response.json();
    return data.success;
  }

  disconnect() {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
      this.connected = false;
    }
  }
}

// React Hook for using desktop client
import { useEffect, useState, useRef } from "react";

export function useDesktopClient(apiKey: string, url?: string) {
  const [connected, setConnected] = useState(false);
  const [messages, setMessages] = useState<any[]>([]);
  const clientRef = useRef<AppMeeeDesktopClient | null>(null);

  useEffect(() => {
    if (!apiKey) return;

    const client = new AppMeeeDesktopClient({
      apiKey,
      url,
      onConnect: () => setConnected(true),
      onDisconnect: () => setConnected(false),
      onNewMessage: (message) => {
        setMessages((prev) => [message, ...prev]);
      },
    });

    clientRef.current = client;

    return () => {
      client.disconnect();
    };
  }, [apiKey, url]);

  const sendMessage = async (recipient: string, message: string) => {
    if (!clientRef.current) throw new Error("Client not initialized");
    return clientRef.current.sendMessage(recipient, message);
  };

  const refreshMessages = async (limit = 50) => {
    if (!clientRef.current) throw new Error("Client not initialized");
    const newMessages = await clientRef.current.getMessages(limit);
    setMessages(newMessages);
    return newMessages;
  };

  return {
    connected,
    messages,
    sendMessage,
    refreshMessages,
    client: clientRef.current,
  };
}
