import { EventEmitter } from "events";
import Store from "electron-store";
import { getMatrixService } from "./matrix-service";
import {
  getImessageBridgeService,
  ImessageBridgeService,
} from "../imessage-bridge-service";
import { ImessageMatrixBridge } from "./imessage-matrix-bridge/imessage-matrix-bridge";
import type { ImessageMatrixBridgeConfig } from "./imessage-matrix-bridge/types";
import { getGmailBridge, GmailBridge } from "./gmail-bridge";
import {
  MautrixClient,
  WhatsAppMautrixClient,
  SignalMautrixClient,
  TelegramMautrixClient,
  DiscordMautrixClient,
  SlackMautrixClient,
  QRCodeData,
} from "./mautrix-client";

export type BridgeType =
  | "imessage"
  | "whatsapp"
  | "discord"
  | "slack"
  | "telegram"
  | "signal"
  | "gmail";

export interface BridgeStatus {
  type: BridgeType;
  connected: boolean;
  lastSync?: Date;
  error?: string;
  roomCount: number;
  pendingMessages: number;
}

export interface BridgeConfig {
  type: BridgeType;
  enabled: boolean;
  credentials?: Record<string, string>;
  settings?: Record<string, unknown>;
}

/**
 * Bridge Manager
 * Manages all Matrix bridges (iMessage, WhatsApp, Discord, etc.)
 */
export class BridgeManager extends EventEmitter {
  private store: Store;
  private matrixService = getMatrixService();
  private imessageBridge: ImessageBridgeService | null = null;
  private imessageMatrixBridge: ImessageMatrixBridge | null = null;
  private gmailBridge: GmailBridge | null = null;
  private mautrixClients: Map<BridgeType, MautrixClient> = new Map();
  private bridgeConfigs: Map<BridgeType, BridgeConfig> = new Map();
  private bridgeStatuses: Map<BridgeType, BridgeStatus> = new Map();
  private isInitialized = false;

  // Docker bridge endpoints (for mautrix bridges)
  private dockerBridgeEndpoints: Record<string, string> = {
    whatsapp: "http://localhost:29318",
    discord: "http://localhost:29319",
    slack: "http://localhost:29320",
    telegram: "http://localhost:29321",
    signal: "http://localhost:29322",
  };

  constructor() {
    super();
    this.store = new Store({ name: "bridge-manager" });
    this.loadConfigs();
  }

  /**
   * Load bridge configurations from store
   */
  private loadConfigs(): void {
    const savedConfigs = this.store.get("bridgeConfigs") as
      | Record<string, BridgeConfig>
      | undefined;
    if (savedConfigs) {
      for (const [type, config] of Object.entries(savedConfigs)) {
        this.bridgeConfigs.set(type as BridgeType, config);
      }
    }

    // Initialize default configs for all bridge types
    const allBridgeTypes: BridgeType[] = [
      "imessage",
      "whatsapp",
      "discord",
      "slack",
      "telegram",
      "signal",
      "gmail",
    ];
    for (const type of allBridgeTypes) {
      if (!this.bridgeConfigs.has(type)) {
        this.bridgeConfigs.set(type, {
          type,
          enabled: false,
        });
      }

      this.bridgeStatuses.set(type, {
        type,
        connected: false,
        roomCount: 0,
        pendingMessages: 0,
      });
    }
  }

  /**
   * Save bridge configurations to store
   */
  private saveConfigs(): void {
    const configObject: Record<string, BridgeConfig> = {};
    for (const [type, config] of this.bridgeConfigs) {
      configObject[type] = config;
    }
    this.store.set("bridgeConfigs", configObject);
  }

  /**
   * Initialize all enabled bridges
   */
  async initialize(matrixConfig: {
    homeserverUrl: string;
    accessToken: string;
    userId: string;
  }): Promise<void> {
    if (this.isInitialized) {
      console.log("Bridge manager already initialized");
      return;
    }

    try {
      // Initialize Matrix service first
      if (!this.matrixService.isConnected()) {
        await this.matrixService.initialize({
          homeserverUrl: matrixConfig.homeserverUrl,
          accessToken: matrixConfig.accessToken,
          userId: matrixConfig.userId,
        });
      }

      // Initialize enabled bridges
      for (const [type, config] of this.bridgeConfigs) {
        if (config.enabled) {
          await this.initializeBridge(type);
        }
      }

      this.isInitialized = true;
      this.emit("initialized");
      console.log("Bridge manager initialized");
    } catch (error) {
      console.error("Failed to initialize bridge manager:", error);
      this.emit("error", error);
      throw error;
    }
  }

