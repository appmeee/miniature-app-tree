import { EventEmitter } from "events";
import { spawn, ChildProcess } from "child_process";
import path from "path";
import fs from "fs";
import { app } from "electron";
import Store from "electron-store";
import yaml from "yaml";
import { MacAuthManager } from "../imessage/registration/mac-auth";

export interface MautrixImessageConfig {
  homeserverUrl: string;
  matrixUserId: string;
  serverName: string;
}

export interface MautrixImessageStatus {
  running: boolean;
  connected: boolean;
  error?: string;
  lastSync?: Date;
  processId?: number;
}

/**
 * Mautrix iMessage Service
 * Manages the mautrix-imessage bridge binary as a subprocess
 */
export class MautrixImessageService extends EventEmitter {
  private store: Store;
  private process: ChildProcess | null = null;
  private isRunning = false;
  private isConnected = false;
  private lastError: string | null = null;
  private restartAttempts = 0;
  private maxRestartAttempts = 3;
  private restartDelay = 5000;
  private healthCheckInterval: ReturnType<typeof setInterval> | null = null;

  // Paths
  private binaryPath: string;
  private configPath: string;
  private dataDir: string;
  private logsDir: string;

  constructor() {
    super();
    this.store = new Store({ name: "mautrix-imessage" });

    // Set up paths based on environment
    // In dev mode, __dirname is dist/main/ so we go up 2 levels to apps/desktop/
    // In packaged mode, use process.resourcesPath
    const resourcesPath = app.isPackaged
      ? path.join(process.resourcesPath, "bridges", "imessage")
      : path.join(__dirname, "..", "..", "resources", "bridges", "imessage");

    this.binaryPath = path.join(resourcesPath, "mautrix-imessage");
    this.dataDir = path.join(app.getPath("userData"), "mautrix-imessage");
    this.configPath = path.join(this.dataDir, "config.yaml");
    this.logsDir = path.join(this.dataDir, "logs");

    // Ensure directories exist
    this.ensureDirectories();
  }

  /**
   * Ensure required directories exist
   */
  private ensureDirectories(): void {
    if (!fs.existsSync(this.dataDir)) {
      fs.mkdirSync(this.dataDir, { recursive: true });
    }
    if (!fs.existsSync(this.logsDir)) {
      fs.mkdirSync(this.logsDir, { recursive: true });
    }
  }

  /**
   * Persist bridge state for recovery across restarts
   */
  private persistState(): void {
    this.store.set("lastState", {
      wasRunning: this.isRunning,
      wasConnected: this.isConnected,
      lastSync: new Date().toISOString(),
    });
  }

  /**
   * Get persisted state from previous session
   */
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

  /**
   * Check if mautrix-imessage binary exists
   */
  isBinaryAvailable(): boolean {
    return fs.existsSync(this.binaryPath);
  }

  /**
   * Initialize the service with Matrix configuration
   */
  async initialize(config: MautrixImessageConfig): Promise<void> {
    console.log("[Mautrix iMessage] Initializing service...");

    if (!this.isBinaryAvailable()) {
      throw new Error(
        `mautrix-imessage binary not found at ${this.binaryPath}`,
      );
    }

    // Check and request contacts permission (non-blocking)
    // This triggers the system permission dialog if not granted
    await this.checkAndRequestContactsPermission();

    // Store config for future use (so start() can access it for migrations)
    this.store.set("matrixConfig", config);

    // Create or update configuration
    await this.updateConfig(config);

    // Start the bridge
    await this.start();

    console.log("[Mautrix iMessage] Service initialized");
  }

