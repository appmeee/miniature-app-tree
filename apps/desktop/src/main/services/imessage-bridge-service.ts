import { EventEmitter } from "events";
import { spawn, ChildProcess } from "child_process";
import path from "path";
import fs from "fs";
import { app } from "electron";
import Store from "electron-store";
import { MacAuthManager } from "./imessage/registration/mac-auth";
import type {
  JsonRpcRequest,
  JsonRpcResponse,
  JsonRpcNotification,
  HealthResult,
  ChatsListResult,
  MessagesHistoryResult,
  WatchSubscribeResult,
  OkResult,
  ImsgMessage,
  ImessageBridgeStatus,
} from "./imsg-types";

/**
 * ImessageBridgeService
 *
 * Manages the appmeee-imsg-protocol Swift binary as a subprocess.
 * Communicates via JSON-RPC 2.0 over stdio (line-delimited JSON).
 *
 * Replaces MautrixImessageService, IMessageBridge, and ImessageService
 * with a single unified implementation.
 */
export class ImessageBridgeService extends EventEmitter {
  private store: Store;
  private process: ChildProcess | null = null;
  private isRunning = false;
  private isConnected = false;
  private lastError: string | null = null;
  private version: string | null = null;
  private restartAttempts = 0;
  private maxRestartAttempts = 3;
  private restartDelay = 5000;
  private healthCheckInterval: ReturnType<typeof setInterval> | null = null;

  // JSON-RPC state
  private nextRequestId = 1;
  private pendingRequests = new Map<
    string | number,
    {
      resolve: (value: unknown) => void;
      reject: (reason: Error) => void;
      timeout: ReturnType<typeof setTimeout>;
    }
  >();
  private lineBuffer = "";

  // Watch subscription tracking
  private activeSubscription: number | null = null;

  // Binary path
  private binaryPath: string;

  constructor() {
    super();
    this.store = new Store({ name: "imessage-bridge" });

    // In dev mode, __dirname is dist/main/ so we go up to apps/desktop/
    // then up to repo root for imsg-protocol/bin/
    // In packaged mode, use process.resourcesPath
    if (app.isPackaged) {
      this.binaryPath = path.join(
        process.resourcesPath,
        "bridges",
        "imsg-protocol",
        "appmeee-imsg-protocol",
      );
    } else {
      // Dev: __dirname is dist/main/ inside apps/desktop/
      // Go up 5 levels: dist/main → dist → apps/desktop → apps → AppMeee → AppMeee-Repo
      // Then into imsg-protocol/bin/
      this.binaryPath = path.join(
        __dirname,
        "..",
        "..",
        "..",
        "..",
        "..",
        "imsg-protocol",
        "bin",
        "appmeee-imsg-protocol",
      );
    }
  }

  // ── Binary Check ──

  isBinaryAvailable(): boolean {
    return fs.existsSync(this.binaryPath);
  }

  // ── Permissions ──

  async checkFullDiskAccess(): Promise<boolean> {
    const chatDbPath = path.join(
      process.env.HOME || "",
      "Library",
      "Messages",
      "chat.db",
    );
    try {
      await fs.promises.access(chatDbPath, fs.constants.R_OK);
      return true;
    } catch {
      return false;
    }
  }

  private async checkAndRequestContactsPermission(): Promise<void> {
    const userAcknowledged = this.store.get(
      "contactsPermissionAcknowledged",
      false,
    );
    if (userAcknowledged) return;

    const authManager = new MacAuthManager();
    const hasAccess = await authManager.checkContactsAccess();

    if (hasAccess) {
      this.store.set("contactsPermissionAcknowledged", true);
      return;
    }

    const alreadyPrompted = this.store.get("contactsPermissionPrompted", false);
    if (alreadyPrompted) return;

    this.store.set("contactsPermissionPrompted", true);
    const granted = await authManager.requestContactsAccess();

    if (granted) {
      this.store.set("contactsPermissionAcknowledged", true);
    } else {
      this.emit("permission:contacts-required", {
        message:
          "Contacts access is needed to match iMessage contacts with names.",
        instructions: [
          "1. Open System Settings",
          "2. Go to Privacy & Security → Contacts",
          "3. Enable access for AppMeee",
          "4. Restart the app",
        ],
      });
    }
  }