  /**
   * Initialize a specific bridge
   */
  async initializeBridge(type: BridgeType): Promise<void> {
    console.log(`Initializing ${type} bridge...`);

    try {
      switch (type) {
        case "imessage":
          await this.initializeImessageBridge();
          break;
        case "gmail":
          await this.initializeGmailBridge();
          break;
        case "whatsapp":
        case "discord":
        case "slack":
        case "telegram":
        case "signal":
          await this.initializeDockerBridge(type);
          break;
        default:
          throw new Error(`Unknown bridge type: ${type}`);
      }

      this.updateBridgeStatus(type, { connected: true });
      this.emit("bridge:connected", type);
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : "Unknown error";
      this.updateBridgeStatus(type, { connected: false, error: errorMessage });
      this.emit("bridge:error", { type, error: errorMessage });
      throw error;
    }
  }

  /**
   * Initialize iMessage bridge (appmeee-imsg-protocol + Matrix bridge)
   */
  private async initializeImessageBridge(): Promise<void> {
    this.imessageBridge = getImessageBridgeService();

    this.imessageBridge.on("message:new", (message) => {
      this.emit("message", { bridge: "imessage", ...message });
    });

    this.imessageBridge.on("error", (error) => {
      this.emit("bridge:error", { type: "imessage", error });
    });

    await this.imessageBridge.initialize();

    // Initialize Matrix bridge coordinator if Matrix is connected,
    // otherwise wait for Matrix to connect before starting
    if (this.matrixService.isConnected()) {
      await this.initializeImessageMatrixBridge();
    } else {
      const onMatrixConnected = async () => {
        this.matrixService.off("connected", onMatrixConnected);
        try {
          await this.initializeImessageMatrixBridge();
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          console.error("[BridgeManager] Auto-init iMessage-Matrix bridge failed:", msg);
        }
      };
      this.matrixService.on("connected", onMatrixConnected);
    }
  }

  /**
   * Initialize the iMessage-Matrix bridge coordinator.
   * Requires both Matrix and iMessage services to be running.
   */
  async initializeImessageMatrixBridge(
    config?: Partial<ImessageMatrixBridgeConfig>,
  ): Promise<void> {
    if (!this.imessageBridge) {
      throw new Error("iMessage bridge must be initialized first");
    }

    const matrixConfig = this.store.get("matrixConfig") as
      | { homeserverUrl: string; accessToken: string; userId: string }
      | undefined;

    const asToken =
      config?.asToken ||
      (this.store.get("imessageMatrixBridge.asToken") as string | undefined);
    const homeserverUrl =
      config?.homeserverUrl || matrixConfig?.homeserverUrl || "";
    const botUserId =
      config?.botUserId ||
      (this.store.get("imessageMatrixBridge.botUserId") as string | undefined) ||
      "@imessagebot:appmeee.com";

    if (!asToken) {
      console.warn(
        "[BridgeManager] No AS token configured for iMessage-Matrix bridge. Skipping.",
      );
      return;
    }

    this.imessageMatrixBridge = new ImessageMatrixBridge(
      this.matrixService,
      this.imessageBridge,
    );

    this.imessageMatrixBridge.on("error", (err) => {
      this.emit("bridge:error", {
        type: "imessage",
        error: err instanceof Error ? err.message : String(err),
      });
    });

    await this.imessageMatrixBridge.initialize({
      dbPath: config?.dbPath || "",
      asToken,
      homeserverUrl,
      botUserId,
    });

    console.log("[BridgeManager] iMessage-Matrix bridge initialized");
  }

  /**
   * Get iMessage-Matrix bridge status
   */
  getImessageMatrixBridgeStatus() {
    return this.imessageMatrixBridge?.getStatus() ?? null;
  }

  /**
   * Initialize Gmail bridge (custom, not mautrix)
   */
  private async initializeGmailBridge(): Promise<void> {
    this.gmailBridge = getGmailBridge();

    // Set up event handlers
    this.gmailBridge.on("email:bridged", (email) => {
      this.emit("message", { bridge: "gmail", ...email });
    });

    this.gmailBridge.on("room:created", (room) => {
      this.emit("room:created", { bridge: "gmail", ...room });
    });

    this.gmailBridge.on("error", (error) => {
      this.emit("bridge:error", { type: "gmail", error });
    });

    this.gmailBridge.on("token:expired", () => {
      this.emit("bridge:error", {
        type: "gmail",
        error: "Gmail token expired. Please re-authenticate.",
      });
    });

    // Get credentials from store
    const matrixConfig = this.store.get("matrixConfig") as
      | {
          homeserverUrl: string;
          accessToken: string;
          userId: string;
        }
      | undefined;

    const gmailCredentials = this.bridgeConfigs.get("gmail")?.credentials;

    if (!matrixConfig) {
      throw new Error("Matrix configuration not found");
    }

    if (!gmailCredentials?.accessToken || !gmailCredentials?.email) {
      throw new Error(
        "Gmail credentials not found. Please connect your Gmail account.",
      );
    }

    await this.gmailBridge.initialize({
      matrixHomeserver: matrixConfig.homeserverUrl,
      matrixAccessToken: matrixConfig.accessToken,
      matrixUserId: matrixConfig.userId,
      gmailAccessToken: gmailCredentials.accessToken,
      gmailRefreshToken: gmailCredentials.refreshToken || "",
      gmailEmail: gmailCredentials.email,
    });
  }