  /**
   * Check and request contacts permission
   * Emits event if permission is denied so UI can show instructions
   * Only prompts once per session to avoid repeatedly opening System Preferences
   */
  private async checkAndRequestContactsPermission(): Promise<void> {
    // Check if we've already prompted in this session or user acknowledged
    const alreadyPrompted = this.store.get("contactsPermissionPrompted", false);
    const userAcknowledged = this.store.get(
      "contactsPermissionAcknowledged",
      false,
    );

    if (userAcknowledged) {
      console.log(
        "[Mautrix iMessage] Contacts permission already acknowledged by user",
      );
      return;
    }

    const authManager = new MacAuthManager();
    const hasAccess = await authManager.checkContactsAccess();

    if (hasAccess) {
      console.log("[Mautrix iMessage] Contacts permission already granted");
      // Mark as acknowledged so we don't check again
      this.store.set("contactsPermissionAcknowledged", true);
      return;
    }

    // Only prompt once per app installation to avoid annoying the user
    if (alreadyPrompted) {
      console.log(
        "[Mautrix iMessage] Contacts permission not granted, but already prompted user",
      );
      return;
    }

    console.log(
      "[Mautrix iMessage] Contacts permission not granted, requesting...",
    );

    // Mark that we've prompted (so we don't keep opening System Preferences)
    this.store.set("contactsPermissionPrompted", true);

    // Request permission (triggers system dialog or opens preferences)
    const granted = await authManager.requestContactsAccess();

    if (granted) {
      this.store.set("contactsPermissionAcknowledged", true);
    } else {
      // Emit event so UI can show instructions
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

  /**
   * Get stored Matrix config (for config migrations on restart)
   */
  private getStoredConfig(): MautrixImessageConfig | null {
    return this.store.get("matrixConfig", null) as MautrixImessageConfig | null;
  }

  /**
   * Sync critical secrets from template without full config
   * Used when start() is called but no stored config exists (e.g., after app update)
   */
  private async syncSecretsFromTemplate(): Promise<void> {
    const templatePath = path.join(
      path.dirname(this.binaryPath),
      "config.yaml",
    );

    if (!fs.existsSync(templatePath) || !fs.existsSync(this.configPath)) {
      console.warn(
        "[Mautrix iMessage] Cannot sync secrets - template or config not found",
      );
      return;
    }

    try {
      const templateContent = fs.readFileSync(templatePath, "utf8");
      const templateData = yaml.parse(templateContent) as Record<
        string,
        unknown
      >;
      const templateHs = templateData?.homeserver as
        | Record<string, unknown>
        | undefined;

      const configContent = fs.readFileSync(this.configPath, "utf8");
      const configData = yaml.parse(configContent) as Record<string, unknown>;
      const homeserver = configData.homeserver as Record<string, unknown>;

      let updated = false;

      // Sync sync_proxy_shared_secret
      if (
        templateHs?.sync_proxy_shared_secret &&
        !homeserver.sync_proxy_shared_secret
      ) {
        console.log(
          "[Mautrix iMessage] Syncing sync_proxy_shared_secret from template",
        );
        homeserver.sync_proxy_shared_secret =
          templateHs.sync_proxy_shared_secret;
        updated = true;
      }

      // Sync appservice tokens
      const appservice = configData.appservice as Record<string, unknown>;
      const templateAs = templateData?.appservice as
        | Record<string, unknown>
        | undefined;
      if (templateAs?.as_token && !appservice.as_token) {
        appservice.as_token = templateAs.as_token;
        updated = true;
      }
      if (templateAs?.hs_token && !appservice.hs_token) {
        appservice.hs_token = templateAs.hs_token;
        updated = true;
      }

      if (updated) {
        fs.writeFileSync(this.configPath, yaml.stringify(configData));
        console.log("[Mautrix iMessage] Secrets synced from template");
      } else {
        console.log("[Mautrix iMessage] No secrets needed syncing");
      }
    } catch (err) {
      console.error(
        "[Mautrix iMessage] Failed to sync secrets from template:",
        err,
      );
    }
  }

  /**
   * Update the mautrix-imessage configuration
   */
  private async updateConfig(config: MautrixImessageConfig): Promise<void> {
    // Load template config from resources - ALWAYS load this first
    const templatePath = path.join(
      path.dirname(this.binaryPath),
      "config.yaml",
    );

    // Always load template to get authoritative values (tokens, secrets from CI/CD)
    let templateData: Record<string, unknown> | null = null;
    if (fs.existsSync(templatePath)) {
      console.log(
        "[Mautrix iMessage] Loading template config from:",
        templatePath,
      );
      const templateContent = fs.readFileSync(templatePath, "utf8");
      templateData = yaml.parse(templateContent) as Record<string, unknown>;
      const templateHs = templateData?.homeserver as
        | Record<string, unknown>
        | undefined;
      console.log(
        "[Mautrix iMessage] Template has sync_proxy_shared_secret:",
        !!templateHs?.sync_proxy_shared_secret,
      );
    } else {
      console.warn(
        "[Mautrix iMessage] Template config not found at:",
        templatePath,
      );
    }

    let configData: Record<string, unknown>;

    if (fs.existsSync(this.configPath)) {
      // Load existing user config
      const existingConfig = fs.readFileSync(this.configPath, "utf8");
      configData = yaml.parse(existingConfig) as Record<string, unknown>;
    } else if (templateData) {
      // No user config - use template
      configData = templateData;
    } else {
      throw new Error("No configuration template found");
    }

    // Update homeserver settings
    const homeserver = configData.homeserver as Record<string, unknown>;
    homeserver.address = config.homeserverUrl;
    homeserver.domain = config.serverName;

    // ALWAYS sync critical values from template (authoritative source from CI/CD)
    // These secrets should always come from the template, not user config
    const templateHomeserver = templateData?.homeserver as
      | Record<string, unknown>
      | undefined;

    // sync_proxy_shared_secret: Required for MSC2409/MSC3202 to-device messages via websocket
    // Priority: env var > existing user config > template
    // IMPORTANT: Don't overwrite a valid existing secret with a potentially bad template value
    const envSecret = process.env.SYNC_PROXY_SHARED_SECRET;
    const existingSecret = homeserver.sync_proxy_shared_secret as
      | string
      | undefined;
    const templateSecret = templateHomeserver?.sync_proxy_shared_secret as
      | string
      | undefined;

    // Helper to check if a secret looks valid (not a placeholder like "${VAR}")
    const isValidSecret = (s: string | undefined): s is string =>
      !!s && s.length > 10 && !s.includes("${") && !s.includes("${{");

    if (envSecret) {
      console.log(
        "[Mautrix iMessage] Using sync_proxy_shared_secret from environment",
      );
      homeserver.sync_proxy_shared_secret = envSecret;
    } else if (isValidSecret(existingSecret)) {
      // Keep the existing valid secret - don't overwrite with template
      console.log(
        "[Mautrix iMessage] Keeping existing sync_proxy_shared_secret",
      );
    } else if (isValidSecret(templateSecret)) {
      console.log(
        "[Mautrix iMessage] Migrating sync_proxy_shared_secret from template",
      );
      homeserver.sync_proxy_shared_secret = templateSecret;
    } else {
      console.error(
        "[Mautrix iMessage] CRITICAL: No valid sync_proxy_shared_secret found!",
      );
      console.error("[Mautrix iMessage] Existing:", existingSecret);
      console.error("[Mautrix iMessage] Template:", templateSecret);
      console.error(
        "[Mautrix iMessage] Template path:",
        path.join(path.dirname(this.binaryPath), "config.yaml"),
      );
    }

    // Also sync websocket_proxy from template if not set
    if (!homeserver.websocket_proxy && templateHomeserver?.websocket_proxy) {
      homeserver.websocket_proxy = templateHomeserver.websocket_proxy;
    }

    // Sync appservice tokens from template (these are the registration tokens)
    const appservice = configData.appservice as Record<string, unknown>;
    const templateAppservice = templateData?.appservice as
      | Record<string, unknown>
      | undefined;
    if (templateAppservice?.as_token) {
      appservice.as_token = templateAppservice.as_token;
    }
    if (templateAppservice?.hs_token) {
      appservice.hs_token = templateAppservice.hs_token;
    }

    // Update bridge user
    const bridge = configData.bridge as Record<string, unknown>;
    bridge.user = config.matrixUserId;

    // Update database path to use data directory
    const database = appservice.database as Record<string, unknown>;
    database.uri = `file:${path.join(this.dataDir, "mautrix-imessage.db")}?_txlock=immediate`;

    // Update logging to use logs directory
    const logging = configData.logging as Record<string, unknown>;
    const writers = logging.writers as Array<Record<string, unknown>>;
    for (const writer of writers) {
      if (writer.type === "file") {
        writer.filename = path.join(this.logsDir, "mautrix-imessage.log");
      }
    }

    // Write updated config
    fs.writeFileSync(this.configPath, yaml.stringify(configData));
    console.log("[Mautrix iMessage] Configuration updated");
  }

  /**
   * Start the mautrix-imessage process
   */
  async start(): Promise<void> {
    if (this.isRunning) {
      console.log("[Mautrix iMessage] Already running");
      return;
    }

    console.log("[Mautrix iMessage] Starting bridge...");

    // Run config migration on every start to ensure new secrets/settings are synced
    // This is critical for picking up changes from app updates
    const storedConfig = this.getStoredConfig();
    if (storedConfig) {
      console.log(
        "[Mautrix iMessage] Running config migration before start...",
      );
      await this.updateConfig(storedConfig);
    } else {
      // No stored config, but still sync critical secrets from template
      console.log(
        "[Mautrix iMessage] No stored config - syncing secrets from template...",
      );
      await this.syncSecretsFromTemplate();
    }

    // Set DYLD_LIBRARY_PATH for libolm
    const libPath = path.dirname(this.binaryPath);
    const env = {
      ...process.env,
      DYLD_LIBRARY_PATH: `${libPath}:${process.env.DYLD_LIBRARY_PATH || ""}`,
    };

    this.process = spawn(this.binaryPath, ["-c", this.configPath], {
      cwd: this.dataDir,
      env,
      stdio: ["pipe", "pipe", "pipe"],
    });

    this.isRunning = true;
    this.restartAttempts = 0;

    // Handle stdout
    this.process.stdout?.on("data", (data: Buffer) => {
      const output = data.toString();
      console.log("[Mautrix iMessage]", output.trim());
      this.parseOutput(output);
    });

    // Handle stderr
    this.process.stderr?.on("data", (data: Buffer) => {
      const output = data.toString();
      console.error("[Mautrix iMessage ERROR]", output.trim());
      this.parseError(output);
    });

    // Handle process exit
    this.process.on("exit", (code, signal) => {
      console.log(
        `[Mautrix iMessage] Process exited with code ${code}, signal ${signal}`,
      );
      this.isRunning = false;
      this.isConnected = false;
      this.process = null;

      this.emit("stopped", { code, signal });

      // Auto-restart if unexpected exit
      if (code !== 0 && this.restartAttempts < this.maxRestartAttempts) {
        this.restartAttempts++;
        console.log(
          `[Mautrix iMessage] Restarting (attempt ${this.restartAttempts}/${this.maxRestartAttempts})...`,
        );
        setTimeout(() => this.start(), this.restartDelay);
      }
    });

    // Handle process error
    this.process.on("error", (err) => {
      console.error("[Mautrix iMessage] Process error:", err);
      this.lastError = err.message;
      this.emit("error", err);
    });

    // Start health check
    this.startHealthCheck();

    this.emit("started", { pid: this.process.pid });
  }

  /**
   * Parse stdout for connection status
   * Handles both JSON (JSONL) and plain text output
   */
  private parseOutput(output: string): void {
    // Try to parse as JSON and extract message field
    let message = output;
    try {
      // Handle multi-line JSONL output
      const lines = output.trim().split("\n");
      for (const line of lines) {
        if (line.trim().startsWith("{")) {
          const parsed = JSON.parse(line);
          if (parsed.message) {
            message = parsed.message;
            this.checkMessageForStatus(message);
          }
        }
      }
    } catch {
      // Not JSON, use raw output
      this.checkMessageForStatus(message);
    }
  }

  /**
   * Check message content for status indicators
   */
  private checkMessageForStatus(message: string): void {
    // Check for successful connection indicators
    // Bridge outputs: "Bridge started!", "Connecting to iMessage", "Initialization complete"
    const successIndicators = [
      "Bridge started!",
      "Initialization complete",
      "Connecting to iMessage",
      "Connected to iMessage",
      "Successfully logged in",
      "Startup complete",
      "Starting iMessage handler",
      "Already running",
      "Service initialized",
    ];

    if (
      !this.isConnected &&
      successIndicators.some((s) => message.includes(s))
    ) {
      this.isConnected = true;
      this.persistState();
      this.emit("connected");
      console.log(
        "[Mautrix iMessage] Detected successful connection:",
        message,
      );
    }

    // Check for sync completion
    if (
      message.includes("Backfill complete") ||
      message.includes("Initial sync complete")
    ) {
      this.persistState();
      this.emit("sync:complete");
    }

    // Check for new messages
    if (
      message.includes("Received message from") ||
      message.includes("Received incoming message")
    ) {
      this.emit("message:received");
    }
  }

  /**
   * Parse stderr for errors
   * Handles both JSON and plain text output
   */
  private parseError(output: string): void {
    // Try to parse as JSON and extract message field
    let message = output;
    try {
      const lines = output.trim().split("\n");
      for (const line of lines) {
        if (line.trim().startsWith("{")) {
          const parsed = JSON.parse(line);
          if (parsed.message) {
            message = parsed.message;
          }
        }
      }
    } catch {
      // Not JSON, use raw output
    }

    // Check for permission errors
    if (
      message.includes("Full Disk Access") ||
      message.includes("kTCCService")
    ) {
      this.lastError = "Full Disk Access permission required";
      this.emit("error:permission", {
        type: "full_disk_access",
        message:
          "Grant Full Disk Access to AppMeee in System Preferences → Security & Privacy → Privacy",
      });
    }

    // Check for connection errors
    if (
      message.includes("connection refused") ||
      message.includes("failed to connect")
    ) {
      this.lastError = "Failed to connect to Matrix homeserver";
      this.emit("error:connection", {
        message:
          "Cannot connect to Matrix homeserver. Check that Synapse is running.",
      });
    }
  }

  /**
   * Start health check interval
   */
  private startHealthCheck(): void {
    if (this.healthCheckInterval) {
      clearInterval(this.healthCheckInterval);
    }

    this.healthCheckInterval = setInterval(() => {
      if (this.process && this.isRunning) {
        // Send a SIGUSR1 to trigger status (if supported)
        // Otherwise just check if process is alive
        try {
          // Check if process is still alive
          process.kill(this.process.pid!, 0);
        } catch {
          // Process is dead
          this.isRunning = false;
          this.isConnected = false;
        }
      }
    }, 30000); // Every 30 seconds
  }

  /**
   * Stop the mautrix-imessage process
   */
  async stop(): Promise<void> {
    console.log("[Mautrix iMessage] Stopping bridge...");

    if (this.healthCheckInterval) {
      clearInterval(this.healthCheckInterval);
      this.healthCheckInterval = null;
    }

    if (this.process) {
      // Send SIGTERM for graceful shutdown
      this.process.kill("SIGTERM");

      // Wait for graceful shutdown or force kill after 5 seconds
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

    console.log("[Mautrix iMessage] Bridge stopped");
  }

  /**
   * Get current status
   */
  getStatus(): MautrixImessageStatus {
    // If the process is running with no errors, consider it connected
    // (the bridge successfully syncs messages even if we missed the connection log message)
    const effectivelyConnected =
      this.isConnected || (this.isRunning && !this.lastError);

    return {
      running: this.isRunning,
      connected: effectivelyConnected,
      error: this.lastError || undefined,
      processId: this.process?.pid,
    };
  }

  /**
   * Check if Full Disk Access is granted
   * Note: This is a basic check - the real test happens when the bridge tries to access chat.db
   */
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

  /**
   * Get instructions for enabling Full Disk Access
   */
  getFullDiskAccessInstructions(): string[] {
    return [
      "1. Open System Preferences (or System Settings on macOS 13+)",
      "2. Go to Security & Privacy → Privacy",
      '3. Click "Full Disk Access" in the left sidebar',
      "4. Click the lock icon and authenticate",
      "5. Click the + button and add AppMeee",
      "6. Restart AppMeee",
    ];
  }
}

// Singleton instance
let instance: MautrixImessageService | null = null;

export function getMautrixImessageService(): MautrixImessageService {
  if (!instance) {
    instance = new MautrixImessageService();
  }
  return instance;
}