  getFullDiskAccessInstructions(): string[] {
    return [
      "1. Open System Settings",
      "2. Go to Privacy & Security → Full Disk Access",
      "3. Enable access for AppMeee",
      "4. Restart AppMeee",
    ];
  }

  // ── Lifecycle ──

  /**
   * Initialize the service.
   * Config param is accepted for API compatibility with the old mautrix service
   * but is not needed — we don't manage config.yaml anymore.
   */
  async initialize(_config?: {
    homeserverUrl: string;
    matrixUserId: string;
    serverName: string;
  }): Promise<void> {
    console.log("[ImessageBridge] Initializing...");

    if (!this.isBinaryAvailable()) {
      throw new Error(
        `appmeee-imsg-protocol binary not found at ${this.binaryPath}`,
      );
    }

    await this.checkAndRequestContactsPermission();
    await this.start();

    console.log("[ImessageBridge] Initialized");
  }

  async start(): Promise<void> {
    if (this.isRunning) {
      console.log("[ImessageBridge] Already running");
      return;
    }

    console.log("[ImessageBridge] Starting...");

    this.process = spawn(this.binaryPath, [], {
      stdio: ["pipe", "pipe", "pipe"],
    });

    this.isRunning = true;
    this.restartAttempts = 0;
    this.lineBuffer = "";

    // Handle stdout — JSON-RPC responses and notifications
    this.process.stdout?.on("data", (data: Buffer) => {
      this.handleStdoutData(data);
    });

    // Handle stderr — log output for debugging
    this.process.stderr?.on("data", (data: Buffer) => {
      const output = data.toString().trim();
      if (output) {
        console.error("[ImessageBridge stderr]", output);
        this.parseStderrForErrors(output);
      }
    });

    // Handle process exit
    this.process.on("exit", (code, signal) => {
      console.log(
        `[ImessageBridge] Process exited (code=${code}, signal=${signal})`,
      );
      this.handleProcessExit(code, signal);
    });

    // Handle process error
    this.process.on("error", (err) => {
      console.error("[ImessageBridge] Process error:", err);
      this.lastError = err.message;
      this.emit("error", err);
    });

    // Perform health check to confirm connection
    try {
      const health = await this.rpc<HealthResult>("health");
      this.isConnected = true;
      this.version = health.version;
      this.persistState();
      this.emit("started", { pid: this.process.pid });
      this.emit("connected");
      console.log(
        `[ImessageBridge] Connected (version=${health.version}, pid=${this.process.pid})`,
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      console.error("[ImessageBridge] Health check failed:", message);
      this.lastError = `Health check failed: ${message}`;
      this.emit("error", new Error(this.lastError));
    }

    this.startHealthCheck();
  }

  async stop(): Promise<void> {
    console.log("[ImessageBridge] Stopping...");

    if (this.healthCheckInterval) {
      clearInterval(this.healthCheckInterval);
      this.healthCheckInterval = null;
    }

    // Cancel active watch subscription
    if (this.activeSubscription !== null) {
      try {
        await this.rpc("watch.unsubscribe", {
          subscription: this.activeSubscription,
        });
      } catch {
        // Process may already be dying
      }
      this.activeSubscription = null;
    }

    // Reject all pending requests
    for (const [, pending] of this.pendingRequests) {
      clearTimeout(pending.timeout);
      pending.reject(new Error("Service stopped"));
    }
    this.pendingRequests.clear();

    if (this.process) {
      this.process.stdin?.end();
      this.process.kill("SIGTERM");

      await new Promise<void>((resolve) => {
        const timeout = setTimeout(() => {
          if (this.process) {
            this.process.kill("SIGKILL");
          }
          resolve();
        }, 5000);

        this.process?.on("exit", () => {
          clearTimeout(timeout);
          resolve();
        });
      });
    }

    this.isRunning = false;
    this.isConnected = false;
    this.process = null;
    this.persistState();
    this.emit("stopped", { code: 0, signal: null });

    console.log("[ImessageBridge] Stopped");
  }

  // ── Status ──

  getStatus(): ImessageBridgeStatus {
    return {
      running: this.isRunning,
      connected: this.isConnected,
      error: this.lastError || undefined,
      processId: this.process?.pid,
      version: this.version || undefined,
    };
  }

  getPersistedState(): {
    wasRunning: boolean;
    wasConnected: boolean;
    lastSync: string | null;
  } {
    return this.store.get("lastState", {
      wasRunning: false,
      wasConnected: false,
      lastSync: null,
    }) as {
      wasRunning: boolean;
      wasConnected: boolean;
      lastSync: string | null;
    };
  }

  // ── RPC Methods ──

  async listChats(limit?: number): Promise<ChatsListResult> {
    return this.rpc<ChatsListResult>("chats.list", {
      limit: limit ?? 50,
    });
  }

  async getMessageHistory(
    chatId: number,
    options?: {
      limit?: number;
      start?: string;
      end?: string;
      textContains?: string;
      fromMe?: boolean;
      attachments?: boolean;
      includeReactions?: boolean;
    },
  ): Promise<MessagesHistoryResult> {
    return this.rpc<MessagesHistoryResult>("messages.history", {
      chat_id: chatId,
      limit: options?.limit,
      start: options?.start,
      end: options?.end,
      text_contains: options?.textContains,
      from_me: options?.fromMe,
      attachments: options?.attachments,
      include_reactions: options?.includeReactions,
    });
  }

  async watchSubscribe(options?: {
    chatId?: number;
    sinceRowId?: number;
    attachments?: boolean;
    includeReactions?: boolean;
  }): Promise<number> {
    const result = await this.rpc<WatchSubscribeResult>("watch.subscribe", {
      chat_id: options?.chatId,
      since_rowid: options?.sinceRowId,
      attachments: options?.attachments,
      include_reactions: options?.includeReactions,
    });
    this.activeSubscription = result.subscription;
    return result.subscription;
  }

  async watchUnsubscribe(subscriptionId: number): Promise<void> {
    await this.rpc<OkResult>("watch.unsubscribe", {
      subscription: subscriptionId,
    });
    if (this.activeSubscription === subscriptionId) {
      this.activeSubscription = null;
    }
  }

  async send(options: {
    to?: string;
    chatId?: number;
    chatIdentifier?: string;
    chatGuid?: string;
    text?: string;
    file?: string;
    service?: "iMessage" | "SMS" | "auto";
    region?: string;
  }): Promise<void> {
    await this.rpc<OkResult>("send", {
      to: options.to,
      chat_id: options.chatId,
      chat_identifier: options.chatIdentifier,
      chat_guid: options.chatGuid,
      text: options.text,
      file: options.file,
      service: options.service,
      region: options.region,
    });
  }

  async startTyping(target: {
    to?: string;
    chatId?: number;
    chatIdentifier?: string;
    chatGuid?: string;
    service?: string;
  }): Promise<void> {
    await this.rpc<OkResult>("typing.start", {
      to: target.to,
      chat_id: target.chatId,
      chat_identifier: target.chatIdentifier,
      chat_guid: target.chatGuid,
      service: target.service,
    });
  }

  async stopTyping(target: {
    to?: string;
    chatId?: number;
    chatIdentifier?: string;
    chatGuid?: string;
    service?: string;
  }): Promise<void> {
    await this.rpc<OkResult>("typing.stop", {
      to: target.to,
      chat_id: target.chatId,
      chat_identifier: target.chatIdentifier,
      chat_guid: target.chatGuid,
      service: target.service,
    });
  }

  // ── JSON-RPC Transport ──

  private rpc<T>(method: string, params?: Record<string, unknown>): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      if (!this.process?.stdin?.writable) {
        reject(new Error("Process not running"));
        return;
      }

      const id = this.nextRequestId++;

      // Strip undefined values from params
      const cleanParams: Record<string, unknown> = {};
      if (params) {
        for (const [key, value] of Object.entries(params)) {
          if (value !== undefined) {
            cleanParams[key] = value;
          }
        }
      }

      const request: JsonRpcRequest = {
        jsonrpc: "2.0",
        id,
        method,
        params: Object.keys(cleanParams).length > 0 ? cleanParams : undefined,
      };

      const timeoutHandle = setTimeout(() => {
        this.pendingRequests.delete(id);
        reject(new Error(`RPC timeout: ${method} (id=${id})`));
      }, 30_000);

      this.pendingRequests.set(id, {
        resolve: resolve as (value: unknown) => void,
        reject,
        timeout: timeoutHandle,
      });

      const line = JSON.stringify(request) + "\n";
      this.process.stdin.write(line, (err) => {
        if (err) {
          this.pendingRequests.delete(id);
          clearTimeout(timeoutHandle);
          reject(new Error(`Failed to write to stdin: ${err.message}`));
        }
      });
    });
  }

  // ── Stdout Processing ──

  private handleStdoutData(data: Buffer): void {
    this.lineBuffer += data.toString();

    let newlineIndex: number;
    while ((newlineIndex = this.lineBuffer.indexOf("\n")) !== -1) {
      const line = this.lineBuffer.slice(0, newlineIndex).trim();
      this.lineBuffer = this.lineBuffer.slice(newlineIndex + 1);

      if (!line) continue;
      this.handleJsonLine(line);
    }
  }

  private handleJsonLine(line: string): void {
    let parsed: JsonRpcResponse | JsonRpcNotification;
    try {
      parsed = JSON.parse(line);
    } catch {
      console.warn("[ImessageBridge] Non-JSON output:", line);
      return;
    }

    // Response (has id)
    if ("id" in parsed && parsed.id !== undefined && parsed.id !== null) {
      const response = parsed as JsonRpcResponse;
      const id = response.id as string | number;
      const pending = this.pendingRequests.get(id);
      if (pending) {
        this.pendingRequests.delete(id);
        clearTimeout(pending.timeout);

        if (response.error) {
          pending.reject(
            new Error(
              `RPC error ${response.error.code}: ${response.error.message}`,
            ),
          );
        } else {
          pending.resolve(response.result);
        }
      }
      return;
    }

    // Notification (no id)
    const notification = parsed as JsonRpcNotification;
    this.handleNotification(notification);
  }

  private handleNotification(notification: JsonRpcNotification): void {
    switch (notification.method) {
      case "message": {
        const params = notification.params as {
          subscription: number;
          message: ImsgMessage;
        };
        this.emit("message:received", params.message);
        this.emit("message:new", params.message);
        break;
      }
      case "error": {
        const params = notification.params as {
          subscription: number;
          error: { message: string };
        };
        console.error(
          `[ImessageBridge] Watch error (sub=${params.subscription}):`,
          params.error.message,
        );
        this.emit("watch:error", params);
        break;
      }
      default:
        console.warn(
          "[ImessageBridge] Unknown notification:",
          notification.method,
        );
    }
  }

  // ── Stderr + Process Management ──

  private parseStderrForErrors(output: string): void {
    if (
      output.includes("Full Disk Access") ||
      output.includes("kTCCService")
    ) {
      this.lastError = "Full Disk Access permission required";
      this.emit("error:permission", {
        type: "full_disk_access",
        message:
          "Grant Full Disk Access to AppMeee in System Settings → Privacy & Security → Full Disk Access",
      });
    }
  }

  private handleProcessExit(
    code: number | null,
    signal: string | null,
  ): void {
    this.isRunning = false;
    this.isConnected = false;
    this.process = null;

    // Reject all pending requests
    for (const [, pending] of this.pendingRequests) {
      clearTimeout(pending.timeout);
      pending.reject(new Error(`Process exited (code=${code})`));
    }
    this.pendingRequests.clear();

    this.emit("stopped", { code, signal });

    // Auto-restart on unexpected exit
    if (code !== 0 && this.restartAttempts < this.maxRestartAttempts) {
      this.restartAttempts++;
      console.log(
        `[ImessageBridge] Restarting (attempt ${this.restartAttempts}/${this.maxRestartAttempts})...`,
      );
      setTimeout(() => this.start(), this.restartDelay);
    }
  }

  private startHealthCheck(): void {
    if (this.healthCheckInterval) {
      clearInterval(this.healthCheckInterval);
    }

    this.healthCheckInterval = setInterval(async () => {
      if (!this.isRunning) return;

      try {
        await this.rpc<HealthResult>("health");
        if (!this.isConnected) {
          this.isConnected = true;
          this.lastError = null;
          this.emit("connected");
        }
      } catch {
        if (this.isConnected) {
          this.isConnected = false;
          this.emit("disconnected");
        }
      }
    }, 30_000);
  }

  private persistState(): void {
    this.store.set("lastState", {
      wasRunning: this.isRunning,
      wasConnected: this.isConnected,
      lastSync: new Date().toISOString(),
    });
  }
}

// Singleton
let instance: ImessageBridgeService | null = null;

export function getImessageBridgeService(): ImessageBridgeService {
  if (!instance) {
    instance = new ImessageBridgeService();
  }
  return instance;
}