  /**
   * Initialize a Docker-based mautrix bridge
   */
  private async initializeDockerBridge(type: BridgeType): Promise<void> {
    const endpoint = this.dockerBridgeEndpoints[type];
    if (!endpoint) {
      throw new Error(`No endpoint configured for ${type} bridge`);
    }

    // Create the appropriate mautrix client
    const client = this.createMautrixClient(type);
    if (!client) {
      throw new Error(`No mautrix client available for ${type}`);
    }

    // Set the Matrix user ID
    const matrixConfig = this.store.get("matrixConfig") as
      | {
          userId: string;
        }
      | undefined;
    if (matrixConfig?.userId) {
      client.setUserId(matrixConfig.userId);
    }

    // Check if the bridge is running
    const isRunning = await client.checkHealth();
    if (!isRunning) {
      throw new Error(
        `${type} bridge is not running. Start it with: docker compose up -d ${type}`,
      );
    }

    // Set up event handlers for QR code and login events
    this.setupMautrixEventHandlers(type, client);

    // Store the client
    this.mautrixClients.set(type, client);

    // Check current login status
    const status = await client.getLoginStatus();
    if (status.logged_in) {
      this.updateBridgeStatus(type, { connected: true });
      console.log(
        `${type} bridge already logged in as ${status.phone || status.username}`,
      );
    } else {
      console.log(
        `${type} bridge connected but not logged in - QR code required`,
      );
    }
  }

  /**
   * Create the appropriate mautrix client for a bridge type
   */
  private createMautrixClient(type: BridgeType): MautrixClient | null {
    const sharedSecret =
      this.bridgeConfigs.get(type)?.credentials?.sharedSecret;

    switch (type) {
      case "whatsapp":
        return new WhatsAppMautrixClient(sharedSecret);
      case "signal":
        return new SignalMautrixClient(sharedSecret);
      case "telegram":
        return new TelegramMautrixClient(sharedSecret);
      case "discord":
        return new DiscordMautrixClient(sharedSecret);
      case "slack":
        return new SlackMautrixClient(sharedSecret);
      default:
        return null;
    }
  }

  /**
   * Set up event handlers for mautrix client
   */
  private setupMautrixEventHandlers(
    type: BridgeType,
    client: MautrixClient,
  ): void {
    // QR code received - forward to renderer
    client.on("qr", (data: QRCodeData) => {
      console.log(`QR code received for ${type} bridge`);
      this.emit("bridge:qr", { type, ...data });
    });

    // Login successful
    client.on("logged_in", (data: { phone?: string; displayName?: string }) => {
      console.log(`${type} bridge logged in:`, data);
      this.updateBridgeStatus(type, { connected: true, error: undefined });
      this.emit("bridge:connected", type);
      this.emit("bridge:login_success", { type, ...data });
    });

    // Login cancelled
    client.on("login_cancelled", () => {
      console.log(`${type} bridge login cancelled`);
      this.emit("bridge:login_cancelled", type);
    });

    // QR timeout
    client.on("qr_timeout", () => {
      console.log(`${type} bridge QR code timed out`);
      this.emit("bridge:qr_timeout", type);
    });

    // Logged out
    client.on("logged_out", () => {
      console.log(`${type} bridge logged out`);
      this.updateBridgeStatus(type, { connected: false });
      this.emit("bridge:disconnected", type);
    });

    // Error
    client.on("error", (error: Error) => {
      console.error(`${type} bridge error:`, error);
      this.emit("bridge:error", { type, error: error.message });
    });
  }

  /**
   * Start QR login for a mautrix bridge (WhatsApp, Signal)
   */
  async startQRLogin(type: BridgeType): Promise<void> {
    const client = this.mautrixClients.get(type);
    if (!client) {
      throw new Error(`${type} bridge not initialized`);
    }

    await client.startQRLogin();
  }

  /**
   * Cancel QR login
   */
  async cancelQRLogin(type: BridgeType): Promise<void> {
    const client = this.mautrixClients.get(type);
    if (client) {
      await client.cancelLogin();
    }
  }

  /**
   * Logout from a mautrix bridge
   */
  async logoutBridge(type: BridgeType): Promise<void> {
    const client = this.mautrixClients.get(type);
    if (client) {
      await client.logout();
    }
  }

