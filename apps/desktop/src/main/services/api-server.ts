import express from "express";
import cors from "cors";
import { Server, Socket } from "socket.io";
import { createServer } from "http";
import { IMessageService } from "./imessage-service";
import crypto from "crypto";

interface APIServerOptions {
  port: number;
  apiKey: string;
  messageService: IMessageService;
  onConnection?: (clientId: string) => void;
  onDisconnection?: (clientId: string) => void;
}

interface AuthenticatedSocket extends Socket {
  clientId?: string;
  authenticated?: boolean;
}

export function createAPIServer(options: APIServerOptions) {
  const app = express();
  const httpServer = createServer(app);
  const io = new Server(httpServer, {
    cors: {
      origin:
        process.env.NODE_ENV === "development"
          ? [
              "http://localhost:3000",
              "http://localhost:5173",
              "https://local.appmeee.com:3000",
            ]
          : ["https://appmeee.vercel.app"], // Update with your production URL
      credentials: true,
    },
  });

  const { port, apiKey, messageService, onConnection, onDisconnection } =
    options;
  const connectedClients = new Map<string, AuthenticatedSocket>();

  // Middleware
  app.use(
    cors({
      origin:
        process.env.NODE_ENV === "development"
          ? [
              "http://localhost:3000",
              "http://localhost:5173",
              "https://local.appmeee.com:3000",
            ]
          : ["https://appmeee.vercel.app"],
      credentials: true,
    }),
  );
  app.use(express.json());

  // Authentication middleware
  const authenticate = (
    req: express.Request,
    res: express.Response,
    next: express.NextFunction,
  ) => {
    const providedKey = req.headers["x-api-key"] as string;

    if (!apiKey || providedKey !== apiKey) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    next();
  };

  // REST API Endpoints

  // Health check
  app.get("/health", (_, res) => {
    res.json({
      status: "ok",
      connected: messageService.isConnected(),
      timestamp: new Date().toISOString(),
    });
  });

  // Get permissions
  app.get("/api/permissions", authenticate, async (_, res) => {
    try {
      const permissions = await messageService.checkPermissions();
      res.json(permissions);
    } catch (error) {
      res
        .status(500)
        .json({
          error: error instanceof Error ? error.message : "Unknown error",
        });
    }
  });

  // Get recent messages (no database storage - just real-time fetch)
  app.get("/api/messages", authenticate, async (req, res) => {
    try {
      const limit = parseInt(req.query.limit as string) || 50;
      const messages = await messageService.getRecentMessages(limit);
      res.json({ messages });
    } catch (error) {
      res
        .status(500)
        .json({
          error: error instanceof Error ? error.message : "Unknown error",
        });
    }
  });

  // Get conversations
  app.get("/api/conversations", authenticate, async (req, res) => {
    try {
      const limit = parseInt(req.query.limit as string) || 20;
      const conversations = await messageService.getConversations(limit);
      res.json({ conversations });
    } catch (error) {
      res
        .status(500)
        .json({
          error: error instanceof Error ? error.message : "Unknown error",
        });
    }
  });

  // Send message
  app.post("/api/messages/send", authenticate, async (req, res) => {
    try {
      const { recipient, message } = req.body;

      if (!recipient || !message) {
        return res.status(400).json({ error: "Missing recipient or message" });
      }

      const success = await messageService.sendMessage(recipient, message);
      res.json({ success, timestamp: new Date().toISOString() });
    } catch (error) {
      res
        .status(500)
        .json({
          error: error instanceof Error ? error.message : "Unknown error",
        });
    }
  });

  // WebSocket for real-time updates
  io.use((socket: AuthenticatedSocket, next) => {
    const token = socket.handshake.auth.token;

    if (!apiKey || token !== apiKey) {
      return next(new Error("Authentication error"));
    }

    socket.authenticated = true;
    socket.clientId = crypto.randomBytes(8).toString("hex");
    next();
  });

  io.on("connection", (socket: AuthenticatedSocket) => {
    if (!socket.authenticated || !socket.clientId) return;

    console.log(`Client connected: ${socket.clientId}`);
    connectedClients.set(socket.clientId, socket);
    onConnection?.(socket.clientId);

    // Join a room for this client
    socket.join("authenticated-clients");

    // Handle real-time message requests
    socket.on("get-messages", async (limit: number, callback) => {
      try {
        const messages = await messageService.getRecentMessages(limit || 50);
        callback({ success: true, messages });
      } catch (error) {
        callback({
          success: false,
          error: error instanceof Error ? error.message : "Unknown error",
        });
      }
    });

    // Handle real-time conversation requests
    socket.on("get-conversations", async (limit: number, callback) => {
      try {
        const conversations = await messageService.getConversations(
          limit || 20,
        );
        callback({ success: true, conversations });
      } catch (error) {
        callback({
          success: false,
          error: error instanceof Error ? error.message : "Unknown error",
        });
      }
    });

    // Handle message sending
    socket.on(
      "send-message",
      async (data: { recipient: string; message: string }, callback) => {
        try {
          const success = await messageService.sendMessage(
            data.recipient,
            data.message,
          );
          callback({ success });

          // Notify all clients about the new message
          io.to("authenticated-clients").emit("message-sent", {
            recipient: data.recipient,
            message: data.message,
            timestamp: new Date().toISOString(),
          });
        } catch (error) {
          callback({
            success: false,
            error: error instanceof Error ? error.message : "Unknown error",
          });
        }
      },
    );

    socket.on("disconnect", () => {
      if (socket.clientId) {
        console.log(`Client disconnected: ${socket.clientId}`);
        connectedClients.delete(socket.clientId);
        onDisconnection?.(socket.clientId);
      }
    });
  });

  // Start server
  httpServer.listen(port, () => {
    console.log(`AppMeee Desktop API Server running on port ${port}`);
  });

  // Broadcast new messages to all connected clients
  const broadcastNewMessage = (message: any) => {
    io.to("authenticated-clients").emit("new-message", message);
  };

  return {
    app,
    io,
    broadcastNewMessage,
    close: () => httpServer.close(),
  };
}