  /**
   * Enable a bridge
   */
  async enableBridge(
    type: BridgeType,
    credentials?: Record<string, string>,
  ): Promise<void> {
    const config = this.bridgeConfigs.get(type);
    if (config) {
      config.enabled = true;
      if (credentials) {
        config.credentials = credentials;
      }
      this.bridgeConfigs.set(type, config);
      this.saveConfigs();

      if (this.isInitialized) {
        await this.initializeBridge(type);
      }
    }
  }

  /**
   * Disable a bridge
   */
  async disableBridge(type: BridgeType): Promise<void> {
    const config = this.bridgeConfigs.get(type);
    if (config) {
      config.enabled = false;
      this.bridgeConfigs.set(type, config);
      this.saveConfigs();

      // Stop the bridge if running
      if (type === "imessage") {
        if (this.imessageMatrixBridge) {
          await this.imessageMatrixBridge.stop();
          this.imessageMatrixBridge = null;
        }
        if (this.imessageBridge) {
          await this.imessageBridge.stop();
          this.imessageBridge = null;
        }
      }

      if (type === "gmail" && this.gmailBridge) {
        await this.gmailBridge.stop();
        this.gmailBridge = null;
      }

      this.updateBridgeStatus(type, { connected: false });
      this.emit("bridge:disconnected", type);
    }
  }

  /**
   * Update bridge status
   */
  private updateBridgeStatus(
    type: BridgeType,
    updates: Partial<BridgeStatus>,
  ): void {
    const current = this.bridgeStatuses.get(type);
    if (current) {
      this.bridgeStatuses.set(type, { ...current, ...updates });
    }
  }

  /**
   * Get status of all bridges
   */
  getAllBridgeStatuses(): BridgeStatus[] {
    return Array.from(this.bridgeStatuses.values());
  }

  /**
   * Get status of a specific bridge
   */
  getBridgeStatus(type: BridgeType): BridgeStatus | undefined {
    return this.bridgeStatuses.get(type);
  }

  /**
   * Get bridge configuration
   */
  getBridgeConfig(type: BridgeType): BridgeConfig | undefined {
    return this.bridgeConfigs.get(type);
  }

  /**
   * Get mautrix client for a specific bridge type
   */
  getMautrixClient(type: BridgeType): MautrixClient | undefined {
    return this.mautrixClients.get(type);
  }

  /**
   * Get all enabled bridges
   */
  getEnabledBridges(): BridgeType[] {
    const enabled: BridgeType[] = [];
    for (const [type, config] of this.bridgeConfigs) {
      if (config.enabled) {
        enabled.push(type);
      }
    }
    return enabled;
  }

  /**
   * Set Matrix configuration
   */
  setMatrixConfig(config: {
    homeserverUrl: string;
    accessToken: string;
    userId: string;
  }): void {
    this.store.set("matrixConfig", config);
  }

  /**
   * Send a message through a specific bridge
   */
  async sendMessage(
    bridgeType: BridgeType,
    recipient: string,
    content: string,
  ): Promise<string> {
    switch (bridgeType) {
      case "imessage":
        if (!this.imessageBridge) {
          throw new Error("iMessage bridge not initialized");
        }
        await this.imessageBridge.send({ to: recipient, text: content });
        return `imessage_${Date.now()}`;

      default:
        // For Docker bridges, send via Matrix
        // The bridge will forward to the appropriate platform
        const rooms = this.matrixService.getRooms();
        const targetRoom = rooms.find((r) =>
          r.name.toLowerCase().includes(recipient.toLowerCase()),
        );
        if (!targetRoom) {
          throw new Error(`No bridged room found for ${recipient}`);
        }
        return this.matrixService.sendMessage(targetRoom.roomId, content);
    }
  }

  /**
   * Stop all bridges
   */
  async stopAll(): Promise<void> {
    if (this.imessageMatrixBridge) {
      await this.imessageMatrixBridge.stop();
      this.imessageMatrixBridge = null;
    }

    if (this.imessageBridge) {
      await this.imessageBridge.stop();
      this.imessageBridge = null;
    }

    if (this.gmailBridge) {
      await this.gmailBridge.stop();
      this.gmailBridge = null;
    }

    await this.matrixService.stop();

    // Reset all statuses
    for (const type of this.bridgeStatuses.keys()) {
      this.updateBridgeStatus(type, { connected: false });
    }

    this.isInitialized = false;
    this.emit("stopped");
  }
}

// Singleton instance
let instance: BridgeManager | null = null;

export function getBridgeManager(): BridgeManager {
  if (!instance) {
    instance = new BridgeManager();
  }
  return instance;
}
